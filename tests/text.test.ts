// Unit tests for src/editor/text.ts (Lane 4) — Lane 7.
// Semantics under test (from text.ts header): bodyJson v2 sections wrap
// blocks; bodyText is lyric lines only (labels excluded), blocks joined
// by "\n", sections separated by one blank line, hard_break -> "\n",
// marks add no characters, empty doc is "", trailing empty paragraph ->
// trailing "\n", M0 docs migrate on read, invalid JSON / non-doc root
// -> "" (never throws). Section-specific behavior (getSections,
// migration shape) is covered in sections.test.ts.
import { describe, expect, it } from 'vitest';
import { EditorState, TextSelection } from 'prosemirror-state';
import {
  docJsonToText,
  docObjectToText,
  docObjectToTextAndSections,
  emptyDocJson,
  getSections,
  sectionsFromDocObject,
  textToDocJson,
} from '../src/editor/text';
import {
  decorationPlugin,
  decorationPluginKey,
  lineSegments,
} from '../src/editor/decorations';
import { findReplaceTransaction } from '../src/editor/operations';
import { docFromJson, versoSchema } from '../src/editor/schema';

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

/* ------------------------------------------------------------------ */
/* 100k-word performance (lane G3)                                     */
/*                                                                     */
/* Fixture generated in-test: 100 sections x 100 lines x 10 words =    */
/* 100,000 words / 10,000 lines — the line-heavy worst case for        */
/* decorations and per-keystroke extraction (a novel's 50-word         */
/* paragraphs are strictly easier). Timings are medians of 5 runs      */
/* after one warmup and are logged so the lane note can quote real     */
/* numbers; assertions are loose regression budgets (catch O(n^2)      */
/* blowups, not machine noise), set well above the measured medians    */
/* on the dev VM. See docs/lanes/G3-canvas.md for before/after.        */
/* ------------------------------------------------------------------ */

function bigDocObject() {
  const words = [
    'midnight', 'river', 'carries', 'every', 'secret',
    'toward', 'the', 'sleeping', 'harbor', 'light',
  ];
  const line = words.join(' ');
  return {
    type: 'doc',
    content: Array.from({ length: 100 }, (_, s) => ({
      type: 'section',
      attrs: { id: `section-${s + 1}`, kind: 'chapter', label: `Chapter ${s + 1}` },
      content: Array.from({ length: 100 }, () => ({
        type: 'paragraph',
        content: [{ type: 'text', text: line }],
      })),
    })),
  };
}

function medianMs(run: () => void, runs = 5): number {
  run(); // warmup
  const samples: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    run();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)];
}

describe('100k-word document performance', () => {
  const docObject = bigDocObject();
  const bodyJson = JSON.stringify(docObject);

  it('fixture really is 100k words / 10k lines / 100 sections', () => {
    const text = docObjectToText(docObject);
    expect(text.split(/\s+/).filter(Boolean)).toHaveLength(100_000);
    expect(text.split('\n').filter((l) => l.trim())).toHaveLength(10_000);
    expect(sectionsFromDocObject(docObject)).toHaveLength(100);
    expect(getSections(bodyJson)[99]).toMatchObject({
      startLine: 99 * 101,
      lineCount: 100,
    });
  });

  it('text extraction + section indexing stay linear and fast', () => {
    const extractMs = medianMs(() => void docObjectToText(docObject));
    const sectionsMs = medianMs(() => void sectionsFromDocObject(docObject));
    // The editor onChange path: stringify + extract + sections, per keystroke.
    const onChangeMs = medianMs(() => {
      void JSON.stringify(docObject);
      void docObjectToTextAndSections(docObject);
    });
    const extracted = docObjectToTextAndSections(docObject);
    expect(extracted.stats).toEqual({
      wordCount: 100_000,
      nonEmptyLineCount: 10_000,
    });
    expect(extracted.sections).toEqual(sectionsFromDocObject(docObject));
    expect(extracted.text).toBe(docObjectToText(docObject));
    const fromJsonMs = medianMs(() => void docJsonToText(bodyJson));
    console.log(
      `[perf 100k] docObjectToText=${extractMs.toFixed(1)}ms ` +
        `sectionsFromDocObject=${sectionsMs.toFixed(1)}ms ` +
        `onChangeExtraction=${onChangeMs.toFixed(1)}ms ` +
        `docJsonToText=${fromJsonMs.toFixed(1)}ms`,
    );
    expect(extractMs).toBeLessThan(100);
    expect(sectionsMs).toBeLessThan(100);
    expect(onChangeMs).toBeLessThan(200);
    expect(fromJsonMs).toBeLessThan(200);
  });

  it('decoration rebuild on a keystroke stays fast with rhyme groups', () => {
    const doc = docFromJson(bodyJson);
    const rhymeGroups = Array.from({ length: 10_100 }, (_, i) => i % 8);
    const plugin = decorationPlugin({ rhymeGroups, focusMode: false });
    const state = EditorState.create({
      schema: versoSchema,
      doc,
      plugins: [plugin],
    });
    const segmentsMs = medianMs(() => void lineSegments(doc));
    expect(lineSegments(doc)).toHaveLength(10_000);
    // One typed character: plugin apply rebuilds decorations.
    const keystrokeMs = medianMs(() => {
      void state.apply(state.tr.insertText('x', 2));
    });
    const initMs = medianMs(() => {
      void EditorState.create({
        schema: versoSchema,
        doc,
        plugins: [decorationPlugin({ rhymeGroups, focusMode: true })],
      });
    });
    console.log(
      `[perf 100k] lineSegments=${segmentsMs.toFixed(1)}ms ` +
        `decorationKeystroke=${keystrokeMs.toFixed(1)}ms ` +
        `decorationInit=${initMs.toFixed(1)}ms`,
    );
    expect(segmentsMs).toBeLessThan(100);
    expect(keystrokeMs).toBeLessThan(200);
    expect(initMs).toBeLessThan(200);
  });

  it('find/replace over 100k words stays fast (hit and miss)', () => {
    const doc = docFromJson(bodyJson);
    const state = EditorState.create({ schema: versoSchema, doc });
    let replaced = 0;
    const hitMs = medianMs(() => {
      replaced = findReplaceTransaction(state, 'harbor', 'haven', true).count;
    }, 3);
    expect(replaced).toBe(10_000);
    const missMs = medianMs(() => {
      void findReplaceTransaction(state, 'zzzznotpresent', 'x', true);
    }, 3);
    console.log(
      `[perf 100k] findReplaceAllHit=${hitMs.toFixed(1)}ms ` +
        `findReplaceMiss=${missMs.toFixed(1)}ms`,
    );
    expect(hitMs).toBeLessThan(1000);
    expect(missMs).toBeLessThan(500);
  });
});

describe('decoration plugin incremental rebuild (lane G3)', () => {
  const twoSections = JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'section',
        attrs: { id: 's1', kind: 'verse', label: 'Verse 1' },
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: "don't stop believin'" }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'hold on to that feeling' }] },
          { type: 'paragraph' },
        ],
      },
      {
        type: 'section',
        attrs: { id: 's2', kind: 'hook', label: 'Hook 1' },
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'streetlight people' }] },
        ],
      },
    ],
  });

  function decoratedState(focusMode = false) {
    const doc = docFromJson(twoSections);
    return EditorState.create({
      schema: versoSchema,
      doc,
      plugins: [
        decorationPlugin({
          rhymeGroups: [0, 0, null, null, 1],
          focusMode,
        }),
      ],
    });
  }

  function decorationSummary(state: EditorState) {
    const set = decorationPluginKey.getState(state)!.decorations;
    return set
      .find()
      .map((d) => ({
        from: d.from,
        to: d.to,
        text: state.doc.textBetween(d.from, d.to),
      }))
      .sort((a, b) => a.from - b.from || a.to - b.to);
  }

  it('bars + rhyme end words land on the right text', () => {
    const state = decoratedState();
    const texts = decorationSummary(state).map((d) => d.text);
    // Bar node decorations span whole paragraphs; rhyme inline
    // decorations span only the end word (apostrophe semantics:
    // "believin'" -> believin, "don't" is not the end word).
    expect(texts).toContain("don't stop believin'");
    expect(texts).toContain('believin');
    expect(texts).toContain('feeling');
    expect(texts).toContain('people');
  });

  it('typing in one section keeps other sections decorated correctly', () => {
    const state = decoratedState();
    // Insert at the start of section 2's paragraph.
    const s2Start = state.doc.content.size - 'streetlight people'.length - 2;
    const next = state.apply(state.tr.insertText('bright ', s2Start));
    const texts = decorationSummary(next).map((d) => d.text);
    expect(texts).toContain('believin');
    expect(texts).toContain('feeling');
    expect(texts).toContain('bright streetlight people');
    expect(texts).toContain('people');
  });

  it('splitting a paragraph renumbers bars in that section only', () => {
    const state = decoratedState();
    const before = decorationSummary(state).length;
    // Split first paragraph after "don't" (pos 2 + 5).
    const next = state.apply(state.tr.split(7));
    const texts = decorationSummary(next).map((d) => d.text);
    expect(texts).toContain("don't");
    expect(texts).toContain(" stop believin'");
    expect(texts).toContain('people');
    // One extra bar decoration for the new paragraph.
    expect(decorationSummary(next).length).toBe(before + 1);
  });

  it('focus dimming swaps only when the cursor section changes', () => {
    const state = decoratedState(true);
    const dimmedTexts = (s: EditorState) =>
      decorationPluginKey
        .getState(s)!
        .decorations.find(undefined, undefined, (spec) => spec?.vpKind === 'dimmed')
        .map((d) => s.doc.textBetween(d.from, d.to));
    expect(dimmedTexts(state)).toEqual(['streetlight people']);
    // Move within section 1: same decoration set object, no rebuild.
    const within = state.apply(
      state.tr.setSelection(TextSelection.create(state.doc, 5)),
    );
    expect(decorationPluginKey.getState(within)!.decorations).toBe(
      decorationPluginKey.getState(state)!.decorations,
    );
    // Move into section 2: dimming swaps to section 1.
    const s2Start = state.doc.content.size - 'streetlight people'.length - 1;
    const across = state.apply(
      state.tr.setSelection(TextSelection.create(state.doc, s2Start)),
    );
    expect(dimmedTexts(across)).toEqual([
      "don't stop believin'hold on to that feeling",
    ]);
  });
});

describe('fast-path extraction equivalence (lane G3)', () => {
  const cases: Array<[string, unknown]> = [
    [
      'M0 doc without sections',
      {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'one' }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'two' }] },
        ],
      },
    ],
    [
      'duplicate section ids + untrimmed label',
      {
        type: 'doc',
        content: [
          {
            type: 'section',
            attrs: { id: 'dup', kind: 'verse', label: '  Verse 1  ' },
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'alpha' }] },
            ],
          },
          {
            type: 'section',
            attrs: { id: 'dup', kind: 'hook', label: 'Hook 1' },
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'beta' }] },
            ],
          },
        ],
      },
    ],
    [
      'unknown wrapper keeps its words',
      {
        type: 'doc',
        content: [
          {
            type: 'blockquote',
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'kept' }] },
            ],
          },
        ],
      },
    ],
    [
      'hard breaks and marks',
      {
        type: 'doc',
        content: [
          {
            type: 'section',
            attrs: { id: 's1', kind: 'verse', label: 'Verse 1' },
            content: [
              {
                type: 'paragraph',
                content: [
                  { type: 'text', text: 'bold ', marks: [{ type: 'strong' }] },
                  { type: 'hard_break' },
                  { type: 'text', text: 'next line' },
                ],
              },
            ],
          },
        ],
      },
    ],
    ['invalid root', { type: 'nope', content: [] }],
    ['null', null],
  ];

  for (const [name, doc] of cases) {
    it(name, () => {
      const extracted = docObjectToTextAndSections(doc);
      expect(extracted.text).toBe(docObjectToText(doc));
      expect(extracted.sections).toEqual(sectionsFromDocObject(doc));
    });
  }

  it('countTextStats matches word/line semantics', async () => {
    const { countTextStats } = await import('../src/editor/text');
    expect(countTextStats('')).toEqual({ wordCount: 0, nonEmptyLineCount: 0 });
    expect(countTextStats("don't stop\n\nbelievin' 123")).toEqual({
      wordCount: 3,
      nonEmptyLineCount: 2,
    });
    expect(countTextStats("''' \n  ")).toEqual({
      wordCount: 0,
      nonEmptyLineCount: 1,
    });
  });
});

describe('paragraph stage-light (Pure Focus, lane G3)', () => {
  it('dims non-cursor paragraphs in the current section only', () => {
    const doc = docFromJson(
      JSON.stringify({
        type: 'doc',
        content: [
          {
            type: 'section',
            attrs: { id: 's1', kind: 'chapter', label: 'Chapter 1' },
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'first para' }] },
              { type: 'paragraph', content: [{ type: 'text', text: 'second para' }] },
              { type: 'paragraph', content: [{ type: 'text', text: 'third para' }] },
            ],
          },
          {
            type: 'section',
            attrs: { id: 's2', kind: 'chapter', label: 'Chapter 2' },
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'other chapter' }] },
            ],
          },
        ],
      }),
    );
    const state = EditorState.create({
      schema: versoSchema,
      doc,
      plugins: [
        decorationPlugin({
          rhymeGroups: undefined,
          focusMode: true,
          focusGranularity: 'paragraph',
        }),
      ],
    });
    const set = decorationPluginKey.getState(state)!.decorations;
    const paragraphDimmed = set
      .find(undefined, undefined, (spec) => spec?.vpKind === 'paragraph-dimmed')
      .map((d) => state.doc.textBetween(d.from, d.to));
    // Cursor starts in paragraph 1: paragraphs 2-3 dim, chapter 2 is
    // section-dimmed (not paragraph-dimmed).
    expect(paragraphDimmed).toEqual(['second para', 'third para']);
    const sectionDimmed = set
      .find(undefined, undefined, (spec) => spec?.vpKind === 'dimmed')
      .map((d) => state.doc.textBetween(d.from, d.to));
    expect(sectionDimmed).toEqual(['other chapter']);

    // Move cursor to paragraph 2: dimming follows without doc change.
    const secondParaPos = 2 + 'first para'.length + 2;
    const moved = state.apply(
      state.tr.setSelection(TextSelection.create(state.doc, secondParaPos + 2)),
    );
    const movedDimmed = decorationPluginKey
      .getState(moved)!
      .decorations.find(
        undefined,
        undefined,
        (spec) => spec?.vpKind === 'paragraph-dimmed',
      )
      .map((d) => moved.doc.textBetween(d.from, d.to));
    expect(movedDimmed).toEqual(['first para', 'third para']);
  });
});
