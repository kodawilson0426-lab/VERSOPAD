/* ToolsHub words tab, section group c2: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { BODY_REGION_INFO, BODY_TABLES_REVIEW_DUE, BODY_TABLES_VERSION, BODY_WORD_KIND_INFO, analyzeBodyWordProfile, bodyWordCatalogEntry, describeBodyWordEntry } from "../../../wordlab/bodyDepth";
import { COLOR_FAMILY_INFO, COLOR_KIND_INFO, COLOR_NAMING_SOURCE_INFO, COLOR_REGISTER_INFO, COLOR_TABLES_REVIEW_DUE, COLOR_TABLES_VERSION, COLOR_TEMPERATURE_INFO, COLOR_TONE_INFO, analyzeColorProfile, analyzeColorSegments, classifyColorSurface, colorAmbiguities, colorCatalogEntry, compareColorTexts, compoundsWith, describeColorEntry, describeColorOccurrence, normalizeColorForm, shadesOf } from "../../../wordlab/colorDepth";
import type { ColorFamily, ColorKind, ColorRegister, ColorTemperature } from "../../../wordlab/colorDepth";
import { NUMBER_KIND_INFO, NUMBER_REGISTER_INFO, NUMBER_REPRESENTATION_INFO, NUMBER_TABLES_REVIEW_DUE, NUMBER_TABLES_VERSION, analyzeNumberProfile, analyzeNumberSegments, cardinalWording, classifyNumberSurface, compareNumberTexts, describeNumberEntry, describeNumberOccurrence, fractionWording, normalizeNumberForm, numberAmbiguities, numberCatalogEntry, ordinalWording } from "../../../wordlab/numberDepth";
import type { NumberKind, NumberRegister } from "../../../wordlab/numberDepth";
import { PLACE_SCALE_INFO, PLACE_WORD_KIND_INFO, PLACE_WORD_TABLES_REVIEW_DUE, PLACE_WORD_TABLES_VERSION, analyzePlaceWordProfile, describePlaceWordEntry, placeWordCatalogEntry } from "../../../wordlab/placeWordDepth";
import { TIME_ANCHOR_INFO, TIME_KIND_INFO, TIME_ORIENTATION_INFO, TIME_PRECISION_INFO, TIME_REGISTER_INFO, TIME_SCALE_INFO, TIME_TABLES_REVIEW_DUE, TIME_TABLES_VERSION, analyzeTimeProfile, analyzeTimeSegments, classifyTimeSurface, compareTimeTexts, describeTimeEntry, describeTimeOccurrence, normalizeTimeForm, timeAmbiguities, timeCatalogEntry } from "../../../wordlab/timeDepth";
import type { TimeAnchor, TimeKind, TimeOrientation, TimePrecision, TimeRegister, TimeScale } from "../../../wordlab/timeDepth";
import { SectionHeading, StatCard, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, Wave19TextArea, Wave32Rows, documentParts, formatNumber, wave15Copy, wave17Share, wave18Num, wave18Toggle } from "../shared";
import { memo, useMemo, useState } from "react";
import type { JSX } from "react";

/* ---------------- Number depth (numberDepth) ---------------- */

type NumberView = "all" | "profile" | "forms" | "ranges" | "ambiguity" | "texture" | "compare";

const NUMBER_VIEWS: readonly { id: NumberView; name: string; explanation: string }[] = [
  { id: "all", name: "All number readings", explanation: "Profile, forms, ranges, ambiguity, texture, comparing." },
  { id: "profile", name: "Passage profile", explanation: "Number forms counted across this piece, with sample size." },
  { id: "forms", name: "One form", explanation: "Kind, value, register, senses, and wording a value." },
  { id: "ranges", name: "Ranges and bounds", explanation: "Ranges, alternatives, and quantities pinned loosely." },
  { id: "ambiguity", name: "Forms with several readings", explanation: "Every candidate stays open; nearby cues only lean." },
  { id: "texture", name: "Spelled beside digits", explanation: "Notation, magnitude, register, and exactness counted." },
  { id: "compare", name: "Compare passages and parts", explanation: "This piece beside another passage, and part by part." },
];

interface NumberOwnDraft {
  form: string; kind: NumberKind; value: string;
  register: NumberRegister; note: string;
}

interface NumberKnownDraft { form: string; sense: string; }

function NumberSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<NumberView>("all");
  const [form, setForm] = useState("");
  const [valueToWord, setValueToWord] = useState("");
  const [fractionTop, setFractionTop] = useState("");
  const [fractionBottom, setFractionBottom] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [includeCandidates, setIncludeCandidates] = useState(true);
  const [includeAmbiguous, setIncludeAmbiguous] = useState(true);
  const [own, setOwn] = useState<NumberOwnDraft[]>([]);
  const [ownForm, setOwnForm] = useState("");
  const [ownKind, setOwnKind] = useState<NumberKind>("collective");
  const [ownValue, setOwnValue] = useState("");
  const [ownRegister, setOwnRegister] = useState<NumberRegister>("neutral");
  const [ownNote, setOwnNote] = useState("");
  const [known, setKnown] = useState<NumberKnownDraft[]>([]);
  const [knownForm, setKnownForm] = useState("");
  const [knownSense, setKnownSense] = useState("");
  const [secondPassage, setSecondPassage] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<NumberView, "all">): boolean => view === "all" || view === id;

  const options = useMemo(() => ({
    maxWords: wave18Num(maxWords),
    includeCandidates,
    includeAmbiguousCandidates: includeAmbiguous,
    lexicon: own.map((item) => ({
      form: item.form, kind: item.kind,
      value: wave18Num(item.value) ?? null,
      register: item.register,
      note: item.note.trim() || undefined,
    })),
    knownSenses: Object.fromEntries(
      known.map((item) => [normalizeNumberForm(item.form), item.sense.trim()]),
    ),
  }), [maxWords, includeCandidates, includeAmbiguous, own, known]);
  const profile = useMemo(
    () => analyzeNumberProfile(props.documentText, options),
    [props.documentText, options],
  );
  const ambiguities = useMemo(
    () => numberAmbiguities(props.documentText, options),
    [props.documentText, options],
  );
  const entry = useMemo(
    () => (form.trim() === "" ? null : numberCatalogEntry(form.trim())),
    [form],
  );
  const surface = useMemo(
    () => (form.trim() === "" ? null : classifyNumberSurface(form.trim())),
    [form],
  );
  const comparison = useMemo(
    () => (secondPassage.trim() === ""
      ? null
      : compareNumberTexts(props.documentText, secondPassage, options)),
    [props.documentText, secondPassage, options],
  );
  const segments = useMemo(
    () => analyzeNumberSegments(
      documentParts(props.documentText).slice(0, 24)
        .map((part) => ({ label: part.label, text: part.text })),
      options,
    ),
    [props.documentText, options],
  );
  const kindLabel = (value: string): string =>
    NUMBER_KIND_INFO.find((info) => info.kind === value)?.label
      ?? value.replace(/-/g, " ");
  const registerLabel = (value: string): string =>
    NUMBER_REGISTER_INFO.find((info) => info.register === value)?.label
      ?? value.replace(/-/g, " ");
  const representationLabel = (value: string): string =>
    NUMBER_REPRESENTATION_INFO.find((info) => info.representation === value)?.label
      ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly { value: string; count: number; share: number | null; per100Words: number | null }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} counted` +
      (row.share === null ? "" : ` (${wave17Share(row.share)}`) +
      (row.per100Words === null
        ? (row.share === null ? "." : ").")
        : `, ${formatNumber(row.per100Words, 2)} per 100 words).`),
  }));
  const wordedValue = wave18Num(valueToWord);
  const fractionValue = fractionWording(
    wave18Num(fractionTop) ?? Number.NaN,
    wave18Num(fractionBottom) ?? Number.NaN,
  );

  const addOwn = () => {
    if (ownForm.trim() === "") {
      setStatus("Give your number word first, as you write it.");
      return;
    }
    setOwn((items) => [...items, {
      form: ownForm.trim(), kind: ownKind, value: ownValue,
      register: ownRegister, note: ownNote,
    }]);
    setStatus(`“${ownForm.trim()}” added for this visit. Your tagging wins over the catalog.`);
    setOwnForm(""); setOwnValue(""); setOwnNote("");
  };
  const addKnown = () => {
    if (knownForm.trim() === "" || knownSense.trim() === "") {
      setStatus("Give the form and the reading you know it carries here.");
      return;
    }
    setKnown((items) => [...items, {
      form: knownForm.trim(), sense: knownSense.trim(),
    }]);
    setStatus(`Your reading of “${knownForm.trim()}” is recorded as yours for this visit.`);
    setKnownForm(""); setKnownSense("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave29-section" aria-label="Number depth">
      <SectionHeading
        title="Numbers: spelled, digits, and ranges"
        explanation="Cardinals, ordinals, fractions, multipliers, collectives."
      />
      <p className="vp-tools-note">
        Number wording is read against hand-authored tables
        ({NUMBER_TABLES_VERSION}, review due{" "}
        {NUMBER_TABLES_REVIEW_DUE}). A spelling with a number
        reading is not proof that reading is at work, so
        ambiguous forms stay candidates with every reading
        open. A value is claimed only where the construction
        settles it, and no dress is faulted.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which number reading to show" options={NUMBER_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Count spelling candidates",
        text: "Off reports only forms the catalog or your list knows.",
        pressed: includeCandidates,
        onToggle: () => setIncludeCandidates((value) => !value),
      })}
      {wave18Toggle({
        label: "Count ambiguous candidates",
        text: "Off leaves forms like “one” and “score” out of the counts.",
        pressed: includeAmbiguous,
        onToggle: () => setIncludeAmbiguous((value) => !value),
      })}
      <Wave17TextField id="vp-tools-number-max" label="Read at most this many words (optional)" value={maxWords} placeholder="A cap is stated when it bites" type="number" onChange={setMaxWords} />
      <Wave17TextField id="vp-tools-number-form" label="One form to read" value={form} placeholder="For example “third”, “dozen”, or “42”" onChange={setForm} />
      <Wave17TextField id="vp-tools-number-value" label="Value to word (optional)" value={valueToWord} placeholder="For example 105; wording names a way, not a rule" type="number" onChange={setValueToWord} />
      <Wave17TextField id="vp-tools-number-fraction-top" label="Fraction numerator (optional)" value={fractionTop} placeholder="For example 2" type="number" onChange={setFractionTop} />
      <Wave17TextField id="vp-tools-number-fraction-bottom" label="Fraction denominator (optional)" value={fractionBottom} placeholder="For example 3, for two thirds" type="number" onChange={setFractionBottom} />

      <SectionHeading title="Add your own number word" explanation="A coined or house count the catalog cannot know." />
      <Wave17TextField id="vp-tools-number-own-form" label="Your form" value={ownForm} placeholder="As you write it" onChange={setOwnForm} />
      <Wave17Select id="vp-tools-number-own-kind" label="Kind, as you say it" value={ownKind} options={NUMBER_KIND_INFO.map((info) => ({ value: info.kind, label: info.label }))} onChange={setOwnKind} />
      <Wave17TextField id="vp-tools-number-own-value" label="Value it carries (optional)" value={ownValue} placeholder="Blank where no exact value is in view" type="number" onChange={setOwnValue} />
      <Wave17Select id="vp-tools-number-own-register" label="Register it travels in" value={ownRegister} options={NUMBER_REGISTER_INFO.map((info) => ({ value: info.register, label: info.label }))} onChange={setOwnRegister} />
      <Wave17TextField id="vp-tools-number-own-note" label="Note in your words (optional)" value={ownNote} placeholder="Where readers meet this form" onChange={setOwnNote} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addOwn}>
        Add this form
      </button>
      {own.length > 0 && (
        <ul className="vp-tools-list">
          {own.map((item, index) => (
            <li key={`${item.form}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.form}</span>
                <span className="vp-tools-row__text">
                  {kindLabel(item.kind)}
                  {item.value.trim() !== "" ? `, value ${item.value}` : ", no exact value"}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setOwn((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading title="State a reading you know" explanation="Your knowledge leans an ambiguous form, recorded as yours." />
      <Wave17TextField id="vp-tools-number-known-form" label="Ambiguous form" value={knownForm} placeholder="For example “second” or “quarter”" onChange={setKnownForm} />
      <Wave17TextField id="vp-tools-number-known-sense" label="Reading it carries here" value={knownSense} placeholder="The sense name, for example “position” or “time-unit”" onChange={setKnownSense} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addKnown}>
        Record this reading
      </button>
      {known.length > 0 && (
        <ul className="vp-tools-list">
          {known.map((item, index) => (
            <li key={`${item.form}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.form}</span>
                <span className="vp-tools-row__text">Reads as {item.sense}, by your statement.</span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setKnown((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <Wave19TextArea
        id="vp-tools-number-second"
        label="Second passage to compare (optional)"
        value={secondPassage}
        placeholder="Paste another passage; it is read beside this piece, for this visit only."
        onChange={setSecondPassage}
      />

      <div className="vp-tools-stats">
        <StatCard name="Words read" value={String(profile.totalWords)} explanation={profile.smallSample ? "A small sample; shares are stated plainly." : "Sample size stated with every share."} />
        <StatCard name="Number forms" value={String(profile.totalOccurrences)} explanation={`${profile.distinctForms} distinct forms.`} />
        <StatCard name="Per 100 words" value={profile.densityPer100Words === null ? "not stated" : formatNumber(profile.densityPer100Words, 2)} explanation={`${profile.settledOccurrences} settled among them.`} />
        <StatCard name="Spelled share" value={profile.spelledShare === null ? "not stated" : wave17Share(profile.spelledShare)} explanation={`${profile.ambiguousOccurrences} occurrences stay ambiguous.`} />
      </div>

      {show("profile") && (
        <Wave19Rows
          title="Forms across this piece"
          explanation="Each form counted, with its dress and certainty."
          emptyText="No number forms read in this piece yet."
          rows={[
            ...profile.byForm.map((row) => ({
              name: row.display,
              text: `${kindLabel(row.kind)}, ${representationLabel(row.representation).toLowerCase()}` +
                `${row.known ? "" : ", candidate"}; ${row.count} counted; ` +
                `surfaces ${row.surfaces.join(", ")}` +
                (row.ambiguous ? "; several readings stay open" : "") + ".",
            })),
            {
              name: "Counts stated plainly",
              text: `${profile.settledOccurrences} settled occurrences; ` +
                `${profile.romanCandidateOccurrences} Roman candidates beside heading words` +
                (profile.truncated ? "; reading capped at the word limit above" : "") + ".",
            },
          ]}
        />
      )}
      {show("forms") && (
        <Wave19Rows
          title="One form, and occurrences in place"
          explanation="Catalog reading beside each standing in the piece."
          emptyText="Type a form above to read it here."
          rows={[
            ...(form.trim() === "" ? [] : entry === null
              ? [{
                  name: form.trim(),
                  text: surface === null
                    ? "Not in the catalog."
                    : `Not in the catalog as written; ${representationLabel(surface.representation).toLowerCase()} dress, ` +
                      `${surface.formStyle.replace(/-/g, " ")}, ${surface.pieceCount} pieces. ` +
                      "No value is claimed from spelling alone.",
                }]
              : [{
                  name: entry.display,
                  text: describeNumberEntry(entry),
                }]),
            ...(wordedValue === undefined ? [] : [{
              name: `Value ${formatNumber(wordedValue, 2)} worded`,
              text: `Cardinal: ${cardinalWording(wordedValue) ?? "no cardinal wording read"}; ` +
                `ordinal: ${ordinalWording(wordedValue) ?? "no ordinal wording read"}. ` +
                "Wording names a way to say it, not how a passage ought to.",
            }]),
            ...(fractionValue === null ? [] : [{
              name: "Fraction worded",
              text: `${fractionValue}. Wording names a way to say it, not a rule.`,
            }]),
            ...profile.evidence
              .filter((row) => form.trim() === "" ||
                row.normalized === normalizeNumberForm(form))
              .map((row) => ({
                name: `${row.surface}, line ${row.lineIndex + 1}`,
                text: describeNumberOccurrence(row),
              })),
          ]}
        />
      )}
      {show("ranges") && (
        <Wave19Rows
          title="Ranges, alternatives, and bounds"
          explanation="Connectors, direction, and span, as written."
          emptyText="No range or bounded quantity read yet."
          rows={[
            ...profile.ranges.map((row) => ({
              name: row.surface,
              text: `${row.rangeType} by “${row.connector}”; ` +
                `${row.lowerSurface} to ${row.upperSurface}, ${row.direction}` +
                (row.span === null ? "" : `, span ${formatNumber(row.span, 2)}`) +
                (row.ambiguousConnector
                  ? "; the connector may mark subtraction instead, so both readings stay open"
                  : "") + ".",
            })),
            {
              name: "Bounded and approximate",
              text: `${profile.rangeCount} ranges, ${profile.alternativeCount} alternatives, ` +
                `${profile.approximateOccurrences} approximate, ` +
                `${profile.boundedOccurrences} bounded by wording nearby.`,
            },
          ]}
        />
      )}
      {show("ambiguity") && (
        <Wave19Rows
          title="One form, several readings"
          explanation="Cue words lean a reading; they never rule it."
          emptyText="No ambiguous form stands in this piece yet."
          rows={ambiguities.map((row) => ({
            name: row.display,
            text: `${row.occurrences} occurrences; candidates: ` +
              row.senses
                .map((candidate) => `${candidate.label} (cue words ${row.cueCounts[candidate.id] ?? 0})`)
                .join("; or ") +
              (row.leaningSenseId === null
                ? ". No lean; every candidate stays open."
                : `. Leans to ${row.senses.find((c) => c.id === row.leaningSenseId)?.label ?? row.leaningSenseId} ` +
                  `(${row.source.replace(/-/g, " ")}); the others stay open.`),
          }))}
        />
      )}
      {show("texture") && (
        <Wave19Rows
          title="Notation, magnitude, and register texture"
          explanation="Surface proportions, in the dress the page uses."
          emptyText="No number texture counted yet."
          rows={[
            ...countRows(profile.byKind, (value) => `Kind: ${kindLabel(value)}`),
            ...countRows(profile.byRepresentation, (value) => `Dress: ${representationLabel(value)}`),
            ...countRows(profile.byFormStyle, (value) => `Form: ${value.replace(/-/g, " ")}`),
            ...countRows(profile.byMagnitude, (value) => `Magnitude: ${value.replace(/-/g, " ")}`),
            ...countRows(profile.byRegister, (value) => `Register: ${registerLabel(value)}`),
            ...countRows(profile.byExactness, (value) => `Exactness: ${value.replace(/-/g, " ")}`),
            {
              name: "Dress beside dress",
              text: `Spelled ${profile.spelledShare === null ? "not stated" : wave17Share(profile.spelledShare)}, ` +
                `digits ${profile.digitShare === null ? "not stated" : wave17Share(profile.digitShare)}, ` +
                `mixed ${profile.mixedShare === null ? "not stated" : wave17Share(profile.mixedShare)}; ` +
                `values in both dresses: ${profile.valuesInBothDresses.join(", ") || "none"}; ` +
                `${profile.sentenceInitialSpelled} spelled and ${profile.sentenceInitialDigit} digit ` +
                "forms open sentences, each described, neither faulted.",
            },
            {
              name: "Surface details",
              text: `${profile.hyphenatedOccurrences} hyphenated, ` +
                `${profile.andStyleOccurrences} with “and”, ` +
                `${profile.commaGroupedOccurrences} comma-grouped, ` +
                `${profile.decimalOccurrences} decimals, ` +
                `${profile.percentOccurrences} percents keeping their unit.`,
            },
            {
              name: "Settled values",
              text: profile.valueSummary.distinctValues === 0
                ? "No settled value claimed yet."
                : `${profile.valueSummary.distinctValues} distinct settled values, from ` +
                  `${formatNumber(profile.valueSummary.smallest, 2)} to ` +
                  `${formatNumber(profile.valueSummary.largest, 2)}; ` +
                  `median ${formatNumber(profile.valueSummary.median, 2)}. ` +
                  "Percents stay out of these figures.",
            },
          ]}
        />
      )}
      {show("compare") && (
        <Wave19Rows
          title="Beside another passage, and part by part"
          explanation="Density and dress shifts, forms gained and dropped."
          emptyText="Paste a second passage above, or split the piece into parts."
          rows={[
            ...(comparison === null ? [] : [
              {
                name: "Density beside the second passage",
                text: comparison.densityDeltaPer100Words === null
                  ? "One side states no density yet."
                  : `${formatNumber(Math.abs(comparison.densityDeltaPer100Words), 2)} per 100 words ` +
                    `${comparison.densityDeltaPer100Words > 0 ? "denser" : "sparser"} there; ` +
                    `forms in both: ${comparison.formsInBoth.join(", ") || "none"}.`,
              },
              {
                name: "Forms only here / only there",
                text: `Only here: ${comparison.formsOnlyInA.join(", ") || "none"}. ` +
                  `Only there: ${comparison.formsOnlyInB.join(", ") || "none"}.`,
              },
              ...comparison.kindDeltas
                .filter((row) => row.aCount > 0 || row.bCount > 0)
                .map((row) => ({
                  name: `Kind shift: ${kindLabel(row.value)}`,
                  text: `${row.aCount} here beside ${row.bCount} there.`,
                })),
              ...comparison.representationDeltas
                .filter((row) => row.aCount > 0 || row.bCount > 0)
                .map((row) => ({
                  name: `Dress shift: ${representationLabel(row.value)}`,
                  text: `${row.aCount} here beside ${row.bCount} there.`,
                })),
            ]),
            ...segments.segments.map((segment) => ({
              name: `Part: ${segment.label}`,
              text: `${segment.profile.totalOccurrences} number forms in ` +
                `${segment.profile.totalWords} words` +
                (segment.profile.densityPer100Words === null
                  ? "."
                  : ` (${formatNumber(segment.profile.densityPer100Words, 2)} per 100 words).`),
            })),
            ...segments.shifts.map((shift) => ({
              name: `${shift.fromLabel} to ${shift.toLabel}`,
              text: (shift.newForms.length > 0
                  ? `New forms: ${shift.newForms.join(", ")}. ` : "") +
                (shift.droppedForms.length > 0
                  ? `Dropped forms: ${shift.droppedForms.join(", ")}. ` : "") +
                (shift.newForms.length === 0 && shift.droppedForms.length === 0
                  ? "Same forms carry across." : ""),
            })),
          ]}
        />
      )}
      {profile.notes.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [
            `${profile.totalOccurrences} number forms (${profile.distinctForms} distinct) ` +
              `in ${profile.totalWords} words` +
              (profile.densityPer100Words === null
                ? "."
                : `, ${formatNumber(profile.densityPer100Words, 2)} per 100 words.`),
            ...profile.byForm.map((row) =>
              `${row.display}: ${kindLabel(row.kind)}, ${row.count} counted, ` +
              `${representationLabel(row.representation).toLowerCase()} dress.`),
            ...profile.notes,
          ].join("\n"),
          "Copied the number reading.",
          setStatus,
        )}
      >
        Copy number reading
      </button>
    </section>
  );
}

/* ---------------- Color depth (colorDepth) ---------------- */

type ColorView = "all" | "profile" | "forms" | "families" | "ambiguity" | "texture" | "compare";

const COLOR_VIEWS: readonly { id: ColorView; name: string; explanation: string }[] = [
  { id: "all", name: "All color readings", explanation: "Profile, forms, families, ambiguity, texture, comparing." },
  { id: "profile", name: "Passage profile", explanation: "Color forms counted across this piece, with sample size." },
  { id: "forms", name: "One form", explanation: "Kind, family, temperature, tone, senses, shades, compounds." },
  { id: "families", name: "Families and temperature", explanation: "Hue families present, warm beside cool, tone neighborhoods." },
  { id: "ambiguity", name: "Forms with several readings", explanation: "Every candidate stays open; nearby cues only lean." },
  { id: "texture", name: "Basics beside shades", explanation: "Kind, register, form style, naming source, and position." },
  { id: "compare", name: "Compare passages and parts", explanation: "This piece beside another passage, and part by part." },
];

interface ColorOwnDraft {
  form: string; kind: ColorKind; family: ColorFamily;
  register: ColorRegister; temperature: ColorTemperature;
  note: string;
}

interface ColorKnownDraft { form: string; sense: string; }

function ColorSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<ColorView>("all");
  const [form, setForm] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [includeCandidates, setIncludeCandidates] = useState(true);
  const [includeAmbiguous, setIncludeAmbiguous] = useState(true);
  const [own, setOwn] = useState<ColorOwnDraft[]>([]);
  const [ownForm, setOwnForm] = useState("");
  const [ownKind, setOwnKind] = useState<ColorKind>("shade");
  const [ownFamily, setOwnFamily] = useState<ColorFamily>("neutral");
  const [ownRegister, setOwnRegister] = useState<ColorRegister>("neutral");
  const [ownTemperature, setOwnTemperature] = useState<ColorTemperature>("neutral");
  const [ownNote, setOwnNote] = useState("");
  const [known, setKnown] = useState<ColorKnownDraft[]>([]);
  const [knownForm, setKnownForm] = useState("");
  const [knownSense, setKnownSense] = useState("");
  const [secondPassage, setSecondPassage] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<ColorView, "all">): boolean => view === "all" || view === id;

  const options = useMemo(() => ({
    maxWords: wave18Num(maxWords),
    includeCandidates,
    includeAmbiguousCandidates: includeAmbiguous,
    lexicon: own.map((item) => ({
      form: item.form, kind: item.kind, family: item.family,
      register: item.register, temperature: item.temperature,
      note: item.note.trim() || undefined,
    })),
    knownSenses: Object.fromEntries(
      known.map((item) => [normalizeColorForm(item.form), item.sense.trim()]),
    ),
  }), [maxWords, includeCandidates, includeAmbiguous, own, known]);
  const profile = useMemo(
    () => analyzeColorProfile(props.documentText, options),
    [props.documentText, options],
  );
  const ambiguities = useMemo(
    () => colorAmbiguities(props.documentText, options),
    [props.documentText, options],
  );
  const entry = useMemo(
    () => (form.trim() === "" ? null : colorCatalogEntry(form.trim())),
    [form],
  );
  const surface = useMemo(
    () => (form.trim() === "" ? null : classifyColorSurface(form.trim())),
    [form],
  );
  const comparison = useMemo(
    () => (secondPassage.trim() === ""
      ? null
      : compareColorTexts(props.documentText, secondPassage, options)),
    [props.documentText, secondPassage, options],
  );
  const segments = useMemo(
    () => analyzeColorSegments(
      documentParts(props.documentText).slice(0, 24)
        .map((part) => ({ label: part.label, text: part.text })),
      options,
    ),
    [props.documentText, options],
  );
  const kindLabel = (value: string): string =>
    COLOR_KIND_INFO.find((info) => info.kind === value)?.label
      ?? value.replace(/-/g, " ");
  const familyLabel = (value: string): string =>
    COLOR_FAMILY_INFO.find((info) => info.family === value)?.label
      ?? value.replace(/-/g, " ");
  const registerLabel = (value: string): string =>
    COLOR_REGISTER_INFO.find((info) => info.register === value)?.label
      ?? value.replace(/-/g, " ");
  const temperatureLabel = (value: string): string =>
    COLOR_TEMPERATURE_INFO.find((info) => info.temperature === value)?.label
      ?? value.replace(/-/g, " ");
  const toneLabel = (value: string): string =>
    COLOR_TONE_INFO.find((info) => info.tone === value)?.label
      ?? value.replace(/-/g, " ");
  const sourceLabel = (value: string): string =>
    COLOR_NAMING_SOURCE_INFO.find((info) => info.source === value)?.label
      ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly { value: string; count: number; share: number | null; per100Words: number | null }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} counted` +
      (row.share === null ? "" : ` (${wave17Share(row.share)}`) +
      (row.per100Words === null
        ? (row.share === null ? "." : ").")
        : `, ${formatNumber(row.per100Words, 2)} per 100 words).`),
  }));

  const addOwn = () => {
    if (ownForm.trim() === "") {
      setStatus("Give your color word first, as you write it.");
      return;
    }
    setOwn((items) => [...items, {
      form: ownForm.trim(), kind: ownKind, family: ownFamily,
      register: ownRegister, temperature: ownTemperature,
      note: ownNote,
    }]);
    setStatus(`“${ownForm.trim()}” added for this visit. Your tagging wins over the catalog.`);
    setOwnForm(""); setOwnNote("");
  };
  const addKnown = () => {
    if (knownForm.trim() === "" || knownSense.trim() === "") {
      setStatus("Give the form and the reading you know it carries here.");
      return;
    }
    setKnown((items) => [...items, {
      form: knownForm.trim(), sense: knownSense.trim(),
    }]);
    setStatus(`Your reading of “${knownForm.trim()}” is recorded as yours for this visit.`);
    setKnownForm(""); setKnownSense("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave30-section" aria-label="Color depth">
      <SectionHeading
        title="Colors: basics, shades, and compounds"
        explanation="Families, temperature, tone, register, and naming sources."
      />
      <p className="vp-tools-note">
        Color wording is read against hand-authored tables
        ({COLOR_TABLES_VERSION}, review due{" "}
        {COLOR_TABLES_REVIEW_DUE}). A spelling with a color
        reading is not proof that reading is at work, so
        ambiguous forms stay candidates with every reading
        open. Temperature and tone are neighborhoods a name
        tends to sit in; no swatch value is claimed for any
        word, and no palette is faulted.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which color reading to show" options={COLOR_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Count candidate compounds",
        text: "Off reports only forms the catalog or your list knows.",
        pressed: includeCandidates,
        onToggle: () => setIncludeCandidates((value) => !value),
      })}
      {wave18Toggle({
        label: "Count ambiguous candidates",
        text: "Off leaves forms like “orange” and “rose” out of the counts.",
        pressed: includeAmbiguous,
        onToggle: () => setIncludeAmbiguous((value) => !value),
      })}
      <Wave17TextField id="vp-tools-color-max" label="Read at most this many words (optional)" value={maxWords} placeholder="A cap is stated when it bites" type="number" onChange={setMaxWords} />
      <Wave17TextField id="vp-tools-color-form" label="One form to read" value={form} placeholder="For example “crimson”, “sky blue”, or “greige”" onChange={setForm} />

      <SectionHeading title="Add your own color word" explanation="A coined or house hue the catalog cannot know." />
      <Wave17TextField id="vp-tools-color-own-form" label="Your form" value={ownForm} placeholder="As you write it" onChange={setOwnForm} />
      <Wave17Select id="vp-tools-color-own-kind" label="Kind, as you say it" value={ownKind} options={COLOR_KIND_INFO.map((info) => ({ value: info.kind, label: info.label }))} onChange={setOwnKind} />
      <Wave17Select id="vp-tools-color-own-family" label="Hue family it sits in" value={ownFamily} options={COLOR_FAMILY_INFO.map((info) => ({ value: info.family, label: info.label }))} onChange={setOwnFamily} />
      <Wave17Select id="vp-tools-color-own-register" label="Register it travels in" value={ownRegister} options={COLOR_REGISTER_INFO.map((info) => ({ value: info.register, label: info.label }))} onChange={setOwnRegister} />
      <Wave17Select id="vp-tools-color-own-temperature" label="Temperature lean" value={ownTemperature} options={COLOR_TEMPERATURE_INFO.map((info) => ({ value: info.temperature, label: info.label }))} onChange={setOwnTemperature} />
      <Wave17TextField id="vp-tools-color-own-note" label="Note in your words (optional)" value={ownNote} placeholder="Where readers meet this form" onChange={setOwnNote} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addOwn}>
        Add this form
      </button>
      {own.length > 0 && (
        <ul className="vp-tools-list">
          {own.map((item, index) => (
            <li key={`${item.form}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.form}</span>
                <span className="vp-tools-row__text">
                  {kindLabel(item.kind)}, {familyLabel(item.family).toLowerCase()}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setOwn((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading title="State a reading you know" explanation="Your knowledge leans an ambiguous form, recorded as yours." />
      <Wave17TextField id="vp-tools-color-known-form" label="Ambiguous form" value={knownForm} placeholder="For example “orange” or “sage”" onChange={setKnownForm} />
      <Wave17TextField id="vp-tools-color-known-sense" label="Reading it carries here" value={knownSense} placeholder="The sense name, for example “hue” or “fruit”" onChange={setKnownSense} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addKnown}>
        Record this reading
      </button>
      {known.length > 0 && (
        <ul className="vp-tools-list">
          {known.map((item, index) => (
            <li key={`${item.form}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.form}</span>
                <span className="vp-tools-row__text">Reads as {item.sense}, by your statement.</span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setKnown((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <Wave19TextArea
        id="vp-tools-color-second"
        label="Second passage to compare (optional)"
        value={secondPassage}
        placeholder="Paste another passage; it is read beside this piece, for this visit only."
        onChange={setSecondPassage}
      />

      <div className="vp-tools-stats">
        <StatCard name="Words read" value={String(profile.totalWords)} explanation={profile.smallSample ? "A small sample; shares are stated plainly." : "Sample size stated with every share."} />
        <StatCard name="Color forms" value={String(profile.totalOccurrences)} explanation={`${profile.distinctForms} distinct forms.`} />
        <StatCard name="Per 100 words" value={profile.densityPer100Words === null ? "not stated" : formatNumber(profile.densityPer100Words, 2)} explanation={`${profile.settledOccurrences} settled among them.`} />
        <StatCard name="Warm share" value={profile.warmShare === null ? "not stated" : wave17Share(profile.warmShare)} explanation={`${profile.ambiguousOccurrences} occurrences stay ambiguous.`} />
      </div>

      {show("profile") && (
        <Wave19Rows
          title="Forms across this piece"
          explanation="Each form counted, with its family and certainty."
          emptyText="No color forms read in this piece yet."
          rows={[
            ...profile.byForm.map((row) => ({
              name: row.display,
              text: `${kindLabel(row.kind)}, ${familyLabel(row.family).toLowerCase()}` +
                `${row.known ? "" : ", candidate"}; ${row.count} counted; ` +
                `surfaces ${row.surfaces.join(", ")}` +
                (row.ambiguous ? "; several readings stay open" : "") + ".",
            })),
            {
              name: "Counts stated plainly",
              text: `${profile.settledOccurrences} settled occurrences; ` +
                `${profile.candidateOccurrences} candidate compounds; ` +
                `${profile.properNameCandidates} capitalized spellings that may be names; ` +
                `gray spelled gray ${profile.graySpellings.gray} times, ` +
                `grey ${profile.graySpellings.grey} times` +
                (profile.truncated ? "; reading capped at the word limit above" : "") + ".",
            },
          ]}
        />
      )}
      {show("forms") && (
        <Wave19Rows
          title="One form, and occurrences in place"
          explanation="Catalog reading beside each standing in the piece."
          emptyText="Type a form above to read it here."
          rows={[
            ...(form.trim() === "" ? [] : entry === null
              ? [{
                  name: form.trim(),
                  text: surface === null
                    ? "Not in the catalog."
                    : `Not in the catalog as written; ${surface.formStyle.replace(/-/g, " ")} dress, ` +
                      `${surface.pieceCount} pieces` +
                      (surface.modifiers.length > 0
                        ? `, modifiers ${surface.modifiers.join(", ")}` : "") +
                      ". No hue is claimed from spelling alone.",
                }]
              : [{
                  name: entry.display,
                  text: describeColorEntry(entry),
                }]),
            ...(form.trim() === "" ? [] : [{
              name: `Shades built on “${form.trim()}”`,
              text: shadesOf(form.trim()).length === 0
                ? "No catalog shade or compound is built on that base."
                : shadesOf(form.trim()).slice(0, 24)
                    .map((item) => item.display).join(", ") +
                  ". Naming a way a family can be worded, not a rule.",
            }]),
            ...(form.trim() === "" ? [] : [{
              name: `Compounds carrying “${form.trim()}”`,
              text: compoundsWith(form.trim()).length === 0
                ? "No catalog compound carries that piece."
                : compoundsWith(form.trim()).slice(0, 24)
                    .map((item) => item.display).join(", ") + ".",
            }]),
            ...profile.evidence
              .filter((row) => form.trim() === "" ||
                row.normalized === normalizeColorForm(form))
              .map((row) => ({
                name: `${row.surface}, line ${row.lineIndex + 1}`,
                text: describeColorOccurrence(row),
              })),
          ]}
        />
      )}
      {show("families") && (
        <Wave19Rows
          title="Families, temperature, and tone"
          explanation="Breadth of the palette in view, stated with counts."
          emptyText="No color family counted yet."
          rows={[
            ...countRows(profile.byFamily, (value) => `Family: ${familyLabel(value)}`),
            ...countRows(profile.byTemperature, (value) => `Temperature: ${temperatureLabel(value)}`),
            ...countRows(profile.byTone, (value) => `Tone: ${toneLabel(value)}`),
            {
              name: "Palette breadth",
              text: profile.familyBreadth === 0
                ? "No hue family stands in this piece yet."
                : `${profile.familyBreadth} families present: ` +
                  `${profile.familiesPresent.map(familyLabel).join(", ")}` +
                  (profile.dominantFamily
                    ? `; most frequent is ${familyLabel(profile.dominantFamily).toLowerCase()}`
                    : "") +
                  `; warm ${profile.warmShare === null ? "not stated" : wave17Share(profile.warmShare)}, ` +
                  `cool ${profile.coolShare === null ? "not stated" : wave17Share(profile.coolShare)}, ` +
                  `neutral ${profile.neutralTemperatureShare === null ? "not stated" : wave17Share(profile.neutralTemperatureShare)}.`,
            },
          ]}
        />
      )}
      {show("ambiguity") && (
        <Wave19Rows
          title="One form, several readings"
          explanation="Cue words lean a reading; they never rule it."
          emptyText="No ambiguous form stands in this piece yet."
          rows={ambiguities.map((row) => ({
            name: row.display,
            text: `${row.occurrences} occurrences; candidates: ` +
              row.senses
                .map((candidate) => `${candidate.label} (cue words ${row.cueCounts[candidate.id] ?? 0})`)
                .join("; or ") +
              (row.leaningSenseId === null
                ? ". No lean; every candidate stays open."
                : `. Leans to ${row.senses.find((c) => c.id === row.leaningSenseId)?.label ?? row.leaningSenseId} ` +
                  `(${row.source.replace(/-/g, " ")}); the others stay open.`),
          }))}
        />
      )}
      {show("texture") && (
        <Wave19Rows
          title="Kind, register, and naming texture"
          explanation="Surface proportions, in the dress the page uses."
          emptyText="No color texture counted yet."
          rows={[
            ...countRows(profile.byKind, (value) => `Kind: ${kindLabel(value)}`),
            ...countRows(profile.byRegister, (value) => `Register: ${registerLabel(value)}`),
            ...countRows(profile.byFormStyle, (value) => `Form: ${value.replace(/-/g, " ")}`),
            ...countRows(profile.byNamingSource, (value) => `Named for: ${sourceLabel(value)}`),
            ...countRows(profile.byPosition, (value) => `Position: ${value.replace(/-/g, " ")}`),
            {
              name: "Basics beside compounds",
              text: `Basics ${profile.basicShare === null ? "not stated" : wave17Share(profile.basicShare)}, ` +
                `compounds ${profile.compoundShare === null ? "not stated" : wave17Share(profile.compoundShare)}; ` +
                `${profile.modifierOccurrences} occurrences carry a shade modifier, ` +
                "each described, neither faulted.",
            },
            {
              name: "Surface details",
              text: `${profile.hyphenatedOccurrences} hyphenated, ` +
                `${profile.ishOccurrences} hedged -ish forms, ` +
                `${profile.comparativeOccurrences} comparatives, ` +
                `${profile.coloredCompoundOccurrences} -colored compounds, ` +
                `${profile.descriptiveCompoundOccurrences} descriptive compounds.`,
            },
          ]}
        />
      )}
      {show("compare") && (
        <Wave19Rows
          title="Beside another passage, and part by part"
          explanation="Density and family shifts, forms gained and dropped."
          emptyText="Paste a second passage above, or split the piece into parts."
          rows={[
            ...(comparison === null ? [] : [
              {
                name: "Density beside the second passage",
                text: comparison.densityDeltaPer100Words === null
                  ? "One side states no density yet."
                  : `${formatNumber(Math.abs(comparison.densityDeltaPer100Words), 2)} per 100 words ` +
                    `${comparison.densityDeltaPer100Words > 0 ? "denser" : "sparser"} there; ` +
                    `forms in both: ${comparison.formsInBoth.join(", ") || "none"}.`,
              },
              {
                name: "Forms only here / only there",
                text: `Only here: ${comparison.formsOnlyInA.join(", ") || "none"}. ` +
                  `Only there: ${comparison.formsOnlyInB.join(", ") || "none"}.`,
              },
              ...comparison.kindDeltas
                .filter((row) => row.aCount > 0 || row.bCount > 0)
                .map((row) => ({
                  name: `Kind shift: ${kindLabel(row.value)}`,
                  text: `${row.aCount} here beside ${row.bCount} there.`,
                })),
              ...comparison.familyDeltas
                .filter((row) => row.aCount > 0 || row.bCount > 0)
                .map((row) => ({
                  name: `Family shift: ${familyLabel(row.value)}`,
                  text: `${row.aCount} here beside ${row.bCount} there.`,
                })),
              ...comparison.temperatureDeltas
                .filter((row) => row.aCount > 0 || row.bCount > 0)
                .map((row) => ({
                  name: `Temperature shift: ${temperatureLabel(row.value)}`,
                  text: `${row.aCount} here beside ${row.bCount} there.`,
                })),
            ]),
            ...segments.segments.map((segment) => ({
              name: `Part: ${segment.label}`,
              text: `${segment.profile.totalOccurrences} color forms in ` +
                `${segment.profile.totalWords} words` +
                (segment.profile.densityPer100Words === null
                  ? "."
                  : ` (${formatNumber(segment.profile.densityPer100Words, 2)} per 100 words).`),
            })),
            ...segments.shifts.map((shift) => ({
              name: `${shift.fromLabel} to ${shift.toLabel}`,
              text: (shift.newForms.length > 0
                  ? `New forms: ${shift.newForms.join(", ")}. ` : "") +
                (shift.droppedForms.length > 0
                  ? `Dropped forms: ${shift.droppedForms.join(", ")}. ` : "") +
                (shift.newForms.length === 0 && shift.droppedForms.length === 0
                  ? "Same forms carry across." : ""),
            })),
          ]}
        />
      )}
      {profile.notes.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [
            `${profile.totalOccurrences} color forms (${profile.distinctForms} distinct) ` +
              `in ${profile.totalWords} words` +
              (profile.densityPer100Words === null
                ? "."
                : `, ${formatNumber(profile.densityPer100Words, 2)} per 100 words.`),
            ...profile.byForm.map((row) =>
              `${row.display}: ${kindLabel(row.kind)}, ${row.count} counted, ` +
              `${familyLabel(row.family).toLowerCase()}.`),
            ...profile.notes,
          ].join("\n"),
          "Copied the color reading.",
          setStatus,
        )}
      >
        Copy color reading
      </button>
    </section>
  );
}

/* ---------------- Time depth (timeDepth) ---------------- */

type TimeView = "all" | "profile" | "forms" | "orientation"
  | "ambiguity" | "texture" | "compare";

const TIME_VIEWS: readonly {
  id: TimeView; name: string; explanation: string;
}[] = [
  { id: "all", name: "All time readings",
    explanation: "Profile, forms, orientation, ambiguity, texture, comparing." },
  { id: "profile", name: "Passage profile",
    explanation: "Time forms counted across this piece, with sample size." },
  { id: "forms", name: "One form",
    explanation: "Kind, orientation, scale, senses, and dress." },
  { id: "orientation", name: "Orientation and scale",
    explanation: "Past beside present beside future; scale neighborhoods." },
  { id: "ambiguity", name: "Forms with several readings",
    explanation: "Every candidate stays open; nearby cues only lean." },
  { id: "texture", name: "Clock, calendar, and quantity",
    explanation: "Kind, register, precision, and form style counted." },
  { id: "compare", name: "Compare passages and parts",
    explanation: "This piece beside another passage, and part by part." },
];

interface TimeOwnDraft {
  form: string; kind: TimeKind; orientation: TimeOrientation;
  scale: TimeScale; register: TimeRegister;
  precision: TimePrecision; anchor: TimeAnchor; note: string;
}

interface TimeKnownDraft { form: string; sense: string; }

function TimeSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<TimeView>("all");
  const [form, setForm] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [includeCandidates, setIncludeCandidates] = useState(true);
  const [includeAmbiguous, setIncludeAmbiguous] = useState(true);
  const [own, setOwn] = useState<TimeOwnDraft[]>([]);
  const [ownForm, setOwnForm] = useState("");
  const [ownKind, setOwnKind] = useState<TimeKind>("unit");
  const [ownOrientation, setOwnOrientation] =
    useState<TimeOrientation>("neutral");
  const [ownScale, setOwnScale] = useState<TimeScale>("unspecified");
  const [ownRegister, setOwnRegister] =
    useState<TimeRegister>("neutral");
  const [ownPrecision, setOwnPrecision] =
    useState<TimePrecision>("relative");
  const [ownAnchor, setOwnAnchor] = useState<TimeAnchor>("none");
  const [ownNote, setOwnNote] = useState("");
  const [known, setKnown] = useState<TimeKnownDraft[]>([]);
  const [knownForm, setKnownForm] = useState("");
  const [knownSense, setKnownSense] = useState("");
  const [secondPassage, setSecondPassage] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<TimeView, "all">): boolean =>
    view === "all" || view === id;

  const options = useMemo(() => ({
    maxWords: wave18Num(maxWords),
    includeCandidates,
    includeAmbiguousCandidates: includeAmbiguous,
    lexicon: own.map((item) => ({
      form: item.form, kind: item.kind,
      orientation: item.orientation, scale: item.scale,
      register: item.register, precision: item.precision,
      anchor: item.anchor,
      note: item.note.trim() || undefined,
    })),
    knownSenses: Object.fromEntries(
      known.map((item) => [
        normalizeTimeForm(item.form), item.sense.trim(),
      ]),
    ),
  }), [maxWords, includeCandidates, includeAmbiguous, own, known]);
  const profile = useMemo(
    () => analyzeTimeProfile(props.documentText, options),
    [props.documentText, options],
  );
  const ambiguities = useMemo(
    () => timeAmbiguities(props.documentText, options),
    [props.documentText, options],
  );
  const entry = useMemo(
    () => (form.trim() === "" ? null : timeCatalogEntry(form.trim())),
    [form],
  );
  const surface = useMemo(
    () => (form.trim() === ""
      ? null : classifyTimeSurface(form.trim())),
    [form],
  );
  const comparison = useMemo(
    () => (secondPassage.trim() === ""
      ? null
      : compareTimeTexts(props.documentText, secondPassage, options)),
    [props.documentText, secondPassage, options],
  );
  const segments = useMemo(
    () => analyzeTimeSegments(
      documentParts(props.documentText).slice(0, 24)
        .map((part) => ({ label: part.label, text: part.text })),
      options,
    ),
    [props.documentText, options],
  );
  const kindLabel = (value: string): string =>
    TIME_KIND_INFO.find((info) => info.kind === value)?.label
    ?? value.replace(/-/g, " ");
  const orientationLabel = (value: string): string =>
    TIME_ORIENTATION_INFO
      .find((info) => info.orientation === value)?.label
    ?? value.replace(/-/g, " ");
  const scaleLabel = (value: string): string =>
    TIME_SCALE_INFO.find((info) => info.scale === value)?.label
    ?? value.replace(/-/g, " ");
  const registerLabel = (value: string): string =>
    TIME_REGISTER_INFO.find((info) => info.register === value)?.label
    ?? value.replace(/-/g, " ");
  const precisionLabel = (value: string): string =>
    TIME_PRECISION_INFO
      .find((info) => info.precision === value)?.label
    ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly {
      value: string; count: number; share: number | null;
    }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} counted` +
      (row.share === null
        ? "." : ` (${wave17Share(row.share)}).`),
  }));

  const addOwn = () => {
    if (ownForm.trim() === "") {
      setStatus("Give your time word first, as you write it.");
      return;
    }
    setOwn((items) => [...items, {
      form: ownForm.trim(), kind: ownKind,
      orientation: ownOrientation, scale: ownScale,
      register: ownRegister, precision: ownPrecision,
      anchor: ownAnchor, note: ownNote,
    }]);
    setStatus(
      `“${ownForm.trim()}” added for this visit. ` +
      "Your tagging wins over the catalog.");
    setOwnForm(""); setOwnNote("");
  };
  const addKnown = () => {
    if (knownForm.trim() === "" || knownSense.trim() === "") {
      setStatus("Give the form and the reading you know it carries here.");
      return;
    }
    setKnown((items) => [...items, {
      form: knownForm.trim(), sense: knownSense.trim(),
    }]);
    setStatus(
      `Your reading of “${knownForm.trim()}” is recorded ` +
      "as yours for this visit.");
    setKnownForm(""); setKnownSense("");
  };

  return (
    <section
      className="vp-tools-stack vp-tools-wave31-section"
      aria-label="Time depth"
    >
      <SectionHeading
        title="Time words: units, dayparts, and calendar wording"
        explanation="Orientation, scale, precision, and open readings."
      />
      <p className="vp-tools-note">
        Time wording is read against hand-authored tables
        ({TIME_TABLES_VERSION}, review due {TIME_TABLES_REVIEW_DUE}).
        A spelling with a time reading is not proof that
        reading is at work, so ambiguous forms stay candidates
        with every reading open; a slash date keeps its order
        open, and a bare year may be a quantity. Scale figures
        are neighborhoods — a month and a year vary with the
        calendar — and no chronology is faulted.
      </p>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      <Wave17Choices
        label="Which time reading to show"
        options={TIME_VIEWS} value={view} onPick={setView}
      />
      {wave18Toggle({
        label: "Count candidate compounds",
        text: "Off reports only forms the catalog or your list knows.",
        pressed: includeCandidates,
        onToggle: () => setIncludeCandidates((value) => !value),
      })}
      {wave18Toggle({
        label: "Count ambiguous candidates",
        text: "Off leaves forms like “spring” and “May” out of the counts.",
        pressed: includeAmbiguous,
        onToggle: () => setIncludeAmbiguous((value) => !value),
      })}
      <Wave17TextField
        id="vp-tools-time-max"
        label="Read at most this many words (optional)"
        value={maxWords} placeholder="A cap is stated when it bites"
        type="number" onChange={setMaxWords}
      />
      <Wave17TextField
        id="vp-tools-time-form" label="One form to read"
        value={form}
        placeholder="For example “fortnight”, “last night”, or “spring”"
        onChange={setForm}
      />

      <SectionHeading
        title="Add your own time word"
        explanation="A coined or fictional unit is yours to tag."
      />
      <Wave17TextField
        id="vp-tools-time-own-form" label="Your form"
        value={ownForm} placeholder="For example “moonspan”"
        onChange={setOwnForm}
      />
      <Wave17Select
        id="vp-tools-time-own-kind" label="Kind" value={ownKind}
        options={TIME_KIND_INFO.map((info) => ({
          value: info.kind, label: info.label,
        }))}
        onChange={setOwnKind}
      />
      <Wave17Select
        id="vp-tools-time-own-orientation" label="Orientation"
        value={ownOrientation}
        options={TIME_ORIENTATION_INFO.map((info) => ({
          value: info.orientation, label: info.label,
        }))}
        onChange={setOwnOrientation}
      />
      <Wave17Select
        id="vp-tools-time-own-scale" label="Scale neighborhood"
        value={ownScale}
        options={TIME_SCALE_INFO.map((info) => ({
          value: info.scale, label: info.label,
        }))}
        onChange={setOwnScale}
      />
      <Wave17Select
        id="vp-tools-time-own-register" label="Register"
        value={ownRegister}
        options={TIME_REGISTER_INFO.map((info) => ({
          value: info.register, label: info.label,
        }))}
        onChange={setOwnRegister}
      />
      <Wave17Select
        id="vp-tools-time-own-precision" label="Precision"
        value={ownPrecision}
        options={TIME_PRECISION_INFO.map((info) => ({
          value: info.precision, label: info.label,
        }))}
        onChange={setOwnPrecision}
      />
      <Wave17Select
        id="vp-tools-time-own-anchor" label="Anchor"
        value={ownAnchor}
        options={TIME_ANCHOR_INFO.map((info) => ({
          value: info.anchor, label: info.label,
        }))}
        onChange={setOwnAnchor}
      />
      <Wave17TextField
        id="vp-tools-time-own-note" label="Your note (optional)"
        value={ownNote} placeholder="What the word means in your piece"
        onChange={setOwnNote}
      />
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addOwn}
      >
        Add this time word
      </button>
      {own.length > 0 && (
        <ul className="vp-tools-list">
          {own.map((item, index) => (
            <li key={`${item.form}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.form}</span>
                <span className="vp-tools-row__text">
                  {kindLabel(item.kind)} ·{" "}
                  {orientationLabel(item.orientation)} ·{" "}
                  {scaleLabel(item.scale)}
                </span>
              </div>
              <button
                type="button" className="vp-tools-button"
                onClick={() => setOwn(
                  (items) => items.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="A reading you know"
        explanation="Your knowledge, recorded as yours for this visit."
      />
      <Wave17TextField
        id="vp-tools-time-known-form" label="Form"
        value={knownForm} placeholder="For example “spring”"
        onChange={setKnownForm}
      />
      <Wave17TextField
        id="vp-tools-time-known-sense" label="The reading it carries here"
        value={knownSense}
        placeholder="For example “the water source, every time”"
        onChange={setKnownSense}
      />
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addKnown}
      >
        Record this reading
      </button>
      {known.length > 0 && (
        <ul className="vp-tools-list">
          {known.map((item, index) => (
            <li key={`${item.form}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.form}</span>
                <span className="vp-tools-row__text">{item.sense}</span>
              </div>
              <button
                type="button" className="vp-tools-button"
                onClick={() => setKnown(
                  (items) => items.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard
          name="Words read" value={String(profile.totalWords)}
          explanation={profile.smallSample
            ? "A small sample; shares are stated plainly."
            : "Sample size stated with every share."}
        />
        <StatCard
          name="Time forms"
          value={String(profile.totalOccurrences)}
          explanation={
            `${profile.settledOccurrences} settled, ` +
            `${profile.ambiguousOccurrences} ambiguous, ` +
            `${profile.candidateOccurrences} candidates.`}
        />
        <StatCard
          name="Per 100 words"
          value={profile.densityPer100Words === null
            ? "not stated"
            : formatNumber(profile.densityPer100Words, 2)}
          explanation={`${profile.kindBreadth} kinds present.`}
        />
        <StatCard
          name="Past-facing share"
          value={profile.pastShare === null
            ? "not stated" : wave17Share(profile.pastShare)}
          explanation={
            `Present ${profile.presentShare === null
              ? "not stated" : wave17Share(profile.presentShare)}, ` +
            `future ${profile.futureShare === null
              ? "not stated" : wave17Share(profile.futureShare)}.`}
        />
      </div>

      {show("profile") && (
        <Wave19Rows
          title="Time forms in this piece"
          explanation="Each standing with its reading and open candidates."
          emptyText="No catalogued time wording stands in this piece yet."
          rows={[
            ...profile.formCounts.map((row) => ({
              name: row.form,
              text: `${row.count} counted.`,
            })),
            ...profile.evidence.map((row) => ({
              name: `“${row.surface}”, line ${row.lineIndex + 1}`,
              text: describeTimeOccurrence(row),
            })),
            ...(profile.ambiguousForms.length > 0 ? [{
              name: "Ambiguous forms present",
              text: profile.ambiguousForms.join(", ") +
                ". Every reading stays open.",
            }] : []),
            ...(profile.properNameCandidates > 0 ? [{
              name: "Possible given names",
              text: `${profile.properNameCandidates} capitalized ` +
                "spellings may be doing given-name work; " +
                "that reading is flagged, never asserted.",
            }] : []),
          ]}
        />
      )}
      {show("forms") && (
        <Wave19Rows
          title="One form, read closely"
          explanation="Catalog entry, senses, and surface dress."
          emptyText="Type a form above to read it here."
          rows={[
            ...(entry === null && form.trim() !== "" ? [{
              name: `“${form.trim()}”`,
              text: "Not in the catalog. Absence means not " +
                "catalogued, not absent from the language; " +
                "add it as your own word above.",
            }] : []),
            ...(entry === null ? [] : [
              {
                name: entry.display,
                text: describeTimeEntry(entry),
              },
              ...entry.senses.map((sense) => ({
                name: `Reading: ${sense.label}`,
                text: `${sense.gloss}` +
                  (sense.cues.length > 0
                    ? ` Nearby cues counted as a lean: ` +
                      `${sense.cues.join(", ")}.` : "") +
                  (sense.temporal
                    ? " A time reading."
                    : " Not a time reading."),
              })),
              ...(entry.variants.length > 0 ? [{
                name: "Other spellings",
                text: entry.variants.join(", ") + ".",
              }] : []),
              ...(entry.abbreviations.length > 0 ? [{
                name: "Abbreviations",
                text: entry.abbreviations.join(", ") + ".",
              }] : []),
              ...(entry.ambiguityNote ? [{
                name: "Ambiguity note",
                text: entry.ambiguityNote,
              }] : []),
            ]),
            ...(surface === null ? [] : [{
              name: `Dress of “${surface.surface}”`,
              text: `${surface.formStyle.replace(/-/g, " ")}; ` +
                `${surface.pieceCount} pieces` +
                `${surface.isPlural ? "; plural" : ""}` +
                `${surface.isPossessive ? "; possessive" : ""}` +
                `${surface.isHyphenated ? "; hyphenated" : ""}` +
                (surface.abbreviation
                  ? `; abbreviation ${surface.abbreviation}` : "") +
                ".",
            }]),
          ]}
        />
      )}
      {show("orientation") && (
        <Wave19Rows
          title="Orientation and scale neighborhoods"
          explanation="Direction and size, each as a neighborhood."
          emptyText="No time wording counted yet."
          rows={[
            ...countRows(profile.byOrientation, orientationLabel),
            ...countRows(profile.byScale, scaleLabel),
            {
              name: "Shares beside one another",
              text: `past ${profile.pastShare === null
                  ? "not stated" : wave17Share(profile.pastShare)}, ` +
                `present ${profile.presentShare === null
                  ? "not stated"
                  : wave17Share(profile.presentShare)}, ` +
                `future ${profile.futureShare === null
                  ? "not stated"
                  : wave17Share(profile.futureShare)}, ` +
                `cyclical ${profile.cyclicalShare === null
                  ? "not stated"
                  : wave17Share(profile.cyclicalShare)}, ` +
                `duration ${profile.durationShare === null
                  ? "not stated"
                  : wave17Share(profile.durationShare)}.`,
            },
            ...(profile.dominantKind === null ? [] : [{
              name: "Largest kind",
              text: `${kindLabel(profile.dominantKind)} carries ` +
                "the most counted forms; kinds present: " +
                `${profile.kindsPresent.map(kindLabel)
                  .join(", ")}.`,
            }]),
          ]}
        />
      )}
      {show("ambiguity") && (
        <Wave19Rows
          title="Forms with several readings"
          explanation="Cues lean; no candidate is ruled in or out."
          emptyText="No ambiguous form stands in this piece yet."
          rows={ambiguities.map((row) => ({
            name: `“${row.surface}”`,
            text: `readings: ${row.senses
                .map((sense) => sense.label).join(", ")}` +
              (row.leaningSenseId === null
                ? "; no lean counted"
                : `; leans toward ${row.leaningSenseId} ` +
                  `by ${row.source.replace(/-/g, " ")}`) +
              (row.properNameCandidate
                ? "; may be doing given-name work" : "") +
              ". Candidates stay open.",
          }))}
        />
      )}
      {show("texture") && (
        <Wave19Rows
          title="Clock, calendar, quantity, and dress"
          explanation="Kind, register, precision, and form style."
          emptyText="No time wording counted yet."
          rows={[
            ...countRows(profile.byKind, kindLabel),
            ...countRows(profile.byRegister, registerLabel),
            ...countRows(profile.byPrecision, precisionLabel),
            ...countRows(profile.byFormStyle,
              (value) => value.replace(/-/g, " ")),
            {
              name: "Constructions counted",
              text: `${profile.clockOccurrences} clock forms, ` +
                `${profile.dateOccurrences} date forms, ` +
                `${profile.quantityOccurrences} quantity forms, ` +
                `${profile.phraseOccurrences} phrases, ` +
                `${profile.hyphenatedOccurrences} hyphenated, ` +
                `${profile.abbreviationOccurrences} abbreviations, ` +
                `${profile.yearCandidates} bare year candidates. ` +
                "A slash date keeps its order open.",
            },
          ]}
        />
      )}
      {show("compare") && (
        <>
          <Wave19TextArea
            id="vp-tools-time-second"
            label="Another passage to compare (optional)"
            value={secondPassage}
            placeholder="Paste a passage; this piece stays the first side"
            onChange={setSecondPassage}
          />
          <Wave19Rows
            title="This piece beside another, and part by part"
            explanation="Forms shared and apart; shares beside shares."
            emptyText="Paste another passage, or read the parts below."
            rows={[
              ...(comparison === null ? [] : [
                {
                  name: "Forms in both passages",
                  text: comparison.formsInBoth.length === 0
                    ? "No form stands in both."
                    : comparison.formsInBoth.join(", ") + ".",
                },
                {
                  name: "Forms only in this piece",
                  text: comparison.formsOnlyInA.length === 0
                    ? "None apart."
                    : comparison.formsOnlyInA.join(", ") + ".",
                },
                {
                  name: "Forms only in the other passage",
                  text: comparison.formsOnlyInB.length === 0
                    ? "None apart."
                    : comparison.formsOnlyInB.join(", ") + ".",
                },
                ...comparison.kindDeltas
                  .filter((row) => row.delta !== null &&
                    row.delta !== 0).map((row) => ({
                    name: `Kind share: ${kindLabel(row.value)}`,
                    text: `this piece ${row.shareA === null
                        ? "not stated" : wave17Share(row.shareA)}, ` +
                      `other ${row.shareB === null
                        ? "not stated" : wave17Share(row.shareB)}.`,
                  })),
                ...comparison.orientationDeltas
                  .filter((row) => row.delta !== null &&
                    row.delta !== 0).map((row) => ({
                    name: `Orientation share: ${
                      orientationLabel(row.value)}`,
                    text: `this piece ${row.shareA === null
                        ? "not stated" : wave17Share(row.shareA)}, ` +
                      `other ${row.shareB === null
                        ? "not stated" : wave17Share(row.shareB)}.`,
                  })),
              ]),
              ...segments.segments.map((row) => ({
                name: `Part: ${row.label}`,
                text: `${row.profile.totalOccurrences} time forms ` +
                  `in ${row.profile.totalWords} words` +
                  (row.profile.densityPer100Words === null
                    ? ""
                    : ` (${formatNumber(
                        row.profile.densityPer100Words, 2)} ` +
                      "per 100 words)") +
                  `; past ${row.profile.pastShare === null
                    ? "not stated"
                    : wave17Share(row.profile.pastShare)}, ` +
                  `future ${row.profile.futureShare === null
                    ? "not stated"
                    : wave17Share(row.profile.futureShare)}.`,
              })),
              ...segments.shifts.map((row) => ({
                name: `${row.fromLabel} to ${row.toLabel}`,
                text: (row.newForms.length > 0
                    ? `new forms: ${row.newForms.join(", ")}. `
                    : "") +
                  (row.droppedForms.length > 0
                    ? `forms no longer present: ${row.droppedForms
                        .join(", ")}. ` : "") +
                  (row.newForms.length === 0 &&
                    row.droppedForms.length === 0
                    ? "Same forms carry across." : ""),
              })),
            ]}
          />
        </>
      )}
      {profile.notes.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [
            `${profile.totalOccurrences} time forms ` +
              `(${profile.settledOccurrences} settled, ` +
              `${profile.ambiguousOccurrences} ambiguous) ` +
              `in ${profile.totalWords} words` +
              (profile.densityPer100Words === null
                ? "."
                : `, ${formatNumber(
                    profile.densityPer100Words, 2)} ` +
                  "per 100 words."),
            ...profile.formCounts.map((row) =>
              `${row.form}: ${row.count} counted.`),
            ...profile.notes,
          ].join("\n"),
          "Copied the time reading.",
          setStatus,
        )}
      >
        Copy time reading
      </button>
    </section>
  );
}

function PlaceWordSection(props: { documentText: string }): JSX.Element {
  const [form, setForm] = useState("");
  const [includeCandidates, setIncludeCandidates] = useState(true);
  const [includeAmbiguous, setIncludeAmbiguous] = useState(true);
  const [status, setStatus] = useState("");
  const profile = useMemo(
    () => analyzePlaceWordProfile(props.documentText, {
      includeCandidates, includeAmbiguousCandidates: includeAmbiguous,
    }),
    [props.documentText, includeCandidates, includeAmbiguous]);
  const entry = useMemo(
    () => (form.trim() === "" ? null : placeWordCatalogEntry(form.trim())), [form]);
  const kindLabel = (value: string): string =>
    PLACE_WORD_KIND_INFO.find((info) => info.kind === value)?.label
    ?? value.replace(/-/g, " ");
  const scaleLabel = (value: string): string =>
    PLACE_SCALE_INFO.find((info) => info.scale === value)?.label
    ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly { value: string; count: number; share: number | null }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} counted` + (row.share === null ? "." : ` (${wave17Share(row.share)}).`),
  }));
  return (
    <section className="vp-tools-stack vp-tools-wave32-section" aria-label="Place word depth">
      <SectionHeading title="Place words: where the wording puts the reader"
        explanation="Interiors, dwellings, landscapes, routes, boundaries, and scale." />
      <p className="vp-tools-note">
        Read against a hand-authored catalog ({PLACE_WORD_TABLES_VERSION},
        review due {PLACE_WORD_TABLES_REVIEW_DUE}). A spelling with a place
        reading is not proof that reading is at work — “park the car” and
        “room to grow” stay ambiguous candidates, counted apart — and a
        capitalized unknown after in or at is a proper-place candidate,
        never an identified place. No map or address book is consulted.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {wave18Toggle({
        label: "Include candidate forms",
        text: "Compound, proper-name, address-shaped, and numbered candidates, labeled as candidates.",
        pressed: includeCandidates, onToggle: () => setIncludeCandidates((v) => !v),
      })}
      {wave18Toggle({
        label: "Include ambiguous candidates",
        text: "Off leaves settled place forms and place-leaning readings only.",
        pressed: includeAmbiguous, onToggle: () => setIncludeAmbiguous((v) => !v),
      })}
      <Wave17TextField id="vp-tools-placeword-form" label="Look up a place word (optional)"
        value={form} placeholder="For example “harbor” or “living room”" onChange={setForm} />
      {form.trim() !== "" && (
        <p className="vp-tools-note">
          {entry === null
            ? `“${form.trim()}” is not in the catalog; absence means not listed, not wrong.`
            : describePlaceWordEntry(entry)}
        </p>
      )}
      <div className="vp-tools-stats">
        <StatCard name="Place forms" value={String(profile.totalOccurrences)}
          explanation={`${profile.settledOccurrences} settled, ${profile.ambiguousOccurrences} ambiguous, in ${profile.totalWords} words.`} />
        <StatCard name="Distinct forms" value={String(profile.distinctForms)}
          explanation={profile.smallSample
            ? "A small sample, described as a handful, not a geography."
            : "Distinct spellings counted as written."} />
        <StatCard name="Per 100 words"
          value={profile.densityPer100Words === null ? "not stated"
            : formatNumber(profile.densityPer100Words, 2)}
          explanation="Density describes wording only; it is not a target." />
      </div>
      <Wave32Rows label="Kinds" empty="No place wording found."
        rows={countRows(profile.byKind, kindLabel)} />
      <Wave32Rows label="Scales" empty="No place wording found."
        rows={countRows(profile.byScale, scaleLabel)} />
      <Wave32Rows label="Most frequent forms" empty="No forms counted."
        rows={profile.topForms.map((row) => ({
          name: row.form, text: `${row.count} counted.`,
        }))} />
      <Wave32Rows label="Evidence" empty="No occurrences to list."
        rows={profile.evidence.map((item) => ({
          name: `“${item.surface}” — ${kindLabel(item.kind)}, ${scaleLabel(item.scale)} scale`,
          text: `${item.gloss}. Role ${item.role}` +
            (item.ambiguous ? "; ambiguous candidate, reading left open." : "."),
        }))} />
      <Wave32Rows label="Notes" empty="None stated."
        rows={profile.notes.map((text) => ({ name: "Note", text }))} />
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [`${profile.totalOccurrences} place forms ` +
            `(${profile.settledOccurrences} settled, ` +
            `${profile.ambiguousOccurrences} ambiguous) in ${profile.totalWords} words.`,
            ...profile.topForms.map((row) => `${row.form}: ${row.count} counted.`),
            ...profile.notes].join("\n"),
          "Copied the place-word reading.", setStatus)}>
        Copy place-word reading
      </button>
    </section>
  );
}

function BodyWordSection(props: { documentText: string }): JSX.Element {
  const [form, setForm] = useState("");
  const [includeCandidates, setIncludeCandidates] = useState(true);
  const [includeAmbiguous, setIncludeAmbiguous] = useState(true);
  const [status, setStatus] = useState("");
  const profile = useMemo(
    () => analyzeBodyWordProfile(props.documentText, {
      includeCandidates, includeAmbiguousCandidates: includeAmbiguous,
      maxEvidence: 1000,
    }),
    [props.documentText, includeCandidates, includeAmbiguous]);
  const entry = useMemo(
    () => (form.trim() === "" ? null : bodyWordCatalogEntry(form.trim())), [form]);
  const kindLabel = (value: string): string =>
    BODY_WORD_KIND_INFO.find((info) => info.kind === value)?.label ?? value.replace(/-/g, " ");
  const regionLabel = (value: string): string =>
    BODY_REGION_INFO.find((info) => info.region === value)?.label ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly { value: string; count: number; share: number }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} counted (${wave17Share(row.share)}).`,
  }));
  const topForms = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of profile.evidence) {
      counts.set(item.display, (counts.get(item.display) ?? 0) + 1);
    }
    return [...counts.entries()].map(([formName, count]) => ({ form: formName, count }))
      .sort((a, b) => b.count - a.count || a.form.localeCompare(b.form));
  }, [profile]);
  return (
    <section className="vp-tools-stack vp-tools-wave33-section" aria-label="Body word depth">
      <SectionHeading title="Body words: where the wording puts the body"
        explanation="Kinds, regions, visibility, sensation, gesture, and scale." />
      <p className="vp-tools-note">
        Read against a hand-authored catalog ({BODY_TABLES_VERSION},
        review due {BODY_TABLES_REVIEW_DUE}). A spelling with a body
        reading is not proof that reading is at work — ambiguous forms
        stay candidates with their readings left open, counted apart.
        Wording is described only; no health reading is ever made.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {wave18Toggle({
        label: "Include candidate forms",
        text: "Compound and surname candidates, labeled as candidates.",
        pressed: includeCandidates, onToggle: () => setIncludeCandidates((v) => !v),
      })}
      {wave18Toggle({
        label: "Include ambiguous candidates",
        text: "Off leaves settled body forms and body-leaning readings only.",
        pressed: includeAmbiguous, onToggle: () => setIncludeAmbiguous((v) => !v),
      })}
      <Wave17TextField id="vp-tools-bodyword-form" label="Look up a body word (optional)"
        value={form} placeholder="For example “shoulder” or “rib cage”" onChange={setForm} />
      {form.trim() !== "" && (
        <p className="vp-tools-note">
          {entry === null
            ? `“${form.trim()}” is not in the catalog; absence means not listed, not wrong.`
            : describeBodyWordEntry(entry)}
        </p>
      )}
      <div className="vp-tools-stats">
        <StatCard name="Body forms" value={String(profile.totalOccurrences)}
          explanation={`${profile.settledOccurrences} settled, ${profile.ambiguousOccurrences} ambiguous, in ${profile.totalWords} words.`} />
        <StatCard name="Distinct forms" value={String(profile.formsPresent.length)}
          explanation={profile.smallSample
            ? "A small sample, described as a handful, not a body."
            : "Distinct spellings counted as written."} />
        <StatCard name="Per 100 words"
          value={profile.densityPer100Words === null ? "not stated"
            : formatNumber(profile.densityPer100Words, 2)}
          explanation="Density describes wording only; it is not a target." />
      </div>
      <Wave32Rows label="Kinds" empty="No body wording found."
        rows={countRows(profile.byKind, kindLabel)} />
      <Wave32Rows label="Regions" empty="No body wording found."
        rows={countRows(profile.byRegion, regionLabel)} />
      <Wave32Rows label="Most frequent forms" empty="No forms counted."
        rows={topForms.map((row) => ({
          name: row.form, text: `${row.count} counted.`,
        }))} />
      {profile.totalOccurrences > profile.evidence.length && (
        <p className="vp-tools-note">Form counts cover the first {profile.evidence.length} occurrences listed; totals cover the whole passage.</p>
      )}
      <Wave32Rows label="Evidence" empty="No occurrences to list."
        rows={profile.evidence.map((item) => ({
          name: `“${item.surface}” — ${kindLabel(item.kind)}, ${regionLabel(item.region)} region`,
          text: `${item.gloss}. Role ${item.role}` +
            (item.ambiguous ? "; ambiguous candidate, readings left open." : "."),
        }))} />
      <Wave32Rows label="Notes" empty="None stated."
        rows={profile.notes.map((text) => ({ name: "Note", text }))} />
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [`${profile.totalOccurrences} body forms ` +
            `(${profile.settledOccurrences} settled, ` +
            `${profile.ambiguousOccurrences} ambiguous) in ${profile.totalWords} words.`,
            ...topForms.map((row) => `${row.form}: ${row.count} counted.`),
            ...profile.notes].join("\n"),
          "Copied the body-word reading.", setStatus)}>
        Copy body-word reading
      </button>
    </section>
  );
}

const WordsC2Panel = memo(function WordsC2Panel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack">
      <NumberSection documentText={props.documentText} />
      <ColorSection documentText={props.documentText} />
      <TimeSection documentText={props.documentText} />
      <PlaceWordSection documentText={props.documentText} />
      <BodyWordSection documentText={props.documentText} />
    </div>
  );
});
export default WordsC2Panel;
