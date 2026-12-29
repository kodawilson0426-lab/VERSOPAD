/* ToolsHub binder tab: harmony (family: sound). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { HARMONY_PROGRESSIONS, describeProgression, functionOfRoman, progressionGenres, realizeHarmonyProgression } from "../../../engine/harmony";
import type { ProgressionShape } from "../../../engine/harmony";
import { SCALES, buildScale, diatonicChords, getScale, parseChordSymbol } from "../../../engine/music";
import { VOICING_KIND_INFO, describeVoicing, generateChordVoicings } from "../../../music/chordVoicing";
import type { VoicingKind } from "../../../music/chordVoicing";
import { compareMelodies, describeMelody, invertMelody, retrogradeMelody, transposeMelody } from "../../../music/melodyDepth";
import type { MelodyNoteObject } from "../../../music/melodyDepth";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { SectionHeading, StatCard, WAVE15_ROW_CAP, copyText, formatNumber, headerLabel, percentText, wave15Copy } from "../shared";

/* ------------------------------------------------------------------ */
/* Chords & harmony (wave 6)                                           */
/* ------------------------------------------------------------------ */

/**
 * Chords & harmony (src/engine/music.ts + src/engine/harmony.ts):
 * the writer picks a tonic and scale — a key is never guessed — and
 * sees the scale notes, the chords built on each degree with their
 * roman numerals and functional-hearing labels, and the progression
 * catalogue written out in that tonic. Chord symbols spotted in the
 * document (bracketed, on a chord line, or carrying a quality suffix
 * like m7) are read back against the catalogue and the picked key;
 * that spotting is a heuristic and says so.
 */

const KEY_TONICS: readonly string[] = [
  "C", "G", "D", "A", "E", "B", "F#", "F", "Bb", "Eb", "Ab", "Db",
];

const SHAPE_LABELS: Record<ProgressionShape, string> = {
  loop: "Loop — built to cycle back to the start",
  cadence: "Cadence — moves toward a landing",
  sequence: "Sequence — a pattern stepping through the scale",
  vamp: "Vamp — a short cycle to sit on and build over",
  form: "Form — a whole section shape, bar by bar",
};

const FUNCTION_LABELS: Record<string, string> = {
  tonic: "Tonic — the home chord",
  "tonic-family": "Tonic family — shares tones with home",
  subdominant: "Subdominant — moves away from home",
  dominant: "Dominant — pulls back toward home",
  "borrowed-color": "Borrowed color — outside the plain scale",
  unread: "No functional reading",
};

interface SpottedChord {
  symbol: string;
  line: number;
  how: string;
}

const CHORD_SUFFIX_TOKEN =
  /^(?:[A-G](?:#|b)?(?:maj7|maj9|m7b5|m7|m9|m6|7|9|11|13|6|dim7?|aug|sus4|sus2|add9|5)(?:\/[A-G](?:#|b)?)?)$/;

function spotChordsInText(text: string): SpottedChord[] {
  const spotted: SpottedChord[] = [];
  const lines = text.split(/\r\n|\r|\n/);
  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (line === "" || headerLabel(line) !== null) return;
    // Bracketed chords, the chord-sheet convention: [Am7]word.
    for (const match of line.matchAll(/\[([^\]\s]{1,12})\]/g)) {
      if (parseChordSymbol(match[1])) {
        spotted.push({ symbol: match[1], line: index + 1, how: "in brackets" });
      }
    }
    if (spotted.some((chord) => chord.line === index + 1)) return;
    // A chord line: every token reads as a chord symbol.
    const tokens = line.split(/[\s|]+/).map((t) => t.replace(/[,;:]$/, "")).filter(Boolean);
    if (
      tokens.length >= 2 &&
      tokens.every((token) => parseChordSymbol(token) !== null)
    ) {
      for (const token of tokens) {
        spotted.push({ symbol: token, line: index + 1, how: "on a chord line" });
      }
      return;
    }
    // Inline symbols carrying a quality suffix or accidental, which
    // ordinary prose words do not: Am7, F#dim, Bb7. A bare "Am" or
    // "C" in a sentence is left alone.
    for (const token of tokens) {
      const bare = token.replace(/^[("“']|[)"”'.,;:!?]+$/g, "");
      if (CHORD_SUFFIX_TOKEN.test(bare) && parseChordSymbol(bare)) {
        spotted.push({ symbol: bare, line: index + 1, how: "written in the text" });
      }
    }
  });
  return spotted.slice(0, 64);
}

const PROGRESSION_CAP = 12;

function ChordsHarmony(props: { documentText: string }): JSX.Element {
  const [tonic, setTonic] = useState("C");
  const [scaleId, setScaleId] = useState("major");
  const [sevenths, setSevenths] = useState(false);
  const [genre, setGenre] = useState("all");
  const [showAllProgressions, setShowAllProgressions] = useState(false);
  const [status, setStatus] = useState("");

  const scaleChoices = useMemo(
    () => SCALES.filter((scale) => scale.semitones.length === 7),
    [],
  );
  const genres = useMemo(progressionGenres, []);
  const scale = getScale(scaleId);
  const scaleNotes = useMemo(() => buildScale(tonic, scaleId), [tonic, scaleId]);
  const keyChords = useMemo(
    () => diatonicChords(tonic, scaleId, sevenths),
    [tonic, scaleId, sevenths],
  );

  const progressions = useMemo(
    () => (genre === "all"
      ? HARMONY_PROGRESSIONS
      : HARMONY_PROGRESSIONS.filter((p) => p.genreTags.includes(genre))),
    [genre],
  );
  const shownProgressions = showAllProgressions
    ? progressions
    : progressions.slice(0, PROGRESSION_CAP);

  const spotted = useMemo(
    () => spotChordsInText(props.documentText),
    [props.documentText],
  );
  const spottedReading = useMemo(
    () => (spotted.length === 0
      ? null
      : describeProgression(spotted.map((chord) => chord.symbol), { tonic, scaleId })),
    [spotted, tonic, scaleId],
  );

  const copyProgression = (name: string, chords: string, roman: string) => {
    void copyText(`${name}: ${chords} (${roman})`).then((ok) =>
      setStatus(ok
        ? `Copied “${name}” in ${tonic}: ${chords}. Paste it wherever you need it.`
        : `Copy did not work on this device. Here it is to type: ${chords}`));
  };

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Pick your key"
        explanation="Choose the home note and scale yourself — VersoPad never guesses your key. Everything below is written out in the key you pick."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-key-tonic">
          Home note (tonic)
        </label>
        <select
          id="vp-tools-key-tonic"
          className="vp-tools-input"
          value={tonic}
          onChange={(event) => setTonic(event.target.value)}
        >
          {KEY_TONICS.map((note) => (
            <option key={note} value={note}>{note}</option>
          ))}
        </select>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-key-scale">
          Scale — the set of notes the key is built from
        </label>
        <select
          id="vp-tools-key-scale"
          className="vp-tools-input"
          value={scaleId}
          onChange={(event) => setScaleId(event.target.value)}
        >
          {scaleChoices.map((choice) => (
            <option key={choice.id} value={choice.id}>{choice.name}</option>
          ))}
        </select>
        {scale && (
          <p className="vp-tools-note">
            {scale.description} Tradition: {scale.region}, {scale.era}.
          </p>
        )}
      </div>

      <SectionHeading
        title={`Notes in ${tonic} ${scale?.name ?? scaleId}`}
        explanation="The scale from the home note upward, numbered by degree. Melody notes from this set sit inside the key; notes outside it are color you choose on purpose."
      />
      {scaleNotes ? (
        <div className="vp-tools-chiprow" aria-label={`Scale notes: ${scaleNotes.map((n) => n.name).join(", ")}`}>
          {scaleNotes.map((note) => (
            <span key={note.degree} className="vp-tools-tag">
              {note.degree} · {note.name}
            </span>
          ))}
        </div>
      ) : (
        <p className="vp-tools-note">That key could not be built. Pick another home note or scale.</p>
      )}

      <SectionHeading
        title="Chords that belong to this key"
        explanation="One chord built on each scale degree. The roman numeral is its address in the key, so the same pattern works in every key."
      />
      <button
        type="button"
        className="vp-tools-choice"
        aria-pressed={sevenths}
        onClick={() => setSevenths((value) => !value)}
      >
        <span className="vp-tools-choice__name">
          Seventh chords: {sevenths ? "on" : "off"}
        </span>
        <span className="vp-tools-choice__text">
          Off shows plain three-note chords. On adds a fourth note to each, the jazz and R&amp;B color.
        </span>
      </button>
      {keyChords ? (
        <ul className="vp-tools-list">
          {keyChords.map((entry) => {
            const reading = functionOfRoman(entry.roman);
            return (
              <li key={entry.degree} className="vp-tools-row">
                <span className="vp-tools-letter" aria-hidden={true}>{entry.degree}</span>
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {entry.chord.symbol} — {entry.roman} in {tonic}
                  </span>
                  <span className="vp-tools-row__text">
                    {entry.chord.root} {entry.chord.quality.name} · notes{" "}
                    {entry.chord.noteNames.join("–")} ·{" "}
                    {FUNCTION_LABELS[reading.function] ?? reading.function}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="vp-tools-note">
          Chords could not be built for this scale. Pick a seven-note scale above.
        </p>
      )}
      <p className="vp-tools-note">
        Home, away, and pull-back labels are the functional-harmony
        school&apos;s hearing. Loop, modal, and drone traditions use the
        same chords without those jobs.
      </p>

      <SectionHeading
        title="Chords spotted in your piece"
        explanation="Chord symbols found in your text — in brackets like [Am7], on a line of chords, or written with a suffix like F#dim — read against the key you picked."
      />
      {spotted.length === 0 || spottedReading === null ? (
        <p className="vp-tools-note">
          No chord symbols spotted yet. Write them in brackets, on their
          own line (Am&nbsp;G&nbsp;F&nbsp;E), or with a suffix (Am7), and they will
          be read here. Plain words like “am” in a sentence are left alone.
        </p>
      ) : (
        <>
          <p className="vp-tools-big" aria-label={`Chords spotted: ${spotted.map((c) => c.symbol).join(", ")}`}>
            {spotted.map((chord) => chord.symbol).join(" – ")}
          </p>
          <p className="vp-tools-note">
            {spotted.length} {spotted.length === 1 ? "chord" : "chords"} spotted
            ({spotted.map((chord) => `${chord.symbol} ${chord.how}, line ${chord.line}`).slice(0, 6).join("; ")}
            {spotted.length > 6 ? "; and more" : ""}). Spotting is a reading
            of the symbols, so check it against what you meant.
          </p>
          {spottedReading.romans ? (
            <p className="vp-tools-note">
              In {tonic} {scale?.name ?? scaleId} those read as{" "}
              {spottedReading.romans.join(" – ")}.
            </p>
          ) : (
            <p className="vp-tools-note">
              Those chords do not all read as scale degrees in {tonic}{" "}
              {scale?.name ?? scaleId}, so no roman numerals are forced.
              Try the key the song actually sits in.
            </p>
          )}
          {spottedReading.cadence && (
            <p className="vp-tools-note">
              Closing motion: {spottedReading.cadence.note}
            </p>
          )}
          {spottedReading.matches.length > 0 ? (
            <ul className="vp-tools-list">
              {spottedReading.matches.slice(0, 6).map((match) => (
                <li key={`${match.progressionId}-${match.rotation}`} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      Matches {match.name} ({match.coverage === "full" ? "whole pattern" : "part of the pattern"})
                    </span>
                    <span className="vp-tools-row__text">
                      {match.tradition} · {match.era}. {match.description}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vp-tools-note">
              No catalogue progression matches that sequence. That
              describes the sequence; plenty of songs use their own.
            </p>
          )}
          {spottedReading.notes.map((note) => (
            <p key={note} className="vp-tools-note">{note}</p>
          ))}
        </>
      )}

      <SectionHeading
        title="Progressions to try in this key"
        explanation={`Named chord patterns from ${HARMONY_PROGRESSIONS.length} catalogue entries, each written out starting on ${tonic}. A pattern read in minor or a mode treats ${tonic} as that scale's home note.`}
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-progression-genre">
          Genre
        </label>
        <select
          id="vp-tools-progression-genre"
          className="vp-tools-input"
          value={genre}
          onChange={(event) => { setGenre(event.target.value); setShowAllProgressions(false); }}
        >
          <option value="all">All genres ({HARMONY_PROGRESSIONS.length} progressions)</option>
          {genres.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
      </div>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      <ul className="vp-tools-list">
        {shownProgressions.map((progression) => {
          const realized = realizeHarmonyProgression(progression.id, tonic);
          const chordText = realized
            ? realized.map((chord) => chord.symbol).join(" – ")
            : "could not be written in this key";
          const romanText = progression.roman.join(" – ");
          return (
            <li key={progression.id} className="vp-tools-card">
              <div className="vp-tools-card__head">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">{progression.name}</span>
                  <span className="vp-tools-row__text">
                    {SHAPE_LABELS[progression.shape]} · {progression.tradition} · {progression.era}
                  </span>
                </div>
              </div>
              <p className="vp-tools-chordline">{chordText}</p>
              <p className="vp-tools-card__text">
                Roman numerals: {romanText} · read against{" "}
                {getScale(progression.scaleId)?.name ?? progression.scaleId} ·
                bass moves {progression.bassMotion}.
              </p>
              <p className="vp-tools-card__text">{progression.description}</p>
              <div className="vp-tools-actions">
                <button
                  type="button"
                  className="vp-tools-button"
                  aria-label={`Copy ${progression.name} in ${tonic}: ${chordText}`}
                  onClick={() => copyProgression(progression.name, chordText, romanText)}
                >
                  Copy chords in {tonic}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {progressions.length > shownProgressions.length && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={() => setShowAllProgressions(true)}
        >
          Show all {progressions.length} progressions ({progressions.length - shownProgressions.length} more)
        </button>
      )}
      {progressions.length === 0 && (
        <p className="vp-tools-note">No progressions carry that genre tag. Pick another genre.</p>
      )}
    </div>
  );
}

/* ---------------- Chord voicings (Chords & harmony tab) ------------- */

/**
 * Chord voicings (src/music/chordVoicing.ts): the constructions
 * named traditions actually use — close position and inversions,
 * spread, jazz drop-2/3/2-and-4, shell, rootless — built for a
 * chord the writer types, plus a reading of notes the writer types.
 * Nothing is ranked: order is construction order, unavailable
 * constructions say why instead of silently changing the bass, and
 * identification lists every exact candidate. Spelling follows
 * chord degrees; fingering and instrument range are not modeled.
 */

const VOICING_EXAMPLES: readonly {
  symbol: string; explanation: string;
}[] = [
  { symbol: "Cmaj7", explanation: "A major seventh — every construction applies." },
  { symbol: "Dm7", explanation: "A minor seventh, the ii chord of C major." },
  { symbol: "G7", explanation: "A dominant seventh — try its shell and rootless shapes." },
  { symbol: "Am", explanation: "A plain triad — drop and shell shapes need more tones and will say so." },
];

function VoicingSection(props: { documentText: string }): JSX.Element {
  const firstSpotted = useMemo(
    () => spotChordsInText(props.documentText)[0]?.symbol,
    [props.documentText],
  );
  const [symbol, setSymbol] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<VoicingKind | "all">("all");
  const [bassOctave, setBassOctave] = useState(3);
  const [notesText, setNotesText] = useState("");
  const [status, setStatus] = useState("");

  const activeSymbol = symbol ?? firstSpotted ?? "Cmaj7";
  const generated = useMemo(
    () => generateChordVoicings(activeSymbol, {
      bassOctave,
      ...(kindFilter === "all" ? {} : { kinds: [kindFilter] }),
    }),
    [activeSymbol, bassOctave, kindFilter],
  );

  const typedNotes = useMemo(
    () => notesText.split(/[\s,]+/).map((note) => note.trim()).filter(Boolean),
    [notesText],
  );
  const described = useMemo(
    () => (typedNotes.length === 0
      ? null
      : describeVoicing(typedNotes, { chordSymbol: activeSymbol })),
    [typedNotes, activeSymbol],
  );

  const copyVoicing = (label: string, notes: string) => {
    void copyText(`${label}: ${notes}`).then((ok) =>
      setStatus(ok
        ? `Copied ${label}: ${notes}.`
        : `Copy did not work on this device. Here it is to type: ${notes}`));
  };

  return (
    <section
      className="vp-tools-stack vp-tools-wave14-section"
      aria-label="Chord voicings"
    >
      <SectionHeading
        title="Chord voicings: the same chord, spaced different ways"
        explanation="Close position, spread, jazz drop voicings, shell, and rootless shapes for one chord — named constructions from named traditions, in construction order. None is recommended over another; the choice is the sound you want."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-voicing-symbol">
          Chord symbol
        </label>
        <input
          id="vp-tools-voicing-symbol"
          className="vp-tools-input"
          type="text"
          value={activeSymbol}
          placeholder="For example Cmaj7, Dm7, G7, F#m7b5"
          autoComplete="off"
          aria-describedby="vp-tools-voicing-symbol-note"
          onChange={(event) => setSymbol(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-voicing-symbol-note">
          {firstSpotted && symbol === null
            ? `Started from “${firstSpotted}”, the first chord spotted in your piece. Type any chord symbol to voice a different chord.`
            : "Type a chord symbol the way you would write it on a chord sheet. A symbol this reader cannot parse gets no guessed voicings."}
        </p>
      </div>
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-voicing-examples-label">
          Try a chord
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-voicing-examples-label"
        >
          {VOICING_EXAMPLES.map((example) => (
            <button
              key={example.symbol}
              type="button"
              className="vp-tools-choice"
              aria-pressed={activeSymbol === example.symbol}
              onClick={() => setSymbol(example.symbol)}
            >
              <span className="vp-tools-choice__name">{example.symbol}</span>
              <span className="vp-tools-choice__text">{example.explanation}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-voicing-kind-label">
          Which construction to build
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-voicing-kind-label"
        >
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={kindFilter === "all"}
            onClick={() => setKindFilter("all")}
          >
            <span className="vp-tools-choice__name">All constructions</span>
            <span className="vp-tools-choice__text">
              Every named spacing this chord supports, plus why the rest
              do not apply.
            </span>
          </button>
          {VOICING_KIND_INFO.map((info) => (
            <button
              key={info.kind}
              type="button"
              className="vp-tools-choice"
              aria-pressed={kindFilter === info.kind}
              onClick={() => setKindFilter(info.kind)}
            >
              <span className="vp-tools-choice__name">{info.name}</span>
              <span className="vp-tools-choice__text">
                {info.tradition}. {info.description}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-voicing-octave">
          Bass octave — where the lowest note sits
        </label>
        <select
          id="vp-tools-voicing-octave"
          className="vp-tools-input"
          value={bassOctave}
          onChange={(event) => setBassOctave(Number(event.target.value))}
        >
          <option value={2}>Octave 2 — low (C2 is two octaves below middle C)</option>
          <option value={3}>Octave 3 — middle-low (C3 is one octave below middle C)</option>
          <option value={4}>Octave 4 — around middle C</option>
        </select>
        <p className="vp-tools-note">
          Drop voicings reach below the chosen octave. Fingering and
          instrument range are not modeled — check a shape against your
          hands and instrument.
        </p>
      </div>

      {generated.chord === null ? (
        <p className="vp-tools-note">
          {generated.notes.join(" ") || `“${activeSymbol}” could not be read as a chord symbol.`}
        </p>
      ) : (
        <>
          <SectionHeading
            title={`${generated.symbol} — ${generated.chord.root} ${generated.chord.quality.name}`}
            explanation={`Chord tones spelled by degree: ${generated.tones
              .map((tone) => `${tone.name} (${tone.degreeLabel})`)
              .join(", ")}. ${generated.voicings.length} voicings built${generated.filteredOut > 0 ? `, ${generated.filteredOut} set aside by the filters` : ""}.`}
          />
          <ul className="vp-tools-list">
            {generated.voicings.map((voicing) => (
              <li key={voicing.id} className="vp-tools-card">
                <div className="vp-tools-card__head">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {voicing.kindName}
                      {voicing.inversionLabel ? ` — ${voicing.inversionLabel}` : ""}
                      {voicing.variant ? ` (${voicing.variant})` : ""}
                    </span>
                    <span className="vp-tools-row__text">
                      {voicing.tradition} · {voicing.spacing} spacing
                      {voicing.spanSemitones !== null
                        ? ` · spans ${voicing.spanSemitones} semitones`
                        : ""}
                      {voicing.figuredBass
                        ? ` · figured bass ${voicing.figuredBass}`
                        : ""}
                    </span>
                  </div>
                </div>
                <p
                  className="vp-tools-chordline"
                  aria-label={`Notes low to high: ${voicing.noteNames.join(", ")}`}
                >
                  {voicing.noteNames.join(" – ")}
                </p>
                <p className="vp-tools-card__text">
                  {voicing.construction}{" "}
                  {voicing.bass && voicing.top
                    ? `Bass ${voicing.bass.name}, top ${voicing.top.name}. `
                    : ""}
                  {voicing.presentDegrees.length > 0
                    ? `Degrees present: ${voicing.presentDegrees
                        .map((degree) => degree.degreeLabel)
                        .join(", ")}. `
                    : ""}
                  {voicing.omittedDegrees.length > 0
                    ? `Left out on purpose: ${voicing.omittedDegrees
                        .map((degree) => degree.degreeLabel)
                        .join(", ")}. `
                    : "Every chord tone present. "}
                  {voicing.doubledDegrees.length > 0
                    ? `Doubled: ${voicing.doubledDegrees
                        .map((degree) => degree.degreeLabel)
                        .join(", ")}.`
                    : ""}
                </p>
                {voicing.readingNotes.map((note) => (
                  <p key={note} className="vp-tools-card__text">{note}</p>
                ))}
                <div className="vp-tools-actions">
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Copy ${voicing.kindName} voicing of ${generated.symbol}: ${voicing.noteNames.join(", ")}`}
                    onClick={() => copyVoicing(
                      `${generated.symbol} ${voicing.kindName}`,
                      voicing.noteNames.join(" – "),
                    )}
                  >
                    Copy notes
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {generated.unavailable.length > 0 && (
            <>
              <SectionHeading
                title="Constructions that do not apply"
                explanation="Named with the reason, rather than silently producing a different bass or shape."
              />
              <ul className="vp-tools-list">
                {generated.unavailable.map((entry) => (
                  <li key={entry.kind} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {VOICING_KIND_INFO.find((info) => info.kind === entry.kind)?.name
                          ?? entry.kind}
                      </span>
                      <span className="vp-tools-row__text">{entry.reason}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {generated.assumptions.map((note) => (
            <p key={note} className="vp-tools-note">{note}</p>
          ))}
          {generated.notes.map((note) => (
            <p key={note} className="vp-tools-note">{note}</p>
          ))}
        </>
      )}

      <SectionHeading
        title="Read your own notes"
        explanation={`Type notes low to high — or any order — and they are read against ${activeSymbol}: inversion, spacing, doubling, omission, and every chord the pitch set exactly matches.`}
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-voicing-notes">
          Your notes, with octaves
        </label>
        <input
          id="vp-tools-voicing-notes"
          className="vp-tools-input"
          type="text"
          value={notesText}
          placeholder="For example E3 G3 B3 C4"
          autoComplete="off"
          aria-describedby="vp-tools-voicing-notes-note"
          onChange={(event) => setNotesText(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-voicing-notes-note">
          Note names need an octave (Eb3, F#4). Nothing is repaired: a
          missing fifth is described as omitted, and ambiguous sets list
          every candidate instead of declaring a winner.
        </p>
      </div>
      {described !== null && (
        <div className="vp-tools-card">
          <span className="vp-tools-row__name">{described.label}</span>
          {described.noteNames.length > 0 && (
            <p
              className="vp-tools-chordline"
              aria-label={`Notes low to high: ${described.noteNames.join(", ")}`}
            >
              {described.noteNames.join(" – ")}
            </p>
          )}
          <p className="vp-tools-card__text">
            {described.inversionLabel
              ? `${described.inversionLabel} of ${activeSymbol}. `
              : ""}
            {described.spacing} spacing
            {described.spanSemitones !== null
              ? `, spanning ${described.spanSemitones} semitones`
              : ""}
            {described.stacking ? `, ${described.stacking} stacking` : ""}.{" "}
            {described.omittedDegrees.length > 0
              ? `Omitted against ${activeSymbol}: ${described.omittedDegrees
                  .map((degree) => degree.degreeLabel)
                  .join(", ")}. `
              : ""}
            {described.doubledDegrees.length > 0
              ? `Doubled: ${described.doubledDegrees
                  .map((degree) => degree.degreeLabel)
                  .join(", ")}. `
              : ""}
            {described.nonChordTones.length > 0
              ? `Not chord tones of ${activeSymbol}: ${described.nonChordTones.join(", ")}.`
              : ""}
          </p>
          {described.candidates.length > 0 ? (
            <p className="vp-tools-card__text">
              <strong>Exact identifications:</strong>{" "}
              {described.candidates
                .map((candidate) => candidate.symbol)
                .join(", ")}
              {described.candidates.length > 1
                ? " — the same notes support each of these; context decides."
                : "."}
            </p>
          ) : (
            <p className="vp-tools-card__text">
              No exact chord identification for this pitch set. Read
              against {activeSymbol} above, omission and non-chord tones
              are still described.
            </p>
          )}
          {described.droppedInputs.length > 0 && (
            <p className="vp-tools-card__text">
              Set aside as unreadable: {described.droppedInputs.join(", ")}.
              Note names need an octave.
            </p>
          )}
          {described.readingNotes.map((note) => (
            <p key={note} className="vp-tools-card__text">{note}</p>
          ))}
        </div>
      )}
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
    </section>
  );
}

/* ---------------- Melody contour (melodyDepth) ---------------- */

const MELODY_EXAMPLES: readonly { notes: string; explanation: string }[] = [
  { notes: "C4 E4 G4 E4 A4 G4 E4 D4 C4", explanation: "A short arching line in C." },
  { notes: "Eb4:2 G4:1 Bb4:1 G4:2 R:1 F4:1 Eb4:2", explanation: "Held notes and a rest, with durations in beats." },
  { notes: "A3 C4 E4 A4 G4 E4 D4 B3 A3", explanation: "A wider climb and fall in A minor color." },
];

const MELODY_SIZE_LABELS: Record<string, string> = {
  repeat: "Repeated pitch",
  step: "Step (1–2 semitones)",
  "small-leap": "Small leap (3–4 semitones)",
  leap: "Leap (5–7 semitones)",
  "wide-leap": "Wide leap (8–11 semitones)",
  "octave-plus": "Octave or more",
};

function melodyEventsText(events: readonly MelodyNoteObject[]): string {
  return events
    .map((event) => {
      const base = event.rest
        ? "R"
        : event.name ?? (event.midi !== undefined ? String(event.midi) : "");
      const held = event.durationBeats !== undefined
        ? `${base}:${event.durationBeats}`
        : base;
      return event.phraseBreakAfter ? `${held} |` : held;
    })
    .join(" ");
}

function MelodySection(): JSX.Element {
  const [notesText, setNotesText] = useState("");
  const [compareText, setCompareText] = useState("");
  const [tonic, setTonic] = useState("");
  const [scaleId, setScaleId] = useState("");
  const [phraseSplit, setPhraseSplit] = useState<"rests" | "breaks-only" | "none">("rests");
  const [transformed, setTransformed] = useState("");
  const [status, setStatus] = useState("");

  const reading = useMemo(
    () => (notesText.trim() === ""
      ? null
      : describeMelody(notesText, {
          phraseSplit,
          ...(tonic.trim() !== "" && scaleId !== ""
            ? { tonic: tonic.trim(), scaleId }
            : {}),
        })),
    [notesText, phraseSplit, tonic, scaleId],
  );
  const comparison = useMemo(
    () => (notesText.trim() !== "" && compareText.trim() !== ""
      ? compareMelodies(notesText, compareText)
      : null),
    [notesText, compareText],
  );

  const applyTransform = (kind: "up" | "down" | "invert" | "retrograde") => {
    const result = kind === "up"
      ? transposeMelody(notesText, 2)
      : kind === "down"
        ? transposeMelody(notesText, -2)
        : kind === "invert"
          ? invertMelody(notesText)
          : retrogradeMelody(notesText);
    setTransformed(melodyEventsText(result.events));
    setStatus(
      `${result.description}` +
      (result.unread.length > 0
        ? ` ${result.unread.length} ${result.unread.length === 1 ? "note" : "notes"} could not be carried over: ${result.unread.map((item) => item.given).join(", ")}.`
        : ""),
    );
  };

  return (
    <section
      className="vp-tools-stack vp-tools-wave15-section"
      aria-label="Melody contour"
    >
      <SectionHeading
        title="Melody contour"
        explanation="Type a melody as note names with octaves and read its shape: intervals, contour, range, repeated figures, phrases, and which named scales its pitches fit inside — all of them, with none declared the key. Stepwise and leaping, arching and undulating are all ordinary shapes; nothing here ranks a melody. Notes live in this visit only."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-melody-notes">
          Melody notes
        </label>
        <textarea
          id="vp-tools-melody-notes"
          className="vp-tools-input vp-tools-textarea"
          value={notesText}
          placeholder="For example “C4 E4 G4:2 R:1 Eb4 D4 C4”"
          aria-describedby="vp-tools-melody-notes-note"
          onChange={(event) => setNotesText(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-melody-notes-note">
          Note names need an octave (C4, Eb4, F#3) — a name without one is a
          pitch class, not a pitch, so it is listed unread rather than placed
          in a guessed octave. R is a rest, “:2” holds a note two beats, and
          “|” marks a phrase break. Spelling is read as written: C up to Eb
          and C up to D# are different intervals and are never merged.
        </p>
      </div>
      {notesText.trim() === "" && (
        <div className="vp-tools-field">
          <span className="vp-tools-label" id="vp-tools-melody-examples-label">
            Try a melody
          </span>
          <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-melody-examples-label">
            {MELODY_EXAMPLES.map((example) => (
              <button
                key={example.notes}
                type="button"
                className="vp-tools-choice"
                onClick={() => setNotesText(example.notes)}
              >
                <span className="vp-tools-choice__name">{example.notes}</span>
                <span className="vp-tools-choice__text">{example.explanation}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-melody-phrase-label">
          How phrases are divided
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-melody-phrase-label">
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={phraseSplit === "rests"}
            onClick={() => setPhraseSplit("rests")}
          >
            <span className="vp-tools-choice__name">At rests and breaks</span>
            <span className="vp-tools-choice__text">Rests and written “|” breaks both divide phrases.</span>
          </button>
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={phraseSplit === "breaks-only"}
            onClick={() => setPhraseSplit("breaks-only")}
          >
            <span className="vp-tools-choice__name">At breaks only</span>
            <span className="vp-tools-choice__text">Only written “|” breaks divide phrases; rests sit inside them.</span>
          </button>
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={phraseSplit === "none"}
            onClick={() => setPhraseSplit("none")}
          >
            <span className="vp-tools-choice__name">One phrase</span>
            <span className="vp-tools-choice__text">The whole melody read as a single phrase.</span>
          </button>
        </div>
      </div>

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-melody-tonic">
          Tonic for a scale reading (optional, your choice — never guessed)
        </label>
        <input
          id="vp-tools-melody-tonic"
          className="vp-tools-input"
          type="text"
          value={tonic}
          placeholder="For example “Eb” or “A”"
          autoComplete="off"
          onChange={(event) => setTonic(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-melody-scale">
          Scale to read against that tonic (optional)
        </label>
        <select
          id="vp-tools-melody-scale"
          className="vp-tools-input"
          value={scaleId}
          onChange={(event) => setScaleId(event.target.value)}
        >
          <option value="">No stated scale — list every exact fit instead</option>
          {SCALES.map((scale) => (
            <option key={scale.id} value={scale.id}>{scale.name}</option>
          ))}
        </select>
      </div>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      {reading === null ? (
        <p className="vp-tools-note">
          No melody typed yet. As notes arrive, the contour, range, repeated
          figures, and scale fits will be described here.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">{reading.label}</p>
          {reading.unread.length > 0 && (
            <p className="vp-tools-note">
              Listed unread, taking no part in the reading:{" "}
              {reading.unread.map((item) => `“${item.given}” (${item.reason})`).join("; ")}.
            </p>
          )}
          <div className="vp-tools-stats">
            <StatCard
              name="Notes and rests"
              value={`${reading.noteCount} notes`}
              explanation={`${reading.restCount} rests; ${reading.phraseCount} ${reading.phraseCount === 1 ? "phrase" : "phrases"}. First note ${reading.firstNote?.name ?? "none"}, last note ${reading.lastNote?.name ?? "none"}.`}
            />
            <StatCard
              name="Range"
              value={reading.range.lowest && reading.range.highest
                ? `${reading.range.lowest.name} to ${reading.range.highest.name}`
                : "no pitched notes"}
              explanation={reading.range.spanName
                ? `A span of ${reading.range.spanName} (${reading.range.spanSemitones} semitones); ${reading.range.distinctPitches} different pitches, ${reading.range.distinctPitchClasses} pitch classes.`
                : "No span to measure yet."}
            />
            <StatCard
              name="Contour"
              value={reading.contour.code || "—"}
              explanation={`Shape: ${reading.contour.shape}. ${reading.contour.counts.up} intervals up, ${reading.contour.counts.down} down, ${reading.contour.counts.same} repeated; total distance travelled ${reading.contour.travelSemitones} semitones.`}
            />
            <StatCard
              name="Interval habits"
              value={reading.habits.meanAbsSemitones === null
                ? "no intervals yet"
                : `${formatNumber(reading.habits.meanAbsSemitones)} semitones on average`}
              explanation={reading.habits.largestAbsSemitones === null
                ? "One note makes no interval."
                : `Largest move ${reading.habits.largestAbsSemitones} semitones. After a leap, the next move reversed ${reading.habits.afterLeap.reversed} times and continued ${reading.habits.afterLeap.continued} times — counted as observation; traditions differ.`}
            />
          </div>

          {reading.intervals.length > 0 && (
            <>
              <SectionHeading
                title="Intervals in order"
                explanation="Each move between neighbouring notes, spelling-true where spelling was given."
              />
              <div className="vp-tools-chiprow">
                {reading.intervals.slice(0, 40).map((interval) => (
                  <span key={interval.fromNote} className="vp-tools-tag">
                    {interval.fromName} → {interval.toName}:{" "}
                    {interval.spelledName ?? interval.genericName}
                    {interval.restsBetween > 0 ? ` (after ${interval.restsBetween} ${interval.restsBetween === 1 ? "rest" : "rests"})` : ""}
                  </span>
                ))}
              </div>
              {reading.intervals.length > 40 && (
                <p className="vp-tools-note">
                  {reading.intervals.length - 40} more intervals are not listed.
                </p>
              )}
              <div className="vp-tools-chiprow">
                {Object.entries(reading.habits.countsBySizeClass)
                  .filter(([, count]) => count > 0)
                  .map(([sizeClass, count]) => (
                    <span key={sizeClass} className="vp-tools-tag">
                      {MELODY_SIZE_LABELS[sizeClass] ?? sizeClass}: {count}
                    </span>
                  ))}
              </div>
            </>
          )}

          {reading.contour.turningPoints.length > 0 && (
            <>
              <SectionHeading
                title="Turning points"
                explanation="Where the line peaks and dips, in note order."
              />
              <div className="vp-tools-chiprow">
                {reading.contour.turningPoints.slice(0, WAVE15_ROW_CAP).map((point) => (
                  <span key={`${point.note}-${point.kind}`} className="vp-tools-tag">
                    Note {point.note + 1} {point.name}: {point.kind}
                    {point.plateauNotes > 1 ? `, held ${point.plateauNotes} notes` : ""}
                  </span>
                ))}
              </div>
            </>
          )}

          <SectionHeading
            title="Repeated figures"
            explanation={`Figures of ${reading.motifs.searchedNoteLengths.join(", ")} notes that return, exact or transposed. A figure never crosses a rest or phrase break.`}
          />
          {reading.motifs.motifs.length === 0 ? (
            <p className="vp-tools-note">
              No figure of those lengths repeats in this melody. That is a
              description, not a lack — through-composed lines repeat nothing.
            </p>
          ) : (
            <ul className="vp-tools-list">
              {reading.motifs.motifs.slice(0, 8).map((motif, index) => (
                <li key={`${motif.noteLength}-${motif.contourCode}-${index}`} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {motif.noteLength}-note figure · contour {motif.contourCode} ·{" "}
                      {motif.occurrences.length} occurrences
                    </span>
                    <span className="vp-tools-row__text">
                      Intervals {motif.intervals.join(", ")} semitones ·{" "}
                      {motif.exactPitchOccurrences} starting on the first pitch,{" "}
                      {motif.transposedOccurrences} transposed
                      {motif.containedInLonger ? " · part of a longer repeated figure" : ""}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {reading.phrases.length > 0 && (
            <>
              <SectionHeading
                title="Phrases"
                explanation="Each phrase's shape, span, and where its peak falls."
              />
              <ul className="vp-tools-list">
                {reading.phrases.slice(0, WAVE15_ROW_CAP).map((phrase) => (
                  <li key={phrase.phrase} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        Phrase {phrase.phrase + 1} · {phrase.startName} to {phrase.endName} · {phrase.shape}
                      </span>
                      <span className="vp-tools-row__text">
                        {phrase.noteCount} notes · contour {phrase.contourCode} ·{" "}
                        {phrase.lowestName} to {phrase.highestName} · peak {phrase.peakZone}
                        {phrase.statedBeats !== null ? ` · ${phrase.statedBeats} stated beats` : " · durations not all stated, so no beat total"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <SectionHeading
            title="Rhythm, where stated"
            explanation="Durations are read only where you stated them; totals that would need an unstated duration stay unstated."
          />
          <p className="vp-tools-note">
            {reading.rhythm.statedDurations} events carry a stated duration,{" "}
            {reading.rhythm.unstatedDurations} do not.
            {reading.rhythm.totalBeats !== null
              ? ` Total ${reading.rhythm.totalBeats} beats, ${formatNumber(reading.rhythm.notesPerBeat, 2)} notes a beat.`
              : ` Stated durations add to ${reading.rhythm.statedBeats} beats; no total is claimed while some are unstated.`}
          </p>

          {reading.scaleFit !== null && (
            <>
              <SectionHeading
                title={`Against ${reading.scaleFit.tonic} ${reading.scaleFit.scaleName}`}
                explanation="The scale you stated, read as pitch-class containment. Outside notes are listed, not corrected."
              />
              <p className="vp-tools-note">
                {reading.scaleFit.insideNotes} notes inside,{" "}
                {reading.scaleFit.outsideNotes} outside
                {reading.scaleFit.insideShare !== null
                  ? ` (${percentText(reading.scaleFit.insideShare)} inside)`
                  : ""}
                {reading.scaleFit.outsidePitchClasses.length > 0
                  ? `; outside pitch classes: ${reading.scaleFit.outsidePitchClasses.join(", ")}`
                  : ""}
                {reading.scaleFit.unheardDegrees.length > 0
                  ? `; degrees never heard: ${reading.scaleFit.unheardDegrees.join(", ")}`
                  : ""}
                .
              </p>
              <div className="vp-tools-chiprow">
                {reading.scaleFit.degreeUse.map((degree) => (
                  <span key={degree.degree} className="vp-tools-tag">
                    Degree {degree.degree} ({degree.name}): {degree.count} notes
                  </span>
                ))}
              </div>
            </>
          )}

          <SectionHeading
            title="Scales these pitches fit inside"
            explanation="Every catalogue scale whose pitch classes contain the melody's. A melody that fits C major also fits A natural minor and every other collection holding the same pitches, so none of these is declared the key."
          />
          {reading.scaleCandidates.candidateCount === 0 ? (
            <p className="vp-tools-note">
              No catalogue scale contains all these pitch classes. Cents
              frameworks like maqam and gamelan are melodic paths, not
              pitch-class sets, so they are not offered as fits.
            </p>
          ) : (
            <>
              <p className="vp-tools-note">
                {reading.scaleCandidates.candidateCount} exact{" "}
                {reading.scaleCandidates.candidateCount === 1 ? "fit" : "fits"}
                {reading.scaleCandidates.truncated ? ", first ones listed" : ""}.
              </p>
              <div className="vp-tools-chiprow">
                {reading.scaleCandidates.candidates.slice(0, WAVE15_ROW_CAP).map((candidate) => (
                  <span key={`${candidate.tonicName}-${candidate.scaleId}`} className="vp-tools-tag">
                    {candidate.tonicName} {candidate.scaleName}
                  </span>
                ))}
              </div>
            </>
          )}

          <SectionHeading
            title="Move the melody"
            explanation="Transpositions and mirrors of what you typed. Resulting spelling is assumed and labeled, because moving a pitch does not choose between Eb and D#."
          />
          <div className="vp-tools-actions">
            <button type="button" className="vp-tools-button" onClick={() => applyTransform("up")}>
              Up 2 semitones
            </button>
            <button type="button" className="vp-tools-button" onClick={() => applyTransform("down")}>
              Down 2 semitones
            </button>
            <button type="button" className="vp-tools-button" onClick={() => applyTransform("invert")}>
              Mirror around first note
            </button>
            <button type="button" className="vp-tools-button" onClick={() => applyTransform("retrograde")}>
              Reverse the order
            </button>
          </div>
          {transformed !== "" && (
            <>
              <p className="vp-tools-chordline">{transformed}</p>
              <div className="vp-tools-actions">
                <button
                  type="button"
                  className="vp-tools-button"
                  onClick={() => wave15Copy(transformed, "Moved melody copied as note names.", setStatus)}
                >
                  Copy moved melody
                </button>
                <button
                  type="button"
                  className="vp-tools-button"
                  onClick={() => { setNotesText(transformed); setTransformed(""); }}
                >
                  Read the moved melody instead
                </button>
              </div>
            </>
          )}

          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-melody-compare">
              Second melody to compare (optional)
            </label>
            <textarea
              id="vp-tools-melody-compare"
              className="vp-tools-input vp-tools-textarea"
              value={compareText}
              placeholder="Type another line of note names to compare with the first"
              onChange={(event) => setCompareText(event.target.value)}
            />
          </div>
          {comparison !== null && (
            <p className="vp-tools-note">
              {comparison.label} Contour agreement: {comparison.contourAgreement.agreed} of{" "}
              {comparison.contourAgreement.compared} compared intervals move the same way
              {comparison.identicalStatedDurations !== null
                ? comparison.identicalStatedDurations
                  ? "; stated durations match in order."
                  : "; stated durations differ."
                : "; durations are not all stated, so they are not compared."}
            </p>
          )}

          {reading.assumptions.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(reading.label, "Melody reading copied as plain text.", setStatus)}
          >
            Copy melody reading
          </button>
        </>
      )}
    </section>
  );
}

/** Binder panel: the harmony tab, mounted only when visited. */
const HarmonyPanel = memo(function HarmonyPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--sound">
      <ChordsHarmony documentText={props.documentText} />
      <VoicingSection documentText={props.documentText} />
      <MelodySection />
    </div>
  );
});
export default HarmonyPanel;
