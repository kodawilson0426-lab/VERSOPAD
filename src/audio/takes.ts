// VersoPad audio — voice takes storage (S2, M3).
//
// Takes are pinned to (documentId, sectionId) and stored in IndexedDB
// with their metadata, so a take recorded against Verse 1 stays attached
// to that section across sessions. Native file storage is a later
// milestone; the TakeStore interface is the seam for it — UI code only
// talks to the interface. When IndexedDB is unavailable (Node tests,
// locked-down WebView) an in-memory store with identical semantics is
// used and `persistent` reports false honestly.

import { TAKES_STORE, audioObjectStore, idbRequest, indexedDbAvailable } from "./db";

export interface VoiceTake {
  id: string;
  documentId: string;
  /** Section the take was recorded against; null = whole document. */
  sectionId: string | null;
  name: string;
  mimeType: string;
  /** Blob size in bytes. */
  size: number;
  durationMs: number;
  createdAt: number;
  /** Musical context snapshot at record time (optional). */
  bpm?: number;
  key?: string;
  timeSignature?: string;
}

export interface SaveTakeInput {
  documentId: string;
  sectionId?: string | null;
  name?: string;
  durationMs?: number;
  bpm?: number;
  key?: string;
  timeSignature?: string;
}

export interface TakeFilter {
  documentId?: string;
  sectionId?: string | null;
}

export interface TakeStore {
  /** True when takes survive an app restart. */
  readonly persistent: boolean;
  save(blob: Blob, input: SaveTakeInput): Promise<VoiceTake>;
  /** Newest first. */
  list(filter?: TakeFilter): Promise<VoiceTake[]>;
  get(id: string): Promise<{ take: VoiceTake; blob: Blob } | null>;
  delete(id: string): Promise<boolean>;
}

let idCounter = 0;

/**
 * Take ids are lexicographically sortable by creation order:
 * `take-<createdAt base36, zero-padded>-<session counter, zero-padded>-<random>`.
 *
 * This is load-bearing for listing order. Takes saved within the same
 * millisecond share `createdAt`, so `filterTakes` breaks the tie on id —
 * with a bare random UUID that tiebreak scrambled insertion order and
 * made "newest first" (and its test) flaky whenever two saves landed in
 * the same millisecond. The timestamp+counter prefix makes the id
 * tiebreak mean "saved later", deterministically, in both stores.
 * The random suffix only guards against id collisions across sessions
 * that share a timestamp and counter value; it never affects ordering
 * within a session.
 */
export function newTakeId(now = Date.now()): string {
  idCounter += 1;
  const random =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : Math.floor(Math.random() * 0xffffffff).toString(36);
  const stamp = Math.max(0, Math.floor(now)).toString(36).padStart(9, "0");
  const sequence = idCounter.toString(36).padStart(6, "0");
  return `take-${stamp}-${sequence}-${random}`;
}

function buildTake(blob: Blob, input: SaveTakeInput, now: number): VoiceTake {
  if (!input.documentId) throw new Error("A take must belong to a document.");
  const take: VoiceTake = {
    id: newTakeId(now),
    documentId: input.documentId,
    sectionId: input.sectionId ?? null,
    name: input.name?.trim() || `Take ${new Date(now).toLocaleTimeString()}`,
    mimeType: blob.type || "audio/webm",
    size: blob.size,
    durationMs: Math.max(0, Math.round(input.durationMs ?? 0)),
    createdAt: now,
  };
  if (input.bpm !== undefined) take.bpm = input.bpm;
  if (input.key) take.key = input.key;
  if (input.timeSignature) take.timeSignature = input.timeSignature;
  return take;
}

/**
 * Pure filter+sort used by both stores (newest first).
 * Total order: createdAt descending, then id descending. Ids from
 * `newTakeId` sort by creation order, so equal-timestamp takes list in
 * reverse save order; the result never depends on input order or on
 * sort stability. (Pre-fix ids were bare UUIDs: equal-timestamp legacy
 * takes order deterministically by id, just not by save order.)
 */
export function filterTakes<T extends VoiceTake>(
  takes: readonly T[],
  filter: TakeFilter = {},
): T[] {
  return takes
    .filter((take) => {
      if (filter.documentId !== undefined && take.documentId !== filter.documentId) {
        return false;
      }
      if (filter.sectionId !== undefined && take.sectionId !== filter.sectionId) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
}

interface StoredTake extends VoiceTake {
  blob: Blob;
}

export class MemoryTakeStore implements TakeStore {
  readonly persistent = false;
  private records = new Map<string, StoredTake>();

  async save(blob: Blob, input: SaveTakeInput): Promise<VoiceTake> {
    const take = buildTake(blob, input, Date.now());
    this.records.set(take.id, { ...take, blob });
    return { ...take };
  }

  async list(filter: TakeFilter = {}): Promise<VoiceTake[]> {
    return filterTakes([...this.records.values()], filter).map(
      ({ blob: _blob, ...take }) => take,
    );
  }

  async get(id: string): Promise<{ take: VoiceTake; blob: Blob } | null> {
    const record = this.records.get(id);
    if (!record) return null;
    const { blob, ...take } = record;
    return { take, blob };
  }

  async delete(id: string): Promise<boolean> {
    return this.records.delete(id);
  }
}

// ------------------------------------------------------------- IndexedDB
// Schema/version live in db.ts, shared with the beat store (v2 added
// the "beats" object store; existing v1 takes migrate untouched).

export class IndexedDbTakeStore implements TakeStore {
  readonly persistent = true;

  private store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    return audioObjectStore(TAKES_STORE, mode);
  }

  async save(blob: Blob, input: SaveTakeInput): Promise<VoiceTake> {
    const take = buildTake(blob, input, Date.now());
    const store = await this.store("readwrite");
    await idbRequest(store.put({ ...take, blob } satisfies StoredTake));
    return { ...take };
  }

  async list(filter: TakeFilter = {}): Promise<VoiceTake[]> {
    const store = await this.store("readonly");
    const records = await idbRequest(
      store.getAll() as IDBRequest<StoredTake[]>,
    );
    return filterTakes(records, filter).map(({ blob: _blob, ...take }) => take);
  }

  async get(id: string): Promise<{ take: VoiceTake; blob: Blob } | null> {
    const store = await this.store("readonly");
    const record = await idbRequest(
      store.get(id) as IDBRequest<StoredTake | undefined>,
    );
    if (!record) return null;
    const { blob, ...take } = record;
    return { take, blob };
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.get(id);
    if (!existing) return false;
    const store = await this.store("readwrite");
    await idbRequest(store.delete(id));
    return true;
  }
}

let defaultStore: TakeStore | null = null;

/**
 * Shared store: IndexedDB when available, in-memory otherwise.
 * Creating it touches no browser API until first use.
 */
export function getTakeStore(): TakeStore {
  if (!defaultStore) {
    defaultStore =
      indexedDbAvailable()
        ? new IndexedDbTakeStore()
        : new MemoryTakeStore();
  }
  return defaultStore;
}
