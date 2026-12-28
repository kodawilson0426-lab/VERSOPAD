// VersoPad S6 creative systems — shared core (original code).
//
// Everything in src/creative is universal across document types
// (song/novel/poem/screenplay/journal/general, contract v3): snapshots,
// the creative clipboard, and the idea inbox store plain text + the
// document's bodyJson, never type-specific structure.
//
// Persistence is localStorage behind a tiny KeyValueStore seam so the
// pure logic is unit-testable with an in-memory store and the
// coordinator can swap in a native-backed store later without touching
// callers. All records live in versioned envelopes; corrupt or
// future-version data reads as empty (never throws, never fabricates)
// and is overwritten on the next successful write.

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** In-memory store: tests, SSR, and the fallback when localStorage is unavailable. */
export function createMemoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

let cachedDefault: KeyValueStore | null = null;

/**
 * localStorage when it actually works (probed once — WebViews can expose
 * it but throw on write in private/quota states), memory otherwise.
 * Memory fallback means data lasts for the session only; callers that
 * need durability guarantees should inject their own store.
 */
export function defaultStore(): KeyValueStore {
  if (cachedDefault) return cachedDefault;
  try {
    const ls = globalThis.localStorage;
    const probe = "versopad.creative.probe";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    cachedDefault = {
      getItem: (key) => {
        try {
          return ls.getItem(key);
        } catch {
          return null;
        }
      },
      setItem: (key, value) => {
        ls.setItem(key, value);
      },
      removeItem: (key) => {
        try {
          ls.removeItem(key);
        } catch {
          /* already gone */
        }
      },
    };
  } catch {
    cachedDefault = createMemoryStore();
  }
  return cachedDefault;
}

export type CreativeErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "STORAGE_FULL"
  | "TOO_LARGE";

export class CreativeError extends Error {
  readonly code: CreativeErrorCode;
  constructor(code: CreativeErrorCode, message: string) {
    super(message);
    this.name = "CreativeError";
    this.code = code;
  }
}

export interface StoreOptions {
  store?: KeyValueStore;
  /** Epoch-ms clock; injectable for deterministic tests. */
  now?: () => number;
  /** Id generator; injectable for deterministic tests. */
  idGen?: () => string;
}

let idCounter = 0;

/** UUID when the platform offers one, else a time+counter id. */
export function defaultIdGen(): string {
  const cryptoObj = globalThis.crypto as Crypto | undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  idCounter += 1;
  return `vp-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

export const CREATIVE_SCHEMA_VERSION = 1;
const KEY_PREFIX = "versopad.creative.v1";

export function creativeKey(scope: string, id?: string): string {
  return id === undefined ? `${KEY_PREFIX}.${scope}` : `${KEY_PREFIX}.${scope}.${id}`;
}

interface Envelope<T> {
  schemaVersion: number;
  items: T[];
}

/** Read a versioned item list. Any corruption reads as an empty list. */
export function readItems<T>(store: KeyValueStore, key: string): T[] {
  let raw: string | null;
  try {
    raw = store.getItem(key);
  } catch {
    return [];
  }
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Partial<Envelope<T>>;
    if (parsed.schemaVersion !== CREATIVE_SCHEMA_VERSION) return [];
    if (!Array.isArray(parsed.items)) return [];
    return parsed.items;
  } catch {
    return [];
  }
}

/** Write a versioned item list. Quota failures surface as STORAGE_FULL. */
export function writeItems<T>(store: KeyValueStore, key: string, items: T[]): void {
  const envelope: Envelope<T> = { schemaVersion: CREATIVE_SCHEMA_VERSION, items };
  try {
    store.setItem(key, JSON.stringify(envelope));
  } catch {
    throw new CreativeError(
      "STORAGE_FULL",
      "Could not save: local storage is full or unavailable. " +
        "Delete older snapshots or clips and try again.",
    );
  }
}

export function requireString(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new CreativeError("VALIDATION", `${field} must be a string.`);
  }
  return value;
}

export function requireNonEmpty(value: unknown, field: string): string {
  const text = requireString(value, field).trim();
  if (text.length === 0) {
    throw new CreativeError("VALIDATION", `${field} must not be empty.`);
  }
  return text;
}

/** Normalize user tags: trim, lowercase, drop empties/dupes, cap count/length. */
export function normalizeTags(tags: readonly string[] | undefined): string[] {
  if (!tags) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    if (typeof raw !== "string") continue;
    const tag = raw.trim().toLowerCase().replace(/^#+/, "").slice(0, 40);
    if (tag.length === 0 || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
    if (out.length >= 12) break;
  }
  return out;
}

/** Word count with the contract's word definition (runs of [A-Za-z'] with a letter). */
export function countWords(text: string): number {
  const matches = text.match(/[A-Za-z']+/g);
  if (!matches) return 0;
  let count = 0;
  for (const m of matches) if (/[A-Za-z]/.test(m)) count += 1;
  return count;
}

/** Split text into lines the contract way: trailing \n adds no extra line. */
export function splitLines(text: string): string[] {
  if (text.length === 0) return [];
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "" && text.endsWith("\n")) lines.pop();
  return lines;
}
