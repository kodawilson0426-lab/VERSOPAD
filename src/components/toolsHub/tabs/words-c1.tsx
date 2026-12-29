/* ToolsHub words tab, section group c1: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { ABBREVIATION_DOMAINS, ABBREVIATION_KIND_INFO, ABBREVIATION_REGISTER_INFO, ABBREVIATION_TABLES_REVIEW_DUE, ABBREVIATION_TABLES_VERSION, PUNCTUATION_STYLE_INFO, abbreviationAmbiguities, abbreviationCatalogEntry, analyzeAbbreviationProfile, analyzeAbbreviationSegments, classifyAbbreviationSurface, compareAbbreviationTexts, describeAbbreviationEntry, describeAbbreviationOccurrence, normalizeAbbreviationForm } from "../../../wordlab/abbreviationDepth";
import type { AbbreviationDomain, AbbreviationKind, AbbreviationRegister } from "../../../wordlab/abbreviationDepth";
import { BLEND_FIELD_INFO, BLEND_RECOVERABILITY_INFO, BLEND_REGISTER_INFO, BLEND_SPLICE_INFO, BLEND_TABLES_REVIEW_DUE, BLEND_TABLES_VERSION, analyzeBlend, analyzeBlendProfile, buildBlendCandidates, compareBlends, describeBlendReading, findBlendMates, groupBlends } from "../../../wordlab/blendDepth";
import { COMPOUND_FORM_INFO, COMPOUND_PATTERN_INFO, COMPOUND_RELATION_INFO, COMPOUND_TABLES_REVIEW_DUE, COMPOUND_TABLES_VERSION, COMPOUND_TRANSPARENCY_INFO, analyzeCompound, analyzeCompoundProfile, buildCompound, compareCompounds, describeCompoundReading, findCompoundMates, groupCompounds } from "../../../wordlab/compoundDepth";
import { PREFIX_FUNCTION_INFO, PREFIX_TABLES_REVIEW_DUE, PREFIX_TABLES_VERSION, analyzePrefixProfile, analyzePrefixes, describePrefixReading, findPrefixMates, groupWordsByPrefix, prefixProductivityInList, suggestPrefixForms } from "../../../wordlab/prefixDepth";
import { ROOT_ALTERNATION_INFO, ROOT_KIND_INFO, ROOT_TABLES_REVIEW_DUE, ROOT_TABLES_VERSION, ROOT_TRANSPARENCY_INFO, analyzeRoot, analyzeRootProfile, compareRoots, describeRootReading, findRootMates, groupWordsByRoot } from "../../../wordlab/rootDepth";
import { SectionHeading, StatCard, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, Wave19TextArea, documentParts, formatNumber, harvestDocumentWords, wave15Copy, wave17Share, wave17Words, wave18Num, wave18Toggle } from "../shared";
import { memo, useMemo, useState } from "react";
import type { JSX } from "react";

/* ---------------- Root depth (rootDepth) ---------------- */

type RootView = "all" | "profile" | "kinds" | "echo" | "word" | "compare";

const ROOT_VIEWS: readonly { id: RootView; name: string; explanation: string }[] = [
  { id: "all", name: "All root readings", explanation: "Profile, kinds, echo, one word, and comparing two words." },
  { id: "profile", name: "Passage profile", explanation: "Roots counted across this piece, with sample size." },
  { id: "kinds", name: "Kinds and transparency", explanation: "Free, bound, cranberry, unresolved; parts that add up." },
  { id: "echo", name: "Root echo", explanation: "The same root returning nearby in a different form." },
  { id: "word", name: "One word", explanation: "Root, stem chain, kind, transparency, and open readings." },
  { id: "compare", name: "Compare two words", explanation: "Same root or not, and how the root shape changes." },
];

function RootSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<RootView>("all");
  const [word, setWord] = useState("");
  const [otherWord, setOtherWord] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [echoWindow, setEchoWindow] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<RootView, "all">): boolean => view === "all" || view === id;

  const documentWords = useMemo(
    () => [...harvestDocumentWords(props.documentText).keys()].slice(0, 2000),
    [props.documentText],
  );
  const profile = useMemo(
    () => analyzeRootProfile(props.documentText, {
      knownWords: documentWords,
      maxWords: wave18Num(maxWords),
      echoWindow: wave18Num(echoWindow),
    }),
    [props.documentText, documentWords, maxWords, echoWindow],
  );
  const reading = useMemo(
    () => (word.trim() === "" ? null : analyzeRoot(word.trim(), {
      knownWords: documentWords,
    })),
    [word, documentWords],
  );
  const mates = useMemo(
    () => (word.trim() === "" ? [] : findRootMates(word.trim(), documentWords)),
    [word, documentWords],
  );
  const comparison = useMemo(
    () => (word.trim() === "" || otherWord.trim() === ""
      ? null
      : compareRoots(word.trim(), otherWord.trim(), { knownWords: documentWords })),
    [word, otherWord, documentWords],
  );
  const grouping = useMemo(
    () => groupWordsByRoot(documentWords.slice(0, 400)),
    [documentWords],
  );
  const kindLabel = (value: string): string =>
    ROOT_KIND_INFO.find((info) => info.kind === value)?.label ?? value.replace(/-/g, " ");
  const transparencyLabel = (value: string): string =>
    ROOT_TRANSPARENCY_INFO.find((info) => info.transparency === value)?.label
      ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly { value: string; count: number; per100Words: number | null }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} words` +
      (row.per100Words === null ? "." : `, ${formatNumber(row.per100Words, 2)} per hundred words.`),
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave24-section" aria-label="Root depth">
      <SectionHeading
        title="Roots: the core a word is built on"
        explanation="Root kinds, transparency, echo, and stem chains."
      />
      <p className="vp-tools-note">
        Roots are read from present-day spelling against
        hand-authored tables ({ROOT_TABLES_VERSION}, review
        due {ROOT_TABLES_REVIEW_DUE}); this is not word
        history. A core counts as free only where a word list
        or table attests it standing alone — otherwise the
        kind stays unresolved rather than guessed.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which root reading to show" options={ROOT_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-root-max" label="Read at most this many words (optional)" value={maxWords} placeholder="A cap is stated when it bites" type="number" onChange={setMaxWords} />
      <Wave17TextField id="vp-tools-root-echo" label="Echo window, words back (optional)" value={echoWindow} placeholder="Default 12 words" type="number" onChange={setEchoWindow} />
      <Wave17TextField id="vp-tools-root-word" label="One word to read" value={word} placeholder="For example “hopelessness”" onChange={setWord} />
      <Wave17TextField id="vp-tools-root-other" label="Second word to compare (optional)" value={otherWord} placeholder="For example “hopeful”" onChange={setOtherWord} />

      <div className="vp-tools-stats">
        <StatCard name="Words read" value={String(profile.wordCount)} explanation={`${profile.uniqueWords} distinct words; sample: ${profile.sampleStatus.replace(/-/g, " ")}.`} />
        <StatCard name="Distinct roots" value={String(profile.uniqueRoots)} explanation={profile.mostFrequentRoot === null ? "No root read yet." : `Most frequent: ${profile.mostFrequentRoot}.`} />
        <StatCard name="With affixes" value={profile.affixedShare === null ? "not stated" : wave17Share(profile.affixedShare)} explanation={`${profile.affixedTokenCount} words carry an affix.`} />
        <StatCard name="Root echo" value={profile.echoShare === null ? "not stated" : wave17Share(profile.echoShare)} explanation={`${profile.echoTokenCount} words echo a root nearby.`} />
      </div>
      {profile.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("profile") && (
        <Wave19Rows
          title="Roots across this piece"
          explanation="Each frequent root with the forms it takes here."
          emptyText="No roots read in this piece yet."
          rows={[
            ...profile.topRoots.map((row) => ({
              name: row.root,
              text: `${row.count} words` +
                (row.per100Words === null ? "" : `, ${formatNumber(row.per100Words, 2)} per hundred`) +
                `; forms: ${row.forms.join(", ")}; kinds: ${row.kinds.map(kindLabel).join(", ")}.`,
            })),
            ...grouping.groups.filter((group) => group.size > 1).map((group) => ({
              name: `Family: ${group.root}`,
              text: group.summary,
            })),
          ]}
        />
      )}
      {show("kinds") && (
        <Wave19Rows
          title="Kinds, transparency, and position"
          explanation="How cores stand, and whether parts add up."
          emptyText="No root kinds counted yet."
          rows={[
            ...countRows(profile.byKind, (value) => `Kind: ${kindLabel(value)}`),
            ...countRows(profile.byTransparency, (value) => `Transparency: ${transparencyLabel(value)}`),
            ...countRows(profile.byPosition, (value) => `Root position: ${value.replace(/-/g, " ")}`),
            {
              name: "Shares stated plainly",
              text: `${profile.unresolvedKindTokenCount} unresolved, ${profile.opaqueTokenCount} opaque, ` +
                `${profile.boundTokenCount} bound, ${profile.cranberryTokenCount} cranberry, ` +
                `${profile.homographTokenCount} homograph words.`,
            },
          ]}
        />
      )}
      {show("echo") && (
        <Wave19Rows
          title="Root echo nearby"
          explanation="A root returning in another form, with evidence."
          emptyText="No root echo read inside the stated window yet."
          rows={[
            ...profile.echoExamples.map((row) => ({
              name: `${row.earlierForm} then ${row.echoForm}`,
              text: `Root ${row.root}, ${row.distance} words apart, line ${row.lineIndex + 1}.`,
            })),
            ...profile.evidence.filter((row) => row.echo).map((row) => ({
              name: `${row.word} — ${row.label}`,
              text: `Line ${row.lineIndex + 1}; ${kindLabel(row.kind)}, ` +
                `${transparencyLabel(row.transparency).toLowerCase()}.`,
            })),
          ]}
        />
      )}
      {show("word") && (
        <Wave19Rows
          title="One word, core and chain"
          explanation="Root, immediate stem, and readings left open."
          emptyText="Type a word above to read its root here."
          rows={reading === null ? [] : [
            {
              name: reading.word,
              text: describeRootReading(reading),
            },
            {
              name: `Root: ${reading.root}`,
              text: `${kindLabel(reading.kind)}; ${transparencyLabel(reading.transparency)}; ` +
                `immediate stem ${reading.immediateStem}; ` +
                `${reading.affixLoad.total} affixes in all.`,
            },
            ...reading.stemChain.map((step, index) => ({
              name: `Peeling step ${index + 1}: ${step.form}`,
              text: step.inKnownList
                ? "Attested among this piece's words."
                : "Not attested among this piece's words.",
            })),
            ...(reading.alternation === undefined ? [] : [{
              name: "Root shape across the family",
              text: `${ROOT_ALTERNATION_INFO.find((info) => info.kind === reading.alternation?.kind)?.label
                ?? reading.alternation.kind.replace(/-/g, " ")}` +
                (reading.alternation.note ? `; ${reading.alternation.note}` : "") + ".",
            }]),
            ...reading.ambiguities.map((line) => ({
              name: "Open reading",
              text: line,
            })),
            {
              name: "Same-root words in this piece",
              text: mates.length === 0
                ? "None found among this piece's words."
                : mates.slice(0, 24).map((mate) => mate.word).join(", ") + ".",
            },
          ]}
        />
      )}
      {show("compare") && (
        <Wave19Rows
          title="Two words beside each other"
          explanation="Same root or not, and the shape change between."
          emptyText="Type two words above to compare their roots here."
          rows={comparison === null ? [] : [
            {
              name: `${comparison.a.word} beside ${comparison.b.word}`,
              text: comparison.summary,
            },
            {
              name: "Shape change",
              text: `${ROOT_ALTERNATION_INFO.find((info) => info.kind === comparison.alternation.kind)?.label
                ?? comparison.alternation.kind.replace(/-/g, " ")}` +
                (comparison.alternation.note ? `; ${comparison.alternation.note}` : "") + ".",
            },
          ]}
        />
      )}
      {profile.caveats.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [...profile.summary, ...profile.caveats].join("\n"),
          "Copied the root reading.",
          setStatus,
        )}
      >
        Copy root reading
      </button>
    </section>
  );
}

/* ---------------- Compound depth (compoundDepth) ---------------- */

type CompoundView = "all" | "profile" | "kinds" | "echo" | "word" | "build" | "compare";

const COMPOUND_VIEWS: readonly { id: CompoundView; name: string; explanation: string }[] = [
  { id: "all", name: "All compound readings", explanation: "Profile, kinds, echo, one word, building, comparing." },
  { id: "profile", name: "Passage profile", explanation: "Compounds counted across this piece, with sample size." },
  { id: "kinds", name: "Forms and relations", explanation: "Solid, hyphenated, open; head inside, beside, or outside." },
  { id: "echo", name: "Compound echo", explanation: "The same head or first part returning nearby." },
  { id: "word", name: "One word", explanation: "Parts, head, relation, plural, stress, open readings." },
  { id: "build", name: "Build a compound", explanation: "Join parts you name and read the seams between them." },
  { id: "compare", name: "Compare two words", explanation: "Same compound, head, first part, form, or relation." },
];

function CompoundSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<CompoundView>("all");
  const [word, setWord] = useState("");
  const [otherWord, setOtherWord] = useState("");
  const [buildParts, setBuildParts] = useState("");
  const [buildForm, setBuildForm] = useState<"solid" | "hyphenated" | "open">("solid");
  const [maxWords, setMaxWords] = useState("");
  const [echoWindow, setEchoWindow] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<CompoundView, "all">): boolean => view === "all" || view === id;

  const documentWords = useMemo(
    () => [...harvestDocumentWords(props.documentText).keys()].slice(0, 2000),
    [props.documentText],
  );
  const profile = useMemo(
    () => analyzeCompoundProfile(props.documentText, {
      maxWords: wave18Num(maxWords),
      echoWindow: wave18Num(echoWindow),
    }),
    [props.documentText, maxWords, echoWindow],
  );
  const reading = useMemo(
    () => (word.trim() === "" ? null : analyzeCompound(word.trim(), {
      knownWords: documentWords,
    })),
    [word, documentWords],
  );
  const mates = useMemo(
    () => (word.trim() === "" ? [] : findCompoundMates(word.trim(), documentWords)),
    [word, documentWords],
  );
  const coinage = useMemo(
    () => (buildParts.trim() === "" ? null : buildCompound(
      wave17Words(buildParts),
      { form: buildForm, knownWords: documentWords },
    )),
    [buildParts, buildForm, documentWords],
  );
  const comparison = useMemo(
    () => (word.trim() === "" || otherWord.trim() === ""
      ? null
      : compareCompounds(word.trim(), otherWord.trim(), { knownWords: documentWords })),
    [word, otherWord, documentWords],
  );
  const grouping = useMemo(
    () => groupCompounds(documentWords.slice(0, 400)),
    [documentWords],
  );
  const formLabel = (value: string): string =>
    COMPOUND_FORM_INFO.find((info) => info.form === value)?.label
      ?? value.replace(/-/g, " ");
  const relationLabel = (value: string): string =>
    COMPOUND_RELATION_INFO.find((info) => info.relation === value)?.label
      ?? value.replace(/-/g, " ");
  const patternLabel = (value: string): string =>
    COMPOUND_PATTERN_INFO.find((info) => info.pattern === value)?.label
      ?? value.replace(/-/g, " ");
  const transparencyLabel = (value: string): string =>
    COMPOUND_TRANSPARENCY_INFO.find((info) => info.transparency === value)?.label
      ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly { value: string; count: number; per100Units: number | null }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} units` +
      (row.per100Units === null ? "." : `, ${formatNumber(row.per100Units, 2)} per hundred units.`),
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave25-section" aria-label="Compound depth">
      <SectionHeading
        title="Compounds: words built from words"
        explanation="Parts, heads, forms, relations, echo, and coinages."
      />
      <p className="vp-tools-note">
        Compounds are read from present-day spelling against
        hand-authored tables ({COMPOUND_TABLES_VERSION}, review
        due {COMPOUND_TABLES_REVIEW_DUE}); this is not word
        history. A lookalike whose apparent parts are a spelling
        accident stays whole, and unresolved readings stay
        unresolved rather than guessed.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which compound reading to show" options={COMPOUND_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-compound-max" label="Read at most this many words (optional)" value={maxWords} placeholder="A cap is stated when it bites" type="number" onChange={setMaxWords} />
      <Wave17TextField id="vp-tools-compound-echo" label="Echo window, units back (optional)" value={echoWindow} placeholder="Default stated in the reading" type="number" onChange={setEchoWindow} />
      <Wave17TextField id="vp-tools-compound-word" label="One word to read" value={word} placeholder="For example “bookshelf” or “follow-up”" onChange={setWord} />
      <Wave17TextField id="vp-tools-compound-other" label="Second word to compare (optional)" value={otherWord} placeholder="For example “bookcase”" onChange={setOtherWord} />
      <Wave17TextField id="vp-tools-compound-build" label="Parts to join (comma-separated, optional)" value={buildParts} placeholder="For example “moon, light”" onChange={setBuildParts} />
      <Wave17Select id="vp-tools-compound-build-form" label="Joined form" value={buildForm} options={[{ value: "solid", label: "Solid, one word" }, { value: "hyphenated", label: "Hyphenated" }, { value: "open", label: "Open, spaced" }]} onChange={setBuildForm} />

      <div className="vp-tools-stats">
        <StatCard name="Words read" value={String(profile.wordCount)} explanation={`${profile.uniqueWords} distinct words; sample: ${profile.sampleStatus.replace(/-/g, " ")}.`} />
        <StatCard name="Compounds" value={String(profile.compoundCount)} explanation={`${profile.candidateCount} candidates, ${profile.unresolvedCount} unresolved.`} />
        <StatCard name="Compound share" value={profile.compoundShare === null ? "not stated" : wave17Share(profile.compoundShare)} explanation={`${profile.uniqueCompounds} distinct compounds here.`} />
        <StatCard name="Compound echo" value={profile.echoShare === null ? "not stated" : wave17Share(profile.echoShare)} explanation={`${profile.echoCount} units echo a part nearby.`} />
      </div>
      {profile.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("profile") && (
        <Wave19Rows
          title="Compounds across this piece"
          explanation="Frequent heads and parts, with grouped families."
          emptyText="No compounds read in this piece yet."
          rows={[
            ...profile.topHeads.map((row) => ({
              name: `Head: ${row.part}`,
              text: `${row.count} units; compounds: ${row.compounds.join(", ")}.`,
            })),
            ...profile.topFirstParts.map((row) => ({
              name: `First part: ${row.part}`,
              text: `${row.count} units; compounds: ${row.compounds.join(", ")}.`,
            })),
            ...grouping.groups.filter((group) => group.size > 1).map((group) => ({
              name: `Family: ${group.groupKey}`,
              text: group.summary,
            })),
          ]}
        />
      )}
      {show("kinds") && (
        <Wave19Rows
          title="Forms, relations, patterns, transparency"
          explanation="How compounds are written and how parts relate."
          emptyText="No compound kinds counted yet."
          rows={[
            ...countRows(profile.byForm, (value) => `Form: ${formLabel(value)}`),
            ...countRows(profile.byRelation, (value) => `Relation: ${relationLabel(value)}`),
            ...countRows(profile.byPattern, (value) => `Pattern: ${patternLabel(value)}`),
            ...countRows(profile.byTransparency, (value) => `Transparency: ${transparencyLabel(value)}`),
            {
              name: "Counts stated plainly",
              text: `${profile.solidCompoundCount} solid, ${profile.hyphenatedCompoundCount} hyphenated, ` +
                `${profile.openCompoundCount} open; ${profile.exocentricCount} head-outside, ` +
                `${profile.copulativeCount} copulative, ${profile.opaqueCompoundCount} opaque, ` +
                `${profile.notCompoundCount} lookalikes left whole.`,
            },
          ]}
        />
      )}
      {show("echo") && (
        <Wave19Rows
          title="Compound echo nearby"
          explanation="A head or first part returning, with evidence."
          emptyText="No compound echo read inside the stated window yet."
          rows={[
            ...profile.echoExamples.map((row) => ({
              name: `${row.earlierForm} then ${row.echoForm}`,
              text: `Shared ${row.shared.replace(/-/g, " ")} “${row.sharedPart}”, line ${row.lineIndex + 1}.`,
            })),
            ...profile.evidence.map((row) => ({
              name: `${row.word} — ${row.label}`,
              text: `Line ${row.lineIndex + 1}.`,
            })),
          ]}
        />
      )}
      {show("word") && (
        <Wave19Rows
          title="One word, parts and head"
          explanation="Reading, plural, stress, and readings left open."
          emptyText="Type a word above to read its compound shape here."
          rows={reading === null ? [] : [
            {
              name: reading.word,
              text: describeCompoundReading(reading),
            },
            {
              name: `Parts: ${reading.label || reading.word}`,
              text: `${reading.status.replace(/-/g, " ")}; ${formLabel(reading.form)}; ` +
                `${relationLabel(reading.relation)}; ${patternLabel(reading.pattern)}; ` +
                `${transparencyLabel(reading.transparency)}` +
                (reading.head ? `; head ${reading.head}` : "") + ".",
            },
            ...reading.parts.map((part) => ({
              name: `Part ${part.index + 1}: ${part.text}`,
              text: `${part.role.replace(/-/g, " ")}; ${part.kind.replace(/-/g, " ")}` +
                (part.attested ? "; attested standing alone." : "; not attested standing alone."),
            })),
            {
              name: "Plural and stress",
              text: `Plural ${reading.plural.form ?? "unresolved"} ` +
                `(${reading.plural.placement.replace(/-/g, " ")}); ` +
                `stress ${reading.stress.pattern} — ${reading.stress.note}`,
            },
            ...reading.alternatives.map((split) => ({
              name: `Open reading: ${split.label}`,
              text: split.note,
            })),
            ...reading.ambiguities.map((line) => ({
              name: "Open reading",
              text: line,
            })),
            {
              name: "Part-sharing words in this piece",
              text: mates.length === 0
                ? "None found among this piece's words."
                : mates.slice(0, 24)
                    .map((mate) => `${mate.word} (${mate.shared.replace(/-/g, " ")} ${mate.sharedPart})`)
                    .join(", ") + ".",
            },
          ]}
        />
      )}
      {show("build") && (
        <Wave19Rows
          title="A compound you build"
          explanation="Joined forms, seams, and collisions in this piece."
          emptyText="Name parts above to join them here."
          rows={coinage === null ? [] : [
            {
              name: coinage.chosen,
              text: `Solid ${coinage.solid}; hyphenated ${coinage.hyphenated}; open ${coinage.open}.`,
            },
            ...coinage.seamNotes.map((line) => ({
              name: "Seam",
              text: line,
            })),
            {
              name: "Already in this piece",
              text: coinage.collisions.length === 0
                ? "No joined form stands in this piece yet."
                : coinage.collisions.join(", ") + ".",
            },
            ...coinage.notes.map((line) => ({
              name: "Note",
              text: line,
            })),
          ]}
        />
      )}
      {show("compare") && (
        <Wave19Rows
          title="Two words beside each other"
          explanation="Same compound, head, part, form, or relation."
          emptyText="Type two words above to compare their compounds here."
          rows={comparison === null ? [] : [
            {
              name: `${comparison.a.word} beside ${comparison.b.word}`,
              text: comparison.summary,
            },
            {
              name: "Shared ground",
              text: `Same compound: ${comparison.sameCompound ? "yes" : "no"}; ` +
                `same head: ${comparison.sameHead === null ? "unresolved" : comparison.sameHead ? "yes" : "no"}; ` +
                `same first part: ${comparison.sameFirstPart === null ? "unresolved" : comparison.sameFirstPart ? "yes" : "no"}; ` +
                `same form: ${comparison.sameForm ? "yes" : "no"}.`,
            },
          ]}
        />
      )}
      {profile.caveats.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [...profile.summary, ...profile.caveats].join("\n"),
          "Copied the compound reading.",
          setStatus,
        )}
      >
        Copy compound reading
      </button>
    </section>
  );
}

/* ---------------- Blend depth (blendDepth) ---------------- */

type BlendView = "all" | "profile" | "kinds" | "echo" | "word" | "build" | "compare";

const BLEND_VIEWS: readonly { id: BlendView; name: string; explanation: string }[] = [
  { id: "all", name: "All blend readings", explanation: "Profile, kinds, echo, one word, building, comparing." },
  { id: "profile", name: "Passage profile", explanation: "Blends counted across this piece, with sample size." },
  { id: "kinds", name: "Splices and recoverability", explanation: "How sources were clipped, and whether they still show." },
  { id: "echo", name: "Blend echo", explanation: "The same source or splinter returning nearby." },
  { id: "word", name: "One word", explanation: "Sources, fragments kept, head, and readings left open." },
  { id: "build", name: "Build a blend", explanation: "Splice two source words you name and read the seams." },
  { id: "compare", name: "Compare two words", explanation: "Same blend, head, splinter, splice, or field." },
];

function BlendSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<BlendView>("all");
  const [word, setWord] = useState("");
  const [otherWord, setOtherWord] = useState("");
  const [firstSource, setFirstSource] = useState("");
  const [secondSource, setSecondSource] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [echoWindow, setEchoWindow] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<BlendView, "all">): boolean => view === "all" || view === id;

  const documentWords = useMemo(
    () => [...harvestDocumentWords(props.documentText).keys()].slice(0, 2000),
    [props.documentText],
  );
  const profile = useMemo(
    () => analyzeBlendProfile(props.documentText, {
      maxWords: wave18Num(maxWords),
      echoWindow: wave18Num(echoWindow),
      knownWords: documentWords,
    }),
    [props.documentText, maxWords, echoWindow, documentWords],
  );
  const reading = useMemo(
    () => (word.trim() === "" ? null : analyzeBlend(word.trim(), {
      knownWords: documentWords,
    })),
    [word, documentWords],
  );
  const mates = useMemo(
    () => (word.trim() === "" ? [] : findBlendMates(word.trim(), documentWords, {
      knownWords: documentWords,
    })),
    [word, documentWords],
  );
  const coinage = useMemo(
    () => (firstSource.trim() === "" || secondSource.trim() === ""
      ? null
      : buildBlendCandidates(firstSource.trim(), secondSource.trim(), {
          knownWords: documentWords,
        })),
    [firstSource, secondSource, documentWords],
  );
  const comparison = useMemo(
    () => (word.trim() === "" || otherWord.trim() === ""
      ? null
      : compareBlends(word.trim(), otherWord.trim(), { knownWords: documentWords })),
    [word, otherWord, documentWords],
  );
  const grouping = useMemo(
    () => groupBlends(documentWords.slice(0, 400), { knownWords: documentWords }),
    [documentWords],
  );
  const spliceLabel = (value: string): string =>
    BLEND_SPLICE_INFO.find((info) => info.kind === value)?.label
      ?? value.replace(/-/g, " ");
  const recoverabilityLabel = (value: string): string =>
    BLEND_RECOVERABILITY_INFO.find((info) => info.recoverability === value)?.label
      ?? value.replace(/-/g, " ");
  const fieldLabel = (value: string): string =>
    BLEND_FIELD_INFO.find((info) => info.field === value)?.label
      ?? value.replace(/-/g, " ");
  const registerLabel = (value: string): string =>
    BLEND_REGISTER_INFO.find((info) => info.register === value)?.label
      ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly { value: string; count: number; share: number | null }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} units` +
      (row.share === null ? "." : ` (${wave17Share(row.share)}).`),
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave26-section" aria-label="Blend depth">
      <SectionHeading
        title="Blends: words spliced from words"
        explanation="Sources, fragments, splinters, echo, and coinages."
      />
      <p className="vp-tools-note">
        Blends are read from present-day spelling against
        hand-authored tables ({BLEND_TABLES_VERSION}, review
        due {BLEND_TABLES_REVIEW_DUE}); this is not word
        history. A lookalike whose apparent sources are a
        spelling accident stays whole, candidate splices are
        attested only against this piece&apos;s own words, and
        unresolved readings stay unresolved rather than guessed.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which blend reading to show" options={BLEND_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-blend-max" label="Read at most this many words (optional)" value={maxWords} placeholder="A cap is stated when it bites" type="number" onChange={setMaxWords} />
      <Wave17TextField id="vp-tools-blend-echo" label="Echo window, units back (optional)" value={echoWindow} placeholder="Default stated in the reading" type="number" onChange={setEchoWindow} />
      <Wave17TextField id="vp-tools-blend-word" label="One word to read" value={word} placeholder="For example “brunch” or “hangry”" onChange={setWord} />
      <Wave17TextField id="vp-tools-blend-other" label="Second word to compare (optional)" value={otherWord} placeholder="For example “smog”" onChange={setOtherWord} />
      <Wave17TextField id="vp-tools-blend-first" label="First source word to splice (optional)" value={firstSource} placeholder="For example “breakfast”" onChange={setFirstSource} />
      <Wave17TextField id="vp-tools-blend-second" label="Second source word to splice (optional)" value={secondSource} placeholder="For example “lunch”" onChange={setSecondSource} />

      <div className="vp-tools-stats">
        <StatCard name="Words read" value={String(profile.wordCount)} explanation={`${profile.uniqueWords} distinct words; sample: ${profile.sampleStatus.replace(/-/g, " ")}.`} />
        <StatCard name="Blends" value={String(profile.blendCount)} explanation={`${profile.candidateCount} candidates, ${profile.unresolvedCount} unresolved.`} />
        <StatCard name="Blend share" value={profile.blendShare === null ? "not stated" : wave17Share(profile.blendShare)} explanation={`${profile.uniqueBlends} distinct blends here.`} />
        <StatCard name="Blend echo" value={profile.echoShare === null ? "not stated" : wave17Share(profile.echoShare)} explanation={`${profile.echoCount} units echo a source or splinter nearby.`} />
      </div>
      {profile.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("profile") && (
        <Wave19Rows
          title="Blends across this piece"
          explanation="Frequent sources, heads, splinters, grouped families."
          emptyText="No blends read in this piece yet."
          rows={[
            ...profile.topSources.map((row) => ({
              name: `Source: ${row.part}`,
              text: `${row.count} units; blends: ${row.blends.join(", ")}.`,
            })),
            ...profile.topHeads.map((row) => ({
              name: `Head: ${row.part}`,
              text: `${row.count} units; blends: ${row.blends.join(", ")}.`,
            })),
            ...profile.topSplinters.map((row) => ({
              name: `Splinter: ${row.part}`,
              text: `${row.count} units; blends: ${row.blends.join(", ")}.`,
            })),
            ...grouping.groups.filter((group) => group.size > 1).map((group) => ({
              name: `Family: ${group.groupKey}`,
              text: group.summary,
            })),
          ]}
        />
      )}
      {show("kinds") && (
        <Wave19Rows
          title="Splices, recoverability, fields, registers"
          explanation="How sources were clipped and how blends read."
          emptyText="No blend kinds counted yet."
          rows={[
            ...countRows(profile.bySpliceKind, (value) => `Splice: ${spliceLabel(value)}`),
            ...countRows(profile.byRecoverability, (value) => `Recoverability: ${recoverabilityLabel(value)}`),
            ...countRows(profile.byField, (value) => `Field: ${fieldLabel(value)}`),
            ...countRows(profile.byRegister, (value) => `Register: ${registerLabel(value)}`),
            ...countRows(profile.byCurrency, (value) => `Currency: ${value.replace(/-/g, " ")}`),
            ...countRows(profile.byNameKind, (value) => `Name kind: ${value.replace(/-/g, " ")}`),
            {
              name: "Counts stated plainly",
              text: `${profile.overlapBlendCount} overlap splices, ` +
                `${profile.opaqueBlendCount} opaque, ${profile.transparentBlendCount} transparent, ` +
                `${profile.brandBlendCount} brands, ${profile.notBlendCount} lookalikes left whole.`,
            },
          ]}
        />
      )}
      {show("echo") && (
        <Wave19Rows
          title="Blend echo nearby"
          explanation="A source or splinter returning, with evidence."
          emptyText="No blend echo read inside the stated window yet."
          rows={[
            ...profile.echoExamples.map((row) => ({
              name: `${row.earlierForm} then ${row.echoForm}`,
              text: `Shared ${row.shared} “${row.sharedPart}”, line ${row.lineIndex + 1}.`,
            })),
            ...profile.evidence.map((row) => ({
              name: `${row.word} — ${row.label}`,
              text: `Line ${row.lineIndex + 1}; ${spliceLabel(row.spliceKind)}, ` +
                `${recoverabilityLabel(row.recoverability)}.`,
            })),
          ]}
        />
      )}
      {show("word") && (
        <Wave19Rows
          title="One word, sources and fragments"
          explanation="Reading, kept fragments, head, readings left open."
          emptyText="Type a word above to read its blend shape here."
          rows={reading === null ? [] : [
            {
              name: reading.word,
              text: describeBlendReading(reading),
            },
            {
              name: `Sources: ${reading.label || reading.word}`,
              text: `${reading.status.replace(/-/g, " ")}; ${spliceLabel(reading.spliceKind)}; ` +
                `${recoverabilityLabel(reading.recoverability)}; ${fieldLabel(reading.field)}; ` +
                `${registerLabel(reading.register)}` +
                (reading.head ? `; head ${reading.head}` : "") +
                (reading.splinter ? `; splinter ${reading.splinter}` : "") + ".",
            },
            ...reading.members.map((member) => ({
              name: `Source ${member.index + 1}: ${member.source}`,
              text: `Kept “${member.kept}” (${member.position.replace(/-/g, " ")}), ` +
                `dropped “${member.dropped || "nothing"}”; ${member.role.replace(/-/g, " ")}` +
                (member.attested ? "; attested standing alone." : "; not attested standing alone."),
            })),
            ...reading.alternatives.map((split) => ({
              name: `Open reading: ${split.label}`,
              text: `${spliceLabel(split.spliceKind)}; kept ${split.kept.join(" + ")}.`,
            })),
            ...reading.ambiguities.map((line) => ({
              name: "Open reading",
              text: line,
            })),
            {
              name: "Blend-sharing words in this piece",
              text: mates.length === 0
                ? "None found among this piece's words."
                : mates.slice(0, 24)
                    .map((mate) => `${mate.word} (${mate.shared} ${mate.sharedPart})`)
                    .join(", ") + ".",
            },
          ]}
        />
      )}
      {show("build") && (
        <Wave19Rows
          title="A blend you build"
          explanation="Splice candidates, seams, and collisions in this piece."
          emptyText="Name two source words above to splice them here."
          rows={coinage === null ? [] : [
            {
              name: `${coinage.first} + ${coinage.second}`,
              text: `${coinage.totalGenerated} mechanical splices generated; ` +
                `the builder orders spellings and does not judge the coinage.`,
            },
            ...coinage.candidates.slice(0, 12).map((candidate) => ({
              name: candidate.word,
              text: `${candidate.label}; kept ${candidate.kept.join(" + ")}, ` +
                `dropped ${candidate.dropped.map((part) => part || "nothing").join(" + ")}; ` +
                `${spliceLabel(candidate.spliceKind)}` +
                (candidate.collisions.length > 0
                  ? `; already standing: ${candidate.collisions.join(", ")}` : "") +
                (candidate.seamNotes.length > 0
                  ? `; seam: ${candidate.seamNotes.join(" ")}` : "") + ".",
            })),
            ...coinage.notes.map((line) => ({
              name: "Note",
              text: line,
            })),
          ]}
        />
      )}
      {show("compare") && (
        <Wave19Rows
          title="Two words beside each other"
          explanation="Same blend, head, splinter, splice, or field."
          emptyText="Type two words above to compare their blends here."
          rows={comparison === null ? [] : [
            {
              name: `${comparison.a.word} beside ${comparison.b.word}`,
              text: comparison.summary,
            },
            {
              name: "Shared ground",
              text: `Same blend: ${comparison.sameBlend ? "yes" : "no"}; ` +
                `shared sources: ${comparison.sharedSources.join(", ") || "none"}; ` +
                `same head: ${comparison.sameHead === null ? "unresolved" : comparison.sameHead ? "yes" : "no"}; ` +
                `same splinter: ${comparison.sameSplinter === null ? "unresolved" : comparison.sameSplinter ? "yes" : "no"}.`,
            },
          ]}
        />
      )}
      {profile.caveats.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [...profile.summary, ...profile.caveats].join("\n"),
          "Copied the blend reading.",
          setStatus,
        )}
      >
        Copy blend reading
      </button>
    </section>
  );
}

/* ---------------- Prefix depth (prefixDepth) ---------------- */

type PrefixView = "all" | "profile" | "kinds" | "word" | "build" | "compare";

const PREFIX_VIEWS: readonly { id: PrefixView; name: string; explanation: string }[] = [
  { id: "all", name: "All prefix readings", explanation: "Profile, kinds, one word, building, and comparing." },
  { id: "profile", name: "Passage profile", explanation: "Prefixed words counted across this piece, with sample size." },
  { id: "kinds", name: "Jobs and spread", explanation: "What openings do, and how broadly each spreads over stems." },
  { id: "word", name: "One word", explanation: "Stack, scope, negation flavor, and senses left open." },
  { id: "build", name: "Build with a prefix", explanation: "Candidate forms a stem could build, attested or not." },
  { id: "compare", name: "Compare two words", explanation: "Same opening, same stack, or shared layers between words." },
];

function PrefixSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<PrefixView>("all");
  const [word, setWord] = useState("");
  const [otherWord, setOtherWord] = useState("");
  const [stem, setStem] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<PrefixView, "all">): boolean => view === "all" || view === id;

  const documentWords = useMemo(
    () => [...harvestDocumentWords(props.documentText).keys()].slice(0, 2000),
    [props.documentText],
  );
  const profile = useMemo(
    () => analyzePrefixProfile(props.documentText, {
      maxWords: wave18Num(maxWords),
      knownWords: documentWords,
    }),
    [props.documentText, maxWords, documentWords],
  );
  const reading = useMemo(
    () => (word.trim() === "" ? null : analyzePrefixes(word.trim(), {
      knownWords: documentWords,
    })),
    [word, documentWords],
  );
  const otherReading = useMemo(
    () => (otherWord.trim() === "" ? null : analyzePrefixes(otherWord.trim(), {
      knownWords: documentWords,
    })),
    [otherWord, documentWords],
  );
  const mates = useMemo(
    () => (word.trim() === "" ? [] : findPrefixMates(word.trim(), documentWords, {
      knownWords: documentWords,
    })),
    [word, documentWords],
  );
  const candidates = useMemo(
    () => (stem.trim() === "" ? [] : suggestPrefixForms(stem.trim(), {
      knownWords: documentWords,
    })),
    [stem, documentWords],
  );
  const grouping = useMemo(
    () => groupWordsByPrefix(documentWords.slice(0, 400), { knownWords: documentWords }),
    [documentWords],
  );
  const listProductivity = useMemo(
    () => prefixProductivityInList(documentWords.slice(0, 400), {
      knownWords: documentWords,
    }),
    [documentWords],
  );
  const functionLabel = (value: string): string =>
    PREFIX_FUNCTION_INFO.find((info) => info.fn === value)?.label
      ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly { value: string; count: number; share: number | null }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} counted` +
      (row.share === null ? "." : ` (${wave17Share(row.share)}).`),
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave27-section" aria-label="Prefix depth">
      <SectionHeading
        title="Prefixes: openings at the front of words"
        explanation="Stacks, scope, negation flavors, spread, and coinages."
      />
      <p className="vp-tools-note">
        Prefixes are read from present-day spelling against
        hand-authored tables ({PREFIX_TABLES_VERSION}, review
        due {PREFIX_TABLES_REVIEW_DUE}); this is not word
        history. A lookalike stays whole, homographic senses
        stay open unless your own words lean, and a built form
        is attested only against this piece&apos;s own words.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which prefix reading to show" options={PREFIX_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-prefix-max" label="Read at most this many words (optional)" value={maxWords} placeholder="A cap is stated when it bites" type="number" onChange={setMaxWords} />
      <Wave17TextField id="vp-tools-prefix-word" label="One word to read" value={word} placeholder="For example “overnight” or “re-sign”" onChange={setWord} />
      <Wave17TextField id="vp-tools-prefix-other" label="Second word to compare (optional)" value={otherWord} placeholder="For example “nonfiction”" onChange={setOtherWord} />
      <Wave17TextField id="vp-tools-prefix-stem" label="Stem to build forms from (optional)" value={stem} placeholder="For example “happy”" onChange={setStem} />

      <div className="vp-tools-stats">
        <StatCard name="Words read" value={String(profile.wordCount)} explanation={`${profile.uniqueWords} distinct words; sample: ${profile.sampleStatus.replace(/-/g, " ")}.`} />
        <StatCard name="Prefixed words" value={String(profile.prefixedTokenCount)} explanation={`${profile.opaqueTokenCount} left whole as opaque.`} />
        <StatCard name="Prefixed share" value={profile.prefixedShare === null ? "not stated" : wave17Share(profile.prefixedShare)} explanation="Most words carry no claimed prefix; that is ordinary." />
        <StatCard name="Negating words" value={String(profile.negationTokenCount)} explanation={`${profile.ambiguousTokenCount} carry a sense left open.`} />
      </div>
      {profile.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("profile") && (
        <Wave19Rows
          title="Prefixes across this piece"
          explanation="Frequent openings, grouped families, stack depths."
          emptyText="No prefixed words read in this piece yet."
          rows={[
            ...countRows(profile.byPrefix, (value) => `Prefix: ${value}`),
            ...grouping.filter((group) => group.words.length > 1).map((group) => ({
              name: `Family: ${group.display}`,
              text: `${functionLabel(group.fn)}; words: ${group.words.slice(0, 24).join(", ")}.`,
            })),
            ...countRows(profile.stackingDistribution, (value) => `Stack depth ${value}`),
            {
              name: "Counts stated plainly",
              text: `${profile.hyphenatedTokenCount} hyphenated openings, ` +
                `${profile.irregularTokenCount} irregular forms, ` +
                `deepest stack ${profile.maxStackingDepth}.`,
            },
          ]}
        />
      )}
      {show("kinds") && (
        <Wave19Rows
          title="Jobs, negation, and spread over stems"
          explanation="What openings do here, and how living each pattern is."
          emptyText="No prefix kinds counted yet."
          rows={[
            ...countRows(profile.byFunction, (value) => `Job: ${functionLabel(value)}`),
            ...countRows(profile.byNegationKind, (value) => `Negation: ${value.replace(/-/g, " ")}`),
            ...countRows(profile.byProductivity, (value) => `Productivity: ${value}`),
            ...countRows(profile.byTransparency, (value) => `Transparency: ${value.replace(/-/g, " ")}`),
            ...listProductivity.map((row) => ({
              name: `Spread: ${row.display}`,
              text: `${row.spread} in this piece — ${row.typeCount} words over ` +
                `${row.distinctStems} stems; catalog tendency ${row.catalogProductivity}.`,
            })),
            ...profile.productivity.map((row) => ({
              name: `In passage: ${row.display}`,
              text: `${row.tokenCount} tokens, ${row.typeCount} distinct words, ` +
                `${row.distinctStems} distinct stems (${row.spread}).`,
            })),
          ]}
        />
      )}
      {show("word") && (
        <Wave19Rows
          title="One word, stack and scope"
          explanation="Layers outer to inner, negation, senses left open."
          emptyText="Type a word above to read its opening here."
          rows={reading === null ? [] : [
            {
              name: reading.word,
              text: describePrefixReading(reading),
            },
            {
              name: `Stack: ${reading.label}`,
              text: reading.hasPrefix
                ? `${reading.stackingDepth} layers over “${reading.stem}”; ` +
                  `transparency ${reading.transparency.replace(/-/g, " ")}; ` +
                  `${reading.confidence} confidence.`
                : "No prefix claimed; the word stands as its own stem.",
            },
            ...reading.layers.map((layer) => ({
              name: `Layer ${layer.position + 1}: ${layer.display}`,
              text: `${functionLabel(layer.fn)} — ${layer.gloss}; scopes over ` +
                `“${layer.scopeStem}”; productivity ${layer.productivity}` +
                `${layer.hyphenated ? "; hyphen marks the seam" : ""}.`,
            })),
            ...(reading.negation.present ? [{
              name: `Negation: ${reading.negation.kind.replace(/-/g, " ")}`,
              text: reading.negation.wording +
                (reading.negation.bracketings.length > 0
                  ? ` Open bracketings: ${reading.negation.bracketings.join("; ")}.`
                  : ""),
            }] : []),
            ...reading.ambiguities.map((row) => ({
              name: `Open senses: ${row.display}`,
              text: row.candidates
                .map((sense) => `${sense.senseId} (${sense.example})`).join(", ") +
                (row.leaning
                  ? `; your words lean to ${row.leaning}.`
                  : "; spelling leaves every sense open."),
            })),
            {
              name: "Prefix-sharing words in this piece",
              text: mates.length === 0
                ? "None found among this piece's words."
                : mates.slice(0, 24).join(", ") + ".",
            },
          ]}
        />
      )}
      {show("build") && (
        <Wave19Rows
          title="Forms a stem could build"
          explanation="Candidates only; existence claimed where attested."
          emptyText="Name a stem above to build candidate forms here."
          rows={candidates.slice(0, 24).map((candidate) => ({
            name: candidate.form,
            text: `${candidate.display} (${functionLabel(candidate.fn)}): ${candidate.gloss}; ` +
              `productivity ${candidate.productivity}` +
              (candidate.alternateForm
                ? `; also spelled ${candidate.alternateForm}` : "") +
              (candidate.attested
                ? "; attested in this piece."
                : "; not attested here — a candidate, not a claim.") +
              ` ${candidate.note}`,
          }))}
        />
      )}
      {show("compare") && (
        <Wave19Rows
          title="Two words beside each other"
          explanation="Same opening, same stack, shared layers, negation."
          emptyText="Type two words above to compare their openings here."
          rows={reading === null || otherReading === null ? [] : [
            {
              name: `${reading.word} beside ${otherReading.word}`,
              text: `${reading.label} beside ${otherReading.label}.`,
            },
            {
              name: "Shared ground",
              text: `Same outermost opening: ${
                reading.outermost !== null &&
                reading.outermost.canonicalDisplay ===
                  otherReading.outermost?.canonicalDisplay
                  ? "yes" : "no"}; same whole stack: ${
                reading.signature !== "" &&
                reading.signature === otherReading.signature
                  ? "yes" : "no"}; shared layers: ${
                reading.layers
                  .map((layer) => layer.canonicalDisplay)
                  .filter((display) => otherReading.layers.some(
                    (layer) => layer.canonicalDisplay === display))
                  .join(", ") || "none"}.`,
            },
            {
              name: "Negation flavors",
              text: `${reading.word}: ${reading.negation.kind.replace(/-/g, " ")}; ` +
                `${otherReading.word}: ${otherReading.negation.kind.replace(/-/g, " ")}. ` +
                "Described beside each other, never swapped.",
            },
          ]}
        />
      )}
      {profile.caveats.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [...profile.summary, ...profile.caveats].join("\n"),
          "Copied the prefix reading.",
          setStatus,
        )}
      >
        Copy prefix reading
      </button>
    </section>
  );
}

/* ---------------- Abbreviation depth (abbreviationDepth) ---------------- */

type AbbreviationView = "all" | "profile" | "forms" | "declared" | "ambiguity" | "texture" | "compare";

const ABBREVIATION_VIEWS: readonly { id: AbbreviationView; name: string; explanation: string }[] = [
  { id: "all", name: "All shortened-form readings", explanation: "Profile, forms, declared, ambiguity, texture, comparing." },
  { id: "profile", name: "Passage profile", explanation: "Shortened forms counted across this piece, with sample size." },
  { id: "forms", name: "One form", explanation: "Kind, expansions, register, punctuation, and casing." },
  { id: "declared", name: "Spelled out or bare", explanation: "Where the passage spells a form out, and where it does not." },
  { id: "ambiguity", name: "Forms with several readings", explanation: "Every candidate stays open; nearby cues only lean." },
  { id: "texture", name: "Register and punctuation", explanation: "Formal beside internet forms, dotted beside undotted." },
  { id: "compare", name: "Compare passages and parts", explanation: "This piece beside another passage, and part by part." },
];

type AbbreviationOwnKind = Exclude<AbbreviationKind, "letter-sequence-unknown">;

interface AbbreviationOwnDraft {
  form: string; expansion: string; kind: AbbreviationOwnKind;
  register: AbbreviationRegister; domain: AbbreviationDomain;
}

interface AbbreviationKnownDraft { form: string; expansion: string; }

function AbbreviationSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<AbbreviationView>("all");
  const [form, setForm] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [includeCandidates, setIncludeCandidates] = useState(true);
  const [own, setOwn] = useState<AbbreviationOwnDraft[]>([]);
  const [ownForm, setOwnForm] = useState("");
  const [ownExpansion, setOwnExpansion] = useState("");
  const [ownKind, setOwnKind] = useState<AbbreviationOwnKind>("initialism");
  const [ownRegister, setOwnRegister] = useState<AbbreviationRegister>("neutral");
  const [ownDomain, setOwnDomain] = useState<AbbreviationDomain>("general");
  const [known, setKnown] = useState<AbbreviationKnownDraft[]>([]);
  const [knownForm, setKnownForm] = useState("");
  const [knownExpansion, setKnownExpansion] = useState("");
  const [secondPassage, setSecondPassage] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<AbbreviationView, "all">): boolean => view === "all" || view === id;

  const options = useMemo(() => ({
    maxWords: wave18Num(maxWords),
    includeCandidates,
    lexicon: own,
    knownExpansions: Object.fromEntries(
      known.map((item) => [normalizeAbbreviationForm(item.form), item.expansion]),
    ),
  }), [maxWords, includeCandidates, own, known]);
  const profile = useMemo(
    () => analyzeAbbreviationProfile(props.documentText, options),
    [props.documentText, options],
  );
  const ambiguities = useMemo(
    () => abbreviationAmbiguities(props.documentText, options),
    [props.documentText, options],
  );
  const entry = useMemo(
    () => (form.trim() === "" ? null : abbreviationCatalogEntry(form.trim())),
    [form],
  );
  const surface = useMemo(
    () => (form.trim() === "" ? null : classifyAbbreviationSurface(form.trim())),
    [form],
  );
  const comparison = useMemo(
    () => (secondPassage.trim() === ""
      ? null
      : compareAbbreviationTexts(props.documentText, secondPassage, options)),
    [props.documentText, secondPassage, options],
  );
  const segments = useMemo(
    () => analyzeAbbreviationSegments(
      documentParts(props.documentText).slice(0, 24)
        .map((part) => ({ label: part.label, text: part.text })),
      options,
    ),
    [props.documentText, options],
  );
  const kindLabel = (value: string): string =>
    ABBREVIATION_KIND_INFO.find((info) => info.kind === value)?.label
      ?? value.replace(/-/g, " ");
  const registerLabel = (value: string): string =>
    ABBREVIATION_REGISTER_INFO.find((info) => info.register === value)?.label
      ?? value.replace(/-/g, " ");
  const punctuationLabel = (value: string): string =>
    PUNCTUATION_STYLE_INFO.find((info) => info.style === value)?.label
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
    if (ownForm.trim() === "" || ownExpansion.trim() === "") {
      setStatus("Give your form and what it stands for first.");
      return;
    }
    setOwn((items) => [...items, {
      form: ownForm.trim(), expansion: ownExpansion.trim(),
      kind: ownKind, register: ownRegister, domain: ownDomain,
    }]);
    setStatus(`“${ownForm.trim()}” added for this visit. Your tagging wins over the catalog.`);
    setOwnForm(""); setOwnExpansion("");
  };
  const addKnown = () => {
    if (knownForm.trim() === "" || knownExpansion.trim() === "") {
      setStatus("Give the form and the reading you know it carries here.");
      return;
    }
    setKnown((items) => [...items, {
      form: knownForm.trim(), expansion: knownExpansion.trim(),
    }]);
    setStatus(`Your reading of “${knownForm.trim()}” is recorded as yours for this visit.`);
    setKnownForm(""); setKnownExpansion("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave28-section" aria-label="Abbreviation depth">
      <SectionHeading
        title="Abbreviations: shortened forms on the page"
        explanation="Acronyms, initialisms, abbreviations, clippings, ambiguity."
      />
      <p className="vp-tools-note">
        Shortened forms are read against hand-authored tables
        ({ABBREVIATION_TABLES_VERSION}, review due{" "}
        {ABBREVIATION_TABLES_REVIEW_DUE}). Whether a form is
        said as a word or as letters cannot be read off the
        page, so an unlisted letter sequence stays unclassified.
        A form used bare is described, never faulted, and a
        catalog expansion is a candidate reading, not a swap.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which shortened-form reading to show" options={ABBREVIATION_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Count unknown spelling candidates",
        text: "Off reports only forms the catalog or your list knows.",
        pressed: includeCandidates,
        onToggle: () => setIncludeCandidates((value) => !value),
      })}
      <Wave17TextField id="vp-tools-abbreviation-max" label="Read at most this many words (optional)" value={maxWords} placeholder="A cap is stated when it bites" type="number" onChange={setMaxWords} />
      <Wave17TextField id="vp-tools-abbreviation-form" label="One form to read" value={form} placeholder="For example “NASA”, “Dr.”, or “lab”" onChange={setForm} />

      <SectionHeading title="Add your own shortened form" explanation="A coined or house form the catalog cannot know." />
      <Wave17TextField id="vp-tools-abbreviation-own-form" label="Your form" value={ownForm} placeholder="As you write it" onChange={setOwnForm} />
      <Wave17TextField id="vp-tools-abbreviation-own-expansion" label="What it stands for" value={ownExpansion} placeholder="Spelled out in your words" onChange={setOwnExpansion} />
      <Wave17Select id="vp-tools-abbreviation-own-kind" label="Kind, as you say it" value={ownKind} options={ABBREVIATION_KIND_INFO.filter((info) => info.kind !== "letter-sequence-unknown").map((info) => ({ value: info.kind as AbbreviationOwnKind, label: info.label }))} onChange={setOwnKind} />
      <Wave17Select id="vp-tools-abbreviation-own-register" label="Register it travels in" value={ownRegister} options={ABBREVIATION_REGISTER_INFO.map((info) => ({ value: info.register, label: info.label }))} onChange={setOwnRegister} />
      <Wave17Select id="vp-tools-abbreviation-own-domain" label="Where it mostly lives" value={ownDomain} options={ABBREVIATION_DOMAINS.map((domain) => ({ value: domain, label: domain.replace(/-/g, " ") }))} onChange={setOwnDomain} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addOwn}>
        Add this form
      </button>
      {own.length > 0 && (
        <ul className="vp-tools-list">
          {own.map((item, index) => (
            <li key={`${item.form}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.form}</span>
                <span className="vp-tools-row__text">{kindLabel(item.kind)} for {item.expansion}</span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setOwn((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading title="State a reading you know" explanation="Your knowledge leans an ambiguous form, recorded as yours." />
      <Wave17TextField id="vp-tools-abbreviation-known-form" label="Ambiguous form" value={knownForm} placeholder="For example “PC” or “vet”" onChange={setKnownForm} />
      <Wave17TextField id="vp-tools-abbreviation-known-expansion" label="Reading it carries here" value={knownExpansion} placeholder="The expansion you mean in this piece" onChange={setKnownExpansion} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addKnown}>
        Record this reading
      </button>
      {known.length > 0 && (
        <ul className="vp-tools-list">
          {known.map((item, index) => (
            <li key={`${item.form}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.form}</span>
                <span className="vp-tools-row__text">Reads as {item.expansion}, by your statement.</span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setKnown((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <Wave19TextArea
        id="vp-tools-abbreviation-second"
        label="Second passage to compare (optional)"
        value={secondPassage}
        placeholder="Paste another passage; it is read beside this piece, for this visit only."
        onChange={setSecondPassage}
      />

      <div className="vp-tools-stats">
        <StatCard name="Words read" value={String(profile.totalWords)} explanation={profile.smallSample ? "A small sample; shares are stated plainly." : "Sample size stated with every share."} />
        <StatCard name="Shortened forms" value={String(profile.totalOccurrences)} explanation={`${profile.distinctForms} distinct forms.`} />
        <StatCard name="Per 100 words" value={profile.densityPer100Words === null ? "not stated" : formatNumber(profile.densityPer100Words, 2)} explanation={`${profile.unknownCandidateOccurrences} unknown candidates among them.`} />
        <StatCard name="Spelled out share" value={profile.declaredShare === null ? "not stated" : wave17Share(profile.declaredShare)} explanation={`${profile.ambiguousOccurrences} occurrences carry several readings.`} />
      </div>

      {show("profile") && (
        <Wave19Rows
          title="Forms across this piece"
          explanation="Each form counted, with how it is spelled out."
          emptyText="No shortened forms read in this piece yet."
          rows={[
            ...profile.byForm.map((row) => ({
              name: row.display,
              text: `${kindLabel(row.kind)}${row.known ? "" : ", unknown candidate"}; ` +
                `${row.count} counted; surfaces ${row.surfaces.join(", ")}; ` +
                `${row.declaration.replace(/-/g, " ")}` +
                (row.ambiguous ? "; several readings stay open" : "") + ".",
            })),
            {
              name: "Counts stated plainly",
              text: `${profile.saidBothWaysOccurrences} occurrences of forms said both ` +
                `ways; ${profile.unknownCandidateForms.length} unknown candidate forms` +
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
                    : `Not in the catalog as written; ${surface.punctuation}, ` +
                      `${surface.casePattern.replace(/-/g, " ")}, ${surface.letterCount} letters. ` +
                      "Whether it is said as a word or as letters stays open.",
                }]
              : [{
                  name: entry.display,
                  text: describeAbbreviationEntry(entry),
                }]),
            ...profile.evidence
              .filter((row) => form.trim() === "" ||
                row.normalized === normalizeAbbreviationForm(form))
              .map((row) => ({
                name: `${row.surface}, line ${row.lineIndex + 1}`,
                text: describeAbbreviationOccurrence(row),
              })),
          ]}
        />
      )}
      {show("declared") && (
        <Wave19Rows
          title="Spelled out in the passage, or bare"
          explanation="Declared here means declared in this passage."
          emptyText="No spelling-out stands in this piece yet."
          rows={[
            ...profile.declarations.map((row) => ({
              name: `${row.display}: ${row.expansionText}`,
              text: `${row.pattern.replace(/-/g, " ")}; ` +
                (row.relation === "catalog-candidate"
                  ? "matches a catalog candidate"
                  : row.relation === "caller-lexicon"
                    ? "matches your own form"
                    : "your own expansion, recorded as yours, not an error") +
                (row.initialsLineUp ? "; initials line up" : "; initials do not line up") + ".",
            })),
            {
              name: "Forms spelled out",
              text: profile.declaredForms.length === 0
                ? "None in this passage."
                : profile.declaredForms.join(", ") + ".",
            },
            {
              name: "Forms used bare throughout",
              text: profile.undeclaredForms.length === 0
                ? "None; every form is spelled out somewhere here."
                : `${profile.undeclaredForms.join(", ")}. Bare use is described, not faulted.`,
            },
            {
              name: "Spelled out after first use",
              text: profile.declaredAfterFirstUseForms.length === 0
                ? "None; spelling-outs stand at or before first use."
                : profile.declaredAfterFirstUseForms.join(", ") + ".",
            },
          ]}
        />
      )}
      {show("ambiguity") && (
        <Wave19Rows
          title="One form, several expansions"
          explanation="Cue words lean a reading; they never rule it."
          emptyText="No ambiguous form stands in this piece yet."
          rows={ambiguities.map((row) => ({
            name: row.display,
            text: `${row.occurrences} occurrences; candidates: ` +
              row.expansions
                .map((candidate) => `${candidate.text} (cue words ${row.cueCounts[candidate.id] ?? 0})`)
                .join("; or ") +
              (row.leaningExpansionId === null
                ? ". No lean; every candidate stays open."
                : `. Leans to ${row.expansions.find((c) => c.id === row.leaningExpansionId)?.text ?? row.leaningExpansionId} ` +
                  `(${row.source.replace(/-/g, " ")}); the others stay open.`),
          }))}
        />
      )}
      {show("texture") && (
        <Wave19Rows
          title="Kinds, register, and punctuation texture"
          explanation="Surface proportions, in the dress the page uses."
          emptyText="No shortened-form texture counted yet."
          rows={[
            ...countRows(profile.byKind, (value) => `Kind: ${kindLabel(value)}`),
            ...countRows(profile.byRegister, (value) => `Register: ${registerLabel(value)}`),
            ...countRows(profile.byDomain, (value) => `Domain: ${value.replace(/-/g, " ")}`),
            ...countRows(profile.byPunctuation, (value) => `Punctuation: ${punctuationLabel(value)}`),
            ...countRows(profile.byCasePattern, (value) => `Casing: ${value.replace(/-/g, " ")}`),
          ]}
        />
      )}
      {show("compare") && (
        <Wave19Rows
          title="Beside another passage, and part by part"
          explanation="Density and spelling-out shifts, forms gained and dropped."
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
              ...comparison.registerDeltas
                .filter((row) => row.aCount > 0 || row.bCount > 0)
                .map((row) => ({
                  name: `Register shift: ${registerLabel(row.value)}`,
                  text: `${row.aCount} here beside ${row.bCount} there.`,
                })),
            ]),
            ...segments.segments.map((segment) => ({
              name: `Part: ${segment.label}`,
              text: `${segment.profile.totalOccurrences} shortened forms in ` +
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
                  ? `Dropped forms: ${shift.droppedForms.join(", ")}.` : "") +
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
            `${profile.totalOccurrences} shortened forms (${profile.distinctForms} distinct) ` +
              `in ${profile.totalWords} words` +
              (profile.densityPer100Words === null
                ? "."
                : `, ${formatNumber(profile.densityPer100Words, 2)} per 100 words.`),
            ...profile.byForm.map((row) =>
              `${row.display}: ${kindLabel(row.kind)}, ${row.count} counted, ` +
              `${row.declaration.replace(/-/g, " ")}.`),
            ...profile.notes,
          ].join("\n"),
          "Copied the shortened-form reading.",
          setStatus,
        )}
      >
        Copy shortened-form reading
      </button>
    </section>
  );
}

const WordsC1Panel = memo(function WordsC1Panel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack">
      <RootSection documentText={props.documentText} />
      <CompoundSection documentText={props.documentText} />
      <BlendSection documentText={props.documentText} />
      <PrefixSection documentText={props.documentText} />
      <AbbreviationSection documentText={props.documentText} />
    </div>
  );
});
export default WordsC1Panel;
