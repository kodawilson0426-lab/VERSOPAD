/* ToolsHub binder tab: continuity (family: story). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { NARRATIVE_DEPTH_FEATURES, analyzeNarrativeDepth } from "../../../engine/narrativeDepth";
import type { NarrativeDepthFeatureId, PersonGroup } from "../../../engine/narrativeDepth";
import { buildSnapshotRestorePreview, describeSnapshotDiff } from "../../../foundation/snapshotDiff";
import type { SnapshotDiffHunk } from "../../../foundation/snapshotDiff";
import { estimateNarrativeSignals } from "../../../story/continuity";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { PERSON_LABELS, PercentBar, SectionHeading, StatCard, TENSE_LABELS, WAVE16_ROW_CAP, copyText, documentParts, editDistance, formatNumber, headerLabel, percentText, snippetOf, wave16Copy } from "../shared";
import type { DocPart } from "../shared";

const NAME_STOPWORDS: ReadonlySet<string> = new Set([
  "the", "and", "but", "for", "with", "chapter", "scene", "verse",
  "chorus", "bridge", "intro", "outro", "act", "part", "letter",
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
  "sunday", "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
]);

interface NameTrack {
  name: string;
  count: number;
  midSentence: number;
  parts: Set<number>;
  firstLine: number;
  lastLine: number;
}

function trackNames(text: string, parts: readonly DocPart[]): NameTrack[] {
  const partForLine = (line: number): number => {
    let found = 0;
    parts.forEach((part, index) => {
      if (line >= part.startLine) found = index;
    });
    return found;
  };
  const tracks = new Map<string, NameTrack>();
  text.split(/\r\n|\r|\n/).forEach((rawLine, lineIndex) => {
    if (headerLabel(rawLine) !== null) return;
    for (const match of rawLine.matchAll(/[A-Za-z][A-Za-z'’-]*/g)) {
      const raw = match[0].replace(/['’]s$/i, "");
      if (raw.length < 2) continue;
      // Capitalized, not all-caps (headings, acronyms, shouting).
      if (!/^[A-Z]/.test(raw) || raw === raw.toUpperCase()) continue;
      if (NAME_STOPWORDS.has(raw.toLowerCase())) continue;
      const before = rawLine.slice(0, match.index).trimEnd();
      const sentenceStart =
        before === "" || /[.!?…]["”')\]]?$/.test(before) || before.endsWith(":");
      const existing = tracks.get(raw);
      if (existing) {
        existing.count += 1;
        if (!sentenceStart) existing.midSentence += 1;
        existing.parts.add(partForLine(lineIndex));
        existing.lastLine = lineIndex + 1;
      } else {
        tracks.set(raw, {
          name: raw,
          count: 1,
          midSentence: sentenceStart ? 0 : 1,
          parts: new Set([partForLine(lineIndex)]),
          firstLine: lineIndex + 1,
          lastLine: lineIndex + 1,
        });
      }
    }
  });
  return [...tracks.values()]
    .filter((track) => track.midSentence > 0 || track.count >= 3)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const PLACEHOLDER_PATTERN =
  /\b(?:TODO|TBD|FIXME|XXX|TK)\b|\?\?+|\[\s*(?:name|place|date|insert[^\]]*|todo[^\]]*|tk)\s*\]|lorem ipsum/i;

function ContinuityChecks(props: { documentText: string }): JSX.Element {
  const [showAllNames, setShowAllNames] = useState(false);
  const text = props.documentText;

  const view = useMemo(() => {
    const parts = documentParts(text);
    const whole = estimateNarrativeSignals(text);
    const partSignals = parts.map((part) => ({
      part,
      signals: estimateNarrativeSignals(part.text),
    }));
    const shifts: string[] = [];
    for (let i = 1; i < partSignals.length; i++) {
      const before = partSignals[i - 1];
      const after = partSignals[i];
      if (
        before.signals.person !== "inconclusive" &&
        after.signals.person !== "inconclusive" &&
        before.signals.person !== after.signals.person
      ) {
        shifts.push(
          `Voice: ${before.part.id} reads ${PERSON_LABELS[before.signals.person].toLowerCase()}, ` +
          `${after.part.id} reads ${PERSON_LABELS[after.signals.person].toLowerCase()}.`,
        );
      }
      if (
        before.signals.tense !== "inconclusive" &&
        after.signals.tense !== "inconclusive" &&
        before.signals.tense !== after.signals.tense
      ) {
        shifts.push(
          `Tense: ${before.part.id} reads ${TENSE_LABELS[before.signals.tense].toLowerCase()}, ` +
          `${after.part.id} reads ${TENSE_LABELS[after.signals.tense].toLowerCase()}.`,
        );
      }
    }

    const names = trackNames(text, parts);
    const nearSpellings: { a: NameTrack; b: NameTrack }[] = [];
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        const a = names[i].name.toLowerCase();
        const b = names[j].name.toLowerCase();
        if (a.length < 4 || b.length < 4) continue;
        const distance = editDistance(a, b);
        if (distance >= 1 && distance <= 2) {
          nearSpellings.push({ a: names[i], b: names[j] });
        }
      }
    }

    const lineCounts = new Map<string, { text: string; lines: number[] }>();
    text.split(/\r\n|\r|\n/).forEach((rawLine, index) => {
      const line = rawLine.trim();
      if (line === "" || headerLabel(line) !== null) return;
      const key = line.toLowerCase().replace(/[^a-z0-9\s']/g, "").replace(/\s+/g, " ").trim();
      if (key.split(" ").filter(Boolean).length < 4) return;
      const entry = lineCounts.get(key);
      if (entry) entry.lines.push(index + 1);
      else lineCounts.set(key, { text: line, lines: [index + 1] });
    });
    const repeated = [...lineCounts.values()]
      .filter((entry) => entry.lines.length > 1)
      .sort((a, b) => b.lines.length - a.lines.length)
      .slice(0, 10);

    const placeholders: { line: number; text: string }[] = [];
    text.split(/\r\n|\r|\n/).forEach((rawLine, index) => {
      if (PLACEHOLDER_PATTERN.test(rawLine)) {
        placeholders.push({ line: index + 1, text: rawLine.trim() });
      }
    });

    const balance: string[] = [];
    const straightQuotes = (text.match(/"/g) ?? []).length;
    if (straightQuotes % 2 === 1) {
      balance.push(`Straight quote marks: ${straightQuotes} in the piece, an odd number — one quote may be unclosed.`);
    }
    const openCurly = (text.match(/“/g) ?? []).length;
    const closeCurly = (text.match(/”/g) ?? []).length;
    if (openCurly !== closeCurly) {
      balance.push(`Curly quotes: ${openCurly} opening and ${closeCurly} closing — the counts do not match.`);
    }
    const openParen = (text.match(/\(/g) ?? []).length;
    const closeParen = (text.match(/\)/g) ?? []).length;
    if (openParen !== closeParen) {
      balance.push(`Parentheses: ${openParen} opening and ${closeParen} closing — the counts do not match.`);
    }

    return { parts, whole, partSignals, shifts, names, nearSpellings, repeated, placeholders, balance };
  }, [text]);

  if (text.trim() === "") {
    return (
      <div className="vp-tools-stack">
        <SectionHeading
          title="Nothing to check yet"
          explanation="Write a few lines first. Continuity checks then read voice, tense, names, repeats, and leftover markers across the piece."
        />
      </div>
    );
  }

  const shownNames = showAllNames ? view.names : view.names.slice(0, 20);

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Voice and tense across the piece"
        explanation="Estimated from pronoun and verb signals, with quoted dialogue set aside so characters talking cannot flip the read. An estimate to compare against your intent — your intent always wins."
      />
      <div className="vp-tools-stats">
        <StatCard
          name="Voice, whole piece"
          value={PERSON_LABELS[view.whole.person]}
          explanation={`${view.whole.personCounts.first} first-person, ${view.whole.personCounts.second} second-person, and ${view.whole.personCounts.third} third-person signals in ${view.whole.narrationWordCount} narration words.`}
        />
        <StatCard
          name="Tense, whole piece"
          value={TENSE_LABELS[view.whole.tense]}
          explanation={`${view.whole.tenseCounts.past} past, ${view.whole.tenseCounts.present} present, and ${view.whole.tenseCounts.future} future signals. ${view.whole.dialogueWordCount} dialogue words were set aside.`}
        />
        <StatCard
          name="Parts read"
          value={String(view.parts.length)}
          explanation="Headed sections when the piece has headers, otherwise paragraphs."
        />
        <StatCard
          name="Shifts between parts"
          value={String(view.shifts.length)}
          explanation="Places the voice or tense estimate changes from one part to the next."
        />
      </div>

      <SectionHeading
        title="Part by part"
        explanation="The same estimate for each part, so a change of narrator or tense shows where it happens. Short parts may not carry enough signal to read."
      />
      <ul className="vp-tools-list">
        {view.partSignals.map(({ part, signals }) => (
          <li key={part.id} className="vp-tools-row">
            <div className="vp-tools-row__main">
              <span className="vp-tools-row__name">{part.id}</span>
              <span className="vp-tools-row__text">
                {PERSON_LABELS[signals.person]} · {TENSE_LABELS[signals.tense]} ·{" "}
                {signals.narrationWordCount} narration words
                {signals.dialogueWordCount > 0
                  ? `, ${signals.dialogueWordCount} dialogue words set aside`
                  : ""}
              </span>
              <span className="vp-tools-row__text">“{snippetOf(part.text)}”</span>
            </div>
          </li>
        ))}
      </ul>
      {view.shifts.length > 0 ? (
        <>
          <SectionHeading
            title="Shifts worth a look"
            explanation="Each shift may be deliberate — a frame, a letter, a new narrator. These are listed so you can confirm they are the shifts you meant."
          />
          <ul className="vp-tools-list">
            {view.shifts.map((shift) => (
              <li key={shift} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">{shift}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="vp-tools-note">
          No voice or tense shift between parts was read. Parts with too
          little signal are left out of that comparison rather than guessed.
        </p>
      )}

      <SectionHeading
        title="Names in the piece"
        explanation="Capitalized words that appear mid-sentence, tracked across parts. Sentence-start words and all-caps headings are set aside, so a name used only at sentence starts may be missed."
      />
      {view.names.length === 0 ? (
        <p className="vp-tools-note">
          No names spotted yet. When capitalized names appear inside
          sentences, their counts and whereabouts will be listed here.
        </p>
      ) : (
        <>
          <ul className="vp-tools-list">
            {shownNames.map((track) => (
              <li key={track.name} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {track.name} — {track.count} {track.count === 1 ? "mention" : "mentions"}
                  </span>
                  <span className="vp-tools-row__text">
                    First on line {track.firstLine}, last on line {track.lastLine} ·{" "}
                    in {track.parts.size} of {view.parts.length}{" "}
                    {view.parts.length === 1 ? "part" : "parts"}
                    {track.count === 1 ? " · mentioned once — check it is meant to appear only here" : ""}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {view.names.length > shownNames.length && (
            <button
              type="button"
              className="vp-tools-button vp-tools-button--wide"
              onClick={() => setShowAllNames(true)}
            >
              Show all {view.names.length} names ({view.names.length - shownNames.length} more)
            </button>
          )}
        </>
      )}
      {view.nearSpellings.length > 0 && (
        <>
          <SectionHeading
            title="Near-spellings to check"
            explanation="Name pairs spelled almost alike. They may be two different people or places — or one name whose spelling drifted. Only you can say which."
          />
          <ul className="vp-tools-list">
            {view.nearSpellings.slice(0, 10).map(({ a, b }) => (
              <li key={`${a.name}-${b.name}`} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {a.name} ({a.count}) and {b.name} ({b.count})
                  </span>
                  <span className="vp-tools-row__text">
                    {a.name} first appears on line {a.firstLine}; {b.name} on line {b.firstLine}.
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <SectionHeading
        title="Repeated lines"
        explanation="Lines of four or more words that appear word for word more than once. A hook or refrain belongs here on purpose; a pasted paragraph may not."
      />
      {view.repeated.length === 0 ? (
        <p className="vp-tools-note">No exact repeated lines found.</p>
      ) : (
        <ul className="vp-tools-list">
          {view.repeated.map((entry) => (
            <li key={entry.text} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">“{snippetOf(entry.text, 120)}”</span>
                <span className="vp-tools-row__text">
                  {entry.lines.length} times, on lines {entry.lines.join(", ")}.
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Leftovers and balance"
        explanation="Placeholder markers still in the text, and quote or parenthesis counts that do not pair up."
      />
      {view.placeholders.length === 0 && view.balance.length === 0 ? (
        <p className="vp-tools-note">
          No TODO, TBD, XXX, or bracket placeholders found, and quotes
          and parentheses pair up.
        </p>
      ) : (
        <ul className="vp-tools-list">
          {view.placeholders.slice(0, 20).map((marker) => (
            <li key={`${marker.line}-${marker.text}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">Placeholder on line {marker.line}</span>
                <span className="vp-tools-row__text">“{snippetOf(marker.text, 120)}”</span>
              </div>
            </li>
          ))}
          {view.balance.map((note) => (
            <li key={note} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{note}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="vp-tools-note">
        {view.whole.note} Name tracking reads capitalization only, so
        it can miss names and can catch capitalized common words.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Snapshot diff (wave 11 lane 1)                                      */
/* ------------------------------------------------------------------ */

/**
 * Snapshot diff (src/foundation/snapshotDiff.ts): compare an
 * earlier version with the text on screen, line by line, with
 * counts and plain-English change descriptions. This sheet
 * receives only the current text — no snapshot store and no
 * document id — so the earlier version is pasted here by the
 * writer and the section says so instead of pretending to list
 * the piece's snapshots. Two directions are offered and labeled:
 * "what changed since the earlier version" (earlier → current)
 * and a restore preview (current → earlier, what restoring would
 * do), which changes nothing; restoring itself happens from the
 * piece's history. Added and removed lines are labeled in words,
 * never by color alone.
 */

type SnapshotDirection = "changed" | "restore-preview";

const SNAPSHOT_DIRECTIONS: readonly {
  id: SnapshotDirection;
  name: string;
  explanation: string;
}[] = [
  {
    id: "changed",
    name: "What changed since the earlier version",
    explanation: "Reads earlier version → current text: lines added, removed, and changed on the way to what is on screen now.",
  },
  {
    id: "restore-preview",
    name: "Preview restoring the earlier version",
    explanation: "Reads current text → earlier version: what a restore would bring back and what it would replace. Preview only — nothing is restored here.",
  },
];

const SNAPSHOT_CONTEXT_CHOICES: readonly {
  lines: number;
  name: string;
  explanation: string;
}[] = [
  { lines: 0, name: "No surrounding lines", explanation: "Show only the lines that changed." },
  { lines: 2, name: "2 surrounding lines", explanation: "Show two unchanged lines around each change for context." },
  { lines: 5, name: "5 surrounding lines", explanation: "Show five unchanged lines around each change for wider context." },
];

const SNAPSHOT_HUNK_PAGE = 20;

function diffLineText(text: string): string {
  return text.trim() === "" ? "(blank line)" : text;
}

function SnapshotDiff(props: { documentText: string }): JSX.Element {
  const [earlierText, setEarlierText] = useState("");
  const [earlierLabel, setEarlierLabel] = useState("");
  const [direction, setDirection] = useState<SnapshotDirection>("changed");
  const [contextLines, setContextLines] = useState(2);
  const [hunkCap, setHunkCap] = useState(SNAPSHOT_HUNK_PAGE);
  const [status, setStatus] = useState("");

  const hasEarlier = earlierText !== "";
  const options = useMemo(
    () => ({ contextLines, maxHunks: hunkCap, maxLinesPerHunk: 12 }),
    [contextLines, hunkCap],
  );
  const changed = useMemo(
    () => (hasEarlier
      ? describeSnapshotDiff(
          { bodyText: earlierText, label: earlierLabel.trim() || undefined },
          props.documentText,
          options,
        )
      : null),
    [hasEarlier, earlierText, earlierLabel, props.documentText, options],
  );
  const restore = useMemo(
    () => (hasEarlier
      ? buildSnapshotRestorePreview({
          snapshot: {
            bodyText: earlierText,
            label: earlierLabel.trim() || undefined,
          },
          current: { bodyText: props.documentText },
          safety: "unknown",
          options,
        })
      : null),
    [hasEarlier, earlierText, earlierLabel, props.documentText, options],
  );
  const diff = direction === "changed" ? changed : restore?.diff ?? null;

  const pasteEarlier = () => {
    if (!navigator.clipboard?.readText) {
      setStatus(
        "Pasting from the clipboard is not available here. Tap the earlier-version box and paste into it instead.",
      );
      return;
    }
    void navigator.clipboard.readText().then(
      (text) => {
        if (text === "") {
          setStatus("The clipboard was empty, so nothing was pasted.");
        } else {
          setEarlierText(text);
          setHunkCap(SNAPSHOT_HUNK_PAGE);
          setStatus("Earlier version pasted. The comparison below reads it against the current text.");
        }
      },
      () => setStatus(
        "Clipboard paste was not allowed. Tap the earlier-version box and paste into it instead.",
      ),
    );
  };

  const copySummary = () => {
    if (!diff) return;
    const title = direction === "changed"
      ? "What changed since the earlier version"
      : "Restore preview (nothing was restored)";
    const text = [
      title,
      diff.headline,
      ...diff.detailLines,
      "",
      ...diff.hunks.map((hunk) => `- ${hunk.description}`),
      ...(diff.omittedHunks > 0
        ? [`- …and ${diff.omittedHunks} more changes not listed here`]
        : []),
    ].join("\n");
    void copyText(text).then((ok) =>
      setStatus(ok
        ? "Comparison summary copied."
        : "Copy did not work on this device. The comparison is on this card to read."));
  };

  const hunkLines = (hunk: SnapshotDiffHunk): JSX.Element => (
    <>
      {hunk.contextBefore.map((line) => (
        <p
          key={`before-${line.beforeLineNumber}-${line.afterLineNumber}`}
          className="vp-tools-diff-line vp-tools-diff-line--context"
        >
          <span className="vp-tools-diff-line__label">
            Unchanged context, line {line.afterLineNumber}:
          </span>{" "}
          {diffLineText(line.text)}
        </p>
      ))}
      {hunk.removedLines.map((line) => (
        <p
          key={`removed-${line.lineNumber}`}
          className="vp-tools-diff-line vp-tools-diff-line--removed"
        >
          <span className="vp-tools-diff-line__label">
            {direction === "changed"
              ? `Removed — earlier line ${line.lineNumber}:`
              : `Would be replaced — current line ${line.lineNumber}:`}
          </span>{" "}
          {diffLineText(line.text)}
        </p>
      ))}
      {hunk.omittedRemovedLines > 0 && (
        <p className="vp-tools-note">
          …and {hunk.omittedRemovedLines} more{" "}
          {direction === "changed" ? "removed" : "replaced"} line
          {hunk.omittedRemovedLines === 1 ? "" : "s"} in this change,
          counted in the totals above.
        </p>
      )}
      {hunk.addedLines.map((line) => (
        <p
          key={`added-${line.lineNumber}`}
          className="vp-tools-diff-line vp-tools-diff-line--added"
        >
          <span className="vp-tools-diff-line__label">
            {direction === "changed"
              ? `Added — current line ${line.lineNumber}:`
              : `Would come back — earlier line ${line.lineNumber}:`}
          </span>{" "}
          {diffLineText(line.text)}
        </p>
      ))}
      {hunk.omittedAddedLines > 0 && (
        <p className="vp-tools-note">
          …and {hunk.omittedAddedLines} more{" "}
          {direction === "changed" ? "added" : "returning"} line
          {hunk.omittedAddedLines === 1 ? "" : "s"} in this change,
          counted in the totals above.
        </p>
      )}
      {hunk.contextAfter.map((line) => (
        <p
          key={`after-${line.beforeLineNumber}-${line.afterLineNumber}`}
          className="vp-tools-diff-line vp-tools-diff-line--context"
        >
          <span className="vp-tools-diff-line__label">
            Unchanged context, line {line.afterLineNumber}:
          </span>{" "}
          {diffLineText(line.text)}
        </p>
      ))}
    </>
  );

  return (
    <div className="vp-tools-stack vp-tools-wave11-section">
      <SectionHeading
        title="Compare with an earlier version"
        explanation={
          "Paste an earlier version of this piece — from a snapshot, a " +
          "draft, or anywhere else — and read exactly what changed, " +
          "line by line. This sheet cannot see the piece's saved " +
          "snapshots, so nothing is listed or restored here; comparing " +
          "never changes the document."
        }
      />

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-earlier-label">
          Name for the earlier version (optional)
        </label>
        <input
          id="vp-tools-earlier-label"
          className="vp-tools-input"
          type="text"
          value={earlierLabel}
          placeholder="For example “Before the rewrite”"
          autoComplete="off"
          onChange={(event) => setEarlierLabel(event.target.value)}
        />
      </div>

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-earlier-text">
          Earlier version text
        </label>
        <textarea
          id="vp-tools-earlier-text"
          className="vp-tools-input vp-tools-textarea"
          value={earlierText}
          placeholder="Paste the earlier version here"
          autoComplete="off"
          onChange={(event) => {
            setEarlierText(event.target.value);
            setHunkCap(SNAPSHOT_HUNK_PAGE);
          }}
        />
        <p className="vp-tools-note">
          The comparison reads this against the current text of the
          piece, exactly as pasted. Nothing you paste here is saved.
        </p>
      </div>

      <div className="vp-tools-actions">
        <button
          type="button"
          className="vp-tools-button"
          onClick={pasteEarlier}
        >
          Paste earlier version from clipboard
        </button>
        <button
          type="button"
          className="vp-tools-button"
          onClick={() => {
            setEarlierText(props.documentText);
            setHunkCap(SNAPSHOT_HUNK_PAGE);
            setStatus(
              "Current text copied into the earlier-version box. Edit it there to the earlier wording, then read the comparison.",
            );
          }}
        >
          Start from the current text
        </button>
        {hasEarlier && (
          <button
            type="button"
            className="vp-tools-button"
            onClick={() => {
              setEarlierText("");
              setStatus("Earlier version cleared. The document was not changed.");
            }}
          >
            Clear earlier version
          </button>
        )}
      </div>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}

      {!hasEarlier && (
        <p className="vp-tools-note">
          Once an earlier version is pasted, this section shows the
          headline change, line and word counts, and each change with
          its surrounding lines. Saved snapshots themselves live in
          the piece&rsquo;s history.
        </p>
      )}

      {hasEarlier && diff && (
        <>
          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-diff-direction-label">
              Which way to read the comparison
            </span>
            <div
              className="vp-tools-choices"
              role="group"
              aria-labelledby="vp-tools-diff-direction-label"
            >
              {SNAPSHOT_DIRECTIONS.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={direction === choice.id}
                  onClick={() => setDirection(choice.id)}
                >
                  <span className="vp-tools-choice__name">{choice.name}</span>
                  <span className="vp-tools-choice__text">{choice.explanation}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-diff-context-label">
              Surrounding unchanged lines
            </span>
            <div
              className="vp-tools-choices"
              role="group"
              aria-labelledby="vp-tools-diff-context-label"
            >
              {SNAPSHOT_CONTEXT_CHOICES.map((choice) => (
                <button
                  key={choice.lines}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={contextLines === choice.lines}
                  onClick={() => setContextLines(choice.lines)}
                >
                  <span className="vp-tools-choice__name">{choice.name}</span>
                  <span className="vp-tools-choice__text">{choice.explanation}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="vp-tools-card">
            <h4 className="vp-tools-card__title">
              {direction === "changed"
                ? "What changed since the earlier version"
                : restore?.headline}
            </h4>
            {direction === "restore-preview" && restore ? (
              restore.bodyLines.map((line) => (
                <p key={line} className="vp-tools-card__text">{line}</p>
              ))
            ) : (
              <>
                <p className="vp-tools-prompt">{diff.headline}</p>
                {diff.detailLines.map((line) => (
                  <p key={line} className="vp-tools-card__text">{line}</p>
                ))}
              </>
            )}
            {direction === "restore-preview" && (
              <p className="vp-tools-card__text">
                <strong>Preview only.</strong> Nothing has been
                restored and the document is unchanged. Restoring
                itself is done from the piece&rsquo;s history.
              </p>
            )}
            <div className="vp-tools-stats">
              <StatCard
                name="Lines"
                value={`${diff.lines.before} → ${diff.lines.after}`}
                explanation={
                  direction === "changed"
                    ? `Earlier version to current text. ${diff.lines.added} added, ${diff.lines.removed} removed, ${diff.lines.unchanged} unchanged.`
                    : `Current text to restored earlier version. ${diff.lines.added} lines would come back, ${diff.lines.removed} current lines would be replaced.`
                }
              />
              <StatCard
                name="Words"
                value={`${diff.words.before} → ${diff.words.after}`}
                explanation={
                  direction === "changed"
                    ? `${diff.words.added} words added inside changed lines, ${diff.words.removed} removed. Net ${diff.words.delta >= 0 ? "+" : "−"}${Math.abs(diff.words.delta)} words.`
                    : `${diff.words.added} words would come back, ${diff.words.removed} current words would be replaced.`
                }
              />
              <StatCard
                name="Characters"
                value={`${diff.characters.before} → ${diff.characters.after}`}
                explanation={`Net ${diff.characters.delta >= 0 ? "+" : "−"}${Math.abs(diff.characters.delta)} characters, counting every character including spaces.`}
              />
              <StatCard
                name="Share of lines changed"
                value={`${diff.changedLinePercent}%`}
                explanation="Added plus removed lines as a share of the longer version. A description of size, not a grade."
              />
            </div>
            {diff.firstChangedAfterLine !== null && !diff.identical && (
              <p className="vp-tools-card__text">
                First change at line {diff.firstChangedAfterLine} of the{" "}
                {direction === "changed" ? "current text" : "earlier version"}
                {diff.lastChangedAfterLine !== null
                  && diff.lastChangedAfterLine !== diff.firstChangedAfterLine
                  ? `; last change at line ${diff.lastChangedAfterLine}`
                  : ""}
                .
              </p>
            )}
            <div className="vp-tools-actions">
              <button
                type="button"
                className="vp-tools-button"
                onClick={copySummary}
              >
                Copy comparison summary
              </button>
            </div>
          </div>

          {diff.identical ? (
            <p className="vp-tools-note">
              The earlier version and the current text match line for
              line, so there are no changes to list.
            </p>
          ) : (
            <>
              <SectionHeading
                title={`Changes, one by one (${diff.totalHunks})`}
                explanation={
                  direction === "changed"
                    ? "Each change in order, with removed earlier lines and added current lines labeled in words."
                    : "Each change a restore would make, with current lines that would be replaced and earlier lines that would come back, labeled in words."
                }
              />
              <ul className="vp-tools-list">
                {diff.hunks.map((hunk) => (
                  <li key={hunk.index} className="vp-tools-card">
                    <h4 className="vp-tools-card__title">{hunk.description}</h4>
                    {hunkLines(hunk)}
                  </li>
                ))}
              </ul>
              {diff.omittedHunks > 0 && (
                <>
                  <p className="vp-tools-note">
                    {diff.omittedHunks} more change
                    {diff.omittedHunks === 1 ? "" : "s"} not shown yet.
                    The counts above already include them.
                  </p>
                  <button
                    type="button"
                    className="vp-tools-button vp-tools-button--wide"
                    onClick={() => setHunkCap((cap) => cap + SNAPSHOT_HUNK_PAGE)}
                  >
                    Show more changes
                  </button>
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ---------------- Point of view & tense (narrativeDepth) ---------------- */

type NarrativeView = "all" | "person" | "tense" | "movement" | "interiority";

const NARRATIVE_VIEWS: readonly { id: NarrativeView; name: string; explanation: string }[] = [
  { id: "all", name: "All readings", explanation: "Person, tense, movement, and interiority one after another." },
  { id: "person", name: "Person", explanation: "Which pronouns the narration and the dialogue each use, and in which roles." },
  { id: "tense", name: "Tense & aspect", explanation: "Verb phrases by tense, aspect, and voice, narration and dialogue apart." },
  { id: "movement", name: "Movement", explanation: "How the leading narration person and tense run, change, and return across lines and parts." },
  { id: "interiority", name: "Interiority & time words", explanation: "Inner-access verbs, free-indirect and direct-address candidates, and temporal framing words." },
];

const PERSON_GROUP_LABELS: Record<PersonGroup, { name: string; explanation: string }> = {
  first: { name: "First person", explanation: "I, me, my, we, us, our — the teller inside the telling." },
  second: { name: "Second person", explanation: "You, your, y'all — the one spoken to, or generic “you” as written." },
  third: { name: "Third person", explanation: "He, she, it, they and their forms — the ones spoken about." },
  indefinite: { name: "Indefinite", explanation: "One, someone, everyone and kin — no particular person named." },
};

const PERSON_ID_LABELS: Record<string, string> = {
  "first-singular": "First person, singular (I)",
  "first-plural": "First person, plural (we)",
  second: "Second person (you)",
  "third-masculine": "Third person, masculine (he)",
  "third-feminine": "Third person, feminine (she)",
  "third-neuter": "Third person, neuter (it)",
  "third-plural": "Third person, plural (they)",
  indefinite: "Indefinite (one, someone)",
};

const PRONOUN_ROLE_LABELS: Record<string, string> = {
  subject: "Subject (I, she, they)",
  object: "Object (me, her, them)",
  possessive: "Possessive (my, hers, theirs)",
  reflexive: "Reflexive (myself, herself)",
  "subject-or-object": "Subject or object, same spelling (you, it)",
  "object-or-possessive": "Object or possessive, same spelling (her)",
};

const NARRATIVE_TENSE_LABELS: Record<string, string> = {
  present: "Present",
  past: "Past",
  future: "Future (will, going to)",
  conditional: "Conditional (would)",
  modal: "Other modal (might, must, can)",
  imperative: "Imperative (commands)",
  nonfinite: "Nonfinite (infinitives, participles — no tense of their own)",
  ambiguous: "Ambiguous spelling (read, put — present or past)",
};

const ASPECT_LABELS: Record<string, string> = {
  simple: "Simple (walked, walks)",
  progressive: "Progressive (was walking)",
  perfect: "Perfect (had walked)",
  "perfect-progressive": "Perfect-progressive (had been walking)",
  ambiguous: "Aspect left open by the spelling (she's gone)",
};

const INTERIORITY_LABELS: Record<string, string> = {
  cognition: "Cognition (knew, wondered, remembered)",
  emotion: "Emotion (feared, hoped, loved)",
  perception: "Perception (noticed, heard, seemed)",
  volition: "Volition (wanted, wished, refused)",
};

const TEMPORAL_LABELS: Record<string, string> = {
  proximal: "Near the teller's moment (now, tomorrow, here)",
  distal: "Away from the teller's moment (yesterday, that day, long ago)",
  sequence: "Ordering events (meanwhile, years later, suddenly)",
  "frequency-or-duration": "Frequency or duration (always, every day, for a while)",
};

const NARRATIVE_LINE_CAP = 1500;

function NarrativeSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<NarrativeView>("all");
  const [declaredPerson, setDeclaredPerson] = useState<PersonGroup | "">("");
  const [declaredTense, setDeclaredTense] = useState<"present" | "past" | "">("");
  const [extraVerbs, setExtraVerbs] = useState("");
  const [excludedWords, setExcludedWords] = useState("");
  const [featureId, setFeatureId] = useState<NarrativeDepthFeatureId>(
    NARRATIVE_DEPTH_FEATURES[0].id,
  );
  const [status, setStatus] = useState("");

  const allLines = useMemo(() => {
    const parts = documentParts(props.documentText);
    const lines: { text: string; section: string }[] = [];
    if (parts.length === 0) {
      for (const line of props.documentText.split(/\r\n|\r|\n/)) {
        lines.push({ text: line, section: "" });
      }
    } else {
      for (const part of parts) {
        for (const line of part.text.split(/\r\n|\r|\n/)) {
          lines.push({ text: line, section: part.id });
        }
      }
    }
    return lines;
  }, [props.documentText]);
  const capped = allLines.length > NARRATIVE_LINE_CAP;

  const analysis = useMemo(
    () => analyzeNarrativeDepth({
      lines: allLines.slice(0, NARRATIVE_LINE_CAP),
      ...(declaredPerson !== "" ? { declaredNarrationPerson: declaredPerson } : {}),
      ...(declaredTense !== "" ? { declaredNarrationTense: declaredTense } : {}),
      additionalVerbs: extraVerbs.split(",").map((word) => word.trim()).filter(Boolean),
      excludedWords: excludedWords.split(",").map((word) => word.trim()).filter(Boolean),
    }),
    [allLines, declaredPerson, declaredTense, extraVerbs, excludedWords],
  );
  const pov = analysis.pointOfView;
  const tense = analysis.tenseAspect;
  const movement = analysis.movement;
  const interiority = analysis.interiority;
  const feature = NARRATIVE_DEPTH_FEATURES.find((item) => item.id === featureId)
    ?? NARRATIVE_DEPTH_FEATURES[0];
  const show = (id: Exclude<NarrativeView, "all">): boolean =>
    view === "all" || view === id;

  const streamRows = (
    title: string,
    explanation: string,
    stream: typeof pov.narration,
    dialogueStream: typeof pov.dialogue,
  ): JSX.Element => (
    <>
      <SectionHeading title={title} explanation={explanation} />
      <ul className="vp-tools-list">
        {stream.groups.map((group) => {
          const inDialogue = dialogueStream.groups.find(
            (item) => item.group === group.group,
          );
          return (
            <li key={group.group} className="vp-tools-row vp-tools-row--stack">
              <span className="vp-tools-row__name">
                {PERSON_GROUP_LABELS[group.group].name} — {group.count} in the
                narration ({percentText(group.share)} of its pronouns)
                {inDialogue && inDialogue.count > 0
                  ? `, ${inDialogue.count} in dialogue`
                  : ""}
              </span>
              <span className="vp-tools-row__text">
                {PERSON_GROUP_LABELS[group.group].explanation}
              </span>
              <PercentBar
                percent={group.share * 100}
                label={`${PERSON_GROUP_LABELS[group.group].name} is ${percentText(group.share)} of narration pronouns`}
              />
            </li>
          );
        })}
      </ul>
    </>
  );

  return (
    <section
      className="vp-tools-stack vp-tools-wave16-section"
      aria-label="Point of view and tense"
    >
      <SectionHeading
        title="Point of view & tense"
        explanation="Who tells it and when the telling stands: pronouns and verb phrases counted with narration and quoted dialogue kept apart, so a character saying “I am leaving tomorrow” does not move a third-person past narration. Movement, inner-access verbs, and time words are described beside them. Nothing here is graded — a tense change at every part and one tense held throughout are both structures with traditions behind them."
      />
      {capped && (
        <p className="vp-tools-note">
          This piece has {allLines.length} lines; the reading covers the
          first {NARRATIVE_LINE_CAP} so the sheet stays quick. Counts below
          describe that opening stretch, not the whole piece.
        </p>
      )}
      <p className="vp-tools-note">
        Line numbers count the lines read here, with section heading lines
        set aside, so a number may sit a few lines above the same line in
        the editor.
      </p>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-narrative-view-label">
          Which reading to show
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-narrative-view-label">
          {NARRATIVE_VIEWS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={view === option.id}
              onClick={() => setView(option.id)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-narrative-declared-person">
          Narration person you are aiming at (optional, your declaration)
        </label>
        <select
          id="vp-tools-narrative-declared-person"
          className="vp-tools-input"
          value={declaredPerson}
          onChange={(event) => setDeclaredPerson(event.target.value as PersonGroup | "")}
        >
          <option value="">No declaration — just describe what is there</option>
          {(Object.keys(PERSON_GROUP_LABELS) as PersonGroup[]).map((group) => (
            <option key={group} value={group}>
              {PERSON_GROUP_LABELS[group].name} — {PERSON_GROUP_LABELS[group].explanation}
            </option>
          ))}
        </select>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-narrative-declared-tense">
          Governing narration tense you are aiming at (optional)
        </label>
        <select
          id="vp-tools-narrative-declared-tense"
          className="vp-tools-input"
          value={declaredTense}
          onChange={(event) => setDeclaredTense(event.target.value as "present" | "past" | "")}
        >
          <option value="">No declaration — just describe what is there</option>
          <option value="present">Present — the telling stands inside the scene</option>
          <option value="past">Past — the telling stands after the scene</option>
        </select>
        <p className="vp-tools-note">
          A declaration is compared, never enforced: a flashback, a quoted
          letter, and a deliberate present-tense interlude all read
          “otherwise” without anything being amiss.
        </p>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-narrative-extra-verbs">
          Verbs to add for this reading (optional, comma-separated base forms)
        </label>
        <input
          id="vp-tools-narrative-extra-verbs"
          className="vp-tools-input"
          type="text"
          value={extraVerbs}
          placeholder="For example “glimmer, unspool”"
          autoComplete="off"
          aria-describedby="vp-tools-narrative-verbs-note"
          onChange={(event) => setExtraVerbs(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-narrative-verbs-note">
          The verb list is an authored starting vocabulary; a verb it does
          not list stays invisible until you add it here. Regular endings
          are generated for added verbs.
        </p>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-narrative-excluded">
          Words to leave out of every list (optional, comma-separated)
        </label>
        <input
          id="vp-tools-narrative-excluded"
          className="vp-tools-input"
          type="text"
          value={excludedWords}
          placeholder="For a word you use in a sense the lists do not mean"
          autoComplete="off"
          onChange={(event) => setExcludedWords(event.target.value)}
        />
      </div>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      {pov.writtenLineCount === 0 ? (
        <p className="vp-tools-note">
          No written lines yet. Person, tense, and temporal framing will
          appear as lines arrive.
        </p>
      ) : (
        <>
          {analysis.summary.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
          <div className="vp-tools-stats">
            <StatCard
              name="Written lines"
              value={String(pov.writtenLineCount)}
              explanation={`${pov.wordCount} words: ${pov.narrationWordCount} narration, ${pov.dialogueWordCount} in dialogue (${percentText(pov.dialogueShare)}).`}
            />
            <StatCard
              name="Narration pronouns"
              value={String(pov.narration.pronounCount)}
              explanation={`${formatNumber(pov.narration.pronounsPer100Words)} per 100 narration words; ${pov.narration.subjectPronounCount} are subject pronouns.`}
            />
            <StatCard
              name="Narration verb phrases"
              value={String(tense.narration.phraseCount)}
              explanation={`${tense.narration.finiteCount} carry a tense reading; ${tense.narration.passiveCount} passive candidates, ${tense.narration.negatedCount} negated.`}
            />
            <StatCard
              name="Leading narration"
              value={[
                ...pov.narration.leadingSubjectGroups.map(
                  (group) => PERSON_GROUP_LABELS[group].name,
                ),
                ...tense.narration.leadingFiniteCategories.map(
                  (category) => NARRATIVE_TENSE_LABELS[category] ?? category,
                ),
              ].join(" · ") || "No single leading reading"}
              explanation="Read from narration subject pronouns and finite verb phrases; ties are shown as ties."
            />
          </div>

          {show("person") && (
            <>
              {streamRows(
                "Person in narration and dialogue",
                "Pronoun groups in each stream, counted apart before they are ever counted together. Singular “they”, generic “you”, and editorial “we” are counted exactly as written.",
                pov.narration,
                pov.dialogue,
              )}
              <SectionHeading
                title="Pronouns by kind and role"
                explanation="The narration in detail: which persons, and whether they act, are acted on, possess, or reflect."
              />
              <div className="vp-tools-chiprow">
                {pov.narration.persons.filter((item) => item.count > 0).map((item) => (
                  <span key={item.person} className="vp-tools-tag">
                    {PERSON_ID_LABELS[item.person] ?? item.person}: {item.count}
                  </span>
                ))}
                {pov.narration.roles.filter((item) => item.count > 0).map((item) => (
                  <span key={item.role} className="vp-tools-tag">
                    {PRONOUN_ROLE_LABELS[item.role] ?? item.role}: {item.count}
                  </span>
                ))}
              </div>
              <p className="vp-tools-note">
                Dialogue carries {pov.dialogue.pronounCount} pronouns
                ({formatNumber(pov.dialogue.pronounsPer100Words)} per 100
                dialogue words)
                {pov.dialogue.leadingSubjectGroups.length > 0
                  ? `, leading with ${pov.dialogue.leadingSubjectGroups.map((group) => PERSON_GROUP_LABELS[group].name.toLowerCase()).join(" and ")}`
                  : ""}
                . Lines whose narration leads with each person:{" "}
                {pov.narrationLeadingLineCounts
                  .filter((item) => item.count > 0)
                  .map((item) => `${PERSON_GROUP_LABELS[item.group].name.toLowerCase()} ${item.count}`)
                  .join(", ") || "none settled yet"}
                . Names and noun subjects carry point of view too and are
                not counted here.
              </p>
            </>
          )}

          {show("tense") && (
            <>
              <SectionHeading
                title="Tense in narration and dialogue"
                explanation="Finite verb phrases by category in each stream. Ambiguous spellings stay ambiguous unless the subject settles them; nonfinite forms carry no tense and sit outside the shares."
              />
              <ul className="vp-tools-list">
                {tense.narration.categories
                  .filter((item) => item.count > 0)
                  .map((item) => {
                    const inDialogue = tense.dialogue.categories.find(
                      (entry) => entry.category === item.category,
                    );
                    return (
                      <li key={item.category} className="vp-tools-row vp-tools-row--stack">
                        <span className="vp-tools-row__name">
                          {NARRATIVE_TENSE_LABELS[item.category] ?? item.category} — {item.count}{" "}
                          in the narration ({percentText(item.shareOfFinite)} of its
                          finite phrases)
                          {inDialogue && inDialogue.count > 0
                            ? `, ${inDialogue.count} in dialogue`
                            : ""}
                        </span>
                        <PercentBar
                          percent={item.shareOfFinite * 100}
                          label={`${NARRATIVE_TENSE_LABELS[item.category] ?? item.category} is ${percentText(item.shareOfFinite)} of finite narration phrases`}
                        />
                      </li>
                    );
                  })}
              </ul>
              <div className="vp-tools-chiprow">
                {tense.narration.aspects.filter((item) => item.count > 0).map((item) => (
                  <span key={item.aspect} className="vp-tools-tag">
                    {ASPECT_LABELS[item.aspect] ?? item.aspect}: {item.count}
                  </span>
                ))}
              </div>
              <p className="vp-tools-note">
                {tense.narration.imperativeCount} imperatives,{" "}
                {tense.narration.nonfiniteCount} nonfinite forms, and{" "}
                {tense.narration.ambiguousCount} ambiguous spellings sit in
                the narration beside the finite count. Dialogue carries{" "}
                {tense.dialogue.finiteCount} finite phrases of{" "}
                {tense.dialogue.phraseCount}.
              </p>
              {tense.headWords.length > 0 && (
                <>
                  <SectionHeading
                    title="Most-used head verbs"
                    explanation="The base forms behind the verb phrases, most frequent first. A verb the list does not know is invisible here until added above."
                  />
                  <div className="vp-tools-chiprow">
                    {tense.headWords.slice(0, WAVE16_ROW_CAP).map((item) => (
                      <span key={item.word} className="vp-tools-tag">
                        {item.word}: {item.count}
                      </span>
                    ))}
                  </div>
                </>
              )}
              {tense.narrationPersonTense.length > 0 && (
                <p className="vp-tools-note">
                  Finite narration phrases by pronoun subject:{" "}
                  {tense.narrationPersonTense
                    .slice(0, WAVE16_ROW_CAP)
                    .map((item) => `${PERSON_GROUP_LABELS[item.group].name.toLowerCase()} ${item.category} ${item.count}`)
                    .join(", ")}
                  .
                </p>
              )}
            </>
          )}

          {show("movement") && (
            <>
              <SectionHeading
                title="How person and tense move"
                explanation="Each written line contributes its single leading narration reading; ties and pronoun-free lines contribute neither, and blank lines neither extend nor break a run. Movement is where flashbacks, frame stories, and interludes show up in the counts."
              />
              <div className="vp-tools-stats">
                <StatCard
                  name="Person changes"
                  value={String(movement.person.transitions.length)}
                  explanation={movement.person.runs.length > 0
                    ? `Longest run: ${PERSON_GROUP_LABELS[movement.person.runs[0].value].name.toLowerCase()} for ${movement.person.runs[0].length} written lines (lines ${movement.person.runs[0].startLineIndex + 1}–${movement.person.runs[0].endLineIndex + 1}).`
                    : "No run of two or more lines sharing one leading person yet."}
                />
                <StatCard
                  name="Tense changes"
                  value={String(movement.tense.transitions.length)}
                  explanation={movement.tense.runs.length > 0
                    ? `Longest run: ${movement.tense.runs[0].value} for ${movement.tense.runs[0].length} written lines (lines ${movement.tense.runs[0].startLineIndex + 1}–${movement.tense.runs[0].endLineIndex + 1}).`
                    : "No run of two or more lines sharing one leading tense yet."}
                />
                <StatCard
                  name="Lines carrying several tenses"
                  value={String(movement.multiTenseLineIndices.length)}
                  explanation={movement.multiTenseLineIndices.length > 0
                    ? `Lines ${movement.multiTenseLineIndices.slice(0, WAVE16_ROW_CAP).map((index) => index + 1).join(", ")} hold two or more finite narration tenses at once.`
                    : "No line holds two finite narration tenses at once."}
                />
              </div>
              {[...movement.person.transitions.slice(0, 8).map((item) => ({
                key: `person-${item.fromLineIndex}-${item.toLineIndex}`,
                text: `Person: ${PERSON_GROUP_LABELS[item.from].name.toLowerCase()} to ${PERSON_GROUP_LABELS[item.to].name.toLowerCase()} between lines ${item.fromLineIndex + 1} and ${item.toLineIndex + 1}.`,
              })), ...movement.tense.transitions.slice(0, 8).map((item) => ({
                key: `tense-${item.fromLineIndex}-${item.toLineIndex}`,
                text: `Tense: ${item.from} to ${item.to} between lines ${item.fromLineIndex + 1} and ${item.toLineIndex + 1}.`,
              }))].map((row) => (
                <p key={row.key} className="vp-tools-note">{row.text}</p>
              ))}
              {[...movement.person.returns, ...movement.tense.returns].length > 0 && (
                <p className="vp-tools-note">
                  Returns after an absence of two or more written lines:{" "}
                  {movement.person.returns
                    .map((item) => `${PERSON_GROUP_LABELS[item.value].name.toLowerCase()} returns ${item.returnCount} ${item.returnCount === 1 ? "time" : "times"} (longest absence ${item.longestAbsence} lines)`)
                    .concat(movement.tense.returns.map(
                      (item) => `${item.value} tense returns ${item.returnCount} ${item.returnCount === 1 ? "time" : "times"} (longest absence ${item.longestAbsence} lines)`,
                    ))
                    .join("; ")}
                  .
                </p>
              )}
              {movement.declared && (
                <p className="vp-tools-note">
                  Against your declaration:{" "}
                  {movement.declared.declaredPerson
                    ? `${movement.declared.personMatchingLines} lines lead with ${PERSON_GROUP_LABELS[movement.declared.declaredPerson].name.toLowerCase()}, ${movement.declared.personOtherLines} lead otherwise, ${movement.declared.personUnsettledLines} have no single leading person. `
                    : ""}
                  {movement.declared.declaredTense
                    ? `${movement.declared.tenseMatchingLines} lines lead with the ${movement.declared.declaredTense}, ${movement.declared.tenseOtherLines} lead otherwise, ${movement.declared.tenseUnsettledLines} have no single leading tense.`
                    : ""}
                </p>
              )}
              {movement.sections.length > 1 && (
                <>
                  <SectionHeading
                    title="Part by part"
                    explanation="Your headed sections or paragraphs, each with its own leading narration person and tense."
                  />
                  <ul className="vp-tools-list">
                    {movement.sections.slice(0, WAVE16_ROW_CAP).map((section) => (
                      <li key={section.name} className="vp-tools-row">
                        <div className="vp-tools-row__main">
                          <span className="vp-tools-row__name">{section.name}</span>
                          <span className="vp-tools-row__text">
                            {section.lineCount} lines, {section.wordCount} words,{" "}
                            {percentText(section.dialogueShare)} dialogue · leads{" "}
                            {section.narrationLeadingGroups.map((group) => PERSON_GROUP_LABELS[group].name.toLowerCase()).join(" and ") || "no settled person"}
                            {" · "}
                            {section.narrationLeadingCategories.join(" and ") || "no settled tense"}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {movement.sections.length > WAVE16_ROW_CAP && (
                    <p className="vp-tools-note">
                      {movement.sections.length - WAVE16_ROW_CAP} more parts are not listed.
                    </p>
                  )}
                </>
              )}
            </>
          )}

          {show("interiority") && (
            <>
              <SectionHeading
                title="Interiority and distance"
                explanation="Verbs that report inner access, with the person they attach to. They report access, not whose mind it is, so limited and omniscient third-person narration are not distinguished here."
              />
              <div className="vp-tools-chiprow">
                {interiority.narrationKinds.filter((item) => item.count > 0).map((item) => (
                  <span key={item.kind} className="vp-tools-tag">
                    {INTERIORITY_LABELS[item.kind] ?? item.kind}: {item.count} in narration
                  </span>
                ))}
                {interiority.dialogueKinds.filter((item) => item.count > 0).map((item) => (
                  <span key={`dialogue-${item.kind}`} className="vp-tools-tag">
                    {INTERIORITY_LABELS[item.kind] ?? item.kind}: {item.count} in dialogue
                  </span>
                ))}
              </div>
              <p className="vp-tools-note">
                {interiority.speechVerbCount} speech-verb phrases in the
                narration
                {interiority.speechVerbWords.length > 0
                  ? ` (${interiority.speechVerbWords.slice(0, 8).map((item) => `${item.word} ${item.count}`).join(", ")})`
                  : ""}
                ; {interiority.existentialThereCount} existential “there”
                openings; {interiority.narratorIntrusions.length} narrator
                intrusions
                {interiority.narratorIntrusions.length > 0
                  ? ` (${[...new Set(interiority.narratorIntrusions.map((item) => `“${item.phrase}”`))].slice(0, 8).join(", ")})`
                  : ""}
                .
              </p>
              {interiority.freeIndirectCandidates.length > 0 && (
                <>
                  <SectionHeading
                    title="Free-indirect candidates"
                    explanation="Third-person past or conditional narration carrying a question, an exclamation, or a near-the-teller time word. A narrator's rhetorical question carries the same marks; each candidate is yours to confirm."
                  />
                  <ul className="vp-tools-list">
                    {interiority.freeIndirectCandidates.slice(0, 8).map((candidate) => (
                      <li key={candidate.lineIndex} className="vp-tools-row vp-tools-row--stack">
                        <span className="vp-tools-row__name">Line {candidate.lineIndex + 1}</span>
                        <span className="vp-tools-evidence">{snippetOf(candidate.text, 160)}</span>
                        <span className="vp-tools-row__text">{candidate.reasons.join("; ")}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {interiority.directAddressCandidates.length > 0 && (
                <>
                  <SectionHeading
                    title="Direct-address candidates"
                    explanation="Narration lines that turn to “you”. Generic “you” carries the same spelling; the reading cannot tell them apart."
                  />
                  <ul className="vp-tools-list">
                    {interiority.directAddressCandidates.slice(0, 8).map((candidate) => (
                      <li key={candidate.lineIndex} className="vp-tools-row vp-tools-row--stack">
                        <span className="vp-tools-row__name">
                          Line {candidate.lineIndex + 1} · {candidate.secondPersonCount}{" "}
                          second-person {candidate.secondPersonCount === 1 ? "pronoun" : "pronouns"}
                        </span>
                        <span className="vp-tools-evidence">{snippetOf(candidate.text, 160)}</span>
                        <span className="vp-tools-row__text">{candidate.reasons.join("; ")}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <SectionHeading
                title="Temporal framing"
                explanation="Time words that anchor the telling, split between narration and dialogue. Ordinary words with other jobs are candidates whose list membership is the whole evidence."
              />
              <ul className="vp-tools-list">
                {interiority.temporalKinds.map((item) => (
                  <li key={item.kind} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {TEMPORAL_LABELS[item.kind] ?? item.kind}
                      </span>
                      <span className="vp-tools-row__text">
                        {item.narrationCount} in narration, {item.dialogueCount} in dialogue
                        {interiority.temporalHits.some((hit) => hit.kind === item.kind)
                          ? ` · ${[...new Set(interiority.temporalHits.filter((hit) => hit.kind === item.kind).map((hit) => hit.phrase))].slice(0, 8).join(", ")}`
                          : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <SectionHeading
            title="What these readings mean"
            explanation="The practice each reading comes from, how it is seen on the page, and where that sight runs out."
          />
          <div className="vp-tools-choices" role="group" aria-label="Narrative readings explained">
            {NARRATIVE_DEPTH_FEATURES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="vp-tools-choice"
                aria-pressed={feature.id === item.id}
                onClick={() => setFeatureId(item.id)}
              >
                <span className="vp-tools-choice__name">{item.name}</span>
                <span className="vp-tools-choice__text">{item.tradition}</span>
              </button>
            ))}
          </div>
          <div className="vp-tools-card">
            <span className="vp-tools-row__name">{feature.name}</span>
            <p className="vp-tools-card__text">{feature.definition}</p>
            <p className="vp-tools-card__text"><strong>How it is seen:</strong> {feature.detection}</p>
            <p className="vp-tools-card__text"><strong>Where sight runs out:</strong> {feature.limits}</p>
            <p className="vp-tools-evidence">“{feature.example}”</p>
          </div>

          {analysis.notes.map((note) => (
            <p key={note} className="vp-tools-note">{note}</p>
          ))}
          {analysis.assumptions.map((assumption) => (
            <p key={assumption} className="vp-tools-note">{assumption}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave16Copy(
              analysis.summary.join("\n"),
              "Point of view and tense summary copied as plain text.",
              setStatus,
            )}
          >
            Copy point of view & tense summary
          </button>
        </>
      )}
    </section>
  );
}

/** Binder panel: the continuity tab, mounted only when visited. */
const ContinuityPanel = memo(function ContinuityPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--story">
      <ContinuityChecks documentText={props.documentText} />
      <SnapshotDiff documentText={props.documentText} />
      <NarrativeSection documentText={props.documentText} />
    </div>
  );
});
export default ContinuityPanel;
