// Unit tests for contract v3 core (stream S8): document docType +
// metadata end-to-end in the TS bridge fallback (src/native/bridge.ts).
// Native SQLite/Kotlin mirrors the same semantics (doc_type /
// metadata_json columns, DB v3 additive migration); it is verified by
// the Gradle build at integration, not here.
//
// Runs in vitest's node environment: Capacitor reports non-native, so
// every call exercises the localStorage fallback store.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentMetadata, DocumentType } from '../src/contract';
import {
  createDocument,
  DEFAULT_SECTION_KIND_BY_DOC_TYPE,
  DOCUMENT_TYPES,
  isDocumentType,
  isSectionKindV3,
  listDocuments,
  loadDocument,
  LOCAL_STORAGE_KEY,
  MAX_METADATA_JSON_LENGTH,
  saveDocument,
  SECTION_KINDS_V3,
  validateDocumentType,
  validateMetadata,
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

const asMetadata = (value: unknown): DocumentMetadata => value as DocumentMetadata;
const asDocType = (value: unknown): DocumentType => value as DocumentType;

describe('contract v3 defaults (M0/M1 compatibility)', () => {
  it('createDocument(title) defaults to song / {}', async () => {
    const doc = await createDocument('First Verse');
    expect(doc.docType).toBe('song');
    expect(doc.metadata).toEqual({});
    const summaries = await listDocuments();
    expect(summaries).toHaveLength(1);
    expect(summaries[0].docType).toBe('song');
    expect(summaries[0].metadata).toEqual({});
  });

  it('pre-v3 stored records (no docType/metadata) read back as song / {}', async () => {
    storage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify([
        {
          schemaVersion: 1,
          id: 'm0-doc',
          title: 'Old Song',
          bodyJson: '{"type":"doc","content":[{"type":"paragraph"}]}',
          bodyText: 'old line',
          createdAt: 1000,
          updatedAt: 2000,
          wordCount: 2,
        },
      ]),
    );
    const summaries = await listDocuments();
    expect(summaries[0]).toMatchObject({ id: 'm0-doc', docType: 'song', metadata: {} });
    const loaded = await loadDocument('m0-doc');
    expect(loaded.docType).toBe('song');
    expect(loaded.metadata).toEqual({});
    // Autosave without v3 fields keeps the defaults (and the document).
    const saved = await saveDocument({
      id: 'm0-doc',
      title: 'Old Song',
      bodyJson: loaded.bodyJson,
      bodyText: 'old line edited',
    });
    expect(saved.docType).toBe('song');
    expect(saved.metadata).toEqual({});
  });

  it('stored record with invalid docType/metadata is corruption, not a default', async () => {
    const base = {
      schemaVersion: 1,
      id: 'bad-doc',
      title: 'Bad',
      bodyJson: '{}',
      bodyText: '',
      createdAt: 1,
      updatedAt: 1,
      wordCount: 0,
    };
    storage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify([{ ...base, docType: 'screen-play', metadata: {} }]),
    );
    await expectBridgeError(listDocuments(), 'STORAGE_CORRUPT');
    storage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify([{ ...base, docType: 'novel', metadata: { bpm: 9999 } }]),
    );
    await expectBridgeError(listDocuments(), 'STORAGE_CORRUPT');
  });
});

describe('contract v3 create/save round-trip', () => {
  it('creates every document type with metadata and lists it in summaries', async () => {
    for (const docType of DOCUMENT_TYPES) {
      const doc = await createDocument({
        title: `A ${docType}`,
        docType,
        metadata: { tags: [docType], folder: 'Drafts' },
      });
      expect(doc.docType).toBe(docType);
      expect(doc.metadata).toEqual({ tags: [docType], folder: 'Drafts' });
      await expect(loadDocument(doc.id)).resolves.toMatchObject({
        docType,
        metadata: { tags: [docType], folder: 'Drafts' },
      });
    }
    const summaries = await listDocuments();
    expect(summaries.map((s) => s.docType).sort()).toEqual([...DOCUMENT_TYPES].sort());
    expect(summaries.every((s) => s.metadata.folder === 'Drafts')).toBe(true);
  });

  it('accepts createDocument(title, {docType, metadata})', async () => {
    const doc = await createDocument('Chapter One', {
      docType: 'novel',
      metadata: { goalWords: 80_000 },
    });
    expect(doc.docType).toBe('novel');
    expect(doc.metadata.goalWords).toBe(80_000);
  });

  it('round-trips full song + journal-crypto metadata', async () => {
    const song = await createDocument({
      title: 'Beat Song',
      docType: 'song',
      metadata: { bpm: 92.5, key: 'C# minor', timeSignature: '6/8', tags: ['dark', 'dark', ' live '] },
    });
    // Tags normalized: trimmed, deduped, order preserved.
    expect(song.metadata).toEqual({
      bpm: 92.5,
      key: 'C# minor',
      timeSignature: '6/8',
      tags: ['dark', 'live'],
    });

    const journal = await createDocument({
      title: 'Private entry',
      docType: 'journal',
      metadata: {
        private: true,
        crypto: { salt: 'c2FsdHNhbHRzYWx0', iv: 'aXZpdm l2aXZpdg=='.replace(' ', ''), iterations: 210_000 },
      },
    });
    expect(journal.metadata.private).toBe(true);
    expect(journal.metadata.crypto?.iterations).toBe(210_000);
    await expect(loadDocument(journal.id)).resolves.toMatchObject({
      docType: 'journal',
      metadata: { private: true },
    });
  });

  it('saveDocument omitting docType/metadata preserves them (autosave safety)', async () => {
    const doc = await createDocument({
      title: 'Novel',
      docType: 'novel',
      metadata: { goalWords: 50_000, tags: ['wip'] },
    });
    const saved = await saveDocument({
      id: doc.id,
      title: 'Novel',
      bodyJson: doc.bodyJson,
      bodyText: 'it was a dark night',
    });
    expect(saved.docType).toBe('novel');
    expect(saved.metadata).toEqual({ goalWords: 50_000, tags: ['wip'] });
    expect((await listDocuments())[0]).toMatchObject({
      docType: 'novel',
      metadata: { goalWords: 50_000, tags: ['wip'] },
    });
  });

  it('saveDocument with docType/metadata replaces them wholesale', async () => {
    const doc = await createDocument({
      title: 'Draft',
      docType: 'general',
      metadata: { tags: ['a'], folder: 'Old' },
    });
    const saved = await saveDocument({
      id: doc.id,
      title: 'Draft',
      bodyJson: doc.bodyJson,
      bodyText: '',
      docType: 'poem',
      metadata: { tags: ['b'] },
    });
    expect(saved.docType).toBe('poem');
    // Wholesale replace: folder is gone, not merged.
    expect(saved.metadata).toEqual({ tags: ['b'] });
    // Clearing metadata explicitly works too.
    const cleared = await saveDocument({
      id: doc.id,
      title: 'Draft',
      bodyJson: doc.bodyJson,
      bodyText: '',
      metadata: {},
    });
    expect(cleared.docType).toBe('poem');
    expect(cleared.metadata).toEqual({});
  });

  it('returned metadata is a copy; mutating it cannot corrupt the store', async () => {
    const doc = await createDocument({
      title: 'Copy',
      docType: 'song',
      metadata: { tags: ['one'] },
    });
    (doc.metadata.tags as string[]).push('mutated');
    const loaded = await loadDocument(doc.id);
    expect(loaded.metadata.tags).toEqual(['one']);
  });

  it('preserves bounded unknown extension keys', async () => {
    const doc = await createDocument({
      title: 'Ext',
      docType: 'screenplay',
      metadata: asMetadata({
        characters: ['MARA', 'JON'],
        board: { act: 1, pinned: true },
        rating: null,
      }),
    });
    expect(doc.metadata.characters).toEqual(['MARA', 'JON']);
    expect(doc.metadata.board).toEqual({ act: 1, pinned: true });
    expect(doc.metadata.rating).toBeNull();
    // Screenplay title-page shape (array of objects) must round-trip:
    // stream S4 persists metadata.screenplay.titlePage through here.
    const script = await createDocument({
      title: 'Script',
      docType: 'screenplay',
      metadata: asMetadata({
        screenplay: {
          titlePage: [
            { key: 'Title', value: 'Script' },
            { key: 'Author', value: 'colda koda' },
          ],
        },
      }),
    });
    expect(script.metadata.screenplay).toEqual({
      titlePage: [
        { key: 'Title', value: 'Script' },
        { key: 'Author', value: 'colda koda' },
      ],
    });
  });
});

describe('contract v3 validation', () => {
  it('validateDocumentType normalizes case/whitespace and rejects others', () => {
    expect(validateDocumentType(' Novel ')).toBe('novel');
    expect(isDocumentType('journal')).toBe(true);
    expect(isDocumentType('Journal')).toBe(false);
    for (const bad of ['screen-play', '', 42, null, undefined, {}]) {
      expect(() => validateDocumentType(bad)).toThrowError(
        expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
      );
    }
  });

  it('rejects bad docType on create and save', async () => {
    await expectBridgeError(
      createDocument({ title: 'X', docType: asDocType('movie') }),
      'INVALID_ARGUMENT',
    );
    const doc = await createDocument('X');
    await expectBridgeError(
      saveDocument({
        id: doc.id,
        title: 'X',
        bodyJson: doc.bodyJson,
        bodyText: '',
        docType: asDocType('movie'),
      }),
      'INVALID_ARGUMENT',
    );
  });

  it('rejects non-object metadata', async () => {
    for (const bad of [null, [], 'tags', 42]) {
      await expectBridgeError(
        createDocument({ title: 'X', metadata: asMetadata(bad) }),
        'INVALID_ARGUMENT',
      );
    }
    expect(validateMetadata(undefined)).toEqual({});
  });

  it('enforces sane bpm/key/timeSignature/goalWords/private', () => {
    const bad: unknown[] = [
      { bpm: 0 },
      { bpm: 19 },
      { bpm: 401 },
      { bpm: '120' },
      { bpm: Number.NaN },
      { key: 'H major' },
      { key: 'C##' },
      { key: '' },
      { key: 7 },
      { timeSignature: '4-4' },
      { timeSignature: '0/4' },
      { timeSignature: '4/3' },
      { timeSignature: '33/4' },
      { goalWords: -1 },
      { goalWords: 1.5 },
      { goalWords: 10_000_001 },
      { private: 'yes' },
    ];
    for (const metadata of bad) {
      expect(() => validateMetadata(metadata), JSON.stringify(metadata)).toThrowError(
        expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
      );
    }
    expect(validateMetadata({ bpm: 20, key: 'Bb', timeSignature: '3/4' })).toEqual({
      bpm: 20,
      key: 'Bb',
      timeSignature: '3/4',
    });
    expect(validateMetadata({ bpm: 400, key: 'F#m', goalWords: 0, private: false })).toEqual({
      bpm: 400,
      key: 'F#m',
      goalWords: 0,
      private: false,
    });
  });

  it('enforces tags/folder shape and normalization', () => {
    expect(validateMetadata({ tags: [' a ', '', 'a', 'b'] })).toEqual({ tags: ['a', 'b'] });
    expect(validateMetadata({ folder: '  ' })).toEqual({});
    const bad: unknown[] = [
      { tags: 'dark' },
      { tags: ['ok', 3] },
      { tags: Array.from({ length: 51 }, (_, i) => `t${i}`) },
      { tags: ['x'.repeat(65)] },
      { folder: 'x'.repeat(201) },
      { folder: 3 },
    ];
    for (const metadata of bad) {
      expect(() => validateMetadata(metadata)).toThrowError(
        expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
      );
    }
  });

  it('enforces crypto shape exactly', () => {
    const good = { salt: 'c2FsdHNhbHQ=', iv: 'aXZpdml2aXY=', iterations: 210_000 };
    expect(validateMetadata({ crypto: good })).toEqual({ crypto: good });
    const bad: unknown[] = [
      { crypto: { ...good, extra: 1 } },
      { crypto: { salt: good.salt, iv: good.iv } },
      { crypto: { ...good, salt: 'short' } },
      { crypto: { ...good, salt: 'not base64!!' } },
      { crypto: { ...good, iterations: 0 } },
      { crypto: { ...good, iterations: 5_000_001 } },
      { crypto: { ...good, iterations: 1.5 } },
      { crypto: 'encrypted' },
    ];
    for (const metadata of bad) {
      expect(() => validateMetadata(metadata)).toThrowError(
        expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
      );
    }
  });

  it('caps metadata size/shape for extension keys', () => {
    const bad: unknown[] = [
      // Too many keys.
      Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`k${i}`, i])),
      // Oversized string value.
      { note: 'x'.repeat(2049) },
      // Nested too deeply (more than 4 container levels).
      { a: { b: { c: { d: { e: { f: 1 } } } } } },
      // Oversized array.
      { a: Array.from({ length: 201 }, (_, i) => i) },
      // Non-finite number.
      { a: Number.POSITIVE_INFINITY },
      // Serialized size cap: many long strings under the key cap.
      Object.fromEntries(
        Array.from({ length: 32 }, (_, i) => [`k${i}`, 'x'.repeat(600)]),
      ),
    ];
    for (const metadata of bad) {
      expect(() => validateMetadata(metadata)).toThrowError(
        expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
      );
    }
    // Just under the serialized cap is fine.
    const ok = validateMetadata({ note: 'x'.repeat(2048) });
    expect(JSON.stringify(ok).length).toBeLessThanOrEqual(MAX_METADATA_JSON_LENGTH);
  });
});

describe('section kinds v3', () => {
  it('includes v2 kinds plus chapter/scene/stanza/act/part', () => {
    expect(SECTION_KINDS_V3).toEqual([
      'verse', 'hook', 'chorus', 'bridge', 'intro', 'outro', 'adlibs', 'notes',
      'chapter', 'scene', 'stanza', 'act', 'part',
    ]);
    expect(isSectionKindV3('chapter')).toBe(true);
    expect(isSectionKindV3('verse')).toBe(true);
    expect(isSectionKindV3('Chapter')).toBe(false);
    expect(isSectionKindV3('paragraph')).toBe(false);
  });

  it('specialist default section kind per document type', () => {
    expect(DEFAULT_SECTION_KIND_BY_DOC_TYPE).toEqual({
      song: 'verse',
      novel: 'chapter',
      poem: 'stanza',
      screenplay: 'scene',
      journal: 'notes',
      general: 'part',
    });
  });
});
