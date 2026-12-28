// VersoPad audio — persisted imported beat (S2, phase 2).
//
// One beat per document, stored as a blob in IndexedDB next to the
// takes, so reopening a song restores its beat (waveform, loop, play)
// without re-importing. Importing again replaces it; remove() deletes
// it. Same seam pattern as takes: a BeatStore interface, an IndexedDB
// implementation, and an in-memory fallback with identical semantics
// when IndexedDB is unavailable (`persistent: false`, honest).

import { BEATS_STORE, audioObjectStore, idbRequest, indexedDbAvailable } from "./db";

export interface StoredBeat {
  documentId: string;
  name: string;
  mimeType: string;
  /** Blob size in bytes. */
  size: number;
  /** Known duration when the importer decoded it; 0 = unknown. */
  durationMs: number;
  updatedAt: number;
}

export interface SaveBeatInput {
  name?: string;
  durationMs?: number;
}

export interface BeatStore {
  /** True when the beat survives an app restart. */
  readonly persistent: boolean;
  /** Store (or replace) the document's beat. */
  save(documentId: string, blob: Blob, input?: SaveBeatInput): Promise<StoredBeat>;
  /** The document's beat + blob, or null when none was imported. */
  load(documentId: string): Promise<{ beat: StoredBeat; blob: Blob } | null>;
  /** Delete the document's beat; false when there was none. */
  remove(documentId: string): Promise<boolean>;
}

interface StoredBeatRecord extends StoredBeat {
  blob: Blob;
}

function buildBeat(
  documentId: string,
  blob: Blob,
  input: SaveBeatInput,
  now: number,
): StoredBeat {
  if (!documentId) throw new Error("A beat must belong to a document.");
  if (!blob || blob.size === 0) throw new Error("That beat file is empty.");
  return {
    documentId,
    name: input.name?.trim() || "Imported beat",
    mimeType: blob.type || "audio/mpeg",
    size: blob.size,
    durationMs: Math.max(0, Math.round(input.durationMs ?? 0)),
    updatedAt: now,
  };
}

export class MemoryBeatStore implements BeatStore {
  readonly persistent = false;
  private records = new Map<string, StoredBeatRecord>();

  async save(
    documentId: string,
    blob: Blob,
    input: SaveBeatInput = {},
  ): Promise<StoredBeat> {
    const beat = buildBeat(documentId, blob, input, Date.now());
    this.records.set(documentId, { ...beat, blob });
    return { ...beat };
  }

  async load(
    documentId: string,
  ): Promise<{ beat: StoredBeat; blob: Blob } | null> {
    const record = this.records.get(documentId);
    if (!record) return null;
    const { blob, ...beat } = record;
    return { beat, blob };
  }

  async remove(documentId: string): Promise<boolean> {
    return this.records.delete(documentId);
  }
}

export class IndexedDbBeatStore implements BeatStore {
  readonly persistent = true;

  async save(
    documentId: string,
    blob: Blob,
    input: SaveBeatInput = {},
  ): Promise<StoredBeat> {
    const beat = buildBeat(documentId, blob, input, Date.now());
    const store = await audioObjectStore(BEATS_STORE, "readwrite");
    try {
      await idbRequest(
        store.put({ ...beat, blob } satisfies StoredBeatRecord),
      );
    } catch (error) {
      // Quota is the realistic failure for multi-MB beat files; say so
      // plainly instead of surfacing a raw DOMException.
      if (typeof DOMException !== "undefined" && error instanceof DOMException && error.name === "QuotaExceededError") {
        throw new Error(
          "Not enough device storage to save this beat for next time. It will still play now.",
        );
      }
      throw error;
    }
    return { ...beat };
  }

  async load(
    documentId: string,
  ): Promise<{ beat: StoredBeat; blob: Blob } | null> {
    const store = await audioObjectStore(BEATS_STORE, "readonly");
    const record = await idbRequest(
      store.get(documentId) as IDBRequest<StoredBeatRecord | undefined>,
    );
    if (!record) return null;
    const { blob, ...beat } = record;
    return { beat, blob };
  }

  async remove(documentId: string): Promise<boolean> {
    const existing = await this.load(documentId);
    if (!existing) return false;
    const store = await audioObjectStore(BEATS_STORE, "readwrite");
    await idbRequest(store.delete(documentId));
    return true;
  }
}

let defaultStore: BeatStore | null = null;

/**
 * Shared store: IndexedDB when available, in-memory otherwise.
 * Creating it touches no browser API until first use.
 */
export function getBeatStore(): BeatStore {
  if (!defaultStore) {
    defaultStore = indexedDbAvailable()
      ? new IndexedDbBeatStore()
      : new MemoryBeatStore();
  }
  return defaultStore;
}
