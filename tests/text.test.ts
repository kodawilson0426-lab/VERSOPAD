// Unit tests for src/editor/text.ts (Lane 4) — Lane 7.
// Semantics under test (from text.ts header): bodyJson v2 sections wrap
// blocks; bodyText is lyric lines only (labels excluded), blocks joined
// by "\n", sections separated by one blank line, hard_break -> "\n",
// marks add no characters, empty doc is "", trailing empty paragraph ->
// trailing "\n", M0 docs migrate on read, invalid JSON / non-doc root
// -> "" (never throws). Section-specific behavior (getSections,
// migration shape) is covered in sections.test.ts.
import { describe, expect, it } from 'vitest';
import {
  docJsonToText,
  docObjectToText,
  emptyDocJson,
  textToDocJson,
} from '../src/editor/text';

describe('emptyDocJson', () => {
  it('is a serialized v2 doc: one Verse 1 section, one empty paragraph', () => {
    expect(JSON.parse(emptyDocJson())).toEqual({
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { id: 'section-1', kind: 'verse', label: 'Verse 1' },
          content: [{ type: 'paragraph' }],
        },
      ],
    });
  });

  it('extracts to empty text', () => {
    expect(docJsonToText(emptyDocJson())).toBe('');
  });

  it('matches textToDocJson("")', () => {
    expect(textToDocJson('')).toBe(emptyDocJson());
  });
});

describe('textToDocJson structure', () => {
  const verseSection = (content: unknown[]) => ({
    type: 'section',
    attrs: { id: 'section-1', kind: 'verse', label: 'Verse 1' },
    content,
  });

  it('makes one paragraph per line inside one Verse 1 section', () => {
    expect(JSON.parse(textToDocJson('one\ntwo'))).toEqual({
      type: 'doc',
      content: [
        verseSection([
          { type: 'paragraph', content: [{ type: 'text', text: 'one' }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'two' }] },
        ]),
      ],
    });
  });

  it('makes an empty paragraph for a blank line', () => {
    expect(JSON.parse(textToDocJson('a\n\nb'))).toEqual({
      type: 'doc',
      content: [
        verseSection([
          { type: 'paragraph', content: [{ type: 'text', text: 'a' }] },
          { type: 'paragraph' },
          { type: 'paragraph', content: [{ type: 'text', text: 'b' }] },
        ]),
      ],
    });
  });
});

describe('round trips: docJsonToText(textToDocJson(text)) === text', () => {
  const cases: Array<[string, string]> = [
    ['empty text', ''],
    ['single word', 'hello'],
    ['single line with spaces', 'write all day everyday'],
    ['multi-line', 'first line\nsecond line\nthird line'],
    ['blank line in the middle', 'alpha\n\nomega'],
    ['only a newline', '\n'],
    ['trailing newline', 'first\nsecond\n'],
    ['leading newline', '\nstarts blank'],
    ['leading/trailing spaces on a line', '  indented bar  \nnext'],
    ['tabs', 'too\tmany\tspaces'],
    ['apostrophes and quotes', '"don\'t stop," she said'],
    ['unicode letters', 'café naïve façade'],
    ['emoji', 'fire 🔥 bars 🎤'],
    ['long line', 'word '.repeat(200).trim()],
    ['many lines', Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join('\n')],
  ];

  for (const [name, text] of cases) {
    it(name, () => {
      expect(docJsonToText(textToDocJson(text))).toBe(text);
    });
  }

  it('normalizes CRLF and CR to LF', () => {
    expect(docJsonToText(textToDocJson('a\r\nb\rc'))).toBe('a\nb\nc');
  });
});

describe('docJsonToText on hand-built docs', () => {
  const doc = (content: unknown[]) => JSON.stringify({ type: 'doc', content });
  const para = (...inline: unknown[]) => ({ type: 'paragraph', content: inline });
  const text = (value: string, marks?: unknown[]) =>
    marks === undefined ? { type: 'text', text: value } : { type: 'text', text: value, marks };

  it('joins paragraphs with newlines', () => {
    expect(docJsonToText(doc([para(text('one')), para(text('two'))]))).toBe('one\ntwo');
  });

  it('concatenates multiple text nodes in a paragraph', () => {
    expect(docJsonToText(doc([para(text('hel'), text('lo '), text('world'))]))).toBe(
      'hello world',
    );
  });

  it('ignores marks', () => {
    const marked = para(
      text('bold ', [{ type: 'strong' }]),
      text('and ', [{ type: 'em' }]),
      text('plain'),
    );
    expect(docJsonToText(doc([marked]))).toBe('bold and plain');
  });

  it('treats headings as blocks', () => {
    const heading = { type: 'heading', attrs: { level: 1 }, content: [text('Title')] };
    expect(docJsonToText(doc([heading, para(text('body'))]))).toBe('Title\nbody');
  });

  it('turns hard_break into a newline inside a block', () => {
    expect(docJsonToText(doc([para(text('a'), { type: 'hard_break' }, text('b'))]))).toBe(
      'a\nb',
    );
  });

  it('empty paragraph in the middle is a blank line', () => {
    expect(docJsonToText(doc([para(text('a')), { type: 'paragraph' }, para(text('b'))]))).toBe(
      'a\n\nb',
    );
  });

  it('trailing empty paragraph is a trailing newline', () => {
    expect(docJsonToText(doc([para(text('a')), { type: 'paragraph' }]))).toBe('a\n');
  });

  it('extracts text from unknown block/inline wrappers instead of dropping it', () => {
    const wrapped = {
      type: 'blockquote',
      content: [para(text('kept '), { type: 'span', content: [text('words')] })],
    };
    expect(docJsonToText(doc([wrapped]))).toBe('kept words');
  });

  it('skips non-string text values and non-object children', () => {
    expect(
      docJsonToText(doc([para({ type: 'text', text: 42 }, null, 'junk', text('ok'))])),
    ).toBe('ok');
  });
});

describe('docJsonToText invalid input (never throws, returns "")', () => {
  const invalid: Array<[string, string]> = [
    ['empty string', ''],
    ['not JSON', 'this is not json'],
    ['truncated JSON', '{"type":"doc","content":['],
    ['JSON null', 'null'],
    ['JSON array', '[]'],
    ['JSON string', '"hello"'],
    ['empty object', '{}'],
    ['non-doc root', '{"type":"paragraph","content":[{"type":"text","text":"hi"}]}'],
    ['doc without content', '{"type":"doc"}'],
    ['doc with non-array content', '{"type":"doc","content":"nope"}'],
  ];

  for (const [name, bodyJson] of invalid) {
    it(name, () => {
      expect(() => docJsonToText(bodyJson)).not.toThrow();
      expect(docJsonToText(bodyJson)).toBe('');
    });
  }
});

describe('docObjectToText', () => {
  it('extracts from an already-parsed doc object', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'one' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'two' }] },
      ],
    };
    expect(docObjectToText(doc)).toBe('one\ntwo');
  });

  it('returns "" for non-doc values', () => {
    for (const value of [null, undefined, 42, 'doc', [], {}, { type: 'doc' }]) {
      expect(docObjectToText(value)).toBe('');
    }
  });
});
