// VersoPad shared contract v1 — coordinator-owned. See docs/CONTRACT.md.
export const SCHEMA_VERSION = 1;

export interface VersoDocument {
  schemaVersion: 1;
  id: string;
  title: string;
  bodyJson: string; // serialized ProseMirror doc JSON
  bodyText: string; // plain text, paragraphs joined by \n
  createdAt: number; // epoch ms
  updatedAt: number; // epoch ms
}

export interface DocumentSummary {
  id: string;
  title: string;
  updatedAt: number;
  wordCount: number;
}

export interface LineAnalysis {
  index: number;
  text: string;
  wordCount: number;
  syllables: number;
}

export interface TextAnalysis {
  schemaVersion: 1;
  lineCount: number;
  wordCount: number;
  charCount: number;
  totalSyllables: number;
  lines: LineAnalysis[];
}

export interface VersoPadNativePlugin {
  listDocuments(): Promise<{ documents: DocumentSummary[] }>;
  createDocument(options: { title: string }): Promise<{ document: VersoDocument }>;
  loadDocument(options: { id: string }): Promise<{ document: VersoDocument }>;
  saveDocument(options: {
    id: string;
    title: string;
    bodyJson: string;
    bodyText: string;
  }): Promise<{ document: VersoDocument }>;
  deleteDocument(options: { id: string }): Promise<{ deleted: boolean }>;
  analyzeText(options: { text: string }): Promise<{ analysis: TextAnalysis }>;
}
