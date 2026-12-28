// Unit tests for the M1 bridge additions in src/native/bridge.ts
// (Lane 5) — Lane 7. Runs in vitest's node environment, so every call
// exercises the localStorage fallback: analysis is the honest heuristic
// v2 shape (dictionaryLoaded:false, no rhyme groups), rhymeSearch
// returns no results, and overrides/saved words persist in localStorage
// with the same semantics as the native SQLite tables.
//
// Dictionary-backed v2 semantics (grouping kinds, strictness gates,
// search sort/filters) are pinned against the Python reference and the
// C++ core by reference/golden_vectors_v2.json + the host test; they
// cannot run here because the browser fallback has no dictionary.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addSavedWord,
  analyzeText,
  analyzeTextLocal,
  deleteOverride,
  isValidPhonemes,
  listOverrides,
  listSavedWords,
  LOCAL_STORAGE_OVERRIDES_KEY,
  LOCAL_STORAGE_SAVED_WORDS_KEY,
  normalizeWord,
  pickTextFile,
  removeSavedWord,
  rhymeSearch,
  setOverride,
  shareText,
  validatePhonemes,
  validateWord,
} from '../src/native/bridge';

class LocalStorageStub {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) as string) : null;
  }

  key(index: number): string | null {
    return [...this.store.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

let storage: LocalStorageStub;

beforeEach(() => {
  storage = new LocalStorageStub();
  (globalThis as { localStorage?: unknown }).localStorage = storage;
});

afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

async function expectBridgeError(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

describe('analyzeText v2 fallback shape', () => {
  it('returns schemaVersion 2, no dictionary, no rhyme groups', async () => {
    const analysis = await analyzeText('the cat\nmy hat');
    expect(analysis.schemaVersion).toBe(2);
    expect(analysis.dictionaryLoaded).toBe(false);
    expect(analysis.rhymeGroupCount).toBe(0);
    expect(analysis.lines).toEqual([
      {
        index: 0, text: 'the cat', wordCount: 2, syllables: 2,
        endWord: 'cat', stress: '00', estimated: true,
        rhymeGroup: -1, rhymeKind: 'none',
      },
      {
        index: 1, text: 'my hat', wordCount: 2, syllables: 2,
        endWord: 'hat', stress: '00', estimated: true,
        rhymeGroup: -1, rhymeKind: 'none',
      },
    ]);
  });

  it('accepts the options-object call shape identically', async () => {
    await expect(analyzeText({ text: 'cat\nhat', strictness: 0.4 })).resolves.toEqual(
      await analyzeText('cat\nhat', { strictness: 0.4 }),
    );
  });

  it('blank lines have empty endWord/stress and are not estimated', async () => {
    const analysis = await analyzeText('cat\n\n...hat!');
    expect(analysis.lines[1]).toMatchObject({
      endWord: '', stress: '', estimated: false, rhymeGroup: -1,
    });
    expect(analysis.lines[2].endWord).toBe('hat');
  });

  it('endWord is normalized (case, outer apostrophes)', async () => {
    const analysis = await analyzeText("the 'Cat'\nI DON'T");
    expect(analysis.lines.map((l) => l.endWord)).toEqual(['cat', "don't"]);
    expect(normalizeWord("'Don't'")).toBe("don't");
  });

  it('validates strictness and overrides even without a dictionary', async () => {
    await expectBridgeError(analyzeText('cat', { strictness: 1.5 }), 'INVALID_ARGUMENT');
    await expectBridgeError(analyzeText('cat', { strictness: Number.NaN }), 'INVALID_ARGUMENT');
    await expectBridgeError(
      analyzeText('cat', { overrides: { cat: 'K ZZ9 T' } }),
      'INVALID_ARGUMENT',
    );
    await expect(analyzeText('cat', { strictness: 0 })).resolves.toBeDefined();
    await expect(analyzeText('cat', { strictness: 1 })).resolves.toBeDefined();
  });

  it('passed overrides drive syllables/stress/estimated in the fallback', async () => {
    const analysis = await analyzeText('yeet beat', {
      overrides: { yeet: 'Y IY1 T', beat: 'B IY1 T' },
    });
    expect(analysis.lines[0]).toMatchObject({
      syllables: 2, stress: '11', estimated: false, endWord: 'beat',
    });
    // Still no rhyme engine in the browser: groups stay empty.
    expect(analysis.rhymeGroupCount).toBe(0);
    expect(analysis.dictionaryLoaded).toBe(false);
  });

  it('stored overrides apply when none are passed; explicit {} opts out', async () => {
    await setOverride('yeet', 'Y IY1 T');
    const withStored = analyzeTextLocal('yeet');
    expect(withStored.lines[0]).toMatchObject({
      syllables: 1, stress: '1', estimated: false,
    });
    const optedOut = analyzeTextLocal('yeet', { overrides: {} });
    expect(optedOut.lines[0]).toMatchObject({ stress: '0', estimated: true });
  });
});

describe('rhymeSearch fallback (honest: native dictionary required)', () => {
  it('returns no results and dictionaryLoaded:false', async () => {
    await expect(rhymeSearch({ word: 'cat' })).resolves.toEqual({
      results: [],
      dictionaryLoaded: false,
    });
    await expect(rhymeSearch('cat', { strictness: 0.4, limit: 5 })).resolves.toEqual({
      results: [],
      dictionaryLoaded: false,
    });
  });

  it('still validates its options like the native path', async () => {
    await expectBridgeError(rhymeSearch({ word: 'two words' }), 'INVALID_ARGUMENT');
    await expectBridgeError(rhymeSearch({ word: '' }), 'INVALID_ARGUMENT');
    await expectBridgeError(
      rhymeSearch({ word: 'cat', strictness: 2 }),
      'INVALID_ARGUMENT',
    );
    await expectBridgeError(
      rhymeSearch({ word: 'cat', limit: -1 }),
      'INVALID_ARGUMENT',
    );
    await expectBridgeError(
      rhymeSearch({ word: 'cat', minSyllables: 1.5 }),
      'INVALID_ARGUMENT',
    );
  });
});

describe('pronunciation overrides (localStorage fallback)', () => {
  it('starts empty, sets, lists, deletes', async () => {
    await expect(listOverrides()).resolves.toEqual({});
    await expect(setOverride('yeet', 'Y IY1 T')).resolves.toEqual({
      yeet: 'Y IY1 T',
    });
    await expect(setOverride({ word: 'rizz', phonemes: 'R IH1 Z' })).resolves.toEqual({
      rizz: 'R IH1 Z',
      yeet: 'Y IY1 T',
    });
    await expect(listOverrides()).resolves.toEqual({
      rizz: 'R IH1 Z',
      yeet: 'Y IY1 T',
    });
    await expect(deleteOverride('yeet')).resolves.toEqual({ rizz: 'R IH1 Z' });
    // Deleting a missing override is a no-op, not an error.
    await expect(deleteOverride({ word: 'yeet' })).resolves.toEqual({
      rizz: 'R IH1 Z',
    });
  });

  it('normalizes word and phonemes on write', async () => {
    await expect(setOverride('  Yeet ', 'y  iy1   t')).resolves.toEqual({
      yeet: 'Y IY1 T',
    });
  });

  it('persists under the exported key and survives a fresh import', async () => {
    await setOverride('yeet', 'Y IY1 T');
    expect(storage.getItem(LOCAL_STORAGE_OVERRIDES_KEY)).not.toBeNull();
    vi.resetModules();
    const fresh = await import('../src/native/bridge');
    await expect(fresh.listOverrides()).resolves.toEqual({ yeet: 'Y IY1 T' });
  });

  it('rejects invalid ARPABET and invalid words', async () => {
    await expectBridgeError(setOverride('yeet', 'Y ZZ9 T'), 'INVALID_ARGUMENT');
    await expectBridgeError(setOverride('yeet', 'Y T'), 'INVALID_ARGUMENT'); // no vowel
    await expectBridgeError(setOverride('yeet', 'Y1 IY1 T'), 'INVALID_ARGUMENT');
    await expectBridgeError(setOverride('two words', 'Y IY1 T'), 'INVALID_ARGUMENT');
    await expectBridgeError(setOverride('', 'Y IY1 T'), 'INVALID_ARGUMENT');
    await expect(listOverrides()).resolves.toEqual({}); // nothing half-written
  });

  it('rejects corrupt stored overrides instead of overwriting them', async () => {
    storage.setItem(LOCAL_STORAGE_OVERRIDES_KEY, 'not json {');
    await expectBridgeError(listOverrides(), 'STORAGE_CORRUPT');
    expect(storage.getItem(LOCAL_STORAGE_OVERRIDES_KEY)).toBe('not json {');
  });
});

describe('saved words (localStorage fallback)', () => {
  it('starts empty, adds most-recent-first, removes', async () => {
    let now = 1_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    await expect(listSavedWords()).resolves.toEqual([]);
    await expect(addSavedWord('cat')).resolves.toEqual(['cat']);
    now = 2_000;
    await expect(addSavedWord({ word: 'hat' })).resolves.toEqual(['hat', 'cat']);
    // Re-saving refreshes recency instead of duplicating.
    now = 3_000;
    await expect(addSavedWord('cat')).resolves.toEqual(['cat', 'hat']);
    await expect(removeSavedWord('hat')).resolves.toEqual(['cat']);
    await expect(removeSavedWord({ word: 'hat' })).resolves.toEqual(['cat']);
  });

  it('normalizes on write and persists under the exported key', async () => {
    await expect(addSavedWord('  Cat ')).resolves.toEqual(['cat']);
    expect(storage.getItem(LOCAL_STORAGE_SAVED_WORDS_KEY)).not.toBeNull();
    vi.resetModules();
    const fresh = await import('../src/native/bridge');
    await expect(fresh.listSavedWords()).resolves.toEqual(['cat']);
  });

  it('rejects invalid words', async () => {
    await expectBridgeError(addSavedWord('two words'), 'INVALID_ARGUMENT');
    await expectBridgeError(addSavedWord('abc123'), 'INVALID_ARGUMENT');
    await expectBridgeError(removeSavedWord(''), 'INVALID_ARGUMENT');
  });
});

describe('shareText / pickTextFile fallback (no DOM in node)', () => {
  it('shareText resolves false when no share/clipboard exists', async () => {
    await expect(
      shareText({ filename: 'verse.txt', mimeType: 'text/plain', text: 'cat' }),
    ).resolves.toBe(false);
  });

  it('shareText validates its options', async () => {
    await expectBridgeError(
      shareText({ filename: '', mimeType: 'text/plain', text: 'cat' }),
      'INVALID_ARGUMENT',
    );
    await expectBridgeError(
      shareText(null as unknown as Parameters<typeof shareText>[0]),
      'INVALID_ARGUMENT',
    );
  });

  it('pickTextFile resolves cancelled when no picker exists', async () => {
    await expect(pickTextFile()).resolves.toEqual({ cancelled: true });
  });
});

describe('word/phoneme validators (shared with native rules)', () => {
  it('validateWord trims, lowercases, keeps internal apostrophes', () => {
    expect(validateWord("  Don't ")).toBe("don't");
    expect(() => validateWord("'tis")).toThrow();
    expect(() => validateWord('well-known')).toThrow();
  });

  it('validatePhonemes normalizes and rejects bad tokens', () => {
    expect(validatePhonemes('k ae1 t')).toBe('K AE1 T');
    expect(validatePhonemes('K AE T')).toBe('K AE T'); // digit optional
    expect(isValidPhonemes('AH2 N B AH0 L IY1 V AH0 B AH0 L')).toBe(true);
    expect(isValidPhonemes('K AE3 T')).toBe(false);
    expect(isValidPhonemes('K1 AE1 T')).toBe(false);
    expect(isValidPhonemes('')).toBe(false);
  });
});
