// VersoPad shared contract v3 (universal, additive over v2/M1).
// Storage schemaVersion stays 1; bodyJson internal doc is v2 (sections),
// migrated additively by the editor so M0 documents still open. v3 adds
// document docType/metadata and widens SectionKind (chapter/scene/stanza/
// act/part) without changing any M1 kind or behavior.
export const SCHEMA_VERSION = 1;

export type DocumentType =
  | "song" | "novel" | "poem" | "screenplay" | "journal" | "general";

/**
 * Known metadata fields. The bridge additionally preserves bounded
 * extension keys (see validateMetadata in src/native/bridge.ts), so
 * stored metadata may carry more than these fields.
 */
export interface DocumentMetadata {
  bpm?: number; key?: string; timeSignature?: string;
  goalWords?: number; tags?: string[]; folder?: string;
  private?: boolean;
  crypto?: { salt: string; iv: string; iterations: number };
}

export interface VersoDocument {
  schemaVersion: 1;
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  createdAt: number;
  updatedAt: number;
  /** v3: defaults to "song" for pre-v3 documents. */
  docType: DocumentType;
  /** v3: defaults to {} for pre-v3 documents. */
  metadata: DocumentMetadata;
}

export interface DocumentSummary {
  id: string;
  title: string;
  updatedAt: number;
  wordCount: number;
  docType: DocumentType;
  metadata: DocumentMetadata;
}

export type SectionKind =
  | "verse" | "hook" | "chorus" | "bridge"
  | "intro" | "outro" | "adlibs" | "notes"
  | "chapter" | "scene" | "stanza" | "act" | "part";

export interface SectionInfo {
  id: string;
  kind: SectionKind;
  label: string;
  startLine: number; // first bodyText line index of this section
  lineCount: number; // bodyText lines in this section (incl. blank lines inside)
}

export type RhymeKind = "perfect" | "multisyllabic" | "slant" | "assonance" | "none";

export interface LineAnalysis {
  index: number;
  text: string;
  wordCount: number;
  syllables: number;
  endWord: string;
  stress: string;
  estimated: boolean;
  rhymeGroup: number; // -1 = none
  rhymeKind: RhymeKind;
}

export interface TextAnalysis {
  schemaVersion: 2;
  dictionaryLoaded: boolean;
  lineCount: number;
  wordCount: number;
  charCount: number;
  totalSyllables: number;
  rhymeGroupCount: number;
  lines: LineAnalysis[];
}

export interface RhymeCandidate {
  word: string;
  syllables: number;
  stress: string;
  score: number;
  kind: Exclude<RhymeKind, "none">;
}

export type PronunciationOverrides = Record<string, string>;

export interface VersoPadNativePlugin {
  listDocuments(): Promise<{ documents: DocumentSummary[] }>;
  createDocument(options: {
    title: string; docType?: DocumentType; metadata?: DocumentMetadata;
  }): Promise<{ document: VersoDocument }>;
  loadDocument(options: { id: string }): Promise<{ document: VersoDocument }>;
  saveDocument(options: {
    id: string; title: string; bodyJson: string; bodyText: string;
    /** Omitted = preserve stored value; present = replace (metadata wholesale). */
    docType?: DocumentType; metadata?: DocumentMetadata;
  }): Promise<{ document: VersoDocument }>;
  deleteDocument(options: { id: string }): Promise<{ deleted: boolean }>;
  analyzeText(options: {
    text: string; strictness?: number; overrides?: PronunciationOverrides;
  }): Promise<{ analysis: TextAnalysis }>;
  rhymeSearch(options: {
    word: string; strictness?: number; limit?: number;
    minSyllables?: number; maxSyllables?: number;
    minLength?: number; maxLength?: number;
    overrides?: PronunciationOverrides;
  }): Promise<{ results: RhymeCandidate[]; dictionaryLoaded: boolean }>;
  listOverrides(): Promise<{ overrides: PronunciationOverrides }>;
  setOverride(options: { word: string; phonemes: string }): Promise<{ overrides: PronunciationOverrides }>;
  deleteOverride(options: { word: string }): Promise<{ overrides: PronunciationOverrides }>;
  listSavedWords(): Promise<{ words: string[] }>;
  addSavedWord(options: { word: string }): Promise<{ words: string[] }>;
  removeSavedWord(options: { word: string }): Promise<{ words: string[] }>;
  shareText(options: { filename: string; mimeType: string; text: string }): Promise<{ shared: boolean }>;
  /** Binary share: base64 payload, decoded-size capped (see bridge). */
  shareFile(options: {
    filename: string; mimeType: string; base64: string;
  }): Promise<{ shared: boolean }>;
  pickTextFile(): Promise<
    | { cancelled: true }
    | { cancelled: false; name: string; text: string }
  >;
}

/** Back-compat alias: SectionKind itself is the v3 (widened) union now. */
export type SectionKindV3 = SectionKind;
