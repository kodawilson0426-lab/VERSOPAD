// Unit tests for M1 sections: getSections + M0->v2 migration
// (src/editor/text.ts, src/editor/sections.ts, src/editor/schema.ts,
// Lane 4) — Lane 7. Pure JSON/ProseMirror-model code, no DOM: the
// editor component itself is not imported here.
//
// Contract (docs/CONTRACT.md M1 addendum): doc content is section+;
// section attrs {id, kind, label}; bodyText is lyric lines only
// (labels excluded, sections separated by one blank line); M0 docs
// wrap into one {kind:"verse", label:"Verse 1"} section on read and
// migration never throws. SectionInfo startLine/lineCount index into
// bodyText lines.
import { describe, expect, it } from 'vitest';
import { docFromJson, versoSchema } from '../src/editor/schema';
import {
  docJsonToText,
  emptyDocJson,
  getSections,
  textToDocJson,
} from '../src/editor/text';

const para = (text?: string) =>
  text === undefined
    ? { type: 'paragraph' }
    : { type: 'paragraph', content: [{ type: 'text', text }] };

const section = (
  id: string,
  kind: string,
  label: string,
  blocks: unknown[],
) => ({ type: 'section', attrs: { id, kind, label }, content: blocks });

const docJson = (content: unknown[]) => JSON.stringify({ type: 'doc', content });

const TWO_SECTIONS = docJson([
  section('s1', 'verse', 'Verse 1', [para('first line'), para('second line')]),
  section('s2', 'hook', 'Hook', [para('hook line')]),
]);

describe('getSections on v2 docs', () => {
  it('reports id/kind/label with bodyText line indexing', () => {
    expect(getSections(TWO_SECTIONS)).toEqual([
      { id: 's1', kind: 'verse', label: 'Verse 1', startLine: 0, lineCount: 2 },
      // Line 2 is the blank separator; the hook starts at line 3.
      { id: 's2', kind: 'hook', label: 'Hook', startLine: 3, lineCount: 1 },
    ]);
  });

  it('startLine/lineCount agree with the actual bodyText lines', () => {
    const bodyText = docJsonToText(TWO_SECTIONS);
    expect(bodyText).toBe('first line\nsecond line\n\nhook line');
    const lines = bodyText.split('\n');
    for (const info of getSections(TWO_SECTIONS)) {
      const slice = lines.slice(info.startLine, info.startLine + info.lineCount);
      expect(slice).not.toContain(''); // no separator inside a section here
      expect(slice.join('\n')).not.toContain(info.label);
    }
  });

  it('counts blank lines inside a section in lineCount', () => {
    const bodyJson = docJson([
      section('s1', 'verse', 'Verse 1', [para('a'), para(), para('b')]),
      section('s2', 'outro', 'Outro', [para('end')]),
    ]);
    expect(docJsonToText(bodyJson)).toBe('a\n\nb\n\nend');
    expect(getSections(bodyJson)).toEqual([
      { id: 's1', kind: 'verse', label: 'Verse 1', startLine: 0, lineCount: 3 },
      { id: 's2', kind: 'outro', label: 'Outro', startLine: 4, lineCount: 1 },
    ]);
  });

  it('supports every contract section kind', () => {
    const kinds = [
      'verse', 'hook', 'chorus', 'bridge', 'intro', 'outro', 'adlibs', 'notes',
    ];
    const bodyJson = docJson(
      kinds.map((kind, i) => section(`s${i}`, kind, kind, [para(kind)])),
    );
    expect(getSections(bodyJson).map((s) => s.kind)).toEqual(kinds);
  });

  it('empty doc is one empty Verse 1 section', () => {
    expect(getSections(emptyDocJson())).toEqual([
      { id: 'section-1', kind: 'verse', label: 'Verse 1', startLine: 0, lineCount: 1 },
    ]);
    expect(getSections(textToDocJson('one\ntwo'))).toEqual([
      { id: 'section-1', kind: 'verse', label: 'Verse 1', startLine: 0, lineCount: 2 },
    ]);
  });
});

describe('M0 migration (old documents still open)', () => {
  const M0_DOC = docJson([para('old line one'), para('old line two')]);

  it('getSections wraps M0 blocks in one Verse 1 section', () => {
    const sections = getSections(M0_DOC);
    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({
      kind: 'verse', label: 'Verse 1', startLine: 0, lineCount: 2,
    });
    expect(typeof sections[0].id).toBe('string');
    expect(sections[0].id).not.toBe('');
  });

  it('bodyText of an M0 doc is unchanged by migration', () => {
    expect(docJsonToText(M0_DOC)).toBe('old line one\nold line two');
  });

  it('docFromJson produces a valid v2 doc node wrapping M0 blocks', () => {
    const doc = docFromJson(M0_DOC);
    expect(() => doc.check()).not.toThrow();
    const json = doc.toJSON() as {
      type: string;
      content: Array<{
        type: string;
        attrs: { id: string; kind: string; label: string };
        content: unknown[];
      }>;
    };
    expect(json.type).toBe('doc');
    expect(json.content).toHaveLength(1);
    expect(json.content[0].type).toBe('section');
    expect(json.content[0].attrs.kind).toBe('verse');
    expect(json.content[0].attrs.label).toBe('Verse 1');
    expect(json.content[0].content).toHaveLength(2);
    // The migrated doc round-trips to the same bodyText and sections.
    expect(docJsonToText(JSON.stringify(json))).toBe('old line one\nold line two');
    expect(getSections(JSON.stringify(json))).toEqual(getSections(M0_DOC));
  });

  it('docFromJson on a v2 doc preserves sections exactly', () => {
    const doc = docFromJson(TWO_SECTIONS);
    expect(() => doc.check()).not.toThrow();
    expect(getSections(JSON.stringify(doc.toJSON()))).toEqual(
      getSections(TWO_SECTIONS),
    );
    expect(docJsonToText(JSON.stringify(doc.toJSON()))).toBe(
      'first line\nsecond line\n\nhook line',
    );
  });

  it('schema doc content is section+', () => {
    expect(versoSchema.nodes.doc.spec.content).toBe('section+');
    expect(versoSchema.nodes.section).toBeDefined();
  });
});

describe('getSections / docFromJson never throw on bad input', () => {
  const invalid = [
    '',
    'not json',
    '{"type":"doc","content":[',
    'null',
    '[]',
    '{}',
    '{"type":"paragraph","content":[{"type":"text","text":"hi"}]}',
    '{"type":"doc"}',
    '{"type":"doc","content":"nope"}',
    '{"type":"doc","content":[]}',
  ];

  for (const bodyJson of invalid) {
    it(JSON.stringify(bodyJson.slice(0, 32)), () => {
      expect(() => getSections(bodyJson)).not.toThrow();
      const sections = getSections(bodyJson);
      expect(sections).toHaveLength(1);
      expect(sections[0]).toMatchObject({ kind: 'verse', label: 'Verse 1' });
      expect(() => docFromJson(bodyJson)).not.toThrow();
      expect(() => docFromJson(bodyJson).check()).not.toThrow();
    });
  }

  it('repairs missing/duplicate section ids deterministically', () => {
    const bodyJson = docJson([
      section('dup', 'verse', 'Verse 1', [para('a')]),
      section('dup', 'hook', 'Hook', [para('b')]),
      { type: 'section', attrs: { kind: 'bridge' }, content: [para('c')] },
    ]);
    const first = getSections(bodyJson);
    const ids = first.map((s) => s.id);
    expect(new Set(ids).size).toBe(3);
    expect(getSections(bodyJson)).toEqual(first); // stable across calls
  });
});
