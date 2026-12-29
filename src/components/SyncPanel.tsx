import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import * as bridgeNs from "../native/bridge";
import {
  addSavedWord,
  clearPendingOAuthAttempt,
  createDocument,
  createSecureOAuthTokenStore,
  createSecureWebDavCredentialStore,
  deleteDocument,
  getLaunchOAuthUrl,
  listDocuments,
  listOverrides,
  listSavedWords,
  loadDocument,
  loadProviderSecret,
  onOAuthRedirect,
  openExternalUrl,
  pickTextFile,
  saveDocument,
  savePendingOAuthAttempt,
  saveProviderSecret,
  secureStoreDelete,
  secureStoreGet,
  secureStoreSet,
  setOverride,
  shareFile,
  shareText,
  takePendingOAuthAttempt,
  type OAuthRedirect,
} from "../native/bridge";
import type {
  CloudSyncProvider,
  ProviderSyncState,
} from "../sync/providers/types";
import {
  BUNDLE_MIME_TYPE,
  backupFilename,
  decryptBundle,
  encryptBundle,
  inspectBundle,
  isBundleText,
  planImport,
  type BundleDocument,
  type BundleHeaderInfo,
  type DecryptedBundle,
  type ImportPlan,
  type LibraryBundle,
} from "../sync/bundle";
import {
  DEFAULT_REMOTE_PATH,
  WebDavSyncClient,
  createSyncState,
  type FetchLike,
  type RemoteFileInfo,
  type SyncState,
} from "../sync/webdav";
import { PRIVATE_TITLE, assessPassphrase, importPrivate } from "../journal";
import { errorMessage, formatUpdatedAt, pluralize } from "./format";
import { useDialogFocusTrap } from "../creative/panelUi";
import {
  DEFAULT_PROVIDER_REDIRECT_URIS,
  FIREBASE_SESSION_SECURE_KEY,
  PROVIDER_CONFIG_STORAGE_KEY,
  PROVIDER_STATE_STORAGE_KEY,
  SYNC_SETTINGS_STORAGE_KEY,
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
  type ConflictChoice,
  type FirebaseSession,
  type OverrideChoice,
  type ProviderId,
  type ProviderLocalConfig,
  type ProviderSyncStates,
  type SyncSettings,
} from "../screens/libraryWiring";

/*
 * Backup & sync panel (lane C1) — UI over the S9 encrypted bundles +
 * WebDAV adapter and the S10 provider adapters. Local-first and
 * optional: nothing leaves the device unless the writer exports a
 * bundle or configures their own server/provider. Private documents
 * are gathered exactly as stored (ciphertext); session-unlocked
 * plaintext never enters a bundle. Secrets (WebDAV password, OAuth
 * tokens, client secrets, Firebase session/apiKey) live only in the
 * Keystore secure store; localStorage holds non-secret config + sync
 * state. OAuth sign-in opens the system browser (never an embedded
 * WebView prompt) and returns via the versopad deep link (D1).
 */

interface SyncPanelProps {
  /** Refresh the library after an import; replaced ids may need locking. */
  onLibraryChanged: (replacedIds?: string[]) => void | Promise<void>;
  /** Sheet-host contract (J2): supply only when hosted in a modal
   *  sheet; enables the focus trap + Escape-to-close. Omit inline. */
  onRequestClose?: () => void;
}

interface PendingPlan {
  plan: ImportPlan;
  sourceLabel: string;
  localTitles: Map<string, string>;
  /** Sync state to persist only after the merge is applied. */
  onAppliedState?: SyncState;
  /** Provider sync-state persistence, run only after a clean apply. */
  onApplied?: () => void;
}

interface WebDavConflict {
  remoteBundleText: string;
  remoteEtag: string | null;
  remoteLastModified: string | null;
  reason: string;
}

interface ProviderStatusView {
  id: string;
  displayName: string;
  configured: boolean;
  connected: boolean;
  setupNeeded: string | null;
}

/*
 * PocketBase (E1) joins the provider card row, but its config/state
 * persistence lives here rather than in libraryWiring (coordinator-
 * owned this lane; same for the CloudProviderId union member). The
 * session token goes to the Keystore secure store like every other
 * provider secret; localStorage holds only the non-secret server URL
 * / collection and the version-token sync state.
 */
type AnyProviderId = ProviderId | "pocketbase";

const POCKETBASE_CONFIG_STORAGE_KEY = "versopad.sync.pocketbase-config.v1";
const POCKETBASE_STATE_STORAGE_KEY = "versopad.sync.pocketbase-state.v1";
const POCKETBASE_SESSION_SECURE_KEY = "pocketbase.session";

interface PocketBaseLocalConfig {
  baseUrl: string;
  collection: string;
}

function parsePocketBaseConfig(raw: string | null): PocketBaseLocalConfig {
  const empty = { baseUrl: "", collection: "" };
  if (!raw) return empty;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    return {
      baseUrl:
        typeof value.baseUrl === "string" && value.baseUrl.length <= 2048
          ? value.baseUrl
          : "",
      collection:
        typeof value.collection === "string" && value.collection.length <= 64
          ? value.collection
          : "",
    };
  } catch {
    return empty;
  }
}

/** Defensive read of persisted PocketBase sync state; damage → null. */
function parsePocketBaseStoredState(
  raw: string | null,
): ProviderSyncState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ProviderSyncState>;
    if (
      value.version !== 1 ||
      (value.providerId as string) !== "pocketbase" ||
      typeof value.deviceId !== "string" ||
      value.deviceId.length === 0 ||
      !(
        value.lastSyncAt === null ||
        (typeof value.lastSyncAt === "number" &&
          Number.isFinite(value.lastSyncAt))
      ) ||
      !(
        value.remoteVersionToken === null ||
        typeof value.remoteVersionToken === "string"
      ) ||
      !(value.remoteFileId === null || typeof value.remoteFileId === "string")
    ) {
      return null;
    }
    return value as ProviderSyncState;
  } catch {
    return null;
  }
}

function newDeviceId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return `device-${cryptoObj.randomUUID()}`;
  }
  return `device-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readStorage(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Storage unavailable (private mode etc.): settings simply won't
    // persist; sync itself still works for the session.
  }
}

/* ------------------------------------------------------------------ */
/* Transport: native httpRequest when the C2 bridge lane has landed,  */
/* otherwise the WebView fetch (CORS-limited; the UI says so).        */
/* ------------------------------------------------------------------ */

type NativeHttpRequest = (request: {
  url: string;
  method: string;
  headers: Record<string, string>;
  bodyBase64?: string;
  timeoutMs?: number;
}) => Promise<unknown>;

function nativeHttpRequest(): NativeHttpRequest | null {
  const candidate = (bridgeNs as Record<string, unknown>).httpRequest;
  return typeof candidate === "function"
    ? (candidate as NativeHttpRequest)
    : null;
}

/**
 * Preferred transport: the bridge's own FetchLike adapter
 * (`nativeFetch`, C2 lane) when present; else an adapter over
 * `httpRequest`; else null and the sync modules use WebView fetch
 * (CORS-limited — the UI says so).
 */
function bridgeFetchLike(): FetchLike | null {
  const nativeFetch = (bridgeNs as Record<string, unknown>).nativeFetch;
  if (typeof nativeFetch === "function") {
    return nativeFetch as FetchLike;
  }
  const httpRequest = nativeHttpRequest();
  return httpRequest ? nativeFetchLike(httpRequest) : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Adapt the native httpRequest shape to the S9 FetchLike contract. */
function nativeFetchLike(httpRequest: NativeHttpRequest): FetchLike {
  return async (url, init) => {
    const result = await httpRequest({
      url,
      method: init.method,
      headers: init.headers,
      // Match the sync adapters' 120s request timeout (bridge
      // default is 30s, tight for a whole-library bundle upload on
      // a slow connection; bridge cap is 300s).
      timeoutMs: 120_000,
      ...(init.body !== undefined
        ? { bodyBase64: textToBase64(init.body) }
        : {}),
    });
    if (!isRecord(result) || typeof result.status !== "number") {
      throw new Error("The connection returned an unreadable response from the server.");
    }
    const headers = isRecord(result.headers) ? result.headers : {};
    const headerByLower = new Map<string, string>();
    for (const [name, value] of Object.entries(headers)) {
      if (typeof value === "string") headerByLower.set(name.toLowerCase(), value);
    }
    let bodyText = "";
    if (typeof result.bodyText === "string") bodyText = result.bodyText;
    else if (typeof result.body === "string") bodyText = result.body;
    else if (typeof result.bodyBase64 === "string") {
      bodyText = base64ToText(result.bodyBase64);
    }
    return {
      status: result.status,
      headers: {
        get: (name: string) => headerByLower.get(name.toLowerCase()) ?? null,
      },
      text: async () => bodyText,
    };
  };
}


/* ------------------------------------------------------------------ */
/* Secure-store reset (lane IC): recovery when the Keystore key is    */
/* invalidated/damaged and saved secrets can no longer be read. The   */
/* bridge method is added by lane IB; code against it defensively so  */
/* a build without it says so honestly instead of crashing or faking  */
/* a reset.                                                           */
/* ------------------------------------------------------------------ */

export type SecureStoreResetOutcome =
  | { ok: true }
  | { ok: false; reason: "unavailable" | "failed"; message: string };

/**
 * True only for the native errors that actually call for a reset:
 * SecureStore.kt's invalidated-key and damaged-key messages both end
 * in "Reset the secure store…". A generic decrypt/read failure is
 * not included — re-entering that one secret is the smaller fix, and
 * the advanced-area reset remains available regardless.
 */
export function isSecureStoreResetError(
  message: string | null | undefined,
): boolean {
  if (!message) return false;
  return (
    /reset the secure store/i.test(message) ||
    /secure-store key was invalidated/i.test(message) ||
    /secure-store key is damaged/i.test(message)
  );
}

/**
 * Run the bridge reset if this build has it. `resetFn` is whatever
 * `bridge.secureStoreReset` resolved to (possibly undefined on a
 * build predating lane IB); anything that is not a function is an
 * honest setup-needed outcome, never a silent no-op success.
 */
export async function runSecureStoreReset(
  resetFn: unknown,
): Promise<SecureStoreResetOutcome> {
  if (typeof resetFn !== "function") {
    return {
      ok: false,
      reason: "unavailable",
      message:
        "Setup needed: this build doesn't include secure-store reset yet, so saved credentials can't be cleared from inside the app. Update VersoPad, then reset here. Don't clear the app's data in Android Settings to work around it — that deletes your documents too.",
    };
  }
  try {
    await (resetFn as () => Promise<void>)();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      reason: "failed",
      message: `Secure-store reset didn't finish: ${errorMessage(error)} Saved credentials may already be cleared, so be ready to re-enter them. Your documents are untouched either way.`,
    };
  }
}

/**
 * Plain-language failure copy for every sync error path: what
 * happened, what to do next, and whether the writer's data is safe,
 * with the underlying detail kept last (it carries the specific
 * cause — and the secure-store reset detection above reads it).
 * Callers must only claim the safety their path actually guarantees
 * (e.g. an interrupted upload may leave an incomplete remote copy).
 */
export function syncFailureMessage(
  headline: string,
  nextStep: string,
  safety: string,
  error: unknown,
): string {
  const detail = errorMessage(error).trim();
  const detailSentence = ` Details: ${detail}${/[.!?]$/.test(detail) ? "" : "."}`;
  return `${headline} ${nextStep} ${safety}${detailSentence}`;
}

export function SyncPanel({ onLibraryChanged, onRequestClose }: SyncPanelProps) {
  // J2 sheet-host focus trap: this panel is not itself a modal (it
  // renders inside a host sheet or inline in a page), so the trap is
  // opt-in via onRequestClose. When the host supplies it, Tab cycles
  // inside the enclosing aria-modal sheet (header/tabs included) or
  // this root, Escape requests close of exactly that layer, and focus
  // restores to the invoker. Without it: no trap, no behavior change
  // (trapping an inline panel would strand keyboard users).
  const sheetTrapRef = useRef<HTMLElement | null>(null);
  useDialogFocusTrap({
    active: onRequestClose !== undefined,
    containerRef: sheetTrapRef,
    onEscape: () => onRequestClose?.(),
  });
  const trapRootRef = (el: HTMLElement | null) => {
    sheetTrapRef.current =
      el?.closest<HTMLElement>('[aria-modal="true"]') ?? el;
  };

  const [settings, setSettings] = useState<SyncSettings>(() =>
    parseSyncSettings(readStorage(SYNC_SETTINGS_STORAGE_KEY), newDeviceId()),
  );
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const persistSettings = useCallback((next: SyncSettings) => {
    settingsRef.current = next;
    setSettings(next);
    writeStorage(SYNC_SETTINGS_STORAGE_KEY, serializeSyncSettings(next));
  }, []);

  const currentState = useCallback((): SyncState => {
    const current = settingsRef.current;
    return current.state ?? createSyncState(current.deviceId);
  }, []);

  /** Gather the whole library as stored (private = ciphertext). */
  const gatherLibrary = useCallback(
    async (onProgress: (stage: string) => void): Promise<LibraryBundle> => {
      const summaries = await listDocuments();
      const documents: BundleDocument[] = [];
      for (let i = 0; i < summaries.length; i += 1) {
        onProgress(
          `Gathering your library (${i + 1} of ${summaries.length})…`,
        );
        const doc = await loadDocument(summaries[i].id);
        documents.push({ ...doc, metadata: { ...doc.metadata } });
      }
      onProgress("Gathering saved words and pronunciation overrides…");
      const [savedWords, overrides] = await Promise.all([
        listSavedWords(),
        listOverrides(),
      ]);
      return { documents, savedWords, overrides };
    },
    [],
  );

  const shareBundleText = useCallback(
    async (text: string, filename: string): Promise<"file" | "text" | null> => {
      try {
        const { shared } = await shareFile({
          filename,
          mimeType: BUNDLE_MIME_TYPE,
          base64: textToBase64(text),
        });
        if (shared) return "file";
      } catch {
        // Fall through to the text share path.
      }
      try {
        const shared = await shareText({
          filename,
          mimeType: BUNDLE_MIME_TYPE,
          text,
        });
        if (shared) return "text";
      } catch {
        // Reported by the caller as "sharing didn't complete".
      }
      return null;
    },
    [],
  );

  /* ---------------- Encrypted backup export ---------------- */

  const [exportPass, setExportPass] = useState("");
  const [exportConfirm, setExportConfirm] = useState("");
  const [exportStage, setExportStage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [pendingShare, setPendingShare] = useState<{
    filename: string;
    text: string;
  } | null>(null);
  const exportAssessment =
    exportPass.length > 0 ? assessPassphrase(exportPass) : null;

  const runExport = useCallback(async () => {
    if (exportStage) return;
    const problem = validateBackupPassphrase(exportPass, exportConfirm);
    if (problem) {
      setExportError(problem);
      return;
    }
    setExportError(null);
    setExportNotice(null);
    setPendingShare(null);
    try {
      const library = await gatherLibrary(setExportStage);
      setExportStage(
        `Encrypting ${library.documents.length} ${pluralize(library.documents.length, "document")}…`,
      );
      const text = await encryptBundle(library, exportPass, {
        deviceId: settingsRef.current.deviceId,
      });
      const filename = backupFilename();
      setExportStage("Opening the share sheet…");
      const shared = await shareBundleText(text, filename);
      if (shared) {
        setExportNotice(
          `Encrypted backup file “${filename}” (${formatByteSize(text.length)}) was handed to Android's share sheet — save it wherever you chose there. Keep several dated backups, and keep the passphrase somewhere only you can reach: without it the file can't be opened, and there is no recovery.`,
        );
        setExportPass("");
        setExportConfirm("");
      } else {
        setPendingShare({ filename, text });
        setExportError(
          "Your backup file was encrypted (locked), but sharing didn't finish, so it hasn't been saved anywhere yet. Tap “Share the backup file again” — until then it exists only in memory and is lost if you leave this screen.",
        );
      }
    } catch (error) {
      setExportError(
        syncFailureMessage(
          "Your backup file wasn't created.",
          "Try exporting again.",
          "Your library is unchanged and nothing was shared.",
          error,
        ),
      );
    } finally {
      setExportStage(null);
    }
  }, [exportStage, exportPass, exportConfirm, gatherLibrary, shareBundleText]);

  const retryShare = useCallback(async () => {
    if (!pendingShare || exportStage) return;
    setExportStage("Opening the share sheet…");
    const shared = await shareBundleText(pendingShare.text, pendingShare.filename);
    setExportStage(null);
    if (shared) {
      setExportNotice(`Encrypted backup file “${pendingShare.filename}” shared — it is saved wherever you sent it, and your passphrase is needed to open it.`);
      setExportError(null);
      setPendingShare(null);
      setExportPass("");
      setExportConfirm("");
    } else {
      setExportError(
        "Sharing still didn't finish, so the encrypted backup file still isn't saved anywhere. Try another destination in the share sheet.",
      );
    }
  }, [pendingShare, exportStage, shareBundleText]);

  /* ---------------- Import review (shared) ---------------- */

  const [pendingPlan, setPendingPlan] = useState<PendingPlan | null>(null);
  const [conflictChoices, setConflictChoices] = useState<
    Record<string, ConflictChoice>
  >({});
  const [overrideChoices, setOverrideChoices] = useState<
    Record<string, OverrideChoice>
  >({});
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [applyStage, setApplyStage] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applyNotice, setApplyNotice] = useState<string | null>(null);
  const [privateQueue, setPrivateQueue] = useState<BundleDocument[]>([]);
  const [privatePass, setPrivatePass] = useState("");
  const [privateError, setPrivateError] = useState<string | null>(null);
  const [privateBusy, setPrivateBusy] = useState(false);

  const openPlan = useCallback(
    async (
      incoming: DecryptedBundle | LibraryBundle,
      sourceLabel: string,
      onAppliedState?: SyncState,
      onProgress?: (stage: string) => void,
      onApplied?: () => void,
    ) => {
      const local = await gatherLibrary(onProgress ?? (() => undefined));
      const plan = await planImport(incoming, local);
      setConflictChoices(defaultConflictChoices(plan));
      setOverrideChoices(defaultOverrideChoices(plan));
      setSelectedIds(defaultSelectedIds(plan));
      setApplyError(null);
      setApplyNotice(null);
      setPendingPlan({
        plan,
        sourceLabel,
        localTitles: new Map(local.documents.map((doc) => [doc.id, doc.title])),
        ...(onAppliedState ? { onAppliedState } : {}),
        ...(onApplied ? { onApplied } : {}),
      });
    },
    [gatherLibrary],
  );

  const applyPlan = useCallback(async () => {
    if (!pendingPlan || applyStage) return;
    const decision = decideApplyPlan(pendingPlan.plan, {
      conflictChoices,
      overrideChoices,
      selectedIds,
    });
    const total =
      decision.create.length +
      decision.replace.length +
      decision.addSavedWords.length +
      Object.keys(decision.applyOverrides).length;
    let done = 0;
    let failures = 0;
    const replacedIds: string[] = [];
    setApplyError(null);
    setApplyNotice(null);
    try {
      for (const doc of decision.create) {
        setApplyStage(`Importing ${done + 1} of ${Math.max(total, 1)}…`);
        let createdId: string | null = null;
        try {
          const created = await createDocument({
            title: doc.title,
            docType: doc.docType ?? "song",
            metadata: doc.metadata,
          });
          createdId = created.id;
          await saveDocument({
            id: created.id,
            title: doc.title,
            bodyJson: doc.bodyJson,
            bodyText: doc.bodyText,
          });
        } catch {
          failures += 1;
          if (createdId) await deleteDocument(createdId).catch(() => false);
        }
        done += 1;
      }
      for (const doc of decision.replace) {
        setApplyStage(`Importing ${done + 1} of ${Math.max(total, 1)}…`);
        try {
          // Same id, as stored: private ciphertext keeps its AAD binding.
          await saveDocument({
            id: doc.id,
            title: doc.title,
            bodyJson: doc.bodyJson,
            bodyText: doc.bodyText,
            docType: doc.docType ?? "song",
            metadata: doc.metadata,
          });
          replacedIds.push(doc.id);
        } catch {
          failures += 1;
        }
        done += 1;
      }
      for (const word of decision.addSavedWords) {
        try {
          await addSavedWord(word);
        } catch {
          failures += 1;
        }
        done += 1;
      }
      for (const [word, phonemes] of Object.entries(decision.applyOverrides)) {
        try {
          await setOverride(word, phonemes);
        } catch {
          failures += 1;
        }
        done += 1;
      }
    } finally {
      setApplyStage(null);
    }
    if (pendingPlan.onAppliedState && failures === 0) {
      persistSettings({
        ...settingsRef.current,
        state: pendingPlan.onAppliedState,
      });
    }
    if (pendingPlan.onApplied && failures === 0) {
      pendingPlan.onApplied();
    }
    setPrivateQueue(decision.createPrivate);
    setPendingPlan(null);
    const parts = [
      `${decision.counts.create} created`,
      `${decision.counts.replace} replaced`,
      `${decision.counts.keepLocal} kept as-is on this device`,
      `${decision.counts.localOnly} only-on-this-device kept (never auto-deleted)`,
    ];
    if (decision.addSavedWords.length > 0) {
      parts.push(`${decision.addSavedWords.length} saved words added`);
    }
    if (decision.counts.createPrivate > 0) {
      parts.push(
        `${decision.counts.createPrivate} private ${pluralize(decision.counts.createPrivate, "entry", "entries")} waiting for ${decision.counts.createPrivate === 1 ? "its" : "their"} own passphrase below`,
      );
    }
    if (failures > 0) {
      setApplyError(
        `Import finished with ${failures} ${pluralize(failures, "failure")}. Applied: ${parts.join(", ")}. Nothing was deleted. Import the same backup again to retry the ones that failed.`,
      );
    } else {
      setApplyNotice(`Import applied: ${parts.join(", ")}.`);
    }
    await onLibraryChanged(replacedIds);
  }, [
    pendingPlan,
    applyStage,
    conflictChoices,
    overrideChoices,
    selectedIds,
    persistSettings,
    onLibraryChanged,
  ]);

  const submitPrivateQueue = useCallback(async () => {
    const doc = privateQueue[0];
    if (!doc || privateBusy) return;
    if (privatePass.length === 0) {
      setPrivateError("Enter the passphrase that locks this private entry.");
      return;
    }
    setPrivateBusy(true);
    setPrivateError(null);
    let placeholderId: string | null = null;
    try {
      const created = await createDocument({
        title: PRIVATE_TITLE,
        docType: doc.docType ?? "journal",
      });
      placeholderId = created.id;
      // Decrypt under the bundle id, re-encrypt under the new id; the
      // entry stays locked and its plaintext never enters the session.
      const payload = await importPrivate(
        {
          id: doc.id,
          title: doc.title,
          bodyJson: doc.bodyJson,
          bodyText: doc.bodyText,
          docType: doc.docType ?? "journal",
          metadata: doc.metadata,
        },
        privatePass,
        created.id,
      );
      await saveDocument(payload);
      setPrivateQueue((queue) => queue.slice(1));
      setPrivatePass("");
      setApplyNotice("Private entry imported and locked under its passphrase.");
      await onLibraryChanged();
    } catch (error) {
      if (placeholderId) await deleteDocument(placeholderId).catch(() => false);
      setPrivateError(
        syncFailureMessage(
          "That private entry couldn't be imported.",
          "Check its passphrase and try again.",
          "The entry is still waiting below, locked, and your library is unchanged.",
          error,
        ),
      );
    } finally {
      setPrivateBusy(false);
    }
  }, [privateQueue, privateBusy, privatePass, onLibraryChanged]);

  /* ---------------- Backup file import ---------------- */

  const [picked, setPicked] = useState<{
    name: string;
    text: string;
    header: BundleHeaderInfo;
  } | null>(null);
  const [importPass, setImportPass] = useState("");
  const [importStage, setImportStage] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const pickBackup = useCallback(async () => {
    if (importStage) return;
    setImportError(null);
    setImportStage("Opening the file picker…");
    try {
      const result = await pickTextFile();
      if (result.cancelled) return;
      if (!isBundleText(result.text)) {
        setPicked(null);
        setImportError(
          `“${result.name}” is not a VersoPad encrypted backup (.versopad-backup). For .txt, .md, .fountain, or plain JSON backups, use Import on the Library tab. Nothing was imported.`,
        );
        return;
      }
      setPicked({
        name: result.name,
        text: result.text,
        header: inspectBundle(result.text),
      });
      setImportPass("");
    } catch (error) {
      setImportError(
        `Couldn't open that file: ${errorMessage(error)} Backups larger than 10 MB can't be picked in this build yet. Nothing was imported and your library is unchanged.`,
      );
    } finally {
      setImportStage(null);
    }
  }, [importStage]);

  const decryptPicked = useCallback(async () => {
    if (!picked || importStage) return;
    if (importPass.length === 0) {
      setImportError("Enter the passphrase that locked this backup file.");
      return;
    }
    setImportError(null);
    setImportStage("Unlocking the backup file…");
    try {
      const bundle = await decryptBundle(picked.text, importPass);
      await openPlan(bundle, `Backup file “${picked.name}”`, undefined, setImportStage);
      setPicked(null);
      setImportPass("");
    } catch (error) {
      // Wrong passphrase / altered backup: one clean error, nothing applied.
      setImportError(
        syncFailureMessage(
          "That backup file couldn't be unlocked.",
          "Check the passphrase — it must be the one that locked this file — then try again.",
          "Nothing was imported and your library is unchanged.",
          error,
        ),
      );
    } finally {
      setImportStage(null);
    }
  }, [picked, importStage, importPass, openPlan]);

  /* ---------------- WebDAV ---------------- */

  const [davUrl, setDavUrl] = useState(settings.webdav.baseUrl);
  const [davUsername, setDavUsername] = useState(settings.webdav.username);
  const [davPassword, setDavPassword] = useState(""); // loaded from Keystore secure store
  const [davRemotePath, setDavRemotePath] = useState(settings.webdav.remotePath);
  const [davPass, setDavPass] = useState("");
  const [davStage, setDavStage] = useState<string | null>(null);
  const [davError, setDavError] = useState<string | null>(null);
  const [davNotice, setDavNotice] = useState<string | null>(null);
  const [probeInfo, setProbeInfo] = useState<RemoteFileInfo | null>(null);
  const [davConflict, setDavConflict] = useState<WebDavConflict | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const credentialStoreRef = useRef(createSecureWebDavCredentialStore());
  const hasNativeTransport = useMemo(() => bridgeFetchLike() !== null, []);

  useEffect(() => {
    let cancelled = false;
    credentialStoreRef.current
      .get()
      .then((saved) => {
        if (cancelled || !saved) return;
        setDavPassword((current) => current || saved.password);
        setDavUsername((current) => current || saved.username);
      })
      .catch(() => {
        // Secure store unreadable: user re-enters; never block the panel.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const davClient = useCallback(async (): Promise<WebDavSyncClient> => {
    if (!davUrl.trim()) {
      throw new Error(
        "Enter your WebDAV server address first, like https://cloud.example.com/remote.php/dav/files/you/.",
      );
    }
    if (!davUsername.trim() || !davPassword) {
      throw new Error(
        "Enter your WebDAV username and password first. They're kept only in this device's secure storage, never in backups.",
      );
    }
    await credentialStoreRef.current.set({
      username: davUsername.trim(),
      password: davPassword,
    });
    const transport = bridgeFetchLike();
    return new WebDavSyncClient({
      config: {
        baseUrl: davUrl.trim(),
        ...(davRemotePath.trim() ? { remotePath: davRemotePath.trim() } : {}),
      },
      credentialStore: credentialStoreRef.current,
      ...(transport ? { fetch: transport } : {}),
    });
  }, [davUrl, davUsername, davPassword, davRemotePath]);

  const persistDavFields = useCallback(
    (state?: SyncState) => {
      persistSettings({
        ...settingsRef.current,
        webdav: {
          baseUrl: davUrl.trim(),
          username: davUsername.trim(),
          remotePath: davRemotePath.trim(),
        },
        ...(state ? { state } : {}),
      });
    },
    [persistSettings, davUrl, davUsername, davRemotePath],
  );

  const probeDav = useCallback(async () => {
    if (davStage) return;
    setDavError(null);
    setDavNotice(null);
    setDavStage("Contacting your server…");
    try {
      const client = await davClient();
      const info = await client.probe();
      setProbeInfo(info);
      persistDavFields();
      setDavNotice(
        info.exists
          ? `Connected. An encrypted backup is already saved on your server at ${client.remotePath} (${formatByteSize(info.size)}${info.lastModified ? `, last changed ${info.lastModified}` : ""}). Reading it needs your passphrase.`
          : `Connected. No backup is saved at ${client.remotePath} yet — sending one will create it there, encrypted.`,
      );
    } catch (error) {
      setDavError(
        syncFailureMessage(
          "Couldn't check your server.",
          "Check the server address, username, and password, and your connection, then try again.",
          "Nothing was changed on this device or on the server.",
          error,
        ),
      );
    } finally {
      setDavStage(null);
    }
  }, [davStage, davClient, persistDavFields]);

  const uploadDav = useCallback(
    async (overwriteRemote: boolean) => {
      if (davStage) return;
      const problem = validateBackupPassphrase(davPass);
      if (problem) {
        setDavError(`${problem} Nothing was sent or changed.`);
        return;
      }
      setDavError(null);
      setDavNotice(null);
      try {
        const client = await davClient();
        const library = await gatherLibrary(setDavStage);
        setDavStage("Locking (encrypting) and sending to your server…");
        const result = await client.uploadBundle({
          library,
          passphrase: davPass,
          state: currentState(),
          ...(overwriteRemote ? { overwriteRemote: true } : {}),
        });
        if (result.status === "conflict") {
          setDavConflict({
            remoteBundleText: result.remoteBundleText,
            remoteEtag: result.remoteEtag,
            remoteLastModified: result.remoteLastModified,
            reason: result.reason,
          });
          setConfirmOverwrite(false);
          setDavNotice(
            "Sending stopped — nothing was overwritten on this device or on the server. Review the two copies below and choose what to keep.",
          );
        } else {
          setDavConflict(null);
          persistDavFields(result.state);
          setDavNotice(
            `Encrypted backup sent to your server (${formatByteSize(result.bundleText.length)}). It was locked with your passphrase on this device first, so your server stores a locked file that needs your passphrase to read.`,
          );
        }
      } catch (error) {
        setDavError(
          syncFailureMessage(
            "Your backup wasn't sent to your server.",
            "Check your connection and server details, then send it again.",
            "Your library on this device is unchanged. If the send was interrupted partway, the copy on the server may be incomplete, so don't rely on it until a send succeeds.",
            error,
          ),
        );
      } finally {
        setDavStage(null);
      }
    },
    [davStage, davPass, davClient, gatherLibrary, currentState, persistDavFields],
  );

  const downloadDav = useCallback(async () => {
    if (davStage) return;
    const problem = validateBackupPassphrase(davPass);
    if (problem) {
      setDavError(`${problem} Nothing was sent or changed.`);
      return;
    }
    setDavError(null);
    setDavNotice(null);
    setDavStage("Getting the backup from your server and unlocking it…");
    try {
      const client = await davClient();
      const result = await client.downloadBundle({
        passphrase: davPass,
        state: currentState(),
      });
      persistDavFields();
      await openPlan(
        result.bundle,
        "Backup from your server",
        result.state,
        setDavStage,
      );
      setDavNotice(
        "Got the saved backup and unlocked it here. Review the changes below — nothing on this device changes until you confirm.",
      );
    } catch (error) {
      setDavError(
        syncFailureMessage(
          "Couldn't get the backup from your server.",
          "Check your connection, server details, and passphrase, then try again.",
          "Nothing on this device was changed, and the copy on the server is untouched.",
          error,
        ),
      );
    } finally {
      setDavStage(null);
    }
  }, [davStage, davPass, davClient, currentState, persistDavFields, openPlan]);

  const reviewRemoteConflict = useCallback(async () => {
    if (!davConflict || davStage) return;
    const problem = validateBackupPassphrase(davPass);
    if (problem) {
      setDavError(`${problem} Nothing was sent or changed.`);
      return;
    }
    setDavError(null);
    setDavStage("Unlocking the server copy so you can review it…");
    try {
      const bundle = await decryptBundle(davConflict.remoteBundleText, davPass);
      const mergedState: SyncState = {
        ...currentState(),
        lastSyncAt: Date.now(),
        remoteEtag: davConflict.remoteEtag,
        remoteLastModified: davConflict.remoteLastModified,
      };
      await openPlan(
        bundle,
        "WebDAV server copy (kept both)",
        mergedState,
        setDavStage,
      );
      setDavConflict(null);
      setDavNotice(
        "Keeping both: review the server copy as an import below. Your local library and the server copy are both untouched until you apply.",
      );
    } catch (error) {
      setDavError(
        syncFailureMessage(
          "Couldn't open the server copy for review.",
          "Check the passphrase — it must be the one that locked that copy — then try again.",
          "Both copies are untouched: nothing was overwritten on this device or the server.",
          error,
        ),
      );
    } finally {
      setDavStage(null);
    }
  }, [davConflict, davStage, davPass, currentState, openPlan]);

  const saveRemoteCopy = useCallback(async () => {
    if (!davConflict || davStage) return;
    setDavStage("Opening the share sheet…");
    const filename = backupFilename(new Date(), "server-copy");
    const shared = await shareBundleText(davConflict.remoteBundleText, filename);
    setDavStage(null);
    if (shared) {
      setDavNotice(
        `Server copy saved as “${filename}”. It stays encrypted; import it any time with its passphrase.`,
      );
    } else {
      setDavError(
        "Sharing the server copy didn't complete, so it wasn't saved as a file. Try another destination in the share sheet. The conflict is still open below — nothing was overwritten.",
      );
    }
  }, [davConflict, davStage, shareBundleText]);

  const conflictHeader = useMemo<BundleHeaderInfo | null>(() => {
    if (!davConflict) return null;
    try {
      return inspectBundle(davConflict.remoteBundleText);
    } catch {
      return null;
    }
  }, [davConflict]);

  /* ------------- Providers (Drive / Dropbox / Firebase / PocketBase) ------------- */
  /*
   * D1 connect wiring. OAuth providers: connect() builds the PKCE
   * authorization URL, the pending verifier/state go to the Keystore
   * secure store (process may die while the browser is in front), the
   * system browser opens, and the deep-link redirect returns through
   * onOAuthRedirect / getLaunchOAuthUrl into completeConnect().
   * Tokens live in the Keystore token store; upload/download carry
   * encrypted bundles only, with the WebDAV keep-both conflict flow.
   * Firebase: email/password via Identity Toolkit REST behind Jane's
   * own apiKey (secure store), session in the secure store, per-user
   * object path. Unconfigured providers stay setup-needed — never
   * fake-connected.
   */

  const [providerConfig, setProviderConfig] = useState<ProviderLocalConfig>(
    () => {
      const saved = parseProviderConfig(
        readStorage(PROVIDER_CONFIG_STORAGE_KEY),
      );
      // Prefill the registered redirect URIs so only the client ID /
      // app key needs pasting; Jane can still edit them to match his
      // console registration exactly.
      return {
        ...saved,
        googleDrive: {
          ...saved.googleDrive,
          redirectUri:
            saved.googleDrive.redirectUri ||
            DEFAULT_PROVIDER_REDIRECT_URIS.googleDrive,
        },
        dropbox: {
          ...saved.dropbox,
          redirectUri:
            saved.dropbox.redirectUri || DEFAULT_PROVIDER_REDIRECT_URIS.dropbox,
        },
      };
    },
  );
  const providerConfigRef = useRef(providerConfig);
  providerConfigRef.current = providerConfig;
  const [providerStatuses, setProviderStatuses] = useState<
    ProviderStatusView[] | null
  >(null);
  const [providerLoadError, setProviderLoadError] = useState<string | null>(null);
  const [providerNotice, setProviderNotice] = useState<string | null>(null);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [providerBusy, setProviderBusy] = useState<{
    id: AnyProviderId;
    stage: string;
  } | null>(null);
  const [providerPass, setProviderPass] = useState("");
  const [providerProbeLines, setProviderProbeLines] = useState<
    Partial<Record<AnyProviderId, string>>
  >({});
  const [providerConflict, setProviderConflict] = useState<{
    providerId: AnyProviderId;
    displayName: string;
    remoteBundleText: string;
    remoteVersionToken: string | null;
    reason: string;
  } | null>(null);
  const [confirmProviderOverwrite, setConfirmProviderOverwrite] =
    useState(false);
  const [secretInputs, setSecretInputs] = useState({
    googleDrive: "",
    dropbox: "",
    firebase: "",
  });
  const [secretSaved, setSecretSaved] = useState({
    googleDrive: false,
    dropbox: false,
    firebase: false,
  });
  const [firebaseEmail, setFirebaseEmail] = useState("");
  const [firebasePassword, setFirebasePassword] = useState("");
  const [firebaseAccount, setFirebaseAccount] = useState<string | null>(null);
  const [providerStates, setProviderStates] = useState<ProviderSyncStates>(
    () => parseProviderSyncStates(readStorage(PROVIDER_STATE_STORAGE_KEY)),
  );
  const providerStatesRef = useRef(providerStates);
  providerStatesRef.current = providerStates;

  /* PocketBase (E1): own config/state/session, same card flow. */
  const [pocketBaseConfig, setPocketBaseConfig] =
    useState<PocketBaseLocalConfig>(() =>
      parsePocketBaseConfig(readStorage(POCKETBASE_CONFIG_STORAGE_KEY)),
    );
  const pocketBaseConfigRef = useRef(pocketBaseConfig);
  pocketBaseConfigRef.current = pocketBaseConfig;
  const [pocketBaseStatus, setPocketBaseStatus] =
    useState<ProviderStatusView | null>(null);
  const [pocketBaseAccount, setPocketBaseAccount] = useState<string | null>(
    null,
  );
  const [pocketBaseEmail, setPocketBaseEmail] = useState("");
  const [pocketBasePassword, setPocketBasePassword] = useState("");
  const [pocketBaseState, setPocketBaseState] =
    useState<ProviderSyncState | null>(() =>
      parsePocketBaseStoredState(readStorage(POCKETBASE_STATE_STORAGE_KEY)),
    );
  const pocketBaseStateRef = useRef(pocketBaseState);
  pocketBaseStateRef.current = pocketBaseState;

  const persistProviderState = useCallback(
    (id: AnyProviderId, state: ProviderSyncState) => {
      if (id === "pocketbase") {
        pocketBaseStateRef.current = state;
        setPocketBaseState(state);
        writeStorage(POCKETBASE_STATE_STORAGE_KEY, JSON.stringify(state));
        return;
      }
      const next: ProviderSyncStates = {
        ...providerStatesRef.current,
        [id]: state,
      };
      providerStatesRef.current = next;
      setProviderStates(next);
      writeStorage(
        PROVIDER_STATE_STORAGE_KEY,
        serializeProviderSyncStates(next),
      );
    },
    [],
  );

  const currentProviderState = useCallback(
    (id: AnyProviderId): ProviderSyncState => {
      const deviceId = settingsRef.current.deviceId;
      if (id === "pocketbase") {
        const saved = pocketBaseStateRef.current;
        return saved && saved.deviceId === deviceId
          ? saved
          : {
              version: 1,
              // Runtime id is "pocketbase"; the CloudProviderId union
              // member is coordinator-owned (see pocketbase.ts seam).
              providerId: "pocketbase",
              deviceId,
              lastSyncAt: null,
              remoteVersionToken: null,
              remoteFileId: null,
            };
      }
      const saved = providerStatesRef.current[id];
      return saved && saved.deviceId === deviceId
        ? saved
        : newProviderSyncState(id, deviceId);
    },
    [],
  );

  /* Firebase session (Keystore) + ID-token provider. */
  const loadFirebaseSession =
    useCallback(async (): Promise<FirebaseSession | null> => {
      try {
        const { value } = await secureStoreGet({
          key: FIREBASE_SESSION_SECURE_KEY,
        });
        return parseStoredFirebaseSession(value);
      } catch {
        return null;
      }
    }, []);

  const saveFirebaseSession = useCallback(
    async (session: FirebaseSession) => {
      await secureStoreSet({
        key: FIREBASE_SESSION_SECURE_KEY,
        value: JSON.stringify(session),
      });
      setFirebaseAccount(session.email ?? session.uid);
    },
    [],
  );

  const firebaseIdTokenProvider = useCallback(
    async (forceRefresh?: boolean): Promise<string | null> => {
      const session = await loadFirebaseSession();
      if (!session) return null;
      if (!forceRefresh && session.expiresAt - 60_000 > Date.now()) {
        return session.idToken;
      }
      const apiKey = await loadProviderSecret("firebase");
      const transport = bridgeFetchLike();
      if (!apiKey || !transport) return session.idToken;
      try {
        const response = await transport(
          `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              grant_type: "refresh_token",
              refresh_token: session.refreshToken,
            }).toString(),
          },
        );
        const refreshed =
          response.status === 200
            ? parseFirebaseRefreshResponse(await response.text(), session)
            : null;
        if (refreshed) {
          await saveFirebaseSession(refreshed);
          return refreshed.idToken;
        }
        if (response.status === 400 || response.status === 401) {
          // Refresh token revoked/expired: honest signed-out.
          await secureStoreDelete({ key: FIREBASE_SESSION_SECURE_KEY });
          setFirebaseAccount(null);
          return null;
        }
      } catch {
        // Offline etc.: keep the session; the adapter's 401 retry and
        // the next attempt decide. Status stays "connected".
      }
      return session.idToken;
    },
    [loadFirebaseSession, saveFirebaseSession],
  );

  /** Build an adapter from saved config + Keystore secrets/tokens. */
  const buildProvider = useCallback(
    async (
      id: ProviderId,
      config: ProviderLocalConfig,
    ): Promise<CloudSyncProvider> => {
      const providers = await import("../sync/providers");
      const transport = bridgeFetchLike();
      const fetchOpt = transport ? { fetch: transport } : {};
      if (id === "google-drive" || id === "dropbox") {
        const local =
          id === "google-drive" ? config.googleDrive : config.dropbox;
        const configured = Boolean(local.clientId && local.redirectUri);
        const secret = configured ? await loadProviderSecret(id) : null;
        const options = {
          ...(configured
            ? {
                config: {
                  clientId: local.clientId,
                  redirectUri: local.redirectUri,
                  ...(secret ? { clientSecret: secret } : {}),
                },
              }
            : {}),
          tokenStore: createSecureOAuthTokenStore(id),
          ...fetchOpt,
        };
        return id === "google-drive"
          ? new providers.GoogleDriveProvider(options)
          : new providers.DropboxProvider(options);
      }
      const bucket = config.firebase.storageBucket;
      const apiKey = bucket ? await loadProviderSecret("firebase") : null;
      if (!bucket || !apiKey) {
        // Unconfigured adapter: status() carries the exact setup steps.
        return new providers.FirebaseProvider({
          ...(bucket ? { config: { storageBucket: bucket } } : {}),
        });
      }
      const session = await loadFirebaseSession();
      const objectPath = session
        ? (firebaseObjectPath(session.uid) ?? undefined)
        : undefined;
      return new providers.FirebaseProvider({
        config: {
          storageBucket: bucket,
          apiKey,
          ...(objectPath ? { objectPath } : {}),
        },
        idTokenProvider: firebaseIdTokenProvider,
        ...fetchOpt,
      });
    },
    [firebaseIdTokenProvider, loadFirebaseSession],
  );

  /**
   * Build the PocketBase adapter from saved config; the session token
   * store is the Keystore secure store (damage reads as signed-out).
   * Blank base URL builds the unconfigured adapter so its status
   * carries the exact self-host steps; an invalid URL throws
   * INVALID_INPUT for the caller to surface.
   */
  const buildPocketBase = useCallback(
    async (config: PocketBaseLocalConfig) => {
      const providers = await import("../sync/providers");
      const transport = bridgeFetchLike();
      const tokenStore = {
        get: async () => {
          try {
            const { value } = await secureStoreGet({
              key: POCKETBASE_SESSION_SECURE_KEY,
            });
            return providers.parsePocketBaseSession(value);
          } catch {
            return null;
          }
        },
        set: async (session: { token: string; userId: string }) => {
          await secureStoreSet({
            key: POCKETBASE_SESSION_SECURE_KEY,
            value: JSON.stringify(session),
          });
        },
        clear: async () => {
          await secureStoreDelete({ key: POCKETBASE_SESSION_SECURE_KEY });
        },
      };
      return new providers.PocketBaseProvider({
        ...(config.baseUrl.trim()
          ? {
              config: {
                baseUrl: config.baseUrl.trim(),
                ...(config.collection.trim()
                  ? { collection: config.collection.trim() }
                  : {}),
              },
            }
          : {}),
        tokenStore,
        ...(transport ? { fetch: transport } : {}),
      });
    },
    [],
  );

  const buildAnyProvider = useCallback(
    async (id: AnyProviderId): Promise<CloudSyncProvider> =>
      id === "pocketbase"
        ? buildPocketBase(pocketBaseConfigRef.current)
        : buildProvider(id, providerConfigRef.current),
    [buildPocketBase, buildProvider],
  );

  const refreshPocketBaseStatus = useCallback(async () => {
    try {
      const provider = await buildPocketBase(pocketBaseConfigRef.current);
      const status = await provider.status();
      setPocketBaseStatus({
        id: provider.id,
        displayName: provider.displayName,
        configured: status.configured,
        connected: status.connected,
        setupNeeded: status.configured ? null : status.setupNeeded,
      });
      if (status.configured && status.connected) {
        try {
          const { value } = await secureStoreGet({
            key: POCKETBASE_SESSION_SECURE_KEY,
          });
          const session = value
            ? (JSON.parse(value) as { email?: unknown; userId?: unknown })
            : null;
          setPocketBaseAccount(
            typeof session?.email === "string"
              ? session.email
              : typeof session?.userId === "string"
                ? session.userId
                : null,
          );
        } catch {
          setPocketBaseAccount(null);
        }
      } else {
        setPocketBaseAccount(null);
      }
    } catch (error) {
      // Invalid saved URL etc.: show the reason on the card, keep the
      // rest of the panel working.
      setPocketBaseStatus({
        id: "pocketbase",
        displayName: "PocketBase (self-hosted)",
        configured: false,
        connected: false,
        setupNeeded: `PocketBase setup needs attention before it can sync. ${errorMessage(error)} Fix the server address above and save again. Your library is unchanged.`,
      });
      setPocketBaseAccount(null);
    }
  }, [buildPocketBase]);

  const refreshProviderStatuses = useCallback(
    async (config: ProviderLocalConfig) => {
      // Independent of the S10 adapters loading (own error handling).
      await refreshPocketBaseStatus();
      try {
        const views: ProviderStatusView[] = [];
        for (const id of ["google-drive", "dropbox", "firebase"] as ProviderId[]) {
          const provider = await buildProvider(id, config);
          const status = await provider.status();
          views.push({
            id: provider.id,
            displayName: provider.displayName,
            configured: status.configured,
            connected: status.connected,
            setupNeeded: status.configured ? null : status.setupNeeded,
          });
        }
        setProviderStatuses(views);
        setProviderLoadError(null);
        const [driveSecret, dropboxSecret, firebaseKey, session] =
          await Promise.all([
            loadProviderSecret("google-drive"),
            loadProviderSecret("dropbox"),
            loadProviderSecret("firebase"),
            loadFirebaseSession(),
          ]);
        setSecretSaved({
          googleDrive: driveSecret !== null,
          dropbox: dropboxSecret !== null,
          firebase: firebaseKey !== null,
        });
        setFirebaseAccount(session ? (session.email ?? session.uid) : null);
      } catch {
        setProviderStatuses(null);
        setProviderLoadError(
          "Cloud sign-in couldn't be loaded in this build, so only your saved setup is shown. Your library is unchanged, and the encrypted backup file and your-own-server sync above still work.",
        );
      }
    },
    [buildProvider, loadFirebaseSession, refreshPocketBaseStatus],
  );

  useEffect(() => {
    void refreshProviderStatuses(providerConfigRef.current);
    // Initial load only; saving config / connect actions refresh.
  }, [refreshProviderStatuses]);

  const saveProviderConfig = useCallback(async () => {
    try {
      writeStorage(
        PROVIDER_CONFIG_STORAGE_KEY,
        serializeProviderConfig(providerConfig),
      );
      // Secrets go to the Keystore secure store only — never localStorage.
      const entries: Array<["google-drive" | "dropbox" | "firebase", string]> = [
        ["google-drive", secretInputs.googleDrive],
        ["dropbox", secretInputs.dropbox],
        ["firebase", secretInputs.firebase],
      ];
      for (const [id, value] of entries) {
        if (value.trim()) await saveProviderSecret(id, value);
      }
      setSecretInputs({ googleDrive: "", dropbox: "", firebase: "" });
      setProviderError(null);
      setProviderNotice(
        "Cloud setup saved on this device only — nothing was sent anywhere. Any secret keys you entered went into Android's secure storage on this device, never into plain settings or backups.",
      );
      await refreshProviderStatuses(providerConfig);
    } catch (error) {
      // Partial saves are possible (config first, then each secret),
      // so say so; the typed secrets stay in their fields for retry.
      setProviderNotice(null);
      setProviderError(
        syncFailureMessage(
          "Your cloud setup wasn't fully saved.",
          "Check the setup below and tap Save again — re-enter any secret keys, since some may not have been stored.",
          "Nothing was sent anywhere and your library is unchanged; settings already saved on this device stay saved.",
          error,
        ),
      );
    }
  }, [providerConfig, secretInputs, refreshProviderStatuses]);

  /* OAuth connect: system browser out, deep-link redirect back. */
  const connectProvider = useCallback(
    async (id: ProviderId) => {
      if (providerBusy) return;
      setProviderError(null);
      setProviderNotice(null);
      setProviderBusy({ id, stage: "Starting sign-in…" });
      try {
        const provider = await buildProvider(id, providerConfigRef.current);
        const start = await provider.connect();
        if (start.kind !== "oauth") {
          throw new Error(
            "This service doesn't sign in through the browser here. Use the sign-in fields on its card instead.",
          );
        }
        if (id !== "google-drive" && id !== "dropbox") {
          throw new Error(
          "Browser sign-in is only for Google Drive and Dropbox. Use the sign-in fields on this service's card instead.",
        );
        }
        await savePendingOAuthAttempt({
          providerId: id,
          codeVerifier: start.codeVerifier,
          state: start.state,
          createdAt: Date.now(),
        });
        const { opened } = await openExternalUrl({
          url: start.authorizationUrl,
        });
        if (!opened) {
          await clearPendingOAuthAttempt().catch(() => undefined);
          throw new Error(
            "The system browser couldn't be opened, so sign-in didn't start. Nothing was synced.",
          );
        }
        setProviderNotice(
          `Sign-in opened in your system browser. Approve access there and you'll be returned to VersoPad — your library stays on this device until you upload.`,
        );
      } catch (error) {
        setProviderError(
          syncFailureMessage(
            "Sign-in didn't start.",
            "Follow the setup on this service's card, then try again.",
            "Nothing was synced and your library is unchanged.",
            error,
          ),
        );
      } finally {
        setProviderBusy(null);
      }
    },
    [providerBusy, buildProvider],
  );

  const handlingRedirectRef = useRef(false);
  const handleOAuthRedirect = useCallback(
    async (redirect: OAuthRedirect) => {
      if (handlingRedirectRef.current) return;
      handlingRedirectRef.current = true;
      try {
        const pending = await takePendingOAuthAttempt();
        const name =
          redirect.providerId === "google-drive" ? "Google Drive" : "Dropbox";
        if (redirect.error) {
          setProviderError(
            redirect.error === "access_denied"
              ? `${name} sign-in was cancelled in the browser. Tap Connect to try again — nothing was synced and your library is unchanged.`
              : `${name} sign-in didn't complete (${redirect.error}). Nothing was synced; tap Connect to try again.`,
          );
          return;
        }
        if (
          !pending ||
          pending.providerId !== redirect.providerId ||
          !redirect.code
        ) {
          setProviderError(
            `${name} returned a sign-in response, but no matching sign-in attempt is waiting (it may have expired). Tap Connect to start again — nothing was synced.`,
          );
          return;
        }
        setProviderBusy({
          id: redirect.providerId,
          stage: `Finishing ${name} sign-in…`,
        });
        setProviderError(null);
        const provider = await buildProvider(
          redirect.providerId,
          providerConfigRef.current,
        );
        await provider.completeConnect({
          code: redirect.code,
          codeVerifier: pending.codeVerifier,
          state: redirect.state ?? undefined,
          expectedState: pending.state,
        });
        setProviderNotice(
          `Connected to ${name}. Upload sends only the encrypted bundle; download reviews before anything is applied.`,
        );
        await refreshProviderStatuses(providerConfigRef.current);
      } catch (error) {
        setProviderError(
          syncFailureMessage(
            `${name} sign-in didn't finish.`,
            "Tap Connect to start sign-in again.",
            "Nothing was synced and your library is unchanged.",
            error,
          ),
        );
      } finally {
        setProviderBusy(null);
        handlingRedirectRef.current = false;
      }
    },
    [buildProvider, refreshProviderStatuses],
  );
  const handleOAuthRedirectRef = useRef(handleOAuthRedirect);
  handleOAuthRedirectRef.current = handleOAuthRedirect;

  useEffect(() => {
    const unsubscribe = onOAuthRedirect((redirect) => {
      void handleOAuthRedirectRef.current(redirect);
    });
    // Cold start: the app may have been launched by the redirect.
    void getLaunchOAuthUrl()
      .then((redirect) => {
        if (redirect) void handleOAuthRedirectRef.current(redirect);
      })
      .catch(() => undefined);
    return unsubscribe;
  }, []);

  const disconnectProvider = useCallback(
    async (id: AnyProviderId) => {
      if (providerBusy) return;
      setProviderError(null);
      setProviderNotice(null);
      setProviderBusy({ id, stage: "Disconnecting…" });
      try {
        const provider = await buildAnyProvider(id);
        // OAuth: best-effort revoke + always clear Keystore tokens.
        // Firebase adapter holds no tokens; the session is cleared here.
        // PocketBase disconnect clears its Keystore session.
        await provider.disconnect().catch(() => undefined);
        if (id === "pocketbase") setPocketBaseAccount(null);
        if (id === "firebase") {
          await secureStoreDelete({ key: FIREBASE_SESSION_SECURE_KEY });
          setFirebaseAccount(null);
        }
        setProviderProbeLines((prev) => ({ ...prev, [id]: undefined }));
        setProviderNotice(
          `Disconnected from ${provider.displayName}. Your local library is unchanged; the encrypted bundle already uploaded stays in your account until you delete it there.`,
        );
        await refreshProviderStatuses(providerConfigRef.current);
      } catch (error) {
        setProviderError(
          syncFailureMessage(
            "Disconnecting didn't finish, so you may still appear connected.",
            "Try disconnecting again.",
            "Your documents and any backup already uploaded weren't changed.",
            error,
          ),
        );
      } finally {
        setProviderBusy(null);
      }
    },
    [providerBusy, buildAnyProvider, refreshProviderStatuses],
  );

  const probeProvider = useCallback(
    async (id: AnyProviderId) => {
      if (providerBusy) return;
      setProviderError(null);
      setProviderBusy({ id, stage: "Checking what backup is saved there…" });
      try {
        const provider = await buildAnyProvider(id);
        const info = await provider.probe();
        setProviderProbeLines((prev) => ({
          ...prev,
          [id]: info.exists
            ? `Remote encrypted bundle: ${formatByteSize(info.size)}${info.modifiedAt ? ` · modified ${info.modifiedAt}` : ""}.`
            : "No backup saved there yet — sending one will create it there, encrypted.",
        }));
      } catch (error) {
        setProviderError(
          syncFailureMessage(
            "Couldn't check what's saved there.",
            "Check your connection and that you're still signed in, then try again.",
            "Nothing was changed on this device or in your account.",
            error,
          ),
        );
      } finally {
        setProviderBusy(null);
      }
    },
    [providerBusy, buildAnyProvider],
  );

  const uploadProvider = useCallback(
    async (id: AnyProviderId, overwriteRemote: boolean) => {
      if (providerBusy) return;
      const problem = validateBackupPassphrase(providerPass);
      if (problem) {
        setProviderError(`${problem} Nothing was sent or changed.`);
        return;
      }
      setProviderError(null);
      setProviderNotice(null);
      setProviderBusy({ id, stage: "Gathering your library…" });
      try {
        const provider = await buildAnyProvider(id);
        const library = await gatherLibrary((stage) =>
          setProviderBusy({ id, stage }),
        );
        setProviderBusy({
          id,
          stage: `Encrypting and uploading to ${provider.displayName}…`,
        });
        const result = await provider.uploadBundle({
          library,
          passphrase: providerPass,
          state: currentProviderState(id),
          ...(overwriteRemote ? { overwriteRemote: true } : {}),
        });
        if (result.status === "conflict") {
          setProviderConflict({
            providerId: id,
            displayName: provider.displayName,
            remoteBundleText: result.remoteBundleText,
            remoteVersionToken: result.remoteVersionToken,
            reason: result.reason,
          });
          setConfirmProviderOverwrite(false);
          setProviderNotice(
            "Sending stopped — nothing was overwritten on this device or on the server. Review the two copies below and choose what to keep.",
          );
        } else {
          setProviderConflict(null);
          persistProviderState(id, result.state);
          setProviderNotice(
            `Encrypted backup uploaded to ${provider.displayName} (${formatByteSize(result.bundleText.length)}). The provider gets the encrypted file, not your readable words.`,
          );
        }
      } catch (error) {
        setProviderError(
          syncFailureMessage(
            "Your backup wasn't uploaded.",
            "Check your connection and sign-in, then send it again.",
            "Your library on this device is unchanged. If the upload was interrupted partway, the copy in your account may be incomplete, so don't rely on it until an upload succeeds.",
            error,
          ),
        );
      } finally {
        setProviderBusy(null);
      }
    },
    [
      providerBusy,
      providerPass,
      buildAnyProvider,
      gatherLibrary,
      currentProviderState,
      persistProviderState,
    ],
  );

  const downloadProvider = useCallback(
    async (id: AnyProviderId) => {
      if (providerBusy) return;
      const problem = validateBackupPassphrase(providerPass);
      if (problem) {
        setProviderError(`${problem} Nothing was sent or changed.`);
        return;
      }
      setProviderError(null);
      setProviderNotice(null);
      setProviderBusy({ id, stage: "Getting the saved backup and unlocking it…" });
      try {
        const provider = await buildAnyProvider(id);
        const result = await provider.downloadBundle({
          passphrase: providerPass,
          state: currentProviderState(id),
        });
        await openPlan(
          result.bundle,
          `${provider.displayName} download`,
          undefined,
          (stage) => setProviderBusy({ id, stage }),
          () => persistProviderState(id, result.state),
        );
        setProviderNotice(
          "Got the saved backup and unlocked it here. Review the changes below — nothing on this device changes until you confirm.",
        );
      } catch (error) {
        setProviderError(
          syncFailureMessage(
            "Couldn't get the saved backup.",
            "Check your connection, sign-in, and passphrase, then try again.",
            "Nothing on this device was changed, and the saved copy is untouched.",
            error,
          ),
        );
      } finally {
        setProviderBusy(null);
      }
    },
    [
      providerBusy,
      providerPass,
      buildAnyProvider,
      currentProviderState,
      openPlan,
      persistProviderState,
    ],
  );

  const reviewProviderConflict = useCallback(async () => {
    if (!providerConflict || providerBusy) return;
    const problem = validateBackupPassphrase(providerPass);
    if (problem) {
      setProviderError(`${problem} Nothing was sent or changed.`);
      return;
    }
    const conflict = providerConflict;
    setProviderError(null);
    setProviderBusy({
      id: conflict.providerId,
      stage: "Unlocking the saved copy so you can review it…",
    });
    try {
      const bundle = await decryptBundle(
        conflict.remoteBundleText,
        providerPass,
      );
      const mergedState: ProviderSyncState = {
        ...currentProviderState(conflict.providerId),
        lastSyncAt: Date.now(),
        remoteVersionToken: conflict.remoteVersionToken,
      };
      await openPlan(
        bundle,
        `${conflict.displayName} copy (kept both)`,
        undefined,
        (stage) => setProviderBusy({ id: conflict.providerId, stage }),
        () => persistProviderState(conflict.providerId, mergedState),
      );
      setProviderConflict(null);
      setProviderNotice(
        "Keeping both: review the saved copy below before anything changes. This device and the saved copy are both untouched until you apply.",
      );
    } catch (error) {
      setProviderError(
        syncFailureMessage(
          "Couldn't open the saved copy for review.",
          "Check the passphrase — it must be the one that locked that copy — then try again.",
          "Both copies are untouched: nothing was overwritten on this device or in your account.",
          error,
        ),
      );
    } finally {
      setProviderBusy(null);
    }
  }, [
    providerConflict,
    providerBusy,
    providerPass,
    currentProviderState,
    openPlan,
    persistProviderState,
  ]);

  const saveProviderRemoteCopy = useCallback(async () => {
    if (!providerConflict || providerBusy) return;
    const conflict = providerConflict;
    setProviderBusy({
      id: conflict.providerId,
      stage: "Opening the share sheet…",
    });
    const filename = backupFilename(new Date(), "provider-copy");
    const shared = await shareBundleText(conflict.remoteBundleText, filename);
    setProviderBusy(null);
    if (shared) {
      setProviderNotice(
        `Remote copy saved as “${filename}”. It stays encrypted; import it any time with its passphrase.`,
      );
    } else {
      setProviderError(
        "Sharing the saved copy didn't finish, so it wasn't saved as a file. The choice below is still open and nothing was overwritten.",
      );
    }
  }, [providerConflict, providerBusy, shareBundleText]);

  const providerConflictHeader = useMemo<BundleHeaderInfo | null>(() => {
    if (!providerConflict) return null;
    try {
      return inspectBundle(providerConflict.remoteBundleText);
    } catch {
      return null;
    }
  }, [providerConflict]);

  /* Firebase email/password sign-in (Identity Toolkit REST). */
  const firebaseAuth = useCallback(
    async (mode: "signIn" | "signUp") => {
      if (providerBusy) return;
      const email = firebaseEmail.trim();
      if (!email || !firebasePassword) {
        setProviderError("Enter your Firebase email and password first — nothing was sent.");
        return;
      }
      const apiKey = await loadProviderSecret("firebase");
      if (!providerConfigRef.current.firebase.storageBucket || !apiKey) {
        setProviderError(
          "Save your Firebase storage name (bucket) and API key in the setup below first. The key is kept in Android's secure storage on this device.",
        );
        return;
      }
      const transport = bridgeFetchLike();
      if (!transport) {
        setProviderError(
          "This build can't reach the network for Firebase sign-in, so it can't run here. Your library is unchanged, and the encrypted backup file above still works.",
        );
        return;
      }
      setProviderError(null);
      setProviderNotice(null);
      setProviderBusy({
        id: "firebase",
        stage: mode === "signIn" ? "Signing in to Firebase…" : "Creating your Firebase account…",
      });
      try {
        const endpoint =
          mode === "signIn" ? "signInWithPassword" : "signUp";
        const response = await transport(
          `https://identitytoolkit.googleapis.com/v1/accounts:${endpoint}?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email,
              password: firebasePassword,
              returnSecureToken: true,
            }),
          },
        );
        const text = await response.text();
        const session =
          response.status === 200
            ? parseFirebaseAuthResponse(text)
            : null;
        if (!session) {
          let code = "";
          try {
            const parsed = JSON.parse(text) as {
              error?: { message?: unknown };
            };
            if (typeof parsed.error?.message === "string") {
              code = parsed.error.message;
            }
          } catch {
            // Generic message below.
          }
          throw new Error(
            code.includes("OPERATION_NOT_ALLOWED")
              ? "Email/password sign-in isn't enabled in your Firebase project yet: Firebase console → Authentication → Sign-in method → enable Email/Password. Nothing was synced."
              : code.includes("EMAIL_EXISTS")
                ? "That email already has a Firebase account in this project — use Sign in instead."
                : code.includes("WEAK_PASSWORD")
                  ? "Firebase rejected that password as too weak (at least 6 characters)."
                  : code.includes("INVALID") ||
                      code.includes("EMAIL_NOT_FOUND") ||
                      code.includes("USER_DISABLED")
                    ? "Firebase didn't accept that email/password. Check them and try again; nothing was synced."
                    : `Firebase sign-in failed (HTTP ${response.status}). Check the bucket/API key config and that Authentication + Storage are enabled; nothing was synced.`,
          );
        }
        await saveFirebaseSession(session);
        setFirebasePassword("");
        setProviderNotice(
          `Connected to Firebase as ${session.email ?? session.uid}. Upload sends only the encrypted bundle to your per-user path; make sure your Storage rules restrict that path to your account (docs/REGISTRATION-CLOUD.md).`,
        );
        await refreshProviderStatuses(providerConfigRef.current);
      } catch (error) {
        setProviderError(
          syncFailureMessage(
            mode === "signIn"
              ? "Firebase sign-in didn't finish."
              : "Creating your Firebase account didn't finish.",
            mode === "signIn"
              ? "Check your email, password, and the Firebase setup below, then try again."
              : "Check the details below and try again; if the account was already created, use Sign in instead.",
            "Nothing was synced and your library is unchanged.",
            error,
          ),
        );
      } finally {
        setProviderBusy(null);
      }
    },
    [
      providerBusy,
      firebaseEmail,
      firebasePassword,
      saveFirebaseSession,
      refreshProviderStatuses,
    ],
  );

  /* PocketBase config + email/password sign-in (own server). */
  const savePocketBaseConfig = useCallback(async () => {
    const next: PocketBaseLocalConfig = {
      baseUrl: pocketBaseConfig.baseUrl.trim(),
      collection: pocketBaseConfig.collection.trim(),
    };
    // Validate through the adapter constructor before persisting: an
    // invalid/insecure URL is shown, never saved as if it worked.
    try {
      await buildPocketBase(next);
    } catch (error) {
      setProviderError(
        syncFailureMessage(
          "That PocketBase server wasn't saved.",
          "Check the server address and collection name, then save again.",
          "Your previous saved settings are still in place and your library is unchanged.",
          error,
        ),
      );
      return;
    }
    const saved = parsePocketBaseConfig(
      readStorage(POCKETBASE_CONFIG_STORAGE_KEY),
    );
    const serverChanged =
      saved.baseUrl !== next.baseUrl || saved.collection !== next.collection;
    writeStorage(POCKETBASE_CONFIG_STORAGE_KEY, JSON.stringify(next));
    pocketBaseConfigRef.current = next;
    setPocketBaseConfig(next);
    setProviderError(null);
    if (serverChanged) {
      // A session token / version token from the old server must never
      // be sent to (or matched against) a different one.
      await secureStoreDelete({
        key: POCKETBASE_SESSION_SECURE_KEY,
      }).catch(() => undefined);
      pocketBaseStateRef.current = null;
      setPocketBaseState(null);
      writeStorage(POCKETBASE_STATE_STORAGE_KEY, "");
      setPocketBaseAccount(null);
      setProviderProbeLines((prev) => ({ ...prev, pocketbase: undefined }));
    }
    setProviderNotice(
      next.baseUrl
        ? `PocketBase server saved on this device only.${serverChanged ? " Previous sign-in and sync state were cleared because the server changed." : ""} Sign in with your server account to sync; the server stores the encrypted bundle, not your readable words.`
        : "PocketBase server URL cleared. Your local library is unchanged.",
    );
    await refreshPocketBaseStatus();
  }, [pocketBaseConfig, buildPocketBase, refreshPocketBaseStatus]);

  const pocketBaseSignIn = useCallback(async () => {
    if (providerBusy) return;
    if (!pocketBaseEmail.trim() || !pocketBasePassword) {
      setProviderError("Enter your PocketBase account email and password first — nothing was sent.");
      return;
    }
    setProviderError(null);
    setProviderNotice(null);
    setProviderBusy({
      id: "pocketbase",
      stage: "Signing in to your PocketBase server…",
    });
    try {
      const provider = await buildPocketBase(pocketBaseConfigRef.current);
      const { email } = await provider.signIn(
        pocketBaseEmail,
        pocketBasePassword,
      );
      setPocketBasePassword("");
      setPocketBaseAccount(email);
      setProviderNotice(
        `Connected to your PocketBase server${email ? ` as ${email}` : ""}. Upload sends only the encrypted bundle; your account password and backup passphrase are different secrets, and the passphrase never leaves this device.`,
      );
      await refreshPocketBaseStatus();
    } catch (error) {
      setProviderError(
        syncFailureMessage(
          "Sign-in to your PocketBase server didn't finish.",
          "Check the server address, email, and password, then try again.",
          "Nothing was synced and your library is unchanged.",
          error,
        ),
      );
    } finally {
      setProviderBusy(null);
    }
  }, [
    providerBusy,
    pocketBaseEmail,
    pocketBasePassword,
    buildPocketBase,
    refreshPocketBaseStatus,
  ]);

  const fallbackStatuses = useMemo(
    () => providerConfigStatuses(providerConfig),
    [providerConfig],
  );

  const lastSyncLabel = settings.state?.lastSyncAt
    ? formatUpdatedAt(settings.state.lastSyncAt)
    : null;


  /* ---------------- Secure-store reset (lane IC) ---------------- */

  const [resetPhase, setResetPhase] = useState<
    "idle" | "armed" | "resetting" | "done"
  >("idle");
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  // Surface the reset card prominently only when a live error says
  // the secure store needs it; otherwise it lives in the advanced
  // area at the bottom. Once surfaced it stays surfaced for the
  // session (phase latch) so the success notice doesn't jump away
  // when the prompting errors clear.
  const secureStoreResetNeeded = [
    davError,
    providerError,
    providerLoadError,
    ...(providerStatuses ?? []).map((status) => status.setupNeeded),
    pocketBaseStatus?.setupNeeded ?? null,
  ].some(isSecureStoreResetError);
  const secureStoreResetSurfaced =
    secureStoreResetNeeded || resetPhase !== "idle";

  const confirmSecureStoreReset = useCallback(async () => {
    // Armed-confirm guard: the destructive call is unreachable from
    // the idle state, whatever the render path.
    if (resetPhase !== "armed") return;
    setResetPhase("resetting");
    setResetError(null);
    setResetNotice(null);
    const outcome = await runSecureStoreReset(
      (bridgeNs as Record<string, unknown>).secureStoreReset,
    );
    if (!outcome.ok) {
      setResetPhase("idle");
      setResetError(outcome.message);
      return;
    }
    // Real state follows the real reset: saved-secret flags, loaded
    // WebDAV password, and connected/account views all described
    // credentials that no longer exist.
    setSecretSaved({ googleDrive: false, dropbox: false, firebase: false });
    setDavPassword("");
    setFirebaseAccount(null);
    setPocketBaseAccount(null);
    setProviderStatuses((prev) =>
      prev ? prev.map((status) => ({ ...status, connected: false })) : prev,
    );
    setPocketBaseStatus((prev) =>
      prev ? { ...prev, connected: false } : prev,
    );
    if (isSecureStoreResetError(davError)) setDavError(null);
    if (isSecureStoreResetError(providerError)) setProviderError(null);
    if (isSecureStoreResetError(providerLoadError)) {
      setProviderLoadError(null);
    }
    setResetPhase("done");
    setResetNotice(
      "Secure store reset. Saved WebDAV credentials, provider tokens, client secrets, and sessions were cleared — re-enter or reconnect what you use. Your documents, settings, and sync history were not touched.",
    );
  }, [resetPhase, davError, providerError, providerLoadError]);

  const secureStoreResetCard = (
    <div
      style={cardStyle}
      className="vp-anim-panel-in"
      aria-label="Clear saved sign-ins"
    >
      <h2 style={headingStyle}>Saved sign-ins can't be read?</h2>
      <p style={hintStyle}>
        {secureStoreResetNeeded
          ? "This device's secure-storage key changed or was damaged, so your saved sync passwords and sign-ins can no longer be read. Clearing them lets you enter them again. "
          : "If saved sync passwords or sign-ins ever become unreadable (for example after a device security change), clearing them here lets you enter them again. "}
        This clears only saved passwords and sign-ins on this device —
        your server password and your Drive, Dropbox, Firebase, and
        PocketBase sign-ins. Your documents (including private
        entries), settings, and backups are untouched, and nothing is
        sent to or deleted from any server or cloud account.
      </p>
      {resetError && (
        <p style={errorStyle} role="alert">
          {resetError}
        </p>
      )}
      {resetNotice && (
        <p style={noticeStyle} role="status">
          {resetNotice}
        </p>
      )}
      {resetPhase === "armed" || resetPhase === "resetting" ? (
        <>
          <p style={errorStyle} role="alert">
            This permanently clears every saved password and sign-in
            listed above, on this device only. You'll need to enter
            passwords and sign in again. Your documents and backups stay
            exactly as they are.
          </p>
          <div style={actionsStyle}>
            <button
              type="button"
              className="vp-btn"
              disabled={resetPhase === "resetting"}
              onClick={() => setResetPhase("idle")}
            >
              Cancel
            </button>
            <button
              type="button"
              className="vp-btn vp-btn--danger"
              disabled={resetPhase === "resetting"}
              onClick={() => void confirmSecureStoreReset()}
            >
              {resetPhase === "resetting"
                ? "Resetting…"
                : "Yes, clear saved sign-ins"}
            </button>
          </div>
        </>
      ) : (
        <div style={actionsStyle}>
          <button
            type="button"
            className="vp-btn"
            onClick={() => {
              setResetError(null);
              setResetNotice(null);
              setResetPhase("armed");
            }}
          >
            Clear saved sign-ins…
          </button>
        </div>
      )}
    </div>
  );

  /* ---------------- Render ---------------- */

  return (
    <section ref={trapRootRef} aria-label="Backup and sync" style={panelStyle}>
      <p style={hintStyle}>
        Optional, and your writing stays on this device unless you
        choose otherwise below. Every backup here is one encrypted
        (locked) .versopad-backup file: it is locked with your
        passphrase on this device before it goes anywhere, so wherever
        you save or send it, that passphrase is needed to open it —
        anyone who knows it can. There is no VersoPad server.
      </p>

      {/* Secure-store recovery surfaces here only on an invalidation
          error; otherwise it is in Advanced at the bottom. */}
      {secureStoreResetSurfaced && secureStoreResetCard}

      {/* Export */}
      <div style={cardStyle}>
        <h2 style={headingStyle}>Save a backup file (encrypted)</h2>
        <p style={hintStyle}>
          Format: one .versopad-backup file holding your whole library —
          every document, private entries still locked with their own
          passphrases, saved words, and pronunciation fixes. Where it
          goes: wherever you pick in Android's share sheet (a folder, a
          drive, another app). Encrypted: yes — it is not readable text,
          and the passphrase below is needed to open it. VersoPad is left out
          of Android's automatic backup and phone-to-phone transfer on
          purpose, so this file (or sync below) is how your library
          survives a new phone — make one before switching devices.
        </p>
        <input
          className="vp-input"
          type="password"
          value={exportPass}
          onChange={(event) => setExportPass(event.target.value)}
          placeholder="Passphrase that locks this backup file"
          autoComplete="new-password"
          aria-label="Passphrase that locks this backup file"
        />
        <input
          className="vp-input"
          type="password"
          value={exportConfirm}
          onChange={(event) => setExportConfirm(event.target.value)}
          placeholder="Repeat that passphrase"
          autoComplete="new-password"
          aria-label="Repeat that passphrase"
        />
        <p style={hintStyle}>
          {exportAssessment
            ? `${exportAssessment.label}. ${exportAssessment.hint} `
            : ""}
          Keep this passphrase somewhere safe: there is no recovery and
          no reset — without it, this backup file cannot be opened.
          Private entries inside still need their own
          passphrases after you restore.
        </p>
        {exportError && (
          <p style={errorStyle} role="alert">
            {exportError}
          </p>
        )}
        {exportNotice && (
          <p style={noticeStyle} role="status">
            {exportNotice}
          </p>
        )}
        <div style={actionsStyle}>
          {pendingShare && (
            <button
              type="button"
              className="vp-btn"
              disabled={exportStage !== null}
              onClick={() => void retryShare()}
            >
              Share the backup file again
            </button>
          )}
          <button
            type="button"
            className="vp-btn vp-btn--primary"
            disabled={exportStage !== null}
            onClick={() => void runExport()}
          >
            {exportStage ?? "Create encrypted backup file…"}
          </button>
        </div>
      </div>

      {/* Import */}
      <div style={cardStyle}>
        <h2 style={headingStyle}>Restore from a backup file</h2>
        <p style={hintStyle}>
          Choose a .versopad-backup file you saved earlier (up to 10 MB
          in this build) and enter the passphrase that locked it. You
          then review exactly what would change on this device before
          anything is applied, and documents that exist only here are
          never deleted.
        </p>
        {importError && (
          <p style={errorStyle} role="alert">
            {importError}
          </p>
        )}
        {picked ? (
          <>
            <p style={hintStyle}>
              “{picked.name}” — the file says it was created{" "}
              {new Date(picked.header.createdAt).toLocaleString()}. That
              date isn't checked until your passphrase unlocks the file.
            </p>
            <input
              className="vp-input"
              type="password"
              value={importPass}
              onChange={(event) => setImportPass(event.target.value)}
              placeholder="Passphrase that locked this backup"
              autoComplete="current-password"
              aria-label="Passphrase that locked this backup"
            />
            <div style={actionsStyle}>
              <button
                type="button"
                className="vp-btn"
                disabled={importStage !== null}
                onClick={() => {
                  setPicked(null);
                  setImportPass("");
                  setImportError(null);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="vp-btn vp-btn--primary"
                disabled={importStage !== null}
                onClick={() => void decryptPicked()}
              >
                {importStage ?? "Unlock and review changes"}
              </button>
            </div>
          </>
        ) : (
          <div style={actionsStyle}>
            <button
              type="button"
              className="vp-btn vp-btn--primary"
              disabled={importStage !== null}
              onClick={() => void pickBackup()}
            >
              {importStage ?? "Choose a backup file…"}
            </button>
          </div>
        )}
      </div>

      {/* Import review */}
      {applyError && (
        <p style={errorStyle} role="alert">
          {applyError}
        </p>
      )}
      {applyNotice && (
        <p style={noticeStyle} role="status">
          {applyNotice}
        </p>
      )}
      {pendingPlan && (
        <div style={cardStyle} aria-label="Review restore changes">
          <h2 style={headingStyle}>Review changes — {pendingPlan.sourceLabel}</h2>
          <p style={hintStyle}>{summarizeImportPlan(pendingPlan.plan)}</p>
          <p style={hintStyle}>
            Nothing changes until you tap “Apply chosen changes” at the
            bottom. New and changed documents are only brought in if
            checked. Where both copies changed, this device's copy is
            kept unless you choose the backup copy. Documents that exist
            only on this device are always kept.
          </p>
          <ul style={planListStyle}>
            {pendingPlan.plan.entries.map((entry) => (
              <li key={entry.id} style={planRowStyle}>
                <span style={planTitleStyle}>
                  {entry.incoming.metadata?.private === true
                    ? `${PRIVATE_TITLE} (private)`
                    : entry.incoming.title || "Untitled"}
                </span>
                <span style={planMetaStyle}>
                  {entry.classification === "new"
                    ? "New"
                    : entry.classification === "changed"
                      ? "Changed"
                      : entry.classification === "conflict"
                        ? "Both copies changed"
                        : "Unchanged"}{" "}
                  · {entry.reason}
                  {entry.localUpdatedAt
                    ? ` Local edited ${formatUpdatedAt(entry.localUpdatedAt)}; backup edited ${formatUpdatedAt(entry.incoming.updatedAt)}.`
                    : ""}
                  {entry.classification === "new" &&
                  entry.incoming.metadata?.private === true
                    ? " Needs its own entry passphrase after applying."
                    : ""}
                </span>
                {(entry.classification === "new" ||
                  entry.classification === "changed") && (
                  <label style={choiceStyle}>
                    <input
                      type="checkbox"
                      checked={selectedIds[entry.id] !== false}
                      onChange={(event) =>
                        setSelectedIds((prev) => ({
                          ...prev,
                          [entry.id]: event.target.checked,
                        }))
                      }
                    />
                    <span>
                      {entry.classification === "new"
                        ? "Add to this device"
                        : "Replace with backup copy"}
                    </span>
                  </label>
                )}
                {entry.classification === "conflict" && (
                  <span style={choiceGroupStyle} role="radiogroup" aria-label={`Conflict choice for ${entry.incoming.title}`}>
                    <label style={choiceStyle}>
                      <input
                        type="radio"
                        name={`conflict-${entry.id}`}
                        checked={conflictChoices[entry.id] !== "use-incoming"}
                        onChange={() =>
                          setConflictChoices((prev) => ({
                            ...prev,
                            [entry.id]: "keep-local",
                          }))
                        }
                      />
                      <span>Keep mine</span>
                    </label>
                    <label style={choiceStyle}>
                      <input
                        type="radio"
                        name={`conflict-${entry.id}`}
                        checked={conflictChoices[entry.id] === "use-incoming"}
                        onChange={() =>
                          setConflictChoices((prev) => ({
                            ...prev,
                            [entry.id]: "use-incoming",
                          }))
                        }
                      />
                      <span>Use backup copy</span>
                    </label>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {pendingPlan.plan.overrideConflicts.length > 0 && (
            <>
              <h3 style={subHeadingStyle}>Pronunciation fixes that differ</h3>
              <ul style={planListStyle}>
                {pendingPlan.plan.overrideConflicts.map((conflict) => (
                  <li key={conflict.word} style={planRowStyle}>
                    <span style={planTitleStyle}>{conflict.word}</span>
                    <span style={planMetaStyle}>
                      On this device it sounds like: {conflict.local} · In the backup: {conflict.incoming}
                    </span>
                    <span style={choiceGroupStyle}>
                      <label style={choiceStyle}>
                        <input
                          type="radio"
                          name={`override-${conflict.word}`}
                          checked={overrideChoices[conflict.word] !== "use-incoming"}
                          onChange={() =>
                            setOverrideChoices((prev) => ({
                              ...prev,
                              [conflict.word]: "keep-local",
                            }))
                          }
                        />
                        <span>Keep mine</span>
                      </label>
                      <label style={choiceStyle}>
                        <input
                          type="radio"
                          name={`override-${conflict.word}`}
                          checked={overrideChoices[conflict.word] === "use-incoming"}
                          onChange={() =>
                            setOverrideChoices((prev) => ({
                              ...prev,
                              [conflict.word]: "use-incoming",
                            }))
                          }
                        />
                        <span>Use backup</span>
                      </label>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div style={actionsStyle}>
            <button
              type="button"
              className="vp-btn"
              disabled={applyStage !== null}
              onClick={() => setPendingPlan(null)}
            >
              Cancel — apply nothing
            </button>
            <button
              type="button"
              className="vp-btn vp-btn--primary"
              disabled={applyStage !== null}
              onClick={() => void applyPlan()}
            >
              {applyStage ?? "Apply chosen changes"}
            </button>
          </div>
        </div>
      )}

      {/* Private entries waiting for their own passphrase */}
      {privateQueue.length > 0 && (
        <form
          style={cardStyle}
          aria-label="Finish importing a private entry"
          onSubmit={(event) => {
            event.preventDefault();
            void submitPrivateQueue();
          }}
        >
          <h2 style={headingStyle}>
            Private entry import
            {privateQueue.length > 1 ? ` (1 of ${privateQueue.length})` : ""}
          </h2>
          <p style={hintStyle}>
            This backup contains a private entry that is locked with
            its own passphrase. Enter that passphrase to bring it onto
            this device; it arrives as a new document and stays locked.
            Without the passphrase, this entry is not imported.
          </p>
          <input
            className="vp-input"
            type="password"
            value={privatePass}
            onChange={(event) => setPrivatePass(event.target.value)}
            placeholder="Passphrase for this entry"
            autoComplete="current-password"
            aria-label="Passphrase for the imported private entry"
          />
          {privateError && (
            <p style={errorStyle} role="alert">
              {privateError}
            </p>
          )}
          <div style={actionsStyle}>
            <button
              type="button"
              className="vp-btn"
              disabled={privateBusy}
              onClick={() => {
                setPrivateQueue((queue) => queue.slice(1));
                setPrivatePass("");
                setPrivateError(null);
              }}
            >
              Skip this entry
            </button>
            <button
              type="submit"
              className="vp-btn vp-btn--primary"
              disabled={privateBusy}
            >
              {privateBusy ? "Unlocking…" : "Bring in this private entry"}
            </button>
          </div>
        </form>
      )}

      {/* WebDAV */}
      <div style={cardStyle}>
        <h2 style={headingStyle}>Sync to your own server (WebDAV)</h2>
        <p style={hintStyle}>
          For Nextcloud, OpenCloud, ownCloud, or any WebDAV server you
          control. What is sent: the same encrypted .versopad-backup
          file as above, locked on this device before it leaves — your
          server stores a locked file that needs your passphrase to read. Where it goes:
          only the server address you enter below, over HTTPS (required;
          for Nextcloud, an app password is recommended).
        </p>
        <p style={hintStyle}>
          Your server password is saved in Android's secure storage on
          this device — never as readable text and never inside a
          backup. The server address, username, and last-sync details
          are saved on this device only. Your backup passphrase is
          never sent to the server.
          {lastSyncLabel ? ` Last sync: ${lastSyncLabel}.` : ""}
        </p>
        {!hasNativeTransport && (
          <p style={hintStyle}>
            Heads-up: this build cannot yet talk to servers the
            reliable way, so many servers will refuse the connection,
            and the Android build still needs its network permission
            before sync can work on a phone. If connecting fails here,
            the encrypted backup file above still works fully offline.
          </p>
        )}
        <input
          className="vp-input"
          type="url"
          value={davUrl}
          onChange={(event) => setDavUrl(event.target.value)}
          placeholder="https://cloud.example.com/remote.php/dav/files/you/"
          autoComplete="url"
          aria-label="Your server address (WebDAV URL)"
        />
        <input
          className="vp-input"
          type="text"
          value={davUsername}
          onChange={(event) => setDavUsername(event.target.value)}
          placeholder="Username for your server"
          autoComplete="username"
          aria-label="Username for your server"
        />
        <input
          className="vp-input"
          type="password"
          value={davPassword}
          onChange={(event) => setDavPassword(event.target.value)}
          placeholder="Server password (saved securely on this device)"
          autoComplete="current-password"
          aria-label="Server password"
        />
        <input
          className="vp-input"
          type="text"
          value={davRemotePath}
          onChange={(event) => setDavRemotePath(event.target.value)}
          placeholder={`File name on your server (default ${DEFAULT_REMOTE_PATH})`}
          autoComplete="off"
          aria-label="Backup file name on your server"
        />
        <input
          className="vp-input"
          type="password"
          value={davPass}
          onChange={(event) => setDavPass(event.target.value)}
          placeholder="Backup passphrase (locks/unlocks the file; never sent)"
          autoComplete="current-password"
          aria-label="Backup passphrase for server sync"
        />
        {davError && (
          <p style={errorStyle} role="alert">
            {davError}
          </p>
        )}
        {davNotice && (
          <p style={noticeStyle} role="status">
            {davNotice}
          </p>
        )}
        {probeInfo?.exists && (
          <p style={hintStyle}>
            Backup saved on your server: {formatByteSize(probeInfo.size)},
            encrypted — reading it needs your passphrase
            {probeInfo.lastModified ? ` · last changed ${probeInfo.lastModified}` : ""}
          </p>
        )}
        <div style={actionsStyle}>
          <button
            type="button"
            className="vp-btn"
            disabled={davStage !== null}
            onClick={() => void probeDav()}
          >
            Test connection
          </button>
          <button
            type="button"
            className="vp-btn"
            disabled={davStage !== null}
            onClick={() => void downloadDav()}
          >
            Get server copy and review
          </button>
          <button
            type="button"
            className="vp-btn vp-btn--primary"
            disabled={davStage !== null}
            onClick={() => void uploadDav(false)}
          >
            {davStage ?? "Send encrypted backup to my server"}
          </button>
        </div>

        {davConflict && (
          <div style={conflictStyle} role="alertdialog" aria-label="Server sync conflict">
            <h3 style={subHeadingStyle}>Two different copies — both kept for now</h3>
            <p style={hintStyle}>
              {davConflict.reason} The server copy
              {conflictHeader
                ? ` was created ${new Date(conflictHeader.createdAt).toLocaleString()}`
                : ""}
              {davConflict.remoteLastModified
                ? ` (server modified ${davConflict.remoteLastModified})`
                : ""}
              . Nothing has been overwritten anywhere. You can review
              the server copy and pick what to bring in, save that copy
              as an encrypted file, or replace it with this device's
              library.
            </p>
            <div style={actionsStyle}>
              <button
                type="button"
                className="vp-btn vp-btn--primary"
                disabled={davStage !== null}
                onClick={() => void reviewRemoteConflict()}
              >
                Keep both — review the server copy
              </button>
              <button
                type="button"
                className="vp-btn"
                disabled={davStage !== null}
                onClick={() => void saveRemoteCopy()}
              >
                Save server copy as an encrypted file
              </button>
              <button
                type="button"
                className="vp-btn"
                disabled={davStage !== null}
                onClick={() => setDavConflict(null)}
              >
                Cancel — change nothing
              </button>
            </div>
            <label style={choiceStyle}>
              <input
                type="checkbox"
                checked={confirmOverwrite}
                onChange={(event) => setConfirmOverwrite(event.target.checked)}
              />
              <span>
                I understand this replaces the backup on my server and
                that older server copy is gone. This device's library
                does not change.
              </span>
            </label>
            <div style={actionsStyle}>
              <button
                type="button"
                className="vp-btn"
                disabled={davStage !== null || !confirmOverwrite}
                onClick={() => void uploadDav(true)}
              >
                Replace the server copy with mine
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Providers */}
      <div style={cardStyle}>
        <h2 style={headingStyle}>Sync to a cloud account you control</h2>
        <p style={hintStyle}>
          Optional: keep the same encrypted .versopad-backup file in
          your own Google Drive, Dropbox, Firebase project, or
          self-hosted PocketBase server. It is locked on this device
          before it is sent, so the cloud account stores a file it
          needs your passphrase to read, and your passphrase is never sent. You register
          and sign in as yourself — the exact steps are in
          docs/REGISTRATION-CLOUD.md. Note: Firebase Cloud Storage now
          requires Google's pay-as-you-go Blaze plan (a billing account
          linked, with a no-cost quota in some regions); it is not on
          the free Spark plan, so skip Firebase if you do not want
          billing linked. Drive and Dropbox sign-in opens your system
          browser and returns here. Sign-ins and secret keys are kept
          in Android's secure storage on this device; the setup below
          stays on this device only.
        </p>
        {providerLoadError && (
          <p style={errorStyle} role="alert">
            {providerLoadError}
          </p>
        )}
        {providerError && (
          <p style={errorStyle} role="alert">
            {providerError}
          </p>
        )}
        {providerNotice && (
          <p style={noticeStyle} role="status">
            {providerNotice}
          </p>
        )}
        {providerBusy && (
          <p style={hintStyle} role="status">
            {providerBusy.stage}
          </p>
        )}
        <input
          className="vp-input"
          type="password"
          value={providerPass}
          onChange={(event) => setProviderPass(event.target.value)}
          placeholder="Backup passphrase (locks/unlocks the file; never sent to the cloud)"
          autoComplete="current-password"
          aria-label="Backup passphrase for cloud sync"
        />
        {(providerStatuses ??
          fallbackStatuses.map((status) => ({
            id: status.id,
            displayName: status.displayName,
            configured: status.configured,
            connected: false,
            setupNeeded: status.configured
              ? null
              : `Setup needed: missing ${status.missing.join(" and ")}. See docs/REGISTRATION-CLOUD.md.`,
          }))).map((status) => {
          const id = status.id as ProviderId;
          const busy = providerBusy !== null;
          const firebaseBucketSaved = Boolean(
            providerConfig.firebase.storageBucket,
          );
          const statusLabel = status.connected
            ? id === "firebase" && firebaseAccount
              ? `Connected as ${firebaseAccount}`
              : "Connected"
            : status.configured
              ? "Set up — not signed in yet"
              : id === "firebase" && firebaseBucketSaved && !secretSaved.firebase
                ? "Storage name saved — add your Firebase API key below"
                : "Setup needed — not ready yet";
          return (
            <div key={status.id} style={providerCardStyle}>
              <span style={planTitleStyle}>{status.displayName}</span>
              <span style={planMetaStyle}>{statusLabel}</span>
              {status.setupNeeded &&
                !(id === "firebase" && firebaseBucketSaved) && (
                  <p style={hintStyle}>{status.setupNeeded}</p>
                )}
              {id === "firebase" &&
                firebaseBucketSaved &&
                !secretSaved.firebase && (
                  <p style={hintStyle}>
                    Your Firebase storage name (bucket) is saved.
                    Sign-in also needs your project's web API key
                    (Firebase console → Project settings) — enter it in
                    the setup below. It is kept in Android's secure
                    storage on this device, never in plain settings.
                    Your project still needs its per-user storage rules
                    set (see docs/REGISTRATION-CLOUD.md), and check the
                    Cloud Storage plan terms before relying on any free
                    amount.
                  </p>
                )}
              {providerProbeLines[id] && (
                <p style={hintStyle}>{providerProbeLines[id]}</p>
              )}
              {id === "firebase" && status.configured && !status.connected && (
                <>
                  <input
                    className="vp-input"
                    type="email"
                    value={firebaseEmail}
                    onChange={(event) => setFirebaseEmail(event.target.value)}
                    placeholder="Firebase email"
                    autoComplete="username"
                    aria-label="Firebase email"
                  />
                  <input
                    className="vp-input"
                    type="password"
                    value={firebasePassword}
                    onChange={(event) =>
                      setFirebasePassword(event.target.value)
                    }
                    placeholder="Firebase password"
                    autoComplete="current-password"
                    aria-label="Firebase password"
                  />
                  <p style={hintStyle}>
                    Sign in with email and password to your own
                    Firebase project (turn on Email/Password under
                    Authentication there first). Your sign-in is kept in
                    Android's secure storage on this device.
                  </p>
                </>
              )}
              <div style={actionsStyle}>
                {!status.configured && (
                  <button type="button" className="vp-btn" disabled>
                    Connect (setup needed first)
                  </button>
                )}
                {status.configured && !status.connected && id !== "firebase" && (
                  <button
                    type="button"
                    className="vp-btn vp-btn--primary"
                    disabled={busy}
                    onClick={() => void connectProvider(id)}
                  >
                    Connect {status.displayName}
                  </button>
                )}
                {status.configured && !status.connected && id === "firebase" && (
                  <>
                    <button
                      type="button"
                      className="vp-btn"
                      disabled={busy}
                      onClick={() => void firebaseAuth("signUp")}
                    >
                      Create account
                    </button>
                    <button
                      type="button"
                      className="vp-btn vp-btn--primary"
                      disabled={busy}
                      onClick={() => void firebaseAuth("signIn")}
                    >
                      Sign in
                    </button>
                  </>
                )}
                {status.connected && (
                  <>
                    <button
                      type="button"
                      className="vp-btn"
                      disabled={busy}
                      onClick={() => void disconnectProvider(id)}
                    >
                      Disconnect
                    </button>
                    <button
                      type="button"
                      className="vp-btn"
                      disabled={busy}
                      onClick={() => void probeProvider(id)}
                    >
                      Check what's saved there
                    </button>
                    <button
                      type="button"
                      className="vp-btn"
                      disabled={busy}
                      onClick={() => void downloadProvider(id)}
                    >
                      Get saved copy and review
                    </button>
                    <button
                      type="button"
                      className="vp-btn vp-btn--primary"
                      disabled={busy}
                      onClick={() => void uploadProvider(id, false)}
                    >
                      Send encrypted backup to {status.displayName}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}

        {/* PocketBase (E1): self-hosted, same flow/conflict dialog. */}
        <div style={providerCardStyle}>
          <span style={planTitleStyle}>
            {pocketBaseStatus?.displayName ?? "PocketBase (self-hosted)"}
          </span>
          <span style={planMetaStyle}>
            {pocketBaseStatus?.connected
              ? pocketBaseAccount
                ? `Connected as ${pocketBaseAccount}`
                : "Connected"
              : pocketBaseStatus?.configured
                ? "Set up — not signed in yet"
                : "Setup needed — not ready yet"}
          </span>
          {pocketBaseStatus && !pocketBaseStatus.configured && (
            <p style={hintStyle}>{pocketBaseStatus.setupNeeded}</p>
          )}
          {providerProbeLines.pocketbase && (
            <p style={hintStyle}>{providerProbeLines.pocketbase}</p>
          )}
          {pocketBaseStatus?.configured && !pocketBaseStatus.connected && (
            <>
              <input
                className="vp-input"
                type="email"
                value={pocketBaseEmail}
                onChange={(event) => setPocketBaseEmail(event.target.value)}
                placeholder="PocketBase account email"
                autoComplete="username"
                aria-label="PocketBase account email"
              />
              <input
                className="vp-input"
                type="password"
                value={pocketBasePassword}
                onChange={(event) =>
                  setPocketBasePassword(event.target.value)
                }
                placeholder="PocketBase account password"
                autoComplete="current-password"
                aria-label="PocketBase account password"
              />
              <p style={hintStyle}>
                This signs in to your own server only. Your sign-in is
                kept in Android's secure storage on this device and this
                password is never stored. It is a different password
                from your backup passphrase above, which never leaves
                this device.
              </p>
            </>
          )}
          <div style={actionsStyle}>
            {pocketBaseStatus && !pocketBaseStatus.configured && (
              <button type="button" className="vp-btn" disabled>
                Connect (setup needed first)
              </button>
            )}
            {pocketBaseStatus?.configured && !pocketBaseStatus.connected && (
              <button
                type="button"
                className="vp-btn vp-btn--primary"
                disabled={providerBusy !== null}
                onClick={() => void pocketBaseSignIn()}
              >
                Sign in
              </button>
            )}
            {pocketBaseStatus?.connected && (
              <>
                <button
                  type="button"
                  className="vp-btn"
                  disabled={providerBusy !== null}
                  onClick={() => void disconnectProvider("pocketbase")}
                >
                  Disconnect
                </button>
                <button
                  type="button"
                  className="vp-btn"
                  disabled={providerBusy !== null}
                  onClick={() => void probeProvider("pocketbase")}
                >
                  Check what's saved there
                </button>
                <button
                  type="button"
                  className="vp-btn"
                  disabled={providerBusy !== null}
                  onClick={() => void downloadProvider("pocketbase")}
                >
                  Get saved copy and review
                </button>
                <button
                  type="button"
                  className="vp-btn vp-btn--primary"
                  disabled={providerBusy !== null}
                  onClick={() => void uploadProvider("pocketbase", false)}
                >
                  Send encrypted backup to PocketBase
                </button>
              </>
            )}
          </div>
          <label style={fieldLabelStyle} htmlFor="vp-pocketbase-url">
            Your PocketBase server address (HTTPS)
          </label>
          <input
            id="vp-pocketbase-url"
            className="vp-input"
            type="url"
            value={pocketBaseConfig.baseUrl}
            onChange={(event) =>
              setPocketBaseConfig((prev) => ({
                ...prev,
                baseUrl: event.target.value,
              }))
            }
            placeholder="https://sync.example.com"
            autoComplete="off"
          />
          <label style={fieldLabelStyle} htmlFor="vp-pocketbase-collection">
            Storage collection name (leave blank for the default)
          </label>
          <input
            id="vp-pocketbase-collection"
            className="vp-input"
            type="text"
            value={pocketBaseConfig.collection}
            onChange={(event) =>
              setPocketBaseConfig((prev) => ({
                ...prev,
                collection: event.target.value,
              }))
            }
            placeholder="bundles"
            autoComplete="off"
          />
          <p style={hintStyle}>
            Self-hosting steps are in server/README.md (layout in
            server/schema.md). Your server stores one encrypted backup
            file per account and nothing else — no titles, no readable
            text, no passphrase. Changing the server address clears the
            previous sign-in.
          </p>
          <div style={actionsStyle}>
            <button
              type="button"
              className="vp-btn"
              disabled={providerBusy !== null}
              onClick={() => void savePocketBaseConfig()}
            >
              Save PocketBase address
            </button>
          </div>
        </div>

        {providerConflict && (
          <div
            style={conflictStyle}
            role="alertdialog"
            aria-label={`${providerConflict.displayName} sync conflict`}
          >
            <h3 style={subHeadingStyle}>Two different copies — both kept for now</h3>
            <p style={hintStyle}>
              {providerConflict.reason} The {providerConflict.displayName}{" "}
              copy
              {providerConflictHeader
                ? ` was created ${new Date(providerConflictHeader.createdAt).toLocaleString()}`
                : ""}
              . Nothing has been overwritten anywhere. You can review
              the saved copy and pick what to bring in, save that copy
              as an encrypted file, or replace it with this device's
              library.
            </p>
            <div style={actionsStyle}>
              <button
                type="button"
                className="vp-btn vp-btn--primary"
                disabled={providerBusy !== null}
                onClick={() => void reviewProviderConflict()}
              >
                Keep both — review the saved copy
              </button>
              <button
                type="button"
                className="vp-btn"
                disabled={providerBusy !== null}
                onClick={() => void saveProviderRemoteCopy()}
              >
                Save saved copy as an encrypted file
              </button>
              <button
                type="button"
                className="vp-btn"
                disabled={providerBusy !== null}
                onClick={() => setProviderConflict(null)}
              >
                Cancel — change nothing
              </button>
            </div>
            <label style={choiceStyle}>
              <input
                type="checkbox"
                checked={confirmProviderOverwrite}
                onChange={(event) =>
                  setConfirmProviderOverwrite(event.target.checked)
                }
              />
              <span>
                I understand this replaces the backup saved there and
                that older copy is gone. This device's library does not
                change.
              </span>
            </label>
            <div style={actionsStyle}>
              <button
                type="button"
                className="vp-btn"
                disabled={providerBusy !== null || !confirmProviderOverwrite}
                onClick={() =>
                  void uploadProvider(providerConflict.providerId, true)
                }
              >
                Replace the saved copy with mine
              </button>
            </div>
          </div>
        )}

        <h3 style={subHeadingStyle}>Cloud setup (saved on this device only)</h3>
        <p style={hintStyle}>
          These are the sign-in details from your own Google, Dropbox,
          or Firebase project. Nothing here is sent anywhere until you
          tap Connect or Sign in above, and your writing is only ever
          sent as the encrypted backup file.
        </p>
        <label style={fieldLabelStyle} htmlFor="vp-drive-client">
          Google Drive client ID (from your Google Cloud project)
        </label>
        <input
          id="vp-drive-client"
          className="vp-input"
          type="text"
          value={providerConfig.googleDrive.clientId}
          onChange={(event) =>
            setProviderConfig((prev) => ({
              ...prev,
              googleDrive: { ...prev.googleDrive, clientId: event.target.value },
            }))
          }
          autoComplete="off"
        />
        <label style={fieldLabelStyle} htmlFor="vp-drive-redirect">
          Google Drive return address after sign-in (redirect URI)
        </label>
        <input
          id="vp-drive-redirect"
          className="vp-input"
          type="text"
          value={providerConfig.googleDrive.redirectUri}
          onChange={(event) =>
            setProviderConfig((prev) => ({
              ...prev,
              googleDrive: {
                ...prev.googleDrive,
                redirectUri: event.target.value,
              },
            }))
          }
          autoComplete="off"
        />
        <label style={fieldLabelStyle} htmlFor="vp-drive-secret">
          Google Drive client secret (only if your sign-in type requires one)
        </label>
        <input
          id="vp-drive-secret"
          className="vp-input"
          type="password"
          value={secretInputs.googleDrive}
          onChange={(event) =>
            setSecretInputs((prev) => ({
              ...prev,
              googleDrive: event.target.value,
            }))
          }
          placeholder={
            secretSaved.googleDrive
              ? "Saved securely on this device — type to replace"
              : "Usually leave blank — sign-in works without it"
          }
          autoComplete="off"
        />
        <label style={fieldLabelStyle} htmlFor="vp-dropbox-key">
          Dropbox app key (from your Dropbox app)
        </label>
        <input
          id="vp-dropbox-key"
          className="vp-input"
          type="text"
          value={providerConfig.dropbox.clientId}
          onChange={(event) =>
            setProviderConfig((prev) => ({
              ...prev,
              dropbox: { ...prev.dropbox, clientId: event.target.value },
            }))
          }
          autoComplete="off"
        />
        <label style={fieldLabelStyle} htmlFor="vp-dropbox-redirect">
          Dropbox return address after sign-in (redirect URI)
        </label>
        <input
          id="vp-dropbox-redirect"
          className="vp-input"
          type="text"
          value={providerConfig.dropbox.redirectUri}
          onChange={(event) =>
            setProviderConfig((prev) => ({
              ...prev,
              dropbox: { ...prev.dropbox, redirectUri: event.target.value },
            }))
          }
          autoComplete="off"
        />
        <label style={fieldLabelStyle} htmlFor="vp-dropbox-secret">
          Dropbox app secret (leave blank — sign-in works without it)
        </label>
        <input
          id="vp-dropbox-secret"
          className="vp-input"
          type="password"
          value={secretInputs.dropbox}
          onChange={(event) =>
            setSecretInputs((prev) => ({
              ...prev,
              dropbox: event.target.value,
            }))
          }
          placeholder={
            secretSaved.dropbox
              ? "Saved securely on this device — type to replace"
              : "Leave blank"
          }
          autoComplete="off"
        />
        <label style={fieldLabelStyle} htmlFor="vp-firebase-bucket">
          Firebase storage name (bucket)
        </label>
        <input
          id="vp-firebase-bucket"
          className="vp-input"
          type="text"
          value={providerConfig.firebase.storageBucket}
          onChange={(event) =>
            setProviderConfig((prev) => ({
              ...prev,
              firebase: { storageBucket: event.target.value },
            }))
          }
          placeholder="your-project.appspot.com"
          autoComplete="off"
        />
        <label style={fieldLabelStyle} htmlFor="vp-firebase-apikey">
          Firebase web API key (from your project settings)
        </label>
        <input
          id="vp-firebase-apikey"
          className="vp-input"
          type="password"
          value={secretInputs.firebase}
          onChange={(event) =>
            setSecretInputs((prev) => ({
              ...prev,
              firebase: event.target.value,
            }))
          }
          placeholder={
            secretSaved.firebase
              ? "Saved securely on this device — type to replace"
              : "From Firebase project settings"
          }
          autoComplete="off"
        />
        <p style={hintStyle}>
          Client IDs, return addresses, and the storage name are saved
          on this device only. Secret keys and the Firebase API key, if
          you enter them, go into Android's secure storage when you
          save — never into plain settings or backups. Prefer sign-in
          types that need no secret at all, and leave those fields
          blank.
        </p>
        <div style={actionsStyle}>
          <button
            type="button"
            className="vp-btn vp-btn--primary"
            onClick={() => void saveProviderConfig()}
          >
            Save cloud setup
          </button>
        </div>
      </div>

      {/* Advanced: secure-store reset lives here when no invalidation
          error has surfaced it at the top. */}
      {!secureStoreResetSurfaced && (
        <details>
          <summary style={advancedSummaryStyle}>
            Advanced — saved sign-ins and passwords
          </summary>
          <div style={{ marginTop: 10 }}>{secureStoreResetCard}</div>
        </details>
      )}
    </section>
  );
}

/* Inline styles over the graphite/amber design tokens, matching the
 * Library screen's approach (no shared stylesheet edits in this lane).
 *
 * Responsive contract (Jane: all Android phones/tablets/foldables,
 * landscape + portrait, font scales; Note10+ is one reference):
 * the panel is a single stacking column inside the Library screen's
 * centered max-width (760px) container, so cards are full-width on
 * phones (320-412px), capped and centered on tablets/foldables
 * (800px+) and landscape — no fixed widths anywhere, actions wrap,
 * inputs are width:100% with border-box, text is rem-based (scales
 * with system font size; body copy >= 0.9rem), long URLs/paths wrap
 * anywhere, and every tappable target is >= 48dp (panel raises the
 * --vp-touch-target token vp-btn/vp-input size from; choice labels
 * and the Advanced summary are 48px below). Verified by static layout audit at
 * 320x568 / 360x640 / 412x915 / 800x1280 / 915x412 landscape in
 * docs/lanes/G7-cloud-verify.md; on-device visual check is Jane's. */

const panelStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 16,
  width: "100%",
  minWidth: 0,
  // 48dp minimum touch targets in this panel: vp-btn/vp-input size
  // from --vp-touch-target, so raising the token here (inherited by
  // every button/input below) lifts them all without touching the
  // shared stylesheet or any behavior.
  ["--vp-touch-target" as string]: "max(48px, 3rem)",
};

const cardStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 10,
  minWidth: 0,
  padding: 16,
  borderRadius: "var(--vp-radius-md, 12px)",
  border: "1px solid var(--vp-color-border, #2b2e38)",
  background: "var(--vp-color-surface, #17181d)",
};

const headingStyle: CSSProperties = {
  margin: 0,
  fontSize: "1.125rem",
  lineHeight: 1.35,
  color: "var(--vp-color-text, #eceef4)",
};

const subHeadingStyle: CSSProperties = {
  margin: 0,
  fontSize: "1rem",
  lineHeight: 1.4,
  color: "var(--vp-color-accent, #e8b34b)",
};

const hintStyle: CSSProperties = {
  margin: 0,
  fontSize: "0.9375rem",
  lineHeight: 1.55,
  color: "var(--vp-color-muted, #9ba1b1)",
  // Setup text contains long unbroken URLs/paths; never clip them
  // on a 320px phone or at large font scales.
  overflowWrap: "anywhere",
};

const errorStyle: CSSProperties = {
  margin: 0,
  fontSize: "0.9375rem",
  lineHeight: 1.5,
  color: "var(--vp-color-danger, #f0716b)",
  overflowWrap: "anywhere",
};

const noticeStyle: CSSProperties = {
  margin: 0,
  fontSize: "0.9375rem",
  lineHeight: 1.5,
  color: "var(--vp-color-accent, #e8b34b)",
  overflowWrap: "anywhere",
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  flexWrap: "wrap",
  justifyContent: "flex-end",
};

const planListStyle: CSSProperties = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: 8,
  // Cap by viewport too: in landscape (e.g. 915x412) a fixed 420px
  // list would exceed the screen height.
  maxHeight: "min(420px, 60dvh)",
  overflowY: "auto",
};

const planRowStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 4,
  padding: "10px 12px",
  borderRadius: "var(--vp-radius-md, 10px)",
  border: "1px solid var(--vp-color-border, #2b2e38)",
  background: "var(--vp-color-surface-raised, #1f2129)",
};

const planTitleStyle: CSSProperties = {
  fontSize: "1rem",
  lineHeight: 1.4,
  fontWeight: 600,
  color: "var(--vp-color-text, #eceef4)",
  overflowWrap: "anywhere",
};

const planMetaStyle: CSSProperties = {
  fontSize: "0.9rem",
  lineHeight: 1.5,
  color: "var(--vp-color-muted, #9ba1b1)",
  overflowWrap: "anywhere",
};

const choiceStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  // The label is the tap target for the checkbox/radio inside it;
  // keep the whole row at the 48dp minimum on every device.
  minHeight: 48,
  paddingBlock: 6,
  fontSize: "1rem",
  lineHeight: 1.45,
  color: "var(--vp-color-text, #eceef4)",
  cursor: "pointer",
  overflowWrap: "anywhere",
};

const choiceGroupStyle: CSSProperties = {
  display: "flex",
  gap: 16,
  flexWrap: "wrap",
};

const conflictStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 10,
  padding: 12,
  borderRadius: "var(--vp-radius-md, 10px)",
  border: "1px solid var(--vp-color-accent, #e8b34b)",
  background: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
};

const providerCardStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 6,
  padding: "10px 12px",
  borderRadius: "var(--vp-radius-md, 10px)",
  border: "1px solid var(--vp-color-border, #2b2e38)",
  background: "var(--vp-color-surface-raised, #1f2129)",
};

const advancedSummaryStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  minHeight: 48,
  paddingBlock: 6,
  fontSize: "1rem",
  fontWeight: 600,
  color: "var(--vp-color-text, #eceef4)",
  cursor: "pointer",
};

const fieldLabelStyle: CSSProperties = {
  fontSize: "0.9375rem",
  lineHeight: 1.45,
  fontWeight: 600,
  color: "var(--vp-color-text, #eceef4)",
};
