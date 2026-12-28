// VersoPad audio — shared IndexedDB database (S2, phase 2).
//
// One database ("versopad-audio") holds every audio blob store so the
// schema version is coordinated in exactly one place: v1 created
// "takes", v2 adds "beats" (the persisted imported beat, one per
// document). Opening the DB from two modules at different versions
// would throw VersionError, so takes.ts and beatStore.ts both come
// through openAudioDb().

export const AUDIO_DB_NAME = "versopad-audio";
export const AUDIO_DB_VERSION = 2;
export const TAKES_STORE = "takes";
export const BEATS_STORE = "beats";

export function indexedDbAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

export function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;

/**
 * Open (once) the shared audio database, creating/upgrading stores as
 * needed. A failed open does not poison later attempts.
 */
export function openAudioDb(): Promise<IDBDatabase> {
  if (!indexedDbAvailable()) {
    return Promise.reject(
      new Error("IndexedDB is not available in this environment."),
    );
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(AUDIO_DB_NAME, AUDIO_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(TAKES_STORE)) {
          const takes = db.createObjectStore(TAKES_STORE, { keyPath: "id" });
          takes.createIndex("documentId", "documentId", { unique: false });
          takes.createIndex("sectionId", "sectionId", { unique: false });
          takes.createIndex("createdAt", "createdAt", { unique: false });
        }
        if (!db.objectStoreNames.contains(BEATS_STORE)) {
          db.createObjectStore(BEATS_STORE, { keyPath: "documentId" });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        // Let a future schema upgrade in another window proceed.
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () =>
        reject(request.error ?? new Error("Could not open audio storage."));
      request.onblocked = () =>
        reject(new Error("Audio storage is blocked by another VersoPad window."));
    });
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

export async function audioObjectStore(
  storeName: string,
  mode: IDBTransactionMode,
): Promise<IDBObjectStore> {
  const db = await openAudioDb();
  return db.transaction(storeName, mode).objectStore(storeName);
}
