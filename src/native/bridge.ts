// VersoPad native bridge (lane 5) — typed front door to the "VersoPadNative"
// Capacitor plugin, per docs/CONTRACT.md (v2, M1).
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
// Keep validation rules/limits in sync with VersoPadNativePlugin.kt.

import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  DocumentSummary,
  LineAnalysis,
  PronunciationOverrides,
  RhymeCandidate,
  RhymeKind,
  TextAnalysis,
  VersoDocument,
  VersoPadNativePlugin,
} from '../contract';
import { SCHEMA_VERSION } from '../contract';

export type { PronunciationOverrides, RhymeCandidate, RhymeKind };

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
export const MAX_PICK_BYTES = 10 * 1024 * 1024;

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

const NativePlugin = registerPlugin<VersoPadNativePlugin>('VersoPadNative');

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

export type PickTextFileResult =
  | { cancelled: true }
  | { cancelled: false; name: string; text: string };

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
  assertOptionsObject(options, 'saveDocument');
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

// ---------------------------------------------------------------------------
// Native response shape checks (trust nothing across the bridge)
// ---------------------------------------------------------------------------

function malformed(what: string): VersoPadBridgeError {
  return new VersoPadBridgeError(
    `Native plugin returned a malformed ${what}`,
    'INVALID_RESPONSE',
  );
}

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
    throw malformed('document');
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
    throw malformed('document summary');
  }
  return summary as DocumentSummary;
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

interface StoredRecord extends VersoDocument {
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
  return parsed as StoredRecord[];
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
