// M10 foundation lane tests: integrity checksums, additive migration
// registry (idempotent from 1.2.0/1.2.1 shapes), resumption model,
// autosave trust reducer. Host-only, in-memory stores, injected clocks.

import { describe, expect, it } from "vitest";
import {
  buildIntegrityManifest,
  canonicalJson,
  computeDocumentChecksum,
  createAutosaveTrustState,
  createFoundationMigrationRegistry,
  createMemoryFoundationStore,
  createResumeState,
  deriveAutosaveTrust,
  dismissParkNote,
  inspectDocumentIntegrity,
  mapToSaveState,
  MigrationError,
  MigrationRegistry,
  normalizeResumeState,
  parseAutosaveTrust,
  parseResumeState,
  reduceAutosaveTrust,
  resolveResumeTarget,
  ResumePrivacyError,
  ResumeStateStore,
  serializeAutosaveTrust,
  serializeResumeState,
  sha256Hex,
  shouldShowParkNote,
  updateResumeState,
  verifyCollectionsIndex,
  verifyDocumentChecksum,
  verifyIntegrityManifest,
  withParkNote,
  type DocumentChecksumInput,
  type MigrationStep,
} from "../src/foundation";
import { textToDocJson } from "../src/editor/text";

function doc(overrides: Partial<DocumentChecksumInput> = {}): DocumentChecksumInput {
  const bodyText = overrides.bodyText ?? "first line\nsecond line";
  return {
    id: "doc-1",
    title: "Song",
    bodyJson: textToDocJson(bodyText),
    bodyText,
    docType: "song",
    metadata: {},
    createdAt: 1000,
    updatedAt: 2000,
    ...overrides,
  };
}

/* ---------------- integrity ---------------- */

describe("canonicalJson + sha256Hex", () => {
  it("is key-order independent and drops undefined", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 }, e: undefined })).toBe(
      canonicalJson({ a: { c: 3, d: 2 }, b: 1 }),
    );
  });

  it("refuses ambiguous values instead of hashing a lossy encoding", () => {
    expect(() => canonicalJson({ n: Number.NaN })).toThrow(TypeError);
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(() => canonicalJson(circular)).toThrow(TypeError);
  });

  it("sha256Hex matches the known empty-string digest", async () => {
    expect(await sha256Hex("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });
});

describe("document checksums", () => {
  it("verifies an unchanged document and rejects any field change", async () => {
    const checksum = await computeDocumentChecksum(doc());
    expect((await verifyDocumentChecksum(doc(), checksum)).ok).toBe(true);

    const tampered = await verifyDocumentChecksum(
      doc({ bodyText: "first line\nCHANGED" }),
      checksum,
    );
    expect(tampered.ok).toBe(false);
    expect(tampered.reason).toBe("digest-mismatch");
  });

  it("pre-v3 record and its migrated form checksum identically", async () => {
    const legacy = doc({ docType: undefined, metadata: undefined });
    const migrated = doc({ docType: "song", metadata: {} });
    expect((await computeDocumentChecksum(legacy)).digest).toBe(
      (await computeDocumentChecksum(migrated)).digest,
    );
  });

  it("field-boundary shifts cannot collide", async () => {
    const a = await computeDocumentChecksum(doc({ title: "ab", bodyText: "c" }));
    const b = await computeDocumentChecksum(doc({ title: "a", bodyText: "bc" }));
    expect(a.digest).not.toBe(b.digest);
  });

  it("metadata key order does not change the digest", async () => {
    const a = await computeDocumentChecksum(doc({ metadata: { bpm: 90, key: "Am" } }));
    const b = await computeDocumentChecksum(doc({ metadata: { key: "Am", bpm: 90 } }));
    expect(a.digest).toBe(b.digest);
  });
});

describe("integrity manifest", () => {
  it("round-trips and names missing/unexpected/mismatched documents", async () => {
    const docs = [doc(), doc({ id: "doc-2", title: "Two" })];
    const manifest = await buildIntegrityManifest(docs, 5000);
    expect(manifest.entries.map((e) => e.documentId)).toEqual(["doc-1", "doc-2"]);

    const clean = await verifyIntegrityManifest(docs, manifest);
    expect(clean.ok).toBe(true);
    expect(clean.matched).toEqual(["doc-1", "doc-2"]);

    const dirty = await verifyIntegrityManifest(
      [doc({ title: "Changed" }), doc({ id: "doc-3" })],
      manifest,
    );
    expect(dirty.ok).toBe(false);
    expect(dirty.mismatched.map((m) => m.documentId)).toEqual(["doc-1"]);
    expect(dirty.missing).toEqual(["doc-2"]);
    expect(dirty.unexpected).toEqual(["doc-3"]);
    expect(dirty.rootOk).toBe(true);
  });

  it("rejects duplicate ids and detects a tampered root digest", async () => {
    await expect(buildIntegrityManifest([doc(), doc()])).rejects.toThrow(/duplicate/);
    const manifest = await buildIntegrityManifest([doc()], 1);
    const report = await verifyIntegrityManifest([doc()], {
      ...manifest,
      rootDigest: "0".repeat(64),
    });
    expect(report.ok).toBe(false);
    expect(report.rootOk).toBe(false);
  });
});

describe("inspectDocumentIntegrity", () => {
  it("passes a well-formed document", () => {
    const result = inspectDocumentIntegrity(doc());
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("reports unparseable bodyJson as an error and never mutates input", () => {
    const broken = doc({ bodyJson: "{not json" });
    const snapshot = JSON.stringify(broken);
    const result = inspectDocumentIntegrity(broken);
    expect(result.ok).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain("body-json-unparseable");
    expect(JSON.stringify(broken)).toBe(snapshot);
  });

  it("warns on bodyText drift and unknown docType (future version)", () => {
    const result = inspectDocumentIntegrity(
      doc({
        bodyJson: textToDocJson("real text"),
        bodyText: "stale text",
        docType: "hologram",
      }),
    );
    expect(result.ok).toBe(true); // warnings do not block opening
    expect(result.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(["body-text-mismatch", "unknown-doc-type"]),
    );
  });

  it("skips body checks for private documents and says so", () => {
    const result = inspectDocumentIntegrity(
      doc({ bodyJson: "ciphertext…", bodyText: "ciphertext…", metadata: { private: true } }),
    );
    expect(result.ok).toBe(true);
    expect(result.skipped).toEqual(["body-json-parse", "body-text-derivation"]);
  });
});

/* ---------------- migrations ---------------- */

const LEGACY_DOCS_120 = JSON.stringify([
  {
    schemaVersion: 1,
    id: "old-1",
    title: "From 1.2.0",
    bodyJson: textToDocJson("hello"),
    bodyText: "hello",
    createdAt: 10,
    updatedAt: 20,
    wordCount: 1,
    // no docType/metadata (pre-v3 shape), plus an unknown future field
    futureField: { keep: "me" },
  },
  {
    schemaVersion: 1,
    id: "old-2",
    title: "Already v3",
    bodyJson: textToDocJson("world"),
    bodyText: "world",
    createdAt: 10,
    updatedAt: 20,
    wordCount: 1,
    docType: "poem",
    metadata: { tags: ["x"] },
  },
]);

describe("foundation migration registry", () => {
  it("migrates 1.2.0-shaped data additively and is idempotent", async () => {
    const store = createMemoryFoundationStore({
      "versopad.documents.v1": LEGACY_DOCS_120,
      "versopad.board.entities.v1": JSON.stringify({ version: 1, items: [] }),
      "versopad.creative.v1.snapshots.old-1": JSON.stringify({ version: 1, items: [] }),
    });
    const registry = createFoundationMigrationRegistry();
    const report = await registry.run(store, {
      fromAppVersion: "1.2.0",
      toAppVersion: "1.3.0",
      now: () => 42_000,
    });
    expect(report.outcomes.map((o) => o.outcome)).toEqual([
      "applied",
      "applied",
      "applied",
    ]);

    const records = JSON.parse(store.getItem("versopad.documents.v1")!) as Array<
      Record<string, unknown>
    >;
    expect(records[0].docType).toBe("song");
    expect(records[0].metadata).toEqual({});
    expect(records[0].futureField).toEqual({ keep: "me" }); // preserved verbatim
    expect(records[0].bodyText).toBe("hello"); // user text untouched
    expect(records[1].docType).toBe("poem"); // present values never overwritten

    // Collections index proves originals; nothing was deleted.
    expect(store.getItem("versopad.board.entities.v1")).not.toBeNull();
    const indexCheck = await verifyCollectionsIndex(store);
    expect(indexCheck.ok).toBe(true);

    // Second run: everything journaled, data byte-identical.
    const before = store.snapshot();
    const second = await registry.run(store, {
      fromAppVersion: "1.3.0",
      toAppVersion: "1.3.0",
      now: () => 43_000,
    });
    expect(second.outcomes.every((o) => o.outcome === "skipped-journaled")).toBe(true);
    const after = store.snapshot();
    for (const key of Object.keys(before)) {
      if (key === "versopad.foundation.migrations.v1") continue; // lastRun stamp
      expect(after[key]).toBe(before[key]);
    }
  });

  it("is equally idempotent starting from 1.2.1-shaped (already v3) data", async () => {
    const store = createMemoryFoundationStore({
      "versopad.documents.v1": JSON.stringify([
        {
          schemaVersion: 1,
          id: "d1",
          title: "T",
          bodyJson: textToDocJson("x"),
          bodyText: "x",
          createdAt: 1,
          updatedAt: 2,
          wordCount: 1,
          docType: "song",
          metadata: {},
        },
      ]),
    });
    const report = await createFoundationMigrationRegistry().run(store, {
      fromAppVersion: "1.2.1",
      toAppVersion: "1.3.0",
    });
    expect(report.outcomes[0].outcome).toBe("already-applied");
    expect(report.outcomes[0].changed).toBe(false);
  });

  it("fresh install (no legacy data) migrates cleanly", async () => {
    const store = createMemoryFoundationStore();
    const report = await createFoundationMigrationRegistry().run(store, {
      fromAppVersion: "1.2.1",
      toAppVersion: "1.3.0",
    });
    expect(report.outcomes.map((o) => o.outcome)).toEqual([
      "already-applied",
      "applied",
      "applied",
    ]);
  });

  it("corrupt legacy documents fail loudly and stay byte-identical", async () => {
    const corrupt = "{broken json";
    const store = createMemoryFoundationStore({
      "versopad.documents.v1": corrupt,
    });
    await expect(
      createFoundationMigrationRegistry().run(store, {
        fromAppVersion: "1.2.0",
        toAppVersion: "1.3.0",
      }),
    ).rejects.toBeInstanceOf(MigrationError);
    expect(store.getItem("versopad.documents.v1")).toBe(corrupt);
    // Journal shows the step in-progress so the next launch resumes it.
    const journal = JSON.parse(store.getItem("versopad.foundation.migrations.v1")!);
    expect(journal.inProgress.id).toBe("m10.documents.v3-defaults");
    expect(journal.applied).toEqual([]);
  });

  it("resumes after a kill between apply and journal-mark", async () => {
    let applyCount = 0;
    const step: MigrationStep = {
      id: "m10.test.killable",
      introducedIn: "1.3.0",
      description: "test step",
      isApplied: (ctx) => ctx.store.getItem("done") === "1",
      apply: (ctx) => {
        applyCount += 1;
        ctx.store.setItem("done", "1");
        return { changed: true };
      },
    };
    const store = createMemoryFoundationStore();
    // Simulate: previous run applied the step, died before journaling.
    store.setItem("done", "1");
    store.setItem(
      "versopad.foundation.migrations.v1",
      JSON.stringify({
        version: 1,
        applied: [],
        inProgress: { id: "m10.test.killable", startedAt: 1 },
      }),
    );
    const report = await new MigrationRegistry().register(step).run(store, {
      fromAppVersion: "1.2.1",
      toAppVersion: "1.3.0",
    });
    expect(report.resumedStepId).toBe("m10.test.killable");
    expect(report.outcomes[0].outcome).toBe("already-applied");
    expect(applyCount).toBe(0); // detected, not re-run
  });

  it("verify failure keeps the step in-progress for retry", async () => {
    const step: MigrationStep = {
      id: "m10.test.unverifiable",
      introducedIn: "1.3.0",
      description: "test step",
      isApplied: () => false,
      apply: () => ({ changed: true }),
      verify: () => false,
    };
    const store = createMemoryFoundationStore();
    await expect(
      new MigrationRegistry().register(step).run(store, {
        fromAppVersion: "1.2.1",
        toAppVersion: "1.3.0",
      }),
    ).rejects.toMatchObject({ code: "VERIFY_FAILED" });
    const journal = JSON.parse(store.getItem("versopad.foundation.migrations.v1")!);
    expect(journal.inProgress.id).toBe("m10.test.unverifiable");
    expect(journal.applied).toEqual([]);
  });

  it("future steps are skipped; unknown journaled steps are preserved (downgrade)", async () => {
    const store = createMemoryFoundationStore({
      "versopad.foundation.migrations.v1": JSON.stringify({
        version: 1,
        applied: [{ id: "m99.from-the-future", appliedAt: 7 }],
      }),
    });
    const futureStep: MigrationStep = {
      id: "m11.test.future",
      introducedIn: "2.0.0",
      description: "not yet",
      isApplied: () => false,
      apply: () => ({ changed: true }),
    };
    const report = await new MigrationRegistry().register(futureStep).run(store, {
      fromAppVersion: "1.2.1",
      toAppVersion: "1.3.0",
    });
    expect(report.outcomes[0].outcome).toBe("skipped-future");
    expect(report.unknownJournaledSteps).toEqual(["m99.from-the-future"]);
    const journal = JSON.parse(store.getItem("versopad.foundation.migrations.v1")!);
    expect(journal.applied).toContainEqual({ id: "m99.from-the-future", appliedAt: 7 });
  });

  it("rejects duplicate/invalid step registration", () => {
    const step: MigrationStep = {
      id: "m10.test.once",
      introducedIn: "1.3.0",
      description: "x",
      isApplied: () => true,
      apply: () => ({ changed: false }),
    };
    const registry = new MigrationRegistry().register(step);
    expect(() => registry.register(step)).toThrow(MigrationError);
    expect(() =>
      registry.register({ ...step, id: "Bad Id!" }),
    ).toThrow(MigrationError);
  });

  it("collections index detects a payload changed after the snapshot", async () => {
    const store = createMemoryFoundationStore({
      "versopad.settings.v1": JSON.stringify({ version: 1 }),
    });
    await createFoundationMigrationRegistry().run(store, {
      fromAppVersion: "1.2.1",
      toAppVersion: "1.3.0",
    });
    expect((await verifyCollectionsIndex(store)).ok).toBe(true);
    store.setItem("versopad.settings.v1", JSON.stringify({ version: 1, theme: "paper" }));
    const check = await verifyCollectionsIndex(store);
    expect(check.ok).toBe(false);
    expect(check.changedKeys).toEqual(["versopad.settings.v1"]);
  });
});

/* ---------------- resumption ---------------- */

describe("resumption model", () => {
  it("normalizes corrupt fields independently and rejects wrong-document state", () => {
    const state = normalizeResumeState(
      {
        documentId: "doc-1",
        cursor: { anchor: 12.9, head: -3 },
        scroll: { top: 400, ratio: 1.7 },
        sectionId: " sec-2 ",
        takeId: "",
        openPanels: ["rhyme", "rhyme", 42, "wordlab"],
        parkNote: "  finish the bridge  ",
        updatedAt: 99,
      },
      "doc-1",
    );
    expect(state).not.toBeNull();
    expect(state!.cursor).toEqual({ anchor: 12, head: 0 });
    expect(state!.scroll).toEqual({ top: 400, ratio: 1 });
    expect(state!.sectionId).toBe("sec-2");
    expect(state!.takeId).toBeNull();
    expect(state!.openPanels).toEqual(["rhyme", "wordlab"]);
    expect(state!.parkNote).toBe("finish the bridge");

    expect(normalizeResumeState({ documentId: "other" }, "doc-1")).toBeNull();
    expect(normalizeResumeState("garbage", "doc-1")).toBeNull();
  });

  it("park note lifecycle: set, show, dismiss, replace re-shows", () => {
    let state = createResumeState("doc-1", { now: 0 });
    expect(shouldShowParkNote(state)).toBe(false);
    state = withParkNote(state, "try the hook an octave up", 100);
    expect(shouldShowParkNote(state)).toBe(true);
    state = dismissParkNote(state, 200);
    expect(shouldShowParkNote(state)).toBe(false);
    state = withParkNote(state, "new next move", 300);
    expect(shouldShowParkNote(state)).toBe(true);
    state = withParkNote(state, "   ", 400);
    expect(state.parkNote).toBeNull();
  });

  it("resolveResumeTarget clamps cursor and falls back for vanished section/take", () => {
    const state = updateResumeState(
      createResumeState("doc-1", { now: 0 }),
      {
        cursor: { anchor: 900, head: 950 },
        sectionId: "deleted-section",
        takeId: "deleted-take",
        beatId: "beat-1",
      },
      10,
    );
    const target = resolveResumeTarget(state, {
      sectionIds: ["sec-1", "sec-2"],
      documentSize: 500,
      availableTakeIds: ["take-9"],
      availableBeatIds: ["beat-1"],
    });
    expect(target.cursor).toEqual({ anchor: 500, head: 500 });
    expect(target.sectionId).toBe("sec-1");
    expect(target.takeId).toBeNull();
    expect(target.beatId).toBe("beat-1");
  });

  it("refuses plaintext storage for private state, allows private envelope", () => {
    const state = withParkNote(
      createResumeState("doc-1", { isPrivate: true, now: 0 }),
      "secret next move",
      1,
    );
    expect(() => serializeResumeState(state, "plaintext")).toThrow(ResumePrivacyError);
    expect(serializeResumeState(state, "private-envelope")).toContain("secret next move");

    const store = new ResumeStateStore(createMemoryFoundationStore());
    expect(() => store.save(state)).toThrow(ResumePrivacyError);
  });

  it("store round-trips and preserves unknown future fields", () => {
    const backing = createMemoryFoundationStore();
    backing.setItem(
      "versopad.foundation.resume.v1.doc-1",
      JSON.stringify({ documentId: "doc-1", futureThing: { v: 2 } }),
    );
    const store = new ResumeStateStore(backing);
    const state = updateResumeState(
      createResumeState("doc-1", { now: 0 }),
      { sectionId: "sec-3", openPanels: ["rhyme"] },
      50,
    );
    store.save(state);
    expect(store.load("doc-1")?.sectionId).toBe("sec-3");
    const raw = JSON.parse(backing.getItem("versopad.foundation.resume.v1.doc-1")!);
    expect(raw.futureThing).toEqual({ v: 2 });

    const parsed = parseResumeState("{corrupt", "doc-1");
    expect(parsed.state).toBeNull();
  });
});

/* ---------------- autosave trust ---------------- */

describe("autosave trust reducer", () => {
  it("edit during save: success for the old revision leaves newest edits unsaved", () => {
    let state = createAutosaveTrustState("doc-1");
    state = reduceAutosaveTrust(state, { type: "edit", at: 100 }); // rev 1
    state = reduceAutosaveTrust(state, { type: "save-started", revision: 1, at: 200 });
    state = reduceAutosaveTrust(state, { type: "edit", at: 300 }); // rev 2, mid-save
    state = reduceAutosaveTrust(state, {
      type: "save-succeeded",
      revision: 1,
      at: 400,
      checksum: "abc",
    });
    expect(state.savedRevision).toBe(1);
    expect(state.status).toBe("dirty");
    const trust = deriveAutosaveTrust(state, 500);
    expect(trust.canLeaveSafely).toBe(false);
    expect(trust.unsavedRevisions).toBe(1);
    expect(mapToSaveState(state)).toBe("unsaved");
  });

  it("clean save path reaches trusted only after checksum verification", () => {
    let state = createAutosaveTrustState("doc-1");
    state = reduceAutosaveTrust(state, { type: "edit", at: 0 });
    state = reduceAutosaveTrust(state, { type: "save-started", revision: 1, at: 10 });
    state = reduceAutosaveTrust(state, {
      type: "save-succeeded",
      revision: 1,
      at: 20,
      checksum: "deadbeef",
    });
    expect(deriveAutosaveTrust(state, 30).level).toBe("pending");
    expect(deriveAutosaveTrust(state, 30).canLeaveSafely).toBe(true);
    state = reduceAutosaveTrust(state, { type: "checksum-verified", at: 40 });
    expect(deriveAutosaveTrust(state, 50).level).toBe("trusted");
  });

  it("stale failure cannot clobber a newer success", () => {
    let state = createAutosaveTrustState("doc-1");
    state = reduceAutosaveTrust(state, { type: "edit", at: 0 });
    state = reduceAutosaveTrust(state, { type: "save-started", revision: 1, at: 1 });
    state = reduceAutosaveTrust(state, { type: "save-succeeded", revision: 1, at: 2 });
    state = reduceAutosaveTrust(state, {
      type: "save-failed",
      revision: 1,
      at: 3,
      code: "STORAGE_FULL",
      message: "late failure",
      retryable: true,
    });
    expect(state.status).toBe("saved");
    expect(state.lastError).toBeNull();
  });

  it("failure derivation schedules bounded retries, then asks for manual retry", () => {
    let state = createAutosaveTrustState("doc-1");
    state = reduceAutosaveTrust(state, { type: "edit", at: 0 });
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      state = reduceAutosaveTrust(state, {
        type: "save-started",
        revision: 1,
        at: attempt * 10,
      });
      state = reduceAutosaveTrust(state, {
        type: "save-failed",
        revision: 1,
        at: attempt * 10 + 1,
        code: "BRIDGE",
        message: "hiccup",
        retryable: true,
      });
      const trust = deriveAutosaveTrust(state, attempt * 10 + 2);
      expect(trust.level).toBe("at-risk");
      expect(trust.canLeaveSafely).toBe(false);
      if (attempt <= 5) expect(trust.retryDelayMs).not.toBeNull();
      else {
        expect(trust.retryDelayMs).toBeNull();
        expect(trust.needsRetry).toBe(true);
      }
    }
  });

  it("locking dirty blocks without retry; unlocking returns to dirty", () => {
    let state = createAutosaveTrustState("doc-1");
    state = reduceAutosaveTrust(state, { type: "edit", at: 0 });
    state = reduceAutosaveTrust(state, { type: "locked", at: 1 });
    const trust = deriveAutosaveTrust(state, 2);
    expect(state.status).toBe("blocked-locked");
    expect(trust.retryDelayMs).toBeNull();
    expect(trust.needsRetry).toBe(false);
    state = reduceAutosaveTrust(state, { type: "unlocked", at: 3 });
    expect(state.status).toBe("dirty");
  });

  it("aged dirty state escalates to at-risk", () => {
    let state = createAutosaveTrustState("doc-1");
    state = reduceAutosaveTrust(state, { type: "edit", at: 0 });
    expect(deriveAutosaveTrust(state, 1_000).level).toBe("pending");
    expect(deriveAutosaveTrust(state, 61_000).level).toBe("at-risk");
  });

  it("checksum mismatch is at-risk and survives a restart; mid-save death restores as interrupted", () => {
    let state = createAutosaveTrustState("doc-1");
    state = reduceAutosaveTrust(state, { type: "edit", at: 0 });
    state = reduceAutosaveTrust(state, { type: "save-started", revision: 1, at: 1 });
    state = reduceAutosaveTrust(state, {
      type: "save-succeeded",
      revision: 1,
      at: 2,
      checksum: "expected",
    });
    state = reduceAutosaveTrust(state, {
      type: "checksum-mismatch",
      at: 3,
      actualChecksum: "actual",
    });
    expect(deriveAutosaveTrust(state, 4).level).toBe("at-risk");
    const restored = parseAutosaveTrust(serializeAutosaveTrust(state), "doc-1");
    expect(restored?.integrity).toBe("mismatch");

    // Died mid-save: never restores as saved.
    let dying = createAutosaveTrustState("doc-1");
    dying = reduceAutosaveTrust(dying, { type: "edit", at: 0 });
    dying = reduceAutosaveTrust(dying, { type: "save-started", revision: 1, at: 1 });
    const revived = parseAutosaveTrust(serializeAutosaveTrust(dying), "doc-1");
    expect(revived?.status).toBe("error");
    expect(revived?.lastError?.code).toBe("SAVE_INTERRUPTED");
    expect(deriveAutosaveTrust(revived!, 10).canLeaveSafely).toBe(false);

    expect(parseAutosaveTrust("{corrupt", "doc-1")).toBeNull();
    expect(parseAutosaveTrust(serializeAutosaveTrust(dying), "other-doc")).toBeNull();
  });
});
