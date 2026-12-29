// VersoPad M14 plugin manager model (plan §1.3.5, docs/detailed/C-m14-m15.md).
//
// Registry + install-review state machine for declarative plugins.
// This module NEVER executes, fetches, or renders plugin content: a
// plugin here is a validated manifest (data) plus writer decisions
// (acknowledged disclosure, enabled/disabled). Package bytes and
// content interpretation belong to the Kotlin zip layer and the
// first-party engines; they consult `checkCapability` before giving a
// plugin anything, and a denied check returns a typed reason, never data.
//
// Safety invariants, enforced here rather than trusted to the UI:
//   * Install review always precedes install/enable. The only way in
//     is reviewInstall() -> acknowledgeDisclosure() -> confirmInstall().
//     There is no direct install(manifest) path to bypass disclosure.
//   * A review holds the exact frozen manifest the validator produced;
//     confirming installs that manifest, not whatever a caller passes
//     later. Reviews are session-only (never persisted), single-use,
//     and capped, so a stale review cannot be replayed after restart.
//   * Capability disclosure is explicit state: the writer acknowledges
//     the plain-language can/cannot list, and the acknowledged set is
//     stored with the record. An update that widens capabilities goes
//     through a fresh review + acknowledgement — permissions never
//     widen silently (§1.3.5). Downgrades, same-version reinstalls,
//     and kind changes are refused in review.
//   * Storage is not trusted. Every load re-validates each stored
//     manifest through validatePluginManifest; a record that no longer
//     validates (tampered, or incompatible after an app change), or
//     whose manifest asks for capabilities the writer never
//     acknowledged, loads as quarantined: visible, uninstallable,
//     never enabled, never granted a capability.
//   * A plugin that errors 3x in a session is auto-disabled (§1.3.4)
//     with the reason visible in its view; re-enabling is one call
//     and clears the session error count.

import {
  CreativeError,
  creativeKey,
  defaultIdGen,
  defaultStore,
  readItems,
  writeItems,
  type KeyValueStore,
  type StoreOptions,
} from "./core";
import {
  PLUGIN_KINDS,
  capabilityPlainLanguage,
  checkPluginUpdate,
  licenseLabel,
  validatePluginManifest,
  validatePluginPackageFiles,
  type ActualPluginFile,
  type PluginCapability,
  type PluginIssue,
  type PluginKind,
  type PluginManifest,
  type PluginUpdateDecision,
  type PluginWorkspace,
} from "./pluginManifest";

/** Registry cap: bounds local storage and keeps the manager list honest. */
export const MAX_INSTALLED_PLUGINS = 64;
/** Pending install reviews kept in memory; oldest is evicted beyond this. */
export const MAX_PENDING_PLUGIN_REVIEWS = 8;
/** Session errors before a plugin is auto-disabled (§1.3.4). */
export const MAX_PLUGIN_SESSION_ERRORS = 3;

/** Honest empty state (§1.3.5): plugins are optional, never required. */
export const PLUGIN_MANAGER_EMPTY_MESSAGE =
  "No plugins. VersoPad works fully without them.";

/**
 * Capabilities whose grant deserves extra emphasis in review. Plan
 * §1.3.5 calls out a heavy haptic when an update newly asks to read
 * the open document's text; the UI keys off this list.
 */
export const SENSITIVE_PLUGIN_CAPABILITIES: readonly PluginCapability[] = [
  "read:text",
];

export type InstalledPluginStatus = "enabled" | "disabled" | "quarantined";

/**
 * Plain-language capability disclosure shown before install and kept
 * with the installed record. `cannot` is always present: what no
 * plugin can ever do is part of every disclosure (§1.3.3).
 */
export interface CapabilityDisclosure {
  capabilities: PluginCapability[];
  /** "Can ..." lines, one per requested capability. */
  can: string[];
  /** "Cannot ..." lines: the never-can list, always stated. */
  cannot: string[];
  /** Requested capabilities needing extra emphasis (see above). */
  sensitiveCapabilities: PluginCapability[];
  license: string;
  licenseLabel: string;
}

/** Build the disclosure for a validated manifest. Pure; no state. */
export function buildCapabilityDisclosure(
  manifest: PluginManifest,
): CapabilityDisclosure {
  const { can, cannot } = capabilityPlainLanguage(manifest.capabilities);
  return {
    capabilities: [...manifest.capabilities],
    can,
    cannot,
    sensitiveCapabilities: manifest.capabilities.filter((cap) =>
      SENSITIVE_PLUGIN_CAPABILITIES.includes(cap),
    ),
    license: manifest.license,
    licenseLabel: licenseLabel(manifest.license),
  };
}

/** Diff summary for an update review (§1.3.5). */
export interface PluginUpdateSummary {
  decision: PluginUpdateDecision;
  fromVersion: string;
  toVersion: string;
  addedCapabilities: PluginCapability[];
  removedCapabilities: PluginCapability[];
  /** Plain-language "Can ..." lines for the newly added capabilities. */
  addedCan: string[];
  /** True when capabilities widen — acknowledgement is mandatory. */
  requiresReview: boolean;
  licenseChanged: boolean;
  previousLicense?: string;
}

export type PluginReviewStatus =
  | "awaiting-acknowledgement"
  | "ready"
  | "rejected";

/**
 * One install/update review. `manifest` and `disclosure` are present
 * only when validation passed; a rejected review carries the full
 * issue report for the validation-report screen and can never install.
 */
export interface PluginInstallReview {
  reviewId: string;
  createdAt: number;
  action: "install" | "update";
  status: PluginReviewStatus;
  /** True when confirmInstall may proceed once acknowledged. */
  installable: boolean;
  manifest?: PluginManifest;
  disclosure?: CapabilityDisclosure;
  update?: PluginUpdateSummary;
  issues: PluginIssue[];
  disclosureAcknowledged: boolean;
}

/** Writer-facing view of one registry entry. */
export interface InstalledPlugin {
  id: string;
  status: InstalledPluginStatus;
  enabled: boolean;
  /** Present unless quarantined. Frozen, as validated. */
  manifest?: PluginManifest;
  title: string;
  kind?: PluginKind;
  version?: string;
  author?: string;
  license?: string;
  licenseLabel?: string;
  capabilities: PluginCapability[];
  /** Capabilities the writer acknowledged at install/update time. */
  disclosedCapabilities: PluginCapability[];
  disclosure?: CapabilityDisclosure;
  installedAt: number;
  updatedAt: number;
  disclosedAt: number;
  /** Why the record is quarantined; empty otherwise. */
  quarantineIssues: PluginIssue[];
  sessionErrorCount: number;
  /** True when this session auto-disabled it after repeated errors. */
  autoDisabled: boolean;
}

export type CapabilityDenialCode =
  | "not-installed"
  | "quarantined"
  | "disabled"
  | "not-requested"
  | "not-disclosed";

export type CapabilityCheck =
  | { allowed: true }
  | { allowed: false; code: CapabilityDenialCode; message: string };

export interface ReviewInstallOptions {
  /** Running app version; defaults to the manager's appVersion. */
  appVersion?: string;
  /** Actual total package size from the zip layer, when known. */
  totalPackageBytes?: number;
  /**
   * Actual package inventory from the zip layer. When provided, the
   * declared files are cross-checked (unlisted/missing/hash/size)
   * and any error rejects the review.
   */
  actualFiles?: readonly ActualPluginFile[];
}

export interface ConfirmInstallOptions {
  /**
   * Enable immediately after install. Defaults to true for a fresh
   * install (the review + acknowledgement already happened) and to
   * the previous state for an update, so updating never silently
   * re-enables a plugin the writer turned off.
   */
  enable?: boolean;
}

export interface PluginManagerOptions extends StoreOptions {
  /** Running app version, used for minAppVersion checks. */
  appVersion?: string;
}

export interface PluginManager {
  /**
   * Validate an untrusted manifest (and optionally the package
   * inventory) and open an install/update review. Never installs.
   */
  reviewInstall(
    manifestInput: unknown,
    options?: ReviewInstallOptions,
  ): PluginInstallReview;
  getReview(reviewId: string): PluginInstallReview;
  /** Record that the writer saw and accepted the disclosure. */
  acknowledgeDisclosure(reviewId: string): PluginInstallReview;
  /** Install the reviewed manifest. Requires acknowledgement first. */
  confirmInstall(
    reviewId: string,
    options?: ConfirmInstallOptions,
  ): InstalledPlugin;
  /** Discard a pending review. False when unknown/already consumed. */
  cancelReview(reviewId: string): boolean;
  /** Grouped by kind (plan order), then title. */
  list(filter?: {
    kind?: PluginKind;
    status?: InstalledPluginStatus;
    workspace?: PluginWorkspace;
  }): InstalledPlugin[];
  get(pluginId: string): InstalledPlugin;
  find(pluginId: string): InstalledPlugin | undefined;
  isInstalled(pluginId: string): boolean;
  isEnabled(pluginId: string): boolean;
  /** Idempotent. Enabling a quarantined plugin throws. */
  setEnabled(pluginId: string, enabled: boolean): InstalledPlugin;
  enable(pluginId: string): InstalledPlugin;
  disable(pluginId: string): InstalledPlugin;
  /**
   * Count a runtime error from a first-party engine interpreting this
   * plugin's data. At MAX_PLUGIN_SESSION_ERRORS the plugin is
   * auto-disabled. Errors while disabled/quarantined do not count.
   */
  recordError(pluginId: string): InstalledPlugin;
  /** The gate engines consult before giving a plugin anything. */
  checkCapability(
    pluginId: string,
    capability: PluginCapability,
  ): CapabilityCheck;
  hasCapability(pluginId: string, capability: PluginCapability): boolean;
  /** Remove from the registry. Writer documents are never touched. */
  uninstall(pluginId: string): InstalledPlugin;
  /** Restore the most recent uninstall (session-only undo window). */
  undoUninstall(): InstalledPlugin;
}

// ---------------------------------------------------------------------------
// Stored record: manifest data + writer decisions. Re-validated on load.
// ---------------------------------------------------------------------------

interface PluginRecord {
  id: string;
  /** Validated manifest; absent when quarantined. */
  manifest?: PluginManifest;
  /** Raw stored manifest, preserved so quarantine stays inspectable. */
  rawManifest: unknown;
  enabled: boolean;
  installedAt: number;
  updatedAt: number;
  disclosedCapabilities: PluginCapability[];
  disclosedAt: number;
  quarantineIssues: PluginIssue[];
}

interface StoredPluginRecord {
  manifest: unknown;
  enabled: boolean;
  installedAt: number;
  updatedAt: number;
  disclosedCapabilities: unknown;
  disclosedAt: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function rawString(raw: unknown, field: string): string | undefined {
  if (!isRecord(raw)) return undefined;
  const value = raw[field];
  return typeof value === "string" && value.trim().length > 0
    ? value.trim().slice(0, 80)
    : undefined;
}

export function createPluginManager(
  options: PluginManagerOptions = {},
): PluginManager {
  const store: KeyValueStore = options.store ?? defaultStore();
  const now = options.now ?? Date.now;
  const idGen = options.idGen ?? defaultIdGen;
  const appVersion = options.appVersion;
  const key = creativeKey("plugins");

  // Session-only state: pending reviews, error counts, undo slot.
  // None of it persists, so none of it can be replayed after restart.
  const reviews = new Map<string, PluginInstallReview>();
  const sessionErrors = new Map<string, number>();
  const autoDisabled = new Set<string>();
  let lastUninstalled: PluginRecord | null = null;

  function load(): PluginRecord[] {
    const stored = readItems<unknown>(store, key);
    const records: PluginRecord[] = [];
    const seenIds = new Set<string>();
    for (const entry of stored) {
      if (!isRecord(entry)) continue;
      const id = rawString(entry.manifest, "id");
      if (!id || seenIds.has(id)) continue; // unmanageable or duplicate
      seenIds.add(id);

      const validation = validatePluginManifest(entry.manifest, {
        ...(appVersion !== undefined ? { appVersion } : {}),
      });
      const disclosed = Array.isArray(entry.disclosedCapabilities)
        ? entry.disclosedCapabilities.filter(
            (cap): cap is PluginCapability => typeof cap === "string",
          )
        : [];
      const quarantineIssues: PluginIssue[] = validation.ok
        ? []
        : validation.issues.filter((i) => i.severity === "error");

      // Acknowledged set must cover everything the manifest asks for.
      // A gap means storage was tampered with or an update widened
      // permissions without review: quarantine, never grant.
      if (validation.ok && validation.manifest) {
        const undisclosed = validation.manifest.capabilities.filter(
          (cap) => !disclosed.includes(cap),
        );
        if (undisclosed.length > 0) {
          quarantineIssues.push({
            code: "undisclosed-capability",
            field: "capabilities",
            message:
              `This plugin asks for ${undisclosed.join(", ")}, which was ` +
              "never shown in an install review. It is quarantined until " +
              "you uninstall and reinstall it.",
            severity: "error",
          });
        }
      }

      const quarantined = quarantineIssues.length > 0;
      records.push({
        id,
        ...(validation.ok && validation.manifest && !quarantined
          ? { manifest: validation.manifest }
          : {}),
        rawManifest: entry.manifest,
        enabled: !quarantined && entry.enabled === true,
        installedAt: asFiniteNumber(entry.installedAt, 0),
        updatedAt: asFiniteNumber(entry.updatedAt, 0),
        disclosedCapabilities: disclosed,
        disclosedAt: asFiniteNumber(entry.disclosedAt, 0),
        quarantineIssues,
      });
    }
    return records;
  }

  function save(records: PluginRecord[]): void {
    const stored: StoredPluginRecord[] = records.map((record) => ({
      manifest: record.manifest ?? record.rawManifest,
      enabled: record.enabled,
      installedAt: record.installedAt,
      updatedAt: record.updatedAt,
      disclosedCapabilities: record.disclosedCapabilities,
      disclosedAt: record.disclosedAt,
    }));
    writeItems(store, key, stored);
  }

  function toView(record: PluginRecord): InstalledPlugin {
    const manifest = record.manifest;
    const status: InstalledPluginStatus =
      record.quarantineIssues.length > 0
        ? "quarantined"
        : record.enabled
          ? "enabled"
          : "disabled";
    return {
      id: record.id,
      status,
      enabled: status === "enabled",
      ...(manifest ? { manifest } : {}),
      title: manifest?.title ?? rawString(record.rawManifest, "title") ?? record.id,
      ...(manifest
        ? {
            kind: manifest.kind,
            version: manifest.version,
            author: manifest.author,
            license: manifest.license,
            licenseLabel: licenseLabel(manifest.license),
          }
        : {}),
      capabilities: manifest ? [...manifest.capabilities] : [],
      disclosedCapabilities: [...record.disclosedCapabilities],
      ...(manifest ? { disclosure: buildCapabilityDisclosure(manifest) } : {}),
      installedAt: record.installedAt,
      updatedAt: record.updatedAt,
      disclosedAt: record.disclosedAt,
      quarantineIssues: record.quarantineIssues.map((i) => ({ ...i })),
      sessionErrorCount: sessionErrors.get(record.id) ?? 0,
      autoDisabled: autoDisabled.has(record.id),
    };
  }

  function findRecord(records: PluginRecord[], pluginId: string): PluginRecord {
    const record = records.find((r) => r.id === pluginId);
    if (!record) {
      throw new CreativeError("NOT_FOUND", `No plugin ${pluginId} is installed.`);
    }
    return record;
  }

  function reviewSnapshot(review: PluginInstallReview): PluginInstallReview {
    return {
      ...review,
      issues: review.issues.map((i) => ({ ...i })),
      ...(review.disclosure
        ? {
            disclosure: {
              ...review.disclosure,
              capabilities: [...review.disclosure.capabilities],
              can: [...review.disclosure.can],
              cannot: [...review.disclosure.cannot],
              sensitiveCapabilities: [...review.disclosure.sensitiveCapabilities],
            },
          }
        : {}),
      ...(review.update
        ? {
            update: {
              ...review.update,
              addedCapabilities: [...review.update.addedCapabilities],
              removedCapabilities: [...review.update.removedCapabilities],
              addedCan: [...review.update.addedCan],
            },
          }
        : {}),
    };
  }

  function requireReview(reviewId: string): PluginInstallReview {
    const review = reviews.get(reviewId);
    if (!review) {
      throw new CreativeError(
        "NOT_FOUND",
        "That install review is no longer open. Review the package again.",
      );
    }
    return review;
  }

  const manager: PluginManager = {
    reviewInstall(manifestInput, reviewOptions = {}) {
      const validation = validatePluginManifest(manifestInput, {
        appVersion: reviewOptions.appVersion ?? appVersion,
        totalPackageBytes: reviewOptions.totalPackageBytes,
      });
      const issues: PluginIssue[] = [...validation.issues];
      const manifest = validation.ok ? validation.manifest : undefined;

      if (manifest && reviewOptions.actualFiles) {
        issues.push(
          ...validatePluginPackageFiles(manifest, reviewOptions.actualFiles),
        );
      }

      const records = load();
      const existing = manifest
        ? records.find((r) => r.id === manifest.id)
        : undefined;
      let update: PluginUpdateSummary | undefined;

      if (manifest && existing) {
        if (!existing.manifest) {
          issues.push({
            code: "quarantined-installed",
            field: "id",
            message:
              `"${existing.id}" is installed but quarantined. Uninstall it ` +
              "before installing this package.",
            severity: "error",
          });
        } else if (existing.manifest.kind !== manifest.kind) {
          issues.push({
            code: "kind-change-refused",
            field: "kind",
            message:
              `An update cannot change a plugin's kind ` +
              `(${existing.manifest.kind} -> ${manifest.kind}). ` +
              "Uninstall it first if this is a different plugin.",
            severity: "error",
          });
        } else {
          const check = checkPluginUpdate(existing.manifest, manifest);
          const licenseChanged = existing.manifest.license !== manifest.license;
          update = {
            decision: check.decision,
            fromVersion: existing.manifest.version,
            toVersion: manifest.version,
            addedCapabilities: check.addedCapabilities,
            removedCapabilities: check.removedCapabilities,
            addedCan: capabilityPlainLanguage(check.addedCapabilities).can,
            requiresReview: check.requiresReview,
            licenseChanged,
            ...(licenseChanged
              ? { previousLicense: existing.manifest.license }
              : {}),
          };
          if (
            check.decision === "refuse-downgrade" ||
            check.decision === "refuse-same-version" ||
            check.decision === "refuse-different-plugin"
          ) {
            issues.push({
              code: check.decision,
              field: "version",
              message:
                check.decision === "refuse-downgrade"
                  ? `Version ${manifest.version} is older than the installed ` +
                    `${existing.manifest.version}; downgrades are refused.`
                  : check.decision === "refuse-same-version"
                    ? `Version ${manifest.version} is already installed.`
                    : "This package is a different plugin than the one installed.",
              severity: "error",
            });
          }
          if (licenseChanged) {
            issues.push({
              code: "license-changed",
              field: "license",
              message:
                `The license changes from ${existing.manifest.license} to ` +
                `${manifest.license} in this update.`,
              severity: "warning",
            });
          }
          if (existing.manifest.author !== manifest.author) {
            issues.push({
              code: "author-changed",
              field: "author",
              message:
                `The author name changes from "${existing.manifest.author}" ` +
                `to "${manifest.author}". Author names are display only and unverified.`,
              severity: "warning",
            });
          }
        }
      } else if (manifest && records.length >= MAX_INSTALLED_PLUGINS) {
        issues.push({
          code: "registry-full",
          field: "id",
          message:
            `VersoPad keeps at most ${MAX_INSTALLED_PLUGINS} plugins. ` +
            "Uninstall one before installing another.",
          severity: "error",
        });
      }

      const installable =
        manifest !== undefined && !issues.some((i) => i.severity === "error");
      const review: PluginInstallReview = {
        reviewId: idGen(),
        createdAt: now(),
        action: existing ? "update" : "install",
        status: installable ? "awaiting-acknowledgement" : "rejected",
        installable,
        ...(manifest ? { manifest } : {}),
        ...(manifest && installable
          ? { disclosure: buildCapabilityDisclosure(manifest) }
          : {}),
        ...(update ? { update } : {}),
        issues,
        disclosureAcknowledged: false,
      };

      // Cap pending reviews; evict the oldest (Map keeps insert order).
      while (reviews.size >= MAX_PENDING_PLUGIN_REVIEWS) {
        const oldest = reviews.keys().next().value;
        if (oldest === undefined) break;
        reviews.delete(oldest);
      }
      reviews.set(review.reviewId, review);
      return reviewSnapshot(review);
    },

    getReview(reviewId) {
      return reviewSnapshot(requireReview(reviewId));
    },

    acknowledgeDisclosure(reviewId) {
      const review = requireReview(reviewId);
      if (!review.installable || !review.disclosure) {
        throw new CreativeError(
          "VALIDATION",
          "This package did not pass validation, so there is no disclosure to acknowledge.",
        );
      }
      review.disclosureAcknowledged = true;
      review.status = "ready";
      return reviewSnapshot(review);
    },

    confirmInstall(reviewId, confirmOptions = {}) {
      const review = requireReview(reviewId);
      if (!review.installable || !review.manifest) {
        throw new CreativeError(
          "VALIDATION",
          "This package did not pass validation and cannot be installed.",
        );
      }
      if (!review.disclosureAcknowledged) {
        // Keep the review open: the writer can still read the
        // disclosure, acknowledge it, and confirm.
        throw new CreativeError(
          "VALIDATION",
          "Review what this plugin can and cannot do, and acknowledge " +
            "the disclosure, before installing.",
        );
      }
      const manifest = review.manifest;
      const records = load();
      const existingIndex = records.findIndex((r) => r.id === manifest.id);
      const existing = existingIndex >= 0 ? records[existingIndex] : undefined;

      // Re-check against current registry state: it may have changed
      // since the review opened (another install, an uninstall).
      if (review.action === "install" && existing) {
        reviews.delete(reviewId);
        throw new CreativeError(
          "VALIDATION",
          `"${manifest.id}" was installed while this review was open. ` +
            "Review the package again to update it.",
        );
      }
      if (review.action === "update" && !existing?.manifest) {
        reviews.delete(reviewId);
        throw new CreativeError(
          "VALIDATION",
          `"${manifest.id}" is no longer installed as reviewed. ` +
            "Review the package again.",
        );
      }
      if (!existing && records.length >= MAX_INSTALLED_PLUGINS) {
        reviews.delete(reviewId);
        throw new CreativeError(
          "VALIDATION",
          `VersoPad keeps at most ${MAX_INSTALLED_PLUGINS} plugins. ` +
            "Uninstall one before installing another.",
        );
      }

      const timestamp = now();
      const record: PluginRecord = {
        id: manifest.id,
        manifest,
        rawManifest: manifest,
        enabled: confirmOptions.enable ?? existing?.enabled ?? true,
        installedAt: existing?.installedAt ?? timestamp,
        updatedAt: timestamp,
        disclosedCapabilities: [...manifest.capabilities],
        disclosedAt: timestamp,
        quarantineIssues: [],
      };
      if (existingIndex >= 0) records[existingIndex] = record;
      else records.push(record);
      save(records);
      reviews.delete(reviewId); // single-use
      if (record.enabled) {
        sessionErrors.delete(record.id);
        autoDisabled.delete(record.id);
      }
      return toView(record);
    },

    cancelReview(reviewId) {
      return reviews.delete(reviewId);
    },

    list(filter = {}) {
      const kindRank = (record: PluginRecord): number => {
        const kind = record.manifest?.kind;
        const index = kind ? PLUGIN_KINDS.indexOf(kind) : -1;
        return index >= 0 ? index : PLUGIN_KINDS.length;
      };
      return load()
        .filter((record) => {
          if (filter.kind && record.manifest?.kind !== filter.kind) return false;
          if (
            filter.workspace &&
            !record.manifest?.workspaces.includes(filter.workspace)
          ) {
            return false;
          }
          return true;
        })
        .sort(
          (a, b) =>
            kindRank(a) - kindRank(b) ||
            (a.manifest?.title ?? a.id).localeCompare(b.manifest?.title ?? b.id) ||
            a.id.localeCompare(b.id),
        )
        .map(toView)
        .filter((view) => !filter.status || view.status === filter.status);
    },

    get(pluginId) {
      return toView(findRecord(load(), pluginId));
    },

    find(pluginId) {
      const record = load().find((r) => r.id === pluginId);
      return record ? toView(record) : undefined;
    },

    isInstalled(pluginId) {
      return load().some((r) => r.id === pluginId);
    },

    isEnabled(pluginId) {
      const record = load().find((r) => r.id === pluginId);
      return record !== undefined && record.enabled && record.manifest !== undefined;
    },

    setEnabled(pluginId, enabled) {
      const records = load();
      const record = findRecord(records, pluginId);
      if (enabled && record.quarantineIssues.length > 0) {
        throw new CreativeError(
          "VALIDATION",
          `"${record.id}" is quarantined and cannot be enabled: ` +
            record.quarantineIssues.map((i) => i.message).join(" "),
        );
      }
      record.enabled = enabled;
      record.updatedAt = now();
      save(records);
      if (enabled) {
        sessionErrors.delete(pluginId);
        autoDisabled.delete(pluginId);
      }
      return toView(record);
    },

    enable(pluginId) {
      return manager.setEnabled(pluginId, true);
    },

    disable(pluginId) {
      return manager.setEnabled(pluginId, false);
    },

    recordError(pluginId) {
      const records = load();
      const record = findRecord(records, pluginId);
      if (!record.enabled || !record.manifest) return toView(record);
      const count = (sessionErrors.get(pluginId) ?? 0) + 1;
      sessionErrors.set(pluginId, count);
      if (count >= MAX_PLUGIN_SESSION_ERRORS) {
        record.enabled = false;
        record.updatedAt = now();
        save(records);
        autoDisabled.add(pluginId);
      }
      return toView(record);
    },

    checkCapability(pluginId, capability) {
      const record = load().find((r) => r.id === pluginId);
      if (!record) {
        return {
          allowed: false,
          code: "not-installed",
          message: `No plugin ${pluginId} is installed.`,
        };
      }
      if (record.quarantineIssues.length > 0 || !record.manifest) {
        return {
          allowed: false,
          code: "quarantined",
          message: `"${pluginId}" is quarantined and gets nothing.`,
        };
      }
      if (!record.enabled) {
        return {
          allowed: false,
          code: "disabled",
          message: `"${pluginId}" is disabled and gets nothing.`,
        };
      }
      if (!record.manifest.capabilities.includes(capability)) {
        return {
          allowed: false,
          code: "not-requested",
          message: `"${pluginId}" never asked for "${capability}".`,
        };
      }
      if (!record.disclosedCapabilities.includes(capability)) {
        return {
          allowed: false,
          code: "not-disclosed",
          message:
            `"${capability}" was never shown in an install review for ` +
            `"${pluginId}", so it is not granted.`,
        };
      }
      return { allowed: true };
    },

    hasCapability(pluginId, capability) {
      return manager.checkCapability(pluginId, capability).allowed;
    },

    uninstall(pluginId) {
      const records = load();
      const record = findRecord(records, pluginId);
      save(records.filter((r) => r.id !== pluginId));
      sessionErrors.delete(pluginId);
      autoDisabled.delete(pluginId);
      lastUninstalled = record;
      return toView(record);
    },

    undoUninstall() {
      if (!lastUninstalled) {
        throw new CreativeError("NOT_FOUND", "There is no uninstall to undo.");
      }
      const records = load();
      if (records.some((r) => r.id === lastUninstalled?.id)) {
        throw new CreativeError(
          "VALIDATION",
          `"${lastUninstalled.id}" is installed again, so the uninstall ` +
            "cannot be undone.",
        );
      }
      records.push(lastUninstalled);
      save(records);
      const restoredId = lastUninstalled.id;
      lastUninstalled = null;
      // Re-load so the restored record is re-validated like any other.
      return manager.get(restoredId);
    },
  };

  return manager;
}
