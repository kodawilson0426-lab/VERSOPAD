/* ToolsHub depth tab, section group b: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { buildCoverageReport, renderCoverageReport } from "../../../screenplay/coverage";
import { screenplayDepthReport } from "../../../screenplay/depth";
import { buildScreenplayFormatReportFromSource, renderScreenplayFormatReport } from "../../../screenplay/formatDepth";
import { buildProductionBreakdown, renderProductionBreakdown } from "../../../screenplay/productionDepth";
import { buildRevisionDepthReport, renderRevisionDepthReport } from "../../../screenplay/revisionDepth";
import { REVISION_COLORS, revisionColorForDraft, revisionLabelForDraft } from "../../../screenplay/revisions";
import type { RevisionColor, RevisionLayer, RevisionTag } from "../../../screenplay/revisions";
import { cachedParseFountain } from "../analysisCache";
import { plainDocType, workspaceFor } from "../docType";
import { PercentBar, SectionHeading, StatCard, WAVE15_ROW_CAP, WAVE17_ROW_CAP, WAVE18_ROW_CAP, Wave17Chips, Wave17Choices, Wave17Select, Wave17TextField, copyText, formatNumber, percentText, snippetOf, wave15Copy, wave16Copy, wave17Share, wave18Num } from "../shared";
import { useMemo, useState } from "react";
import type { JSX } from "react";

/* ---------------- Screenplay depth (screenplays only) ---------------- */

const SCREENPLAY_ROW_CAP = 10;

const INTERIOR_LABELS: Record<string, string> = {
  INT: "Interior (INT.)",
  EXT: "Exterior (EXT.)",
  "INT/EXT": "Interior/exterior (INT./EXT.)",
  "EXT/INT": "Exterior/interior (EXT./INT.)",
  EST: "Establishing (EST.)",
  NONE: "No INT./EXT. prefix read",
};

const DAY_NIGHT_LABELS: Record<string, string> = {
  DAY: "Day",
  NIGHT: "Night",
  UNSPECIFIED: "No day/night read",
};

export function ScreenplayDepthSection(props: {
  documentText: string; docType: string;
}): JSX.Element {
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const report = useMemo(
    () => (isScreenplay ? screenplayDepthReport(cachedParseFountain(props.documentText)) : null),
    [isScreenplay, props.documentText],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section" aria-label="Screenplay depth">
        <SectionHeading
          title="Screenplay depth"
          explanation="Scenes, locations, dialogue share, acts, and estimated pages, read from screenplay formatting."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed as
          scene headings, character cues, and dialogue — that would invent
          a script that is not there. Open a screenplay document and this
          section will read its scenes, speakers, acts, and page estimate.
        </p>
      </section>
    );
  }

  const { headings, dialogue, acts, pages } = report;
  const speakers = [...dialogue.characters].sort(
    (a, b) => b.spokenWords - a.spokenWords || a.name.localeCompare(b.name),
  );

  return (
    <section className="vp-tools-stack vp-tools-depth-section" aria-label="Screenplay depth">
      <SectionHeading
        title="Screenplay depth"
        explanation="The script as measured: scenes and locations, who carries the dialogue, act shape, and a page estimate with its range. Nothing here is scored against a formula."
      />
      {headings.totalScenes === 0 && dialogue.totals.speeches === 0 ? (
        <p className="vp-tools-note">
          No scene headings or dialogue read yet. A heading like
          “INT. KITCHEN - NIGHT” starts a scene; a character name in caps
          above lines of dialogue starts a speech.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Scenes"
              value={String(headings.totalScenes)}
              explanation={`${headings.uniqueLocations} different ${headings.uniqueLocations === 1 ? "location" : "locations"} across the headings read.`}
            />
            <StatCard
              name="Estimated pages"
              value={formatNumber(pages.estimatedPages)}
              explanation={`Estimate range ${formatNumber(pages.range.lowPages)}–${formatNumber(pages.range.highPages)} pages depending on lines per page; about ${formatNumber(pages.runtime.pageRuleMinutes)} minutes by the page-a-minute rule.`}
            />
            <StatCard
              name="Dialogue share"
              value={percentText(dialogue.totals.dialogueShareOfWords)}
              explanation={`${dialogue.totals.spokenWords} spoken words against ${dialogue.totals.actionWords} action words.`}
            />
            <StatCard
              name="Speakers"
              value={String(dialogue.totals.speakers)}
              explanation={`${dialogue.totals.speeches} speeches in total; the largest voice carries ${percentText(dialogue.totals.topSpeakerShare)} of spoken words.`}
            />
          </div>

          <SectionHeading
            title="Scene headings"
            explanation="Where and when scenes are set, as the headings state it. A missing prefix or time is listed to check, not judged."
          />
          <div className="vp-tools-chiprow">
            {headings.byInteriorExterior.map((entry) => (
              <span key={`ie-${entry.value}`} className="vp-tools-tag">
                {INTERIOR_LABELS[entry.value] ?? entry.value}: {entry.count} (
                {percentText(entry.share)})
              </span>
            ))}
            {headings.byDayNight.map((entry) => (
              <span key={`dn-${entry.value}`} className="vp-tools-tag">
                {DAY_NIGHT_LABELS[entry.value] ?? entry.value}: {entry.count} (
                {percentText(entry.share)})
              </span>
            ))}
          </div>
          {headings.locations.length > 0 && (
            <ul className="vp-tools-list">
              {headings.locations.slice(0, SCREENPLAY_ROW_CAP).map((location) => (
                <li key={location.location} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">{location.location}</span>
                    <span className="vp-tools-row__text">
                      Scenes {location.sceneIndexes.join(", ")}
                      {location.timesOfDay.length > 0
                        ? ` · ${location.timesOfDay.join(", ")}`
                        : ""}
                    </span>
                  </div>
                  <span className="vp-tools-tag">
                    {location.count} {location.count === 1 ? "scene" : "scenes"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {(headings.scenesMissingTime.length > 0 || headings.scenesMissingPrefix.length > 0) && (
            <p className="vp-tools-note">
              {headings.scenesMissingPrefix.length > 0
                ? `No INT./EXT. prefix read in scene${headings.scenesMissingPrefix.length === 1 ? "" : "s"} ${headings.scenesMissingPrefix.join(", ")}. `
                : ""}
              {headings.scenesMissingTime.length > 0
                ? `No time of day read in scene${headings.scenesMissingTime.length === 1 ? "" : "s"} ${headings.scenesMissingTime.join(", ")}.`
                : ""}
            </p>
          )}

          <SectionHeading
            title="Who carries the dialogue"
            explanation="Spoken words per character, largest first. The bar and the percentage say the same thing."
          />
          {speakers.length === 0 ? (
            <p className="vp-tools-note">No speeches read yet.</p>
          ) : (
            <ul className="vp-tools-list">
              {speakers.slice(0, SCREENPLAY_ROW_CAP).map((speaker) => (
                <li key={speaker.name} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">{speaker.name}</span>
                  <span className="vp-tools-row__text">
                    {speaker.speeches} {speaker.speeches === 1 ? "speech" : "speeches"} ·{" "}
                    {speaker.spokenWords} spoken words ·{" "}
                    {percentText(speaker.shareOfSpokenWords)} of all dialogue
                    {speaker.averageWordsPerSpeech !== null
                      ? ` · about ${formatNumber(speaker.averageWordsPerSpeech)} words a speech`
                      : ""}
                    {speaker.sceneCount > 0
                      ? ` · speaks in ${speaker.sceneCount} ${speaker.sceneCount === 1 ? "scene" : "scenes"}`
                      : ""}
                  </span>
                  <PercentBar
                    percent={speaker.shareOfSpokenWords * 100}
                    label={`${speaker.name} carries ${percentText(speaker.shareOfSpokenWords)} of spoken words`}
                  />
                </li>
              ))}
            </ul>
          )}
          {speakers.length > SCREENPLAY_ROW_CAP && (
            <p className="vp-tools-note">
              Showing the {SCREENPLAY_ROW_CAP} largest voices of {speakers.length} speakers.
            </p>
          )}

          <SectionHeading
            title="Act shape"
            explanation={
              acts.hasActSections
                ? "Acts as you labeled them, measured in scenes and estimated pages. Position is stated, never compared with an ideal proportion."
                : "No act sections labeled yet, so the whole script is measured as one piece. Label a section “Act One” (and so on) to split this reading."
            }
          />
          <ul className="vp-tools-list">
            {acts.segments.map((segment) => (
              <li
                key={`${segment.kind}-${segment.index}-${segment.label}`}
                className="vp-tools-row vp-tools-row--stack"
              >
                <span className="vp-tools-row__name">
                  {segment.kind === "whole" ? "Whole script" : segment.label}
                </span>
                <span className="vp-tools-row__text">
                  {segment.sceneCount} {segment.sceneCount === 1 ? "scene" : "scenes"} (
                  {percentText(segment.sceneShare)} of scenes) · about{" "}
                  {formatNumber(segment.estimatedPages)} estimated pages (
                  {percentText(segment.shareOfPages)} of the script) · dialogue{" "}
                  {percentText(segment.dialogueShareOfWords)} of its words
                  {segment.newCharacters.length > 0
                    ? ` · first speaks here: ${segment.newCharacters.join(", ")}`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
          <p className="vp-tools-note">
            Page and runtime figures are estimates from formatted lines
            ({pages.linesPerPage} lines a page). Spoken dialogue alone
            runs about {formatNumber(pages.runtime.dialogueSpeechMinutes)}{" "}
            minutes at {pages.runtime.dialogueWordsPerMinute} words a minute.
          </p>
        </>
      )}
    </section>
  );
}

/* ---------------- Coverage sheet (Depth tab) ------------------------ */

/**
 * Coverage (src/screenplay/coverage.ts): the descriptive half of a
 * traditional coverage sheet — header, length, scene breakdown,
 * character roster, locations, dialogue profile, and factual
 * observations, measured from the script as written. There is no
 * verdict, grade, or recommendation; the only summaries are the
 * writer's own Fountain synopses ("= ..."), and where a scene has
 * none the sheet quotes its first action and labels it an excerpt.
 * Screenplays only, like screenplay depth.
 */

const COVERAGE_ROW_CAP = 12;

export function CoverageSection(props: {
  documentText: string; docType: string;
}): JSX.Element {
  const [showAllScenes, setShowAllScenes] = useState(false);
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const report = useMemo(
    () => (isScreenplay
      ? buildCoverageReport(cachedParseFountain(props.documentText))
      : null),
    [isScreenplay, props.documentText],
  );

  if (!isScreenplay || report === null) {
    return (
      <section
        className="vp-tools-stack vp-tools-depth-section"
        aria-label="Coverage sheet"
      >
        <SectionHeading
          title="Coverage sheet"
          explanation="A descriptive coverage sheet: scenes, characters, locations, dialogue, and observations measured from the script — with no verdict or grade."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed as
          scene headings, character cues, and dialogue — that would invent
          a script that is not there. Open a screenplay document and this
          section will build its coverage sheet.
        </p>
      </section>
    );
  }

  const { header, atAGlance, openingClosing, scenes, characters } = report;
  const shownScenes = showAllScenes
    ? scenes
    : scenes.slice(0, COVERAGE_ROW_CAP);

  const copySheet = () => {
    void copyText(renderCoverageReport(report)).then((ok) =>
      setStatus(ok
        ? "Coverage sheet copied as plain text, descriptive figures and labeled excerpts only."
        : "Copy did not work on this device. The sheet is on this card to read."));
  };

  return (
    <section
      className="vp-tools-stack vp-tools-depth-section"
      aria-label="Coverage sheet"
    >
      <SectionHeading
        title={`Coverage — ${header.title ?? "Untitled"}`}
        explanation="The script as measured: length, scenes, characters, locations, and factual observations. Traditional coverage also carries a reader's judgement; this sheet deliberately does not."
      />
      <p className="vp-tools-note">
        {header.authors.length > 0
          ? `Written by: ${header.authors.join(", ")}. `
          : "No author on the title page. "}
        {header.credit ? `Credit: ${header.credit}. ` : ""}
        {header.draft ? `Draft: ${header.draft}. ` : ""}
        {header.source ? `Source: ${header.source}. ` : ""}
        {atAGlance.hasTitlePage
          ? "Title page present (unnumbered)."
          : "No title page read."}
      </p>

      <div className="vp-tools-stats">
        <StatCard
          name="Estimated length"
          value={`${atAGlance.estimatedPagesLabel} pages`}
          explanation={`Range ${formatNumber(atAGlance.pageRange.lowPages)}–${formatNumber(atAGlance.pageRange.highPages)} pages. About ${formatNumber(atAGlance.pageRuleRuntimeMinutes)} minutes by the page-a-minute rule; ${formatNumber(atAGlance.componentRuntimeMinutes)} minutes by the spoken-words-plus-action model (${formatNumber(atAGlance.componentRuntimeRangeMinutes.low)}–${formatNumber(atAGlance.componentRuntimeRangeMinutes.high)}).`}
        />
        <StatCard
          name="Scenes and locations"
          value={`${atAGlance.scenes} scenes`}
          explanation={`${atAGlance.uniqueLocations} different ${atAGlance.uniqueLocations === 1 ? "location" : "locations"}; ${atAGlance.hasActSections ? `${atAGlance.actCount} act ${atAGlance.actCount === 1 ? "section" : "sections"} labeled` : "no act sections labeled"}.`}
        />
        <StatCard
          name="Speakers"
          value={String(atAGlance.speakers)}
          explanation={`${atAGlance.speeches} speeches from ${atAGlance.cues} cues; ${atAGlance.spokenWords} spoken words against ${atAGlance.actionWords} action words (${percentText(atAGlance.dialogueShareOfWords)} dialogue share).`}
        />
        <StatCard
          name="Your own synopses"
          value={`${report.sourceMaterial.scenesWithAuthorSynopsis} of ${scenes.length} scenes`}
          explanation={`${report.sourceMaterial.synopsisCount} Fountain synopses ("= ...") written by you. ${report.sourceMaterial.excerptBasis}`}
        />
      </div>

      {(openingClosing.firstSpokenLine || openingClosing.lastSpokenLine) && (
        <>
          <SectionHeading
            title="Opening and closing"
            explanation="Quoted as written — excerpts, never summaries."
          />
          <ul className="vp-tools-list">
            {openingClosing.firstSceneHeading && (
              <li className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">First scene heading</span>
                  <span className="vp-tools-row__text">
                    {openingClosing.firstSceneHeading}
                  </span>
                </div>
              </li>
            )}
            {openingClosing.firstSpokenLine && (
              <li className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    First spoken line — {openingClosing.firstSpokenLine.speaker}
                  </span>
                  <span className="vp-tools-row__text">
                    “{openingClosing.firstSpokenLine.excerpt}”
                  </span>
                </div>
              </li>
            )}
            {openingClosing.lastSpokenLine && (
              <li className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    Last spoken line — {openingClosing.lastSpokenLine.speaker}
                  </span>
                  <span className="vp-tools-row__text">
                    “{openingClosing.lastSpokenLine.excerpt}”
                  </span>
                </div>
              </li>
            )}
            {openingClosing.lastSceneHeading && (
              <li className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">Last scene heading</span>
                  <span className="vp-tools-row__text">
                    {openingClosing.lastSceneHeading}
                    {openingClosing.closingMarker
                      ? ` · closing marker as written: ${openingClosing.closingMarker}`
                      : ""}
                  </span>
                </div>
              </li>
            )}
          </ul>
        </>
      )}

      <SectionHeading
        title="Scene-by-scene breakdown"
        explanation="Your synopsis where you wrote one; otherwise the first action, quoted and labeled an excerpt. Lengths are page estimates."
      />
      {scenes.length === 0 ? (
        <p className="vp-tools-note">
          No scene headings read yet. A heading like “INT. KITCHEN -
          NIGHT” starts a scene; a line starting “= ” under it is your
          own synopsis for the breakdown.
        </p>
      ) : (
        <>
          <ul className="vp-tools-list">
            {shownScenes.map((scene) => (
              <li key={scene.index} className="vp-tools-card">
                <div className="vp-tools-card__head">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      Scene {scene.number} — {scene.heading}
                    </span>
                    <span className="vp-tools-row__text">
                      About {scene.lengthLabel} pages · page{" "}
                      {formatNumber(scene.pageEstimate)}
                      {scene.actLabel ? ` · ${scene.actLabel}` : ""}
                      {scene.timeOfDay ? ` · ${scene.timeOfDay}` : " · no time of day read"}
                      {scene.dialogueFree ? " · no dialogue" : ""}
                      {scene.singleSpeaker ? " · one speaker" : ""}
                    </span>
                  </div>
                </div>
                {scene.authorSynopses.length > 0 ? (
                  scene.authorSynopses.map((synopsis) => (
                    <p key={synopsis} className="vp-tools-card__text">
                      <strong>Your synopsis:</strong> {synopsis}
                    </p>
                  ))
                ) : scene.firstActionExcerpt ? (
                  <p className="vp-tools-evidence">
                    First action (excerpt, not a summary):{" "}
                    {scene.firstActionExcerpt}
                  </p>
                ) : (
                  <p className="vp-tools-card__text">
                    No synopsis written and no action to quote.
                  </p>
                )}
                <p className="vp-tools-card__text">
                  {scene.spokenWords} spoken words · {scene.actionWords}{" "}
                  action words
                  {scene.characters.length > 0
                    ? ` · speaks: ${scene.characters
                        .map((character) =>
                          `${character.name} (${character.spokenWords} words)`)
                        .join(", ")}`
                    : " · nobody cued to speak"}
                  {scene.actionMentionedCharacters.length > 0
                    ? ` · named in action, not cued: ${scene.actionMentionedCharacters
                        .map((mention) => mention.name)
                        .join(", ")}`
                    : ""}
                  {scene.transitions.length > 0
                    ? ` · transitions: ${scene.transitions.join(", ")}`
                    : ""}
                </p>
              </li>
            ))}
          </ul>
          {scenes.length > shownScenes.length && (
            <button
              type="button"
              className="vp-tools-button vp-tools-button--wide"
              onClick={() => setShowAllScenes(true)}
            >
              Show all {scenes.length} scenes ({scenes.length - shownScenes.length} more)
            </button>
          )}
        </>
      )}

      <SectionHeading
        title="Character roster"
        explanation="Ranked by spoken words, with presence across scenes. Rank describes volume, not importance."
      />
      {characters.length === 0 ? (
        <p className="vp-tools-note">
          No speakers read yet. A character name in caps above lines of
          dialogue starts a speech.
        </p>
      ) : (
        <ul className="vp-tools-list">
          {characters.slice(0, COVERAGE_ROW_CAP).map((character) => (
            <li key={character.name} className="vp-tools-row vp-tools-row--stack">
              <span className="vp-tools-row__name">
                {character.rank}. {character.name} — {character.spokenWords}{" "}
                spoken words ({percentText(character.shareOfSpokenWords)})
              </span>
              <span className="vp-tools-row__text">
                {character.speeches} {character.speeches === 1 ? "speech" : "speeches"}
                {character.averageWordsPerSpeech !== null
                  ? `, about ${formatNumber(character.averageWordsPerSpeech)} words a speech`
                  : ""}
                {character.sceneCount > 0
                  ? ` · speaks in ${character.sceneCount} of ${scenes.length} scenes (${percentText(character.sceneShare)})`
                  : ""}
                {character.firstScene !== null
                  ? ` · first in scene ${character.firstScene}, last in scene ${character.lastScene}`
                  : ""}
                {character.monologueCount > 0
                  ? ` · ${character.monologueCount} long ${character.monologueCount === 1 ? "speech" : "speeches"}`
                  : ""}
                {character.voiceOverCues > 0
                  ? ` · ${character.voiceOverCues} voice-over ${character.voiceOverCues === 1 ? "cue" : "cues"}`
                  : ""}
                {character.offScreenCues > 0
                  ? ` · ${character.offScreenCues} off-screen ${character.offScreenCues === 1 ? "cue" : "cues"}`
                  : ""}
                {character.topScenePartners.length > 0
                  ? ` · most often shares scenes with ${character.topScenePartners
                      .map((partner) =>
                        `${partner.name} (${partner.sharedScenes})`)
                      .join(", ")}`
                  : ""}
              </span>
              <PercentBar
                percent={character.shareOfSpokenWords * 100}
                label={`${character.name} carries ${percentText(character.shareOfSpokenWords)} of spoken words`}
              />
            </li>
          ))}
        </ul>
      )}
      {characters.length > COVERAGE_ROW_CAP && (
        <p className="vp-tools-note">
          Showing the {COVERAGE_ROW_CAP} largest voices of {characters.length}{" "}
          speakers. Copying the sheet below includes every character.
        </p>
      )}

      {report.structure.locations.length > 0 && (
        <>
          <SectionHeading
            title="Locations"
            explanation="Where scenes are set, as the headings state it, with estimated pages at each place."
          />
          <ul className="vp-tools-list">
            {report.structure.locations.slice(0, COVERAGE_ROW_CAP).map((location) => (
              <li key={location.location} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">{location.location}</span>
                  <span className="vp-tools-row__text">
                    Scenes {location.sceneIndexes.join(", ")} · about{" "}
                    {formatNumber(location.estimatedPages)} estimated pages
                    {location.timesOfDay.length > 0
                      ? ` · ${location.timesOfDay.join(", ")}`
                      : ""}
                  </span>
                </div>
                <span className="vp-tools-tag">
                  {location.sceneCount} {location.sceneCount === 1 ? "scene" : "scenes"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {report.observations.length > 0 && (
        <>
          <SectionHeading
            title="Observations"
            explanation="Neutral statements of what was measured, with no advice attached."
          />
          <ul className="vp-tools-list">
            {report.observations.map((observation) => (
              <li key={observation.code} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__text">{observation.message}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="vp-tools-actions">
        <button
          type="button"
          className="vp-tools-button"
          onClick={copySheet}
        >
          Copy coverage sheet as text
        </button>
      </div>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      {report.method.map((line) => (
        <p key={line} className="vp-tools-note">{line}</p>
      ))}
    </section>
  );
}

/* ---------------- Production breakdown (productionDepth) ---------------- */

const PRODUCTION_ROW_CAP = 20;

export function ProductionSection(props: {
  documentText: string; docType: string;
}): JSX.Element {
  const [showAllScenes, setShowAllScenes] = useState(false);
  const [largeCastThreshold, setLargeCastThreshold] = useState(5);
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const report = useMemo(
    () => (isScreenplay
      ? buildProductionBreakdown(cachedParseFountain(props.documentText), {
          largeCastThreshold,
        })
      : null),
    [isScreenplay, props.documentText, largeCastThreshold],
  );

  if (!isScreenplay || report === null) {
    return (
      <section
        className="vp-tools-stack vp-tools-depth-section"
        aria-label="Production breakdown"
      >
        <SectionHeading
          title="Production breakdown: locations and cast"
          explanation="Where scenes are set, who is cued in them, and how locations and people recur — counted from the script as written, with no schedule, cost, or advice attached."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed as scene
          headings and character cues — that would invent a script that is not
          there. Open a screenplay document and this section will build its
          locations-and-cast breakdown.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const shownScenes = showAllScenes
    ? report.scenes
    : report.scenes.slice(0, PRODUCTION_ROW_CAP);

  return (
    <section
      className="vp-tools-stack vp-tools-depth-section"
      aria-label="Production breakdown"
    >
      <SectionHeading
        title="Production breakdown: locations and cast"
        explanation="The script as a locations-and-cast sheet: where scenes are set, who is cued in them, how the two cross. Cast means cued speakers — someone only described in action is reported as a mention, never invented as cast. Nothing here schedules, costs, or judges."
      />
      {summary.scenes === 0 ? (
        <p className="vp-tools-note">
          No scene headings read yet. A heading like “INT. KITCHEN - NIGHT”
          starts a scene; a character name in caps above dialogue cues cast.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Scenes and locations"
              value={`${summary.scenes} scenes`}
              explanation={`${summary.locations} named locations, ${summary.settings} settings (interior/exterior plus location plus room). ${summary.singleUseLocations} locations used once, ${summary.returningLocations} left and returned to.`}
            />
            <StatCard
              name="Cast"
              value={`${summary.castMembers} cued speakers`}
              explanation={`${summary.speeches} speeches from ${summary.cues} cues; ${summary.spokenWords} spoken words against ${summary.actionWords} action words.`}
            />
            <StatCard
              name="Estimated length"
              value={`${formatNumber(summary.estimatedPages)} pages`}
              explanation={`${formatNumber(summary.scenePages)} pages across the scenes themselves, by the pagination estimate.`}
            />
            <StatCard
              name="Cast per scene"
              value={summary.averageCastPerScene === null
                ? "not measured"
                : `${formatNumber(summary.averageCastPerScene)} on average`}
              explanation={`Median ${formatNumber(summary.medianCastPerScene, 0)}, largest ${summary.maxCastPerScene}. ${summary.scenesWithNoCuedCast.length} scenes cue nobody; ${summary.largeCastScenes.length} cue ${summary.largeCastThreshold} or more.`}
            />
          </div>
          <div className="vp-tools-chiprow">
            <span className="vp-tools-tag">Interior: {summary.interiorScenes} scenes</span>
            <span className="vp-tools-tag">Exterior: {summary.exteriorScenes} scenes</span>
            <span className="vp-tools-tag">Interior/exterior: {summary.intExtScenes} scenes</span>
            <span className="vp-tools-tag">Establishing: {summary.establishingScenes} scenes</span>
            <span className="vp-tools-tag">No prefix: {summary.noPrefixScenes} scenes</span>
            <span className="vp-tools-tag">Day: {summary.dayScenes} scenes</span>
            <span className="vp-tools-tag">Night: {summary.nightScenes} scenes</span>
            <span className="vp-tools-tag">Time not stated: {summary.unspecifiedDayNightScenes} scenes</span>
            <span className="vp-tools-tag">
              Location moves: {summary.locationChanges} changes, {summary.sameLocationPairs} stays, {summary.locationRuns} runs
            </span>
          </div>

          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-production-large-cast">
              Large-cast scene means at least this many cued speakers
            </label>
            <select
              id="vp-tools-production-large-cast"
              className="vp-tools-input"
              value={largeCastThreshold}
              onChange={(event) => setLargeCastThreshold(Number(event.target.value))}
            >
              {[2, 3, 4, 5, 6, 8, 10].map((value) => (
                <option key={value} value={value}>{value} or more speakers</option>
              ))}
            </select>
            <p className="vp-tools-note">
              A descriptive label you set, not a limit. It only changes which
              scenes are listed as large-cast.
            </p>
          </div>

          <SectionHeading
            title="Locations"
            explanation="Ranked by scene count, then pages. A location groups by the first heading segment, so INT. HOUSE - KITCHEN and INT. HOUSE - HALL share the HOUSE location."
          />
          <ul className="vp-tools-list">
            {report.locations.slice(0, WAVE15_ROW_CAP).map((location) => (
              <li key={location.location} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {location.location} — {location.sceneCount}{" "}
                  {location.sceneCount === 1 ? "scene" : "scenes"} ({percentText(location.sceneShare)})
                </span>
                <span className="vp-tools-row__text">
                  Scenes {location.sceneIndexes.join(", ")} · about{" "}
                  {formatNumber(location.estimatedPages)} pages · {location.settingCount}{" "}
                  {location.settingCount === 1 ? "setting" : "settings"} · cast here:{" "}
                  {location.cast.length > 0
                    ? location.cast.map((member) => member.name).join(", ")
                    : "nobody cued"}
                  {location.returns > 0
                    ? ` · left and returned to ${location.returns} ${location.returns === 1 ? "time" : "times"}`
                    : ""}
                </span>
                <PercentBar
                  percent={location.sceneShare * 100}
                  label={`${location.location} holds ${percentText(location.sceneShare)} of scenes`}
                />
              </li>
            ))}
          </ul>
          {report.locations.length > WAVE15_ROW_CAP && (
            <p className="vp-tools-note">
              {report.locations.length - WAVE15_ROW_CAP} more locations with fewer scenes are not listed.
            </p>
          )}

          <SectionHeading
            title="Cast"
            explanation="Cued speakers ranked by spoken words, with where they are cued and who they share scenes with."
          />
          {report.cast.length === 0 ? (
            <p className="vp-tools-note">Nobody is cued yet, so there is no cast to list.</p>
          ) : (
            <ul className="vp-tools-list">
              {report.cast.slice(0, WAVE15_ROW_CAP).map((member) => (
                <li key={member.name} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    {member.name} — {member.spokenWords} spoken words ({percentText(member.shareOfSpokenWords)})
                  </span>
                  <span className="vp-tools-row__text">
                    {member.speeches} speeches from {member.cues} cues · cued in{" "}
                    {member.sceneCount} of {summary.scenes} scenes
                    {member.scenes.length > 0 ? ` (${member.scenes.join(", ")})` : ""}
                    {member.locations.length > 0
                      ? ` · at ${member.locations.map((place) => place.location).join(", ")}`
                      : ""}
                    {member.partners.length > 0
                      ? ` · shares scenes with ${member.partners.slice(0, 4).map((partner) => `${partner.name} (${partner.sharedScenes})`).join(", ")}`
                      : ""}
                    {member.mentionedNotCuedScenes.length > 0
                      ? ` · named in action without a cue in scene${member.mentionedNotCuedScenes.length === 1 ? "" : "s"} ${member.mentionedNotCuedScenes.join(", ")}`
                      : ""}
                  </span>
                  <PercentBar
                    percent={member.shareOfSpokenWords * 100}
                    label={`${member.name} carries ${percentText(member.shareOfSpokenWords)} of spoken words`}
                  />
                </li>
              ))}
            </ul>
          )}

          <SectionHeading
            title="Scene-by-scene sheet"
            explanation="Each scene in script order: heading, estimated length, and cued cast."
          />
          <ul className="vp-tools-list">
            {shownScenes.map((scene) => (
              <li key={scene.index} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    Scene {scene.number} · {scene.canonicalHeading || scene.heading}
                  </span>
                  <span className="vp-tools-row__text">
                    {scene.lengthLabel} · {scene.spokenWords} spoken words,{" "}
                    {scene.actionWords} action words · cast:{" "}
                    {scene.cast.length > 0
                      ? scene.cast.map((member) => member.name).join(", ")
                      : "nobody cued"}
                    {scene.mentionedNotCued.length > 0
                      ? ` · mentioned, not cued: ${scene.mentionedNotCued.map((mention) => mention.name).join(", ")}`
                      : ""}
                    {scene.actLabel ? ` · under ${scene.actLabel}` : ""}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {report.scenes.length > PRODUCTION_ROW_CAP && (
            <button
              type="button"
              className="vp-tools-button vp-tools-button--wide"
              aria-pressed={showAllScenes}
              onClick={() => setShowAllScenes((value) => !value)}
            >
              {showAllScenes
                ? `Show first ${PRODUCTION_ROW_CAP} scenes`
                : `Show all ${report.scenes.length} scenes`}
            </button>
          )}

          {report.castPairs.length > 0 && (
            <>
              <SectionHeading
                title="Cast pairs"
                explanation="Speakers cued in the same scene, most-shared first."
              />
              <div className="vp-tools-chiprow">
                {report.castPairs.slice(0, WAVE15_ROW_CAP).map((pair) => (
                  <span key={pair.characters.join("-")} className="vp-tools-tag">
                    {pair.characters[0]} + {pair.characters[1]}: {pair.count}{" "}
                    {pair.count === 1 ? "scene" : "scenes"}
                  </span>
                ))}
              </div>
            </>
          )}

          {report.observations.map((observation) => (
            <p key={observation.code} className="vp-tools-note">{observation.message}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(
              renderProductionBreakdown(report),
              "Production breakdown copied as a plain-text sheet.",
              setStatus,
            )}
          >
            Copy production breakdown
          </button>
          {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
          {report.method.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
        </>
      )}
    </section>
  );
}

/* ---------------- Screenplay format (formatDepth) ---------------- */

type FormatView = "all" | "elements" | "sequence" | "casing" | "markup" | "pages";

const FORMAT_VIEWS: readonly { id: FormatView; name: string; explanation: string }[] = [
  { id: "all", name: "All readings", explanation: "Elements, sequence, casing, markup, and pages together." },
  { id: "elements", name: "Elements & columns", explanation: "Each element kind with its printed column and counts." },
  { id: "sequence", name: "Sequence & speeches", explanation: "What follows what, speech shapes, runs, and orphans." },
  { id: "casing", name: "Casing & forms", explanation: "Name, extension, heading, and transition spellings as written." },
  { id: "markup", name: "Markup & source", explanation: "Notes, emphasis, boneyard, and the raw Fountain text shape." },
  { id: "pages", name: "Pages (estimate)", explanation: "Estimated page fill, splits, and continuations." },
];

const FORMAT_ELEMENT_LABELS: Record<string, string> = {
  "scene-heading": "Scene heading",
  action: "Action",
  character: "Character cue",
  dialogue: "Dialogue",
  parenthetical: "Parenthetical",
  transition: "Transition",
  centered: "Centered",
  lyrics: "Lyrics",
  note: "Note",
  boneyard: "Boneyard",
  section: "Section",
  synopsis: "Synopsis",
  "page-break": "Page break",
  "dual-dialogue": "Dual dialogue",
};

function formatElementLabel(type: string): string {
  return FORMAT_ELEMENT_LABELS[type] ?? type;
}

export function FormatSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<FormatView>("all");
  const [longAction, setLongAction] = useState("5");
  const [longSpeech, setLongSpeech] = useState("10");
  const [showMethod, setShowMethod] = useState(false);
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<FormatView, "all">): boolean =>
    view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayFormatReportFromSource(props.documentText, {
          longActionFormattedLines: Number(longAction) || undefined,
          longSpeechFormattedLines: Number(longSpeech) || undefined,
        })
      : null),
    [isScreenplay, props.documentText, longAction, longSpeech],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section" aria-label="Screenplay format">
        <SectionHeading
          title="Screenplay format"
          explanation="How the script is formatted: columns, casing, markup, and pages."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed as
          scene headings, cues, and dialogue — that would invent a
          script that is not there.
        </p>
      </section>
    );
  }

  const { summary, titlePage, sequence, casing, markup, pagination } = report;
  const speech = sequence.speech;

  return (
    <section className="vp-tools-stack vp-tools-depth-section" aria-label="Screenplay format">
      <SectionHeading
        title="Screenplay format: the page itself"
        explanation="Columns, casing, markup, and estimated pages, described not graded."
      />
      <p className="vp-tools-note">
        Counts and groupings only — no score, grade, or advice, and
        nothing here rewrites the script. Page figures come from the
        same estimate model as the rest of VersoPad and stay labeled
        an estimate.
      </p>
      <Wave17Choices
        label="Which format reading to show"
        options={FORMAT_VIEWS}
        value={view}
        onPick={setView}
      />
      <Wave17TextField
        id="vp-tools-format-long-action"
        label="List action blocks at or above this many formatted lines"
        value={longAction}
        placeholder="5"
        type="number"
        onChange={setLongAction}
      />
      <Wave17TextField
        id="vp-tools-format-long-speech"
        label="List speeches at or above this many formatted lines"
        value={longSpeech}
        placeholder="10"
        type="number"
        onChange={setLongSpeech}
      />
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <div className="vp-tools-stats">
        <StatCard name="Elements" value={String(summary.elements)} explanation={`${summary.printingElements} print, ${summary.nonPrintingElements} do not.`} />
        <StatCard name="Estimated pages" value={formatNumber(summary.estimatedPages)} explanation={`${summary.pageCount} pages at ${summary.linesPerPage} lines a page, estimated.`} />
        <StatCard name="Scenes and speeches" value={`${summary.sceneHeadings} · ${summary.speeches}`} explanation={`${summary.cues} cues, ${summary.dualPairs} dual-dialogue pairs.`} />
        <StatCard name="Printed words" value={String(summary.printedWords)} explanation={`${summary.nonPrintingWords} words sit in notes and other non-printing parts.`} />
      </div>
      <p className="vp-tools-note">
        {titlePage.present
          ? `Title page: ${titlePage.entries.length} entries` +
            `${titlePage.hasTitle ? ", title" : ""}${titlePage.hasAuthor ? ", author" : ""}` +
            `${titlePage.hasContact ? ", contact" : ""}${titlePage.hasDraftDate ? ", draft date" : ""}.`
          : "No title page entries found."}{" "}
        {summary.forcedElements} forced-marker elements, {summary.emptyElements}{" "}
        empty, {summary.multilineElements} multi-line, {summary.inlineNotes}{" "}
        inline notes, {summary.emphasisSpans} emphasis spans.
      </p>
      <div className="vp-tools-actions">
        <button
          type="button"
          className="vp-tools-button"
          onClick={() => wave16Copy(
            renderScreenplayFormatReport(report),
            "Format report copied as plain text.",
            setStatus,
          )}
        >
          Copy format report
        </button>
      </div>
      {report.observations.length > 0 && (
        <ul className="vp-tools-list">
          {report.observations.slice(0, WAVE17_ROW_CAP).map((observation, index) => (
            <li key={index} className="vp-tools-row">
              <span className="vp-tools-row__text">{observation.message}</span>
            </li>
          ))}
        </ul>
      )}

      {show("elements") && (
        <>
          <SectionHeading
            title="Elements and their columns"
            explanation="Each kind's printed column inside the six-inch text column."
          />
          <ul className="vp-tools-list">
            {report.elements.filter((row) => row.count > 0).map((row) => (
              <li key={row.type} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {formatElementLabel(row.type)} — {row.count}
                </span>
                <span className="vp-tools-row__text">
                  {row.prints
                    ? `Prints at ${formatNumber(row.geometry.indentInches, 2)}in in, ` +
                      `${formatNumber(row.geometry.widthInches, 2)}in wide, wraps near ` +
                      `${row.geometry.wrapColumns} characters, ${row.geometry.alignment}-aligned` +
                      `${row.geometry.renderedUppercase ? ", rendered uppercase" : ""}.`
                    : "Does not print on the formatted page."}{" "}
                  {row.words} words, {row.formattedLines} formatted lines
                  {row.forced > 0 ? `, ${row.forced} forced` : ""}
                  {row.empty > 0 ? `, ${row.empty} empty` : ""}
                  {row.multiline > 0 ? `, ${row.multiline} multi-line` : ""}.
                </span>
                <PercentBar
                  percent={row.shareOfFormattedLines * 100}
                  label={`${formatElementLabel(row.type)} share of formatted lines: ${wave17Share(row.shareOfFormattedLines)}`}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {show("sequence") && (
        <>
          <SectionHeading
            title="Sequence and speeches"
            explanation="What follows what, and how speech blocks are shaped."
          />
          <div className="vp-tools-stats">
            <StatCard name="Speeches" value={String(speech.speeches)} explanation={`${speech.blocksWithParenthetical} carry a parenthetical.`} />
            <StatCard name="Longest speech" value={`${speech.longestSpeechFormattedLines} lines`} explanation="Formatted lines, cue included." />
            <StatCard name="Orphan spoken parts" value={String(speech.orphanDialogue + speech.orphanLyrics + speech.orphanParentheticals)} explanation="Dialogue, lyrics, or parentheticals with no cue before them." />
            <StatCard name="Long blocks listed" value={`${summary.longActionBlocks} · ${summary.longSpeeches}`} explanation={`Action at ${summary.longActionThreshold}+ lines, speeches at ${summary.longSpeechThreshold}+.`} />
          </div>
          <Wave17Chips
            label="Speech shapes"
            items={speech.patterns.slice(0, 12)
              .map((pattern) => `${pattern.pattern} ×${pattern.count}`)}
            emptyText="no speeches yet."
          />
          <ul className="vp-tools-list">
            {sequence.pairs.slice(0, WAVE17_ROW_CAP).map((pair) => (
              <li key={`${pair.from}-${pair.to}`} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {formatElementLabel(pair.from)} → {formatElementLabel(pair.to)}
                  </span>
                  <span className="vp-tools-row__text">
                    {pair.count} times, {wave17Share(pair.share)} of adjacent pairs.
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {sequence.longestRun && (
            <p className="vp-tools-note">
              Longest run of one kind: {sequence.longestRun.length}{" "}
              {formatElementLabel(sequence.longestRun.type).toLowerCase()} elements
              in a row. {sequence.consecutiveTransitions.length} places stack
              transitions, {sequence.consecutiveSceneHeadings.length} stack
              scene headings.
            </p>
          )}
        </>
      )}

      {show("casing") && (
        <>
          <SectionHeading
            title="Casing and written forms"
            explanation="Spellings as written, grouped so variants sit side by side."
          />
          <div className="vp-tools-stats">
            <StatCard name="Character names" value={String(casing.distinctCharacterNames)} explanation={`${casing.cuesWithExtension} cues carry an extension, ${casing.cuesWithoutExtension} do not.`} />
            <StatCard name="Headings not uppercase" value={String(casing.nonUppercaseSceneHeadings.length)} explanation="As written; headings render uppercase either way." />
            <StatCard name="Cues not uppercase" value={String(casing.nonUppercaseCues.length)} explanation="As written; cues render uppercase either way." />
            <StatCard name="Parentheticals" value={String(casing.parentheticals.total)} explanation={`${casing.parentheticals.oneWord} one word, ${casing.parentheticals.multiWord} longer.`} />
          </div>
          {casing.characterNameVariants.slice(0, 6).map((group) => (
            <p key={group.group} className="vp-tools-note">
              Name forms for “{group.group}”:{" "}
              {group.forms.map((form) => `${form.value} ×${form.count}`).join(", ")}.
            </p>
          ))}
          <Wave17Chips
            label="Cue extensions"
            items={casing.extensions.slice(0, 12)
              .map((item) => `${item.value} ×${item.count}`)}
            emptyText="no extensions written."
          />
          <Wave17Chips
            label="Scene-heading prefixes"
            items={casing.scenePrefixes.slice(0, 12)
              .map((item) => `${item.value} ×${item.count}`)}
            emptyText="no scene headings yet."
          />
          <Wave17Chips
            label="Transitions"
            items={casing.transitions.slice(0, 12)
              .map((item) => `${item.value} ×${item.count}`)}
            emptyText="no transitions written."
          />
          <p className="vp-tools-note">
            Transition endings: {casing.transitionPunctuation.colon} colon,{" "}
            {casing.transitionPunctuation.period} period,{" "}
            {casing.transitionPunctuation.none} none,{" "}
            {casing.transitionPunctuation.other} other. Common
            parentheticals: {casing.parentheticals.common.slice(0, 6)
              .map((item) => `${item.value} ×${item.count}`).join(", ") || "none yet"}.
          </p>
        </>
      )}

      {show("markup") && (
        <>
          <SectionHeading
            title="Markup and source shape"
            explanation="Notes, emphasis, and how the raw Fountain text is laid out."
          />
          <div className="vp-tools-stats">
            <StatCard name="Inline notes" value={String(markup.inlineNotes.count)} explanation={`In ${markup.inlineNotes.elementsWithNotes} elements, ${markup.inlineNotes.words} words.`} />
            <StatCard name="Emphasis spans" value={String(markup.emphasis.totalSpans)} explanation={`${markup.emphasis.bold} bold, ${markup.emphasis.italic} italic, ${markup.emphasis.underline} underline.`} />
            <StatCard name="Sections and synopses" value={`${markup.sections} · ${markup.synopses}`} explanation={`Deepest section level ${markup.maxSectionDepth}.`} />
            <StatCard name="Boneyard" value={String(markup.boneyardElements)} explanation={`${markup.boneyardWords} words set aside in boneyard.`} />
          </div>
          <Wave17Chips
            label="All-caps words in action"
            items={markup.actionAllCaps.words.slice(0, 12)
              .map((item) => `${item.value} ×${item.count}`)}
            emptyText="none spotted."
          />
          {report.source && (
            <p className="vp-tools-note">
              Your source: {report.source.lines} lines, {report.source.blankLines}{" "}
              blank ({wave17Share(report.source.blankShare)}), longest blank run{" "}
              {report.source.maxBlankRun}, {report.source.tabCharacters} tabs,{" "}
              {report.source.trailingWhitespaceLines} lines with trailing space,{" "}
              {report.source.forcingMarkers.total} forcing markers, longest line{" "}
              {report.source.maxLineLength} characters.
            </p>
          )}
          <p className="vp-tools-note">
            Canonical Fountain for this script would run{" "}
            {report.canonical.lines} lines with {report.canonical.blankLines}{" "}
            blank — a comparison shape, never applied to your text.
          </p>
        </>
      )}

      {show("pages") && (
        <>
          <SectionHeading
            title="Pages, estimated"
            explanation="Estimated fill, splits, and continuations page by page."
          />
          <p className="vp-tools-note">{pagination.label}</p>
          <div className="vp-tools-stats">
            <StatCard name="Pages" value={String(pagination.pageCount)} explanation={`${pagination.totalFormattedLines} formatted lines in the estimate.`} />
            <StatCard name="Full and near-full" value={`${pagination.fullPages} · ${pagination.nearFullPages}`} explanation={`${pagination.sparsePages.length} sparse, ${pagination.blankPages.length} blank.`} />
            <StatCard name="Split elements" value={String(pagination.splitElements.length)} explanation="Elements the estimate breaks across a page turn." />
            <StatCard name="Continuations" value={String(pagination.continuationCount)} explanation="(MORE) and (CONT'D) lines the estimate would print." />
          </div>
          <ul className="vp-tools-list">
            {pagination.pages.slice(0, WAVE17_ROW_CAP).map((page) => (
              <li key={page.pageNumber} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">Page {page.pageNumber}</span>
                <span className="vp-tools-row__text">
                  {page.formattedLines} formatted lines, {page.remainingLines}{" "}
                  spare; {page.elementsStarting} elements start here
                  {page.sceneHeadingsStarting > 0
                    ? `, ${page.sceneHeadingsStarting} scene headings` : ""}.
                </span>
                <PercentBar
                  percent={page.fill * 100}
                  label={`Page ${page.pageNumber} fill: ${wave17Share(page.fill)}`}
                />
              </li>
            ))}
          </ul>
          {pagination.pages.length > WAVE17_ROW_CAP && (
            <p className="vp-tools-note">
              {pagination.pages.length - WAVE17_ROW_CAP} more estimated pages
              not listed; copy the report for the full sheet.
            </p>
          )}
          {pagination.continuations.slice(0, 6).map((item, index) => (
            <p key={index} className="vp-tools-note">
              {item.speaker} continues from page {item.fromPage} to page {item.toPage}.
            </p>
          ))}
        </>
      )}

      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        aria-pressed={showMethod}
        onClick={() => setShowMethod((value) => !value)}
      >
        {showMethod ? "Hide method notes" : "Show method notes"}
      </button>
      {showMethod && report.method.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
    </section>
  );
}

/* ---------------- Revision colors (revisionDepth) ---------------- */

type RevisionView = "all" | "colors" | "scenes" | "runs" | "speakers" | "notes";

const REVISION_VIEWS: readonly { id: RevisionView; name: string; explanation: string }[] = [
  { id: "all", name: "All readings", explanation: "Colors, drafts, scenes, runs, speakers, and notes together." },
  { id: "colors", name: "Colors & drafts", explanation: "Each draft color and draft number, and where they disagree." },
  { id: "scenes", name: "Scenes & pages", explanation: "Tagged share scene by scene, untouched and fully tagged." },
  { id: "runs", name: "Runs & stretches", explanation: "Consecutive tagged runs and the untagged stretches between." },
  { id: "speakers", name: "Speakers & types", explanation: "Tagged material by speaker and by element kind." },
  { id: "notes", name: "Notes & observations", explanation: "Your tag notes and neutral observations about the layer." },
];

export function RevisionSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<RevisionView>("all");
  const [layer, setLayer] = useState<RevisionLayer>(new Map());
  const [scenePick, setScenePick] = useState("");
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const [color, setColor] = useState<RevisionColor>("blue");
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [currentDraft, setCurrentDraft] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<RevisionView, "all">): boolean =>
    view === "all" || view === id;

  const script = useMemo(
    () => (isScreenplay ? cachedParseFountain(props.documentText) : null),
    [isScreenplay, props.documentText],
  );
  const report = useMemo(
    () => (script
      ? buildRevisionDepthReport(script, layer, {
          currentDraft: wave18Num(currentDraft),
        })
      : null),
    [script, layer, currentDraft],
  );

  if (!isScreenplay || script === null || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section" aria-label="Revision colors">
        <SectionHeading
          title="Revision colors"
          explanation="Draft colors, where tagged material falls, and tag disagreements."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed
          as script elements — that would invent a script that is
          not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const sceneOptions = report.scenes.map((scene) => ({
    value: String(scene.index),
    label: `Scene ${scene.index}${scene.number ? ` (${scene.number})` : ""} — ${snippetOf(scene.heading, 60)}`,
  }));
  const pickedScene = report.scenes.find(
    (scene) => String(scene.index) === (scenePick || sceneOptions[0]?.value));

  const applyTag = (indexes: readonly number[], what: string) => {
    if (indexes.length === 0) {
      setStatus("Nothing to tag there — pick a scene or an element range first.");
      return;
    }
    const tag: RevisionTag = { color };
    const draftNumber = wave18Num(draft);
    if (draftNumber !== undefined) tag.draft = Math.floor(draftNumber);
    if (note.trim() !== "") tag.note = note.trim();
    setLayer((current) => {
      const next = new Map(current);
      for (const index of indexes) next.set(index, tag);
      return next;
    });
    setStatus(
      `Tagged ${indexes.length} elements in ${what} as ` +
      `${REVISION_COLORS.find((item) => item.id === color)?.label}` +
      `${tag.draft !== undefined ? `, draft ${tag.draft}` : ""}, for this visit only.`,
    );
  };

  const tagScene = () => {
    if (!pickedScene) {
      setStatus("No scenes read yet — add a scene heading like INT. ROOM - DAY first.");
      return;
    }
    const indexes: number[] = [];
    for (
      let index = pickedScene.elementRange.start;
      index < pickedScene.elementRange.endExclusive;
      index += 1
    ) indexes.push(index);
    applyTag(indexes, `scene ${pickedScene.index}`);
  };

  const tagRange = () => {
    const from = wave18Num(rangeFrom);
    const to = wave18Num(rangeTo);
    if (from === undefined || to === undefined) {
      setStatus("Give both element numbers for the range, counting from 1.");
      return;
    }
    const start = Math.max(1, Math.min(Math.floor(from), Math.floor(to)));
    const end = Math.min(
      script.elements.length,
      Math.max(Math.floor(from), Math.floor(to)),
    );
    const indexes: number[] = [];
    for (let element = start; element <= end; element += 1) {
      indexes.push(element - 1);
    }
    applyTag(indexes, `elements ${start}–${end}`);
  };

  const copyReport = () => {
    void copyText(renderRevisionDepthReport(report)).then((ok) =>
      setStatus(ok
        ? "Copied the revision reading as a plain sheet."
        : "Copy did not work on this device. The reading above is still readable here."));
  };

  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave18-section" aria-label="Revision colors">
      <SectionHeading
        title="Revision colors: the shape of a rewrite pass"
        explanation="Colors and drafts present, where they fall, and where tags disagree."
      />
      <p className="vp-tools-note">
        No saved revision layer reaches this sheet, so you tag
        scenes or element ranges here for this visit only; tagging
        changes nothing in the document and nothing is saved. Tags
        anchor to element positions, so a tag past the end of the
        script would be reported as an orphan, never moved.
        Descriptive only — no score, grade, or advice.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="Tag material for this visit"
        explanation="Pick a color and draft, then tag a scene or an element range."
      />
      <Wave17Select
        id="vp-tools-revision-color"
        label="Draft color"
        value={color}
        options={REVISION_COLORS.map((item) => ({ value: item.id, label: item.label }))}
        onChange={setColor}
      />
      <div className="vp-tools-swatches" aria-label="Draft color swatches">
        {REVISION_COLORS.map((item) => (
          <div key={item.id} className="vp-tools-swatch">
            <span
              className="vp-tools-swatch__chip"
              style={{ background: item.swatch }}
              aria-hidden={true}
            />
            <span className="vp-tools-swatch__name">{item.label}</span>
          </div>
        ))}
      </div>
      <Wave17TextField
        id="vp-tools-revision-draft"
        label="Draft number (optional)"
        value={draft}
        placeholder={`Draft 1 is blue; draft 10 is double blue`}
        type="number"
        onChange={setDraft}
      />
      {wave18Num(draft) !== undefined && (
        <p className="vp-tools-note">
          Draft {Math.floor(wave18Num(draft) ?? 0)} implies{" "}
          {revisionLabelForDraft(Math.floor(wave18Num(draft) ?? 0))} (
          {revisionColorForDraft(Math.floor(wave18Num(draft) ?? 0))}).
          A different color is reported as a disagreement to check,
          never corrected here.
        </p>
      )}
      <Wave17TextField
        id="vp-tools-revision-note"
        label="Note on these tags (optional)"
        value={note}
        placeholder="For example “new ending”"
        onChange={setNote}
      />
      {sceneOptions.length > 0 && (
        <>
          <Wave17Select
            id="vp-tools-revision-scene"
            label="Scene to tag whole"
            value={scenePick || sceneOptions[0].value}
            options={sceneOptions}
            onChange={setScenePick}
          />
          <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={tagScene}>
            Tag this whole scene
          </button>
        </>
      )}
      <Wave17TextField
        id="vp-tools-revision-from"
        label={`Element range start, 1 to ${script.elements.length}`}
        value={rangeFrom}
        placeholder="First element number"
        type="number"
        onChange={setRangeFrom}
      />
      <Wave17TextField
        id="vp-tools-revision-to"
        label="Element range end"
        value={rangeTo}
        placeholder="Last element number"
        type="number"
        onChange={setRangeTo}
      />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={tagRange}>
        Tag this element range
      </button>
      {layer.size > 0 && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={() => {
            setLayer(new Map());
            setStatus("Cleared every tag applied in this visit.");
          }}
        >
          Clear all tags from this visit
        </button>
      )}
      <Wave17TextField
        id="vp-tools-revision-current"
        label="Current draft number, if you know it (optional)"
        value={currentDraft}
        placeholder="Blank infers the highest draft tagged, and says so"
        type="number"
        onChange={setCurrentDraft}
      />

      <Wave17Choices
        label="Which revision reading to show"
        options={REVISION_VIEWS}
        value={view}
        onPick={setView}
      />
      <div className="vp-tools-stats">
        <StatCard name="Elements tagged" value={`${summary.tagged} of ${summary.elements}`} explanation={`${wave17Share(summary.taggedShare)} of the script's elements.`} />
        <StatCard name="Words tagged" value={`${summary.taggedWords} of ${summary.totalWords}`} explanation={`${wave17Share(summary.taggedWordShare)} of the script's words.`} />
        <StatCard name="Colors present" value={String(summary.colorCount)} explanation={`${summary.draftCount} draft numbers present.`} />
        <StatCard name="Scenes touched" value={`${summary.scenesTouched} of ${summary.scenes}`} explanation={`${summary.pagesTouched} estimated pages touched.`} />
      </div>
      <PercentBar
        percent={summary.taggedShare * 100}
        label={`Elements tagged: ${wave17Share(summary.taggedShare)}`}
      />
      {summary.tagged === 0 && (
        <p className="vp-tools-note">
          Nothing tagged yet. Tag a scene or a range above and the
          shape of the pass will be read here. An untagged script
          is a shape, not a fault.
        </p>
      )}
      {summary.currentDraft !== null && (
        <p className="vp-tools-note">
          Current draft {summary.currentDraft} ({summary.currentColorLabel})
          {summary.currentDraftSource === "inferred-max-draft"
            ? ", inferred from the highest draft tagged"
            : ", as you stated it"}
          : {summary.tagsInCurrentDraft} tags in it,{" "}
          {summary.tagsBeforeCurrentDraft} before,{" "}
          {summary.tagsAfterCurrentDraft} after.
        </p>
      )}
      {summary.colorDraftMismatches > 0 && (
        <p className="vp-tools-note">
          {summary.colorDraftMismatches} tags carry a color their
          draft number does not imply — a place to look, never
          corrected here.
        </p>
      )}
      {summary.draftGaps.length > 0 && (
        <p className="vp-tools-note">
          Draft numbers with no tags between the lowest and highest
          present: {summary.draftGaps.join(", ")}.
        </p>
      )}

      {show("colors") && (
        <>
          <SectionHeading
            title="Colors and drafts"
            explanation="Each color and draft, its share, scenes, and disagreements."
          />
          {report.byColor.length === 0 ? (
            <p className="vp-tools-note">No colors present yet.</p>
          ) : (
            <ul className="vp-tools-list">
              {report.byColor.map((row) => (
                <li key={row.color} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">{row.label}</span>
                  <span className="vp-tools-row__text">
                    {row.count} elements ({wave17Share(row.shareOfTagged)} of tagged),{" "}
                    {row.words} words, scenes{" "}
                    {row.scenes.length > 0 ? row.scenes.join(", ") : "none"}
                    {row.drafts.length > 0 ? `, drafts ${row.drafts.join(", ")}` : ""}
                    {row.mismatchedDraftTags > 0
                      ? `, ${row.mismatchedDraftTags} draft disagreements`
                      : ""}.
                  </span>
                  <PercentBar
                    percent={row.shareOfTagged * 100}
                    label={`${row.label} share of tagged elements: ${wave17Share(row.shareOfTagged)}`}
                  />
                </li>
              ))}
            </ul>
          )}
          {report.byDraft.length > 0 && (
            <ul className="vp-tools-list">
              {report.byDraft.map((row) => (
                <li key={row.draft ?? "unspecified"} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {row.draft === null ? "No draft number" : `Draft ${row.draft} — ${row.label}`}
                      {row.isCurrentDraft ? " · current" : ""}
                    </span>
                    <span className="vp-tools-row__text">
                      {row.count} elements ({wave17Share(row.shareOfTagged)} of tagged),{" "}
                      {row.words} words, {row.sceneCount} scenes
                      {row.mismatchedColorTags > 0
                        ? `, ${row.mismatchedColorTags} color disagreements`
                        : ""}.
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Wave17Chips
            label="Color steps between neighbouring tagged elements"
            items={report.colorTransitions.slice(0, 24).map((step) =>
              `${step.from} → ${step.to} ×${step.count}`)}
            emptyText="no neighbouring tagged pair changes color yet."
          />
        </>
      )}

      {show("scenes") && (
        <>
          <SectionHeading
            title="Scenes and pages"
            explanation="Tagged share per scene; page figures stay estimates."
          />
          <div className="vp-tools-stats">
            <StatCard name="Untouched scenes" value={String(summary.scenesUntouched.length)} explanation={summary.scenesUntouched.length > 0 ? `Scenes ${summary.scenesUntouched.join(", ")}.` : "Every scene carries a tag."} />
            <StatCard name="Fully tagged scenes" value={String(summary.scenesFullyTagged.length)} explanation={summary.scenesFullyTagged.length > 0 ? `Scenes ${summary.scenesFullyTagged.join(", ")}.` : "No scene is tagged end to end."} />
            <StatCard name="Heavily revised scenes" value={String(summary.heavilyRevisedScenes.length)} explanation={`At or above ${wave17Share(summary.heavilyRevisedSceneShare)} tagged.`} />
            <StatCard name="Estimated pages" value={formatNumber(summary.estimatedPages)} explanation={`${summary.pagesTouched} carry tagged material.`} />
          </div>
          {report.prelude && report.prelude.totalElements > 0 && (
            <p className="vp-tools-note">
              Before the first scene heading: {report.prelude.tagged} of{" "}
              {report.prelude.totalElements} elements tagged.
            </p>
          )}
          <ul className="vp-tools-list">
            {report.scenes.slice(0, WAVE18_ROW_CAP).map((scene) => (
              <li key={scene.index} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  Scene {scene.index} — {snippetOf(scene.heading, 70)}
                </span>
                <span className="vp-tools-row__text">
                  {scene.tagged} of {scene.totalElements} elements tagged (
                  {wave17Share(scene.taggedShare)}), estimated page{" "}
                  {formatNumber(scene.pageEstimate)}
                  {scene.dominantColor ? `, mostly ${scene.dominantColor}` : ""}
                  {scene.untouched ? ", untouched" : ""}
                  {scene.fullyTagged ? ", fully tagged" : ""}
                  {scene.taggedSpeakers.length > 0
                    ? `; tagged speakers: ${scene.taggedSpeakers.join(", ")}`
                    : ""}.
                </span>
                <PercentBar
                  percent={scene.taggedShare * 100}
                  label={`Scene ${scene.index} tagged share: ${wave17Share(scene.taggedShare)}`}
                />
              </li>
            ))}
          </ul>
          {report.scenes.length > WAVE18_ROW_CAP && (
            <p className="vp-tools-note">
              Showing {WAVE18_ROW_CAP} of {report.scenes.length} scenes.
            </p>
          )}
        </>
      )}

      {show("runs") && (
        <>
          <SectionHeading
            title="Runs and stretches"
            explanation="Consecutive tagged material and the gaps between it."
          />
          <div className="vp-tools-stats">
            <StatCard name="Tagged runs" value={String(summary.taggedRuns)} explanation={`Longest run ${summary.longestTaggedRun} elements.`} />
            <StatCard name="Long runs" value={String(summary.longTaggedRuns)} explanation={`At or above ${summary.longTaggedRunThreshold} elements.`} />
            <StatCard name="Untagged stretches" value={String(summary.untaggedStretches)} explanation={`Longest stretch ${summary.longestUntaggedStretch} elements.`} />
          </div>
          {report.taggedRuns.length > 0 && (
            <ul className="vp-tools-list">
              {report.taggedRuns.slice(0, WAVE18_ROW_CAP).map((run) => (
                <li key={run.startElementIndex} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      Elements {run.startElementIndex + 1}–{run.endElementIndex + 1}
                      {run.long ? " · long run" : ""}
                    </span>
                    <span className="vp-tools-row__text">
                      {run.length} elements,{" "}
                      {run.colors.map((item) => `${item.label} ×${item.count}`).join(", ")}
                      {run.scenes.length > 0 ? `, scenes ${run.scenes.join(", ")}` : ""}
                      {run.preview ? ` — “${snippetOf(run.preview)}”` : ""}.
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {show("speakers") && (
        <>
          <SectionHeading
            title="Speakers and element kinds"
            explanation="Tagged cues, spoken lines, and element kinds, as counted."
          />
          {report.characters.length === 0 ? (
            <p className="vp-tools-note">No cued speakers read yet.</p>
          ) : (
            <ul className="vp-tools-list">
              {report.characters.slice(0, WAVE18_ROW_CAP).map((character) => (
                <li key={character.name} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">{character.name}</span>
                    <span className="vp-tools-row__text">
                      {character.taggedSpokenElements} of {character.spokenElements}{" "}
                      spoken elements tagged, {character.taggedSpokenWords} of{" "}
                      {character.spokenWords} spoken words (
                      {wave17Share(character.taggedSpokenWordShare)})
                      {character.taggedScenes.length > 0
                        ? `, scenes ${character.taggedScenes.join(", ")}`
                        : ""}.
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Wave17Chips
            label="Tagged by element kind"
            items={report.byElementType
              .filter((row) => row.total > 0)
              .map((row) => `${formatElementLabel(row.type)} ${row.tagged}/${row.total}`)}
            emptyText="no elements read yet."
          />
        </>
      )}

      {show("notes") && (
        <>
          <SectionHeading
            title="Notes and observations"
            explanation="Your tag notes and neutral statements about the layer."
          />
          {report.notes.length > 0 && (
            <ul className="vp-tools-list">
              {report.notes.slice(0, WAVE18_ROW_CAP).map((entry, index) => (
                <li key={index} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">“{entry.note}”</span>
                    <span className="vp-tools-row__text">
                      Element {entry.elementIndex + 1}
                      {entry.sceneIndex !== null ? `, scene ${entry.sceneIndex}` : ""}
                      {`, ${entry.color}`}
                      {entry.draft !== null ? `, draft ${entry.draft}` : ""}.
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {report.observations.map((observation, index) => (
            <p key={index} className="vp-tools-note">{observation.message}</p>
          ))}
          {report.method.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
        </>
      )}

      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={copyReport}>
        Copy revision reading
      </button>
    </section>
  );
}
