/*
 * S9 cloud sync tests: encrypted bundles (real WebCrypto) + WebDAV
 * adapter against a local mock WebDAV server (node http, in this file).
 * The mock asserts what a real server would see: ciphertext only.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BUNDLE_EXTENSION,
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
  WebDavSyncError,
  createSyncState,
  parseSyncState,
  validateWebDavBaseUrl,
} from "../src/sync/webdav";

const PASS = "correct horse battery staple 42";

function doc(overrides: Partial<BundleDocument> = {}): BundleDocument {
  return {
    schemaVersion: 1,
    id: "doc-1",
    title: "Midnight Secret Song",
    bodyJson: '{"type":"doc","content":[]}',
    bodyText: "these are the secret lyrics",
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_100_000,
    docType: "song",
    metadata: { bpm: 92, tags: ["dark"], folder: "Album" },
    ...overrides,
  };
}

function library(overrides: Partial<LibraryBundle> = {}): LibraryBundle {
  return {
    documents: [
      doc(),
      doc({
        id: "doc-2",
        title: "Chapter One",
        bodyText: "novel words here",
        docType: "novel",
        metadata: { goalWords: 80000 },
        updatedAt: 1_700_000_200_000,
      }),
      // Private doc exactly as stored: ciphertext-inside-ciphertext.
      doc({
        id: "doc-private",
        title: "Private entry",
        bodyJson: "c2VjcmV0Y2lwaGVydGV4dA==",
        bodyText: "",
        docType: "journal",
        metadata: {
          private: true,
          crypto: { salt: "AAAAAAAAAAAAAAAAAAAAAA==", iv: "AAAAAAAAAAAAAAAA", iterations: 210_000 },
        },
      }),
    ],
    savedWords: ["midnight", "velvet"],
    overrides: { midnight: "M IH1 D N AY2 T" },
    ...overrides,
  };
}

describe("encrypted backup bundles", () => {
  it("round-trips the full library incl. docType/metadata/saved words/overrides", async () => {
    const text = await encryptBundle(library(), PASS, { deviceId: "note10" });
    expect(isBundleText(text)).toBe(true);
    const header = inspectBundle(text);
    expect(header.formatVersion).toBe(1);
    expect(header.iterations).toBeGreaterThanOrEqual(210_000);
    // No plaintext leaks in the serialized bundle.
    for (const secret of ["Midnight Secret Song", "secret lyrics", "novel words", "velvet", PASS]) {
      expect(text).not.toContain(secret);
    }
    const decrypted = await decryptBundle(text, PASS);
    expect(decrypted.documents).toEqual(library().documents);
    expect(decrypted.savedWords).toEqual(["midnight", "velvet"]);
    expect(decrypted.overrides).toEqual({ midnight: "M IH1 D N AY2 T" });
    expect(decrypted.deviceId).toBe("note10");
    expect(decrypted.createdAt).toBe(header.createdAt);
  });

  it("uses a fresh salt/IV every time (same library, different ciphertext)", async () => {
    const a = await encryptBundle(library(), PASS);
    const b = await encryptBundle(library(), PASS);
    expect(a).not.toBe(b);
    expect(JSON.parse(a).kdf.salt).not.toBe(JSON.parse(b).kdf.salt);
    expect(JSON.parse(a).cipher.iv).not.toBe(JSON.parse(b).cipher.iv);
  });

  it("wrong passphrase, tamper, and downgrade are one clean error", async () => {
    const text = await encryptBundle(library(), PASS);
    const attempts: Array<() => Promise<unknown>> = [
      () => decryptBundle(text, "wrong passphrase entirely"),
      () => decryptBundle(text, PASS + " "), // trailing space is a different passphrase
      () => {
        const env = JSON.parse(text);
        // Flip one ciphertext character.
        env.ciphertext = (env.ciphertext[0] === "A" ? "B" : "A") + env.ciphertext.slice(1);
        return decryptBundle(JSON.stringify(env), PASS);
      },
      () => {
        const env = JSON.parse(text);
        env.createdAt = "2030-01-01T00:00:00.000Z"; // header is AAD-bound
        return decryptBundle(JSON.stringify(env), PASS);
      },
      () => {
        const env = JSON.parse(text);
        env.kdf.iterations = 1_000; // downgrade attempt
        return decryptBundle(JSON.stringify(env), PASS);
      },
      () => {
        const env = JSON.parse(text);
        env.kdf.hash = "SHA-1"; // weaker algorithm claim
        return decryptBundle(JSON.stringify(env), PASS);
      },
      () => {
        const env = JSON.parse(text);
        env.ciphertext = env.ciphertext.slice(0, -8); // truncation
        return decryptBundle(JSON.stringify(env), PASS);
      },
    ];
    for (const attempt of attempts) {
      const err = await attempt().catch((e: unknown) => e);
      expect(err).toBeInstanceOf(SyncBundleError);
      expect((err as SyncBundleError).code).toBe("DECRYPT_FAILED");
      expect((err as SyncBundleError).message).toContain("Nothing was imported");
    }
  });

  it("rejects non-bundles and future versions distinctly", async () => {
    await expect(decryptBundle("just some lyrics", PASS)).rejects.toMatchObject({
      code: "INVALID_BUNDLE",
    });
    await expect(decryptBundle('{"app":"VersoPad","documents":[]}', PASS)).rejects.toMatchObject({
      code: "INVALID_BUNDLE",
    });
    const text = await encryptBundle(library(), PASS);
    const env = JSON.parse(text);
    env.formatVersion = 99;
    await expect(decryptBundle(JSON.stringify(env), PASS)).rejects.toMatchObject({
      code: "UNSUPPORTED_VERSION",
    });
    expect(isBundleText("nope")).toBe(false);
  });

  it("refuses unlocked private plaintext and duplicate ids", async () => {
    const leaking = library({
      documents: [
        doc({
          id: "p1",
          title: "Real Private Title",
          bodyText: "readable private words",
          metadata: { private: true },
        }),
      ],
    });
    const err = await encryptBundle(leaking, PASS).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SyncBundleError);
    expect((err as SyncBundleError).code).toBe("INVALID_INPUT");
    expect((err as SyncBundleError).documentIds).toEqual(["p1"]);

    await expect(
      encryptBundle({ documents: [doc(), doc()] }, PASS),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(encryptBundle(library(), "")).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
  });

  it("backup filename is versioned, sortable, sanitized", () => {
    const name = backupFilename(new Date(2026, 11, 28, 15, 35), "Jane's Note10+!");
    expect(name).toBe(`versopad-backup-2026-12-28-1535-jane-s-note10${BUNDLE_EXTENSION}`);
    expect(backupFilename(new Date(2026, 0, 2, 3, 4))).toBe(
      "versopad-backup-2026-01-02-0304.versopad-backup",
    );
  });

  it("planImport classifies new/changed/conflict/unchanged and never deletes", async () => {
    const local: LibraryBundle = {
      documents: [
        doc(), // unchanged
        doc({ id: "doc-2", title: "Old Title", updatedAt: 1_000 }), // incoming newer
        doc({ id: "doc-3", title: "Local Edit", updatedAt: 5_000 }), // incoming older, differs
        doc({ id: "doc-4", title: "Same Time Local", updatedAt: 7_000 }), // equal time, differs
        doc({ id: "doc-local-only", title: "Only Here" }),
      ],
      savedWords: ["midnight"],
      overrides: { midnight: "M IH1 D N AY2 T", velvet: "V EH1 L V AH0 T" },
    };
    const incoming: LibraryBundle = {
      documents: [
        doc(),
        doc({ id: "doc-2", title: "New Title", updatedAt: 2_000 }),
        doc({ id: "doc-3", title: "Stale Backup Edit", updatedAt: 4_000 }),
        doc({ id: "doc-4", title: "Same Time Remote", updatedAt: 7_000 }),
        doc({ id: "doc-5", title: "Brand New" }),
      ],
      savedWords: ["midnight", "crimson"],
      overrides: { midnight: "M IH1 D N AY2 T", velvet: "V EH1 L V IH0 T", crimson: "K R IH1 M Z AH0 N" },
    };
    const plan = await planImport(incoming, local);
    expect(plan.counts).toEqual({ new: 1, changed: 1, conflict: 2, unchanged: 1 });
    const byId = new Map(plan.entries.map((e) => [e.id, e]));
    expect(byId.get("doc-1")).toMatchObject({ classification: "unchanged", recommendedAction: "none" });
    expect(byId.get("doc-2")).toMatchObject({ classification: "changed", recommendedAction: "replace", requiresUserChoice: false });
    expect(byId.get("doc-3")).toMatchObject({ classification: "conflict", recommendedAction: "keep-local", requiresUserChoice: true });
    expect(byId.get("doc-4")).toMatchObject({ classification: "conflict", requiresUserChoice: true });
    expect(byId.get("doc-5")).toMatchObject({ classification: "new", recommendedAction: "create" });
    expect(plan.localOnlyIds).toEqual(["doc-local-only"]);
    expect(plan.newSavedWords).toEqual(["crimson"]);
    expect(plan.newOverrides).toEqual({ crimson: "K R IH1 M Z AH0 N" });
    expect(plan.overrideConflicts).toEqual([
      { word: "velvet", local: "V EH1 L V AH0 T", incoming: "V EH1 L V IH0 T" },
    ]);
    // Hash is content-sensitive and stable.
    expect(await hashDocument(doc())).toBe(await hashDocument(doc()));
    expect(await hashDocument(doc())).not.toBe(await hashDocument(doc({ bodyText: "changed" })));
  });
});

// ---------------------------------------------------------------------------
// Mock WebDAV server
// ---------------------------------------------------------------------------

interface StoredFile { body: string; etag: string; lastModified: string }

class MockWebDav {
  files = new Map<string, StoredFile>();
  collections = new Set<string>(["/dav"]);
  requests: Array<{ method: string; path: string; body: string }> = [];
  #counter = 0;
  server: Server;
  baseUrl = "";

  constructor(private password: string) {
    this.server = createServer((req, res) => void this.handle(req, res));
  }

  async listen(): Promise<void> {
    await new Promise<void>((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    const address = this.server.address();
    if (typeof address !== "object" || address === null) throw new Error("no address");
    this.baseUrl = `http://127.0.0.1:${address.port}/dav/`;
  }

  async close(): Promise<void> {
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  #authorized(req: IncomingMessage): boolean {
    const expected = "Basic " + Buffer.from(`jane:${this.password}`).toString("base64");
    return req.headers.authorization === expected;
  }

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname).replace(/\/+$/, "") || "/";
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks).toString("utf8");
    this.requests.push({ method: req.method ?? "", path, body });

    if (!this.#authorized(req)) {
      res.writeHead(401, { "WWW-Authenticate": 'Basic realm="dav"' });
      res.end("unauthorized");
      return;
    }
    const file = this.files.get(path);
    switch (req.method) {
      case "PROPFIND": {
        const depth = req.headers.depth ?? "0";
        const entries: Array<{ href: string; file?: StoredFile; collection: boolean }> = [];
        if (file) entries.push({ href: path, file, collection: false });
        else if (this.collections.has(path)) {
          entries.push({ href: path + "/", collection: true });
          if (depth === "1") {
            for (const [p, f] of this.files) {
              if (p.startsWith(path + "/") && !p.slice(path.length + 1).includes("/")) {
                entries.push({ href: p, file: f, collection: false });
              }
            }
            for (const c of this.collections) {
              if (c !== path && c.startsWith(path + "/") && !c.slice(path.length + 1).includes("/")) {
                entries.push({ href: c + "/", collection: true });
              }
            }
          }
        } else {
          res.writeHead(404); res.end("not found"); return;
        }
        const xml =
          '<?xml version="1.0"?><d:multistatus xmlns:d="DAV:">' +
          entries.map((e) =>
            `<d:response><d:href>${e.href}</d:href><d:propstat><d:prop>` +
            (e.file
              ? `<d:getetag>${e.file.etag}</d:getetag><d:getlastmodified>${e.file.lastModified}</d:getlastmodified><d:getcontentlength>${Buffer.byteLength(e.file.body)}</d:getcontentlength>`
              : "") +
            `<d:resourcetype>${e.collection ? "<d:collection/>" : ""}</d:resourcetype>` +
            "</d:prop></d:propstat></d:response>",
          ).join("") +
          "</d:multistatus>";
        res.writeHead(207, { "Content-Type": "application/xml" });
        res.end(xml);
        return;
      }
      case "MKCOL": {
        if (this.collections.has(path) || file) { res.writeHead(405); res.end(); return; }
        const parent = path.slice(0, path.lastIndexOf("/")) || "/";
        if (!this.collections.has(parent)) { res.writeHead(409); res.end(); return; }
        this.collections.add(path);
        res.writeHead(201); res.end();
        return;
      }
      case "PUT": {
        const parent = path.slice(0, path.lastIndexOf("/")) || "/";
        if (!this.collections.has(parent)) { res.writeHead(409); res.end(); return; }
        const ifMatch = req.headers["if-match"];
        const ifNoneMatch = req.headers["if-none-match"];
        if ((ifMatch && (!file || file.etag !== ifMatch)) || (ifNoneMatch === "*" && file)) {
          res.writeHead(412); res.end(); return;
        }
        const etag = `"etag-${++this.#counter}"`;
        const lastModified = new Date().toUTCString();
        this.files.set(path, { body, etag, lastModified });
        res.writeHead(file ? 204 : 201, { ETag: etag, "Last-Modified": lastModified });
        res.end();
        return;
      }
      case "GET": {
        if (!file) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { ETag: file.etag, "Last-Modified": file.lastModified });
        res.end(file.body);
        return;
      }
      default:
        res.writeHead(405); res.end();
    }
  }
}

describe("WebDAV sync adapter", () => {
  const serverPassword = "server-app-password";
  let mock: MockWebDav;

  beforeAll(async () => {
    mock = new MockWebDav(serverPassword);
    await mock.listen();
  });
  afterAll(async () => {
    await mock.close();
  });

  async function client(password = serverPassword): Promise<WebDavSyncClient> {
    const store = new InMemoryCredentialStore();
    await store.set({ username: "jane", password });
    return new WebDavSyncClient({
      config: { baseUrl: mock.baseUrl },
      credentialStore: store,
    });
  }

  it("refuses plain HTTP except localhost and credentials in the URL", () => {
    expect(() => validateWebDavBaseUrl("http://cloud.example.com/dav/")).toThrowError(
      expect.objectContaining({ code: "INSECURE_URL" }),
    );
    expect(validateWebDavBaseUrl("http://127.0.0.1:8080/dav")).toBe("http://127.0.0.1:8080/dav/");
    expect(validateWebDavBaseUrl("https://cloud.example.com/remote.php/dav/files/jane"))
      .toBe("https://cloud.example.com/remote.php/dav/files/jane/");
    expect(() => validateWebDavBaseUrl("https://jane:secret@cloud.example.com/dav/")).toThrowError(
      expect.objectContaining({ code: "INVALID_INPUT" }),
    );
  });

  it("uploads ciphertext only, downloads + decrypts, tracks ETag state", async () => {
    const dav = await client();
    const state = createSyncState("note10");
    expect(await dav.probe()).toMatchObject({ exists: false });

    const uploaded = await dav.uploadBundle({ library: library(), passphrase: PASS, state });
    expect(uploaded.status).toBe("uploaded");
    if (uploaded.status !== "uploaded") throw new Error("unreachable");
    expect(uploaded.etag).toBeTruthy();
    expect(uploaded.state.remoteEtag).toBe(uploaded.etag);
    expect(uploaded.state.lastSyncAt).not.toBeNull();
    expect(parseSyncState(JSON.parse(JSON.stringify(uploaded.state)))).toEqual(uploaded.state);

    // Server-never-sees-plaintext: inspect everything the mock received/stored.
    const stored = [...mock.files.values()].map((f) => f.body).join("\n");
    const putBodies = mock.requests.filter((r) => r.method === "PUT").map((r) => r.body).join("\n");
    for (const secret of ["Midnight Secret Song", "secret lyrics", "novel words", "velvet", PASS, serverPassword]) {
      expect(stored).not.toContain(secret);
      expect(putBodies).not.toContain(secret);
    }
    expect(stored).toContain("VERSOPAD-BACKUP");
    // Parent collection was created via MKCOL.
    expect(mock.requests.some((r) => r.method === "MKCOL" && r.path === "/dav/VersoPad")).toBe(true);

    const downloaded = await dav.downloadBundle({ passphrase: PASS, state: uploaded.state });
    expect(downloaded.bundle.documents).toEqual(library().documents);
    expect(downloaded.etag).toBe(uploaded.etag);

    const listing = await dav.listCollection();
    expect(listing.some((e) => e.name === "versopad-library.versopad-backup" && !e.isCollection)).toBe(true);

    // Re-upload with matching ETag state proceeds (no false conflict).
    const again = await dav.uploadBundle({
      library: library({ documents: [doc({ bodyText: "second version lyrics" })] }),
      passphrase: PASS,
      state: uploaded.state,
    });
    expect(again.status).toBe("uploaded");
  });

  it("conflict keep-both: remote changed since last sync is never overwritten", async () => {
    const dav = await client();
    // Device A syncs.
    const a = await dav.uploadBundle({
      library: library({ documents: [doc({ bodyText: "device A version" })] }),
      passphrase: PASS,
      state: createSyncState("device-a"),
      overwriteRemote: true, // previous test left a bundle; A explicitly replaces
    });
    expect(a.status).toBe("uploaded");
    if (a.status !== "uploaded") throw new Error("unreachable");

    // Device B (stale state, never synced) tries to upload: conflict,
    // remote kept byte-for-byte, remote bundle handed back.
    const remoteBefore = [...mock.files.values()][0].body;
    const b = await dav.uploadBundle({
      library: library({ documents: [doc({ bodyText: "device B version" })] }),
      passphrase: PASS,
      state: createSyncState("device-b"),
    });
    expect(b.status).toBe("conflict");
    if (b.status !== "conflict") throw new Error("unreachable");
    expect([...mock.files.values()][0].body).toBe(remoteBefore);
    expect(b.state.remoteEtag).toBeNull(); // state untouched
    const remoteLibrary = await decryptBundle(b.remoteBundleText, PASS);
    expect(remoteLibrary.documents[0].bodyText).toBe("device A version");

    // Even device A with its now-stale etag conflicts after B forces.
    const forced = await dav.uploadBundle({
      library: library({ documents: [doc({ bodyText: "device B version" })] }),
      passphrase: PASS,
      state: createSyncState("device-b"),
      overwriteRemote: true, // user saw the conflict and chose B
    });
    expect(forced.status).toBe("uploaded");
    const aRetry = await dav.uploadBundle({
      library: library({ documents: [doc({ bodyText: "device A newer" })] }),
      passphrase: PASS,
      state: a.state,
    });
    expect(aRetry.status).toBe("conflict");
    if (aRetry.status !== "conflict") throw new Error("unreachable");
    expect((await decryptBundle(aRetry.remoteBundleText, PASS)).documents[0].bodyText)
      .toBe("device B version");
  });

  it("auth failure, missing credentials, and missing remote bundle are clean errors", async () => {
    const badAuth = await client("wrong-password");
    await expect(badAuth.probe()).rejects.toMatchObject({ code: "AUTH_FAILED", status: 401 });

    const noCreds = new WebDavSyncClient({
      config: { baseUrl: mock.baseUrl },
      credentialStore: new InMemoryCredentialStore(),
    });
    await expect(noCreds.probe()).rejects.toMatchObject({ code: "NO_CREDENTIALS" });

    const dav = await client();
    const emptyPath = new WebDavSyncClient({
      config: { baseUrl: mock.baseUrl, remotePath: "VersoPad/never-uploaded.versopad-backup" },
      credentialStore: await (async () => {
        const s = new InMemoryCredentialStore();
        await s.set({ username: "jane", password: serverPassword });
        return s;
      })(),
    });
    await expect(
      emptyPath.downloadBundle({ passphrase: PASS, state: createSyncState("x") }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dav.remotePath).toBe("VersoPad/versopad-library.versopad-backup");
    expect(JSON.stringify(new InMemoryCredentialStore())).not.toContain(serverPassword);
    expect(new WebDavSyncError("AUTH_FAILED", "x")).toBeInstanceOf(Error);
  });
});
