import { describe, expect, it } from "vitest";
import type { BundleDocument, ImportPlan } from "../src/sync/bundle";
import {
  base64ToText,
  decideApplyPlan,
  defaultConflictChoices,
  defaultOverrideChoices,
  defaultSelectedIds,
  firebaseObjectPath,
  formatByteSize,
  newProviderSyncState,
  parseFirebaseAuthResponse,
  parseFirebaseRefreshResponse,
  parseProviderConfig,
  parseProviderSyncStates,
  parseStoredFirebaseSession,
  parseSyncSettings,
  providerConfigStatuses,
  serializeProviderConfig,
  serializeProviderSyncStates,
  serializeSyncSettings,
  summarizeImportPlan,
  textToBase64,
  validateBackupPassphrase,
} from "../src/screens/libraryWiring";
import {
  isSecureStoreResetError,
  runSecureStoreReset,
} from "../src/components/SyncPanel";
import {
  createSecureOAuthTokenStore,
  loadProviderSecret,
  oauthRedirectUri,
  oauthTokenSecureKey,
  parseOAuthRedirectUrl,
  providerSecretSecureKey,
  savePendingOAuthAttempt,
  saveProviderSecret,
  secureStoreSet,
  takePendingOAuthAttempt,
  validateExternalUrl,
} from "../src/native/bridge";

function doc(id: string, overrides: Partial<BundleDocument> = {}): BundleDocument {
  return {
    schemaVersion: 1,
    id,
    title: `Doc ${id}`,
    bodyJson: '{"type":"doc","content":[]}',
    bodyText: "words",
    createdAt: 1000,
    updatedAt: 2000,
    docType: "song",
    metadata: {},
    ...overrides,
  };
}

function plan(): ImportPlan {
  return {
    entries: [
      {
        id: "new-plain",
        classification: "new",
        incoming: doc("new-plain"),
        incomingHash: "h1",
        recommendedAction: "create",
        requiresUserChoice: false,
        reason: "Not in the local library yet.",
      },
      {
        id: "new-private",
        classification: "new",
        incoming: doc("new-private", {
          title: "Private entry",
          bodyText: "",
          docType: "journal",
          metadata: { private: true, crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 } },
        }),
        incomingHash: "h2",
        recommendedAction: "create",
        requiresUserChoice: false,
        reason: "Not in the local library yet.",
      },
      {
        id: "changed-1",
        classification: "changed",
        incoming: doc("changed-1", { updatedAt: 3000 }),
        incomingHash: "h3",
        localUpdatedAt: 2000,
        localHash: "old",
        recommendedAction: "replace",
        requiresUserChoice: false,
        reason: "Backup copy is newer than the local copy.",
      },
      {
        id: "conflict-1",
        classification: "conflict",
        incoming: doc("conflict-1", { updatedAt: 1500 }),
        incomingHash: "h4",
        localUpdatedAt: 2000,
        localHash: "local",
        recommendedAction: "keep-local",
        requiresUserChoice: true,
        reason: "Local copy is newer but content differs.",
      },
      {
        id: "same-1",
        classification: "unchanged",
        incoming: doc("same-1"),
        incomingHash: "h5",
        localUpdatedAt: 2000,
        localHash: "h5",
        recommendedAction: "none",
        requiresUserChoice: false,
        reason: "Identical content already on this device.",
      },
    ],
    counts: { new: 2, changed: 1, conflict: 1, unchanged: 1 },
    localOnlyIds: ["local-only-1"],
    newSavedWords: ["midnight"],
    newOverrides: { koda: "K OW1 D AH0" },
    overrideConflicts: [
      { word: "verso", local: "V ER1 S OW0", incoming: "V ER0 S OW1" },
    ],
  };
}

describe("decideApplyPlan", () => {
  it("defaults: create new, replace changed, keep conflict/unchanged/local-only", () => {
    const decision = decideApplyPlan(plan());
    expect(decision.create.map((d) => d.id)).toEqual(["new-plain"]);
    // New private docs never copy ciphertext under a new id; they are
    // routed to the passphrase + importPrivate path.
    expect(decision.createPrivate.map((d) => d.id)).toEqual(["new-private"]);
    expect(decision.replace.map((d) => d.id)).toEqual(["changed-1"]);
    expect(decision.keepLocalIds).toEqual(["conflict-1", "same-1"]);
    expect(decision.localOnlyIds).toEqual(["local-only-1"]);
    expect(decision.addSavedWords).toEqual(["midnight"]);
    expect(decision.applyOverrides).toEqual({ koda: "K OW1 D AH0" });
    expect(decision.counts).toEqual({
      create: 1,
      createPrivate: 1,
      replace: 1,
      keepLocal: 2,
      unchanged: 1,
      localOnly: 1,
    });
  });

  it("explicit use-incoming replaces a conflict; override choice applies", () => {
    const decision = decideApplyPlan(plan(), {
      conflictChoices: { "conflict-1": "use-incoming" },
      overrideChoices: { verso: "use-incoming" },
    });
    expect(decision.replace.map((d) => d.id)).toEqual([
      "changed-1",
      "conflict-1",
    ]);
    expect(decision.applyOverrides).toEqual({
      koda: "K OW1 D AH0",
      verso: "V ER0 S OW1",
    });
  });

  it("deselected new/changed are kept local; missing choices never guess", () => {
    const decision = decideApplyPlan(plan(), {
      selectedIds: { "new-plain": false, "changed-1": false },
      conflictChoices: {},
    });
    expect(decision.create).toEqual([]);
    expect(decision.replace).toEqual([]);
    expect(decision.keepLocalIds).toContain("new-plain");
    expect(decision.keepLocalIds).toContain("changed-1");
    expect(decision.keepLocalIds).toContain("conflict-1");
  });

  it("a replaced private document stays in the as-stored replace set", () => {
    const p = plan();
    p.entries[3].incoming = doc("conflict-1", {
      title: "Private entry",
      bodyText: "",
      metadata: { private: true, crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 } },
    });
    const decision = decideApplyPlan(p, {
      conflictChoices: { "conflict-1": "use-incoming" },
    });
    expect(decision.replace.map((d) => d.id)).toContain("conflict-1");
    expect(decision.createPrivate.map((d) => d.id)).toEqual(["new-private"]);
  });
});

describe("plan defaults + summary", () => {
  it("defaults keep local and select new/changed", () => {
    const p = plan();
    expect(defaultConflictChoices(p)).toEqual({ "conflict-1": "keep-local" });
    expect(defaultOverrideChoices(p)).toEqual({ verso: "keep-local" });
    expect(defaultSelectedIds(p)).toEqual({
      "new-plain": true,
      "new-private": true,
      "changed-1": true,
    });
  });

  it("summary names every class including local-only kept", () => {
    const summary = summarizeImportPlan(plan());
    expect(summary).toContain("2 new");
    expect(summary).toContain("1 changed");
    expect(summary).toContain("1 conflict");
    expect(summary).toContain("1 unchanged");
    expect(summary).toContain("1 only on this device (kept)");
  });
});

describe("sync settings persistence shape", () => {
  it("round-trips settings + state and never carries a password", () => {
    const settings = parseSyncSettings(
      JSON.stringify({
        version: 1,
        deviceId: "device-1",
        webdav: {
          baseUrl: "https://cloud.example.com/dav/",
          username: "jane",
          remotePath: "",
          password: "should-be-dropped",
        },
        password: "also-dropped",
        state: {
          version: 1,
          deviceId: "device-1",
          lastSyncAt: 123,
          remoteEtag: '"abc"',
          remoteLastModified: null,
        },
      }),
      "fallback",
    );
    expect(settings.webdav.baseUrl).toBe("https://cloud.example.com/dav/");
    expect(settings.state?.remoteEtag).toBe('"abc"');
    const serialized = serializeSyncSettings(settings);
    expect(serialized).not.toContain("should-be-dropped");
    expect(serialized).not.toContain("also-dropped");
    expect(serialized).not.toContain("password");
    expect(parseSyncSettings(serialized, "fallback")).toEqual(settings);
  });

  it("malformed or foreign-device state falls back safely", () => {
    expect(parseSyncSettings(null, "dev-x").deviceId).toBe("dev-x");
    expect(parseSyncSettings("not json", "dev-x").webdav.baseUrl).toBe("");
    expect(parseSyncSettings('{"version":2}', "dev-x").state).toBeNull();
    const foreign = parseSyncSettings(
      JSON.stringify({
        version: 1,
        deviceId: "device-1",
        webdav: {},
        state: {
          version: 1,
          deviceId: "other-device",
          lastSyncAt: null,
          remoteEtag: '"x"',
          remoteLastModified: null,
        },
      }),
      "fallback",
    );
    expect(foreign.state).toBeNull();
    const damaged = parseSyncSettings(
      JSON.stringify({
        version: 1,
        deviceId: "device-1",
        webdav: { baseUrl: 42, username: null },
        state: { version: 1, deviceId: "device-1", lastSyncAt: "soon" },
      }),
      "fallback",
    );
    expect(damaged.webdav).toEqual({ baseUrl: "", username: "", remotePath: "" });
    expect(damaged.state).toBeNull();
  });
});

describe("provider config parsing", () => {
  it("keeps only the non-secret config shape", () => {
    const config = parseProviderConfig(
      JSON.stringify({
        googleDrive: {
          clientId: " drive-id ",
          redirectUri: "com.coldakoda.versopad:/oauth",
          clientSecret: "dropped",
        },
        dropbox: { clientId: "app-key", redirectUri: "" },
        firebase: { storageBucket: "versopad.appspot.com", apiKey: "dropped" },
      }),
    );
    expect(config.googleDrive.clientId).toBe("drive-id");
    const serialized = serializeProviderConfig(config);
    expect(serialized).not.toContain("dropped");
    expect(serialized).not.toContain("clientSecret");
    expect(serialized).not.toContain("apiKey");
    expect(parseProviderConfig(serialized)).toEqual(config);
  });

  it("statuses report configured vs missing fields", () => {
    const statuses = providerConfigStatuses(
      parseProviderConfig(
        JSON.stringify({
          googleDrive: { clientId: "id", redirectUri: "uri" },
          dropbox: { clientId: "key" },
          firebase: {},
        }),
      ),
    );
    expect(statuses).toEqual([
      { id: "google-drive", displayName: "Google Drive", configured: true, missing: [] },
      {
        id: "dropbox",
        displayName: "Dropbox",
        configured: false,
        missing: ["redirect URI"],
      },
      {
        id: "firebase",
        displayName: "Firebase",
        configured: false,
        missing: ["storage bucket"],
      },
    ]);
    expect(parseProviderConfig(null).firebase.storageBucket).toBe("");
    expect(parseProviderConfig("{broken").googleDrive.clientId).toBe("");
  });
});

describe("passphrase validation + base64 + sizes", () => {
  it("validates export passphrase and confirm", () => {
    expect(validateBackupPassphrase("")).toContain("no recovery");
    expect(validateBackupPassphrase("abc", "abd")).toContain("do not match");
    expect(validateBackupPassphrase("abc", "abc")).toBeNull();
    expect(validateBackupPassphrase("abc")).toBeNull();
  });

  it("base64 round-trips UTF-8 bundle text", () => {
    const text = '{"magic":"VERSOPAD-BACKUP","note":"café — 🎤 verses"}';
    const encoded = textToBase64(text);
    expect(encoded).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    expect(base64ToText(encoded)).toBe(text);
    expect(textToBase64("")).toBe("");
    expect(base64ToText("")).toBe("");
    expect(() => base64ToText("not!base64")).toThrow();
    expect(() => base64ToText("abc")).toThrow();
  });

  it("formats byte sizes", () => {
    expect(formatByteSize(null)).toBe("unknown size");
    expect(formatByteSize(512)).toBe("512 B");
    expect(formatByteSize(2048)).toBe("2.0 KB");
    expect(formatByteSize(3 * 1024 * 1024)).toBe("3.0 MB");
  });
});

describe("OAuth redirect parsing (D1)", () => {
  it("parses the exact registered redirects", () => {
    expect(oauthRedirectUri("google-drive")).toBe(
      "com.coldakoda.versopad://oauth/google",
    );
    expect(oauthRedirectUri("dropbox")).toBe(
      "com.coldakoda.versopad://oauth/dropbox",
    );
    expect(
      parseOAuthRedirectUrl(
        "com.coldakoda.versopad://oauth/dropbox?code=abc123&state=xyz",
      ),
    ).toEqual({
      providerId: "dropbox",
      code: "abc123",
      state: "xyz",
      error: null,
      errorDescription: null,
    });
    expect(
      parseOAuthRedirectUrl(
        "com.coldakoda.versopad://oauth/google?error=access_denied&state=xyz",
      )?.error,
    ).toBe("access_denied");
  });

  it("rejects foreign scheme/host/path and malformed params", () => {
    const bad = [
      "https://oauth/dropbox?code=abc",
      "com.coldakoda.versopad://evil/dropbox?code=abc",
      "com.coldakoda.versopad://oauth/evil?code=abc",
      "com.coldakoda.versopad://oauth/dropbox/extra?code=abc",
      "com.coldakoda.versopad://oauth/dropbox",
      "com.coldakoda.versopad://oauth/dropbox?code=a&code=b",
      "com.coldakoda.versopad://oauth/dropbox?code=a&error=access_denied",
      "com.coldakoda.versopad://oauth/dropbox?code=",
      "com.coldakoda.versopad://user:pass@oauth/dropbox?code=abc",
      "com.coldakoda.versopad://oauth:8443/dropbox?code=abc",
      "com.coldakoda.versopad://oauth/dropbox?code=abc#fragment",
      "com.coldakoda.versopad://oauth/dropbox?code=a b",
      `com.coldakoda.versopad://oauth/dropbox?code=${"a".repeat(5000)}`,
      "not a url",
      "",
      null,
      42,
    ];
    for (const value of bad) {
      expect(parseOAuthRedirectUrl(value)).toBeNull();
    }
  });

  it("external URLs must be https without credentials", () => {
    expect(validateExternalUrl("https://accounts.google.com/o/oauth2/v2/auth?x=1")).toContain(
      "accounts.google.com",
    );
    expect(() => validateExternalUrl("http://example.com")).toThrow();
    expect(() => validateExternalUrl("https://user:pass@example.com")).toThrow();
    expect(() => validateExternalUrl("com.coldakoda.versopad://oauth/google")).toThrow();
  });
});

describe("Keystore OAuth token store shape (D1)", () => {
  it("uses per-provider keys and round-trips tokens redacted", async () => {
    expect(oauthTokenSecureKey("google-drive")).toBe("oauth.google-drive");
    expect(oauthTokenSecureKey("dropbox")).toBe("oauth.dropbox");
    const store = createSecureOAuthTokenStore("dropbox");
    await store.clear();
    expect(await store.get()).toBeNull();
    await store.set({
      accessToken: "access-1",
      refreshToken: "refresh-1",
      expiresAt: 123456,
      scope: "files.content.read",
      tokenType: "bearer",
    });
    expect(await store.get()).toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-1",
      expiresAt: 123456,
      scope: "files.content.read",
      tokenType: "bearer",
    });
    expect(JSON.stringify(store)).not.toContain("access-1");
    expect(JSON.stringify(store)).not.toContain("refresh-1");
    await store.clear();
    expect(await store.get()).toBeNull();
  });

  it("damaged stored value reads as signed out, never throws", async () => {
    const store = createSecureOAuthTokenStore("google-drive");
    await secureStoreSet({ key: "oauth.google-drive", value: "{broken" });
    expect(await store.get()).toBeNull();
    await secureStoreSet({
      key: "oauth.google-drive",
      value: JSON.stringify({ accessToken: 42 }),
    });
    expect(await store.get()).toBeNull();
    await secureStoreSet({
      key: "oauth.google-drive",
      value: JSON.stringify({ accessToken: "ok", expiresAt: "soon" }),
    });
    expect(await store.get()).toBeNull();
    await expect(
      store.set({ accessToken: "", expiresAt: null }),
    ).rejects.toThrow();
    await store.clear();
  });

  it("pending attempt is single-use and expires", async () => {
    const attempt = {
      providerId: "dropbox" as const,
      codeVerifier: "v".repeat(43),
      state: "state-1",
      createdAt: 1_000_000,
    };
    await savePendingOAuthAttempt(attempt);
    expect(await takePendingOAuthAttempt(1_060_000)).toEqual(attempt);
    expect(await takePendingOAuthAttempt(1_060_000)).toBeNull();
    await savePendingOAuthAttempt(attempt);
    expect(await takePendingOAuthAttempt(1_000_000 + 11 * 60 * 1000)).toBeNull();
  });

  it("provider secrets use secure-store keys, not config keys", async () => {
    expect(providerSecretSecureKey("google-drive")).toBe(
      "oauth.google-drive.client-secret",
    );
    expect(providerSecretSecureKey("firebase")).toBe("firebase.api-key");
    await saveProviderSecret("firebase", "  test-api-key  ");
    expect(await loadProviderSecret("firebase")).toBe("test-api-key");
  });
});

describe("provider sync state + Firebase helpers (D1)", () => {
  it("round-trips provider states and drops damaged entries", () => {
    const state = {
      ...newProviderSyncState("dropbox", "device-1"),
      lastSyncAt: 999,
      remoteVersionToken: "rev-1",
    };
    const serialized = serializeProviderSyncStates({ dropbox: state });
    expect(parseProviderSyncStates(serialized)).toEqual({ dropbox: state });
    expect(
      parseProviderSyncStates(
        JSON.stringify({
          dropbox: { ...state, providerId: "firebase" },
          firebase: "junk",
        }),
      ),
    ).toEqual({});
    expect(parseProviderSyncStates("{broken")).toEqual({});
    expect(serialized).not.toContain("token\"");
  });

  it("builds per-user Firebase paths and parses auth responses", () => {
    expect(firebaseObjectPath("uid_123-ABC")).toBe(
      "users/uid_123-ABC/versopad-library.versopad-backup",
    );
    expect(firebaseObjectPath("../escape")).toBeNull();
    expect(firebaseObjectPath("")).toBeNull();
    const session = parseFirebaseAuthResponse(
      JSON.stringify({
        localId: "uid1",
        email: "jane@example.com",
        idToken: "id-1",
        refreshToken: "refresh-1",
        expiresIn: "3600",
      }),
      1000,
    );
    expect(session).toEqual({
      uid: "uid1",
      email: "jane@example.com",
      idToken: "id-1",
      refreshToken: "refresh-1",
      expiresAt: 1000 + 3600 * 1000,
    });
    expect(parseFirebaseAuthResponse("{}")).toBeNull();
    expect(parseFirebaseAuthResponse("not json")).toBeNull();
    const refreshed = parseFirebaseRefreshResponse(
      JSON.stringify({ id_token: "id-2", expires_in: "3600" }),
      session!,
      2000,
    );
    expect(refreshed?.idToken).toBe("id-2");
    expect(refreshed?.refreshToken).toBe("refresh-1");
    expect(parseStoredFirebaseSession(JSON.stringify(session))).toEqual(session);
    expect(parseStoredFirebaseSession("{broken")).toBeNull();
    expect(parseStoredFirebaseSession(null)).toBeNull();
  });
});

describe("secure-store reset recovery (lane IC)", () => {
  it("detects only the native errors that call for a reset", () => {
    // Exact SecureStore.kt messages (invalidated get/set, damaged key).
    expect(
      isSecureStoreResetError(
        "The device secure-store key was invalidated, so this saved secret can no longer be read. Reset the secure store and re-enter it.",
      ),
    ).toBe(true);
    expect(
      isSecureStoreResetError(
        "The device secure-store key was invalidated, so saved secrets can no longer be read. Reset the secure store and re-enter them.",
      ),
    ).toBe(true);
    expect(
      isSecureStoreResetError(
        "The device secure-store key is damaged. Reset the secure store and re-enter saved secrets.",
      ),
    ).toBe(true);
    // Generic failures: re-entering one secret is the smaller fix;
    // these must not surface the destructive reset at the top.
    expect(
      isSecureStoreResetError("Saved secret could not be decrypted; re-enter it"),
    ).toBe(false);
    expect(isSecureStoreResetError("Could not encrypt the secret")).toBe(false);
    expect(isSecureStoreResetError("Network request failed")).toBe(false);
    expect(isSecureStoreResetError(null)).toBe(false);
    expect(isSecureStoreResetError(undefined)).toBe(false);
    expect(isSecureStoreResetError("")).toBe(false);
  });

  it("runs the bridge reset when present", async () => {
    let calls = 0;
    const outcome = await runSecureStoreReset(async () => {
      calls += 1;
    });
    expect(outcome).toEqual({ ok: true });
    expect(calls).toBe(1);
  });

  it("is honest setup-needed when the bridge method is absent", async () => {
    for (const absent of [undefined, null, "secureStoreReset", 42, {}]) {
      const outcome = await runSecureStoreReset(absent);
      expect(outcome.ok).toBe(false);
      if (!outcome.ok) {
        expect(outcome.reason).toBe("unavailable");
        expect(outcome.message).toContain("Setup needed");
        // Never steer the user to the document-deleting workaround.
        expect(outcome.message).toContain("deletes your documents");
      }
    }
  });

  it("reports failure with the native message and documents untouched", async () => {
    const outcome = await runSecureStoreReset(async () => {
      throw new Error(
        "Saved secrets were cleared, but the old secure-store key could not be removed",
      );
    });
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.reason).toBe("failed");
      // Partial-clear honesty: the native detail survives, and the
      // copy admits credentials may already be gone.
      expect(outcome.message).toContain("could not be removed");
      expect(outcome.message).toContain("may already be cleared");
      expect(outcome.message).toContain("documents are untouched");
    }
    const syncThrow = await runSecureStoreReset(() => {
      throw new Error("Could not clear the saved secrets");
    });
    expect(syncThrow.ok).toBe(false);
  });
});
