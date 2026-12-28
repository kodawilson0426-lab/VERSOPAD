// VersoPad shared contract v2 (M1) — coordinator-owned. See docs/CONTRACT.md.
// Storage schemaVersion stays 1; bodyJson internal doc is v2 (sections),
// migrated additively by the editor so M0 documents still open.
export const SCHEMA_VERSION = 1;

export interface VersoDocument {
  schemaVersion: 1;
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  createdAt: number;
  updatedAt: number;
}

export interface DocumentSummary {
  id: string;
  title: string;
  updatedAt: number;
  wordCount: number;
}

export type SectionKind =
  | "verse" | "hook" | "chorus" | "bridge"
  | "intro" | "outro" | "adlibs" | "notes";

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
  createDocument(options: { title: string }): Promise<{ document: VersoDocument }>;
  loadDocument(options: { id: string }): Promise<{ document: VersoDocument }>;
  saveDocument(options: {
    id: string; title: string; bodyJson: string; bodyText: string;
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
  pickTextFile(): Promise<
    | { cancelled: true }
    | { cancelled: false; name: string; text: string }
  >;
}
