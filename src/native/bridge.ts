// VersoPad native bridge (lane 5 / stream S8) — typed front door to the
// "VersoPadNative" Capacitor plugin, per docs/CONTRACT.md (v3 universal:
// v2 analysis + document docType/metadata; storage schemaVersion stays 1).
//
// On a native platform every call goes to the Kotlin plugin
// (native/kotlin/com/coldakoda/versopad/VersoPadNativePlugin.kt) backed by
// SQLite + the C++ analysis/rhyme core. In a browser (dev), the same
// functions run against a real localStorage-backed store with identical
// semantics — same validation, normalization, limits, ordering, word
// counting, and error codes — so the UI behaves the same in both
// environments. It is a working implementation, not a mock. The two honest
// browser differences: there is no dictionary in the browser, so analysis
// is heuristic-only (dictionaryLoaded:false, rhymeGroup:-1, labeled
// estimated) and rhymeSearch returns no results rather than guessing.
//
// Overrides semantics (both paths): when `overrides` is omitted from
// analyzeText/rhymeSearch, the stored overrides are applied; when it is
// present — even as {} — exactly those overrides are applied.
//
// Document type/metadata semantics (contract v3, both paths): every
// document carries `docType` (song|novel|poem|screenplay|journal|general)
// and a `metadata` object. createDocument defaults omitted values to
// "song"/{} (so M0/M1 callers and documents behave exactly as before).
// saveDocument: an omitted docType/metadata PRESERVES the stored value
// (autosave snapshots that know nothing about metadata must never wipe
// it); a present value replaces it wholesale (metadata is not merged).
// Documents stored before v3 (no docType/metadata) read back as
// song/{} in list/load/save results.
//
// Phase-2 C2 adds the secure store (Android Keystore AES-GCM secrets:
// WebDAV credentials, OAuth tokens; web fallback is in-memory only and
// says so via persistent:false) and the native HTTP transport for
// user-configured sync (HTTPS only except localhost, manual redirects
// with auth stripped cross-host; web fallback is fetch with the same
// validation/redirect rules). See docs/lanes/C2-native-sync.md.
// Phase-3 D1 adds OAuth redirect capture + external-browser open +
// Keystore OAuth token/pending-attempt/secret stores for the cloud
// provider connect flow. See docs/lanes/D1-oauth.md.
//
// Keep validation rules/limits in sync with VersoPadNativePlugin.kt.

import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  DocumentMetadata,
  DocumentSummary,
  DocumentType,
  LineAnalysis,
  PronunciationOverrides,
  RhymeCandidate,
  RhymeKind,
  SectionKindV3,
  TextAnalysis,
  VersoDocument,
  VersoPadNativePlugin,
} from '../contract';
import { SCHEMA_VERSION } from '../contract';

export type {
  DocumentMetadata,
  DocumentType,
  PronunciationOverrides,
  RhymeCandidate,
  RhymeKind,
  SectionKindV3,
};

/**
 * Metadata as stored/returned: the contract fields plus bounded
 * extension keys (validated by validateMetadata; see caps below).
 */
export type DocumentMetadataV3 = DocumentMetadata & Record<string, unknown>;

/**
 * Contract v3 document as returned by the bridge: like VersoDocument
 * (which now carries docType/metadata) but metadata may also hold the
 * bounded extension keys validateMetadata preserves.
 */
export interface VersoDocumentV3 extends VersoDocument {
  docType: DocumentType;
  metadata: DocumentMetadataV3;
}

/** Contract v3 list summary: DocumentSummary + docType/metadata. */
export interface DocumentSummaryV3 extends DocumentSummary {
  docType: DocumentType;
  metadata: DocumentMetadataV3;
}

export interface CreateDocumentOptions {
  title: string;
  docType?: DocumentType;
  metadata?: DocumentMetadata;
}

export interface SaveDocumentOptions {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  /** Omitted = preserve stored docType; present = replace. */
  docType?: DocumentType;
  /** Omitted = preserve stored metadata; present = replace wholesale. */
  metadata?: DocumentMetadata;
}

/** Plugin surface as implemented natively (v3 document methods). */
interface VersoPadNativePluginV3
  extends Omit<
    VersoPadNativePlugin,
    'listDocuments' | 'createDocument' | 'loadDocument' | 'saveDocument'
  > {
  /** Capacitor listener registration (oauthRedirect events, D1). */
  addListener(
    eventName: string,
    listenerFunc: (event: { url?: unknown }) => void,
  ): Promise<{ remove(): Promise<void> }>;
  listDocuments(): Promise<{ documents: DocumentSummaryV3[] }>;
  createDocument(options: {
    title: string;
    docType: DocumentType;
    metadata: DocumentMetadataV3;
  }): Promise<{ document: VersoDocumentV3 }>;
  loadDocument(options: { id: string }): Promise<{ document: VersoDocumentV3 }>;
  saveDocument(options: {
    id: string;
    title: string;
    bodyJson: string;
    bodyText: string;
    docType?: DocumentType;
    metadata?: DocumentMetadataV3;
  }): Promise<{ document: VersoDocumentV3 }>;
  /** G1 native hardening additions (additive plugin methods). */
  secureStoreReset(): Promise<{ reset: boolean }>;
  micPermissionState(): Promise<{ state: string; canAskAgain: boolean }>;
  openAppSettings(): Promise<{ opened: boolean }>;
}

/** Analysis/rhyme schema (contract v2). Storage schema stays 1. */
export const ANALYSIS_SCHEMA_VERSION = 2;

export const MAX_TITLE_LENGTH = 500;
export const MAX_TEXT_LENGTH = 2_000_000;
// bodyJson is serialized ProseMirror JSON, larger than the plain text it
// encodes; capped generously rather than at the text limit (matches Kotlin).
export const MAX_BODY_JSON_LENGTH = 16_000_000;
export const MAX_ID_LENGTH = 256;

export const DEFAULT_STRICTNESS = 0.7;
export const DEFAULT_RHYME_LIMIT = 50;
export const MAX_RHYME_LIMIT = 500;
export const MAX_SYLLABLE_BOUND = 50;
export const MAX_WORD_LENGTH = 64;
export const MAX_PHONEME_TOKENS = 64;
export const MAX_OVERRIDES = 10_000;
export const MAX_SAVED_WORDS = 10_000;
export const MAX_FILENAME_LENGTH = 255;
export const MAX_SHARE_TEXT_LENGTH = 16_000_000;
/** Decoded-size cap for shareFile binary payloads (mirrors Kotlin). */
export const MAX_SHARE_FILE_BYTES = 64 * 1024 * 1024;
/** Longest canonical base64 string that can decode within the cap. */
export const MAX_SHARE_FILE_BASE64_LENGTH =
  Math.ceil(MAX_SHARE_FILE_BYTES / 3) * 4;
export const MAX_PICK_BYTES = 10 * 1024 * 1024;

// Secure store caps (C2; mirrored in the Kotlin plugin). Keys are
// namespaced identifiers like "webdav.credentials" or
// "oauth.google-drive.tokens"; values are secrets (passwords, tokens,
// small JSON), never documents.
export const MAX_SECURE_STORE_KEY_LENGTH = 128;
export const MAX_SECURE_STORE_VALUE_LENGTH = 65_536;
export const SECURE_STORE_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

// HTTP transport caps (C2; mirrored in the Kotlin plugin).
export const MAX_HTTP_URL_LENGTH = 8192;
export const MAX_HTTP_HEADERS = 64;
export const MAX_HTTP_HEADER_NAME_LENGTH = 128;
export const MAX_HTTP_HEADER_VALUE_LENGTH = 8192;
/** Request body ceiling (decoded bytes), matching shareFile. */
export const MAX_HTTP_REQUEST_BYTES = 64 * 1024 * 1024;
/** Response body ceiling; larger responses reject RESPONSE_TOO_LARGE. */
export const MAX_HTTP_RESPONSE_BYTES = 32 * 1024 * 1024;
export const DEFAULT_HTTP_TIMEOUT_MS = 30_000;
export const MIN_HTTP_TIMEOUT_MS = 100;
export const MAX_HTTP_TIMEOUT_MS = 300_000;
export const MAX_HTTP_REDIRECTS = 5;
/** Methods the transport will send (WebDAV needs PROPFIND/MKCOL). */
export const HTTP_METHODS: readonly string[] = [
  'GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS',
  'PROPFIND', 'MKCOL',
];

// Contract v3 document type/metadata caps (mirrored in the Kotlin plugin).
export const DOCUMENT_TYPES: readonly DocumentType[] = [
  'song', 'novel', 'poem', 'screenplay', 'journal', 'general',
];
export const DEFAULT_DOC_TYPE: DocumentType = 'song';
export const MAX_METADATA_JSON_LENGTH = 16_384;
export const MAX_METADATA_KEYS = 32;
export const MAX_METADATA_KEY_LENGTH = 64;
export const MAX_METADATA_STRING_LENGTH = 2048;
export const MAX_METADATA_ARRAY_LENGTH = 200;
export const MAX_METADATA_DEPTH = 4;
export const MAX_TAGS = 50;
export const MAX_TAG_LENGTH = 64;
export const MAX_FOLDER_LENGTH = 200;
export const MAX_MUSICAL_KEY_LENGTH = 32;
export const MIN_BPM = 20;
export const MAX_BPM = 400;
export const MAX_GOAL_WORDS = 10_000_000;
export const MAX_CRYPTO_ITERATIONS = 5_000_000;

/** Section kinds, contract v3 (v2 kinds + chapter/scene/stanza/act/part). */
export const SECTION_KINDS_V3: readonly SectionKindV3[] = [
  'verse', 'hook', 'chorus', 'bridge', 'intro', 'outro', 'adlibs', 'notes',
  'chapter', 'scene', 'stanza', 'act', 'part',
];

/** Specialist default section kind per document type (contract v3). */
export const DEFAULT_SECTION_KIND_BY_DOC_TYPE: Record<DocumentType, SectionKindV3> = {
  song: 'verse',
  novel: 'chapter',
  poem: 'stanza',
  screenplay: 'scene',
  journal: 'notes',
  general: 'part',
};

export function isDocumentType(value: unknown): value is DocumentType {
  return typeof value === 'string' && (DOCUMENT_TYPES as readonly string[]).includes(value);
}

export function isSectionKindV3(value: unknown): value is SectionKindV3 {
  return typeof value === 'string' && (SECTION_KINDS_V3 as readonly string[]).includes(value);
}

/**
 * Body of a freshly created document: an empty ProseMirror doc with one
 * empty paragraph. Must match EMPTY_BODY_JSON in VersoPadNativePlugin.kt.
 * (The M1 editor migrates this shape into a section on load.)
 */
export const EMPTY_BODY_JSON = '{"type":"doc","content":[{"type":"paragraph"}]}';

export const LOCAL_STORAGE_KEY = 'versopad.documents.v1';
export const LOCAL_STORAGE_OVERRIDES_KEY = 'versopad.overrides.v1';
export const LOCAL_STORAGE_SAVED_WORDS_KEY = 'versopad.savedWords.v1';

/** Error with a stable machine-readable `code`, mirroring plugin rejections. */
export class VersoPadBridgeError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'VersoPadBridgeError';
    this.code = code;
  }
}

const NativePlugin = registerPlugin<VersoPadNativePluginV3>('VersoPadNative');

function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

export interface AnalyzeTextOptions {
  strictness?: number;
  overrides?: PronunciationOverrides;
}

export interface RhymeSearchOptions {
  word: string;
  strictness?: number;
  limit?: number;
  minSyllables?: number;
  maxSyllables?: number;
  minLength?: number;
  maxLength?: number;
  overrides?: PronunciationOverrides;
}

export interface RhymeSearchResult {
  results: RhymeCandidate[];
  dictionaryLoaded: boolean;
}

export interface ShareTextOptions {
  filename: string;
  mimeType: string;
  text: string;
}

export interface ShareFileOptions {
  filename: string;
  mimeType: string;
  /** Canonical padded base64 (no data: prefix, no whitespace). */
  base64: string;
}

export type PickTextFileResult =
  | { cancelled: true }
  | { cancelled: false; name: string; text: string };

export interface SecureStoreSetResult { persistent: boolean }
export interface SecureStoreGetResult { value: string | null; persistent: boolean }
export interface SecureStoreDeleteResult { deleted: boolean; persistent: boolean }
export interface SecureStoreResetResult { reset: true; persistent: boolean }

/**
 * Microphone permission state (G1). Native reports exactly the first
 * four; "unknown" is the honest browser fallback when the
 * Permissions API cannot answer — it must never be treated as
 * denied or as granted.
 */
export type MicPermissionState =
  | 'granted'
  | 'not_asked'
  | 'denied'
  | 'permanently_denied'
  | 'unknown';

export interface MicPermissionResult {
  state: MicPermissionState;
  /** True when tapping Record can still show a permission prompt. */
  canAskAgain: boolean;
}

export interface HttpRequestOptions {
  url: string;
  method: string;
  headers?: Record<string, string>;
  /** UTF-8 text body. Mutually exclusive with bodyBase64. */
  bodyText?: string;
  /** Canonical padded base64 binary body. Mutually exclusive with bodyText. */
  bodyBase64?: string;
  /** Whole-request timeout (connect + redirects + body). Default 30s. */
  timeoutMs?: number;
}

export interface HttpResponseResult {
  status: number;
  /** Lowercase header names; repeated headers joined with ", ". */
  headers: Record<string, string>;
  bodyText: string;
  /** Present only when the body is not valid UTF-8 (bodyText lossy). */
  bodyBase64?: string;
}

/**
 * Structural twin of src/sync/webdav.ts FetchLike, defined here so the
 * bridge stays dependency-free (sync modules must not be imported by
 * the native layer). nativeFetch satisfies FetchLike exactly.
 */
export type NativeFetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
) => Promise<{
  status: number;
  ok: boolean;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

// ---------------------------------------------------------------------------
// Public API (envelopes unwrapped)
// ---------------------------------------------------------------------------

export async function listDocuments(): Promise<DocumentSummaryV3[]> {
  if (isNative()) {
    const { documents } = await NativePlugin.listDocuments();
    return documents.map(assertSummary);
  }
  return localListDocuments();
}

/**
 * Creates a document. Accepts the M0/M1 shape `createDocument(title)`
 * (defaults docType "song", metadata {}) or the v3 shape
 * `createDocument({title, docType?, metadata?})`; a second options
 * argument `{docType?, metadata?}` is also accepted with a string title.
 */
export async function createDocument(
  title: string,
  options?: { docType?: DocumentType; metadata?: DocumentMetadata },
): Promise<VersoDocumentV3>;
export async function createDocument(
  options: CreateDocumentOptions,
): Promise<VersoDocumentV3>;
export async function createDocument(
  titleOrOptions: string | CreateDocumentOptions,
  maybeOptions?: { docType?: DocumentType; metadata?: DocumentMetadata },
): Promise<VersoDocumentV3> {
  const options: CreateDocumentOptions =
    typeof titleOrOptions === 'string'
      ? { title: titleOrOptions, ...(maybeOptions ?? {}) }
      : titleOrOptions;
  assertOptionsObject(options, 'createDocument');
  const valid = {
    title: validateTitle(options.title),
    docType:
      options.docType === undefined ? DEFAULT_DOC_TYPE : validateDocumentType(options.docType),
    metadata: validateMetadata(options.metadata),
  };
  if (isNative()) {
    const { document } = await NativePlugin.createDocument(valid);
    return assertDocument(document);
  }
  return localCreateDocument(valid.title, valid.docType, valid.metadata);
}

export async function loadDocument(id: string): Promise<VersoDocumentV3> {
  const validId = validateId(id);
  if (isNative()) {
    const { document } = await NativePlugin.loadDocument({ id: validId });
    return assertDocument(document);
  }
  return localLoadDocument(validId);
}

export async function saveDocument(
  options: SaveDocumentOptions,
): Promise<VersoDocumentV3> {
  assertOptionsObject(options, 'saveDocument');
  const valid: {
    id: string;
    title: string;
    bodyJson: string;
    bodyText: string;
    docType?: DocumentType;
    metadata?: DocumentMetadataV3;
  } = {
    id: validateId(options.id),
    title: validateTitle(options.title),
    bodyJson: validateBodyJson(options.bodyJson),
    bodyText: validateBodyText(options.bodyText),
  };
  // Omitted docType/metadata are left out entirely so the store
  // preserves the existing values; present values replace them.
  if (options.docType !== undefined) valid.docType = validateDocumentType(options.docType);
  if (options.metadata !== undefined) valid.metadata = validateMetadata(options.metadata);
  if (isNative()) {
    const { document } = await NativePlugin.saveDocument(valid);
    return assertDocument(document);
  }
  return localSaveDocument(valid);
}

export async function deleteDocument(id: string): Promise<boolean> {
  const validId = validateId(id);
  if (isNative()) {
    const { deleted } = await NativePlugin.deleteDocument({ id: validId });
    if (typeof deleted !== 'boolean') {
      throw new VersoPadBridgeError(
        'Native plugin returned a malformed deleteDocument result',
        'INVALID_RESPONSE',
      );
    }
    return deleted;
  }
  return localDeleteDocument(validId);
}

/**
 * Contract v2 analysis. Accepts `analyzeText(text, options?)` (M0 call
 * shape, options added in M1) or `analyzeText({text, ...options})`.
 * Native: dictionary-backed rhyme groups. Browser: heuristic only,
 * dictionaryLoaded:false, rhymeGroup:-1 on every line.
 */
export async function analyzeText(
  text: string,
  options?: AnalyzeTextOptions,
): Promise<TextAnalysis>;
export async function analyzeText(
  options: { text: string } & AnalyzeTextOptions,
): Promise<TextAnalysis>;
export async function analyzeText(
  textOrOptions: string | ({ text: string } & AnalyzeTextOptions),
  maybeOptions?: AnalyzeTextOptions,
): Promise<TextAnalysis> {
  const { text, options } = parseAnalyzeArgs(textOrOptions, maybeOptions);
  const validText = validateText(text);
  const strictness = validateStrictness(options.strictness);
  const overrides = validateOverrides(options.overrides);
  if (isNative()) {
    // Omit `overrides` entirely when undefined so the plugin applies the
    // stored overrides; an explicit {} means "no overrides".
    const { analysis } = await NativePlugin.analyzeText(
      overrides === undefined
        ? { text: validText, strictness }
        : { text: validText, strictness, overrides },
    );
    return assertAnalysis(analysis);
  }
  return analyzeTextLocal(validText, { strictness, overrides });
}

/**
 * Rhyme search over the native dictionary. Browser fallback is honest:
 * no dictionary, so `{results: [], dictionaryLoaded: false}` always
 * (after the same validation the native path performs).
 */
export async function rhymeSearch(options: RhymeSearchOptions): Promise<RhymeSearchResult>;
export async function rhymeSearch(
  word: string,
  options?: Omit<RhymeSearchOptions, 'word'>,
): Promise<RhymeSearchResult>;
export async function rhymeSearch(
  wordOrOptions: string | RhymeSearchOptions,
  maybeOptions?: Omit<RhymeSearchOptions, 'word'>,
): Promise<RhymeSearchResult> {
  const options = parseRhymeArgs(wordOrOptions, maybeOptions);
  const valid = validateRhymeOptions(options);
  if (isNative()) {
    const result = await NativePlugin.rhymeSearch(valid);
    return assertRhymeResult(result);
  }
  // Resolve stored overrides for validation parity (corrupt storage
  // errors the same way), even though no search happens without a
  // dictionary.
  if (valid.overrides === undefined) readLocalOverrides();
  return { results: [], dictionaryLoaded: false };
}

export async function listOverrides(): Promise<PronunciationOverrides> {
  if (isNative()) {
    const { overrides } = await NativePlugin.listOverrides();
    return assertOverrides(overrides);
  }
  return readLocalOverrides();
}

export async function setOverride(
  word: string,
  phonemes: string,
): Promise<PronunciationOverrides>;
export async function setOverride(options: {
  word: string;
  phonemes: string;
}): Promise<PronunciationOverrides>;
export async function setOverride(
  wordOrOptions: string | { word: string; phonemes: string },
  maybePhonemes?: string,
): Promise<PronunciationOverrides> {
  const { word, phonemes } =
    typeof wordOrOptions === 'object' && wordOrOptions !== null
      ? wordOrOptions
      : { word: wordOrOptions, phonemes: maybePhonemes as string };
  const validWord = validateWord(word, 'word');
  const validPhonemes = validatePhonemes(phonemes, 'phonemes');
  if (isNative()) {
    const { overrides } = await NativePlugin.setOverride({
      word: validWord,
      phonemes: validPhonemes,
    });
    return assertOverrides(overrides);
  }
  const overrides = readLocalOverrides();
  if (!(validWord in overrides) && Object.keys(overrides).length >= MAX_OVERRIDES) {
    throw new VersoPadBridgeError(
      `at most ${MAX_OVERRIDES} overrides can be stored`,
      'INVALID_ARGUMENT',
    );
  }
  overrides[validWord] = validPhonemes;
  writeLocalOverrides(overrides);
  return sortedOverrides(overrides);
}

export async function deleteOverride(
  word: string,
): Promise<PronunciationOverrides>;
export async function deleteOverride(options: {
  word: string;
}): Promise<PronunciationOverrides>;
export async function deleteOverride(
  wordOrOptions: string | { word: string },
): Promise<PronunciationOverrides> {
  const word =
    typeof wordOrOptions === 'object' && wordOrOptions !== null
      ? wordOrOptions.word
      : wordOrOptions;
  const validWord = validateWord(word, 'word');
  if (isNative()) {
    const { overrides } = await NativePlugin.deleteOverride({ word: validWord });
    return assertOverrides(overrides);
  }
  const overrides = readLocalOverrides();
  delete overrides[validWord];
  writeLocalOverrides(overrides);
  return sortedOverrides(overrides);
}

/** Saved words, most recently saved first (word ASC tie-break). */
export async function listSavedWords(): Promise<string[]> {
  if (isNative()) {
    const { words } = await NativePlugin.listSavedWords();
    return assertWords(words);
  }
  return localListSavedWords();
}

export async function addSavedWord(word: string): Promise<string[]>;
export async function addSavedWord(options: { word: string }): Promise<string[]>;
export async function addSavedWord(
  wordOrOptions: string | { word: string },
): Promise<string[]> {
  const word =
    typeof wordOrOptions === 'object' && wordOrOptions !== null
      ? wordOrOptions.word
      : wordOrOptions;
  const validWord = validateWord(word, 'word');
  if (isNative()) {
    const { words } = await NativePlugin.addSavedWord({ word: validWord });
    return assertWords(words);
  }
  const records = readLocalSavedWords();
  const existing = records.find((record) => record.word === validWord);
  if (existing === undefined && records.length >= MAX_SAVED_WORDS) {
    throw new VersoPadBridgeError(
      `at most ${MAX_SAVED_WORDS} saved words can be stored`,
      'INVALID_ARGUMENT',
    );
  }
  // Re-saving refreshes the timestamp, moving the word to the front —
  // same as the SQLite INSERT OR REPLACE in DocumentStore.
  if (existing !== undefined) {
    existing.createdAt = Date.now();
  } else {
    records.push({ word: validWord, createdAt: Date.now() });
  }
  writeLocalSavedWords(records);
  return sortSavedWords(records);
}

export async function removeSavedWord(word: string): Promise<string[]>;
export async function removeSavedWord(options: { word: string }): Promise<string[]>;
export async function removeSavedWord(
  wordOrOptions: string | { word: string },
): Promise<string[]> {
  const word =
    typeof wordOrOptions === 'object' && wordOrOptions !== null
      ? wordOrOptions.word
      : wordOrOptions;
  const validWord = validateWord(word, 'word');
  if (isNative()) {
    const { words } = await NativePlugin.removeSavedWord({ word: validWord });
    return assertWords(words);
  }
  const records = readLocalSavedWords().filter((record) => record.word !== validWord);
  writeLocalSavedWords(records);
  return sortSavedWords(records);
}

/**
 * Share text as a named file. Native: ACTION_SEND chooser with a
 * FileProvider URI; resolves true once the chooser is launched (Android
 * reports no completion), false if it cannot be shown. Browser:
 * navigator.share when available, else clipboard; true only when one of
 * those actually accepted the text, false on cancel/unavailable.
 */
export async function shareText(options: ShareTextOptions): Promise<boolean> {
  assertOptionsObject(options, 'shareText');
  const valid = {
    filename: validateFilename(options.filename),
    mimeType: validateMimeType(options.mimeType),
    text: validateShareText(options.text),
  };
  if (isNative()) {
    const { shared } = await NativePlugin.shareText(valid);
    if (typeof shared !== 'boolean') {
      throw new VersoPadBridgeError(
        'Native plugin returned a malformed shareText result',
        'INVALID_RESPONSE',
      );
    }
    return shared;
  }
  return shareTextLocal(valid);
}

/**
 * Share a binary file (DOCX/PDF/EPUB/audio take/…). Native: bytes are
 * written to cacheDir/shared/ and handed to the ACTION_SEND chooser via a
 * FileProvider URI; resolves {shared:true} once the chooser is launched
 * (Android reports no completion), {shared:false} if it cannot be shown.
 * Browser: Blob download via a temporary anchor; {shared:true} once the
 * download is triggered, {shared:false} when no DOM/download exists.
 * Validation failures (bad filename/mime, non-canonical base64, decoded
 * size over MAX_SHARE_FILE_BYTES) reject INVALID_ARGUMENT.
 */
export async function shareFile(
  input: ShareFileOptions,
): Promise<{ shared: boolean }> {
  assertOptionsObject(input, 'shareFile');
  const valid = validateShareFileOptions(input);
  if (isNative()) {
    const { shared } = await NativePlugin.shareFile({
      filename: valid.filename,
      mimeType: valid.mimeType,
      base64: valid.base64,
    });
    if (typeof shared !== 'boolean') {
      throw new VersoPadBridgeError(
        'Native plugin returned a malformed shareFile result',
        'INVALID_RESPONSE',
      );
    }
    return { shared };
  }
  return { shared: shareFileLocal(valid) };
}

let pickInProgress = false;

/**
 * Pick a UTF-8 text file (max 10 MB). Native: ACTION_OPEN_DOCUMENT.
 * Browser: hidden file input. Resolves {cancelled:true} when the user
 * backs out (or no picker exists); rejects FILE_TOO_LARGE /
 * INVALID_FILE / READ_ERROR / BUSY with the same codes as native.
 */
export async function pickTextFile(): Promise<PickTextFileResult> {
  if (pickInProgress) {
    throw new VersoPadBridgeError('A file picker is already open', 'BUSY');
  }
  pickInProgress = true;
  try {
    if (isNative()) {
      const result = await NativePlugin.pickTextFile();
      return assertPickResult(result);
    }
    return await pickTextFileLocal();
  } finally {
    pickInProgress = false;
  }
}


// ---------------------------------------------------------------------------
// Secure store (C2): Keystore-backed secrets for sync credentials/tokens
// ---------------------------------------------------------------------------

/**
 * Store a secret (WebDAV password JSON, OAuth tokens, ...). Native:
 * AES-256-GCM under an Android Keystore key that never leaves the
 * Keystore; ciphertext+IV in app-private SharedPreferences (excluded
 * from backup). Browser fallback: in-memory only — never localStorage —
 * and the result honestly reports persistent:false, so the UI can say
 * "you will re-enter this next session" instead of pretending.
 */
export async function secureStoreSet(options: {
  key: string;
  value: string;
}): Promise<SecureStoreSetResult> {
  assertOptionsObject(options, 'secureStoreSet');
  const valid = {
    key: validateSecureStoreKey(options.key),
    value: validateSecureStoreValue(options.value),
  };
  if (isNative()) {
    const result = await NativePlugin.secureStoreSet(valid);
    return { persistent: assertPersistentFlag(result, 'secureStoreSet') };
  }
  secureStoreMemory.set(valid.key, valid.value);
  return { persistent: false };
}

/** Read a secret; value is null when no entry exists for the key. */
export async function secureStoreGet(options: {
  key: string;
}): Promise<SecureStoreGetResult> {
  assertOptionsObject(options, 'secureStoreGet');
  const key = validateSecureStoreKey(options.key);
  if (isNative()) {
    const result = await NativePlugin.secureStoreGet({ key });
    const persistent = assertPersistentFlag(result, 'secureStoreGet');
    const value = (result as { value?: unknown }).value;
    if (value !== null && (typeof value !== 'string' || value.length > MAX_SECURE_STORE_VALUE_LENGTH)) {
      throw malformed('secureStoreGet result');
    }
    return { value: value as string | null, persistent };
  }
  return { value: secureStoreMemory.get(key) ?? null, persistent: false };
}

/** Delete a secret; deleted:false when there was nothing to delete. */
export async function secureStoreDelete(options: {
  key: string;
}): Promise<SecureStoreDeleteResult> {
  assertOptionsObject(options, 'secureStoreDelete');
  const key = validateSecureStoreKey(options.key);
  if (isNative()) {
    const result = await NativePlugin.secureStoreDelete({ key });
    const persistent = assertPersistentFlag(result, 'secureStoreDelete');
    const deleted = (result as { deleted?: unknown }).deleted;
    if (typeof deleted !== 'boolean') throw malformed('secureStoreDelete result');
    return { deleted, persistent };
  }
  return { deleted: secureStoreMemory.delete(key), persistent: false };
}

/**
 * DESTRUCTIVE recovery (G1): delete every secure-store entry and the
 * Keystore key itself, for an invalidated/damaged key that can no
 * longer decrypt anything. Every saved secret (WebDAV credentials,
 * OAuth tokens) must be re-entered afterwards. The UI MUST confirm
 * with the user first; this is never called automatically. Browser
 * fallback clears the in-memory store and reports persistent:false.
 */
export async function secureStoreReset(): Promise<SecureStoreResetResult> {
  if (isNative()) {
    const result = await NativePlugin.secureStoreReset();
    if ((result as { reset?: unknown } | null)?.reset !== true) {
      throw malformed('secureStoreReset result');
    }
    return { reset: true, persistent: true };
  }
  secureStoreMemory.clear();
  return { reset: true, persistent: false };
}

/**
 * Microphone permission state without prompting (G1): granted /
 * not_asked / denied (prompt can be shown again) /
 * permanently_denied (only system Settings can re-enable it — pair
 * with openAppSettings). Reading state never requests permission;
 * the prompt still happens only on an explicit Record tap.
 * Browser fallback asks the Permissions API when available
 * (granted/denied/prompt); a browser "denied" is reported as
 * denied, never permanently_denied, because site settings are not
 * the Android app-settings page. When the API cannot answer, the
 * state is honestly "unknown".
 */
export async function micPermissionState(): Promise<MicPermissionResult> {
  if (isNative()) {
    const result = await NativePlugin.micPermissionState();
    const state = (result as { state?: unknown } | null)?.state;
    const canAskAgain = (result as { canAskAgain?: unknown } | null)?.canAskAgain;
    if (
      state !== 'granted' &&
      state !== 'not_asked' &&
      state !== 'denied' &&
      state !== 'permanently_denied'
    ) {
      throw malformed('micPermissionState result');
    }
    if (typeof canAskAgain !== 'boolean') {
      throw malformed('micPermissionState result');
    }
    return { state, canAskAgain };
  }
  try {
    const permissions = (
      globalThis as {
        navigator?: {
          permissions?: {
            query(descriptor: { name: string }): Promise<{ state: string }>;
          };
        };
      }
    ).navigator?.permissions;
    if (!permissions) return { state: 'unknown', canAskAgain: true };
    const status = await permissions.query({ name: 'microphone' });
    if (status.state === 'granted') return { state: 'granted', canAskAgain: false };
    if (status.state === 'denied') return { state: 'denied', canAskAgain: false };
    if (status.state === 'prompt') return { state: 'not_asked', canAskAgain: true };
    return { state: 'unknown', canAskAgain: true };
  } catch {
    return { state: 'unknown', canAskAgain: true };
  }
}

/**
 * Open VersoPad's system app-settings page (G1) — the recovery path
 * when the mic permission is permanently denied. Resolves
 * {opened:false} when no settings page can be shown (including the
 * browser fallback, which has no app-settings page); callers must
 * say so instead of pretending Settings opened.
 */
export async function openAppSettings(): Promise<{ opened: boolean }> {
  if (isNative()) {
    const result = await NativePlugin.openAppSettings();
    const opened = (result as { opened?: unknown } | null)?.opened;
    if (typeof opened !== 'boolean') throw malformed('openAppSettings result');
    return { opened };
  }
  return { opened: false };
}

/** Browser-dev secure store: process memory only, by design. */
const secureStoreMemory = new Map<string, string>();

function assertPersistentFlag(result: unknown, what: string): boolean {
  const persistent = (result as { persistent?: unknown } | null)?.persistent;
  if (typeof persistent !== 'boolean') throw malformed(`${what} result`);
  return persistent;
}

/** Default secure-store key for the WebDAV credentials entry. */
export const WEBDAV_CREDENTIALS_SECURE_KEY = 'webdav.credentials';

export interface SecureWebDavCredentials {
  username: string;
  password: string;
}

/**
 * CredentialStore-shaped adapter (src/sync/webdav.ts) over the secure
 * store, so the coordinator can wire WebDAV without touching sync
 * modules: `new WebDavSyncClient({ config, credentialStore:
 * createSecureWebDavCredentialStore(), fetch: nativeFetch })`.
 * A stored value that no longer parses reads back as null (re-enter
 * credentials) rather than throwing into the sync path. toJSON is
 * redacted, mirroring InMemoryCredentialStore.
 */
export function createSecureWebDavCredentialStore(
  key: string = WEBDAV_CREDENTIALS_SECURE_KEY,
): {
  get(): Promise<SecureWebDavCredentials | null>;
  set(credentials: SecureWebDavCredentials): Promise<void>;
  clear(): Promise<void>;
  toJSON(): { hasCredentials: boolean };
} {
  const validKey = validateSecureStoreKey(key);
  let knownPresent = false;
  return {
    async get(): Promise<SecureWebDavCredentials | null> {
      const { value } = await secureStoreGet({ key: validKey });
      if (value === null) {
        knownPresent = false;
        return null;
      }
      try {
        const parsed = JSON.parse(value) as Partial<SecureWebDavCredentials>;
        if (
          typeof parsed.username === 'string' && parsed.username.length > 0 &&
          typeof parsed.password === 'string' && parsed.password.length > 0
        ) {
          knownPresent = true;
          return { username: parsed.username, password: parsed.password };
        }
      } catch {
        // fall through: unparseable stored value = no credentials
      }
      knownPresent = false;
      return null;
    },
    async set(credentials: SecureWebDavCredentials): Promise<void> {
      if (
        typeof credentials?.username !== 'string' || credentials.username.length === 0 ||
        credentials.username.length > 1024 ||
        typeof credentials?.password !== 'string' || credentials.password.length === 0 ||
        credentials.password.length > 4096
      ) {
        throw invalid('Enter a WebDAV username and password.');
      }
      await secureStoreSet({
        key: validKey,
        value: JSON.stringify({
          username: credentials.username,
          password: credentials.password,
        }),
      });
      knownPresent = true;
    },
    async clear(): Promise<void> {
      await secureStoreDelete({ key: validKey });
      knownPresent = false;
    },
    toJSON(): { hasCredentials: boolean } {
      return { hasCredentials: knownPresent };
    },
  };
}

// ---------------------------------------------------------------------------
// HTTP transport (C2): native requests for user-configured sync
// ---------------------------------------------------------------------------

/**
 * One HTTP request through the native transport (Kotlin socket/TLS
 * client, no WebView CORS) or, in the browser, fetch with identical
 * validation and redirect rules. HTTPS only — plain HTTP rejects
 * INSECURE_URL except localhost/127.0.0.1/[::1] (local dev servers).
 * Redirects (301/302/303/307/308 with Location, max MAX_HTTP_REDIRECTS)
 * are followed manually: Authorization and Cookie are stripped when
 * the host changes, an https->http downgrade is refused, and
 * 301/302/303 rewrite non-GET/HEAD to GET without a body. A 3xx
 * without Location (e.g. Drive's 308 resume signal) is returned as-is.
 * Response bodies over MAX_HTTP_RESPONSE_BYTES reject
 * RESPONSE_TOO_LARGE; transport failures reject NETWORK_ERROR with a
 * generic message that never embeds the URL or headers.
 */
export async function httpRequest(
  options: HttpRequestOptions,
): Promise<HttpResponseResult> {
  assertOptionsObject(options, 'httpRequest');
  const valid = validateHttpRequestOptions(options);
  if (isNative()) {
    const result = await NativePlugin.httpRequest({
      url: valid.url,
      method: valid.method,
      headers: valid.headers,
      ...(valid.bodyText !== undefined ? { bodyText: valid.bodyText } : {}),
      ...(valid.bodyBase64 !== undefined ? { bodyBase64: valid.bodyBase64 } : {}),
      timeoutMs: valid.timeoutMs,
    });
    return assertHttpResponse(result);
  }
  return httpRequestLocal(valid);
}

/**
 * FetchLike adapter for the sync modules (WebDAV + providers): pass as
 * `fetch: nativeFetch`. Text bodies only, matching FetchLike; binary
 * provider uploads use httpRequest bodyBase64 directly.
 */
export const nativeFetch: NativeFetchLike = async (url, init) => {
  const result = await httpRequest({
    url,
    method: init.method,
    headers: init.headers,
    ...(init.body !== undefined ? { bodyText: init.body } : {}),
  });
  const headers = result.headers;
  return {
    status: result.status,
    ok: result.status >= 200 && result.status < 300,
    headers: {
      get(name: string): string | null {
        return headers[name.toLowerCase()] ?? null;
      },
    },
    text: async () => result.bodyText,
  };
};


// ---------------------------------------------------------------------------
// OAuth connect wiring (D1): redirect capture, external browser, token store
// ---------------------------------------------------------------------------
//
// Redirect URIs registered in the provider consoles
// (docs/REGISTRATION-CLOUD.md):
//   Google Drive: com.coldakoda.versopad://oauth/google
//   Dropbox:      com.coldakoda.versopad://oauth/dropbox
// Android captures them via an intent-filter on MainActivity; the
// native plugin validates scheme/host/path strictly, then either
// notifies JS listeners ("oauthRedirect", warm start) or holds the URL
// for getLaunchOAuthUrl() (cold start). The bridge re-validates and
// parses here — a URL that is not exactly one of the two redirects is
// dropped silently. Authorization codes, verifiers, and tokens are
// never logged and never appear in error messages.

export const OAUTH_REDIRECT_SCHEME = 'com.coldakoda.versopad';
export const OAUTH_REDIRECT_HOST = 'oauth';
export const OAUTH_REDIRECT_PATHS = {
  'google-drive': '/google',
  dropbox: '/dropbox',
} as const;
export type OAuthProviderId = keyof typeof OAUTH_REDIRECT_PATHS;

/** The exact redirect URI to register for a provider. */
export function oauthRedirectUri(providerId: OAuthProviderId): string {
  return `${OAUTH_REDIRECT_SCHEME}://${OAUTH_REDIRECT_HOST}${OAUTH_REDIRECT_PATHS[providerId]}`;
}

export interface OAuthRedirect {
  providerId: OAuthProviderId;
  /** Authorization code; present on success. Never log this. */
  code: string | null;
  /** CSRF state echoed by the provider; checked by completeConnect. */
  state: string | null;
  /** Provider error code (e.g. "access_denied"), or null. */
  error: string | null;
  errorDescription: string | null;
}

const MAX_OAUTH_REDIRECT_URL_LENGTH = 8192;
const MAX_OAUTH_CODE_LENGTH = 4096;
const MAX_OAUTH_STATE_LENGTH = 512;

/**
 * Strictly parse an OAuth redirect URL. Returns null for anything that
 * is not exactly com.coldakoda.versopad://oauth/google|dropbox with
 * single-valued, bounded query params and no credentials/port/fragment.
 */
export function parseOAuthRedirectUrl(raw: unknown): OAuthRedirect | null {
  if (
    typeof raw !== 'string' ||
    raw.length === 0 ||
    raw.length > MAX_OAUTH_REDIRECT_URL_LENGTH ||
    /[\u0000-\u0020\u007f]/.test(raw)
  ) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (
    url.protocol !== `${OAUTH_REDIRECT_SCHEME}:` ||
    url.hostname !== OAUTH_REDIRECT_HOST ||
    url.username !== '' ||
    url.password !== '' ||
    url.port !== '' ||
    url.hash !== ''
  ) {
    return null;
  }
  const providerId = (Object.keys(OAUTH_REDIRECT_PATHS) as OAuthProviderId[]).find(
    (id) => OAUTH_REDIRECT_PATHS[id] === url.pathname,
  );
  if (!providerId) return null;
  const param = (name: string, maxLength: number): string | null | undefined => {
    const values = url.searchParams.getAll(name);
    if (values.length === 0) return null;
    if (values.length > 1) return undefined; // duplicate = malformed
    const value = values[0];
    if (value.length === 0 || value.length > maxLength) return undefined;
    return value;
  };
  const code = param('code', MAX_OAUTH_CODE_LENGTH);
  const state = param('state', MAX_OAUTH_STATE_LENGTH);
  const error = param('error', 128);
  const errorDescription = param('error_description', 512);
  if (
    code === undefined ||
    state === undefined ||
    error === undefined ||
    errorDescription === undefined
  ) {
    return null;
  }
  // A usable redirect carries exactly one outcome: code or error.
  if ((code === null) === (error === null)) return null;
  return { providerId, code, state, error, errorDescription };
}

/** Validate an external-browser URL: https only, no credentials. */
export function validateExternalUrl(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_HTTP_URL_LENGTH) {
    throw invalid('External URL must be a non-empty https URL.');
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw invalid('External URL must be a valid https URL.');
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') {
    throw invalid(
      'External URL must be https without embedded credentials. Sign-in pages are never opened over plain http.',
    );
  }
  return raw;
}

/**
 * Open a URL in the system browser (OAuth authorization pages).
 * Native: ACTION_VIEW intent (the user's browser / Custom Tab host —
 * never an embedded WebView credential prompt). Browser dev fallback:
 * window.open with noopener; opened:false if the popup was blocked.
 */
export async function openExternalUrl(options: {
  url: string;
}): Promise<{ opened: boolean }> {
  assertOptionsObject(options, 'openExternalUrl');
  const url = validateExternalUrl(options.url);
  if (isNative()) {
    const result = await NativePlugin.openExternalUrl({ url });
    const opened = (result as { opened?: unknown } | null)?.opened;
    if (typeof opened !== 'boolean') throw malformed('openExternalUrl result');
    return { opened };
  }
  const win = globalThis.open?.(url, '_blank', 'noopener,noreferrer');
  return { opened: win !== null && win !== undefined };
}

type OAuthRedirectCallback = (redirect: OAuthRedirect) => void;
const oauthRedirectCallbacks = new Set<OAuthRedirectCallback>();
let oauthListenerRegistered = false;

/**
 * Subscribe to warm-start OAuth redirects. The callback receives the
 * parsed, validated redirect only. Returns an unsubscribe function.
 * In browser dev there is no deep link, so this never fires (the
 * connect flow reports that honestly instead of faking a return).
 */
export function onOAuthRedirect(callback: OAuthRedirectCallback): () => void {
  oauthRedirectCallbacks.add(callback);
  if (isNative() && !oauthListenerRegistered) {
    oauthListenerRegistered = true;
    void NativePlugin.addListener('oauthRedirect', (event) => {
      const redirect = parseOAuthRedirectUrl(event?.url);
      if (!redirect) return; // invalid/foreign deep link: drop, never log
      for (const cb of [...oauthRedirectCallbacks]) {
        try {
          cb(redirect);
        } catch {
          // A listener failure must not break redirect delivery.
        }
      }
    }).catch(() => {
      oauthListenerRegistered = false;
    });
  }
  return () => {
    oauthRedirectCallbacks.delete(callback);
  };
}

/**
 * Cold-start redirect: the URL the app was launched with, parsed and
 * validated, consumed natively on read so it is never replayed.
 * Null when the app was not launched from an OAuth redirect.
 */
export async function getLaunchOAuthUrl(): Promise<OAuthRedirect | null> {
  if (!isNative()) return null;
  const result = await NativePlugin.getLaunchOAuthUrl();
  const url = (result as { url?: unknown } | null)?.url;
  if (url === null || url === undefined) return null;
  return parseOAuthRedirectUrl(url);
}

// -- Keystore OAuth token store ---------------------------------------------
//
// Structural twin of src/sync/providers/oauth.ts OAuthTokenStore /
// OAuthTokens, defined here so the bridge stays dependency-free (same
// pattern as NativeFetchLike). Tokens persist only in the Keystore
// secure store under oauth.google-drive / oauth.dropbox — never in
// localStorage. A damaged/unparseable entry reads as null (signed
// out; reconnect) rather than throwing into status().

export interface SecureOAuthTokens {
  accessToken: string;
  refreshToken?: string;
  /** Epoch ms when the access token expires; null if unknown. */
  expiresAt: number | null;
  scope?: string;
  tokenType?: string;
}

export interface SecureOAuthTokenStore {
  get(): Promise<SecureOAuthTokens | null>;
  set(tokens: SecureOAuthTokens): Promise<void>;
  clear(): Promise<void>;
  toJSON(): { providerId: OAuthProviderId; hasTokens: boolean };
}

/** Secure-store key for a provider's OAuth tokens. */
export function oauthTokenSecureKey(providerId: OAuthProviderId): string {
  return `oauth.${providerId}`;
}

const MAX_OAUTH_TOKEN_LENGTH = 8192;

function parseStoredOAuthTokens(value: string): SecureOAuthTokens | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const t = parsed as Record<string, unknown>;
  if (
    typeof t.accessToken !== 'string' ||
    t.accessToken.length === 0 ||
    t.accessToken.length > MAX_OAUTH_TOKEN_LENGTH ||
    !(
      t.refreshToken === undefined ||
      (typeof t.refreshToken === 'string' &&
        t.refreshToken.length > 0 &&
        t.refreshToken.length <= MAX_OAUTH_TOKEN_LENGTH)
    ) ||
    !(
      t.expiresAt === null ||
      t.expiresAt === undefined ||
      (typeof t.expiresAt === 'number' && Number.isFinite(t.expiresAt))
    ) ||
    !(
      t.scope === undefined ||
      (typeof t.scope === 'string' && t.scope.length <= 512)
    ) ||
    !(
      t.tokenType === undefined ||
      (typeof t.tokenType === 'string' && t.tokenType.length <= 64)
    )
  ) {
    return null;
  }
  return {
    accessToken: t.accessToken,
    ...(typeof t.refreshToken === 'string'
      ? { refreshToken: t.refreshToken }
      : {}),
    expiresAt: typeof t.expiresAt === 'number' ? t.expiresAt : null,
    ...(typeof t.scope === 'string' ? { scope: t.scope } : {}),
    ...(typeof t.tokenType === 'string' ? { tokenType: t.tokenType } : {}),
  };
}

export function createSecureOAuthTokenStore(
  providerId: OAuthProviderId,
): SecureOAuthTokenStore {
  const key = oauthTokenSecureKey(providerId);
  let knownPresent = false;
  return {
    async get(): Promise<SecureOAuthTokens | null> {
      let value: string | null;
      try {
        ({ value } = await secureStoreGet({ key }));
      } catch {
        // Keystore entry unreadable (damage/invalidated key): report
        // signed-out so status() is honest and reconnect recovers.
        knownPresent = false;
        return null;
      }
      const tokens = value === null ? null : parseStoredOAuthTokens(value);
      knownPresent = tokens !== null;
      return tokens;
    },
    async set(tokens: SecureOAuthTokens): Promise<void> {
      const valid = parseStoredOAuthTokens(JSON.stringify(tokens ?? null));
      if (!valid) {
        throw invalid('OAuth tokens must carry a non-empty access token.');
      }
      await secureStoreSet({ key, value: JSON.stringify(valid) });
      knownPresent = true;
    },
    async clear(): Promise<void> {
      await secureStoreDelete({ key });
      knownPresent = false;
    },
    toJSON(): { providerId: OAuthProviderId; hasTokens: boolean } {
      return { providerId, hasTokens: knownPresent };
    },
  };
}

// -- Pending OAuth attempt (PKCE verifier/state across process death) -------
//
// connect() keeps the verifier/state in memory, but Android may kill
// the app process while the system browser is in front. The pending
// attempt therefore also lives in the Keystore secure store (never
// localStorage, never logged), bound to one provider, with a short
// TTL, and is cleared on completion, failure, or expiry.

export interface PendingOAuthAttempt {
  providerId: OAuthProviderId;
  codeVerifier: string;
  state: string;
  /** Epoch ms when connect() started the attempt. */
  createdAt: number;
}

export const PENDING_OAUTH_SECURE_KEY = 'oauth.pending';
export const PENDING_OAUTH_TTL_MS = 10 * 60 * 1000;

export async function savePendingOAuthAttempt(
  attempt: PendingOAuthAttempt,
): Promise<void> {
  if (
    !attempt ||
    (attempt.providerId !== 'google-drive' && attempt.providerId !== 'dropbox') ||
    typeof attempt.codeVerifier !== 'string' ||
    attempt.codeVerifier.length < 43 ||
    attempt.codeVerifier.length > 128 ||
    typeof attempt.state !== 'string' ||
    attempt.state.length === 0 ||
    attempt.state.length > MAX_OAUTH_STATE_LENGTH ||
    typeof attempt.createdAt !== 'number' ||
    !Number.isFinite(attempt.createdAt)
  ) {
    throw invalid('Pending OAuth attempt is malformed.');
  }
  await secureStoreSet({
    key: PENDING_OAUTH_SECURE_KEY,
    value: JSON.stringify(attempt),
  });
}

/** Read + clear the pending attempt; null when absent/damaged/expired. */
export async function takePendingOAuthAttempt(
  now: number = Date.now(),
): Promise<PendingOAuthAttempt | null> {
  let value: string | null;
  try {
    ({ value } = await secureStoreGet({ key: PENDING_OAUTH_SECURE_KEY }));
  } catch {
    value = null;
  }
  await secureStoreDelete({ key: PENDING_OAUTH_SECURE_KEY }).catch(
    () => undefined,
  );
  if (value === null) return null;
  try {
    const parsed = JSON.parse(value) as Partial<PendingOAuthAttempt>;
    if (
      typeof parsed.providerId !== 'string' ||
      (parsed.providerId !== 'google-drive' && parsed.providerId !== 'dropbox') ||
      typeof parsed.codeVerifier !== 'string' ||
      parsed.codeVerifier.length < 43 ||
      parsed.codeVerifier.length > 128 ||
      typeof parsed.state !== 'string' ||
      parsed.state.length === 0 ||
      typeof parsed.createdAt !== 'number' ||
      !Number.isFinite(parsed.createdAt) ||
      now - parsed.createdAt > PENDING_OAUTH_TTL_MS ||
      parsed.createdAt > now + 60_000
    ) {
      return null;
    }
    return parsed as PendingOAuthAttempt;
  } catch {
    return null;
  }
}

export async function clearPendingOAuthAttempt(): Promise<void> {
  await secureStoreDelete({ key: PENDING_OAUTH_SECURE_KEY });
}

// -- Provider secrets (client secret / Firebase apiKey) ---------------------
//
// Values Jane enters that must never sit in localStorage: an OAuth
// client secret (only if his registered client type requires one) and
// the Firebase web apiKey. Both live in the Keystore secure store.

export type ProviderSecretId = OAuthProviderId | 'firebase';

export function providerSecretSecureKey(providerId: ProviderSecretId): string {
  return providerId === 'firebase'
    ? 'firebase.api-key'
    : `oauth.${providerId}.client-secret`;
}

export async function saveProviderSecret(
  providerId: ProviderSecretId,
  secret: string,
): Promise<void> {
  if (
    typeof secret !== 'string' ||
    secret.trim().length === 0 ||
    secret.length > 4096
  ) {
    throw invalid('Provider secret must be a non-empty string.');
  }
  await secureStoreSet({
    key: providerSecretSecureKey(providerId),
    value: secret.trim(),
  });
}

/** The stored secret, or null. Callers must never log or render it. */
export async function loadProviderSecret(
  providerId: ProviderSecretId,
): Promise<string | null> {
  try {
    const { value } = await secureStoreGet({
      key: providerSecretSecureKey(providerId),
    });
    return value && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export async function clearProviderSecret(
  providerId: ProviderSecretId,
): Promise<void> {
  await secureStoreDelete({ key: providerSecretSecureKey(providerId) });
}

// ---------------------------------------------------------------------------
// Argument parsing for the overloads
// ---------------------------------------------------------------------------

function assertOptionsObject(value: unknown, name: string): void {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new VersoPadBridgeError(`${name} options must be an object`, 'INVALID_ARGUMENT');
  }
}

function parseAnalyzeArgs(
  textOrOptions: string | ({ text: string } & AnalyzeTextOptions),
  maybeOptions?: AnalyzeTextOptions,
): { text: unknown; options: AnalyzeTextOptions } {
  if (typeof textOrOptions === 'string') {
    if (maybeOptions !== undefined) assertOptionsObject(maybeOptions, 'analyzeText');
    return { text: textOrOptions, options: maybeOptions ?? {} };
  }
  assertOptionsObject(textOrOptions, 'analyzeText');
  return { text: textOrOptions.text, options: textOrOptions };
}

function parseRhymeArgs(
  wordOrOptions: string | RhymeSearchOptions,
  maybeOptions?: Omit<RhymeSearchOptions, 'word'>,
): RhymeSearchOptions {
  if (typeof wordOrOptions === 'string') {
    if (maybeOptions !== undefined) assertOptionsObject(maybeOptions, 'rhymeSearch');
    return { word: wordOrOptions, ...(maybeOptions ?? {}) };
  }
  assertOptionsObject(wordOrOptions, 'rhymeSearch');
  return wordOrOptions;
}

interface ValidatedRhymeOptions {
  word: string;
  strictness: number;
  limit: number;
  minSyllables?: number;
  maxSyllables?: number;
  minLength?: number;
  maxLength?: number;
  overrides?: PronunciationOverrides;
}

function validateRhymeOptions(options: RhymeSearchOptions): ValidatedRhymeOptions {
  const valid: ValidatedRhymeOptions = {
    word: validateWord(options.word, 'word'),
    strictness: validateStrictness(options.strictness),
    limit: validateOptionalInt(options.limit, 'limit', 1, MAX_RHYME_LIMIT) ?? DEFAULT_RHYME_LIMIT,
    minSyllables: validateOptionalInt(
      options.minSyllables, 'minSyllables', 0, MAX_SYLLABLE_BOUND,
    ),
    maxSyllables: validateOptionalInt(
      options.maxSyllables, 'maxSyllables', 0, MAX_SYLLABLE_BOUND,
    ),
    minLength: validateOptionalInt(options.minLength, 'minLength', 1, MAX_WORD_LENGTH),
    maxLength: validateOptionalInt(options.maxLength, 'maxLength', 1, MAX_WORD_LENGTH),
    overrides: validateOverrides(options.overrides),
  };
  if (
    valid.minSyllables !== undefined &&
    valid.maxSyllables !== undefined &&
    valid.minSyllables > valid.maxSyllables
  ) {
    throw new VersoPadBridgeError(
      'minSyllables must be at most maxSyllables',
      'INVALID_ARGUMENT',
    );
  }
  if (
    valid.minLength !== undefined &&
    valid.maxLength !== undefined &&
    valid.minLength > valid.maxLength
  ) {
    throw new VersoPadBridgeError('minLength must be at most maxLength', 'INVALID_ARGUMENT');
  }
  // Drop undefined optionals so the plugin never sees null/absent confusion.
  return Object.fromEntries(
    Object.entries(valid).filter(([, value]) => value !== undefined),
  ) as unknown as ValidatedRhymeOptions;
}

// ---------------------------------------------------------------------------
// Validation (identical rules to the Kotlin plugin; lengths are UTF-16 code
// units on both sides — JS .length and Kotlin String.length)
// ---------------------------------------------------------------------------

function invalid(message: string): VersoPadBridgeError {
  return new VersoPadBridgeError(message, 'INVALID_ARGUMENT');
}

function validateId(id: unknown): string {
  if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID_LENGTH) {
    throw invalid('id must be a non-empty string');
  }
  return id;
}

function validateTitle(title: unknown): string {
  if (typeof title !== 'string') {
    throw invalid('title must be a string');
  }
  const trimmed = title.trim();
  if (trimmed.length > MAX_TITLE_LENGTH) {
    throw invalid(`title must be at most ${MAX_TITLE_LENGTH} characters`);
  }
  return trimmed;
}

function validateBodyJson(bodyJson: unknown): string {
  if (typeof bodyJson !== 'string') {
    throw invalid('bodyJson must be a string');
  }
  if (bodyJson.length > MAX_BODY_JSON_LENGTH) {
    throw invalid(`bodyJson must be at most ${MAX_BODY_JSON_LENGTH} characters`);
  }
  return bodyJson;
}

function validateBodyText(bodyText: unknown): string {
  if (typeof bodyText !== 'string') {
    throw invalid('bodyText must be a string');
  }
  if (bodyText.length > MAX_TEXT_LENGTH) {
    throw invalid(`bodyText must be at most ${MAX_TEXT_LENGTH} characters`);
  }
  return bodyText;
}

function validateText(text: unknown): string {
  if (typeof text !== 'string') {
    throw invalid('text must be a string');
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw invalid(`text must be at most ${MAX_TEXT_LENGTH} characters`);
  }
  return text;
}

/** Normalizes (trim + lowercase) and validates a document type. */
export function validateDocumentType(docType: unknown): DocumentType {
  if (typeof docType !== 'string') {
    throw invalid('docType must be a string');
  }
  const normalized = docType.trim().toLowerCase();
  if (!isDocumentType(normalized)) {
    throw invalid(`docType must be one of: ${DOCUMENT_TYPES.join(', ')}`);
  }
  return normalized;
}

const MUSICAL_KEY_PATTERN =
  /^[A-Ga-g][#b\u266F\u266D]?\s?(major|minor|maj|min|m|dorian|phrygian|lydian|mixolydian|aeolian|ionian|locrian)?$/i;
const TIME_SIGNATURE_PATTERN = /^(\d{1,2})\/(\d{1,2})$/;
const CRYPTO_VALUE_PATTERN = /^[A-Za-z0-9+/=_-]{8,256}$/;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

/**
 * Validates + normalizes document metadata (contract v3). `undefined`
 * means {} (create default). Known fields are strictly typed and sane:
 * bpm 20-400, musical key ("C# minor", "Bb", "Am"), timeSignature
 * "n/d" (d a power of two), goalWords int, tags (trimmed, empties
 * dropped, deduped, capped), folder (trimmed; empty drops the field),
 * private boolean, crypto exactly {salt, iv, iterations} with
 * base64-ish salt/iv and a capped iteration count. Unknown extension
 * keys are preserved but bounded generic JSON (e.g. screenplay
 * title-page entries): at most MAX_METADATA_KEYS keys per object,
 * strings/arrays/depth capped, and the whole serialized metadata at
 * most MAX_METADATA_JSON_LENGTH chars — metadata can never become a
 * second document body.
 * Mirrors validatedMetadata in VersoPadNativePlugin.kt.
 */
export function validateMetadata(metadata: unknown): DocumentMetadataV3 {
  if (metadata === undefined) return {};
  if (!isPlainObject(metadata)) {
    throw invalid('metadata must be an object');
  }
  const entries = Object.entries(metadata);
  if (entries.length > MAX_METADATA_KEYS) {
    throw invalid(`metadata must contain at most ${MAX_METADATA_KEYS} keys`);
  }
  const normalized: DocumentMetadataV3 = {};
  for (const [key, value] of entries) {
    if (key.length === 0 || key.length > MAX_METADATA_KEY_LENGTH || CONTROL_CHARS.test(key)) {
      throw invalid(
        `metadata keys must be 1 to ${MAX_METADATA_KEY_LENGTH} characters without control characters`,
      );
    }
    switch (key) {
      case 'bpm': {
        if (typeof value !== 'number' || !Number.isFinite(value) || value < MIN_BPM || value > MAX_BPM) {
          throw invalid(`metadata.bpm must be a number between ${MIN_BPM} and ${MAX_BPM}`);
        }
        normalized.bpm = value;
        break;
      }
      case 'key': {
        if (typeof value !== 'string') throw invalid('metadata.key must be a string');
        const musicalKey = value.trim();
        if (musicalKey.length > MAX_MUSICAL_KEY_LENGTH || !MUSICAL_KEY_PATTERN.test(musicalKey)) {
          throw invalid('metadata.key must be a musical key such as "C", "C# minor", or "Bb"');
        }
        normalized.key = musicalKey;
        break;
      }
      case 'timeSignature': {
        if (typeof value !== 'string') throw invalid('metadata.timeSignature must be a string');
        const timeSignature = value.trim();
        const match = TIME_SIGNATURE_PATTERN.exec(timeSignature);
        const numerator = match === null ? 0 : Number(match[1]);
        const denominator = match === null ? 0 : Number(match[2]);
        if (
          match === null ||
          numerator < 1 ||
          numerator > 32 ||
          ![1, 2, 4, 8, 16, 32].includes(denominator)
        ) {
          throw invalid('metadata.timeSignature must look like "4/4" or "6/8"');
        }
        normalized.timeSignature = timeSignature;
        break;
      }
      case 'goalWords': {
        if (
          typeof value !== 'number' ||
          !Number.isInteger(value) ||
          value < 0 ||
          value > MAX_GOAL_WORDS
        ) {
          throw invalid(`metadata.goalWords must be an integer between 0 and ${MAX_GOAL_WORDS}`);
        }
        normalized.goalWords = value;
        break;
      }
      case 'tags': {
        if (!Array.isArray(value) || value.length > MAX_TAGS) {
          throw invalid(`metadata.tags must be an array of at most ${MAX_TAGS} strings`);
        }
        const tags: string[] = [];
        for (const tag of value) {
          if (typeof tag !== 'string') throw invalid('metadata.tags must contain only strings');
          const trimmed = tag.trim();
          if (trimmed.length > MAX_TAG_LENGTH || CONTROL_CHARS.test(trimmed)) {
            throw invalid(`metadata.tags entries must be at most ${MAX_TAG_LENGTH} characters`);
          }
          if (trimmed.length > 0 && !tags.includes(trimmed)) tags.push(trimmed);
        }
        normalized.tags = tags;
        break;
      }
      case 'folder': {
        if (typeof value !== 'string') throw invalid('metadata.folder must be a string');
        const folder = value.trim();
        if (folder.length > MAX_FOLDER_LENGTH || CONTROL_CHARS.test(folder)) {
          throw invalid(`metadata.folder must be at most ${MAX_FOLDER_LENGTH} characters`);
        }
        if (folder.length > 0) normalized.folder = folder;
        break;
      }
      case 'private': {
        if (typeof value !== 'boolean') throw invalid('metadata.private must be a boolean');
        normalized.private = value;
        break;
      }
      case 'crypto': {
        normalized.crypto = validateCryptoMetadata(value);
        break;
      }
      default: {
        normalized[key] = validateMetadataExtension(value, `metadata.${key}`, 1);
      }
    }
  }
  if (JSON.stringify(normalized).length > MAX_METADATA_JSON_LENGTH) {
    throw invalid(`metadata must serialize to at most ${MAX_METADATA_JSON_LENGTH} characters`);
  }
  return normalized;
}

function validateCryptoMetadata(
  value: unknown,
): { salt: string; iv: string; iterations: number } {
  if (!isPlainObject(value)) {
    throw invalid('metadata.crypto must be an object {salt, iv, iterations}');
  }
  for (const key of Object.keys(value)) {
    if (key !== 'salt' && key !== 'iv' && key !== 'iterations') {
      throw invalid(`metadata.crypto has unknown key "${key}"`);
    }
  }
  const { salt, iv, iterations } = value;
  if (typeof salt !== 'string' || !CRYPTO_VALUE_PATTERN.test(salt)) {
    throw invalid('metadata.crypto.salt must be a base64 string of 8 to 256 characters');
  }
  if (typeof iv !== 'string' || !CRYPTO_VALUE_PATTERN.test(iv)) {
    throw invalid('metadata.crypto.iv must be a base64 string of 8 to 256 characters');
  }
  if (
    typeof iterations !== 'number' ||
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_CRYPTO_ITERATIONS
  ) {
    throw invalid(
      `metadata.crypto.iterations must be an integer between 1 and ${MAX_CRYPTO_ITERATIONS}`,
    );
  }
  return { salt, iv, iterations };
}

/**
 * Bounded generic JSON for unknown metadata keys: scalars, arrays, and
 * objects up to MAX_METADATA_DEPTH container levels, each level capped.
 * Returns a deep copy so callers cannot mutate stored metadata.
 */
function validateMetadataExtension(value: unknown, field: string, depth: number): unknown {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw invalid(`${field} must be a finite number`);
    return value;
  }
  if (typeof value === 'string') {
    if (value.length > MAX_METADATA_STRING_LENGTH) {
      throw invalid(`${field} must be at most ${MAX_METADATA_STRING_LENGTH} characters`);
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (depth > MAX_METADATA_DEPTH) throw invalid(`${field} is nested too deeply`);
    if (value.length > MAX_METADATA_ARRAY_LENGTH) {
      throw invalid(`${field} must contain at most ${MAX_METADATA_ARRAY_LENGTH} entries`);
    }
    return value.map((item, index) =>
      validateMetadataExtension(item, `${field}[${index}]`, depth + 1),
    );
  }
  if (isPlainObject(value)) {
    if (depth > MAX_METADATA_DEPTH) throw invalid(`${field} is nested too deeply`);
    const entries = Object.entries(value);
    if (entries.length > MAX_METADATA_KEYS) {
      throw invalid(`${field} must contain at most ${MAX_METADATA_KEYS} keys`);
    }
    const copy: Record<string, unknown> = {};
    for (const [key, nested] of entries) {
      if (key.length === 0 || key.length > MAX_METADATA_KEY_LENGTH || CONTROL_CHARS.test(key)) {
        throw invalid(`${field} keys must be 1 to ${MAX_METADATA_KEY_LENGTH} characters`);
      }
      copy[key] = validateMetadataExtension(nested, `${field}.${key}`, depth + 1);
    }
    return copy;
  }
  throw invalid(`${field} must be a string, number, boolean, null, array, or object`);
}

function validateStrictness(strictness: unknown): number {
  if (strictness === undefined) return DEFAULT_STRICTNESS;
  if (typeof strictness !== 'number' || !Number.isFinite(strictness)) {
    throw invalid('strictness must be a number');
  }
  if (strictness < 0 || strictness > 1) {
    throw invalid('strictness must be between 0 and 1');
  }
  return strictness;
}

function validateOptionalInt(
  value: unknown,
  field: string,
  min: number,
  max: number,
): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw invalid(`${field} must be an integer between ${min} and ${max}`);
  }
  return value;
}

const WORD_PATTERN_STRICT = /^[a-z]+('[a-z]+)*$/;

/**
 * Normalizes a word for overrides/saved words/rhyme queries: trimmed,
 * lowercased, letters with internal apostrophes only ("don't" is a word;
 * "'tis", "well-known", and "abc123" are not). Mirrors the Kotlin plugin.
 */
export function validateWord(word: unknown, field = 'word'): string {
  if (typeof word !== 'string') {
    throw invalid(`${field} must be a string`);
  }
  const normalized = word.trim().toLowerCase();
  if (normalized.length > MAX_WORD_LENGTH || !WORD_PATTERN_STRICT.test(normalized)) {
    throw invalid(
      `${field} must be a single word (letters and internal apostrophes, ` +
        `at most ${MAX_WORD_LENGTH} characters)`,
    );
  }
  return normalized;
}

export const ARPABET_VOWELS: readonly string[] = [
  'AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY',
  'IH', 'IY', 'OW', 'OY', 'UH', 'UW',
];
export const ARPABET_CONSONANTS: readonly string[] = [
  'B', 'CH', 'D', 'DH', 'F', 'G', 'HH', 'JH', 'K', 'L', 'M', 'N',
  'NG', 'P', 'R', 'S', 'SH', 'T', 'TH', 'V', 'W', 'Y', 'Z', 'ZH',
];
const ARPABET_VOWEL_SET = new Set(ARPABET_VOWELS);
const ARPABET_CONSONANT_SET = new Set(ARPABET_CONSONANTS);

/**
 * Normalizes an ARPABET pronunciation: uppercased, single-spaced tokens,
 * each a known phoneme; stress digits 0/1/2 allowed on vowels only; at
 * least one vowel (a syllable) required. Mirrors the Kotlin plugin and
 * the C++ parsePronunciation rule.
 */
export function validatePhonemes(phonemes: unknown, field = 'phonemes'): string {
  if (typeof phonemes !== 'string') {
    throw invalid(`${field} must be a string`);
  }
  const tokens = phonemes.trim().toUpperCase().split(/\s+/).filter((t) => t.length > 0);
  if (tokens.length === 0 || tokens.length > MAX_PHONEME_TOKENS) {
    throw invalid(`${field} must contain 1 to ${MAX_PHONEME_TOKENS} ARPABET phonemes`);
  }
  let vowels = 0;
  for (const token of tokens) {
    const last = token[token.length - 1];
    const hasDigit = last >= '0' && last <= '9';
    const base = hasDigit ? token.slice(0, -1) : token;
    if (ARPABET_VOWEL_SET.has(base)) {
      if (hasDigit && (last < '0' || last > '2')) {
        throw invalid(`${field} has invalid stress in "${token}"`);
      }
      vowels += 1;
    } else if (ARPABET_CONSONANT_SET.has(base)) {
      if (hasDigit) {
        throw invalid(`${field} consonant "${token}" must not carry a stress digit`);
      }
    } else {
      throw invalid(`${field} has unknown ARPABET phoneme "${token}"`);
    }
  }
  if (vowels === 0) {
    throw invalid(`${field} must contain at least one vowel phoneme`);
  }
  return tokens.join(' ');
}

/** True iff `phonemes` is a valid ARPABET pronunciation (no throw). */
export function isValidPhonemes(phonemes: unknown): boolean {
  try {
    validatePhonemes(phonemes);
    return true;
  } catch {
    return false;
  }
}

function validateOverrides(
  overrides: unknown,
): PronunciationOverrides | undefined {
  if (overrides === undefined) return undefined;
  if (overrides === null || typeof overrides !== 'object' || Array.isArray(overrides)) {
    throw invalid('overrides must be an object of word to phonemes');
  }
  const entries = Object.entries(overrides as Record<string, unknown>);
  if (entries.length > MAX_OVERRIDES) {
    throw invalid(`overrides must contain at most ${MAX_OVERRIDES} entries`);
  }
  const normalized: PronunciationOverrides = {};
  for (const [rawWord, phonemes] of entries) {
    const word = validateWord(rawWord, 'overrides key');
    if (word in normalized) {
      throw invalid(`overrides contains duplicate word "${word}"`);
    }
    normalized[word] = validatePhonemes(phonemes, `overrides["${rawWord}"]`);
  }
  return sortedOverrides(normalized);
}

function sortedOverrides(overrides: PronunciationOverrides): PronunciationOverrides {
  return Object.fromEntries(
    Object.entries(overrides).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}

function validateFilename(filename: unknown): string {
  if (typeof filename !== 'string') {
    throw invalid('filename must be a string');
  }
  const trimmed = filename.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MAX_FILENAME_LENGTH ||
    trimmed === '.' ||
    trimmed === '..' ||
    /[/\\\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    throw invalid(
      `filename must be a plain file name of at most ${MAX_FILENAME_LENGTH} characters`,
    );
  }
  return trimmed;
}

const MIME_PATTERN =
  /^[a-z0-9!#$&^_.+\-]+\/[a-z0-9!#$&^_.+\-]+(\s*;\s*[a-z0-9!#$&^_.+\-]+=[a-z0-9!#$&^_.+\-]+)*$/;

/** Returns the base MIME type (parameters validated, then stripped). */
function validateMimeType(mimeType: unknown): string {
  if (typeof mimeType !== 'string') {
    throw invalid('mimeType must be a string');
  }
  const normalized = mimeType.trim().toLowerCase();
  if (!MIME_PATTERN.test(normalized)) {
    throw invalid('mimeType must be a valid MIME type');
  }
  return normalized.split(';')[0].trim();
}

function validateShareText(text: unknown): string {
  if (typeof text !== 'string') {
    throw invalid('text must be a string');
  }
  if (text.length > MAX_SHARE_TEXT_LENGTH) {
    throw invalid(`text must be at most ${MAX_SHARE_TEXT_LENGTH} characters`);
  }
  return text;
}

export interface ValidatedShareFile {
  filename: string;
  mimeType: string;
  base64: string;
  bytes: Uint8Array;
}

/** Validates shareFile input and decodes the payload (exported for tests). */
export function validateShareFileOptions(
  input: ShareFileOptions,
): ValidatedShareFile {
  return {
    filename: validateFilename(input.filename),
    mimeType: validateMimeType(input.mimeType),
    base64: typeof input.base64 === 'string' ? input.base64 : '',
    bytes: decodeShareFileBase64(input.base64),
  };
}

const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;
const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Strict canonical-base64 decode: length a multiple of 4, standard
 * alphabet, padding only as a final "=" or "==", decoded size capped at
 * maxBytes (checked before decoding). Empty string decodes to empty.
 * Mirrors the Kotlin plugin (java.util.Base64 strict decoder + caps).
 */
function decodeCanonicalBase64(
  base64: unknown,
  maxBytes: number,
  field: string,
): Uint8Array {
  if (typeof base64 !== 'string') {
    throw invalid(`${field} must be a string`);
  }
  if (base64.length > Math.ceil(maxBytes / 3) * 4) {
    throw invalid(`${field} must decode to at most ${maxBytes} bytes`);
  }
  if (base64.length % 4 !== 0 || !BASE64_PATTERN.test(base64)) {
    throw invalid(`${field} must be canonical padded base64`);
  }
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const decodedLength = (base64.length / 4) * 3 - padding;
  if (decodedLength < 0 || decodedLength > maxBytes) {
    throw invalid(`${field} must decode to at most ${maxBytes} bytes`);
  }
  const bytes = new Uint8Array(decodedLength);
  let out = 0;
  for (let i = 0; i < base64.length; i += 4) {
    const a = BASE64_ALPHABET.indexOf(base64[i]);
    const b = BASE64_ALPHABET.indexOf(base64[i + 1]);
    const c = base64[i + 2] === '=' ? 0 : BASE64_ALPHABET.indexOf(base64[i + 2]);
    const d = base64[i + 3] === '=' ? 0 : BASE64_ALPHABET.indexOf(base64[i + 3]);
    if (a < 0 || b < 0 || c < 0 || d < 0) {
      throw invalid(`${field} must be canonical padded base64`);
    }
    const triple = (a << 18) | (b << 12) | (c << 6) | d;
    if (out < decodedLength) bytes[out++] = (triple >> 16) & 0xff;
    if (out < decodedLength) bytes[out++] = (triple >> 8) & 0xff;
    if (out < decodedLength) bytes[out++] = triple & 0xff;
  }
  return bytes;
}

/** Canonical padded base64 encode (response bodies, web fallback). */
function encodeCanonicalBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += BASE64_ALPHABET[(triple >> 18) & 0x3f];
    out += BASE64_ALPHABET[(triple >> 12) & 0x3f];
    out += i + 1 < bytes.length ? BASE64_ALPHABET[(triple >> 6) & 0x3f] : '=';
    out += i + 2 < bytes.length ? BASE64_ALPHABET[triple & 0x3f] : '=';
  }
  return out;
}

/**
 * shareFile payload decode: canonical padded base64 capped at
 * MAX_SHARE_FILE_BYTES. Empty string decodes to an empty file.
 */
export function decodeShareFileBase64(base64: unknown): Uint8Array {
  return decodeCanonicalBase64(base64, MAX_SHARE_FILE_BYTES, 'base64');
}

// ---------------------------------------------------------------------------
// Secure store + HTTP validation (C2; mirrored in the Kotlin plugin)
// ---------------------------------------------------------------------------

export function validateSecureStoreKey(key: unknown): string {
  if (typeof key !== 'string' || !SECURE_STORE_KEY_PATTERN.test(key)) {
    throw invalid(
      `key must match ${SECURE_STORE_KEY_PATTERN.source} ` +
        `(at most ${MAX_SECURE_STORE_KEY_LENGTH} characters)`,
    );
  }
  return key;
}

export function validateSecureStoreValue(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw invalid('value must be a non-empty string');
  }
  if (value.length > MAX_SECURE_STORE_VALUE_LENGTH) {
    throw invalid(
      `value must be at most ${MAX_SECURE_STORE_VALUE_LENGTH} characters`,
    );
  }
  return value;
}

function isLocalhostHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

/**
 * Validate + normalize an httpRequest URL. HTTPS required; HTTP only
 * for localhost. Embedded credentials are rejected so secrets can
 * never leak through a URL into logs or state. The fragment is dropped
 * (fragments are never sent over HTTP).
 */
export function validateHttpUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0 || rawUrl.length > MAX_HTTP_URL_LENGTH) {
    throw invalid(`url must be a string of at most ${MAX_HTTP_URL_LENGTH} characters`);
  }
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw invalid('url must be a valid absolute URL');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw invalid('url must use https (http is allowed only for localhost)');
  }
  if (url.protocol === 'http:' && !isLocalhostHost(url.hostname)) {
    throw new VersoPadBridgeError(
      'Refusing plain HTTP to a non-localhost server; use HTTPS so ' +
        'credentials and tokens are not readable on the path.',
      'INSECURE_URL',
    );
  }
  if (url.username !== '' || url.password !== '') {
    throw invalid('url must not contain embedded credentials');
  }
  if (url.hostname === '') throw invalid('url must contain a host');
  url.hash = '';
  return url.href;
}

const HTTP_HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Hop-by-hop / framing headers the transport owns; callers must not set them. */
const FORBIDDEN_HTTP_HEADERS: ReadonlySet<string> = new Set([
  'host', 'content-length', 'connection', 'transfer-encoding', 'te',
  'trailer', 'upgrade', 'proxy-authorization', 'proxy-connection',
  'keep-alive', 'expect',
]);

export function validateHttpHeaders(
  headers: unknown,
): Record<string, string> {
  if (headers === undefined) return {};
  if (headers === null || typeof headers !== 'object' || Array.isArray(headers)) {
    throw invalid('headers must be an object of string values');
  }
  const entries = Object.entries(headers as Record<string, unknown>);
  if (entries.length > MAX_HTTP_HEADERS) {
    throw invalid(`at most ${MAX_HTTP_HEADERS} headers can be sent`);
  }
  const valid: Record<string, string> = {};
  for (const [name, value] of entries) {
    if (
      name.length === 0 ||
      name.length > MAX_HTTP_HEADER_NAME_LENGTH ||
      !HTTP_HEADER_NAME_PATTERN.test(name)
    ) {
      throw invalid(`invalid header name: ${JSON.stringify(name.slice(0, 64))}`);
    }
    if (FORBIDDEN_HTTP_HEADERS.has(name.toLowerCase())) {
      throw invalid(`header ${name} is managed by the transport and must not be set`);
    }
    if (
      typeof value !== 'string' ||
      value.length > MAX_HTTP_HEADER_VALUE_LENGTH ||
      /[\u0000-\u001F\u007F]/.test(value)
    ) {
      throw invalid(
        `header ${name} must be a string of at most ` +
          `${MAX_HTTP_HEADER_VALUE_LENGTH} characters without control characters`,
      );
    }
    valid[name] = value;
  }
  return valid;
}

export interface ValidatedHttpRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  bodyText?: string;
  bodyBase64?: string;
  /** Decoded body bytes for the web fallback; native re-derives them. */
  bodyBytes?: Uint8Array;
  timeoutMs: number;
}

/** Validates httpRequest input (exported for tests / pre-flight). */
export function validateHttpRequestOptions(
  options: HttpRequestOptions,
): ValidatedHttpRequest {
  const url = validateHttpUrl(options.url);
  if (typeof options.method !== 'string') throw invalid('method must be a string');
  const method = options.method.trim().toUpperCase();
  if (!HTTP_METHODS.includes(method)) {
    throw invalid(`method must be one of ${HTTP_METHODS.join(', ')}`);
  }
  const headers = validateHttpHeaders(options.headers);
  const hasText = options.bodyText !== undefined;
  const hasBase64 = options.bodyBase64 !== undefined;
  if (hasText && hasBase64) {
    throw invalid('bodyText and bodyBase64 are mutually exclusive');
  }
  if ((method === 'GET' || method === 'HEAD') && (hasText || hasBase64)) {
    throw invalid(`${method} requests must not carry a body`);
  }
  let bodyBytes: Uint8Array | undefined;
  if (hasText) {
    if (typeof options.bodyText !== 'string') throw invalid('bodyText must be a string');
    bodyBytes = new TextEncoder().encode(options.bodyText);
    if (bodyBytes.length > MAX_HTTP_REQUEST_BYTES) {
      throw invalid(`bodyText must encode to at most ${MAX_HTTP_REQUEST_BYTES} bytes`);
    }
  } else if (hasBase64) {
    bodyBytes = decodeCanonicalBase64(
      options.bodyBase64,
      MAX_HTTP_REQUEST_BYTES,
      'bodyBase64',
    );
  }
  let timeoutMs = DEFAULT_HTTP_TIMEOUT_MS;
  if (options.timeoutMs !== undefined) {
    if (
      typeof options.timeoutMs !== 'number' ||
      !Number.isInteger(options.timeoutMs) ||
      options.timeoutMs < MIN_HTTP_TIMEOUT_MS ||
      options.timeoutMs > MAX_HTTP_TIMEOUT_MS
    ) {
      throw invalid(
        `timeoutMs must be an integer between ${MIN_HTTP_TIMEOUT_MS} and ${MAX_HTTP_TIMEOUT_MS}`,
      );
    }
    timeoutMs = options.timeoutMs;
  }
  return {
    url,
    method,
    headers,
    ...(hasText ? { bodyText: options.bodyText as string } : {}),
    ...(hasBase64 ? { bodyBase64: options.bodyBase64 as string } : {}),
    ...(bodyBytes !== undefined ? { bodyBytes } : {}),
    timeoutMs,
  };
}

// ---------------------------------------------------------------------------
// Native response shape checks (trust nothing across the bridge)
// ---------------------------------------------------------------------------

function malformed(what: string): VersoPadBridgeError {
  return new VersoPadBridgeError(
    `Native plugin returned a malformed ${what}`,
    'INVALID_RESPONSE',
  );
}

function assertDocument(value: unknown): VersoDocumentV3 {
  const doc = value as Partial<VersoDocumentV3> | null;
  if (
    doc === null ||
    typeof doc !== 'object' ||
    doc.schemaVersion !== SCHEMA_VERSION ||
    typeof doc.id !== 'string' ||
    typeof doc.title !== 'string' ||
    typeof doc.bodyJson !== 'string' ||
    typeof doc.bodyText !== 'string' ||
    typeof doc.createdAt !== 'number' ||
    typeof doc.updatedAt !== 'number'
  ) {
    throw malformed('document');
  }
  // Pre-v3 payloads (no docType/metadata) default to song/{}; present
  // values must validate or the whole response is malformed.
  let docType: DocumentType;
  let metadata: DocumentMetadataV3;
  try {
    docType = doc.docType === undefined ? DEFAULT_DOC_TYPE : validateDocumentType(doc.docType);
    metadata = validateMetadata(doc.metadata);
  } catch {
    throw malformed('document');
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    id: doc.id,
    title: doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    docType,
    metadata,
  };
}

function assertSummary(value: unknown): DocumentSummaryV3 {
  const summary = value as Partial<DocumentSummaryV3> | null;
  if (
    summary === null ||
    typeof summary !== 'object' ||
    typeof summary.id !== 'string' ||
    typeof summary.title !== 'string' ||
    typeof summary.updatedAt !== 'number' ||
    typeof summary.wordCount !== 'number'
  ) {
    throw malformed('document summary');
  }
  let docType: DocumentType;
  let metadata: DocumentMetadataV3;
  try {
    docType =
      summary.docType === undefined ? DEFAULT_DOC_TYPE : validateDocumentType(summary.docType);
    metadata = validateMetadata(summary.metadata);
  } catch {
    throw malformed('document summary');
  }
  return {
    id: summary.id,
    title: summary.title,
    updatedAt: summary.updatedAt,
    wordCount: summary.wordCount,
    docType,
    metadata,
  };
}

const RHYME_KINDS: readonly string[] = [
  'perfect', 'multisyllabic', 'slant', 'assonance', 'none',
];

function assertAnalysis(value: unknown): TextAnalysis {
  const analysis = value as Partial<TextAnalysis> | null;
  if (
    analysis === null ||
    typeof analysis !== 'object' ||
    analysis.schemaVersion !== ANALYSIS_SCHEMA_VERSION ||
    typeof analysis.dictionaryLoaded !== 'boolean' ||
    typeof analysis.lineCount !== 'number' ||
    typeof analysis.wordCount !== 'number' ||
    typeof analysis.charCount !== 'number' ||
    typeof analysis.totalSyllables !== 'number' ||
    typeof analysis.rhymeGroupCount !== 'number' ||
    !Array.isArray(analysis.lines) ||
    analysis.lines.some(
      (line: Partial<LineAnalysis> | null) =>
        line === null ||
        typeof line !== 'object' ||
        typeof line.index !== 'number' ||
        typeof line.text !== 'string' ||
        typeof line.wordCount !== 'number' ||
        typeof line.syllables !== 'number' ||
        typeof line.endWord !== 'string' ||
        typeof line.stress !== 'string' ||
        typeof line.estimated !== 'boolean' ||
        typeof line.rhymeGroup !== 'number' ||
        typeof line.rhymeKind !== 'string' ||
        !RHYME_KINDS.includes(line.rhymeKind),
    )
  ) {
    throw malformed('analysis');
  }
  return analysis as TextAnalysis;
}

function assertRhymeResult(value: unknown): RhymeSearchResult {
  const result = value as Partial<RhymeSearchResult> | null;
  if (
    result === null ||
    typeof result !== 'object' ||
    typeof result.dictionaryLoaded !== 'boolean' ||
    !Array.isArray(result.results) ||
    result.results.some(
      (candidate: Partial<RhymeCandidate> | null) =>
        candidate === null ||
        typeof candidate !== 'object' ||
        typeof candidate.word !== 'string' ||
        typeof candidate.syllables !== 'number' ||
        typeof candidate.stress !== 'string' ||
        typeof candidate.score !== 'number' ||
        typeof candidate.kind !== 'string' ||
        !RHYME_KINDS.includes(candidate.kind) ||
        (candidate.kind as string) === 'none',
    )
  ) {
    throw malformed('rhymeSearch result');
  }
  return result as RhymeSearchResult;
}

function assertOverrides(value: unknown): PronunciationOverrides {
  try {
    const overrides = validateOverrides(value);
    if (overrides === undefined) throw malformed('overrides');
    return overrides;
  } catch (error) {
    if (error instanceof VersoPadBridgeError && error.code === 'INVALID_RESPONSE') {
      throw error;
    }
    throw malformed('overrides');
  }
}

function assertWords(value: unknown): string[] {
  if (!Array.isArray(value)) throw malformed('words');
  try {
    return value.map((word) => validateWord(word, 'word'));
  } catch {
    throw malformed('words');
  }
}

function assertPickResult(value: unknown): PickTextFileResult {
  const result = value as Partial<PickTextFileResult> | null;
  if (result === null || typeof result !== 'object') {
    throw malformed('pickTextFile result');
  }
  if (result.cancelled === true) return { cancelled: true };
  if (
    result.cancelled === false &&
    typeof (result as { name?: unknown }).name === 'string' &&
    typeof (result as { text?: unknown }).text === 'string'
  ) {
    const picked = result as { name: string; text: string };
    return { cancelled: false, name: picked.name, text: picked.text };
  }
  throw malformed('pickTextFile result');
}

function assertHttpResponse(value: unknown): HttpResponseResult {
  const result = value as Partial<HttpResponseResult> | null;
  if (
    result === null ||
    typeof result !== 'object' ||
    typeof result.status !== 'number' ||
    !Number.isInteger(result.status) ||
    result.status < 100 ||
    result.status > 599 ||
    typeof result.bodyText !== 'string' ||
    result.bodyText.length > MAX_HTTP_RESPONSE_BYTES ||
    result.headers === null ||
    typeof result.headers !== 'object' ||
    Array.isArray(result.headers)
  ) {
    throw malformed('httpRequest result');
  }
  const headers: Record<string, string> = {};
  for (const [name, headerValue] of Object.entries(result.headers)) {
    if (typeof headerValue !== 'string') throw malformed('httpRequest result');
    headers[name.toLowerCase()] = headerValue;
  }
  const response: HttpResponseResult = {
    status: result.status,
    headers,
    bodyText: result.bodyText,
  };
  if (result.bodyBase64 !== undefined) {
    try {
      decodeCanonicalBase64(result.bodyBase64, MAX_HTTP_RESPONSE_BYTES, 'bodyBase64');
    } catch {
      throw malformed('httpRequest result');
    }
    response.bodyBase64 = result.bodyBase64;
  }
  return response;
}

// ---------------------------------------------------------------------------
// Word counting + syllable heuristic (contract definitions, exact)
// ---------------------------------------------------------------------------

const WORD_PATTERN = /[A-Za-z']+/g;
const HAS_LETTER = /[A-Za-z]/;

/** Words in `text`: maximal runs of [A-Za-z'] containing at least one letter. */
export function extractWords(text: string): string[] {
  const runs = text.match(WORD_PATTERN);
  if (runs === null) return [];
  return runs.filter((run) => HAS_LETTER.test(run));
}

/** Contract word count; matches DocumentStore.countWords in Kotlin. */
export function countWords(text: string): number {
  return extractWords(text).length;
}

/**
 * Word normalization for dictionary/override lookup and endWord:
 * lowercase, strip leading/trailing apostrophes (internal apostrophes
 * kept, so "don't" stays "don't"). Matches the C++ normalizeWord.
 */
export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/^'+|'+$/g, '');
}

/**
 * Estimated syllables for one word — the contract heuristic, implemented
 * exactly as specified in docs/CONTRACT.md (same algorithm as the C++ core
 * and Python reference; results must be identical).
 */
export function estimateSyllables(word: string): number {
  const letters = word.toLowerCase().replace(/[^a-z]/g, '');
  if (letters.length === 0) return 0;
  if (letters.length <= 3) return 1;

  // 1. Count vowel groups: maximal runs of [aeiouy].
  let syllables = 0;
  let inVowelGroup = false;
  for (const ch of letters) {
    const isVowel = ch === 'a' || ch === 'e' || ch === 'i' || ch === 'o' || ch === 'u' || ch === 'y';
    if (isVowel && !inVowelGroup) syllables += 1;
    inVowelGroup = isVowel;
  }

  // 2. Silent e, except consonant + "le" ("table", "able" keep theirs).
  if (letters.endsWith('e') && !/[^aeiouy]le$/.test(letters)) {
    syllables -= 1;
  }
  // 3. "-ed" after anything but t/d is silent ("walked" vs "wanted").
  if (letters.endsWith('ed')) {
    const before = letters[letters.length - 3];
    if (before !== 't' && before !== 'd') syllables -= 1;
  }
  // 4. "-es" is silent except after s/x/z or in "ches"/"shes"
  //    ("makes" vs "boxes", "watches").
  if (letters.endsWith('es')) {
    const before = letters[letters.length - 3];
    const pronounced =
      before === 's' ||
      before === 'x' ||
      before === 'z' ||
      letters.endsWith('ches') ||
      letters.endsWith('shes');
    if (!pronounced) syllables -= 1;
  }

  // 5. Minimum 1.
  return Math.max(1, syllables);
}

/** Syllables + stress digits for a validated ARPABET pronunciation. */
function pronunciationSyllablesAndStress(phonemes: string): {
  syllables: number;
  stress: string;
} {
  let syllables = 0;
  let stress = '';
  for (const token of phonemes.split(' ')) {
    const last = token[token.length - 1];
    const hasDigit = last >= '0' && last <= '9';
    const base = hasDigit ? token.slice(0, -1) : token;
    if (ARPABET_VOWEL_SET.has(base)) {
      syllables += 1;
      stress += hasDigit ? last : '0';
    }
  }
  return { syllables, stress };
}

/**
 * Full contract v2 analysis in TypeScript (browser-dev path for
 * analyzeText). There is no dictionary in the browser, so this is the
 * honest heuristic shape: dictionaryLoaded:false, rhymeGroup:-1 and
 * rhymeKind:"none" on every line, estimated:true on any line with a word
 * that has no pronunciation override. Override words use their ARPABET
 * syllable count/stress exactly as the native core would. `stress` is
 * one digit per syllable for the whole line, words in order (unknown
 * words contribute 0s), matching the C++ core. Lines split on \n; a
 * trailing \n does not create an extra empty line; empty text is 0 lines
 * with all counts 0. charCount is Unicode code points.
 */
export function analyzeTextLocal(
  text: string,
  options?: AnalyzeTextOptions,
): TextAnalysis {
  const validText = validateText(text);
  if (options !== undefined) assertOptionsObject(options, 'analyzeText');
  validateStrictness(options?.strictness); // validated; no groups to gate
  const overrides =
    validateOverrides(options?.overrides) ?? readLocalOverrides();

  if (validText.length === 0) {
    return {
      schemaVersion: ANALYSIS_SCHEMA_VERSION,
      dictionaryLoaded: false,
      lineCount: 0,
      wordCount: 0,
      charCount: 0,
      totalSyllables: 0,
      rhymeGroupCount: 0,
      lines: [],
    };
  }

  const rawLines = validText.split('\n');
  if (validText.endsWith('\n')) rawLines.pop();

  let wordCount = 0;
  let totalSyllables = 0;
  const lines: LineAnalysis[] = rawLines.map((lineText, index) => {
    const words = extractWords(lineText);
    let syllables = 0;
    let stress = '';
    let estimated = false;
    for (const word of words) {
      const override = overrides[normalizeWord(word)];
      if (override !== undefined) {
        const known = pronunciationSyllablesAndStress(override);
        syllables += known.syllables;
        stress += known.stress;
      } else {
        const estimatedSyllables = estimateSyllables(word);
        syllables += estimatedSyllables;
        stress += '0'.repeat(estimatedSyllables);
        estimated = true;
      }
    }
    wordCount += words.length;
    totalSyllables += syllables;
    return {
      index,
      text: lineText,
      wordCount: words.length,
      syllables,
      endWord: words.length === 0 ? '' : normalizeWord(words[words.length - 1]),
      stress,
      estimated,
      rhymeGroup: -1,
      rhymeKind: 'none' as const,
    };
  });

  return {
    schemaVersion: ANALYSIS_SCHEMA_VERSION,
    dictionaryLoaded: false,
    lineCount: lines.length,
    wordCount,
    charCount: [...validText].length,
    totalSyllables,
    rhymeGroupCount: 0,
    lines,
  };
}

// ---------------------------------------------------------------------------
// Browser HTTP fallback (C2): fetch with native-identical rules
// ---------------------------------------------------------------------------

interface FetchResponseLike {
  status: number;
  type?: string;
  headers: { forEach(callback: (value: string, name: string) => void): void };
  arrayBuffer(): Promise<ArrayBuffer>;
}

type FetchFunctionLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body?: Uint8Array;
    redirect: 'manual';
    signal?: AbortSignal;
  },
) => Promise<FetchResponseLike>;

function networkError(): VersoPadBridgeError {
  // Deliberately generic: transport errors must not embed the URL,
  // host, or headers (credentials travel in Authorization).
  return new VersoPadBridgeError(
    'Network request failed. Check the server address and connection.',
    'NETWORK_ERROR',
  );
}

/**
 * Decode a response body: strict UTF-8 when possible; otherwise a
 * lossy bodyText plus the exact bytes as bodyBase64.
 */
function decodeHttpResponseBody(bytes: Uint8Array): {
  bodyText: string;
  bodyBase64?: string;
} {
  try {
    return {
      bodyText: new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    };
  } catch {
    return {
      bodyText: new TextDecoder('utf-8').decode(bytes),
      bodyBase64: encodeCanonicalBase64(bytes),
    };
  }
}

/**
 * Web fallback for httpRequest. Same validation (already done by the
 * caller), same redirect policy as the Kotlin client: manual follows,
 * Authorization/Cookie stripped cross-host, https->http refused,
 * 301/302/303 rewrite to GET without body. Browser CORS still applies
 * here — that is exactly what the native transport exists to avoid on
 * device. An opaque redirect (status 0, browser manual mode) cannot
 * be inspected, so it rejects NETWORK_ERROR rather than guessing.
 */
async function httpRequestLocal(
  request: ValidatedHttpRequest,
): Promise<HttpResponseResult> {
  const fetchFn = (globalThis as { fetch?: unknown }).fetch as
    | FetchFunctionLike
    | undefined;
  if (typeof fetchFn !== 'function') throw networkError();

  const deadline = Date.now() + request.timeoutMs;
  let url = request.url;
  let method = request.method;
  let headers = { ...request.headers };
  let bodyBytes = request.bodyBytes;

  for (let hop = 0; ; hop++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw networkError();
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer =
      controller !== null && typeof setTimeout === 'function'
        ? setTimeout(() => controller.abort(), remaining)
        : null;
    let response: FetchResponseLike;
    try {
      response = await fetchFn(url, {
        method,
        headers,
        ...(bodyBytes !== undefined ? { body: bodyBytes } : {}),
        redirect: 'manual',
        ...(controller !== null ? { signal: controller.signal } : {}),
      });
    } catch {
      throw networkError();
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
    if (response.status === 0 || response.type === 'opaqueredirect') {
      throw networkError();
    }

    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, name) => {
      const key = name.toLowerCase();
      responseHeaders[key] =
        responseHeaders[key] === undefined
          ? value
          : `${responseHeaders[key]}, ${value}`;
    });

    const location = responseHeaders['location'];
    const isRedirect =
      [301, 302, 303, 307, 308].includes(response.status) &&
      location !== undefined &&
      location !== '';
    if (!isRedirect) {
      let buffer: ArrayBuffer;
      try {
        buffer = await response.arrayBuffer();
      } catch {
        throw networkError();
      }
      if (buffer.byteLength > MAX_HTTP_RESPONSE_BYTES) {
        throw new VersoPadBridgeError(
          `Response body exceeds ${MAX_HTTP_RESPONSE_BYTES} bytes`,
          'RESPONSE_TOO_LARGE',
        );
      }
      return {
        status: response.status,
        headers: responseHeaders,
        ...decodeHttpResponseBody(new Uint8Array(buffer)),
      };
    }

    if (hop >= MAX_HTTP_REDIRECTS) {
      throw new VersoPadBridgeError(
        `Too many redirects (more than ${MAX_HTTP_REDIRECTS})`,
        'NETWORK_ERROR',
      );
    }
    let next: URL;
    try {
      next = new URL(location, url);
    } catch {
      throw networkError();
    }
    // Re-validate the target with the same rules as a fresh request
    // (scheme, localhost-only HTTP, no embedded credentials).
    const nextUrl = validateHttpUrl(next.href);
    const current = new URL(url);
    if (current.protocol === 'https:' && next.protocol === 'http:') {
      throw new VersoPadBridgeError(
        'Refusing redirect from HTTPS to plain HTTP.',
        'INSECURE_URL',
      );
    }
    if (next.host !== current.host) {
      headers = Object.fromEntries(
        Object.entries(headers).filter(
          ([name]) => !['authorization', 'cookie'].includes(name.toLowerCase()),
        ),
      );
    }
    if (
      [301, 302, 303].includes(response.status) &&
      method !== 'GET' &&
      method !== 'HEAD'
    ) {
      method = 'GET';
      bodyBytes = undefined;
      headers = Object.fromEntries(
        Object.entries(headers).filter(
          ([name]) =>
            !['content-type', 'content-length'].includes(name.toLowerCase()),
        ),
      );
    }
    url = nextUrl;
  }
}

// ---------------------------------------------------------------------------
// Browser share / pick fallbacks
// ---------------------------------------------------------------------------

interface NavigatorShareLike {
  share?: (data: { title?: string; text?: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
}

async function shareTextLocal(options: ShareTextOptions): Promise<boolean> {
  const nav = (globalThis as { navigator?: NavigatorShareLike }).navigator;
  if (nav !== undefined && typeof nav.share === 'function') {
    try {
      await nav.share({ title: options.filename, text: options.text });
      return true;
    } catch (error) {
      // User dismissed the share sheet: honestly not shared, and do not
      // silently copy to the clipboard behind their back.
      if (error instanceof Error && error.name === 'AbortError') return false;
      // Any other share failure falls through to the clipboard.
    }
  }
  if (nav?.clipboard !== undefined && typeof nav.clipboard.writeText === 'function') {
    try {
      await nav.clipboard.writeText(options.text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Browser fallback: Blob download through a temporary anchor. Returns
 * true once the download click is dispatched; false when there is no
 * DOM, no Blob/object-URL support, or the click throws.
 */
function shareFileLocal(options: ValidatedShareFile): boolean {
  if (
    typeof document === 'undefined' ||
    document.body === null ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }
  let url: string | null = null;
  try {
    // Copy into a fresh ArrayBuffer-backed view for BlobPart typing.
    const blob = new Blob([new Uint8Array(options.bytes)], {
      type: options.mimeType,
    });
    url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = options.filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return true;
  } catch {
    return false;
  } finally {
    if (url !== null && typeof URL.revokeObjectURL === 'function') {
      const toRevoke = url;
      // Revoke after the click has been processed by the browser.
      if (typeof setTimeout === 'function') {
        setTimeout(() => URL.revokeObjectURL(toRevoke), 0);
      } else {
        URL.revokeObjectURL(toRevoke);
      }
    }
  }
}

function pickTextFileLocal(): Promise<PickTextFileResult> {
  if (typeof document === 'undefined' || document.body === null) {
    return Promise.resolve({ cancelled: true });
  }
  return new Promise<PickTextFileResult>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.md,.markdown,.json,text/plain,text/markdown,application/json';
    input.style.display = 'none';

    let settled = false;
    const cleanup = () => {
      input.removeEventListener('change', onChange);
      input.removeEventListener('cancel', onCancel);
      input.remove();
    };
    const settle = (result: PickTextFileResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };
    const fail = (error: VersoPadBridgeError) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const onCancel = () => settle({ cancelled: true });
    const onChange = () => {
      const file = input.files?.[0];
      if (file === undefined) {
        settle({ cancelled: true });
        return;
      }
      if (file.size > MAX_PICK_BYTES) {
        fail(
          new VersoPadBridgeError(
            `Picked file is larger than ${MAX_PICK_BYTES} bytes`,
            'FILE_TOO_LARGE',
          ),
        );
        return;
      }
      file
        .arrayBuffer()
        .then((buffer) => {
          let text: string;
          try {
            text = new TextDecoder('utf-8', { fatal: true })
              .decode(buffer)
              .replace(/^\uFEFF/, '');
          } catch {
            fail(
              new VersoPadBridgeError(
                'Picked file is not valid UTF-8 text',
                'INVALID_FILE',
              ),
            );
            return;
          }
          const name =
            file.name.split(/[/\\]/).pop()?.trim().slice(0, MAX_FILENAME_LENGTH) ||
            'picked-file.txt';
          settle({ cancelled: false, name, text });
        })
        .catch((error: unknown) => {
          fail(
            new VersoPadBridgeError(
              `Picked file could not be read: ${
                error instanceof Error ? error.message : String(error)
              }`,
              'READ_ERROR',
            ),
          );
        });
    };

    input.addEventListener('change', onChange);
    // 'cancel' fires when the picker is dismissed (modern browsers).
    input.addEventListener('cancel', onCancel);
    document.body.appendChild(input);
    input.click();
  });
}

// ---------------------------------------------------------------------------
// localStorage-backed stores (browser dev; identical semantics to SQLite)
// ---------------------------------------------------------------------------

interface StoredRecord extends VersoDocumentV3 {
  wordCount: number;
}

interface SavedWordRecord {
  word: string;
  createdAt: number;
}

// Used only when localStorage is unavailable (e.g. non-browser test runs);
// in a browser the stores are always localStorage-backed.
let memoryDocuments: StoredRecord[] | null = null;
let memoryOverrides: PronunciationOverrides | null = null;
let memorySavedWords: SavedWordRecord[] | null = null;

function storageAvailable(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch {
    return false;
  }
}

function readStoredJson(key: string): unknown {
  const raw = localStorage.getItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    // Never silently overwrite possibly-recoverable user data.
    throw new VersoPadBridgeError(
      `Stored data under ${key} is corrupt JSON`,
      'STORAGE_CORRUPT',
    );
  }
}

function writeStoredJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    throw new VersoPadBridgeError(
      `Could not persist data: ${error instanceof Error ? error.message : String(error)}`,
      'STORAGE_FULL',
    );
  }
}

function corrupt(key: string): VersoPadBridgeError {
  return new VersoPadBridgeError(
    `Stored data under ${key} has an unexpected shape`,
    'STORAGE_CORRUPT',
  );
}

// -- Documents --------------------------------------------------------------

function readRecords(): StoredRecord[] {
  if (!storageAvailable()) {
    return memoryDocuments === null ? [] : [...memoryDocuments];
  }
  const parsed = readStoredJson(LOCAL_STORAGE_KEY);
  if (parsed === null) return [];
  if (!Array.isArray(parsed) || parsed.some((record) => !isStoredRecord(record))) {
    // The corrupt payload is left untouched for possible recovery.
    throw corrupt(LOCAL_STORAGE_KEY);
  }
  // Normalize: pre-v3 records (no docType/metadata) read as song/{};
  // present-but-invalid docType/metadata is corruption, not a default.
  return (parsed as Array<Partial<StoredRecord>>).map((record) => {
    let docType: DocumentType;
    let metadata: DocumentMetadataV3;
    try {
      docType =
        record.docType === undefined ? DEFAULT_DOC_TYPE : validateDocumentType(record.docType);
      metadata = validateMetadata(record.metadata);
    } catch {
      throw corrupt(LOCAL_STORAGE_KEY);
    }
    return { ...(record as StoredRecord), docType, metadata };
  });
}

function writeRecords(records: StoredRecord[]): void {
  if (!storageAvailable()) {
    memoryDocuments = [...records];
    return;
  }
  writeStoredJson(LOCAL_STORAGE_KEY, records);
}

function isStoredRecord(value: unknown): value is StoredRecord {
  const record = value as Partial<StoredRecord> | null;
  return (
    record !== null &&
    typeof record === 'object' &&
    record.schemaVersion === SCHEMA_VERSION &&
    typeof record.id === 'string' &&
    typeof record.title === 'string' &&
    typeof record.bodyJson === 'string' &&
    typeof record.bodyText === 'string' &&
    typeof record.createdAt === 'number' &&
    typeof record.updatedAt === 'number' &&
    typeof record.wordCount === 'number' &&
    // docType/metadata are optional in storage (pre-v3 records); when
    // present they are validated during readRecords normalization.
    (record.docType === undefined || typeof record.docType === 'string') &&
    (record.metadata === undefined ||
      (record.metadata !== null && typeof record.metadata === 'object'))
  );
}

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // RFC 4122 v4 fallback for environments without crypto.randomUUID.
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function toDocument(record: StoredRecord): VersoDocumentV3 {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: record.id,
    title: record.title,
    bodyJson: record.bodyJson,
    bodyText: record.bodyText,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    docType: record.docType,
    // Copy so callers cannot mutate the store's metadata object.
    metadata: validateMetadata(record.metadata),
  };
}

function localListDocuments(): DocumentSummaryV3[] {
  // Same ordering as the SQLite query: updatedAt DESC, createdAt DESC, id ASC.
  return readRecords()
    .sort(
      (a, b) =>
        b.updatedAt - a.updatedAt ||
        b.createdAt - a.createdAt ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    )
    .map((record) => ({
      id: record.id,
      title: record.title,
      updatedAt: record.updatedAt,
      wordCount: record.wordCount,
      docType: record.docType,
      metadata: validateMetadata(record.metadata),
    }));
}

function localCreateDocument(
  title: string,
  docType: DocumentType,
  metadata: DocumentMetadataV3,
): VersoDocumentV3 {
  const now = Date.now();
  const record: StoredRecord = {
    schemaVersion: SCHEMA_VERSION,
    id: newId(),
    title,
    bodyJson: EMPTY_BODY_JSON,
    bodyText: '',
    createdAt: now,
    updatedAt: now,
    docType,
    metadata,
    wordCount: 0,
  };
  const records = readRecords();
  records.push(record);
  writeRecords(records);
  return toDocument(record);
}

function localLoadDocument(id: string): VersoDocumentV3 {
  const record = readRecords().find((candidate) => candidate.id === id);
  if (record === undefined) {
    throw new VersoPadBridgeError(`Document not found: ${id}`, 'NOT_FOUND');
  }
  return toDocument(record);
}

function localSaveDocument(options: {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType?: DocumentType;
  metadata?: DocumentMetadataV3;
}): VersoDocumentV3 {
  const records = readRecords();
  const index = records.findIndex((candidate) => candidate.id === options.id);
  if (index === -1) {
    throw new VersoPadBridgeError(`Document not found: ${options.id}`, 'NOT_FOUND');
  }
  const updated: StoredRecord = {
    ...records[index],
    title: options.title,
    bodyJson: options.bodyJson,
    bodyText: options.bodyText,
    // Omitted docType/metadata preserve the stored values (spread above);
    // present values replace them.
    ...(options.docType !== undefined ? { docType: options.docType } : {}),
    ...(options.metadata !== undefined ? { metadata: options.metadata } : {}),
    updatedAt: Date.now(),
    wordCount: countWords(options.bodyText),
  };
  records[index] = updated;
  writeRecords(records);
  return toDocument(updated);
}

function localDeleteDocument(id: string): boolean {
  const records = readRecords();
  const remaining = records.filter((candidate) => candidate.id !== id);
  if (remaining.length === records.length) return false;
  writeRecords(remaining);
  return true;
}

// -- Overrides ----------------------------------------------------------------

function readLocalOverrides(): PronunciationOverrides {
  if (!storageAvailable()) {
    return { ...(memoryOverrides ?? {}) };
  }
  const parsed = readStoredJson(LOCAL_STORAGE_OVERRIDES_KEY);
  if (parsed === null) return {};
  try {
    const overrides = validateOverrides(parsed);
    if (overrides === undefined) throw corrupt(LOCAL_STORAGE_OVERRIDES_KEY);
    return overrides;
  } catch (error) {
    if (error instanceof VersoPadBridgeError && error.code === 'STORAGE_CORRUPT') {
      throw error;
    }
    throw corrupt(LOCAL_STORAGE_OVERRIDES_KEY);
  }
}

function writeLocalOverrides(overrides: PronunciationOverrides): void {
  const sorted = sortedOverrides(overrides);
  if (!storageAvailable()) {
    memoryOverrides = { ...sorted };
    return;
  }
  writeStoredJson(LOCAL_STORAGE_OVERRIDES_KEY, sorted);
}

// -- Saved words ---------------------------------------------------------------

function readLocalSavedWords(): SavedWordRecord[] {
  if (!storageAvailable()) {
    return (memorySavedWords ?? []).map((record) => ({ ...record }));
  }
  const parsed = readStoredJson(LOCAL_STORAGE_SAVED_WORDS_KEY);
  if (parsed === null) return [];
  if (!Array.isArray(parsed)) throw corrupt(LOCAL_STORAGE_SAVED_WORDS_KEY);
  const records: SavedWordRecord[] = [];
  const seen = new Set<string>();
  for (const entry of parsed as unknown[]) {
    const record = entry as Partial<SavedWordRecord> | null;
    if (
      record === null ||
      typeof record !== 'object' ||
      typeof record.createdAt !== 'number' ||
      !Number.isFinite(record.createdAt)
    ) {
      throw corrupt(LOCAL_STORAGE_SAVED_WORDS_KEY);
    }
    let word: string;
    try {
      word = validateWord(record.word, 'word');
    } catch {
      throw corrupt(LOCAL_STORAGE_SAVED_WORDS_KEY);
    }
    if (seen.has(word)) throw corrupt(LOCAL_STORAGE_SAVED_WORDS_KEY);
    seen.add(word);
    records.push({ word, createdAt: record.createdAt });
  }
  return records;
}

function writeLocalSavedWords(records: SavedWordRecord[]): void {
  if (!storageAvailable()) {
    memorySavedWords = records.map((record) => ({ ...record }));
    return;
  }
  writeStoredJson(LOCAL_STORAGE_SAVED_WORDS_KEY, records);
}

function sortSavedWords(records: SavedWordRecord[]): string[] {
  // Same ordering as the SQLite query: created_at DESC, word ASC.
  return [...records]
    .sort(
      (a, b) =>
        b.createdAt - a.createdAt || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0),
    )
    .map((record) => record.word);
}

function localListSavedWords(): string[] {
  return sortSavedWords(readLocalSavedWords());
}
