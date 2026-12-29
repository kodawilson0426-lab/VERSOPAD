/* ToolsHub rhetoric tab, section group a: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { IMAGERY_DEPTH_FEATURES, analyzeImageryDepth } from "../../../engine/imageryDepth";
import { METAPHOR_DEPTH_FEATURES, analyzeMetaphorDepth, getImageDomain, getSensoryChannel } from "../../../engine/metaphorDepth";
import type { MetaphorConstructionKind } from "../../../engine/metaphorDepth";
import { RHETORIC_FIGURES, analyzeRhetoric, getRhetoricFigure } from "../../../engine/rhetoric";
import type { RhetoricFigureId } from "../../../engine/rhetoric";
import { analyzeSymbolDepth, getSymbolCue, getSymbolFamily, getSymbolStateGroup } from "../../../engine/symbolDepth";
import { PercentBar, SectionHeading, StatCard, WAVE17_ROW_CAP, WAVE18_LINE_CAP, Wave17Chips, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, documentParts, formatNumber, headerLabel, percentText, snippetOf, wave15Copy, wave16Copy, wave17Share, wave17Words, wave18Num } from "../shared";
import { memo, useMemo, useState } from "react";
import type { JSX } from "react";

/* ------------------------------------------------------------------ */
/* Rhetoric figures (wave 6)                                           */
/* ------------------------------------------------------------------ */

/**
 * Rhetoric figures (src/engine/rhetoric.ts): anaphora, parallelism,
 * antithesis, tricolon, and rhetorical questions detected in the
 * document text. Hits the page itself shows are labeled "seen on
 * the page"; hits that turn on meaning or intent are candidates the
 * writer confirms, and can be hidden. The figure guide below each
 * reading gives the classical definition, what the figure can do,
 * an example, and how detection works and where it runs out.
 */

const RHETORIC_HIT_CAP = 30;

function lineRangeLabel(lines: readonly number[]): string {
  if (lines.length === 0) return "your text";
  const shown = lines.map((line) => line + 1);
  return shown.length === 1
    ? `line ${shown[0]}`
    : `lines ${shown[0]}–${shown[shown.length - 1]}`;
}

function RhetoricFigures(props: { documentText: string }): JSX.Element {
  const [includeCandidates, setIncludeCandidates] = useState(true);
  const [figureFilter, setFigureFilter] = useState<RhetoricFigureId | "all">("all");
  const [showAllHits, setShowAllHits] = useState(false);
  const [openGuide, setOpenGuide] = useState<ReadonlySet<string>>(new Set());

  const analysis = useMemo(
    () => analyzeRhetoric({ text: props.documentText, includeCandidates }),
    [props.documentText, includeCandidates],
  );
  const hits = figureFilter === "all"
    ? analysis.hits
    : analysis.byFigure[figureFilter];
  const shownHits = showAllHits ? hits : hits.slice(0, RHETORIC_HIT_CAP);

  const toggleGuide = (id: string) =>
    setOpenGuide((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Classic shapes in your text"
        explanation="Rhetoric figures are named patterns — repeated openings, matching frames, threes — that oratory, sermon, slam, and rap traditions use on purpose. This reading describes where they appear; it never grades the writing."
      />
      <div className="vp-tools-stats">
        <StatCard
          name="Lines read"
          value={String(analysis.summary.contentLineCount)}
          explanation="Lines with words on them. Blank lines and section headers are set aside."
        />
        <StatCard
          name="Clauses read"
          value={String(analysis.summary.clauseCount)}
          explanation="Punctuation segments — commas, semicolons, and sentence ends mark the pieces."
        />
        <StatCard
          name="Figures found"
          value={String(analysis.summary.hitCount)}
          explanation={
            analysis.summary.candidateHitCount > 0
              ? `${analysis.summary.candidateHitCount} of them are candidates only you can confirm.`
              : "Every one is a shape seen on the page."
          }
        />
        <StatCard
          name="Questions asked"
          value={String(analysis.summary.questionCount)}
          explanation="Every question segment, whether or not it carries rhetorical markers."
        />
      </div>

      <button
        type="button"
        className="vp-tools-choice"
        aria-pressed={includeCandidates}
        onClick={() => { setIncludeCandidates((value) => !value); setShowAllHits(false); }}
      >
        <span className="vp-tools-choice__name">
          Also show candidates: {includeCandidates ? "on" : "off"}
        </span>
        <span className="vp-tools-choice__text">
          Candidates carry the markers of a figure, but the figure itself
          turns on meaning or intent — opposed ideas, a question not
          seeking an answer. Off shows only shapes seen on the page.
        </span>
      </button>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-rhetoric-filter-label">
          Figure to look at
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-rhetoric-filter-label">
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={figureFilter === "all"}
            onClick={() => { setFigureFilter("all"); setShowAllHits(false); }}
          >
            <span className="vp-tools-choice__name">All figures ({analysis.summary.hitCount})</span>
            <span className="vp-tools-choice__text">Every figure found, in the order it appears.</span>
          </button>
          {RHETORIC_FIGURES.map((figure) => (
            <button
              key={figure.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={figureFilter === figure.id}
              onClick={() => { setFigureFilter(figure.id); setShowAllHits(false); }}
            >
              <span className="vp-tools-choice__name">
                {figure.name} ({analysis.counts[figure.id]})
              </span>
              <span className="vp-tools-choice__text">{figure.definition}</span>
            </button>
          ))}
        </div>
      </div>

      <SectionHeading
        title={figureFilter === "all"
          ? "What was found"
          : `${getRhetoricFigure(figureFilter)?.name ?? figureFilter} in your text`}
        explanation={
          hits.length === 0
            ? "Nothing of this shape was observed. Plain style is a tradition of its own; absence describes the surface, not the craft."
            : `Showing ${shownHits.length} of ${hits.length}. Each hit quotes your words, says what marker was seen, and labels whether the shape is on the page or a candidate for you to confirm.`
        }
      />
      <ul className="vp-tools-list">
        {shownHits.map((hit, index) => (
          <li
            key={`${hit.figure}-${hit.clauseIndexes.join("-")}-${index}`}
            className="vp-tools-card"
          >
            <div className="vp-tools-card__head">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {hit.label} · {lineRangeLabel(hit.lines)}
                </span>
                <span className="vp-tools-row__text">
                  {hit.certainty === "observed"
                    ? "Seen on the page — the shape itself is in the text."
                    : "Candidate — markers are on the page; only you can confirm the figure."}
                  {hit.memberCount !== undefined
                    ? ` ${hit.memberCount} members (${(hit.memberWordCounts ?? []).join(", ")} words, ${hit.lengthPattern ?? "mixed"} lengths).`
                    : ""}
                </span>
              </div>
            </div>
            {hit.evidence.map((evidence, evidenceIndex) => (
              <p key={evidenceIndex} className="vp-tools-evidence">
                “{snippetOf(evidence, 160)}”
              </p>
            ))}
            <p className="vp-tools-card__text">{hit.description}</p>
            <p className="vp-tools-row__text">
              Marker seen: {hit.markers.join("; ")}.
            </p>
          </li>
        ))}
      </ul>
      {hits.length > shownHits.length && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={() => setShowAllHits(true)}
        >
          Show all {hits.length} hits ({hits.length - shownHits.length} more)
        </button>
      )}
      {analysis.notes.map((note) => (
        <p key={note} className="vp-tools-note">{note}</p>
      ))}

      <SectionHeading
        title="Figure guide"
        explanation="What each figure is, what it can do, and an example. Open “How it is spotted” for the detection rule and where it runs out."
      />
      <ul className="vp-tools-list">
        {RHETORIC_FIGURES.map((figure) => {
          const open = openGuide.has(figure.id);
          return (
            <li key={figure.id} className="vp-tools-card">
              <div className="vp-tools-card__head">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {figure.name} ({analysis.counts[figure.id]} in your text)
                  </span>
                  <span className="vp-tools-row__text">{figure.classicalName}</span>
                </div>
              </div>
              <p className="vp-tools-card__text">
                <strong>What it is:</strong> {figure.definition}
              </p>
              <p className="vp-tools-card__text">
                <strong>What it can do:</strong> {figure.effect}
              </p>
              <p className="vp-tools-evidence">Example: “{figure.example}”</p>
              <button
                type="button"
                className="vp-tools-button"
                aria-expanded={open}
                aria-label={`${open ? "Hide" : "Show"} how ${figure.name} is spotted and where detection runs out`}
                onClick={() => toggleGuide(figure.id)}
              >
                {open ? "Hide how it is spotted" : "How it is spotted"}
              </button>
              {open && (
                <div className="vp-tools-why">
                  <p className="vp-tools-card__text">
                    <strong>Detection:</strong> {figure.detection}
                  </p>
                  <p className="vp-tools-card__text">
                    <strong>Where it runs out:</strong> {figure.limits}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <SectionHeading
        title="How this reading works"
        explanation="The assumptions under every hit above, stated plainly."
      />
      <div className="vp-tools-card">
        {analysis.assumptions.map((assumption) => (
          <p key={assumption} className="vp-tools-card__text">{assumption}</p>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Wave 14 sections: metaphor / pacing / coverage / habit /           */
/* voicing / register — the wave 13 depth models get surfaces.        */
/* ------------------------------------------------------------------ */

/* ---------------- Metaphor & imagery (Rhetoric tab) ----------------- */

/**
 * Metaphor depth (src/engine/metaphorDepth.ts): image fields the
 * piece keeps drawing on, tenor–vehicle frames ("grief is a locked
 * room"), and sensory channels. Every construction is a candidate
 * whose reasons name the observable frame; literal uses count
 * toward the image system, the lexicons are authored starting
 * vocabularies, and nothing is graded. Section labels come from
 * the writer's own headers; voices are not guessed.
 */

const METAPHOR_LINE_CAP = 400;

const METAPHOR_ROW_CAP = 12;

const CONSTRUCTION_LABELS: Record<MetaphorConstructionKind, string> = {
  copular: "“X is a Y” frame",
  simile: "Simile (“like” / “as … as”)",
  appositive: "Appositive (set off by commas or dashes)",
  "of-phrase": "“Of” phrase (“a sea of grief”)",
  "image-modifier": "Image word modifying an abstract word (“iron will”)",
  "animated-abstract": "Abstract subject, concrete action (“grief knocks”)",
  "conventional-image": "Conventional image (a phrase already in the language)",
};

type MetaphorView = "all" | "fields" | "pairings" | "senses";

const METAPHOR_VIEWS: readonly {
  id: MetaphorView; name: string; explanation: string;
}[] = [
  { id: "all", name: "Everything", explanation: "Image fields, pairings, and senses one after another." },
  { id: "fields", name: "Image fields", explanation: "Which concrete fields — water, rooms, roads — your words keep drawing on." },
  { id: "pairings", name: "Tenor–vehicle pairings", explanation: "What is talked about, and what it is talked about as. Candidates for you to confirm." },
  { id: "senses", name: "Senses", explanation: "Sight, sound, touch, taste, smell, temperature, motion, and pain words." },
];

function MetaphorSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<MetaphorView>("all");
  const [showAllPairings, setShowAllPairings] = useState(false);

  const { analysis, capped } = useMemo(() => {
    const lines: { text: string; section?: string }[] = [];
    let section: string | undefined;
    let cappedLines = false;
    for (const raw of props.documentText.split(/\r\n|\r|\n/)) {
      const label = headerLabel(raw);
      if (label !== null) {
        section = label;
        continue;
      }
      if (lines.length >= METAPHOR_LINE_CAP) {
        cappedLines = true;
        break;
      }
      lines.push(section ? { text: raw, section } : { text: raw });
    }
    return { analysis: analyzeMetaphorDepth({ lines }), capped: cappedLines };
  }, [props.documentText]);

  const { imageSystems, tenorVehicle, sensory } = analysis;
  const show = (id: Exclude<MetaphorView, "all">): boolean =>
    view === "all" || view === id;
  const shownPairings = showAllPairings
    ? tenorVehicle.constructions
    : tenorVehicle.constructions.slice(0, METAPHOR_ROW_CAP);

  return (
    <section
      className="vp-tools-stack vp-tools-wave14-section"
      aria-label="Metaphor and imagery"
    >
      <SectionHeading
        title="Metaphor & imagery"
        explanation="The image fields your words keep drawing on, the pairings that set one thing in terms of another, and which senses the imagery speaks to. Each pairing is a candidate read from its frame — the figurative reading is yours to confirm, and a literal sea still counts toward the water system."
      />
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-metaphor-view-label">
          Which imagery reading to show
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-metaphor-view-label"
        >
          {METAPHOR_VIEWS.map((option) => (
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

      {imageSystems.writtenLineCount === 0 ? (
        <p className="vp-tools-note">
          No written lines yet. Image fields, pairings, and senses will
          appear as lines arrive — “grief is a locked room” is the kind
          of frame this reading notices.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Image words known"
              value={String(imageSystems.occurrenceCount)}
              explanation={`${formatNumber(imageSystems.occurrencesPer100Words)} per 100 words, across ${imageSystems.imageBearingLineCount} of ${imageSystems.writtenLineCount} written lines (${percentText(imageSystems.imageBearingShare)}). Words the starting lexicon does not list are invisible here.`}
            />
            <StatCard
              name="Image fields present"
              value={String(imageSystems.domains.length)}
              explanation={
                imageSystems.domains.length === 0
                  ? "No field from the starting lexicon appears yet."
                  : `The leading field holds ${percentText(imageSystems.topDomainShare)} of field assignments; the top three hold ${percentText(imageSystems.topThreeDomainShare)}. One returning field and many changing fields are both traditions.`
              }
            />
            <StatCard
              name="Pairing candidates"
              value={String(tenorVehicle.constructionCount)}
              explanation={`${tenorVehicle.distinctTenorCount} things talked about (tenors) set in terms of ${tenorVehicle.distinctVehicleCount} images (vehicles)${tenorVehicle.negatedCount > 0 ? `, ${tenorVehicle.negatedCount} of them negated (“is not a …”)` : ""}.`}
            />
            <StatCard
              name="Sensory words"
              value={String(sensory.hitCount)}
              explanation={`${sensory.channels.length} of 8 senses present; ${sensory.multiChannelLineCount} ${sensory.multiChannelLineCount === 1 ? "line carries" : "lines carry"} two or more senses at once.`}
            />
          </div>
          {analysis.summary.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
          {capped && (
            <p className="vp-tools-note">
              Only the first {METAPHOR_LINE_CAP} lines were read, so this
              sheet stays fast on a long piece. The counts above cover
              those lines.
            </p>
          )}

          {show("fields") && (
            <>
              <SectionHeading
                title="Image fields"
                explanation="Each field with its share of all field assignments — a word can carry two fields, so shares can add past 100%. Runs and returns follow written lines in order."
              />
              {imageSystems.domains.length === 0 ? (
                <p className="vp-tools-note">
                  No image field from the starting lexicon appears in
                  these lines. A field built from words it does not list
                  — a trade, a neighborhood, a game — stays invisible
                  here rather than being guessed.
                </p>
              ) : (
                <ul className="vp-tools-list">
                  {imageSystems.domains.map((domain) => (
                    <li key={domain.domain} className="vp-tools-row vp-tools-row--stack">
                      <span className="vp-tools-row__name">
                        {domain.name} — {domain.count}{" "}
                        {domain.count === 1 ? "occurrence" : "occurrences"} (
                        {percentText(domain.share)})
                      </span>
                      <span className="vp-tools-row__text">
                        {getImageDomain(domain.domain)?.description}{" "}
                        {domain.distinctWordCount} different{" "}
                        {domain.distinctWordCount === 1 ? "word" : "words"}:{" "}
                        {domain.words.slice(0, 8)
                          .map((word) => `${word.word} ×${word.count}`)
                          .join(", ")}
                        {domain.words.length > 8 ? ", and more" : ""}. Lines{" "}
                        {domain.firstLineIndex + 1}–{domain.lastLineIndex + 1}
                        {domain.sections.length > 0
                          ? ` · in ${domain.sections.join(", ")}`
                          : ""}
                        {domain.vehicleCount > 0
                          ? ` · carries ${domain.vehicleCount} pairing ${domain.vehicleCount === 1 ? "vehicle" : "vehicles"}`
                          : ""}
                        {domain.longestRun >= 2
                          ? ` · longest run ${domain.longestRun} lines in a row`
                          : ""}
                        {domain.returnCount > 0
                          ? ` · returns ${domain.returnCount} ${domain.returnCount === 1 ? "time" : "times"} after an absence (longest ${domain.longestAbsence} lines)`
                          : ""}
                        .
                      </span>
                      <PercentBar
                        percent={domain.share * 100}
                        label={`${domain.name} holds ${percentText(domain.share)} of image-field assignments`}
                      />
                    </li>
                  ))}
                </ul>
              )}
              {imageSystems.cooccurrences.length > 0 && (
                <>
                  <SectionHeading
                    title="Fields that meet in one line"
                    explanation="Two fields inside a single line, most frequent first. Meeting is described, never judged."
                  />
                  <ul className="vp-tools-list">
                    {imageSystems.cooccurrences.slice(0, METAPHOR_ROW_CAP).map((meeting) => (
                      <li
                        key={meeting.domains.join("-")}
                        className="vp-tools-row"
                      >
                        <div className="vp-tools-row__main">
                          <span className="vp-tools-row__name">
                            {getImageDomain(meeting.domains[0])?.name ?? meeting.domains[0]}
                            {" + "}
                            {getImageDomain(meeting.domains[1])?.name ?? meeting.domains[1]}
                          </span>
                          <span className="vp-tools-row__text">
                            Together in {meeting.count}{" "}
                            {meeting.count === 1 ? "line" : "lines"}:{" "}
                            {meeting.lineIndices.slice(0, 10)
                              .map((index) => index + 1)
                              .join(", ")}
                            {meeting.lineIndices.length > 10 ? ", and more" : ""}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {imageSystems.sectionProfiles.length > 1 && (
                <>
                  <SectionHeading
                    title="Fields by section"
                    explanation="How your own headed sections divide the imagery between them."
                  />
                  <ul className="vp-tools-list">
                    {imageSystems.sectionProfiles.map((profile, index) => (
                      <li
                        key={`${profile.label ?? "unlabeled"}-${index}`}
                        className="vp-tools-row"
                      >
                        <div className="vp-tools-row__main">
                          <span className="vp-tools-row__name">
                            {profile.label ?? "Before the first header"}
                          </span>
                          <span className="vp-tools-row__text">
                            {profile.imageBearingLineCount} of{" "}
                            {profile.writtenLineCount} lines carry image
                            words
                            {profile.primaryDomains.length > 0
                              ? ` · leading: ${profile.primaryDomains
                                  .map((id) => getImageDomain(id)?.name ?? id)
                                  .join(" and ")}`
                              : ""}
                            {profile.domainCounts.length > 0
                              ? ` · ${profile.domainCounts
                                  .map((count) =>
                                    `${getImageDomain(count.domain)?.name ?? count.domain} ×${count.count}`)
                                  .join(", ")}`
                              : ""}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}

          {show("pairings") && (
            <>
              <SectionHeading
                title="Tenor–vehicle pairings"
                explanation="The tenor is the thing talked about; the vehicle is what it is talked about as. Frames are observable, so each pairing below is a candidate — a literal comparison carries the same markers as a simile."
              />
              {tenorVehicle.countsByKind.length > 0 && (
                <div className="vp-tools-chiprow">
                  {tenorVehicle.countsByKind
                    .filter((entry) => entry.count > 0)
                    .map((entry) => (
                      <span key={entry.kind} className="vp-tools-tag">
                        {CONSTRUCTION_LABELS[entry.kind]}: {entry.count}
                      </span>
                    ))}
                </div>
              )}
              {tenorVehicle.constructions.length === 0 ? (
                <p className="vp-tools-note">
                  No tenor–vehicle frames read in these lines. Metaphors
                  carried by a verb choice alone, or by a whole scene,
                  have no frame to read — the image fields above still
                  describe the vocabulary on the page.
                </p>
              ) : (
                <>
                  <ul className="vp-tools-list">
                    {shownPairings.map((pairing) => (
                      <li key={pairing.id} className="vp-tools-card">
                        <div className="vp-tools-card__head">
                          <div className="vp-tools-row__main">
                            <span className="vp-tools-row__name">
                              {pairing.tenorText ?? "(no tenor named)"}
                              {" → "}
                              {pairing.vehicleText}
                              {pairing.negated ? " (negated)" : ""}
                            </span>
                            <span className="vp-tools-row__text">
                              {CONSTRUCTION_LABELS[pairing.kind]} · line{" "}
                              {pairing.lineIndex + 1}
                              {pairing.section ? ` · ${pairing.section}` : ""}
                              {pairing.domains.length > 0
                                ? ` · field: ${pairing.domains
                                    .map((id) => getImageDomain(id)?.name ?? id)
                                    .join(", ")}`
                                : ""}
                            </span>
                          </div>
                        </div>
                        <p className="vp-tools-evidence">{pairing.text}</p>
                        <p className="vp-tools-card__text">{pairing.reading}</p>
                        <p className="vp-tools-card__text">
                          Why it was read: {pairing.reasons.join("; ")}.
                        </p>
                      </li>
                    ))}
                  </ul>
                  {tenorVehicle.constructions.length > shownPairings.length && (
                    <button
                      type="button"
                      className="vp-tools-button vp-tools-button--wide"
                      onClick={() => setShowAllPairings(true)}
                    >
                      Show all {tenorVehicle.constructions.length} pairing
                      candidates ({tenorVehicle.constructions.length - shownPairings.length} more)
                    </button>
                  )}
                  {tenorVehicle.tenorMappings.some(
                    (mapping) => mapping.vehicleWords.length >= 2,
                  ) && (
                    <>
                      <SectionHeading
                        title="Tenors that return to new vehicles"
                        explanation="One thing talked about through several images across the piece."
                      />
                      <ul className="vp-tools-list">
                        {tenorVehicle.tenorMappings
                          .filter((mapping) => mapping.vehicleWords.length >= 2)
                          .slice(0, METAPHOR_ROW_CAP)
                          .map((mapping) => (
                            <li key={mapping.tenorWord} className="vp-tools-row">
                              <div className="vp-tools-row__main">
                                <span className="vp-tools-row__name">
                                  “{mapping.tenorWord}” — {mapping.constructionCount}{" "}
                                  {mapping.constructionCount === 1 ? "pairing" : "pairings"}
                                </span>
                                <span className="vp-tools-row__text">
                                  Set in terms of: {mapping.vehicleWords.join(", ")} ·
                                  lines {mapping.lineIndices.map((index) => index + 1).join(", ")}
                                </span>
                              </div>
                            </li>
                          ))}
                      </ul>
                    </>
                  )}
                </>
              )}
            </>
          )}

          {show("senses") && (
            <>
              <SectionHeading
                title="Sensory channels"
                explanation="Which senses the vocabulary speaks to. A listed word keeps its senses even in a plain use, so counts describe the words present."
              />
              {sensory.channels.length === 0 ? (
                <p className="vp-tools-note">
                  No sensory words from the starting lexicon in these
                  lines. That says what the lexicon found, not what the
                  piece pictures.
                </p>
              ) : (
                <ul className="vp-tools-list">
                  {sensory.channels.map((channel) => (
                    <li key={channel.channel} className="vp-tools-row vp-tools-row--stack">
                      <span className="vp-tools-row__name">
                        {channel.name} — {channel.count}{" "}
                        {channel.count === 1 ? "word" : "words"} (
                        {percentText(channel.share)})
                      </span>
                      <span className="vp-tools-row__text">
                        {getSensoryChannel(channel.channel)?.description}{" "}
                        Most used:{" "}
                        {channel.words.slice(0, 8)
                          .map((word) => `${word.word} ×${word.count}`)
                          .join(", ")}
                        {channel.words.length > 8 ? ", and more" : ""}.
                      </span>
                      <PercentBar
                        percent={channel.share * 100}
                        label={`${channel.name} holds ${percentText(channel.share)} of sensory assignments`}
                      />
                    </li>
                  ))}
                </ul>
              )}
              {sensory.synestheticCandidates.length > 0 && (
                <>
                  <SectionHeading
                    title="Where senses cross"
                    explanation="Neighboring words whose senses do not overlap — “a loud color”, “a sweet sound”. Candidates: an ordinary pairing can look the same."
                  />
                  <ul className="vp-tools-list">
                    {sensory.synestheticCandidates
                      .slice(0, METAPHOR_ROW_CAP)
                      .map((candidate, index) => (
                        <li
                          key={`${candidate.lineIndex}-${candidate.text}-${index}`}
                          className="vp-tools-row"
                        >
                          <div className="vp-tools-row__main">
                            <span className="vp-tools-row__name">
                              “{candidate.text}” — line {candidate.lineIndex + 1}
                              {candidate.section ? ` · ${candidate.section}` : ""}
                            </span>
                            <span className="vp-tools-row__text">
                              {candidate.reading}
                            </span>
                          </div>
                        </li>
                      ))}
                  </ul>
                </>
              )}
            </>
          )}

          <SectionHeading
            title="How this reading works"
            explanation="The five readings, where each comes from, and where its sight runs out."
          />
          <ul className="vp-tools-list">
            {METAPHOR_DEPTH_FEATURES.map((feature) => (
              <li key={feature.id} className="vp-tools-card">
                <span className="vp-tools-row__name">{feature.name}</span>
                <p className="vp-tools-card__text">{feature.definition}</p>
                <p className="vp-tools-card__text">
                  <strong>Tradition:</strong> {feature.tradition}
                </p>
                <p className="vp-tools-card__text">
                  <strong>How it is read:</strong> {feature.detection}
                </p>
                <p className="vp-tools-card__text">
                  <strong>Where it runs out:</strong> {feature.limits}
                </p>
                <p className="vp-tools-card__text">
                  <strong>Example:</strong> “{feature.example}”
                </p>
              </li>
            ))}
          </ul>
          {analysis.notes.map((note) => (
            <p key={note} className="vp-tools-note">{note}</p>
          ))}
          {analysis.assumptions.map((note) => (
            <p key={note} className="vp-tools-note">{note}</p>
          ))}
        </>
      )}
    </section>
  );
}

const WAVE17_LINE_CAP = 1500;

/* ---------------- Imagery depth (imageryDepth) ---------------- */

type ImageryView = "all" | "density" | "balance" | "detail" | "recurrence" | "motion";

const IMAGERY_VIEWS: readonly { id: ImageryView; name: string; explanation: string }[] = [
  { id: "all", name: "All readings", explanation: "Density, balance, detail, recurrence, motion, and senses together." },
  { id: "density", name: "Density & spread", explanation: "Image words per hundred, dense lines, gaps, clusters, and thirds." },
  { id: "balance", name: "Concrete & abstract", explanation: "Image words beside abstract words, and which abstract words stand grounded." },
  { id: "detail", name: "Particular detail", explanation: "Colors, materials, numbers, names, and other pinning-down words." },
  { id: "recurrence", name: "Returning images", explanation: "Which image words return, which appear once, and where new ones arrive." },
  { id: "motion", name: "Motion & senses", explanation: "Moving and still words, plus how many senses a line carries at once." },
];

function ImagerySection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<ImageryView>("all");
  const [extraConcrete, setExtraConcrete] = useState("");
  const [extraAbstract, setExtraAbstract] = useState("");
  const [excluded, setExcluded] = useState("");
  const [featureId, setFeatureId] = useState<(typeof IMAGERY_DEPTH_FEATURES)[number]["id"]>(
    IMAGERY_DEPTH_FEATURES[0].id,
  );
  const [showNotes, setShowNotes] = useState(false);
  const [status, setStatus] = useState("");
  const show = (id: Exclude<ImageryView, "all">): boolean =>
    view === "all" || view === id;

  const allLines = useMemo(() => {
    const parts = documentParts(props.documentText);
    if (parts.length === 0) {
      return props.documentText.split(/\r\n|\r|\n/).map((text) => ({ text }));
    }
    return parts.flatMap((part) =>
      part.text.split(/\r\n|\r|\n/).map((text) => ({ text, section: part.id })));
  }, [props.documentText]);

  const analysis = useMemo(
    () => analyzeImageryDepth({
      lines: allLines.slice(0, WAVE17_LINE_CAP),
      additionalConcreteWords: wave17Words(extraConcrete),
      additionalAbstractWords: wave17Words(extraAbstract),
      excludedWords: wave17Words(excluded),
    }),
    [allLines, extraConcrete, extraAbstract, excluded],
  );
  const { density, concreteness, particularity, recurrence, kinetic, sensoryBreadth } =
    analysis;
  const feature = IMAGERY_DEPTH_FEATURES.find((item) => item.id === featureId)
    ?? IMAGERY_DEPTH_FEATURES[0];

  return (
    <section className="vp-tools-stack vp-tools-wave17-section" aria-label="Imagery depth">
      <SectionHeading
        title="Imagery: where the pictures gather"
        explanation="Where image words gather, thin out, return, and meet abstract words."
      />
      <p className="vp-tools-note">
        “Concrete” means a word the authored image lexicon lists and
        “abstract” a word its abstract list carries — a starting
        vocabulary, not a rating of English. Imagery built from words
        the lists do not know stays invisible until you add those
        words below. Nothing here grades how thick or thin imagery
        should be.
      </p>
      {allLines.length > WAVE17_LINE_CAP && (
        <p className="vp-tools-note">
          Long piece: this reading covers the first {WAVE17_LINE_CAP} of{" "}
          {allLines.length} lines, headers included in that count.
        </p>
      )}
      <Wave17Choices
        label="Which imagery reading to show"
        options={IMAGERY_VIEWS}
        value={view}
        onPick={setView}
      />
      <Wave17TextField
        id="vp-tools-imagery-extra-concrete"
        label="Your image words to add (optional, comma-separated)"
        value={extraConcrete}
        placeholder="For example “turntable, porch light, diesel”"
        onChange={setExtraConcrete}
      />
      <Wave17TextField
        id="vp-tools-imagery-extra-abstract"
        label="Your abstract words to add (optional, comma-separated)"
        value={extraAbstract}
        placeholder="For example “mercy, debt, tomorrow”"
        onChange={setExtraAbstract}
      />
      <Wave17TextField
        id="vp-tools-imagery-excluded"
        label="Words to leave out of every list (optional, comma-separated)"
        value={excluded}
        placeholder="A word you use in a sense the lists do not mean"
        onChange={setExcluded}
      />
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <div className="vp-tools-card">
        <h4 className="vp-tools-card__title">Imagery at a glance</h4>
        {analysis.summary.map((line, index) => (
          <p key={index} className="vp-tools-card__text">{line}</p>
        ))}
        <div className="vp-tools-actions">
          <button
            type="button"
            className="vp-tools-button"
            onClick={() => wave16Copy(
              analysis.summary.join("\n"),
              "Imagery summary copied as plain text.",
              setStatus,
            )}
          >
            Copy imagery summary
          </button>
        </div>
      </div>

      {show("density") && (
        <>
          <SectionHeading
            title="Density and spread"
            explanation="How thickly image words are laid down, and where they gather or thin."
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Image words per 100 words"
              value={formatNumber(density.concretePer100Words)}
              explanation={`${density.concreteCount} image words in ${density.wordCount} written words.`}
            />
            <StatCard
              name="Lines carrying an image"
              value={`${density.imageBearingLineCount} of ${density.writtenLineCount}`}
              explanation={`${wave17Share(density.imageBearingShare)} of written lines carry one.`}
            />
            <StatCard
              name="Dense lines"
              value={String(density.denseLineCount)}
              explanation="Lines with at least two image words the lexicon knows."
            />
            <StatCard
              name="Longest stretch without one"
              value={density.longestGap ? `${density.longestGap.length} lines` : "None"}
              explanation={density.longestGap
                ? `Lines ${density.longestGap.startLineIndex + 1}–${density.longestGap.endLineIndex + 1} carry none.`
                : "Every written line carries an image word."}
            />
          </div>
          <PercentBar
            percent={density.imageBearingShare * 100}
            label={`Lines carrying an image: ${wave17Share(density.imageBearingShare)}`}
          />
          <ul className="vp-tools-list">
            {density.thirds.map((third) => (
              <li key={third.part} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {third.part === "beginning" ? "Beginning third"
                    : third.part === "middle" ? "Middle third" : "End third"}
                </span>
                <span className="vp-tools-row__text">
                  {third.concreteCount} image words in {third.writtenLineCount}{" "}
                  lines ({formatNumber(third.concretePer100Words)} per 100 words);{" "}
                  {third.imageBearingLineCount} lines carry one, {third.abstractCount}{" "}
                  abstract and {third.detailCount} detail words beside them.
                </span>
                <PercentBar
                  percent={third.writtenLineCount > 0
                    ? (third.imageBearingLineCount / third.writtenLineCount) * 100
                    : 0}
                  label={`${third.part} third lines carrying an image`}
                />
              </li>
            ))}
          </ul>
          {density.clusters.length > 0 && (
            <ul className="vp-tools-list">
              {density.clusters.slice(0, WAVE17_ROW_CAP).map((cluster) => (
                <li key={cluster.startLineIndex} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      Dense cluster, lines {cluster.startLineIndex + 1}–
                      {cluster.endLineIndex + 1}
                    </span>
                    <span className="vp-tools-row__text">
                      {cluster.length} dense lines in a row carrying{" "}
                      {cluster.concreteCount} image words.
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="vp-tools-note">
            Opening line {density.openingHasConcrete ? "carries" : "carries no"}{" "}
            image word; closing line{" "}
            {density.closingHasConcrete ? "carries" : "carries no"} image word.
            Blank lines neither extend nor break gaps and clusters.
          </p>
        </>
      )}

      {show("balance") && (
        <>
          <SectionHeading
            title="Concrete and abstract balance"
            explanation="Image words beside abstract words, line by line and word by word."
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Concrete words"
              value={String(concreteness.concreteCount)}
              explanation={`${concreteness.distinctConcreteWordCount} different image words.`}
            />
            <StatCard
              name="Abstract words"
              value={String(concreteness.abstractCount)}
              explanation={`${concreteness.distinctAbstractWordCount} different abstract words.`}
            />
            <StatCard
              name="On both lists"
              value={String(concreteness.bothCount)}
              explanation="Words like “home” counted in both totals, openly."
            />
            <StatCard
              name="Abstract words grounded"
              value={`${concreteness.groundedAbstractCount} of ${concreteness.abstractCount}`}
              explanation="In or beside a line carrying an image word."
            />
          </div>
          <PercentBar
            percent={concreteness.groundedShare * 100}
            label={`Abstract words grounded: ${wave17Share(concreteness.groundedShare)}`}
          />
          <ul className="vp-tools-list">
            {(["concrete", "abstract", "mixed", "neither"] as const).map((kind) => (
              <li key={kind} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {kind === "concrete" ? "Image words only"
                      : kind === "abstract" ? "Abstract words only"
                      : kind === "mixed" ? "Both kinds" : "Neither kind"}
                  </span>
                  <span className="vp-tools-row__text">
                    {concreteness.lineKindCounts[kind]} written lines.
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <Wave17Chips
            label="Most frequent image words"
            items={concreteness.concreteWords.slice(0, 12)
              .map((item) => `${item.word} ×${item.count}`)}
            emptyText="none the lexicon knows yet."
          />
          <Wave17Chips
            label="Abstract words never grounded"
            items={concreteness.neverGroundedAbstractWords}
            emptyText="every abstract word stands near an image word."
          />
        </>
      )}

      {show("detail") && (
        <>
          <SectionHeading
            title="Particular detail"
            explanation="The words that pin an image down: color, material, scale, names."
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Detail candidates"
              value={String(particularity.detailCount)}
              explanation={`${formatNumber(particularity.detailsPer100Words)} per 100 written words.`}
            />
            <StatCard
              name="Lines carrying detail"
              value={`${particularity.detailBearingLineCount} of ${particularity.writtenLineCount}`}
              explanation={`${particularity.multiDetailLineCount} lines carry more than one.`}
            />
            <StatCard
              name="Numbers"
              value={String(particularity.digitCount + particularity.numberWordCount)}
              explanation={`${particularity.digitCount} digits, ${particularity.numberWordCount} number words.`}
            />
            <StatCard
              name="Proper-name candidates"
              value={String(particularity.properNameCount)}
              explanation="Capitalized mid-line; whether each pictures anything is your reading."
            />
          </div>
          <ul className="vp-tools-list">
            {particularity.categories.slice(0, WAVE17_ROW_CAP).map((category) => (
              <li key={category.category} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {category.name} — {category.count}
                </span>
                <span className="vp-tools-row__text">
                  {category.distinctWordCount} different words on{" "}
                  {category.lineIndices.length} lines:{" "}
                  {category.words.slice(0, 8)
                    .map((item) => `${item.word} ×${item.count}`).join(", ")}
                </span>
                <PercentBar
                  percent={category.share * 100}
                  label={`${category.name} share of detail: ${wave17Share(category.share)}`}
                />
              </li>
            ))}
          </ul>
          {particularity.cooccurrences.length > 0 && (
            <p className="vp-tools-note">
              Detail kinds sharing a line:{" "}
              {particularity.cooccurrences.slice(0, 6)
                .map((pair) => `${pair.categories.join(" + ")} ×${pair.count}`)
                .join("; ")}.
            </p>
          )}
          <Wave17Chips
            label="Proper-name candidates"
            items={particularity.distinctProperNames}
            emptyText="none spotted mid-line."
          />
        </>
      )}

      {show("recurrence") && (
        <>
          <SectionHeading
            title="Returning images"
            explanation="Which image words come back, and how much they carry."
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Different image words"
              value={String(recurrence.distinctWordCount)}
              explanation={`${recurrence.linesIntroducingNewWords} lines introduce a new one.`}
            />
            <StatCard
              name="Used once"
              value={String(recurrence.singleUseWordCount)}
              explanation={`${wave17Share(recurrence.singleUseShareOfDistinct)} of the different words.`}
            />
            <StatCard
              name="Carried by returning words"
              value={wave17Share(recurrence.repeatedTokenShare)}
              explanation={`${recurrence.repeatedTokenCount} of ${recurrence.concreteCount} image words return.`}
            />
          </div>
          <ul className="vp-tools-list">
            {recurrence.recurringWords.slice(0, WAVE17_ROW_CAP).map((item) => (
              <li key={item.word} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">“{item.word}” ×{item.count}</span>
                  <span className="vp-tools-row__text">
                    Lines {item.firstLineIndex + 1}–{item.lastLineIndex + 1};{" "}
                    {item.returnCount} returns after an absence, longest{" "}
                    {item.longestAbsence} lines away. Returning spelling is
                    not by itself a returning picture.
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <Wave17Chips
            label="Image words used once"
            items={recurrence.singleUseWords}
            emptyText="every image word returns."
          />
        </>
      )}

      {show("motion") && (
        <>
          <SectionHeading
            title="Motion, stillness, and senses"
            explanation="Moving words against still words, and senses per line."
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Motion words"
              value={String(kinetic.kineticCount)}
              explanation={`${formatNumber(kinetic.kineticPer100Words)} per 100 words, ${kinetic.distinctKineticWordCount} different.`}
            />
            <StatCard
              name="Stillness words"
              value={String(kinetic.stillCount)}
              explanation={`${formatNumber(kinetic.stillPer100Words)} per 100 words, ${kinetic.distinctStillWordCount} different.`}
            />
            <StatCard
              name="Lines carrying both"
              value={String(kinetic.lineKindCounts.both)}
              explanation={`${kinetic.lineKindCounts.kinetic} move only, ${kinetic.lineKindCounts.still} rest only.`}
            />
            <StatCard
              name="Widest sensory line"
              value={`${sensoryBreadth.maxBreadth} senses`}
              explanation={`${sensoryBreadth.multiChannelLineCount} lines carry two or more.`}
            />
          </div>
          <Wave17Chips
            label="Motion words"
            items={kinetic.kineticWords.slice(0, 12)
              .map((item) => `${item.word} ×${item.count}`)}
            emptyText="none the lists know."
          />
          <Wave17Chips
            label="Stillness words"
            items={kinetic.stillWords.slice(0, 12)
              .map((item) => `${item.word} ×${item.count}`)}
            emptyText="none the lists know."
          />
          <ul className="vp-tools-list">
            {sensoryBreadth.channels.map((channel) => (
              <li key={channel.channel} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {channel.name} — {channel.count} words
                </span>
                <span className="vp-tools-row__text">
                  On {channel.lineCount} lines;{" "}
                  {wave17Share(channel.share)} of sensory words.
                </span>
                <PercentBar
                  percent={channel.share * 100}
                  label={`${channel.name} share: ${wave17Share(channel.share)}`}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      <Wave17Select
        id="vp-tools-imagery-feature"
        label="Learn one imagery reading"
        value={featureId}
        options={IMAGERY_DEPTH_FEATURES.map((item) => ({
          value: item.id,
          label: item.name,
        }))}
        onChange={setFeatureId}
      />
      <div className="vp-tools-card">
        <h4 className="vp-tools-card__title">{feature.name}</h4>
        <p className="vp-tools-card__text">{feature.definition}</p>
        <p className="vp-tools-card__text"><strong>Tradition:</strong> {feature.tradition}</p>
        <p className="vp-tools-card__text"><strong>How it is read:</strong> {feature.detection}</p>
        <p className="vp-tools-card__text"><strong>Where sight runs out:</strong> {feature.limits}</p>
        <p className="vp-tools-card__text"><strong>Example:</strong> {feature.example}</p>
      </div>
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        aria-pressed={showNotes}
        onClick={() => setShowNotes((value) => !value)}
      >
        {showNotes ? "Hide reading notes" : "Show reading notes and limits"}
      </button>
      {showNotes && (
        <ul className="vp-tools-list">
          {[...analysis.assumptions, ...analysis.notes].slice(0, 16).map((note, index) => (
            <li key={index} className="vp-tools-row">
              <span className="vp-tools-row__text">{note}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Wave 23: symbol / timeline / season / location / tempo / suffix     */
/* ------------------------------------------------------------------ */

/* ---------------- Symbol depth (symbolDepth) ---------------- */

type SymbolView = "all" | "inventory" | "contexts" | "declared" | "development" | "system";

const SYMBOL_VIEWS: readonly { id: SymbolView; name: string; explanation: string }[] = [
  { id: "all", name: "All symbol readings", explanation: "Inventory, contexts, declared meanings, development, and system." },
  { id: "inventory", name: "Symbol inventory", explanation: "Charged things present, returning or glossed, and single plain ones." },
  { id: "contexts", name: "Charged contexts", explanation: "Glossed, charged-company, and plain-company appearances, cue by cue." },
  { id: "declared", name: "Declared meanings", explanation: "What you say a symbol stands for, read against where it stands." },
  { id: "development", name: "Development", explanation: "States, gaps, returns, thirds, and stanzas for each candidate." },
  { id: "system", name: "Symbol system", explanation: "Meetings, oppositions, families, and named shapes in the piece." },
];

interface DeclaredSymbolDraft { name: string; forms: string; meanings: string }

function SymbolSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<SymbolView>("all");
  const [minOcc, setMinOcc] = useState("");
  const [windowWords, setWindowWords] = useState("");
  const [added, setAdded] = useState("");
  const [excluded, setExcluded] = useState("");
  const [declared, setDeclared] = useState<DeclaredSymbolDraft[]>([]);
  const [dName, setDName] = useState("");
  const [dForms, setDForms] = useState("");
  const [dMeanings, setDMeanings] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<SymbolView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => analyzeSymbolDepth({
      lines: props.documentText.split(/\r\n|\r|\n/).slice(0, WAVE18_LINE_CAP),
      minOccurrences: wave18Num(minOcc),
      contextWindowWords: wave18Num(windowWords),
      additionalSymbols: wave17Words(added).map((name) => ({ name })),
      excludedSymbols: wave17Words(excluded),
      declaredSymbols: declared.map((item) => ({
        name: item.name,
        forms: wave17Words(item.forms),
        meanings: wave17Words(item.meanings),
      })),
    }),
    [props.documentText, minOcc, windowWords, added, excluded, declared],
  );
  const { inventory, contexts, system } = report;
  const nameOf = (id: string): string =>
    inventory.presentSymbols.find((item) => item.id === id)?.name ?? id;

  const addDeclared = () => {
    if (dName.trim() === "") {
      setStatus("Name the symbol first, in your own words.");
      return;
    }
    setDeclared((items) => [...items, { name: dName.trim(), forms: dForms, meanings: dMeanings }]);
    setStatus(`“${dName.trim()}” declared for this visit. Its meanings are read below.`);
    setDName(""); setDForms(""); setDMeanings("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave23-section" aria-label="Symbol depth">
      <SectionHeading
        title="Symbols: charged things and their company"
        explanation="Returning things, glossed things, states, meetings, and meanings."
      />
      <p className="vp-tools-note">
        A starting catalog of concrete things with conventional
        associations is matched against your lines. Associations
        are starting points from some traditions; only meanings
        you declare say what a thing stands for in this piece.
        Cues describe framing on the page, never meaning itself.
        Lines past {WAVE18_LINE_CAP} are left out of this reading.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which symbol reading to show" options={SYMBOL_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-symbol-min" label="Returns needed to read as a candidate (optional)" value={minOcc} placeholder="Default 2; a glossed single counts too" type="number" onChange={setMinOcc} />
      <Wave17TextField id="vp-tools-symbol-window" label="Company window, words each side (optional)" value={windowWords} placeholder="Default 4 words" type="number" onChange={setWindowWords} />
      <Wave17TextField id="vp-tools-symbol-added" label="Your own symbol things (comma-separated, optional)" value={added} placeholder="Private objects the catalog cannot know" onChange={setAdded} />
      <Wave17TextField id="vp-tools-symbol-excluded" label="Leave these out of this reading (comma-separated, optional)" value={excluded} placeholder="A word used in another sense here" onChange={setExcluded} />

      <SectionHeading title="Declare a meaning" explanation="Name a symbol and what you say it stands for here." />
      <Wave17TextField id="vp-tools-symbol-dname" label="Symbol name" value={dName} placeholder="For example “brass key”" onChange={setDName} />
      <Wave17TextField id="vp-tools-symbol-dforms" label="Wordings it appears under (comma-separated, optional)" value={dForms} placeholder="Blank reads the name itself" onChange={setDForms} />
      <Wave17TextField id="vp-tools-symbol-dmeanings" label="What it stands for (comma-separated, optional)" value={dMeanings} placeholder="In your words, for this piece" onChange={setDMeanings} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDeclared}>
        Declare this symbol
      </button>
      {declared.length > 0 && (
        <ul className="vp-tools-list">
          {declared.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {item.meanings.trim() !== "" ? `Stands for: ${item.meanings}` : "No meanings stated yet."}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDeclared((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Candidates" value={String(inventory.candidateCount)} explanation={`${inventory.presentCount} catalog things present in all.`} />
        <StatCard name="Appearances" value={String(inventory.symbolOccurrenceCount)} explanation={`${inventory.linesWithSymbol} lines carry a catalog thing.`} />
        <StatCard name="Glossed" value={String(contexts.glossedCount)} explanation={`${wave17Share(contexts.glossedShare)} of candidate appearances.`} />
        <StatCard name="Plain company" value={String(contexts.plainCount)} explanation={`${contexts.chargedCount} in charged company beside them.`} />
      </div>
      {report.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("inventory") && (
        <Wave19Rows
          title="Candidates and families"
          explanation="Returning or glossed things, with their associations."
          emptyText="No returning or glossed catalog thing yet. Add your own above."
          rows={[
            ...inventory.candidates.map((item) => ({
              name: item.name,
              text: `${item.count} appearances on ${item.lineCount} lines, ` +
                `${item.glossedCount} glossed, ${item.chargedCount} charged, ${item.plainCount} plain; ` +
                `${getSymbolFamily(item.family)?.name ?? item.family}` +
                (item.associations.length > 0 ? `; associations: ${item.associations.join(", ")}` : "") +
                (item.counterReadings.length > 0 ? `; counter-readings: ${item.counterReadings.join(", ")}` : "") + ".",
            })),
            ...inventory.familyCounts.map((row) => ({
              name: `Family: ${getSymbolFamily(row.family)?.name ?? row.family}`,
              text: `${row.symbolCount} things, ${row.occurrenceCount} appearances ` +
                `(${wave17Share(row.occurrenceShare)} of symbol appearances).`,
            })),
            {
              name: "Single plain appearances",
              text: inventory.singleCount === 0
                ? "None standing alone in plain company."
                : `${inventory.singleCount} present once, neither returning nor glossed.`,
            },
          ]}
        />
      )}
      {show("contexts") && (
        <Wave19Rows
          title="Framing cues"
          explanation="Observable cues beside candidate appearances."
          emptyText="No candidate appearances to frame yet."
          rows={[
            ...contexts.cueCounts.filter((row) => row.count > 0).map((row) => ({
              name: getSymbolCue(row.cueId)?.name ?? row.cueId,
              text: `${row.count} appearances (${wave17Share(row.occurrenceShare)} of candidates).`,
            })),
            ...contexts.glossedOccurrences.map((row) => ({
              name: `Glossed: ${nameOf(row.symbolId)}, line ${row.writtenIndex + 1}`,
              text: `“${snippetOf(row.lineText, 90)}” Markers: ${row.glossMarkers.join(", ")}` +
                (row.abstractWords.length > 0 ? `; abstract company: ${row.abstractWords.join(", ")}` : "") + ".",
            })),
          ]}
        />
      )}
      {show("declared") && (
        <Wave19Rows
          title="Declared meanings against the page"
          explanation="Where declared forms stand, and which meanings stand near."
          emptyText="Declare a symbol above to read its meanings here."
          rows={[
            ...report.declared.declared.map((item) => ({
              name: item.name,
              text: item.present
                ? `${item.count} appearances; ${item.meaningsNearCount} meanings stood near` +
                  (item.meaningsNeverNear.length > 0 ? `; never near: ${item.meaningsNeverNear.join(", ")}` : "") +
                  (item.addedMeanings.length > 0 ? `; near only later: ${item.addedMeanings.join(", ")}` : "") + "."
                : "Absent at the stated wording in these lines.",
            })),
            {
              name: "Candidates nobody declared",
              text: report.declared.undeclaredCandidateCount === 0
                ? "Every candidate is declared, or there are no candidates yet."
                : `${report.declared.undeclaredCandidateCount} candidates carry no declaration.`,
            },
          ]}
        />
      )}
      {show("development") && (
        <Wave19Rows
          title="Development through the piece"
          explanation="States, gaps, returns, and placement for each candidate."
          emptyText="No candidate to follow through the piece yet."
          rows={report.development.symbols.map((item) => ({
            name: item.name,
            text: `${item.count} appearances across ${item.stanzaCount} stanzas; ` +
              `longest absence ${item.longestAbsenceLines} lines, ` +
              `${item.returnsAfterAbsence} returns after absence` +
              (item.stateGroupCounts.length > 0
                ? `; states: ${item.stateGroupCounts.map((row) => `${getSymbolStateGroup(row.groupId)?.name ?? row.groupId} ×${row.occurrenceCount}`).join(", ")}`
                : "") +
              (item.frameSymbol ? "; stands near the opening and the close" : "") + ".",
          }))}
        />
      )}
      {show("system") && (
        <Wave19Rows
          title="Meetings, oppositions, and shapes"
          explanation="Which candidates meet, stand opposed, or form a shape."
          emptyText="No candidate meetings or shapes read yet."
          rows={[
            ...system.pairs.filter((pair) => pair.lineMeetingCount > 0).map((pair) => ({
              name: `${nameOf(pair.firstId)} with ${nameOf(pair.secondId)}`,
              text: `Together on ${pair.lineMeetingCount} lines, in ${pair.stanzaMeetingCount} stanzas.`,
            })),
            ...system.oppositionReadings.filter((row) => row.bothPresent).map((row) => ({
              name: `Opposition: ${row.name}`,
              text: `${row.firstCount} and ${row.secondCount} appearances; ` +
                `together on ${row.lineMeetingCount} lines. Axis: ${row.axis}.`,
            })),
            ...report.shapes.matches.map((match) => ({
              name: `Shape: ${match.name}`,
              text: match.evidence,
            })),
            {
              name: "Never meeting",
              text: `${system.neverMeetingPairCount} candidate pairs never share a line; ` +
                `${system.isolatedCandidateIds.length} candidates meet no other candidate.`,
            },
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [...report.summary, ...report.notes].join("\n"),
          "Copied the symbol reading.",
          setStatus,
        )}
      >
        Copy symbol reading
      </button>
    </section>
  );
}

const RhetoricAPanel = memo(function RhetoricAPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack">
      <RhetoricFigures documentText={props.documentText} />
      <MetaphorSection documentText={props.documentText} />
      <ImagerySection documentText={props.documentText} />
      <SymbolSection documentText={props.documentText} />
    </div>
  );
});
export default RhetoricAPanel;
