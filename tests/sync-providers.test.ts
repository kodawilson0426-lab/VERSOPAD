/*
 * S10 cloud provider adapter tests: Google Drive / Dropbox / Firebase
 * Storage behind fake FetchLike transports (no network, no real
 * accounts, no embedded credentials — config values here are test
 * fixtures). The fakes record every request so tests can assert what
 * a real provider would see: encrypted bundles only, never plaintext.
 */
import { describe, expect, it } from "vitest";
import {
  decryptBundle,
  encryptBundle,
  type BundleDocument,
  type LibraryBundle,
} from "../src/sync/bundle";
import {
  CloudSyncError,
  DropboxProvider,
  FirebaseProvider,
  GoogleDriveProvider,
  InMemoryOAuthTokenStore,
  InMemoryPocketBaseTokenStore,
  PocketBaseProvider,
  createPocketBaseSyncState,
  createProviderSyncState,
  type FetchLike,
  type ProviderSyncState,
} from "../src/sync/providers";

const PASS = "correct horse battery staple 42";
const PLAINTEXT_MARKERS = [
  "Midnight Secret Song",
  "these are the secret lyrics",
  "Chapter One",
  "novel words here",
];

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
    metadata: { bpm: 92 },
    ...overrides,
  };
}

function library(): LibraryBundle {
  return {
    documents: [
      doc(),
      doc({
        id: "doc-2",
        title: "Chapter One",
        bodyText: "novel words here",
        docType: "novel",
        metadata: {},
        updatedAt: 1_700_000_200_000,
      }),
    ],
    savedWords: ["midnight"],
  };
}

interface Captured {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

function response(status: number, body: string, headers: Record<string, string> = {}) {
  const lower = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return {
    status,
    headers: { get: (name: string) => lower[name.toLowerCase()] ?? null },
    text: async () => body,
  };
}

function expectNoPlaintext(requests: Captured[]): void {
  const everything = requests
    .map((r) => `${r.url}\n${JSON.stringify(r.headers)}\n${r.body ?? ""}`)
    .join("\n");
  for (const marker of PLAINTEXT_MARKERS) {
    expect(everything).not.toContain(marker);
  }
}

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

// ---------------------------------------------------------------------------
// Fake Google Drive (appDataFolder, one bundle file)
// ---------------------------------------------------------------------------

class FakeDrive {
  requests: Captured[] = [];
  file: { id: string; text: string; version: number } | null = null;
  /** Access tokens the API accepts; token endpoint issues "drive-access". */
  accepted = new Set(["drive-access"]);
  refreshCount = 0;
  revokeCount = 0;

  fetch: FetchLike = async (url, init) => {
    this.requests.push({ url, ...init });
    if (url.startsWith("https://oauth2.googleapis.com/token")) {
      const params = new URLSearchParams(init.body ?? "");
      if (params.get("grant_type") === "refresh_token") {
        this.refreshCount++;
        return response(200, JSON.stringify({ access_token: "drive-access", expires_in: 3600 }));
      }
      expect(params.get("grant_type")).toBe("authorization_code");
      expect(params.get("code_verifier")?.length).toBeGreaterThan(40);
      return response(
        200,
        JSON.stringify({
          access_token: "drive-access",
          refresh_token: "drive-refresh",
          expires_in: 3600,
        }),
      );
    }
    if (url.startsWith("https://oauth2.googleapis.com/revoke")) {
      this.revokeCount++;
      return response(200, "{}");
    }
    const auth = init.headers.Authorization ?? "";
    if (!this.accepted.has(auth.replace("Bearer ", ""))) {
      return response(401, JSON.stringify({ error: { code: 401 } }));
    }
    if (url.includes("/drive/v3/files?") && init.method === "GET") {
      const files = this.file
        ? [
            {
              id: this.file.id,
              name: "versopad-library.versopad-backup",
              version: String(this.file.version),
              md5Checksum: `md5-${this.file.text.length}-${this.file.version}`,
              modifiedTime: "2026-12-28T20:00:00.000Z",
              size: String(this.file.text.length),
            },
          ]
        : [];
      return response(200, JSON.stringify({ files }));
    }
    if (url.includes("alt=media")) {
      if (!this.file) return response(404, "{}");
      return response(200, this.file.text);
    }
    if (url.includes("uploadType=resumable")) {
      return response(200, "{}", {
        Location: "https://upload.example.test/session-1",
      });
    }
    if (url === "https://upload.example.test/session-1") {
      const text = init.body ?? "";
      const version = (this.file?.version ?? 0) + 1;
      this.file = { id: this.file?.id ?? "drive-file-1", text, version };
      return response(
        200,
        JSON.stringify({
          id: this.file.id,
          version: String(version),
          md5Checksum: `md5-${text.length}-${version}`,
          size: String(text.length),
        }),
      );
    }
    if (url.includes("/upload/drive/v3/files")) {
      const body = init.body ?? "";
      const start = body.indexOf('{\n  "magic"');
      const end = body.lastIndexOf("\n}\n");
      expect(start).toBeGreaterThanOrEqual(0);
      const text = body.slice(start, end + 3);
      const version = (this.file?.version ?? 0) + 1;
      this.file = { id: this.file?.id ?? "drive-file-1", text, version };
      return response(
        200,
        JSON.stringify({
          id: this.file.id,
          version: String(version),
          md5Checksum: `md5-${text.length}-${version}`,
          modifiedTime: "2026-12-28T20:00:00.000Z",
          size: String(text.length),
        }),
      );
    }
    return response(404, "{}");
  };
}

function driveProvider(fake: FakeDrive, store = new InMemoryOAuthTokenStore()) {
  return new GoogleDriveProvider({
    config: {
      clientId: "test-client-id.apps.googleusercontent.com",
      redirectUri: "com.coldakoda.versopad:/oauth2redirect",
    },
    tokenStore: store,
    fetch: fake.fetch,
  });
}

async function connectDrive(provider: GoogleDriveProvider): Promise<void> {
  const start = await provider.connect();
  if (start.kind !== "oauth") throw new Error("expected oauth start");
  await provider.completeConnect({
    code: "auth-code",
    codeVerifier: start.codeVerifier,
    state: start.state,
    expectedState: start.state,
  });
}

// ---------------------------------------------------------------------------
// Fake Dropbox (app folder, one bundle file)
// ---------------------------------------------------------------------------

class FakeDropbox {
  requests: Captured[] = [];
  file: { text: string; rev: number } | null = null;
  accepted = new Set(["dropbox-access"]);
  refreshCount = 0;
  revokeCount = 0;
  uploadModes: unknown[] = [];

  #meta() {
    return {
      ".tag": "file",
      name: "versopad-library.versopad-backup",
      path_lower: "/versopad-library.versopad-backup",
      rev: `rev-${this.file!.rev}`,
      content_hash: `hash-${this.file!.text.length}`,
      server_modified: "2026-12-28T20:00:00Z",
      size: this.file!.text.length,
    };
  }

  fetch: FetchLike = async (url, init) => {
    this.requests.push({ url, ...init });
    if (url === "https://api.dropboxapi.com/oauth2/token") {
      const params = new URLSearchParams(init.body ?? "");
      if (params.get("grant_type") === "refresh_token") {
        this.refreshCount++;
        return response(200, JSON.stringify({ access_token: "dropbox-access", expires_in: 14400 }));
      }
      expect(params.get("code_verifier")?.length).toBeGreaterThan(40);
      return response(
        200,
        JSON.stringify({
          access_token: "dropbox-access",
          refresh_token: "dropbox-refresh",
          expires_in: 14400,
        }),
      );
    }
    if (url.endsWith("/auth/token/revoke")) {
      this.revokeCount++;
      return response(200, "null");
    }
    const auth = init.headers.Authorization ?? "";
    if (!this.accepted.has(auth.replace("Bearer ", ""))) {
      return response(401, JSON.stringify({ error_summary: "invalid_access_token/" }));
    }
    if (url.endsWith("/files/get_metadata")) {
      if (!this.file) {
        return response(409, JSON.stringify({ error_summary: "path/not_found/" }));
      }
      return response(200, JSON.stringify(this.#meta()));
    }
    if (url.endsWith("/files/download")) {
      if (!this.file) {
        return response(409, JSON.stringify({ error_summary: "path/not_found/" }));
      }
      return response(200, this.file.text, {
        "Dropbox-API-Result": JSON.stringify(this.#meta()),
      });
    }
    if (url.endsWith("/files/upload")) {
      const arg = JSON.parse(init.headers["Dropbox-API-Arg"]) as {
        mode: unknown;
      };
      this.uploadModes.push(arg.mode);
      const mode = arg.mode as { ".tag"?: string; update?: string } | string;
      if (mode === "add" && this.file) {
        return response(409, JSON.stringify({ error_summary: "path/conflict/file/" }));
      }
      if (
        typeof mode === "object" &&
        mode[".tag"] === "update" &&
        (!this.file || mode.update !== `rev-${this.file.rev}`)
      ) {
        return response(409, JSON.stringify({ error_summary: "path/conflict/file/" }));
      }
      this.file = { text: init.body ?? "", rev: (this.file?.rev ?? 0) + 1 };
      return response(200, JSON.stringify(this.#meta()));
    }
    return response(404, "{}");
  };
}

function dropboxProvider(fake: FakeDropbox, store = new InMemoryOAuthTokenStore()) {
  return new DropboxProvider({
    config: {
      clientId: "test-app-key",
      redirectUri: "https://versopad.example/oauth/dropbox",
    },
    tokenStore: store,
    fetch: fake.fetch,
  });
}

// ---------------------------------------------------------------------------
// Fake Firebase Storage REST
// ---------------------------------------------------------------------------

class FakeFirebase {
  requests: Captured[] = [];
  object: { text: string; generation: number } | null = null;
  /** When set, only this token is accepted (401-refresh tests). */
  onlyToken: string | null = null;

  fetch: FetchLike = async (url, init) => {
    this.requests.push({ url, ...init });
    const auth = (init.headers.Authorization ?? "").replace("Bearer ", "");
    if (!auth || (this.onlyToken !== null && auth !== this.onlyToken)) {
      return response(401, JSON.stringify({ error: { code: 401 } }));
    }
    const parsed = new URL(url);
    if (init.method === "POST" && parsed.searchParams.get("uploadType") === "media") {
      const generation = (this.object?.generation ?? 0) + 1;
      this.object = { text: init.body ?? "", generation };
      return response(
        200,
        JSON.stringify({
          name: parsed.searchParams.get("name"),
          generation: String(generation),
          md5Hash: `md5-${this.object.text.length}`,
          updated: "2026-12-28T20:00:00.000Z",
          size: String(this.object.text.length),
        }),
      );
    }
    if (!this.object) return response(404, JSON.stringify({ error: { code: 404 } }));
    if (parsed.searchParams.get("alt") === "media") {
      return response(200, this.object.text);
    }
    return response(
      200,
      JSON.stringify({
        name: "users/test-uid/versopad-library.versopad-backup",
        generation: String(this.object.generation),
        md5Hash: `md5-${this.object.text.length}`,
        updated: "2026-12-28T20:00:00.000Z",
        size: String(this.object.text.length),
      }),
    );
  };
}

function firebaseProvider(
  fake: FakeFirebase,
  tokenProvider: (forceRefresh?: boolean) => Promise<string | null> = async () =>
    "id-token-1",
) {
  return new FirebaseProvider({
    config: {
      storageBucket: "test-project.appspot.com",
      objectPath: "users/test-uid/versopad-library.versopad-backup",
    },
    idTokenProvider: tokenProvider,
    fetch: fake.fetch,
  });
}

// ---------------------------------------------------------------------------
// Unconfigured is first-class
// ---------------------------------------------------------------------------

describe("unconfigured providers", () => {
  it("status reports setupNeeded and every operation throws SETUP_NEEDED", async () => {
    const providers = [
      new GoogleDriveProvider(),
      new GoogleDriveProvider({ config: { clientId: "x" } }), // no redirect
      new DropboxProvider(),
      new FirebaseProvider(),
      new FirebaseProvider({ config: { storageBucket: "b.appspot.com" } }), // no token provider
    ];
    for (const provider of providers) {
      const status = await provider.status();
      expect(status.configured).toBe(false);
      if (!status.configured) {
        expect(status.setupNeeded.length).toBeGreaterThan(80);
      }
      const state = createProviderSyncState(provider.id, "note10");
      await expectCode(provider.connect(), "SETUP_NEEDED");
      await expectCode(
        provider.completeConnect({ code: "c", codeVerifier: "v" }),
        "SETUP_NEEDED",
      );
      await expectCode(provider.disconnect(), "SETUP_NEEDED");
      await expectCode(provider.probe(), "SETUP_NEEDED");
      await expectCode(
        provider.uploadBundle({ library: library(), passphrase: PASS, state }),
        "SETUP_NEEDED",
      );
      await expectCode(
        provider.downloadBundle({ passphrase: PASS, state }),
        "SETUP_NEEDED",
      );
      await expectCode(provider.downloadRawBundle(), "SETUP_NEEDED");
    }
  });

  it("configured but not connected is NOT_CONNECTED, never fake success", async () => {
    const drive = driveProvider(new FakeDrive());
    expect(await drive.status()).toEqual({ configured: true, connected: false });
    await expectCode(drive.probe(), "NOT_CONNECTED");

    const firebase = firebaseProvider(new FakeFirebase(), async () => null);
    expect(await firebase.status()).toEqual({ configured: true, connected: false });
    await expectCode(firebase.connect(), "NOT_CONNECTED");
    await expectCode(firebase.probe(), "NOT_CONNECTED");
  });
});

// ---------------------------------------------------------------------------
// Google Drive
// ---------------------------------------------------------------------------

describe("Google Drive adapter", () => {
  it("PKCE connect URL is least-privilege; state mismatch is refused", async () => {
    const fake = new FakeDrive();
    const provider = driveProvider(fake);
    const start = await provider.connect();
    if (start.kind !== "oauth") throw new Error("expected oauth");
    const url = new URL(start.authorizationUrl);
    expect(url.origin + url.pathname).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    expect(url.searchParams.get("scope")).toBe(
      "https://www.googleapis.com/auth/drive.appdata",
    );
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")?.length).toBeGreaterThan(40);
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("state")).toBe(start.state);
    await expectCode(
      provider.completeConnect({
        code: "auth-code",
        codeVerifier: start.codeVerifier,
        state: "forged-state",
        expectedState: start.state,
      }),
      "AUTH_FAILED",
    );
    expect((await provider.status()).connected).toBe(false);
  });

  it("upload encrypts into appDataFolder; download round-trips; re-upload has no false conflict", async () => {
    const fake = new FakeDrive();
    const provider = driveProvider(fake);
    await connectDrive(provider);
    expect((await provider.status()).connected).toBe(true);

    const state = createProviderSyncState("google-drive", "note10");
    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state,
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");
    expect(uploaded.versionToken).toContain("1:");
    expect(fake.file?.text).toContain("VERSOPAD-BACKUP");
    const uploadRequest = fake.requests.find((r) => r.url.includes("/upload/"));
    expect(uploadRequest?.body).toContain('"parents":["appDataFolder"]');
    expect(uploadRequest?.method).toBe("POST");
    expectNoPlaintext(fake.requests);

    const downloaded = await provider.downloadBundle({
      passphrase: PASS,
      state: uploaded.state,
    });
    expect(downloaded.bundle.documents.map((d) => d.title)).toEqual([
      "Midnight Secret Song",
      "Chapter One",
    ]);
    expect(downloaded.bundle.savedWords).toEqual(["midnight"]);

    const again = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: downloaded.state,
    });
    expect(again.status).toBe("uploaded");
    const patch = fake.requests.filter((r) => r.url.includes("/upload/")).at(-1);
    expect(patch?.method).toBe("PATCH");
    expect(patch?.body).not.toContain("appDataFolder");
    expectNoPlaintext(fake.requests);
  });

  it("conflict keeps both; explicit overwrite only after conflict", async () => {
    const fake = new FakeDrive();
    const provider = driveProvider(fake);
    await connectDrive(provider);
    const state = createProviderSyncState("google-drive", "note10");
    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state,
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");

    // Another device uploads a different bundle (version moves).
    const otherText = await encryptBundle(
      { documents: [doc({ id: "other", title: "Other Device Song" })] },
      PASS,
      { deviceId: "tablet" },
    );
    fake.file = { id: "drive-file-1", text: otherText, version: 99 };

    const conflict = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
    });
    if (conflict.status !== "conflict") throw new Error("expected conflict");
    expect(conflict.remoteBundleText).toBe(otherText);
    expect(conflict.state).toEqual(uploaded.state);
    expect(fake.file.text).toBe(otherText); // remote untouched
    const remote = await decryptBundle(conflict.remoteBundleText, PASS);
    expect(remote.documents[0].title).toBe("Other Device Song");

    const overwritten = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
      overwriteRemote: true,
    });
    expect(overwritten.status).toBe("uploaded");
    expect(fake.file.text).not.toBe(otherText);
  });

  it("refuses plaintext bundleText; accepts pre-encrypted bundleText", async () => {
    const fake = new FakeDrive();
    const provider = driveProvider(fake);
    await connectDrive(provider);
    const state = createProviderSyncState("google-drive", "note10");
    await expectCode(
      provider.uploadBundle({
        bundleText: JSON.stringify(library()),
        state,
      }),
      "INVALID_INPUT",
    );
    expect(fake.file).toBeNull();

    const bundleText = await encryptBundle(library(), PASS);
    const uploaded = await provider.uploadBundle({ bundleText, state });
    expect(uploaded.status).toBe("uploaded");
    expect(fake.file?.text).toBe(bundleText);
    expectNoPlaintext(fake.requests);
  });

  it("bundles over the multipart cap use a resumable upload session", async () => {
    const fake = new FakeDrive();
    const provider = driveProvider(fake);
    await connectDrive(provider);
    const bigLibrary: LibraryBundle = {
      documents: [doc({ bodyJson: `{"pad":"${"x".repeat(5_000_000)}"}` })],
    };
    const uploaded = await provider.uploadBundle({
      library: bigLibrary,
      passphrase: PASS,
      state: createProviderSyncState("google-drive", "note10"),
    });
    expect(uploaded.status).toBe("uploaded");
    expect(
      fake.requests.some((r) => r.url.includes("uploadType=resumable")),
    ).toBe(true);
    expect(
      fake.requests.some((r) => r.url.includes("uploadType=multipart")),
    ).toBe(false);
    expect(fake.file?.text).toContain("VERSOPAD-BACKUP");
    expectNoPlaintext(fake.requests);
  });

  it("refreshes the access token once on 401 and retries", async () => {
    const fake = new FakeDrive();
    const store = new InMemoryOAuthTokenStore();
    await store.set({
      accessToken: "stale-token",
      refreshToken: "drive-refresh",
      expiresAt: Date.now() + 3_600_000,
    });
    const provider = driveProvider(fake, store);
    const probe = await provider.probe();
    expect(probe.exists).toBe(false);
    expect(fake.refreshCount).toBe(1);
    expect((await store.get())?.accessToken).toBe("drive-access");
    // Refresh token is preserved when the provider omits a new one.
    expect((await store.get())?.refreshToken).toBe("drive-refresh");
  });

  it("disconnect revokes best-effort and clears stored tokens", async () => {
    const fake = new FakeDrive();
    const store = new InMemoryOAuthTokenStore();
    const provider = driveProvider(fake, store);
    await connectDrive(provider);
    expect(await store.get()).not.toBeNull();
    await provider.disconnect();
    expect(fake.revokeCount).toBe(1);
    expect(await store.get()).toBeNull();
    expect((await provider.status()).connected).toBe(false);
    await expectCode(provider.probe(), "NOT_CONNECTED");
  });
});

// ---------------------------------------------------------------------------
// Dropbox
// ---------------------------------------------------------------------------

describe("Dropbox adapter", () => {
  it("PKCE connect, encrypted upload with rev-guarded modes, download round-trip", async () => {
    const fake = new FakeDropbox();
    const store = new InMemoryOAuthTokenStore();
    const provider = dropboxProvider(fake, store);
    const start = await provider.connect();
    if (start.kind !== "oauth") throw new Error("expected oauth");
    const url = new URL(start.authorizationUrl);
    expect(url.searchParams.get("token_access_type")).toBe("offline");
    expect(url.searchParams.get("scope")).toBe(
      "files.metadata.read files.content.read files.content.write",
    );
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    await provider.completeConnect({
      code: "auth-code",
      codeVerifier: start.codeVerifier,
      state: start.state,
      expectedState: start.state,
    });

    const state = createProviderSyncState("dropbox", "note10");
    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state,
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");
    expect(uploaded.versionToken).toBe("rev-1");
    expect(fake.uploadModes[0]).toBe("add");
    expect(fake.file?.text).toContain("VERSOPAD-BACKUP");
    expectNoPlaintext(fake.requests);

    const downloaded = await provider.downloadBundle({
      passphrase: PASS,
      state: uploaded.state,
    });
    expect(downloaded.bundle.documents).toHaveLength(2);
    expect(downloaded.versionToken).toBe("rev-1");

    const again = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: downloaded.state,
    });
    expect(again.status).toBe("uploaded");
    expect(fake.uploadModes[1]).toEqual({ ".tag": "update", update: "rev-1" });
  });

  it("conflict keeps both (probe and 409 race); explicit overwrite works", async () => {
    const fake = new FakeDropbox();
    const provider = dropboxProvider(fake);
    const start = await provider.connect();
    if (start.kind !== "oauth") throw new Error("expected oauth");
    await provider.completeConnect({
      code: "auth-code",
      codeVerifier: start.codeVerifier,
    });
    const state = createProviderSyncState("dropbox", "note10");
    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state,
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");

    const otherText = await encryptBundle(
      { documents: [doc({ id: "other", title: "Other Device Song" })] },
      PASS,
    );
    fake.file = { text: otherText, rev: 42 };
    const conflict = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
    });
    if (conflict.status !== "conflict") throw new Error("expected conflict");
    expect(conflict.remoteBundleText).toBe(otherText);
    expect(fake.file.text).toBe(otherText);

    const overwritten = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
      overwriteRemote: true,
    });
    expect(overwritten.status).toBe("uploaded");
    expect(fake.uploadModes.at(-1)).toBe("overwrite");
  });

  it("refreshes on 401; disconnect revokes and clears tokens", async () => {
    const fake = new FakeDropbox();
    const store = new InMemoryOAuthTokenStore();
    await store.set({
      accessToken: "stale-token",
      refreshToken: "dropbox-refresh",
      expiresAt: Date.now() + 3_600_000,
    });
    const provider = dropboxProvider(fake, store);
    expect((await provider.probe()).exists).toBe(false);
    expect(fake.refreshCount).toBe(1);
    await provider.disconnect();
    expect(fake.revokeCount).toBe(1);
    expect(await store.get()).toBeNull();
  });

  it("download with no remote bundle is a clean NOT_FOUND", async () => {
    const fake = new FakeDropbox();
    const provider = dropboxProvider(fake);
    const start = await provider.connect();
    if (start.kind !== "oauth") throw new Error("expected oauth");
    await provider.completeConnect({
      code: "auth-code",
      codeVerifier: start.codeVerifier,
    });
    await expectCode(
      provider.downloadBundle({
        passphrase: PASS,
        state: createProviderSyncState("dropbox", "note10"),
      }),
      "NOT_FOUND",
    );
  });
});

// ---------------------------------------------------------------------------
// Firebase
// ---------------------------------------------------------------------------

describe("Firebase adapter", () => {
  it("connect is external-token; upload encrypts; download round-trips", async () => {
    const fake = new FakeFirebase();
    const provider = firebaseProvider(fake);
    expect(await provider.connect()).toEqual({
      kind: "external-token",
      authorizationUrl: null,
    });
    expect((await provider.status()).connected).toBe(true);

    const state: ProviderSyncState = createProviderSyncState("firebase", "note10");
    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state,
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");
    expect(uploaded.versionToken).toBe("1");
    expect(fake.object?.text).toContain("VERSOPAD-BACKUP");
    const upload = fake.requests.find((r) => r.method === "POST");
    expect(upload?.url).toContain("test-project.appspot.com");
    expect(decodeURIComponent(upload?.url ?? "")).toContain(
      "users/test-uid/versopad-library.versopad-backup",
    );
    expectNoPlaintext(fake.requests);

    const downloaded = await provider.downloadBundle({
      passphrase: PASS,
      state: uploaded.state,
    });
    expect(downloaded.bundle.documents.map((d) => d.id)).toEqual(["doc-1", "doc-2"]);
  });

  it("conflict keeps both; explicit overwrite; plaintext refused", async () => {
    const fake = new FakeFirebase();
    const provider = firebaseProvider(fake);
    const state = createProviderSyncState("firebase", "note10");
    await expectCode(
      provider.uploadBundle({ bundleText: "plain lyrics, not a bundle", state }),
      "INVALID_INPUT",
    );
    expect(fake.object).toBeNull();

    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state,
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");

    const otherText = await encryptBundle(
      { documents: [doc({ id: "other", title: "Other Device Song" })] },
      PASS,
    );
    fake.object = { text: otherText, generation: 7 };
    const conflict = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
    });
    if (conflict.status !== "conflict") throw new Error("expected conflict");
    expect(conflict.remoteBundleText).toBe(otherText);
    expect(fake.object.text).toBe(otherText);

    const overwritten = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
      overwriteRemote: true,
    });
    expect(overwritten.status).toBe("uploaded");
    expect(fake.object.text).not.toBe(otherText);
  });

  it("force-refreshes the ID token once on 401 and retries", async () => {
    const fake = new FakeFirebase();
    fake.onlyToken = "fresh-id-token";
    const calls: boolean[] = [];
    const provider = firebaseProvider(fake, async (forceRefresh) => {
      calls.push(forceRefresh === true);
      return forceRefresh ? "fresh-id-token" : "stale-id-token";
    });
    expect((await provider.probe()).exists).toBe(false);
    expect(calls).toEqual([false, true]);
  });

  it("errors are CloudSyncError with provider id attached", async () => {
    const provider = new FirebaseProvider();
    const error = await provider.probe().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CloudSyncError);
    expect((error as CloudSyncError).providerId).toBe("firebase");
    expect((error as CloudSyncError).code).toBe("SETUP_NEEDED");
  });
});

// ---------------------------------------------------------------------------
// Fake PocketBase (self-hosted; users auth + bundles collection, one
// record per user, ciphertext file field — server/schema.md shape)
// ---------------------------------------------------------------------------

interface FakeBundleRecord {
  id: string;
  user: string;
  deviceId: string;
  formatVersion: string;
  bundleCreatedAt: string;
  contentHash: string;
  version: number;
  ciphertext: string; // stored filename
  text: string; // file bytes
  updated: string;
}

function fakeJwt(expSeconds: number, jti = 0): string {
  const b64 = (value: unknown) =>
    btoa(JSON.stringify(value))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  return `${b64({ alg: "HS256" })}.${b64({ id: "user-1", exp: expSeconds, jti })}.signature`;
}

class FakePocketBase {
  requests: Captured[] = [];
  record: FakeBundleRecord | null = null;
  /** Tokens the API accepts; auth/refresh issue fresh ones. */
  accepted = new Set<string>();
  refreshCount = 0;
  /** When set, auth-refresh is rejected (expired beyond refresh). */
  rejectRefresh = false;
  /** Hook run before each list response (race simulation). */
  onList: ((count: number) => void) | null = null;
  #listCount = 0;
  #tokenCount = 0;

  #issueToken(): string {
    const token = fakeJwt(Math.floor(Date.now() / 1000) + 3600, ++this.#tokenCount);
    this.accepted.add(token);
    return token;
  }

  #authBody(): string {
    return JSON.stringify({
      token: this.#issueToken(),
      record: { id: "user-1", email: "writer@example.com" },
    });
  }

  #recordJson(record: FakeBundleRecord): Record<string, unknown> {
    const { text: _text, ...rest } = record;
    return { ...rest };
  }

  fetch: FetchLike = async (url, init) => {
    this.requests.push({ url, ...init });
    const path = new URL(url).pathname;
    if (path === "/api/collections/users/auth-with-password") {
      const body = JSON.parse(init.body ?? "{}") as {
        identity?: string;
        password?: string;
      };
      if (body.identity === "writer@example.com" && body.password === "account-password") {
        return response(200, this.#authBody());
      }
      return response(400, JSON.stringify({ message: "Failed to authenticate." }));
    }
    if (path === "/api/collections/users/auth-refresh") {
      this.refreshCount++;
      if (this.rejectRefresh) {
        return response(401, JSON.stringify({ message: "token expired" }));
      }
      return response(200, this.#authBody());
    }
    const auth = init.headers.Authorization ?? "";
    if (!this.accepted.has(auth)) {
      return response(401, JSON.stringify({ message: "unauthorized" }));
    }
    // Protected ciphertext file field (server/pb_schema.json, lane
    // G7 verified on real PocketBase 0.40.6): file download needs a
    // short-lived file token; the auth header alone gets 404.
    if (path === "/api/files/token" && init.method === "POST") {
      return response(200, JSON.stringify({ token: "fake-file-token" }));
    }
    if (path === "/api/collections/bundles/records" && init.method === "GET") {
      this.#listCount++;
      this.onList?.(this.#listCount);
      return response(
        200,
        JSON.stringify({
          page: 1,
          perPage: 1,
          totalItems: this.record ? 1 : 0,
          items: this.record ? [this.#recordJson(this.record)] : [],
        }),
      );
    }
    if (
      (path === "/api/collections/bundles/records" && init.method === "POST") ||
      (path.startsWith("/api/collections/bundles/records/") && init.method === "PATCH")
    ) {
      const fields = parseMultipart(init);
      if (init.method === "POST" && this.record) {
        // Unique index on user.
        return response(400, JSON.stringify({ message: "validation failed" }));
      }
      if (init.method === "PATCH" && !this.record) return response(404, "{}");
      const version = Number(fields.version);
      this.record = {
        id: this.record?.id ?? "bundle-record-1",
        user: fields.user ?? this.record?.user ?? "",
        deviceId: fields.deviceId ?? "",
        formatVersion: fields.formatVersion ?? "",
        bundleCreatedAt: fields.bundleCreatedAt ?? "",
        contentHash: fields.contentHash ?? "",
        version,
        ciphertext: `versopad-backup_${version}.versopad-backup`,
        text: fields.__ciphertextText ?? "",
        updated: "2026-12-28T21:00:00.000Z",
      };
      return response(
        init.method === "POST" ? 200 : 200,
        JSON.stringify(this.#recordJson(this.record)),
      );
    }
    if (path.startsWith("/api/files/bundles/")) {
      if (!this.record) return response(404, "{}");
      if (new URL(url).searchParams.get("token") !== "fake-file-token") {
        return response(404, "{}");
      }
      return response(200, this.record.text);
    }
    return response(404, "{}");
  };
}

/** Minimal multipart reader for the fake: fields + ciphertext file text. */
function parseMultipart(init: { headers: Record<string, string>; body?: string }): Record<string, string> {
  const boundary = /boundary=(.+)$/.exec(init.headers["Content-Type"] ?? "")?.[1] ?? "";
  const fields: Record<string, string> = {};
  for (const part of (init.body ?? "").split(`--${boundary}`)) {
    const match = /name="([^"]+)"(?:; filename="([^"]+)")?\r\n(?:Content-Type: [^\r\n]+\r\n)?\r\n([\s\S]*?)\r\n$/.exec(part);
    if (!match) continue;
    if (match[1] === "ciphertext") {
      fields.__ciphertextText = match[3];
      fields.__ciphertextFilename = match[2] ?? "";
    } else {
      fields[match[1]] = match[3];
    }
  }
  return fields;
}

function pocketBaseProvider(
  fake: FakePocketBase,
  store = new InMemoryPocketBaseTokenStore(),
) {
  return new PocketBaseProvider({
    config: { baseUrl: "https://sync.example.com" },
    tokenStore: store,
    fetch: fake.fetch,
  });
}

async function signInPocketBase(provider: PocketBaseProvider): Promise<void> {
  await provider.signIn("writer@example.com", "account-password");
}

// ---------------------------------------------------------------------------
// PocketBase adapter (E1)
// ---------------------------------------------------------------------------

describe("PocketBase adapter", () => {
  it("unconfigured reports exact self-host steps; every operation is SETUP_NEEDED", async () => {
    const providers = [
      new PocketBaseProvider(),
      new PocketBaseProvider({ config: { baseUrl: "https://sync.example.com" } }), // no token store
      new PocketBaseProvider({ tokenStore: new InMemoryPocketBaseTokenStore() }), // no URL
    ];
    for (const provider of providers) {
      const status = await provider.status();
      expect(status.configured).toBe(false);
      if (!status.configured) {
        expect(status.setupNeeded).toContain("pocketbase superuser create");
        expect(status.setupNeeded).toContain("pb_schema.json");
        expect(status.setupNeeded).toContain("no VersoPad server");
        expect(status.setupNeeded).toContain("different secrets");
      }
      const state = createPocketBaseSyncState("note10");
      expect(state.providerId).toBe("pocketbase");
      await expectCode(provider.connect(), "SETUP_NEEDED");
      await expectCode(
        provider.completeConnect({ code: "c", codeVerifier: "v" }),
        "SETUP_NEEDED",
      );
      await expectCode(provider.disconnect(), "SETUP_NEEDED");
      await expectCode(provider.probe(), "SETUP_NEEDED");
      await expectCode(provider.signIn("a@b.c", "pw"), "SETUP_NEEDED");
      await expectCode(
        provider.uploadBundle({ library: library(), passphrase: PASS, state }),
        "SETUP_NEEDED",
      );
      await expectCode(
        provider.downloadBundle({ passphrase: PASS, state }),
        "SETUP_NEEDED",
      );
      await expectCode(provider.downloadRawBundle(), "SETUP_NEEDED");
    }
  });

  it("HTTPS required except localhost; credentials/query/fragment rejected", () => {
    const store = new InMemoryPocketBaseTokenStore();
    for (const baseUrl of [
      "http://sync.example.com",
      "https://user:pass@sync.example.com",
      "https://sync.example.com/?token=x",
      "https://sync.example.com/#frag",
      "ftp://sync.example.com",
      "not a url",
    ]) {
      expect(
        () => new PocketBaseProvider({ config: { baseUrl }, tokenStore: store }),
        baseUrl,
      ).toThrowError(expect.objectContaining({ code: "INVALID_INPUT" }));
    }
    // Localhost dev + reverse-proxy path prefix are allowed.
    expect(
      new PocketBaseProvider({
        config: { baseUrl: "http://localhost:8090/" },
        tokenStore: store,
      }),
    ).toBeInstanceOf(PocketBaseProvider);
    expect(
      () =>
        new PocketBaseProvider({
          config: { baseUrl: "https://sync.example.com", collection: "bad name!" },
          tokenStore: store,
        }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_INPUT" }));
  });

  it("email/password auth stores only the session; wrong password is AUTH_FAILED", async () => {
    const fake = new FakePocketBase();
    const store = new InMemoryPocketBaseTokenStore();
    const provider = pocketBaseProvider(fake, store);
    expect(await provider.status()).toEqual({ configured: true, connected: false });
    await expectCode(provider.connect(), "NOT_CONNECTED");
    await expectCode(provider.probe(), "NOT_CONNECTED");

    await expectCode(
      provider.signIn("writer@example.com", "wrong-password"),
      "AUTH_FAILED",
    );
    expect(await store.get()).toBeNull();

    const signedIn = await provider.signIn("writer@example.com", "account-password");
    expect(signedIn).toEqual({ userId: "user-1", email: "writer@example.com" });
    const session = await store.get();
    expect(session?.userId).toBe("user-1");
    expect(session?.expiresAt).toBeGreaterThan(Date.now());
    // Password never persisted; token redacted from JSON.
    expect(JSON.stringify(store)).not.toContain(session?.token ?? "token");
    expect(JSON.stringify(session)).not.toContain("account-password");
    expect(await provider.connect()).toEqual({
      kind: "external-token",
      authorizationUrl: null,
    });
    expect((await provider.status()).connected).toBe(true);
    await expectCode(
      provider.completeConnect({ code: "c", codeVerifier: "v" }),
      "INVALID_INPUT",
    );

    await provider.disconnect();
    expect(await store.get()).toBeNull();
    expect((await provider.status()).connected).toBe(false);
  });

  it("upload upserts ciphertext-only record; download round-trips; re-upload bumps version", async () => {
    const fake = new FakePocketBase();
    const provider = pocketBaseProvider(fake);
    await signInPocketBase(provider);
    const state = createPocketBaseSyncState("note10");
    expect((await provider.probe()).exists).toBe(false);
    await expectCode(provider.downloadRawBundle(), "NOT_FOUND");

    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state,
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");
    expect(fake.record?.version).toBe(1);
    expect(fake.record?.user).toBe("user-1");
    expect(fake.record?.deviceId).toBe("note10");
    expect(fake.record?.formatVersion).toBe("1");
    expect(fake.record?.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(fake.record?.text).toContain("VERSOPAD-BACKUP");
    expect(uploaded.versionToken).toBe(`1:${fake.record?.contentHash}`);
    expect(uploaded.state.remoteFileId).toBe("bundle-record-1");
    // The whole request stream (URLs, headers, multipart bodies) is
    // scanned: no plaintext markers, no bundle passphrase.
    expectNoPlaintext(fake.requests);
    const everything = fake.requests.map((r) => r.body ?? "").join("\n");
    expect(everything).not.toContain(PASS);
    const create = fake.requests.find(
      (r) => r.method === "POST" && r.url.endsWith("/collections/bundles/records"),
    );
    expect(create?.headers["Content-Type"]).toContain("multipart/form-data; boundary=");
    expect(create?.body).toContain('name="ciphertext"; filename="versopad-backup-');

    const probe = await provider.probe();
    expect(probe.exists).toBe(true);
    expect(probe.versionToken).toBe(uploaded.versionToken);
    expect(probe.fileId).toBe("bundle-record-1");

    const downloaded = await provider.downloadBundle({
      passphrase: PASS,
      state: uploaded.state,
    });
    expect(downloaded.bundle.documents.map((d) => d.id)).toEqual(["doc-1", "doc-2"]);
    expect(downloaded.bundle.documents[0].title).toBe("Midnight Secret Song");

    // Re-upload from the recorded state: PATCH version 2, no false conflict.
    const again = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
    });
    if (again.status !== "uploaded") throw new Error("expected uploaded");
    expect(fake.record?.version).toBe(2);
    expect(again.versionToken).toBe(`2:${fake.record?.contentHash}`);
    expect(fake.requests.some((r) => r.method === "PATCH")).toBe(true);
    expectNoPlaintext(fake.requests);
  });

  it("conflict keeps both (foreign bundle + moved version); explicit overwrite only after", async () => {
    const fake = new FakePocketBase();
    const provider = pocketBaseProvider(fake);
    await signInPocketBase(provider);
    const state = createPocketBaseSyncState("note10");
    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state,
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");

    // Another device uploads: version + hash move.
    const otherText = await encryptBundle(
      { documents: [doc({ id: "other", title: "Other Device Song" })] },
      PASS,
    );
    fake.record = {
      ...fake.record!,
      version: 5,
      contentHash: "f".repeat(64),
      text: otherText,
    };
    const writesBefore = fake.requests.filter(
      (r) =>
        r.method === "PATCH" ||
        (r.method === "POST" && r.url.includes("/collections/bundles/records")),
    ).length;
    const conflict = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
    });
    if (conflict.status !== "conflict") throw new Error("expected conflict");
    expect(conflict.remoteBundleText).toBe(otherText);
    expect(conflict.state).toEqual(uploaded.state);
    expect(fake.record.text).toBe(otherText);
    expect(
      fake.requests.filter(
        (r) =>
          r.method === "PATCH" ||
          (r.method === "POST" && r.url.includes("/collections/bundles/records")),
      ).length,
    ).toBe(writesBefore);

    // A device that never synced also conflicts instead of overwriting.
    const fresh = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: createPocketBaseSyncState("tablet"),
    });
    expect(fresh.status).toBe("conflict");
    expect(fake.record.text).toBe(otherText);

    const overwritten = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
      overwriteRemote: true,
    });
    if (overwritten.status !== "uploaded") throw new Error("expected uploaded");
    expect(fake.record.version).toBe(6);
    expect(fake.record.text).not.toBe(otherText);
  });

  it("version moving between probe and write takes the conflict path (race guard)", async () => {
    const fake = new FakePocketBase();
    const provider = pocketBaseProvider(fake);
    await signInPocketBase(provider);
    const state = createPocketBaseSyncState("note10");
    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state,
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");

    const otherText = await encryptBundle(
      { documents: [doc({ id: "racer", title: "Racer Song" })] },
      PASS,
    );
    // First list (probe) sees the recorded version; the re-probe
    // immediately before PATCH sees another device's upload.
    let lists = 0;
    fake.onList = () => {
      lists++;
      if (lists === 2 && fake.record) {
        fake.record = {
          ...fake.record,
          version: fake.record.version + 1,
          contentHash: "e".repeat(64),
          text: otherText,
        };
      }
    };
    const result = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: uploaded.state,
    });
    fake.onList = null;
    if (result.status !== "conflict") throw new Error("expected race conflict");
    expect(result.remoteBundleText).toBe(otherText);
    expect(result.reason).toContain("changed while uploading");
    expect(fake.record?.text).toBe(otherText);
  });

  it("refuses plaintext bundleText before any write; accepts pre-encrypted", async () => {
    const fake = new FakePocketBase();
    const provider = pocketBaseProvider(fake);
    await signInPocketBase(provider);
    const state = createPocketBaseSyncState("note10");
    await expectCode(
      provider.uploadBundle({ bundleText: "plain lyrics, not a bundle", state }),
      "INVALID_INPUT",
    );
    expect(fake.record).toBeNull();
    expect(
      fake.requests.some((r) => r.method === "PATCH" || r.url.endsWith("/records")),
    ).toBe(false);

    const bundleText = await encryptBundle(library(), PASS);
    const uploaded = await provider.uploadBundle({ bundleText, state });
    expect(uploaded.status).toBe("uploaded");
    expect(fake.record?.text).toBe(bundleText);
    const roundTrip = await decryptBundle(fake.record!.text, PASS);
    expect(roundTrip.documents).toHaveLength(2);
  });

  it("expired token refreshes once and retries; rejected refresh is a clean AUTH_FAILED", async () => {
    const fake = new FakePocketBase();
    const store = new InMemoryPocketBaseTokenStore();
    const provider = pocketBaseProvider(fake, store);
    await store.set({
      token: fakeJwt(Math.floor(Date.now() / 1000) - 60),
      userId: "user-1",
      email: "writer@example.com",
      expiresAt: Date.now() - 60_000,
    });
    expect((await provider.probe()).exists).toBe(false);
    expect(fake.refreshCount).toBe(1);
    const refreshed = await store.get();
    expect(refreshed?.expiresAt).toBeGreaterThan(Date.now());

    // Server-side revocation: stored token no longer accepted, refresh
    // rejected too → session cleared, clean AUTH_FAILED, no loop.
    fake.accepted.clear();
    fake.rejectRefresh = true;
    const refreshBefore = fake.refreshCount;
    await expectCode(provider.probe(), "AUTH_FAILED");
    expect(fake.refreshCount).toBe(refreshBefore + 1);
    expect(await store.get()).toBeNull();
    expect((await provider.status()).connected).toBe(false);
  });

  it("errors are CloudSyncError with provider id pocketbase attached", async () => {
    const provider = new PocketBaseProvider();
    const error = await provider.probe().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CloudSyncError);
    expect((error as CloudSyncError).providerId).toBe("pocketbase");
    expect((error as CloudSyncError).code).toBe("SETUP_NEEDED");
  });
});

// ---------------------------------------------------------------------------
// Lane G7 hardening (real PocketBase 0.40.6 verification follow-ups).
// The fake above now models the protected ciphertext file field
// exactly as the real server behaves; these tests pin the client
// side. Error injection uses scripted transports (doubles) — the
// real-server run itself is recorded in docs/lanes/G7-cloud-verify.md.
// ---------------------------------------------------------------------------

describe("PocketBase G7 hardening", () => {
  it("download goes through the file-token endpoint (protected file field)", async () => {
    const fake = new FakePocketBase();
    const provider = pocketBaseProvider(fake);
    await signInPocketBase(provider);
    const uploaded = await provider.uploadBundle({
      library: library(),
      passphrase: PASS,
      state: createPocketBaseSyncState("note10"),
    });
    if (uploaded.status !== "uploaded") throw new Error("expected uploaded");
    fake.requests.length = 0;
    const downloaded = await provider.downloadBundle({
      passphrase: PASS,
      state: uploaded.state,
    });
    expect(downloaded.bundle.documents).toHaveLength(2);
    const paths = fake.requests.map((r) => `${r.method} ${new URL(r.url).pathname}`);
    expect(paths).toContain("POST /api/files/token");
    const fileGet = fake.requests.find((r) => r.url.includes("/api/files/bundles/"));
    expect(new URL(fileGet!.url).searchParams.get("token")).toBe("fake-file-token");
  });

  it("malformed list response is a clean error, never 'no backup exists'", async () => {
    const store = new InMemoryPocketBaseTokenStore();
    await store.set({ token: "t", userId: "user-1", expiresAt: Date.now() + 3_600_000 });
    for (const body of ["<html>login</html>", "{}", '{"items":"nope"}', '{"items":[42]}']) {
      const provider = new PocketBaseProvider({
        config: { baseUrl: "https://sync.example.com" },
        tokenStore: store,
        fetch: async () => response(200, body),
      });
      await expectCode(provider.probe(), "HTTP_ERROR");
      // Upload must stop at the probe: no create over an unknown remote.
      await expectCode(
        provider.uploadBundle({
          library: library(),
          passphrase: PASS,
          state: createPocketBaseSyncState("note10"),
        }),
        "HTTP_ERROR",
      );
    }
  });

  it("redirect and timeout are clean errors with nothing overwritten", async () => {
    const store = new InMemoryPocketBaseTokenStore();
    await store.set({ token: "t", userId: "user-1", expiresAt: Date.now() + 3_600_000 });
    const redirecting = new PocketBaseProvider({
      config: { baseUrl: "https://sync.example.com" },
      tokenStore: store,
      fetch: async () => response(302, ""),
    });
    const err = await redirecting.probe().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CloudSyncError);
    expect((err as CloudSyncError).code).toBe("HTTP_ERROR");
    expect((err as CloudSyncError).message).toContain("redirected");

    const hanging = new PocketBaseProvider({
      config: { baseUrl: "https://sync.example.com" },
      tokenStore: store,
      requestTimeoutMs: 20,
      fetch: () => new Promise(() => undefined),
    });
    const timeoutErr = await hanging.probe().catch((e: unknown) => e);
    expect((timeoutErr as CloudSyncError).code).toBe("NETWORK_ERROR");
    expect((timeoutErr as CloudSyncError).message).toContain("did not answer in time");
  });
});
