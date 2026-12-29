/*
 * Backup/restore DRILL (wave 6, lane 7): end-to-end scenarios over the
 * real sync modules, as opposed to the unit coverage in sync.test.ts /
 * wiring-sync.test.ts. Each test plays the whole user story:
 *
 *   1. Device A backs up -> fresh device B restores -> libraries match,
 *      private entry completes through the real importPrivate queue,
 *      and restoring the same bundle again changes nothing.
 *   2. Wrong passphrase mid-restore: clean DECRYPT_FAILED, the local
 *      library is byte-identical afterwards, and the correct
 *      passphrase still works (no lockout / poisoned state).
 *   3. Keep-both conflicts: both devices edit the same documents after
 *      a shared restore; restoring A's newer backup onto B keeps B's
 *      conflicting edits by default, still applies the safe parts
 *      (new / changed / words / overrides), never deletes local-only
 *      documents, and only an explicit use-incoming choice replaces a
 *      conflict.
 *   4. WebDAV keep-both convergence: two devices diverge against one
 *      server copy; the stale upload conflicts instead of overwriting,
 *      the remote bundle is reviewed and merged locally, the merged
 *      library uploads, and the other device downloads and converges.
 *      The server only ever holds ciphertext.
 *
 * The harness below mirrors the SyncPanel coordinator path
 * (decryptBundle -> planImport -> decideApplyPlan -> apply; private
 * documents held in createPrivate until importPrivate re-encrypts them
 * under a new id). The only double is the WebDAV transport: an
 * in-memory file with ETag/conditional-PUT semantics, so no network or
 * server process is involved. All crypto is real WebCrypto at the
 * production PBKDF2 cost.
 */
import { describe, expect, it } from "vitest";
import {
  SyncBundleError,
  backupFilename,
  decryptBundle,
  encryptBundle,
  hashDocument,
  inspectBundle,
  isBundleText,
  planImport,
  type BundleDocument,
  type LibraryBundle,
} from "../src/sync/bundle";
import {
  InMemoryCredentialStore,
  WebDavSyncClient,
  createSyncState,
  type FetchLike,
  type SyncState,
} from "../src/sync/webdav";
import {
  decideApplyPlan,
  defaultConflictChoices,
  defaultOverrideChoices,
  defaultSelectedIds,
  type ApplyDecision,
  type ConflictChoice,
  type OverrideChoice,
} from "../src/screens/libraryWiring";
import {
  PRIVATE_TITLE,
  decryptDocument,
  encryptDocument,
  importPrivate,
  type PrivatePlaintext,
} from "../src/journal";

const BACKUP_PASS = "drill backup passphrase 7";
const ENTRY_PASS = "drill private entry passphrase";
const T0 = 1_700_000_000_000;

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function doc(overrides: Partial<BundleDocument> = {}): BundleDocument {
  return {
    schemaVersion: 1,
    id: "doc-song",
    title: "Drill Song",
    bodyJson: '{"type":"doc","content":[]}',
    bodyText: "drill lyrics version one",
    createdAt: T0,
    updatedAt: T0 + 1_000,
    docType: "song",
    metadata: { bpm: 92, tags: ["drill"], folder: "Album" },
    ...overrides,
  };
}

const PRIVATE_PLAINTEXT: PrivatePlaintext = {
  title: "Secret drill journal",
  bodyJson: '{"type":"doc","content":[]}',
  bodyText: "private drill words nobody else reads",
  metadata: { tags: ["private-drill"] },
};

/** A private document exactly as stored: id-bound ciphertext only. */
async function privateDoc(id = "doc-private"): Promise<BundleDocument> {
  const stored = await encryptDocument(PRIVATE_PLAINTEXT, ENTRY_PASS, {
    documentId: id,
  });
  return doc({
    id,
    title: stored.title,
    bodyJson: stored.bodyJson,
    bodyText: stored.bodyText,
    docType: "journal",
    metadata: { ...stored.metadata },
  });
}

/** Device A's starting library: several workspaces + words/overrides. */
async function sourceLibrary(): Promise<LibraryBundle> {
  return {
    documents: [
      doc(),
      doc({
        id: "doc-novel",
        title: "Drill Chapter",
        bodyText: "novel drill words",
        docType: "novel",
        metadata: { goalWords: 80_000 },
        updatedAt: T0 + 2_000,
      }),
      doc({
        id: "doc-screenplay",
        title: "Drill Scene",
        bodyText: "INT. STUDIO - NIGHT",
        docType: "screenplay",
        metadata: {},
        updatedAt: T0 + 3_000,
      }),
      await privateDoc(),
    ],
    savedWords: ["midnight", "velvet"],
    overrides: { midnight: "M IH1 D N AY2 T" },
  };
}

// ---------------------------------------------------------------------------
// Device harness (mirrors the SyncPanel coordinator apply path)
// ---------------------------------------------------------------------------

interface Device {
  library: LibraryBundle;
}

function freshDevice(): Device {
  return { library: { documents: [], savedWords: [], overrides: {} } };
}

function deviceWith(library: LibraryBundle): Device {
  return { library: structuredClone(library) };
}

function snapshot(device: Device): string {
  return JSON.stringify(device.library);
}

function byId(library: LibraryBundle): Map<string, BundleDocument> {
  return new Map(library.documents.map((d) => [d.id, d]));
}

/**
 * Apply an ApplyDecision the way SyncPanel does: create/replace upsert,
 * saved words union, overrides merge, keep-local untouched, local-only
 * never deleted. createPrivate is NOT applied here — those wait for
 * their entry passphrase (completePrivateQueue below).
 */
function applyDecision(device: Device, decision: ApplyDecision): void {
  const docs = byId(device.library);
  for (const incoming of [...decision.create, ...decision.replace]) {
    docs.set(incoming.id, structuredClone(incoming));
  }
  device.library.documents = [...docs.values()];
  const words = new Set(device.library.savedWords ?? []);
  for (const word of decision.addSavedWords) words.add(word);
  device.library.savedWords = [...words];
  device.library.overrides = {
    ...(device.library.overrides ?? {}),
    ...decision.applyOverrides,
  };
}

interface RestoreOutcome {
  plan: Awaited<ReturnType<typeof planImport>>;
  decision: ApplyDecision;
}

/**
 * One full restore: decrypt -> plan -> decide (UI defaults unless the
 * drill passes explicit choices) -> apply. A decrypt failure throws
 * before anything is planned or written.
 */
async function restoreBundle(
  device: Device,
  bundleText: string,
  passphrase: string,
  choices: {
    conflictChoices?: Record<string, ConflictChoice>;
    overrideChoices?: Record<string, OverrideChoice>;
  } = {},
): Promise<RestoreOutcome> {
  const bundle = await decryptBundle(bundleText, passphrase);
  const plan = await planImport(bundle, device.library);
  const decision = decideApplyPlan(plan, {
    conflictChoices: {
      ...defaultConflictChoices(plan),
      ...(choices.conflictChoices ?? {}),
    },
    overrideChoices: {
      ...defaultOverrideChoices(plan),
      ...(choices.overrideChoices ?? {}),
    },
    selectedIds: defaultSelectedIds(plan),
  });
  applyDecision(device, decision);
  return { plan, decision };
}

/**
 * Complete the private queue exactly as SyncPanel does: importPrivate
 * decrypts under the bundle id and re-encrypts under a fresh local id.
 * Returns the new local ids.
 */
async function completePrivateQueue(
  device: Device,
  decision: ApplyDecision,
  entryPassphrase: string,
): Promise<string[]> {
  const newIds: string[] = [];
  for (const queued of decision.createPrivate) {
    const newId = `${queued.id}-restored`;
    const payload = await importPrivate(
      {
        id: queued.id,
        title: queued.title,
        bodyJson: queued.bodyJson,
        bodyText: queued.bodyText,
        docType: queued.docType,
        metadata: queued.metadata,
      },
      entryPassphrase,
      newId,
    );
    device.library.documents.push({
      schemaVersion: 1,
      id: payload.id,
      title: payload.title,
      bodyJson: payload.bodyJson,
      bodyText: payload.bodyText,
      createdAt: queued.createdAt,
      updatedAt: queued.updatedAt,
      docType: payload.docType ?? "journal",
      metadata: { ...payload.metadata },
    });
    newIds.push(newId);
  }
  return newIds;
}

// ---------------------------------------------------------------------------
// 1. Round-trip onto a fresh device
// ---------------------------------------------------------------------------

describe("backup/restore drill: encrypted bundle round-trip", () => {
  it("device A backs up, fresh device B restores an identical library, re-restore is a no-op", async () => {
    const source = await sourceLibrary();
    const deviceA = deviceWith(source);
    const createdAt = new Date("2026-12-28T15:35:00.000Z");

    // --- Backup on A: a named, inspectable, ciphertext-only file. ---
    const bundleText = await encryptBundle(deviceA.library, BACKUP_PASS, {
      deviceId: "device-a",
      createdAt,
    });
    expect(backupFilename(createdAt, "Device A")).toMatch(
      /^versopad-backup-\d{4}-\d{2}-\d{2}-\d{4}-device-a\.versopad-backup$/,
    );
    expect(isBundleText(bundleText)).toBe(true);
    expect(inspectBundle(bundleText)).toMatchObject({
      formatVersion: 1,
      createdAt: createdAt.toISOString(),
    });
    for (const secret of [
      "Drill Song",
      "drill lyrics",
      "novel drill words",
      "private drill words",
      "velvet",
      BACKUP_PASS,
      ENTRY_PASS,
    ]) {
      expect(bundleText).not.toContain(secret);
    }

    // --- Restore on fresh B with the UI defaults. ---
    const deviceB = freshDevice();
    const first = await restoreBundle(deviceB, bundleText, BACKUP_PASS);
    expect(first.plan.counts).toEqual({
      new: 4,
      changed: 0,
      conflict: 0,
      unchanged: 0,
    });
    expect(first.plan.localOnlyIds).toEqual([]);
    // Plain documents land immediately; the private entry is held for
    // its own passphrase and no plaintext reaches B's store.
    expect(first.decision.counts.create).toBe(3);
    expect(first.decision.counts.createPrivate).toBe(1);
    expect(snapshot(deviceB)).not.toContain("private drill words");
    expect(byId(deviceB.library).has("doc-private")).toBe(false);

    const plainSource = source.documents.filter((d) => d.id !== "doc-private");
    for (const original of plainSource) {
      const restored = byId(deviceB.library).get(original.id);
      expect(restored).toEqual(original);
      expect(await hashDocument(restored!)).toBe(await hashDocument(original));
    }
    expect(deviceB.library.savedWords).toEqual(["midnight", "velvet"]);
    expect(deviceB.library.overrides).toEqual({
      midnight: "M IH1 D N AY2 T",
    });

    // --- Private queue completes under a new id, still locked. ---
    const [restoredPrivateId] = await completePrivateQueue(
      deviceB,
      first.decision,
      ENTRY_PASS,
    );
    const restoredPrivate = byId(deviceB.library).get(restoredPrivateId)!;
    expect(restoredPrivate.title).toBe(PRIVATE_TITLE);
    expect(restoredPrivate.bodyText).toBe("");
    expect(snapshot(deviceB)).not.toContain("private drill words");
    // It really is the same entry: the entry passphrase unlocks it
    // under its new id binding.
    expect(
      await decryptDocument(
        { bodyJson: restoredPrivate.bodyJson, metadata: restoredPrivate.metadata },
        ENTRY_PASS,
        { documentId: restoredPrivateId },
      ),
    ).toEqual(PRIVATE_PLAINTEXT);

    // --- Restoring the same bundle again changes nothing. ---
    // Plain documents classify unchanged; the private entry (re-keyed
    // under a new local id on import) is offered to the private queue
    // again but is never auto-applied, so no silent duplicate appears.
    const before = snapshot(deviceB);
    const second = await restoreBundle(deviceB, bundleText, BACKUP_PASS);
    expect(second.plan.counts).toEqual({
      new: 1, // the private entry under its original bundle id
      changed: 0,
      conflict: 0,
      unchanged: 3,
    });
    expect(second.decision.counts.create).toBe(0);
    expect(second.decision.counts.replace).toBe(0);
    expect(second.decision.counts.createPrivate).toBe(1);
    expect(second.decision.addSavedWords).toEqual([]);
    expect(second.decision.applyOverrides).toEqual({});
    expect(snapshot(deviceB)).toBe(before);
  });
});

// ---------------------------------------------------------------------------
// 2. Wrong passphrase
// ---------------------------------------------------------------------------

describe("backup/restore drill: wrong passphrase", () => {
  it("fails clean, leaves the local library byte-identical, then the right passphrase works", async () => {
    const source = await sourceLibrary();
    const bundleText = await encryptBundle(source, BACKUP_PASS, {
      deviceId: "device-a",
    });

    // B already has work of its own that must survive the failed try.
    const deviceB = deviceWith({
      documents: [
        doc({
          id: "doc-b-only",
          title: "B Only Draft",
          bodyText: "written on B, never backed up",
          updatedAt: T0 + 5_000,
        }),
      ],
      savedWords: ["bword"],
      overrides: { bword: "B IY1 W ER1 D" },
    });
    const before = snapshot(deviceB);

    const wrong = await restoreBundle(deviceB, bundleText, "not the passphrase")
      .then(
        () => null,
        (error: unknown) => error,
      );
    expect(wrong).toBeInstanceOf(SyncBundleError);
    expect(wrong).toMatchObject({ code: "DECRYPT_FAILED" });
    expect((wrong as Error).message).toContain("Nothing was imported");
    expect(snapshot(deviceB)).toBe(before);

    // An empty passphrase is its own clean refusal, also no writes.
    await expect(restoreBundle(deviceB, bundleText, "")).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(snapshot(deviceB)).toBe(before);

    // No lockout or poisoned state: the correct passphrase restores,
    // and B's own document is kept (local-only is never deleted).
    const outcome = await restoreBundle(deviceB, bundleText, BACKUP_PASS);
    expect(outcome.plan.localOnlyIds).toEqual(["doc-b-only"]);
    const docs = byId(deviceB.library);
    expect(docs.get("doc-b-only")?.bodyText).toBe(
      "written on B, never backed up",
    );
    expect(docs.get("doc-song")?.bodyText).toBe("drill lyrics version one");
    expect(deviceB.library.savedWords).toEqual([
      "bword",
      "midnight",
      "velvet",
    ]);
  });
});

// ---------------------------------------------------------------------------
// 3. Keep-both conflicts on restore
// ---------------------------------------------------------------------------

describe("backup/restore drill: keep-both conflicts", () => {
  it("diverged edits keep local by default, safe parts still apply, explicit choice replaces only the chosen conflict", async () => {
    // Shared starting point: A backs up, B restores.
    const base: LibraryBundle = {
      documents: [
        doc(), // doc-song: both sides will edit, B later -> conflict
        doc({
          id: "doc-novel",
          title: "Drill Chapter",
          bodyText: "novel version one",
          docType: "novel",
          metadata: {},
          updatedAt: T0 + 2_000,
        }), // both sides edit at the same time -> conflict
        doc({
          id: "doc-poem",
          title: "Drill Poem",
          bodyText: "poem version one",
          docType: "poem",
          metadata: {},
          updatedAt: T0 + 2_000,
        }), // only A edits, newer -> changed
        doc({
          id: "doc-general",
          title: "Drill Notes",
          bodyText: "notes version one",
          docType: "general",
          metadata: {},
          updatedAt: T0 + 2_000,
        }), // nobody edits -> unchanged
      ],
      savedWords: ["midnight"],
      overrides: { midnight: "M IH1 D N AY2 T" },
    };
    const deviceA = deviceWith(base);
    const deviceB = freshDevice();
    await restoreBundle(
      deviceB,
      await encryptBundle(deviceA.library, BACKUP_PASS),
      BACKUP_PASS,
    );

    // --- Both devices diverge. ---
    const edit = (
      device: Device,
      id: string,
      bodyText: string,
      updatedAt: number,
    ) => {
      const target = byId(device.library).get(id)!;
      target.bodyText = bodyText;
      target.updatedAt = updatedAt;
    };
    edit(deviceA, "doc-song", "A lyrics rewrite", T0 + 10_000);
    edit(deviceB, "doc-song", "B lyrics rewrite (later)", T0 + 20_000);
    edit(deviceA, "doc-novel", "A chapter rewrite", T0 + 10_000);
    edit(deviceB, "doc-novel", "B chapter rewrite", T0 + 10_000); // same clock
    edit(deviceA, "doc-poem", "poem version two from A", T0 + 10_000);
    deviceA.library.documents.push(
      doc({
        id: "doc-a-only",
        title: "Only On A",
        bodyText: "started on A after the shared backup",
        updatedAt: T0 + 10_000,
      }),
    );
    deviceB.library.documents.push(
      doc({
        id: "doc-b-only",
        title: "Only On B",
        bodyText: "started on B, in no backup",
        updatedAt: T0 + 20_000,
      }),
    );
    deviceA.library.savedWords = ["midnight", "aurora"];
    deviceA.library.overrides = {
      midnight: "M IH1 D N AY2 T AH0", // differs from B -> override conflict
      aurora: "ER0 R AO1 R AH0", // new on A -> safe to add
    };

    // --- A backs up again; B restores with defaults (keep both). ---
    const bundleText = await encryptBundle(deviceA.library, BACKUP_PASS, {
      deviceId: "device-a",
    });
    const outcome = await restoreBundle(deviceB, bundleText, BACKUP_PASS);

    expect(outcome.plan.counts).toEqual({
      new: 1,
      changed: 1,
      conflict: 2,
      unchanged: 1,
    });
    expect(outcome.plan.localOnlyIds).toEqual(["doc-b-only"]);
    expect(outcome.plan.newSavedWords).toEqual(["aurora"]);
    expect(outcome.plan.newOverrides).toEqual({
      aurora: "ER0 R AO1 R AH0",
    });
    expect(outcome.plan.overrideConflicts).toEqual([
      {
        word: "midnight",
        local: "M IH1 D N AY2 T",
        incoming: "M IH1 D N AY2 T AH0",
      },
    ]);
    for (const entry of outcome.plan.entries) {
      if (entry.classification === "conflict") {
        expect(entry.requiresUserChoice).toBe(true);
        expect(entry.recommendedAction).toBe("keep-local");
        expect(entry.incomingHash).not.toBe(entry.localHash);
      }
    }
    expect(outcome.decision.counts).toMatchObject({
      create: 1,
      replace: 1, // only the strictly-newer poem
      keepLocal: 3, // two conflicts + the unchanged notes
      localOnly: 1,
    });

    const docs = byId(deviceB.library);
    // Conflicts: B's edits survive; A's versions are not lost either —
    // they remain in the plan entries (and the bundle) for the choice.
    expect(docs.get("doc-song")?.bodyText).toBe("B lyrics rewrite (later)");
    expect(docs.get("doc-novel")?.bodyText).toBe("B chapter rewrite");
    const songEntry = outcome.plan.entries.find((e) => e.id === "doc-song")!;
    expect(songEntry.incoming.bodyText).toBe("A lyrics rewrite");
    // Safe parts applied around the conflicts.
    expect(docs.get("doc-poem")?.bodyText).toBe("poem version two from A");
    expect(docs.get("doc-a-only")?.bodyText).toBe(
      "started on A after the shared backup",
    );
    expect(docs.get("doc-b-only")?.bodyText).toBe(
      "started on B, in no backup",
    );
    expect(docs.get("doc-general")?.bodyText).toBe("notes version one");
    expect(deviceB.library.savedWords).toEqual(["midnight", "aurora"]);
    expect(deviceB.library.overrides).toEqual({
      midnight: "M IH1 D N AY2 T", // conflict kept local
      aurora: "ER0 R AO1 R AH0",
    });

    // --- Explicit choice: take A's song + A's pronunciation only. ---
    // Re-deciding the same plan (what the review UI does when the user
    // flips a radio) replaces exactly the chosen conflict.
    const chosen = decideApplyPlan(outcome.plan, {
      conflictChoices: { "doc-song": "use-incoming" },
      overrideChoices: { midnight: "use-incoming" },
      // Missing selectedIds entries default to selected, as in the UI.
      selectedIds: {},
    });
    // new/changed were already applied above; applying this decision
    // again is idempotent for them and flips only the chosen conflict.
    applyDecision(deviceB, chosen);
    const after = byId(deviceB.library);
    expect(after.get("doc-song")?.bodyText).toBe("A lyrics rewrite");
    expect(after.get("doc-novel")?.bodyText).toBe("B chapter rewrite");
    expect(deviceB.library.overrides?.midnight).toBe("M IH1 D N AY2 T AH0");
  });
});

// ---------------------------------------------------------------------------
// 4. WebDAV keep-both convergence
// ---------------------------------------------------------------------------

/**
 * In-memory WebDAV transport double: one stored file, ETags, and
 * conditional PUT (If-Match / If-None-Match) semantics. This stands in
 * for the server only; the client, crypto, and merge logic are real.
 */
class FakeDavServer {
  stored: string | null = null;
  #etagCounter = 0;
  readonly methods: string[] = [];

  get etag(): string {
    return `"drill-etag-${this.#etagCounter}"`;
  }

  readonly fetch: FetchLike = async (_url, init) => {
    this.methods.push(init.method);
    const reply = (
      status: number,
      body = "",
      headers: Record<string, string> = {},
    ) => ({
      status,
      headers: {
        get: (name: string) => headers[name.toLowerCase()] ?? null,
      },
      text: async () => body,
    });
    switch (init.method) {
      case "PROPFIND": {
        if (this.stored === null) return reply(404);
        return reply(
          207,
          '<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"><d:response>' +
            "<d:href>/dav/VersoPad/versopad-library.versopad-backup</d:href>" +
            `<d:propstat><d:prop><d:getetag>${this.etag}</d:getetag>` +
            "<d:getlastmodified>Mon, 28 Dec 2026 22:59:00 GMT</d:getlastmodified>" +
            `<d:getcontentlength>${this.stored.length}</d:getcontentlength>` +
            "<d:resourcetype/></d:prop></d:propstat></d:response></d:multistatus>",
        );
      }
      case "MKCOL":
        return reply(201);
      case "PUT": {
        if (init.headers["If-None-Match"] === "*" && this.stored !== null) {
          return reply(412);
        }
        const ifMatch = init.headers["If-Match"];
        if (ifMatch !== undefined && ifMatch !== this.etag) return reply(412);
        this.stored = init.body ?? "";
        this.#etagCounter += 1;
        return reply(201, "", { etag: this.etag });
      }
      case "GET":
        return this.stored === null
          ? reply(404)
          : reply(200, this.stored, { etag: this.etag });
      default:
        return reply(405);
    }
  };
}

async function davClient(server: FakeDavServer): Promise<WebDavSyncClient> {
  const credentials = new InMemoryCredentialStore();
  await credentials.set({ username: "drill", password: "server-app-password" });
  return new WebDavSyncClient({
    config: { baseUrl: "https://dav.example.com/dav/" },
    credentialStore: credentials,
    fetch: server.fetch,
  });
}

describe("backup/restore drill: WebDAV keep-both convergence", () => {
  it("stale upload conflicts, remote is merged keep-both, both devices converge on ciphertext only", async () => {
    const server = new FakeDavServer();
    const dav = await davClient(server);

    // Device A syncs first.
    const deviceA = deviceWith({
      documents: [
        doc({ bodyText: "shared song, A version", updatedAt: T0 + 1_000 }),
        doc({
          id: "doc-a-only",
          title: "Only On A",
          bodyText: "A-only drill words",
          updatedAt: T0 + 1_000,
        }),
      ],
      savedWords: ["midnight"],
      overrides: {},
    });
    let stateA: SyncState = createSyncState("device-a");
    const uploadA = await dav.uploadBundle({
      library: deviceA.library,
      passphrase: BACKUP_PASS,
      state: stateA,
    });
    expect(uploadA.status).toBe("uploaded");
    if (uploadA.status !== "uploaded") throw new Error("unreachable");
    stateA = uploadA.state;
    const remoteAfterA = server.stored!;
    expect(remoteAfterA).toContain("VERSOPAD-BACKUP");
    for (const secret of ["shared song", "A-only drill words", BACKUP_PASS]) {
      expect(remoteAfterA).not.toContain(secret);
    }

    // Device B has diverged offline and never synced: its upload must
    // conflict, keep both copies, and leave server + B state untouched.
    const deviceB = deviceWith({
      documents: [
        doc({
          bodyText: "shared song, B version (newer)",
          updatedAt: T0 + 9_000,
        }),
        doc({
          id: "doc-b-only",
          title: "Only On B",
          bodyText: "B-only drill words",
          updatedAt: T0 + 9_000,
        }),
      ],
      savedWords: ["velvet"],
      overrides: {},
    });
    const stateB = createSyncState("device-b");
    const uploadB = await dav.uploadBundle({
      library: deviceB.library,
      passphrase: BACKUP_PASS,
      state: stateB,
    });
    expect(uploadB.status).toBe("conflict");
    if (uploadB.status !== "conflict") throw new Error("unreachable");
    expect(server.stored).toBe(remoteAfterA); // never overwritten
    expect(uploadB.state).toEqual(stateB); // state untouched
    expect(uploadB.remoteBundleText).toBe(remoteAfterA);

    // B reviews the server copy keep-both: B's newer shared song is
    // kept, A's document and word merge in, nothing is deleted.
    const reviewed = await restoreBundle(
      deviceB,
      uploadB.remoteBundleText,
      BACKUP_PASS,
    );
    expect(reviewed.plan.counts).toEqual({
      new: 1,
      changed: 0,
      conflict: 1,
      unchanged: 0,
    });
    expect(reviewed.plan.localOnlyIds).toEqual(["doc-b-only"]);
    let docsB = byId(deviceB.library);
    expect(docsB.get("doc-song")?.bodyText).toBe(
      "shared song, B version (newer)",
    );
    expect(docsB.get("doc-a-only")?.bodyText).toBe("A-only drill words");
    expect(docsB.get("doc-b-only")?.bodyText).toBe("B-only drill words");
    expect(deviceB.library.savedWords).toEqual(["velvet", "midnight"]);

    // B uploads the merged library, now basing its state on the
    // reviewed remote ETag (what the coordinator persists after the
    // merge) — this time it goes through without forcing.
    const mergedUpload = await dav.uploadBundle({
      library: deviceB.library,
      passphrase: BACKUP_PASS,
      state: {
        ...stateB,
        remoteEtag: uploadB.remoteEtag,
        remoteLastModified: uploadB.remoteLastModified,
      },
    });
    expect(mergedUpload.status).toBe("uploaded");
    if (mergedUpload.status !== "uploaded") throw new Error("unreachable");
    expect(server.stored).not.toBe(remoteAfterA);
    for (const secret of ["B version", "B-only drill words", BACKUP_PASS]) {
      expect(server.stored).not.toContain(secret);
    }

    // A downloads: wrong passphrase first (clean failure, remote and
    // local untouched), then the real merge. B's shared song is
    // strictly newer, so A adopts it; B's document arrives as new.
    const beforeA = snapshot(deviceA);
    await expect(
      dav.downloadBundle({ passphrase: "wrong again", state: stateA }),
    ).rejects.toMatchObject({ code: "DECRYPT_FAILED" });
    expect(snapshot(deviceA)).toBe(beforeA);

    const downloaded = await dav.downloadBundle({
      passphrase: BACKUP_PASS,
      state: stateA,
    });
    const planA = await planImport(downloaded.bundle, deviceA.library);
    expect(planA.counts).toEqual({
      new: 1,
      changed: 1,
      conflict: 0,
      unchanged: 1,
    });
    applyDecision(
      deviceA,
      decideApplyPlan(planA, {
        conflictChoices: defaultConflictChoices(planA),
        overrideChoices: defaultOverrideChoices(planA),
        selectedIds: defaultSelectedIds(planA),
      }),
    );
    stateA = downloaded.state;
    expect(stateA.remoteEtag).toBe(downloaded.etag);

    // Converged: same document set and same shared content both sides.
    const docsA = byId(deviceA.library);
    docsB = byId(deviceB.library);
    expect([...docsA.keys()].sort()).toEqual([...docsB.keys()].sort());
    for (const [id, docB] of docsB) {
      expect(docsA.get(id)?.bodyText).toBe(docB.bodyText);
      expect(await hashDocument(docsA.get(id)!)).toBe(
        await hashDocument(docB),
      );
    }
    expect(deviceA.library.savedWords).toEqual(["midnight", "velvet"]);
  });
});
