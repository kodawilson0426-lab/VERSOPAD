// M14 plugin manager model (plan §1.3.5) — install review precedes
// install/enable, capability disclosure is explicit acknowledged
// state, updates never widen permissions silently, storage is
// re-validated on load (quarantine), and nothing here executes code.
import { describe, expect, it } from "vitest";
import { createMemoryStore, CreativeError } from "../src/creative/core";
import {
  MAX_INSTALLED_PLUGINS,
  MAX_PENDING_PLUGIN_REVIEWS,
  MAX_PLUGIN_SESSION_ERRORS,
  PLUGIN_MANAGER_EMPTY_MESSAGE,
  buildCapabilityDisclosure,
  createPluginManager,
  type PluginManager,
} from "../src/creative/pluginManager";
import { validatePluginManifest } from "../src/creative/pluginManifest";

const SHA = "a".repeat(64);
const SHA2 = "0123456789abcdef".repeat(4);

function manifestInput(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    apiVersion: 1,
    id: "author.blues-pack",
    version: "1.0.0",
    title: "Blues Pack",
    summary: "Twelve-bar scaffolds and turnaround prompts.",
    author: "A. Writer",
    license: "CC-BY-4.0",
    kind: "genre-pack",
    capabilities: ["read:metadata"],
    workspaces: ["song"],
    genres: ["blues"],
    files: [{ path: "pack.json", sha256: SHA, bytes: 2048 }],
    minAppVersion: "1.3.0",
    ...overrides,
  };
}

function makeManager(): { manager: PluginManager; store: ReturnType<typeof createMemoryStore> } {
  const store = createMemoryStore();
  let tick = 1_000;
  let seq = 0;
  const manager = createPluginManager({
    store,
    appVersion: "1.9.0",
    now: () => (tick += 1),
    idGen: () => `review-${(seq += 1)}`,
  });
  return { manager, store };
}

/** Full happy path: review -> acknowledge -> confirm. */
function install(
  manager: PluginManager,
  overrides: Record<string, unknown> = {},
  enable?: boolean,
) {
  const review = manager.reviewInstall(manifestInput(overrides));
  expect(review.installable).toBe(true);
  manager.acknowledgeDisclosure(review.reviewId);
  return manager.confirmInstall(
    review.reviewId,
    enable === undefined ? {} : { enable },
  );
}

describe("install review precedes install and enable", () => {
  it("review alone installs nothing; disclosure states can and cannot", () => {
    const { manager } = makeManager();
    const review = manager.reviewInstall(
      manifestInput({
        kind: "analysis-view",
        capabilities: ["read:metadata", "read:text", "write:suggestion"],
      }),
    );
    expect(review.action).toBe("install");
    expect(review.status).toBe("awaiting-acknowledgement");
    expect(review.installable).toBe(true);
    expect(review.disclosureAcknowledged).toBe(false);
    expect(review.disclosure?.can).toContain("Can read the open document's text.");
    expect(review.disclosure?.cannot.join(" ")).toContain("internet");
    expect(review.disclosure?.cannot.join(" ")).toContain("locked private documents");
    expect(review.disclosure?.sensitiveCapabilities).toEqual(["read:text"]);
    expect(review.disclosure?.license).toBe("CC-BY-4.0");
    expect(review.disclosure?.licenseLabel).toContain("Attribution");
    // Nothing installed, nothing enabled, no capability granted yet.
    expect(manager.list()).toEqual([]);
    expect(manager.isInstalled("author.blues-pack")).toBe(false);
    expect(manager.hasCapability("author.blues-pack", "read:text")).toBe(false);
  });

  it("confirm before acknowledgement throws and keeps the review open", () => {
    const { manager } = makeManager();
    const review = manager.reviewInstall(manifestInput());
    expect(() => manager.confirmInstall(review.reviewId)).toThrow(CreativeError);
    expect(manager.list()).toEqual([]);
    // Writer reads the disclosure, acknowledges, then confirms.
    const acked = manager.acknowledgeDisclosure(review.reviewId);
    expect(acked.status).toBe("ready");
    expect(acked.disclosureAcknowledged).toBe(true);
    const installed = manager.confirmInstall(review.reviewId);
    expect(installed.status).toBe("enabled");
    expect(installed.enabled).toBe(true);
    expect(installed.disclosedCapabilities).toEqual(["read:metadata"]);
    expect(installed.disclosedAt).toBeGreaterThan(0);
    expect(manager.hasCapability("author.blues-pack", "read:metadata")).toBe(true);
  });

  it("reviews are single-use and cancellable", () => {
    const { manager } = makeManager();
    const review = manager.reviewInstall(manifestInput());
    manager.acknowledgeDisclosure(review.reviewId);
    manager.confirmInstall(review.reviewId);
    expect(() => manager.confirmInstall(review.reviewId)).toThrow(CreativeError);
    expect(() => manager.getReview(review.reviewId)).toThrow(CreativeError);

    const second = manager.reviewInstall(manifestInput({ id: "author.other" }));
    expect(manager.cancelReview(second.reviewId)).toBe(true);
    expect(manager.cancelReview(second.reviewId)).toBe(false);
    expect(() => manager.acknowledgeDisclosure(second.reviewId)).toThrow(
      CreativeError,
    );
  });

  it("install can land disabled; enable/disable are idempotent toggles", () => {
    const { manager } = makeManager();
    const installed = install(manager, {}, false);
    expect(installed.status).toBe("disabled");
    expect(manager.isEnabled("author.blues-pack")).toBe(false);
    expect(manager.checkCapability("author.blues-pack", "read:metadata")).toMatchObject({
      allowed: false,
      code: "disabled",
    });
    expect(manager.enable("author.blues-pack").status).toBe("enabled");
    expect(manager.enable("author.blues-pack").status).toBe("enabled");
    expect(manager.disable("author.blues-pack").status).toBe("disabled");
    expect(manager.setEnabled("author.blues-pack", true).enabled).toBe(true);
    expect(() => manager.enable("author.missing")).toThrow(CreativeError);
  });

  it("zero-capability pack discloses an empty can list and grants nothing", () => {
    const { manager } = makeManager();
    const review = manager.reviewInstall(manifestInput({ capabilities: [] }));
    expect(review.disclosure?.can).toEqual([]);
    expect(review.disclosure?.cannot.length).toBeGreaterThan(0);
    manager.acknowledgeDisclosure(review.reviewId);
    manager.confirmInstall(review.reviewId);
    expect(manager.checkCapability("author.blues-pack", "read:metadata")).toMatchObject({
      allowed: false,
      code: "not-requested",
    });
  });
});

describe("rejected reviews never install (no code execution surface)", () => {
  it.each([
    ["script field", { script: "run()" }, "code-execution-forbidden"],
    ["entry point", { main: "index.js" }, "code-execution-forbidden"],
    ["executable file", { files: [{ path: "run.js", sha256: SHA }] }, "code-execution-forbidden"],
    ["network capability", { capabilities: ["network"] }, "capability-never-granted"],
    ["capability beyond kind", { capabilities: ["read:text"] }, "capability-exceeds-kind"],
    ["missing license", { license: "" }, "license-required"],
    ["future api", { apiVersion: 2 }, "incompatible-api"],
    ["future app", { minAppVersion: "9.0.0" }, "incompatible-app"],
  ])("rejects %s", (_label, overrides, code) => {
    const { manager } = makeManager();
    const review = manager.reviewInstall(manifestInput(overrides));
    expect(review.status).toBe("rejected");
    expect(review.installable).toBe(false);
    expect(review.disclosure).toBeUndefined();
    expect(review.issues.map((i) => i.code)).toContain(code);
    expect(() => manager.acknowledgeDisclosure(review.reviewId)).toThrow(
      CreativeError,
    );
    expect(() => manager.confirmInstall(review.reviewId)).toThrow(CreativeError);
    expect(manager.list()).toEqual([]);
  });

  it("package inventory mismatch rejects the review", () => {
    const { manager } = makeManager();
    const tampered = manager.reviewInstall(manifestInput(), {
      actualFiles: [
        { path: "manifest.json", bytes: 300 },
        { path: "pack.json", bytes: 2048, sha256: SHA2 },
      ],
    });
    expect(tampered.installable).toBe(false);
    expect(tampered.issues.map((i) => i.code)).toContain("hash-mismatch");

    const unlisted = manager.reviewInstall(manifestInput(), {
      actualFiles: [
        { path: "pack.json", bytes: 2048, sha256: SHA },
        { path: "sneaky.json", bytes: 10 },
      ],
    });
    expect(unlisted.installable).toBe(false);
    expect(unlisted.issues.map((i) => i.code)).toContain("unlisted-file");

    const clean = manager.reviewInstall(manifestInput(), {
      actualFiles: [
        { path: "manifest.json", bytes: 300 },
        { path: "pack.json", bytes: 2048, sha256: SHA },
      ],
    });
    expect(clean.installable).toBe(true);
  });

  it("warnings (unknown license) still install after acknowledgement", () => {
    const { manager } = makeManager();
    const review = manager.reviewInstall(
      manifestInput({ license: "LicenseRef-Custom-1" }),
    );
    expect(review.installable).toBe(true);
    expect(review.issues).toContainEqual(
      expect.objectContaining({ code: "unknown-license", severity: "warning" }),
    );
    expect(review.disclosure?.licenseLabel).toBe("LicenseRef-Custom-1");
  });
});

describe("updates: no silent widening, no downgrades", () => {
  const analysis = {
    kind: "analysis-view",
    capabilities: ["read:analysis"],
  };

  it("plain update preserves the writer's disabled state", () => {
    const { manager } = makeManager();
    install(manager, analysis, false);
    const review = manager.reviewInstall(
      manifestInput({ ...analysis, version: "1.1.0" }),
    );
    expect(review.action).toBe("update");
    expect(review.update).toMatchObject({
      decision: "update",
      fromVersion: "1.0.0",
      toVersion: "1.1.0",
      addedCapabilities: [],
      requiresReview: false,
    });
    manager.acknowledgeDisclosure(review.reviewId);
    const updated = manager.confirmInstall(review.reviewId);
    expect(updated.version).toBe("1.1.0");
    expect(updated.status).toBe("disabled"); // not silently re-enabled
  });

  it("capability widening forces fresh acknowledgement before any grant", () => {
    const { manager } = makeManager();
    install(manager, analysis);
    expect(manager.hasCapability("author.blues-pack", "read:text")).toBe(false);

    const review = manager.reviewInstall(
      manifestInput({
        kind: "analysis-view",
        capabilities: ["read:analysis", "read:text"],
        version: "2.0.0",
      }),
    );
    expect(review.update).toMatchObject({
      decision: "update-requires-review",
      addedCapabilities: ["read:text"],
      requiresReview: true,
    });
    expect(review.update?.addedCan).toEqual(["Can read the open document's text."]);
    // Not granted by the review, nor by an unacknowledged confirm.
    expect(manager.hasCapability("author.blues-pack", "read:text")).toBe(false);
    expect(() => manager.confirmInstall(review.reviewId)).toThrow(CreativeError);
    expect(manager.hasCapability("author.blues-pack", "read:text")).toBe(false);
    expect(manager.get("author.blues-pack").version).toBe("1.0.0");

    manager.acknowledgeDisclosure(review.reviewId);
    const updated = manager.confirmInstall(review.reviewId);
    expect(updated.version).toBe("2.0.0");
    expect(updated.disclosedCapabilities).toEqual(["read:analysis", "read:text"]);
    expect(manager.hasCapability("author.blues-pack", "read:text")).toBe(true);
  });

  it("refuses downgrade, same version, and kind change in review", () => {
    const { manager } = makeManager();
    install(manager, analysis);
    for (const [overrides, code] of [
      [{ ...analysis, version: "0.9.0" }, "refuse-downgrade"],
      [{ ...analysis, version: "1.0.0" }, "refuse-same-version"],
      [{ kind: "lexicon", capabilities: [], version: "2.0.0" }, "kind-change-refused"],
    ] as const) {
      const review = manager.reviewInstall(manifestInput(overrides));
      expect(review.installable).toBe(false);
      expect(review.issues.map((i) => i.code)).toContain(code);
      expect(() => manager.confirmInstall(review.reviewId)).toThrow(CreativeError);
    }
    expect(manager.get("author.blues-pack").version).toBe("1.0.0");
  });

  it("license and author changes are disclosed as warnings", () => {
    const { manager } = makeManager();
    install(manager, analysis);
    const review = manager.reviewInstall(
      manifestInput({
        ...analysis,
        version: "1.1.0",
        license: "MIT",
        author: "Someone Else",
      }),
    );
    expect(review.installable).toBe(true);
    expect(review.update?.licenseChanged).toBe(true);
    expect(review.update?.previousLicense).toBe("CC-BY-4.0");
    expect(review.issues.map((i) => i.code)).toContain("license-changed");
    expect(review.issues.map((i) => i.code)).toContain("author-changed");
    expect(review.disclosure?.license).toBe("MIT");
  });

  it("a second install review opened before the first confirms is refused", () => {
    const { manager } = makeManager();
    const first = manager.reviewInstall(manifestInput());
    const second = manager.reviewInstall(manifestInput());
    manager.acknowledgeDisclosure(first.reviewId);
    manager.acknowledgeDisclosure(second.reviewId);
    manager.confirmInstall(first.reviewId);
    expect(() => manager.confirmInstall(second.reviewId)).toThrow(CreativeError);
    expect(manager.list()).toHaveLength(1);
  });
});

describe("capability gate denials are typed, never data", () => {
  it("distinguishes not-installed / not-requested / disabled", () => {
    const { manager } = makeManager();
    expect(manager.checkCapability("author.nope", "read:text")).toMatchObject({
      allowed: false,
      code: "not-installed",
    });
    install(manager, {}, false);
    expect(manager.checkCapability("author.blues-pack", "export:render")).toMatchObject({
      allowed: false,
      code: "disabled",
    });
    manager.enable("author.blues-pack");
    expect(manager.checkCapability("author.blues-pack", "export:render")).toMatchObject({
      allowed: false,
      code: "not-requested",
    });
    expect(manager.checkCapability("author.blues-pack", "read:metadata")).toEqual({
      allowed: true,
    });
  });
});

describe("persistence re-validates storage (quarantine)", () => {
  it("installed state and disclosure survive a new manager on the same store", () => {
    const { manager, store } = makeManager();
    install(manager, {
      kind: "exporter",
      capabilities: ["read:text", "export:render"],
    });
    const reopened = createPluginManager({ store, appVersion: "1.9.0" });
    const view = reopened.get("author.blues-pack");
    expect(view.status).toBe("enabled");
    expect(view.disclosedCapabilities).toEqual(["read:text", "export:render"]);
    expect(reopened.hasCapability("author.blues-pack", "export:render")).toBe(true);
  });

  it("pending reviews do not survive restart", () => {
    const { manager, store } = makeManager();
    const review = manager.reviewInstall(manifestInput());
    manager.acknowledgeDisclosure(review.reviewId);
    const reopened = createPluginManager({ store, appVersion: "1.9.0" });
    expect(() => reopened.confirmInstall(review.reviewId)).toThrow(CreativeError);
    expect(reopened.list()).toEqual([]);
  });

  it("tampered storage: undisclosed capability quarantines the record", () => {
    const { manager, store } = makeManager();
    install(manager, { kind: "analysis-view", capabilities: ["read:analysis"] });
    // Attacker edits storage: widen manifest, keep it enabled, but the
    // writer never acknowledged read:text.
    const key = "versopad.creative.v1.plugins";
    const envelope = JSON.parse(store.getItem(key) ?? "{}") as {
      items: Array<Record<string, unknown>>;
    };
    const record = envelope.items[0] as {
      manifest: Record<string, unknown>;
      enabled: boolean;
    };
    record.manifest.capabilities = ["read:analysis", "read:text"];
    record.enabled = true;
    store.setItem(key, JSON.stringify(envelope));

    const reopened = createPluginManager({ store, appVersion: "1.9.0" });
    const view = reopened.get("author.blues-pack");
    expect(view.status).toBe("quarantined");
    expect(view.enabled).toBe(false);
    expect(view.quarantineIssues.map((i) => i.code)).toContain(
      "undisclosed-capability",
    );
    expect(reopened.hasCapability("author.blues-pack", "read:text")).toBe(false);
    expect(reopened.checkCapability("author.blues-pack", "read:analysis")).toMatchObject({
      allowed: false,
      code: "quarantined",
    });
    expect(() => reopened.enable("author.blues-pack")).toThrow(CreativeError);
    // Still uninstallable, and reinstall over quarantine is refused.
    const review = reopened.reviewInstall(
      manifestInput({
        kind: "analysis-view",
        capabilities: ["read:analysis"],
        version: "2.0.0",
      }),
    );
    expect(review.installable).toBe(false);
    expect(review.issues.map((i) => i.code)).toContain("quarantined-installed");
    reopened.uninstall("author.blues-pack");
    expect(reopened.list()).toEqual([]);
  });

  it("stored manifest with a code field quarantines; corrupt data reads empty", () => {
    const { store } = makeManager();
    const key = "versopad.creative.v1.plugins";
    store.setItem(
      key,
      JSON.stringify({
        schemaVersion: 1,
        items: [
          {
            manifest: manifestInput({ script: "evil()" }),
            enabled: true,
            installedAt: 1,
            updatedAt: 1,
            disclosedCapabilities: ["read:metadata"],
            disclosedAt: 1,
          },
        ],
      }),
    );
    const manager = createPluginManager({ store, appVersion: "1.9.0" });
    const view = manager.get("author.blues-pack");
    expect(view.status).toBe("quarantined");
    expect(view.quarantineIssues.map((i) => i.code)).toContain(
      "code-execution-forbidden",
    );
    expect(manager.isEnabled("author.blues-pack")).toBe(false);

    store.setItem(key, "{not json");
    expect(manager.list()).toEqual([]);
  });

  it("app downgrade below minAppVersion quarantines instead of enabling", () => {
    const { manager, store } = makeManager();
    install(manager, { minAppVersion: "1.9.0" });
    const olderApp = createPluginManager({ store, appVersion: "1.8.0" });
    expect(olderApp.get("author.blues-pack").status).toBe("quarantined");
    expect(olderApp.hasCapability("author.blues-pack", "read:metadata")).toBe(false);
  });
});

describe("auto-disable, uninstall/undo, listing", () => {
  it(`auto-disables after ${MAX_PLUGIN_SESSION_ERRORS} session errors; re-enable clears`, () => {
    const { manager } = makeManager();
    install(manager);
    for (let i = 1; i < MAX_PLUGIN_SESSION_ERRORS; i += 1) {
      const view = manager.recordError("author.blues-pack");
      expect(view.sessionErrorCount).toBe(i);
      expect(view.status).toBe("enabled");
    }
    const tripped = manager.recordError("author.blues-pack");
    expect(tripped.status).toBe("disabled");
    expect(tripped.autoDisabled).toBe(true);
    expect(manager.hasCapability("author.blues-pack", "read:metadata")).toBe(false);
    // Errors while disabled do not keep counting.
    expect(manager.recordError("author.blues-pack").sessionErrorCount).toBe(
      MAX_PLUGIN_SESSION_ERRORS,
    );
    const reenabled = manager.enable("author.blues-pack");
    expect(reenabled.status).toBe("enabled");
    expect(reenabled.sessionErrorCount).toBe(0);
    expect(reenabled.autoDisabled).toBe(false);
  });

  it("uninstall removes and undo restores exactly, once", () => {
    const { manager } = makeManager();
    install(manager, {}, false);
    const removed = manager.uninstall("author.blues-pack");
    expect(removed.id).toBe("author.blues-pack");
    expect(manager.list()).toEqual([]);
    expect(manager.hasCapability("author.blues-pack", "read:metadata")).toBe(false);
    const restored = manager.undoUninstall();
    expect(restored.status).toBe("disabled"); // as it was
    expect(restored.disclosedCapabilities).toEqual(["read:metadata"]);
    expect(() => manager.undoUninstall()).toThrow(CreativeError);
    expect(() => manager.uninstall("author.missing")).toThrow(CreativeError);
  });

  it("undo is refused after the same id is reinstalled", () => {
    const { manager } = makeManager();
    install(manager);
    manager.uninstall("author.blues-pack");
    install(manager);
    expect(() => manager.undoUninstall()).toThrow(CreativeError);
    expect(manager.list()).toHaveLength(1);
  });

  it("list groups by kind in plan order, filters, and empty state is honest", () => {
    const { manager } = makeManager();
    expect(manager.list()).toEqual([]);
    expect(PLUGIN_MANAGER_EMPTY_MESSAGE).toContain("works fully without them");
    install(manager, { id: "author.zeta", title: "Zeta", kind: "lexicon", capabilities: [] });
    install(manager, { id: "author.alpha", title: "Alpha" });
    install(manager, {
      id: "author.deck",
      title: "Deck",
      kind: "prompt-deck",
      capabilities: [],
      workspaces: ["journal"],
    }, false);
    expect(manager.list().map((p) => p.id)).toEqual([
      "author.alpha", // genre-pack
      "author.deck", // prompt-deck
      "author.zeta", // lexicon
    ]);
    expect(manager.list({ kind: "lexicon" }).map((p) => p.id)).toEqual(["author.zeta"]);
    expect(manager.list({ status: "disabled" }).map((p) => p.id)).toEqual(["author.deck"]);
    expect(manager.list({ workspace: "journal" }).map((p) => p.id)).toEqual(["author.deck"]);
    expect(manager.find("author.nope")).toBeUndefined();
  });

  it("returned views cannot mutate registry state", () => {
    const { manager } = makeManager();
    const installed = install(manager);
    installed.capabilities.push("read:text");
    installed.disclosedCapabilities.push("read:text");
    expect(manager.get("author.blues-pack").capabilities).toEqual(["read:metadata"]);
    expect(manager.hasCapability("author.blues-pack", "read:text")).toBe(false);
    expect(Object.isFrozen(installed.manifest)).toBe(true);
  });
});

describe("caps", () => {
  it("pending reviews are capped; the oldest is evicted", () => {
    const { manager } = makeManager();
    const ids: string[] = [];
    for (let i = 0; i < MAX_PENDING_PLUGIN_REVIEWS + 1; i += 1) {
      ids.push(
        manager.reviewInstall(manifestInput({ id: `author.pack-${i}` })).reviewId,
      );
    }
    expect(() => manager.getReview(ids[0] as string)).toThrow(CreativeError);
    expect(manager.getReview(ids[ids.length - 1] as string).installable).toBe(true);
  });

  it("registry cap refuses new installs in review but allows updates", () => {
    const { manager } = makeManager();
    for (let i = 0; i < MAX_INSTALLED_PLUGINS; i += 1) {
      install(manager, { id: `author.pack-${i}`, title: `Pack ${i}` });
    }
    const overflow = manager.reviewInstall(
      manifestInput({ id: "author.one-too-many" }),
    );
    expect(overflow.installable).toBe(false);
    expect(overflow.issues.map((i) => i.code)).toContain("registry-full");
    const update = manager.reviewInstall(
      manifestInput({ id: "author.pack-0", version: "1.1.0" }),
    );
    expect(update.installable).toBe(true);
  });
});

describe("buildCapabilityDisclosure", () => {
  it("is pure and always states the never-can list", () => {
    const validation = validatePluginManifest(
      manifestInput({ kind: "exporter", capabilities: ["export:render"] }),
    );
    if (!validation.manifest) throw new Error("expected manifest");
    const disclosure = buildCapabilityDisclosure(validation.manifest);
    expect(disclosure.can).toEqual([
      "Can produce an export file through VersoPad's export engine.",
    ]);
    expect(disclosure.cannot.join(" ")).toContain("Cannot run code");
    expect(disclosure.sensitiveCapabilities).toEqual([]);
  });
});
