// VersoPad M10 foundation — additive migration registry (lane 1/8).
//
// Implements the D-architecture §3.2 migration rules as executable
// structure, so every later milestone's storage move inherits them
// instead of re-deriving them:
//   1. Additive only — built-in steps add defaults/keys, never drop,
//      rename, retype, or rewrite user text.
//   2. Old documents open unchanged — the v3-defaults step fills
//      only ABSENT docType/metadata and preserves unknown fields.
//   3. Idempotent and resumable — every step checks before it acts
//      (`isApplied` inspects actual data, never an assumed app
//      version); a journal records in-progress steps so a kill
//      mid-migration resumes: applied-but-unjournaled steps are
//      detected and marked, unapplied steps re-run safely.
//   4. Verify before trusting — a step's `verify` must pass before
//      the journal marks it applied; the collections-index step
//      records SHA-256 of legacy payloads so originals are only
//      ever released against proof (deletion itself is NOT done
//      here; that stays a coordinator decision after backup proof).
//   5. Rollback-safe — journal entries for steps this build does
//      not know (written by a newer build, then downgraded) are
//      preserved verbatim and reported, never dropped.
//   6. No silent repair — corrupt payloads fail the step loudly and
//      are left byte-identical; nothing is overwritten to make a
//      migration "succeed".
//
// Idempotent from 1.2.0 AND 1.2.1: no step assumes a 1.2.1-only
// shape. `fromAppVersion` is recorded in the report for honesty but
// never gates a step; data shape (via isApplied) is the only gate,
// plus `introducedIn <= toAppVersion` so a step from a future
// milestone never runs early.
//
// The store seam is a minimal string KV: localStorage satisfies it
// today, the M10 SQLite bridge adapter can satisfy it tomorrow, and
// tests inject an in-memory map. Steps may be async (checksums).

import { sha256Hex } from "./integrity";

/** Minimal string key-value seam (localStorage-shaped). */
export interface FoundationStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** Enumerate keys when the backing store can; omit if it cannot. */
  keys?: () => string[];
}

/** In-memory store for tests and non-persistent fallbacks. */
export function createMemoryFoundationStore(
  initial: Record<string, string> = {},
): FoundationStore & { snapshot(): Record<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    keys: () => [...map.keys()],
    snapshot: () => Object.fromEntries(map),
  };
}

/* ------------------------------------------------------------------ */
/* App-version comparison (one of the D §3.1 axes; never inferred).    */
/* ------------------------------------------------------------------ */

export interface AppVersion {
  major: number;
  minor: number;
  patch: number;
}

export function parseAppVersion(text: string): AppVersion | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

/** -1 / 0 / 1, or null when either side is unparseable. */
export function compareAppVersions(a: string, b: string): number | null {
  const va = parseAppVersion(a);
  const vb = parseAppVersion(b);
  if (!va || !vb) return null;
  return (
    Math.sign(va.major - vb.major) ||
    Math.sign(va.minor - vb.minor) ||
    Math.sign(va.patch - vb.patch)
  );
}

/* ------------------------------------------------------------------ */
/* Step + journal shapes.                                              */
/* ------------------------------------------------------------------ */

export interface MigrationContext {
  store: FoundationStore;
  /** Version the data is believed to come from ("1.2.0", "1.2.1", …). */
  fromAppVersion: string;
  /** Version running the migration; future steps are skipped. */
  toAppVersion: string;
  now: () => number;
}

export interface MigrationStepResult {
  /** True when apply() actually changed stored data. */
  changed: boolean;
  /** Human-readable counts for the writer-visible migration report. */
  counts?: Record<string, number>;
  notes?: string[];
}

export interface MigrationStep {
  /** Stable, namespaced, never reused: "m10.documents.v3-defaults". */
  id: string;
  /** First app version that should run this step, e.g. "1.3.0". */
  introducedIn: string;
  description: string;
  /**
   * Inspect actual stored data: is this step's end state already
   * present? Must be side-effect free and must not assume any
   * particular prior app version wrote the data.
   */
  isApplied(ctx: MigrationContext): boolean | Promise<boolean>;
  /** Perform the additive change. Must itself be idempotent. */
  apply(ctx: MigrationContext): MigrationStepResult | Promise<MigrationStepResult>;
  /**
   * Optional post-apply proof. Returning false (or throwing) fails
   * the run and leaves the step journaled as in-progress, so the
   * next launch retries instead of trusting a bad state.
   */
  verify?(ctx: MigrationContext): boolean | Promise<boolean>;
}

export interface MigrationJournalEntry {
  id: string;
  appliedAt: number;
  /** True when detected already-applied (resume) rather than run now. */
  detected?: boolean;
}

export interface MigrationJournal {
  version: 1;
  applied: MigrationJournalEntry[];
  inProgress?: { id: string; startedAt: number };
  /** Last completed run's version span, for support/reporting. */
  lastRun?: { fromAppVersion: string; toAppVersion: string; finishedAt: number };
}

export const MIGRATION_JOURNAL_KEY = "versopad.foundation.migrations.v1";

export class MigrationError extends Error {
  readonly stepId: string;
  readonly code: "STEP_FAILED" | "VERIFY_FAILED" | "JOURNAL_CORRUPT" | "INVALID_STEP";
  constructor(
    code: MigrationError["code"],
    stepId: string,
    message: string,
    cause?: unknown,
  ) {
    super(message);
    this.name = "MigrationError";
    this.code = code;
    this.stepId = stepId;
    if (cause !== undefined) this.cause = cause;
  }
}

function readJournal(store: FoundationStore): MigrationJournal {
  const raw = store.getItem(MIGRATION_JOURNAL_KEY);
  if (raw === null) return { version: 1, applied: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch (cause) {
    // A corrupt journal must never be silently reset: resetting
    // would re-run steps against unknown state. Fail closed.
    throw new MigrationError(
      "JOURNAL_CORRUPT",
      "",
      `Migration journal under ${MIGRATION_JOURNAL_KEY} is not valid JSON; ` +
        "leaving it untouched for recovery instead of resetting it.",
      cause,
    );
  }
  const journal = parsed as Partial<MigrationJournal> | null;
  if (
    journal === null ||
    typeof journal !== "object" ||
    journal.version !== 1 ||
    !Array.isArray(journal.applied) ||
    journal.applied.some(
      (e) =>
        e === null ||
        typeof e !== "object" ||
        typeof (e as MigrationJournalEntry).id !== "string",
    )
  ) {
    throw new MigrationError(
      "JOURNAL_CORRUPT",
      "",
      `Migration journal under ${MIGRATION_JOURNAL_KEY} has an unexpected shape; ` +
        "leaving it untouched for recovery instead of resetting it.",
    );
  }
  return journal as MigrationJournal;
}

function writeJournal(store: FoundationStore, journal: MigrationJournal): void {
  store.setItem(MIGRATION_JOURNAL_KEY, JSON.stringify(journal));
}

/* ------------------------------------------------------------------ */
/* Registry.                                                           */
/* ------------------------------------------------------------------ */

export interface MigrationRunOptions {
  fromAppVersion: string;
  toAppVersion: string;
  now?: () => number;
}

export interface MigrationStepOutcome {
  id: string;
  outcome: "applied" | "already-applied" | "skipped-future" | "skipped-journaled";
  changed: boolean;
  counts?: Record<string, number>;
  notes?: string[];
}

export interface MigrationReport {
  fromAppVersion: string;
  toAppVersion: string;
  startedAt: number;
  finishedAt: number;
  outcomes: MigrationStepOutcome[];
  /**
   * Journaled step ids this build does not know (downgrade after a
   * newer build migrated). Preserved in the journal; listed here so
   * the UI/report can say data came from a newer version.
   */
  unknownJournaledSteps: string[];
  /** The step that was in progress when the previous run died, if any. */
  resumedStepId: string | null;
}

export class MigrationRegistry {
  readonly #steps: MigrationStep[] = [];
  readonly #ids = new Set<string>();

  register(step: MigrationStep): this {
    if (!/^[a-z0-9][a-z0-9._-]*$/.test(step.id)) {
      throw new MigrationError(
        "INVALID_STEP",
        step.id,
        `Migration step id "${step.id}" must be lowercase namespaced (a-z, 0-9, . _ -).`,
      );
    }
    if (this.#ids.has(step.id)) {
      throw new MigrationError(
        "INVALID_STEP",
        step.id,
        `Duplicate migration step id "${step.id}"; ids are never reused.`,
      );
    }
    if (!parseAppVersion(step.introducedIn)) {
      throw new MigrationError(
        "INVALID_STEP",
        step.id,
        `Migration step "${step.id}" has unparseable introducedIn "${step.introducedIn}".`,
      );
    }
    this.#ids.add(step.id);
    this.#steps.push(step);
    return this;
  }

  get steps(): readonly MigrationStep[] {
    return this.#steps;
  }

  /**
   * Steps that would run against this store, in registration order,
   * without changing anything. Journaled and future steps excluded;
   * data-shape (isApplied) is NOT consulted here — plan() is the
   * cheap preview, run() is the truth.
   */
  plan(store: FoundationStore, toAppVersion: string): string[] {
    const journal = readJournal(store);
    const journaled = new Set(journal.applied.map((e) => e.id));
    return this.#steps
      .filter((step) => !journaled.has(step.id))
      .filter((step) => {
        const cmp = compareAppVersions(step.introducedIn, toAppVersion);
        return cmp !== null && cmp <= 0;
      })
      .map((step) => step.id);
  }

  /**
   * Run every pending step in registration order. Each step:
   * journal in-progress -> isApplied? (detect + mark, no apply) ->
   * apply -> verify -> journal applied. A failure stops the run
   * with MigrationError, leaves the step in-progress for resume,
   * and leaves all originals exactly as the step left them (steps
   * are additive; built-ins never delete).
   */
  async run(
    store: FoundationStore,
    options: MigrationRunOptions,
  ): Promise<MigrationReport> {
    const now = options.now ?? Date.now;
    const startedAt = now();
    const ctx: MigrationContext = {
      store,
      fromAppVersion: options.fromAppVersion,
      toAppVersion: options.toAppVersion,
      now,
    };
    const journal = readJournal(store);
    const resumedStepId = journal.inProgress?.id ?? null;
    const journaled = new Set(journal.applied.map((e) => e.id));
    const unknownJournaledSteps = journal.applied
      .map((e) => e.id)
      .filter((id) => !this.#ids.has(id));
    const outcomes: MigrationStepOutcome[] = [];

    for (const step of this.#steps) {
      if (journaled.has(step.id)) {
        outcomes.push({ id: step.id, outcome: "skipped-journaled", changed: false });
        continue;
      }
      const cmp = compareAppVersions(step.introducedIn, options.toAppVersion);
      if (cmp === null || cmp > 0) {
        outcomes.push({ id: step.id, outcome: "skipped-future", changed: false });
        continue;
      }

      journal.inProgress = { id: step.id, startedAt: now() };
      writeJournal(store, journal);
      try {
        if (await step.isApplied(ctx)) {
          journal.applied.push({ id: step.id, appliedAt: now(), detected: true });
          delete journal.inProgress;
          writeJournal(store, journal);
          outcomes.push({ id: step.id, outcome: "already-applied", changed: false });
          continue;
        }
        const result = await step.apply(ctx);
        if (step.verify && !(await step.verify(ctx))) {
          throw new MigrationError(
            "VERIFY_FAILED",
            step.id,
            `Migration step "${step.id}" applied but verification failed; ` +
              "it stays journaled in-progress and will retry next launch. Originals were not deleted.",
          );
        }
        journal.applied.push({ id: step.id, appliedAt: now() });
        delete journal.inProgress;
        writeJournal(store, journal);
        outcomes.push({
          id: step.id,
          outcome: "applied",
          changed: result.changed,
          ...(result.counts ? { counts: result.counts } : {}),
          ...(result.notes ? { notes: result.notes } : {}),
        });
      } catch (error) {
        // Journal keeps inProgress (already written) for resume.
        if (error instanceof MigrationError) throw error;
        throw new MigrationError(
          "STEP_FAILED",
          step.id,
          `Migration step "${step.id}" failed: ${
            error instanceof Error ? error.message : String(error)
          }. It stays journaled in-progress and will retry next launch.`,
          error,
        );
      }
    }

    journal.lastRun = {
      fromAppVersion: options.fromAppVersion,
      toAppVersion: options.toAppVersion,
      finishedAt: now(),
    };
    delete journal.inProgress;
    writeJournal(store, journal);

    return {
      fromAppVersion: options.fromAppVersion,
      toAppVersion: options.toAppVersion,
      startedAt,
      finishedAt: journal.lastRun.finishedAt,
      outcomes,
      unknownJournaledSteps,
      resumedStepId,
    };
  }
}

/* ------------------------------------------------------------------ */
/* Built-in M10 steps over the 1.2.0/1.2.1 localStorage shapes.        */
/* Keys mirror the existing stores; nothing here deletes originals.    */
/* ------------------------------------------------------------------ */

export const LEGACY_DOCUMENTS_KEY = "versopad.documents.v1";
export const COLLECTIONS_INDEX_KEY = "versopad.foundation.collections.v1";
export const RESUME_STORE_PREFIX = "versopad.foundation.resume.v1";
export const AUTOSAVE_TRUST_KEY = "versopad.foundation.autosave-trust.v1";

/**
 * Fixed legacy collection keys known in 1.2.x. Per-document creative
 * keys (versopad.creative.v1.snapshots.<id> etc.) are discovered by
 * enumeration when the store supports it.
 */
export const LEGACY_COLLECTION_KEYS: readonly string[] = [
  LEGACY_DOCUMENTS_KEY,
  "versopad.overrides.v1",
  "versopad.savedWords.v1",
  "versopad.board.entities.v1",
  "versopad.settings.v1",
  "versopad.creative.v1.clipboard",
  "versopad.creative.v1.inbox",
];

const LEGACY_COLLECTION_PREFIXES: readonly string[] = [
  "versopad.creative.v1.snapshots.",
  "versopad.writingGoals.v1.",
];

function readLegacyDocuments(store: FoundationStore): Array<Record<string, unknown>> | null {
  const raw = store.getItem(LEGACY_DOCUMENTS_KEY);
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch (cause) {
    throw new Error(
      `Stored documents under ${LEGACY_DOCUMENTS_KEY} are corrupt JSON; ` +
        "leaving them byte-identical for recovery.",
      { cause },
    );
  }
  if (
    !Array.isArray(parsed) ||
    parsed.some((r) => r === null || typeof r !== "object" || Array.isArray(r))
  ) {
    throw new Error(
      `Stored documents under ${LEGACY_DOCUMENTS_KEY} have an unexpected shape; ` +
        "leaving them byte-identical for recovery.",
    );
  }
  return parsed as Array<Record<string, unknown>>;
}

/**
 * Fill absent v3 fields (docType/metadata) on stored document
 * records. Present-but-invalid values are NOT touched (the bridge
 * treats those as corruption to surface, not defaults to invent),
 * unknown fields are preserved verbatim, and body/title/timestamps
 * are never rewritten. On native SQLite this step is a no-op detect
 * (key absent); it exists for the browser/localStorage shape and as
 * the executable spec for the native column-default migration.
 */
export const documentsV3DefaultsStep: MigrationStep = {
  id: "m10.documents.v3-defaults",
  introducedIn: "1.3.0",
  description: "Add absent docType/metadata defaults to stored documents (additive).",
  isApplied(ctx) {
    const records = readLegacyDocuments(ctx.store);
    if (records === null) return true;
    return records.every((r) => r.docType !== undefined && r.metadata !== undefined);
  },
  apply(ctx): MigrationStepResult {
    const records = readLegacyDocuments(ctx.store);
    if (records === null) {
      return { changed: false, counts: { documents: 0, defaultsFilled: 0 } };
    }
    let filled = 0;
    const next = records.map((record) => {
      if (record.docType !== undefined && record.metadata !== undefined) return record;
      filled += 1;
      return {
        ...record,
        ...(record.docType === undefined ? { docType: "song" } : {}),
        ...(record.metadata === undefined ? { metadata: {} } : {}),
      };
    });
    if (filled > 0) ctx.store.setItem(LEGACY_DOCUMENTS_KEY, JSON.stringify(next));
    return {
      changed: filled > 0,
      counts: { documents: records.length, defaultsFilled: filled },
    };
  },
};

export interface CollectionsIndexEntry {
  key: string;
  /** UTF-8 byte length of the stored payload. */
  bytes: number;
  sha256: string;
}

export interface CollectionsIndex {
  version: 1;
  createdAt: number;
  fromAppVersion: string;
  /** False when the store cannot enumerate keys (fixed keys only). */
  enumerationComplete: boolean;
  entries: CollectionsIndexEntry[];
}

function discoverCollectionKeys(store: FoundationStore): {
  keys: string[];
  enumerationComplete: boolean;
} {
  const found = new Set<string>();
  for (const key of LEGACY_COLLECTION_KEYS) {
    if (store.getItem(key) !== null) found.add(key);
  }
  let enumerationComplete = false;
  if (store.keys) {
    enumerationComplete = true;
    for (const key of store.keys()) {
      if (LEGACY_COLLECTION_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        found.add(key);
      }
    }
  }
  return { keys: [...found].sort(), enumerationComplete };
}

async function buildCollectionsIndex(
  ctx: MigrationContext,
): Promise<CollectionsIndex> {
  const { keys, enumerationComplete } = discoverCollectionKeys(ctx.store);
  const encoder = new TextEncoder();
  const entries: CollectionsIndexEntry[] = [];
  for (const key of keys) {
    const raw = ctx.store.getItem(key);
    if (raw === null) continue;
    entries.push({
      key,
      bytes: encoder.encode(raw).length,
      sha256: await sha256Hex(raw),
    });
  }
  return {
    version: 1,
    createdAt: ctx.now(),
    fromAppVersion: ctx.fromAppVersion,
    enumerationComplete,
    entries,
  };
}

function readCollectionsIndex(store: FoundationStore): CollectionsIndex | null {
  const raw = store.getItem(COLLECTIONS_INDEX_KEY);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CollectionsIndex>;
    if (parsed.version !== 1 || !Array.isArray(parsed.entries)) return null;
    return parsed as CollectionsIndex;
  } catch {
    return null;
  }
}

/**
 * Pre-migration inventory: record every legacy collection payload's
 * size + SHA-256 before storage unification moves anything. This is
 * the proof A1 requires before any plaintext original may be
 * released ("deleted only after the SQLite copy verifies"). The
 * index is a point-in-time snapshot: once written it is never
 * recomputed by this step, so later edits cannot rewrite history.
 * Verify re-hashes the listed payloads immediately after writing.
 */
export const collectionsIndexStep: MigrationStep = {
  id: "m10.foundation.collections-index",
  introducedIn: "1.3.0",
  description: "Inventory legacy collection payloads with SHA-256 before storage unification.",
  isApplied(ctx) {
    return readCollectionsIndex(ctx.store) !== null;
  },
  async apply(ctx) {
    const index = await buildCollectionsIndex(ctx);
    ctx.store.setItem(COLLECTIONS_INDEX_KEY, JSON.stringify(index));
    return {
      changed: true,
      counts: { collections: index.entries.length },
      notes: index.enumerationComplete
        ? []
        : ["Store cannot enumerate keys; per-document creative keys were not inventoried."],
    };
  },
  async verify(ctx) {
    const index = readCollectionsIndex(ctx.store);
    if (!index) return false;
    for (const entry of index.entries) {
      const raw = ctx.store.getItem(entry.key);
      if (raw === null) return false;
      if ((await sha256Hex(raw)) !== entry.sha256) return false;
    }
    return true;
  },
};

/**
 * Verify legacy payloads still match the pre-migration index.
 * Returns the keys that changed/vanished since the snapshot; an
 * empty list is the precondition for releasing originals after a
 * verified copy exists elsewhere.
 */
export async function verifyCollectionsIndex(
  store: FoundationStore,
): Promise<{ ok: boolean; changedKeys: string[]; missingKeys: string[] }> {
  const index = readCollectionsIndex(store);
  if (!index) return { ok: false, changedKeys: [], missingKeys: [] };
  const changedKeys: string[] = [];
  const missingKeys: string[] = [];
  for (const entry of index.entries) {
    const raw = store.getItem(entry.key);
    if (raw === null) missingKeys.push(entry.key);
    else if ((await sha256Hex(raw)) !== entry.sha256) changedKeys.push(entry.key);
  }
  return {
    ok: changedKeys.length === 0 && missingKeys.length === 0,
    changedKeys,
    missingKeys,
  };
}

/**
 * Create the (empty) resumption/autosave-trust homes if absent.
 * Existing values are never overwritten — a downgrade→upgrade cycle
 * must find its resume state exactly as it left it.
 */
export const foundationStateInitStep: MigrationStep = {
  id: "m10.foundation.state-init",
  introducedIn: "1.3.0",
  description: "Initialize resumption/autosave-trust storage homes if absent.",
  isApplied(ctx) {
    return ctx.store.getItem(AUTOSAVE_TRUST_KEY) !== null;
  },
  apply(ctx) {
    if (ctx.store.getItem(AUTOSAVE_TRUST_KEY) !== null) {
      return { changed: false };
    }
    ctx.store.setItem(
      AUTOSAVE_TRUST_KEY,
      JSON.stringify({ version: 1, documents: {} }),
    );
    return { changed: true, counts: { homesCreated: 1 } };
  },
};

/** The M10 foundation steps, in run order. */
export function createFoundationMigrationRegistry(): MigrationRegistry {
  return new MigrationRegistry()
    .register(documentsV3DefaultsStep)
    .register(collectionsIndexStep)
    .register(foundationStateInitStep);
}
