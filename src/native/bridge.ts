// VersoPad native bridge (lane 5) — typed front door to the "VersoPadNative"
// Capacitor plugin, per docs/CONTRACT.md.
//
// On a native platform every call goes to the Kotlin plugin
// (native/kotlin/com/coldakoda/versopad/VersoPadNativePlugin.kt) backed by
// SQLite + the C++ analysis core. In a browser (dev), the same functions run
// against a real localStorage-backed store with identical semantics — same
// validation, limits, ordering, word counting, and the exact contract
// syllable heuristic — so the UI behaves the same in both environments.
// It is a working implementation, not a mock.
//
// Keep validation rules/limits in sync with VersoPadNativePlugin.kt.

import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  DocumentSummary,
  LineAnalysis,
  TextAnalysis,
  VersoDocument,
  VersoPadNativePlugin,
} from '../contract';
import { SCHEMA_VERSION } from '../contract';

export const MAX_TITLE_LENGTH = 500;
export const MAX_TEXT_LENGTH = 2_000_000;
// bodyJson is serialized ProseMirror JSON, larger than the plain text it
// encodes; capped generously rather than at the text limit (matches Kotlin).
export const MAX_BODY_JSON_LENGTH = 16_000_000;
export const MAX_ID_LENGTH = 256;

/**
 * Body of a freshly created document: an empty ProseMirror doc with one
 * empty paragraph. Must match EMPTY_BODY_JSON in VersoPadNativePlugin.kt.
 */
export const EMPTY_BODY_JSON = '{"type":"doc","content":[{"type":"paragraph"}]}';

export const LOCAL_STORAGE_KEY = 'versopad.documents.v1';

/** Error with a stable machine-readable `code`, mirroring plugin rejections. */
export class VersoPadBridgeError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'VersoPadBridgeError';
    this.code = code;
  }
}

const NativePlugin = registerPlugin<VersoPadNativePlugin>('VersoPadNative');

function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

// ---------------------------------------------------------------------------
// Public API (envelopes unwrapped)
// ---------------------------------------------------------------------------

export async function listDocuments(): Promise<DocumentSummary[]> {
  if (isNative()) {
    const { documents } = await NativePlugin.listDocuments();
    return documents.map(assertSummary);
  }
  return localListDocuments();
}

export async function createDocument(title: string): Promise<VersoDocument> {
  const validTitle = validateTitle(title);
  if (isNative()) {
    const { document } = await NativePlugin.createDocument({ title: validTitle });
    return assertDocument(document);
  }
  return localCreateDocument(validTitle);
}

export async function loadDocument(id: string): Promise<VersoDocument> {
  const validId = validateId(id);
  if (isNative()) {
    const { document } = await NativePlugin.loadDocument({ id: validId });
    return assertDocument(document);
  }
  return localLoadDocument(validId);
}

export async function saveDocument(options: {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
}): Promise<VersoDocument> {
  if (options === null || typeof options !== 'object') {
    throw new VersoPadBridgeError('saveDocument options must be an object', 'INVALID_ARGUMENT');
  }
  const valid = {
    id: validateId(options.id),
    title: validateTitle(options.title),
    bodyJson: validateBodyJson(options.bodyJson),
    bodyText: validateBodyText(options.bodyText),
  };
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

export async function analyzeText(text: string): Promise<TextAnalysis> {
  const validText = validateText(text);
  if (isNative()) {
    const { analysis } = await NativePlugin.analyzeText({ text: validText });
    return assertAnalysis(analysis);
  }
  return analyzeTextLocal(validText);
}

// ---------------------------------------------------------------------------
// Validation (identical rules to the Kotlin plugin; lengths are UTF-16 code
// units on both sides — JS .length and Kotlin String.length)
// ---------------------------------------------------------------------------

function validateId(id: unknown): string {
  if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID_LENGTH) {
    throw new VersoPadBridgeError('id must be a non-empty string', 'INVALID_ARGUMENT');
  }
  return id;
}

function validateTitle(title: unknown): string {
  if (typeof title !== 'string') {
    throw new VersoPadBridgeError('title must be a string', 'INVALID_ARGUMENT');
  }
  const trimmed = title.trim();
  if (trimmed.length > MAX_TITLE_LENGTH) {
    throw new VersoPadBridgeError(
      `title must be at most ${MAX_TITLE_LENGTH} characters`,
      'INVALID_ARGUMENT',
    );
  }
  return trimmed;
}

function validateBodyJson(bodyJson: unknown): string {
  if (typeof bodyJson !== 'string') {
    throw new VersoPadBridgeError('bodyJson must be a string', 'INVALID_ARGUMENT');
  }
  if (bodyJson.length > MAX_BODY_JSON_LENGTH) {
    throw new VersoPadBridgeError(
      `bodyJson must be at most ${MAX_BODY_JSON_LENGTH} characters`,
      'INVALID_ARGUMENT',
    );
  }
  return bodyJson;
}

function validateBodyText(bodyText: unknown): string {
  if (typeof bodyText !== 'string') {
    throw new VersoPadBridgeError('bodyText must be a string', 'INVALID_ARGUMENT');
  }
  if (bodyText.length > MAX_TEXT_LENGTH) {
    throw new VersoPadBridgeError(
      `bodyText must be at most ${MAX_TEXT_LENGTH} characters`,
      'INVALID_ARGUMENT',
    );
  }
  return bodyText;
}

function validateText(text: unknown): string {
  if (typeof text !== 'string') {
    throw new VersoPadBridgeError('text must be a string', 'INVALID_ARGUMENT');
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw new VersoPadBridgeError(
      `text must be at most ${MAX_TEXT_LENGTH} characters`,
      'INVALID_ARGUMENT',
    );
  }
  return text;
}

// ---------------------------------------------------------------------------
// Native response shape checks (trust nothing across the bridge)
// ---------------------------------------------------------------------------

function assertDocument(value: unknown): VersoDocument {
  const doc = value as Partial<VersoDocument> | null;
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
    throw new VersoPadBridgeError(
      'Native plugin returned a malformed document',
      'INVALID_RESPONSE',
    );
  }
  return doc as VersoDocument;
}

function assertSummary(value: unknown): DocumentSummary {
  const summary = value as Partial<DocumentSummary> | null;
  if (
    summary === null ||
    typeof summary !== 'object' ||
    typeof summary.id !== 'string' ||
    typeof summary.title !== 'string' ||
    typeof summary.updatedAt !== 'number' ||
    typeof summary.wordCount !== 'number'
  ) {
    throw new VersoPadBridgeError(
      'Native plugin returned a malformed document summary',
      'INVALID_RESPONSE',
    );
  }
  return summary as DocumentSummary;
}

function assertAnalysis(value: unknown): TextAnalysis {
  const analysis = value as Partial<TextAnalysis> | null;
  if (
    analysis === null ||
    typeof analysis !== 'object' ||
    analysis.schemaVersion !== SCHEMA_VERSION ||
    typeof analysis.lineCount !== 'number' ||
    typeof analysis.wordCount !== 'number' ||
    typeof analysis.charCount !== 'number' ||
    typeof analysis.totalSyllables !== 'number' ||
    !Array.isArray(analysis.lines) ||
    analysis.lines.some(
      (line: Partial<LineAnalysis> | null) =>
        line === null ||
        typeof line !== 'object' ||
        typeof line.index !== 'number' ||
        typeof line.text !== 'string' ||
        typeof line.wordCount !== 'number' ||
        typeof line.syllables !== 'number',
    )
  ) {
    throw new VersoPadBridgeError(
      'Native plugin returned a malformed analysis',
      'INVALID_RESPONSE',
    );
  }
  return analysis as TextAnalysis;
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

/**
 * Full contract analysis in TypeScript (browser-dev path for analyzeText).
 * Lines split on \n; a trailing \n does not create an extra empty line;
 * empty text is 0 lines with all counts 0. charCount is Unicode code points.
 */
export function analyzeTextLocal(text: string): TextAnalysis {
  const validText = validateText(text);
  if (validText.length === 0) {
    return {
      schemaVersion: SCHEMA_VERSION,
      lineCount: 0,
      wordCount: 0,
      charCount: 0,
      totalSyllables: 0,
      lines: [],
    };
  }

  const rawLines = validText.split('\n');
  if (validText.endsWith('\n')) rawLines.pop();

  let wordCount = 0;
  let totalSyllables = 0;
  const lines: LineAnalysis[] = rawLines.map((lineText, index) => {
    const words = extractWords(lineText);
    const syllables = words.reduce((sum, word) => sum + estimateSyllables(word), 0);
    wordCount += words.length;
    totalSyllables += syllables;
    return { index, text: lineText, wordCount: words.length, syllables };
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    lineCount: lines.length,
    wordCount,
    charCount: [...validText].length,
    totalSyllables,
    lines,
  };
}

// ---------------------------------------------------------------------------
// localStorage-backed store (browser dev; identical semantics to SQLite path)
// ---------------------------------------------------------------------------

interface StoredRecord extends VersoDocument {
  wordCount: number;
}

// Used only when localStorage is unavailable (e.g. non-browser test runs);
// in a browser the store is always localStorage-backed.
let memoryFallback: StoredRecord[] | null = null;

function storageAvailable(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch {
    return false;
  }
}

function readRecords(): StoredRecord[] {
  if (!storageAvailable()) {
    return memoryFallback === null ? [] : [...memoryFallback];
  }
  const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Never silently overwrite possibly-recoverable user writing.
    throw new VersoPadBridgeError(
      `Stored documents under ${LOCAL_STORAGE_KEY} are corrupt JSON`,
      'STORAGE_CORRUPT',
    );
  }
  if (!Array.isArray(parsed) || parsed.some((record) => !isStoredRecord(record))) {
    throw new VersoPadBridgeError(
      `Stored documents under ${LOCAL_STORAGE_KEY} have an unexpected shape`,
      'STORAGE_CORRUPT',
    );
  }
  return parsed as StoredRecord[];
}

function writeRecords(records: StoredRecord[]): void {
  if (!storageAvailable()) {
    memoryFallback = [...records];
    return;
  }
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  } catch (error) {
    throw new VersoPadBridgeError(
      `Could not persist documents: ${error instanceof Error ? error.message : String(error)}`,
      'STORAGE_FULL',
    );
  }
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
    typeof record.wordCount === 'number'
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

function toDocument(record: StoredRecord): VersoDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: record.id,
    title: record.title,
    bodyJson: record.bodyJson,
    bodyText: record.bodyText,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function localListDocuments(): DocumentSummary[] {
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
    }));
}

function localCreateDocument(title: string): VersoDocument {
  const now = Date.now();
  const record: StoredRecord = {
    schemaVersion: SCHEMA_VERSION,
    id: newId(),
    title,
    bodyJson: EMPTY_BODY_JSON,
    bodyText: '',
    createdAt: now,
    updatedAt: now,
    wordCount: 0,
  };
  const records = readRecords();
  records.push(record);
  writeRecords(records);
  return toDocument(record);
}

function localLoadDocument(id: string): VersoDocument {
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
}): VersoDocument {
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
