/* ToolsHub binder tab: story (family: story). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { ARC_AGENCY_DEFS, ARC_KIND_DEFS, ARC_MOVEMENT_DEFS, ARC_STAGE_DEFS, ARC_STATUS_DEFS, arcShapeById, buildArcDepthReport, removeArcBeat, removeCharacterArc, upsertArcBeat, upsertCharacterArc } from "../../../story/arcDepth";
import type { ArcAgency, ArcBeat, ArcKind, ArcMovement, ArcProminence, ArcStage, ArcStatus, CharacterArc } from "../../../story/arcDepth";
import { BACKSTORY_AUDIENCE_DEFS, BACKSTORY_BEAT_ROLE_DEFS, BACKSTORY_DISCLOSURE_DEFS, BACKSTORY_KIND_DEFS, BACKSTORY_RELIABILITY_DEFS, BACKSTORY_SCOPE_DEFS, BACKSTORY_STATUS_DEFS, BACKSTORY_TEMPORAL_DISTANCE_DEFS, backstoryAftermathById, backstoryAudienceById, backstoryBeatRoleById, backstoryDerivedStateById, backstoryDisclosureById, backstoryDisclosureClassById, backstoryDripById, backstoryKindById, backstoryReliabilityById, backstoryRevealShapeById, backstoryScopeById, backstoryStatusById, backstoryTemporalDistanceById, buildBackstoryDepthReport, removeBackstoryBeat, removeBackstoryDefinition, setBackstoryStatus, upsertBackstoryBeat, upsertBackstoryDefinition } from "../../../story/backstoryDepth";
import type { BackstoryAudience, BackstoryBeat, BackstoryBeatRole, BackstoryDefinition, BackstoryDisclosure, BackstoryKind, BackstoryReliability, BackstoryScope, BackstoryStatus, BackstoryTemporalDistance } from "../../../story/backstoryDepth";
import { CHARACTER_BOND_KIND_DEFS, CHARACTER_FACET_DEFS, CHARACTER_PRESENCE_DEFS, CHARACTER_PROMINENCE_DEFS, CHARACTER_ROLE_DEFS, CHARACTER_SCENE_FUNCTION_DEFS, CHARACTER_STATUS_DEFS, CHARACTER_TRAIT_DIMENSION_DEFS, CHARACTER_TRAIT_POLARITY_DEFS, buildCharacterDepthReport, characterFacetById, removeCharacterAppearance, removeCharacterBond, removeCharacterProfile, removeCharacterTrait, upsertCharacterAppearance, upsertCharacterBond, upsertCharacterProfile, upsertCharacterTrait } from "../../../story/characterDepth";
import type { CharacterAppearance, CharacterBond, CharacterBondKind, CharacterFacetId, CharacterPresenceMode, CharacterProfile, CharacterProminence, CharacterRole, CharacterSceneFunction, CharacterStatus, CharacterTrait, CharacterTraitDimension, CharacterTraitPolarity } from "../../../story/characterDepth";
import { CLIMAX_BEAT_ROLE_DEFS, CLIMAX_CHOICE_STATE_DEFS, CLIMAX_COST_STATE_DEFS, CLIMAX_KIND_DEFS, CLIMAX_PRESSURE_DEFS, CLIMAX_SCOPE_DEFS, CLIMAX_STAKES_KIND_DEFS, CLIMAX_STATUS_DEFS, buildClimaxDepthReport, climaxBeatRoleById, climaxBuildById, climaxChoiceStateById, climaxCostStateById, climaxDerivedStateById, climaxKindById, climaxPressureById, climaxReleaseById, climaxScopeById, climaxShapeById, climaxStakesKindById, climaxStatusById, removeClimaxBeat, removeClimaxDefinition, setClimaxStatus, upsertClimaxBeat, upsertClimaxDefinition } from "../../../story/climaxDepth";
import type { ClimaxBeat, ClimaxBeatRole, ClimaxChoiceState, ClimaxCostState, ClimaxDefinition, ClimaxKind, ClimaxPressure, ClimaxScope, ClimaxStakesKind, ClimaxStatus } from "../../../story/climaxDepth";
import { COMEDY_BEAT_ROLE_DEFS, COMEDY_KIND_DEFS, buildComedyDepthReport, removeComedyDefinition, upsertComedyBeat, upsertComedyDefinition } from "../../../story/comedyDepth";
import type { ComedyBeat, ComedyBeatRole, ComedyDefinition, ComedyKind } from "../../../story/comedyDepth";
import { CONFLICT_ADVANTAGE_DEFS, CONFLICT_COST_DEFS, CONFLICT_KIND_DEFS, CONFLICT_MOVE_DEFS, CONFLICT_PHASE_DEFS, CONFLICT_PROMINENCE_DEFS, CONFLICT_SCALE_DEFS, CONFLICT_STATUS_DEFS, buildConflictDepthReport, removeConflictBeat, removeStoryConflict, upsertConflictBeat, upsertStoryConflict } from "../../../story/conflictDepth";
import type { ConflictAdvantage, ConflictBeat, ConflictKind, ConflictMove, ConflictPhase, ConflictProminence, ConflictScale, ConflictStatus, StoryConflict } from "../../../story/conflictDepth";
import { ENDING_BEAT_ROLE_DEFS, ENDING_CANDIDATE_STATUS_DEFS, ENDING_CLOSURE_KIND_DEFS, ENDING_PRESENCE_DEFS, ENDING_SCOPE_DEFS, ENDING_TONE_DEFS, buildEndingDepthReport, chooseEndingCandidate, endingBeatRoleById, endingCandidateStatusById, endingClosureKindById, endingDerivedStateById, endingPresenceById, endingShapeById, endingToneById, removeEndingBeat, removeEndingCandidate, upsertEndingBeat, upsertEndingCandidate } from "../../../story/endingDepth";
import type { EndingBeat, EndingBeatRole, EndingCandidate, EndingCandidateStatus, EndingClosureKind, EndingPresence, EndingScope, EndingTone } from "../../../story/endingDepth";
import { FORESHADOW_COMMITMENT_DEFS, FORESHADOW_KIND_DEFS, FORESHADOW_KNOWLEDGE_DEFS, FORESHADOW_MARK_ROLE_DEFS, FORESHADOW_PAYOFF_KIND_DEFS, FORESHADOW_STATUS_DEFS, FORESHADOW_VISIBILITY_DEFS, buildForeshadowDepthReport, foreshadowDerivedStateById, foreshadowShapeById, removeForeshadowDefinition, removeForeshadowMark, upsertForeshadowDefinition, upsertForeshadowMark } from "../../../story/foreshadowDepth";
import type { ForeshadowCommitment, ForeshadowDefinition, ForeshadowKind, ForeshadowKnowledge, ForeshadowMark, ForeshadowMarkRole, ForeshadowPayoffKind, ForeshadowStatus, ForeshadowVisibility } from "../../../story/foreshadowDepth";
import { HORROR_AUDIENCE_DEFS, HORROR_BEAT_ROLE_DEFS, HORROR_CERTAINTY_DEFS, HORROR_KIND_DEFS, HORROR_SCOPE_DEFS, HORROR_STATUS_DEFS, HORROR_VISIBILITY_DEFS, buildHorrorDepthReport, horrorAftermathById, horrorAudienceById, horrorBalanceById, horrorBeatRoleById, horrorCertaintyById, horrorDerivedStateById, horrorKindById, horrorResolutionShapeById, horrorScopeById, horrorSpacingClassById, horrorStatusById, horrorVisibilityById, horrorVisibilityClassById, removeHorrorBeat, removeHorrorDefinition, setHorrorStatus, upsertHorrorBeat, upsertHorrorDefinition } from "../../../story/horrorDepth";
import type { HorrorAudience, HorrorBeat, HorrorBeatRole, HorrorCertainty, HorrorDefinition, HorrorKind, HorrorScope, HorrorStatus, HorrorVisibility, HorrorWeight } from "../../../story/horrorDepth";
import { STRUCTURE_LENSES, lensFitReport, lensOverlay, tagLensBeat, untagLensBeat } from "../../../story/lenses";
import type { LensTag } from "../../../story/lenses";
import { MYSTERY_AUDIENCE_DEFS, MYSTERY_BEAT_ROLE_DEFS, MYSTERY_KIND_DEFS, MYSTERY_RELIABILITY_DEFS, MYSTERY_SCOPE_DEFS, MYSTERY_STATUS_DEFS, MYSTERY_VISIBILITY_DEFS, buildMysteryDepthReport, mysteryAftermathById, mysteryAnswerShapeById, mysteryAudienceById, mysteryBeatRoleById, mysteryDerivedStateById, mysteryInvestigationById, mysteryKindById, mysteryReliabilityById, mysteryScopeById, mysteryStatusById, mysteryVisibilityById, mysteryVisibilityClassById, removeMysteryBeat, removeMysteryDefinition, setMysteryStatus, upsertMysteryBeat, upsertMysteryDefinition } from "../../../story/mysteryDepth";
import type { MysteryAudience, MysteryBeat, MysteryBeatRole, MysteryDefinition, MysteryKind, MysteryReliability, MysteryScope, MysteryStatus, MysteryVisibility, MysteryWeight } from "../../../story/mysteryDepth";
import { OPENING_STORY_BEAT_ROLE_DEFS, OPENING_STORY_CANDIDATE_STATUS_DEFS, OPENING_STORY_ENTRY_KIND_DEFS, OPENING_STORY_PRESENCE_DEFS, OPENING_STORY_SCOPE_DEFS, OPENING_STORY_TONE_DEFS, buildOpeningStoryDepthReport, chooseOpeningStoryCandidate, openingStoryBeatRoleById, openingStoryCandidateStatusById, openingStoryDerivedStateById, openingStoryEntryKindById, openingStoryPresenceById, openingStoryScopeById, openingStoryShapeById, openingStoryToneById, removeOpeningStoryBeat, removeOpeningStoryCandidate, upsertOpeningStoryBeat, upsertOpeningStoryCandidate } from "../../../story/openingStoryDepth";
import type { OpeningStoryBeat, OpeningStoryBeatRole, OpeningStoryCandidate, OpeningStoryCandidateStatus, OpeningStoryEntryKind, OpeningStoryPresence, OpeningStoryScope, OpeningStoryTone } from "../../../story/openingStoryDepth";
import { DIALOGUE_DENSITY_DEFS, PACING_TEMPO_SUGGESTIONS, PARAGRAPH_DENSITY_DEFS, SCENE_LENGTH_BAND_DEFS, SENTENCE_BUCKET_DEFS, SENTENCE_CADENCE_DEFS, analyzeScenePacing, removePacingTag, upsertPacingTag } from "../../../story/pacingDepth";
import type { PacingTag } from "../../../story/pacingDepth";
import { QUEST_BEAT_ROLE_DEFS, QUEST_KIND_DEFS, buildQuestDepthReport, removeQuestDefinition, upsertQuestBeat, upsertQuestDefinition } from "../../../story/questDepth";
import type { QuestBeat, QuestBeatRole, QuestDefinition, QuestKind } from "../../../story/questDepth";
import { REVEAL_AUDIENCE_STANCE_DEFS, REVEAL_AUDIENCE_STATE_DEFS, REVEAL_BEAT_ROLE_DEFS, REVEAL_CHANNEL_DEFS, REVEAL_KIND_DEFS, REVEAL_SCOPE_DEFS, REVEAL_STATUS_DEFS, buildRevealDepthReport, removeRevealBeat, removeRevealDefinition, revealAudienceStanceById, revealAudienceStateById, revealBeatRoleById, revealBuildById, revealChannelById, revealDerivedStateById, revealKindById, revealScopeById, revealShapeById, revealStatusById, setRevealStatus, upsertRevealBeat, upsertRevealDefinition } from "../../../story/revealDepth";
import type { RevealAudienceStance, RevealAudienceState, RevealBeat, RevealBeatRole, RevealChannel, RevealDefinition, RevealKind, RevealScope, RevealStatus } from "../../../story/revealDepth";
import { ROMANCE_ALIGNMENT_DEFS, ROMANCE_AUDIENCE_DEFS, ROMANCE_BEAT_ROLE_DEFS, ROMANCE_KIND_DEFS, ROMANCE_SCOPE_DEFS, ROMANCE_STATUS_DEFS, ROMANCE_VISIBILITY_DEFS, buildRomanceDepthReport, removeRomanceBeat, removeRomanceDefinition, romanceAftermathById, romanceAlignmentById, romanceAudienceById, romanceBalanceById, romanceBeatRoleById, romanceChoiceShapeById, romanceDerivedStateById, romanceKindById, romanceScopeById, romanceSpacingClassById, romanceStatusById, romanceVisibilityById, romanceVisibilityClassById, setRomanceStatus, upsertRomanceBeat, upsertRomanceDefinition } from "../../../story/romanceDepth";
import type { RomanceAlignment, RomanceAudience, RomanceBeat, RomanceBeatRole, RomanceDefinition, RomanceKind, RomanceScope, RomanceStatus, RomanceVisibility, RomanceWeight } from "../../../story/romanceDepth";
import { SETTING_ACCESS_DEFS, SETTING_AGENCY_DEFS, SETTING_CONDITION_DEFS, SETTING_KIND_DEFS, SETTING_MODE_DEFS, SETTING_PROMINENCE_DEFS, SETTING_ROLE_DEFS, SETTING_SCALE_DEFS, SETTING_SEASON_DEFS, SETTING_SENSE_DEFS, SETTING_STATUS_DEFS, SETTING_TIME_DEFS, SETTING_WEATHER_DEFS, buildSettingDepthReport, removeSettingVisit, removeStorySetting, upsertSettingVisit, upsertStorySetting } from "../../../story/settingDepth";
import type { SettingAccess, SettingCondition, SettingKind, SettingMode, SettingProminence, SettingRole, SettingScale, SettingSeason, SettingSense, SettingStatus, SettingTime, SettingVisit, SettingWeather, StorySetting } from "../../../story/settingDepth";
import { SUBPLOT_DEPTH_BEAT_ROLE_DEFS, SUBPLOT_DEPTH_CONTACT_DEFS, SUBPLOT_DEPTH_IMPORTANCE_DEFS, SUBPLOT_DEPTH_KIND_DEFS, SUBPLOT_DEPTH_LANDING_KIND_DEFS, SUBPLOT_DEPTH_PROMINENCE_DEFS, SUBPLOT_DEPTH_RELATION_DEFS, SUBPLOT_DEPTH_STATUS_DEFS, buildSubplotDepthReport, removeSubplotDepthBeat, removeSubplotDepthLine, subplotDepthDerivedStateById, subplotDepthShapeById, upsertSubplotDepthBeat, upsertSubplotDepthLine } from "../../../story/subplotDepth";
import type { SubplotDepthBeat, SubplotDepthBeatRole, SubplotDepthContact, SubplotDepthImportance, SubplotDepthKind, SubplotDepthLandingKind, SubplotDepthLine, SubplotDepthProminence, SubplotDepthRelation, SubplotDepthStatus } from "../../../story/subplotDepth";
import { THEME_MODE_DEFS, THEME_PROMINENCE_DEFS, THEME_STANCE_DEFS, buildThemeDepthReport, removeThemeDefinition, removeThemeTag, themeModeById, themeNameKey, themeStanceById, themeTagFor, upsertThemeDefinition, upsertThemeTag } from "../../../story/themeDepth";
import type { ThemeDefinition, ThemeMode, ThemeProminence, ThemeStance, ThemeTag } from "../../../story/themeDepth";
import { TIMELINE_STORY_DISCLAIMER, TIMELINE_STORY_PRESENTATION_DEFS, TIMELINE_STORY_ROLE_DEFS, TIMELINE_STORY_STRAND_KIND_DEFS, buildTimelineStoryDepthReport, removeTimelineStoryEntry, timelineStoryShapeById, upsertTimelineStoryEntry, upsertTimelineStoryEra, upsertTimelineStoryStrand } from "../../../story/timelineStoryDepth";
import type { TimelineStoryEntry, TimelineStoryEra, TimelineStoryPresentation, TimelineStoryRole, TimelineStoryStrand, TimelineStoryStrandKind } from "../../../story/timelineStoryDepth";
import { WORLD_DOMAIN_DEFS, WORLD_ENTRY_KIND_DEFS, WORLD_EVIDENCE_DEFS, WORLD_PROMINENCE_DEFS, WORLD_RELATION_DEFS, WORLD_STATUS_DEFS, WORLD_VISIBILITY_DEFS, buildWorldDepthReport, removeWorldEntry, upsertWorldAssertion, upsertWorldEntry, worldDomainById, worldEntryKindById, worldEvidenceById, worldNameKey, worldRelationById, worldStatusById, worldVisibilityById } from "../../../story/worldDepth";
import type { WorldAssertion, WorldDomain, WorldEntry, WorldEntryKind, WorldEvidenceMode, WorldProminence, WorldRelation, WorldStatus, WorldVisibility } from "../../../story/worldDepth";
import { useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import { PercentBar, SectionHeading, StatCard, WAVE16_ROW_CAP, WAVE17_ROW_CAP, WAVE18_ROW_CAP, Wave17Chips, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, Wave32Rows, countWordsIn, documentParts, formatNumber, percentText, snippetOf, wave15Copy, wave16Copy, wave17Share, wave17Words, wave18Num, wave18Toggle, wave19NumText } from "../shared";

/* ------------------------------------------------------------------ */
/* Story structure                                                     */
/* ------------------------------------------------------------------ */

const STORY_UNIT_CAP = 100;

function storyUnits(text: string): string[] {
  const paragraphs = text
    .split(/\r\n\r\n|\r\r|\n\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  const units = paragraphs.length > 1
    ? paragraphs
    : text.split(/\r\n|\r|\n/).map((line) => line.trim()).filter(Boolean);
  return units.slice(0, STORY_UNIT_CAP);
}

function StoryStructure(props: { documentText: string }): JSX.Element {
  const [lensId, setLensId] = useState(STRUCTURE_LENSES[0]?.id ?? "");
  const [unitIndex, setUnitIndex] = useState(0);
  const [tags, setTags] = useState<readonly LensTag[]>([]);

  const units = useMemo(() => storyUnits(props.documentText), [props.documentText]);
  const unitIds = useMemo(() => units.map((_, i) => `part-${i + 1}`), [units]);
  const lens = STRUCTURE_LENSES.find((item) => item.id === lensId) ?? null;
  const report = useMemo(
    () => (lens ? lensFitReport(lens, tags, unitIds) : null),
    [lens, tags, unitIds],
  );
  const overlay = useMemo(
    () => (lens ? lensOverlay(lens, units.length) : []),
    [lens, units.length],
  );
  const safeUnit = Math.min(unitIndex, Math.max(0, units.length - 1));

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Pick a way of seeing story shape"
        explanation="Each tradition describes shape differently. None of them is the correct one for your story."
      />
      <div className="vp-tools-choices" role="group" aria-label="Story structure traditions">
        {STRUCTURE_LENSES.map((item) => (
          <button
            key={item.id}
            type="button"
            className="vp-tools-choice"
            aria-pressed={lensId === item.id}
            onClick={() => setLensId(item.id)}
          >
            <span className="vp-tools-choice__name">{item.name}</span>
            <span className="vp-tools-choice__text">{item.tradition} · {item.era}</span>
          </button>
        ))}
      </div>

      {lens && (
        <>
          <div className="vp-tools-card">
            <h4 className="vp-tools-card__title">{lens.name}</h4>
            <p className="vp-tools-card__text">{lens.summary}</p>
            <p className="vp-tools-card__text">
              <strong>Explains well:</strong> {lens.explainsWell.join("; ")}.
            </p>
            <p className="vp-tools-card__text">
              <strong>Explains poorly:</strong> {lens.explainsPoorly.join("; ")}.
            </p>
            <p className="vp-tools-card__text">
              <strong>Not built for:</strong> {lens.notFor.join("; ")}.
            </p>
          </div>

          <SectionHeading
            title="The beats, in order"
            explanation={
              units.length === 0
                ? "Percentages show where this tradition usually places each beat. Write some parts first to tag your own."
                : `Your piece has ${units.length} ${units.length === 1 ? "part" : "parts"} here (paragraphs, or lines if there are no blank lines). Part numbers show where each beat usually sits.`
            }
          />
          <ol className="vp-tools-list">
            {lens.beats.map((beat, i) => {
              const marker = overlay[i];
              const fit = report?.beats[i];
              return (
                <li key={beat.id} className="vp-tools-row">
                  <span className="vp-tools-letter" aria-hidden={true}>{i + 1}</span>
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">{beat.name}</span>
                    <span className="vp-tools-row__text">{beat.description}</span>
                    <span className="vp-tools-row__text">
                      Usually at {Math.round(beat.positionRange[0] * 100)}–
                      {Math.round(beat.positionRange[1] * 100)}% of the way through
                      {marker && units.length > 1
                        ? ` · about parts ${marker.startUnit + 1}–${marker.endUnit + 1} of yours`
                        : ""}
                      {fit && fit.taggedUnitIds.length > 0
                        ? ` · you tagged ${fit.taggedUnitIds.map((id) => `part ${unitIds.indexOf(id) + 1}`).join(", ")}`
                        : ""}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>

          {units.length > 0 && report && (
            <>
              <SectionHeading
                title="Tag your own parts"
                explanation="Choose a part of your piece, then tap the beat it plays. Tags stay while this sheet is open and never change your text."
              />
              <div className="vp-tools-field">
                <label className="vp-tools-label" htmlFor="vp-tools-story-unit">Part of your piece</label>
                <select
                  id="vp-tools-story-unit"
                  className="vp-tools-input"
                  value={safeUnit}
                  onChange={(event) => setUnitIndex(Number(event.target.value))}
                >
                  {units.map((unit, i) => (
                    <option key={unitIds[i]} value={i}>
                      Part {i + 1}: {unit.slice(0, 60)}{unit.length > 60 ? "…" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="vp-tools-choices" role="group" aria-label={`Beat for part ${safeUnit + 1}`}>
                {lens.beats.map((beat) => {
                  const tagged = tags.some(
                    (tag) => tag.unitId === unitIds[safeUnit] && tag.lensId === lens.id && tag.beatId === beat.id,
                  );
                  return (
                    <button
                      key={beat.id}
                      type="button"
                      className="vp-tools-choice"
                      aria-pressed={tagged}
                      onClick={() =>
                        setTags((prev) => tagged
                          ? untagLensBeat(prev, unitIds[safeUnit], lens.id)
                          : tagLensBeat(prev, unitIds[safeUnit], lens.id, beat.id).tags)}
                    >
                      <span className="vp-tools-choice__name">
                        {beat.name}{tagged ? " — tagged" : ""}
                      </span>
                      <span className="vp-tools-choice__text">
                        {tagged
                          ? `Tap to remove this tag from part ${safeUnit + 1}.`
                          : `Tap to say part ${safeUnit + 1} plays this beat.`}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="vp-tools-note" role="status">{report.summary}</p>
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ---------------- Scene pacing (Story structure tab) ---------------- */

/**
 * Scene pacing (src/story/pacingDepth.ts): this sheet's parts —
 * headed sections when the piece has headers, otherwise paragraphs
 * — measured against the piece's own median part, with sentence
 * cadence, dialogue share, and paragraph density beside the length.
 * There is deliberately no composite pace score, and a part is
 * never "too long": it is longer than this piece's usual part, by
 * a stated ratio. Intended-tempo tags are the writer's own, kept
 * for this visit only (nothing here is saved), and cross-tabulated
 * against the measurements without calling either side wrong.
 */

const PACING_PART_CAP = 60;

const PACING_ROW_CAP = 20;

const PACING_WPM_CHOICES: readonly {
  wpm: number; name: string; explanation: string;
}[] = [
  { wpm: 150, name: "150 words a minute", explanation: "A slower reading ruler; estimated minutes run longer." },
  { wpm: 200, name: "200 words a minute", explanation: "The usual ruler for estimated reading minutes." },
  { wpm: 250, name: "250 words a minute", explanation: "A faster reading ruler; estimated minutes run shorter." },
];

function pacingDefLabel<T extends string>(
  defs: readonly { label: string; description: string }[],
  key: T,
  field: string,
): { label: string; description: string } {
  const found = defs.find(
    (def) => (def as unknown as Record<string, unknown>)[field] === key,
  );
  return found ?? { label: key, description: "" };
}

function PacingSection(props: { documentText: string }): JSX.Element {
  const [wordsPerMinute, setWordsPerMinute] = useState(200);
  const [tags, setTags] = useState<readonly PacingTag[]>([]);
  const [tagPartId, setTagPartId] = useState("");
  const [showAllRows, setShowAllRows] = useState(false);
  const [status, setStatus] = useState("");

  const { parts, totalParts } = useMemo(() => {
    const all = documentParts(props.documentText);
    return { parts: all.slice(0, PACING_PART_CAP), totalParts: all.length };
  }, [props.documentText]);
  const report = useMemo(
    () => analyzeScenePacing(
      parts.map((part) => ({
        id: part.id,
        title: part.label,
        chapterId: null,
        kind: "",
        text: part.text,
        wordCount: null,
        dialogueWordCount: null,
        beatCount: null,
      })),
      { wordsPerMinute, tags },
    ),
    [parts, wordsPerMinute, tags],
  );

  const tagTarget = tagPartId !== "" ? tagPartId : (parts[0]?.id ?? "");
  const tagTargetTempo = tags.find((tag) => tag.sceneId === tagTarget)
    ?.intendedTempo;

  const applyTempo = (tempo: string) => {
    if (tagTarget === "") return;
    const result = upsertPacingTag(tags, {
      sceneId: tagTarget,
      intendedTempo: tempo,
      note: "",
      createdAt: 0,
      updatedAt: 0,
    });
    if (result.ok) {
      setTags(result.tags);
      setStatus(
        `“${tagTarget}” tagged as intended ${tempo} for this visit. ` +
          "Tags are not saved; the measurements below do not change.",
      );
    }
  };

  const clearTempo = () => {
    const result = removePacingTag(tags, tagTarget);
    if (result.ok) {
      setTags(result.tags);
      setStatus(`Intended-tempo tag removed from “${tagTarget}”.`);
    }
  };

  const shownEntries = showAllRows
    ? report.entries
    : report.entries.slice(0, PACING_ROW_CAP);

  return (
    <section
      className="vp-tools-stack vp-tools-wave14-section"
      aria-label="Scene pacing"
    >
      <SectionHeading
        title="Pacing: how the parts are sized and sequenced"
        explanation="Each part measured against this piece's own usual part — never against an ideal length. Sentence cadence, dialogue share, and white space sit beside the length, because no single number can carry them all."
      />
      {report.sceneCount === 0 ? (
        <p className="vp-tools-note">
          No parts yet. Write headed sections ([Chorus], ## Chapter 2,
          INT. KITCHEN - NIGHT) or blank-line paragraphs, and each part
          will be measured here against the piece's own median.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Parts measured"
              value={String(report.sceneCount)}
              explanation={`${report.totalWords} words in all${totalParts > PACING_PART_CAP ? `; only the first ${PACING_PART_CAP} of ${totalParts} parts are read, so the sheet stays fast` : ""}. Parts are your headed sections, or paragraphs where there are no headers.`}
            />
            <StatCard
              name="Usual part (median)"
              value={
                report.medianSceneWords === null
                  ? "not measured"
                  : `${formatNumber(report.medianSceneWords, 0)} words`
              }
              explanation={`Mean ${formatNumber(report.meanSceneWords, 0)} words; shortest written part ${report.shortestNonEmptyScene ? `${report.shortestNonEmptyScene.words} words` : "none yet"}; longest ${report.longestScene ? `${report.longestScene.words} words` : "none yet"}. Length bands below are ratios to this median.`}
            />
            <StatCard
              name="Sentence cadence overall"
              value={
                report.meanSentenceWords === null
                  ? "not measured"
                  : `${formatNumber(report.meanSentenceWords)} words a sentence`
              }
              explanation={`${report.totalSentences} sentences across ${report.totalParagraphs} paragraphs. The bucket counts below keep a mean from hiding two extremes.`}
            />
            <StatCard
              name="Dialogue share"
              value={
                report.dialogueShare === null
                  ? "not measured"
                  : percentText(report.dialogueShare)
              }
              explanation={`${report.dialogueWords} quoted words of ${report.dialogueKnownWords} measured words. Quoted words are an estimate from quote marks; screenplay cues are read in Scene & voice and Depth instead.`}
            />
            <StatCard
              name="Estimated reading time"
              value={`${formatNumber(report.estimatedReadingMinutes)} min`}
              explanation={`At your ruler of ${report.wordsPerMinute} words a minute — a ruler, not a target. Change it below.`}
            />
            <StatCard
              name="Length-side changes"
              value={String(report.sideChanges)}
              explanation={`Times the sequence crosses between short-side, typical, and long-side parts${report.longestShortSideRun && report.longestShortSideRun.sceneCount >= 2 ? `; longest short-side run ${report.longestShortSideRun.sceneCount} parts` : ""}${report.longestLongSideRun && report.longestLongSideRun.sceneCount >= 2 ? `; longest long-side run ${report.longestLongSideRun.sceneCount} parts` : ""}. A breathless run and a sustained set piece are both structures.`}
            />
          </div>

          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-pacing-wpm-label">
              Reading ruler for estimated minutes
            </span>
            <div
              className="vp-tools-choices"
              role="group"
              aria-labelledby="vp-tools-pacing-wpm-label"
            >
              {PACING_WPM_CHOICES.map((option) => (
                <button
                  key={option.wpm}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={wordsPerMinute === option.wpm}
                  onClick={() => setWordsPerMinute(option.wpm)}
                >
                  <span className="vp-tools-choice__name">{option.name}</span>
                  <span className="vp-tools-choice__text">{option.explanation}</span>
                </button>
              ))}
            </div>
          </div>

          <SectionHeading
            title="Length bands, cadence, and density"
            explanation="How the parts distribute across each axis. Every label's meaning is spelled out under its count."
          />
          <ul className="vp-tools-list">
            {report.bandCounts.filter((entry) => entry.scenes > 0).map((entry) => {
              const def = pacingDefLabel(SCENE_LENGTH_BAND_DEFS, entry.band, "band");
              return (
                <li key={`band-${entry.band}`} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {def.label} — {entry.scenes}{" "}
                      {entry.scenes === 1 ? "part" : "parts"} ({entry.words} words)
                    </span>
                    <span className="vp-tools-row__text">{def.description}</span>
                  </div>
                </li>
              );
            })}
            {report.cadenceCounts.filter((entry) => entry.scenes > 0).map((entry) => {
              const def = pacingDefLabel(SENTENCE_CADENCE_DEFS, entry.cadence, "cadence");
              return (
                <li key={`cadence-${entry.cadence}`} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {def.label} cadence — {entry.scenes}{" "}
                      {entry.scenes === 1 ? "part" : "parts"}
                    </span>
                    <span className="vp-tools-row__text">{def.description}</span>
                  </div>
                </li>
              );
            })}
            {report.dialogueDensityCounts
              .filter((entry) => entry.scenes > 0)
              .map((entry) => {
                const def = pacingDefLabel(
                  DIALOGUE_DENSITY_DEFS, entry.density, "density",
                );
                return (
                  <li key={`dialogue-${entry.density}`} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        Dialogue {def.label.toLowerCase()} — {entry.scenes}{" "}
                        {entry.scenes === 1 ? "part" : "parts"}
                      </span>
                      <span className="vp-tools-row__text">{def.description}</span>
                    </div>
                  </li>
                );
              })}
            {report.paragraphDensityCounts
              .filter((entry) => entry.scenes > 0)
              .map((entry) => {
                const def = pacingDefLabel(
                  PARAGRAPH_DENSITY_DEFS, entry.density, "density",
                );
                return (
                  <li key={`paragraph-${entry.density}`} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        Paragraphs {def.label.toLowerCase()} — {entry.scenes}{" "}
                        {entry.scenes === 1 ? "part" : "parts"}
                      </span>
                      <span className="vp-tools-row__text">{def.description}</span>
                    </div>
                  </li>
                );
              })}
          </ul>
          <div className="vp-tools-chiprow" aria-label="Sentence length buckets">
            {SENTENCE_BUCKET_DEFS.map((def) => (
              <span key={def.bucket} className="vp-tools-tag">
                {def.label} words: {report.sentenceBuckets[def.bucket]} sentences
              </span>
            ))}
          </div>

          <SectionHeading
            title="Part by part"
            explanation="In document order. The bar is the part's share of all words; the same share is in the text beside it."
          />
          <ul className="vp-tools-list">
            {shownEntries.map((entry) => {
              const band = pacingDefLabel(
                SCENE_LENGTH_BAND_DEFS, entry.lengthBand, "band",
              );
              const cadence = entry.cadence === null
                ? null
                : pacingDefLabel(SENTENCE_CADENCE_DEFS, entry.cadence, "cadence");
              return (
                <li key={entry.sceneId} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    {entry.sceneId} — {entry.words} words ({band.label.toLowerCase()}
                    {entry.ratioToMedianWords !== null
                      ? `, ${formatNumber(entry.ratioToMedianWords, 2)}× the median`
                      : ""})
                  </span>
                  <span className="vp-tools-row__text">
                    {percentText(entry.wordShare)} of all words · about{" "}
                    {formatNumber(entry.estimatedReadingMinutes)} min at your
                    ruler
                    {cadence
                      ? ` · ${cadence.label.toLowerCase()} cadence (${formatNumber(entry.meanSentenceWords)} words a sentence, longest ${entry.longestSentenceWords ?? "not measured"})`
                      : ""}
                    {entry.dialogueShare !== null
                      ? ` · dialogue ${percentText(entry.dialogueShare)} of its words`
                      : " · dialogue not measured"}
                    {entry.meanParagraphWords !== null
                      ? ` · paragraphs average ${formatNumber(entry.meanParagraphWords, 0)} words`
                      : ""}
                    {entry.intendedTempo
                      ? ` · your intended tempo: ${entry.intendedTempo}`
                      : ""}
                    {entry.lengthOutlier
                      ? " · stands apart from the middle half of part lengths — a set piece or a beat, described not faulted"
                      : ""}
                  </span>
                  <PercentBar
                    percent={entry.wordShare * 100}
                    label={`${entry.sceneId} holds ${percentText(entry.wordShare)} of all words`}
                  />
                </li>
              );
            })}
          </ul>
          {report.entries.length > shownEntries.length && (
            <button
              type="button"
              className="vp-tools-button vp-tools-button--wide"
              onClick={() => setShowAllRows(true)}
            >
              Show all {report.entries.length} parts (
              {report.entries.length - shownEntries.length} more)
            </button>
          )}

          {report.segments.length > 1 && (
            <>
              <SectionHeading
                title="Quarters of the piece"
                explanation="The sequence split into equal stretches of parts, so a front-loaded or back-loaded shape is visible."
              />
              <ul className="vp-tools-list">
                {report.segments.map((segment) => (
                  <li key={segment.index} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {segment.label} — {segment.sceneCount}{" "}
                        {segment.sceneCount === 1 ? "part" : "parts"},{" "}
                        {segment.words} words ({percentText(segment.wordShare)})
                      </span>
                      <span className="vp-tools-row__text">
                        Median part {formatNumber(segment.medianSceneWords, 0)} words
                        {segment.meanSentenceWords !== null
                          ? ` · sentences average ${formatNumber(segment.meanSentenceWords)} words`
                          : ""}
                        {segment.dialogueShare !== null
                          ? ` · dialogue ${percentText(segment.dialogueShare)}`
                          : ""}
                        {segment.briefScenes > 0
                          ? ` · ${segment.briefScenes} brief`
                          : ""}
                        {segment.longSideScenes > 0
                          ? ` · ${segment.longSideScenes} long-side`
                          : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <SectionHeading
            title="Tag an intended tempo"
            explanation="Your intention for a part, in your words. It is kept for this visit only and never merged into the measurements — the cross-reading below simply shows where intention sits among this piece's own sizes."
          />
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-pacing-part">
              Part to tag
            </label>
            <select
              id="vp-tools-pacing-part"
              className="vp-tools-input"
              value={tagTarget}
              onChange={(event) => setTagPartId(event.target.value)}
            >
              {parts.map((part) => (
                <option key={part.id} value={part.id}>{part.id}</option>
              ))}
            </select>
          </div>
          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-pacing-tempo-label">
              Intended tempo for “{tagTarget}”
              {tagTargetTempo ? ` (now: ${tagTargetTempo})` : ""}
            </span>
            <div
              className="vp-tools-choices"
              role="group"
              aria-labelledby="vp-tools-pacing-tempo-label"
            >
              {PACING_TEMPO_SUGGESTIONS.map((tempo) => (
                <button
                  key={tempo}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={tagTargetTempo === tempo}
                  onClick={() => applyTempo(tempo)}
                >
                  <span className="vp-tools-choice__name">{tempo}</span>
                  <span className="vp-tools-choice__text">
                    Tag this part as intended {tempo} for this visit.
                  </span>
                </button>
              ))}
              {tagTargetTempo && (
                <button
                  type="button"
                  className="vp-tools-choice"
                  onClick={clearTempo}
                >
                  <span className="vp-tools-choice__name">Remove tag</span>
                  <span className="vp-tools-choice__text">
                    Take the intended-tempo tag off this part.
                  </span>
                </button>
              )}
            </div>
          </div>
          {status !== "" && (
            <p className="vp-tools-status" role="status">{status}</p>
          )}
          {report.tagCoverage !== null && report.tagCoverage.taggedScenes > 0 && (
            <ul className="vp-tools-list">
              {report.tagCoverage.tempoByLengthBand.map((row) => (
                <li key={row.intendedTempo} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      Intended {row.intendedTempo}
                    </span>
                    <span className="vp-tools-row__text">
                      Measured lengths:{" "}
                      {Object.entries(row.byBand)
                        .map(([band, count]) =>
                          `${pacingDefLabel(SCENE_LENGTH_BAND_DEFS, band, "band").label.toLowerCase()} ×${count}`)
                        .join(", ")}
                      . A breathless long part may be breathless by
                      cadence; neither side is called wrong.
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {report.observations.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
          {report.notes.map((note) => (
            <p key={`${note.code}-${note.message}`} className="vp-tools-note">
              {note.message}
            </p>
          ))}
          <p className="vp-tools-note">
            How this is measured: words are letter and number tokens;
            sentences split on ending punctuation with abbreviations and
            dialogue tags handled; dialogue words are words inside quote
            marks. English heuristics only, and every axis describes —
            none of them grades the pacing.
          </p>
        </>
      )}
    </section>
  );
}

/* ---------------- Story themes (themeDepth) ---------------- */

const THEME_PART_CAP = 60;

function StoryThemesSection(props: { documentText: string }): JSX.Element {
  const [themes, setThemes] = useState<ThemeDefinition[]>([]);
  const [tags, setTags] = useState<ThemeTag[]>([]);
  const [name, setName] = useState("");
  const [statement, setStatement] = useState("");
  const [cueWords, setCueWords] = useState("");
  const [selectedThemeId, setSelectedThemeId] = useState("");
  const [mode, setMode] = useState<ThemeMode>("unspecified");
  const [stance, setStance] = useState<ThemeStance>("unspecified");
  const [prominence, setProminence] = useState<ThemeProminence>(2);
  const [status, setStatus] = useState("");

  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, THEME_PART_CAP),
    [props.documentText],
  );
  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id,
      title: part.id,
      chapterId: "",
      kind: "part",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildThemeDepthReport({
      themes,
      tags,
      sections,
      texts: parts.map((part) => ({ sectionId: part.id, text: part.text })),
    }),
    [themes, tags, sections, parts],
  );
  const selectedTheme = themes.find((theme) => theme.id === selectedThemeId)
    ?? themes[0] ?? null;

  const addTheme = () => {
    const trimmed = name.trim();
    if (trimmed === "") {
      setStatus("Give the theme a name first — your own words for the idea, like “grief” or “freedom versus duty”.");
      return;
    }
    if (themes.some((theme) => themeNameKey(theme.name) === themeNameKey(trimmed))) {
      setStatus(`“${trimmed}” is already declared. Pick it below to tag parts with it.`);
      return;
    }
    const id = `theme-${themes.length + 1}-${themeNameKey(trimmed).replace(/[^a-z0-9]+/g, "-")}`;
    const result = upsertThemeDefinition(themes, {
      id,
      name: trimmed,
      statement: statement.trim(),
      question: "",
      cueWords: cueWords.split(",").map((word) => word.trim()).filter(Boolean),
      colorToken: "",
      linkedMotifIds: [],
      linkedCharacterIds: [],
      archived: false,
      createdAt: 0,
      updatedAt: 0,
    });
    if (!result.ok) {
      setStatus("That theme could not be added. Check the name and try again.");
      return;
    }
    setThemes(result.themes);
    setSelectedThemeId(id);
    setName("");
    setStatement("");
    setCueWords("");
    setStatus(`Theme “${trimmed}” declared for this visit. Now tag the parts where it is present.`);
  };

  const removeTheme = (theme: ThemeDefinition) => {
    setThemes(removeThemeDefinition(themes, theme.id));
    setTags(tags.filter((tag) => tag.themeId !== theme.id));
    if (selectedThemeId === theme.id) setSelectedThemeId("");
    setStatus(`Theme “${theme.name}” and its tags were removed from this visit.`);
  };

  const toggleTag = (sectionId: string) => {
    if (!selectedTheme) return;
    const existing = themeTagFor(tags, selectedTheme.id, sectionId);
    if (existing) {
      setTags(removeThemeTag(tags, selectedTheme.id, sectionId));
      setStatus(`“${selectedTheme.name}” untagged in ${sectionId}.`);
      return;
    }
    const result = upsertThemeTag(tags, {
      themeId: selectedTheme.id,
      sectionId,
      mode,
      stance,
      prominence,
      note: "",
      evidence: "",
      updatedAt: 0,
    });
    if (result.ok) {
      setTags(result.tags);
      setStatus(`“${selectedTheme.name}” tagged in ${sectionId}.`);
    }
  };

  return (
    <section
      className="vp-tools-stack vp-tools-wave15-section"
      aria-label="Themes in your story"
    >
      <SectionHeading
        title="Themes in your story"
        explanation="Declare an idea — grief, freedom versus duty — and tag the parts where it is present, how it is presented, and where it lands against your own statement of it. Presence is never inferred from word choice: an untagged part is untagged, however many cue words it holds. Themes and tags live in this visit only; this sheet has no store for them, so nothing here is saved."
      />

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-theme-name">
          Theme name, in your words
        </label>
        <input
          id="vp-tools-theme-name"
          className="vp-tools-input"
          type="text"
          value={name}
          placeholder="For example “grief” or “freedom versus duty”"
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-theme-statement">
          Your statement of it (optional)
        </label>
        <input
          id="vp-tools-theme-statement"
          className="vp-tools-input"
          type="text"
          value={statement}
          placeholder="What the piece says about it, so stance tags have something to land against"
          autoComplete="off"
          onChange={(event) => setStatement(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-theme-cues">
          Cue words to scan for (optional, comma-separated)
        </label>
        <input
          id="vp-tools-theme-cues"
          className="vp-tools-input"
          type="text"
          value={cueWords}
          placeholder="For example “grave, empty chair, winter”"
          autoComplete="off"
          aria-describedby="vp-tools-theme-cues-note"
          onChange={(event) => setCueWords(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-theme-cues-note">
          A cue hit is surface evidence to look at, never theme presence.
          The reading keeps the two apart on purpose.
        </p>
      </div>
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addTheme}
      >
        Declare this theme
      </button>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      {themes.length === 0 ? (
        <p className="vp-tools-note">
          No themes declared yet. A theme stated once and never again and a
          theme sustained on every page are both structures; this section
          describes whichever you tag, and grades neither.
        </p>
      ) : (
        <>
          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-theme-pick-label">
              Theme to tag parts with
            </span>
            <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-theme-pick-label">
              {themes.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={selectedTheme?.id === theme.id}
                  onClick={() => setSelectedThemeId(theme.id)}
                >
                  <span className="vp-tools-choice__name">{theme.name}</span>
                  <span className="vp-tools-choice__text">
                    {theme.statement !== "" ? theme.statement : "No statement recorded."}
                    {theme.cueWords.length > 0 ? ` Cue words: ${theme.cueWords.join(", ")}.` : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-theme-mode">
              How it is presented in a tagged part
            </label>
            <select
              id="vp-tools-theme-mode"
              className="vp-tools-input"
              value={mode}
              onChange={(event) => setMode(event.target.value as ThemeMode)}
            >
              {THEME_MODE_DEFS.map((def) => (
                <option key={def.id} value={def.id}>{def.name} — {def.description}</option>
              ))}
            </select>
          </div>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-theme-stance">
              Where the part lands against your statement
            </label>
            <select
              id="vp-tools-theme-stance"
              className="vp-tools-input"
              value={stance}
              onChange={(event) => setStance(event.target.value as ThemeStance)}
            >
              {THEME_STANCE_DEFS.map((def) => (
                <option key={def.id} value={def.id}>{def.name} — {def.description}</option>
              ))}
            </select>
          </div>
          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-theme-prominence-label">
              How much of the part it occupies
            </span>
            <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-theme-prominence-label">
              {THEME_PROMINENCE_DEFS.map((def) => (
                <button
                  key={def.value}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={prominence === def.value}
                  onClick={() => setProminence(def.value)}
                >
                  <span className="vp-tools-choice__name">{def.name}</span>
                  <span className="vp-tools-choice__text">{def.description}</span>
                </button>
              ))}
            </div>
          </div>

          <SectionHeading
            title={`Tag parts${selectedTheme ? ` with “${selectedTheme.name}”` : ""}`}
            explanation={`Your headed sections or paragraphs in order (first ${THEME_PART_CAP}). Tagging uses the mode, stance, and prominence chosen above; tap a tagged part to untag it.`}
          />
          {parts.length === 0 ? (
            <p className="vp-tools-note">No parts yet. Write something and its parts will be listed here to tag.</p>
          ) : (
            <ul className="vp-tools-list">
              {parts.map((part) => {
                const tag = selectedTheme
                  ? themeTagFor(tags, selectedTheme.id, part.id)
                  : null;
                return (
                  <li key={part.id} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">{part.id}</span>
                    <span className="vp-tools-row__text">
                      {snippetOf(part.text)}
                      {tag
                        ? ` · tagged: ${themeModeById(tag.mode)?.name ?? tag.mode}, ${themeStanceById(tag.stance)?.name ?? tag.stance}, ${THEME_PROMINENCE_DEFS.find((def) => def.value === tag.prominence)?.name ?? ""}`
                        : " · not tagged with this theme"}
                    </span>
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-pressed={tag !== null}
                      aria-label={tag
                        ? `Untag ${selectedTheme?.name ?? "theme"} in ${part.id}`
                        : `Tag ${selectedTheme?.name ?? "theme"} in ${part.id}`}
                      onClick={() => toggleTag(part.id)}
                    >
                      {tag ? "Untag this part" : "Tag this part"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <SectionHeading
            title="How each theme runs through the piece"
            explanation={`${report.headline.tagCount} tags across ${report.headline.taggedSectionCount} of ${report.headline.sectionCount} parts (${percentText(report.headline.coverage)} of parts carry a tag). Spread, gaps, returns, and stance movement, described — no shape is presented as better than another.`}
          />
          {report.analysis.observations.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
          <ul className="vp-tools-list">
            {report.analysis.tracks.map((track) => {
              const cue = report.cueCoverage?.entries.find(
                (entry) => entry.themeId === track.themeId,
              );
              const theme = themes.find((entry) => entry.id === track.themeId);
              return (
                <li key={track.themeId} className="vp-tools-card">
                  <span className="vp-tools-row__name">
                    {track.name} — {track.shapeName}
                  </span>
                  <p className="vp-tools-card__text">{track.summary}</p>
                  <p className="vp-tools-card__text">
                    Tagged in {track.tagCount} of {report.headline.sectionCount} parts
                    ({percentText(track.spread)})
                    {track.wordShare !== null
                      ? `, covering ${percentText(track.wordShare)} of the words`
                      : ""}
                    {track.longestAbsence !== null
                      ? `; longest absence ${track.longestAbsence} whole parts`
                      : ""}
                    {track.returns.length > 0
                      ? `; returns ${track.returns.length} ${track.returns.length === 1 ? "time" : "times"} after an absence`
                      : ""}
                    {track.foregroundCount > 0
                      ? `; foreground in ${track.foregroundCount} ${track.foregroundCount === 1 ? "part" : "parts"}`
                      : ""}
                    {track.stanceReversals > 0
                      ? `; ${track.stanceReversals} stance ${track.stanceReversals === 1 ? "reversal" : "reversals"} between affirming and contradicting`
                      : ""}
                    .
                  </p>
                  <div className="vp-tools-chiprow">
                    {THEME_MODE_DEFS.filter((def) => track.modeCounts[def.id] > 0).map((def) => (
                      <span key={def.id} className="vp-tools-tag">
                        {def.name}: {track.modeCounts[def.id]}
                      </span>
                    ))}
                    {THEME_STANCE_DEFS.filter((def) => track.stanceCounts[def.id] > 0).map((def) => (
                      <span key={def.id} className="vp-tools-tag">
                        {def.name}: {track.stanceCounts[def.id]}
                      </span>
                    ))}
                  </div>
                  {cue && cue.hasCueWords && (
                    <p className="vp-tools-card__text">
                      Cue words hit {cue.cueHitCount} {cue.cueHitCount === 1 ? "time" : "times"}:{" "}
                      {cue.taggedWithCueSectionIds.length} tagged parts also hold a cue,{" "}
                      {cue.taggedWithoutCueSectionIds.length} tagged parts hold none
                      (carried without the surface words), and{" "}
                      {cue.cueWithoutTagSectionIds.length} untagged parts hold a cue
                      (places to look, not proof of presence).
                    </p>
                  )}
                  {theme && (
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-label={`Remove theme ${theme.name} and its tags`}
                      onClick={() => removeTheme(theme)}
                    >
                      Remove this theme
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {report.analysis.cooccurrence.some((pair) => pair.sharedSectionIds.length > 0) && (
            <>
              <SectionHeading
                title="Themes sharing a part"
                explanation="Pairs of themes tagged in the same part, most-shared first."
              />
              <ul className="vp-tools-list">
                {report.analysis.cooccurrence
                  .filter((pair) => pair.sharedSectionIds.length > 0)
                  .slice(0, 8)
                  .map((pair) => (
                    <li key={`${pair.themeAId}-${pair.themeBId}`} className="vp-tools-row">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">
                          {themes.find((theme) => theme.id === pair.themeAId)?.name ?? pair.themeAId}
                          {" + "}
                          {themes.find((theme) => theme.id === pair.themeBId)?.name ?? pair.themeBId}
                        </span>
                        <span className="vp-tools-row__text">
                          Together in {pair.sharedSectionIds.length}{" "}
                          {pair.sharedSectionIds.length === 1 ? "part" : "parts"}:{" "}
                          {pair.sharedSectionIds.join(", ")}
                        </span>
                      </div>
                    </li>
                  ))}
              </ul>
            </>
          )}
          {report.notes.map((note) => (
            <p key={`${note.code}-${note.refId ?? ""}-${note.message}`} className="vp-tools-note">
              {note.message}
            </p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(
              report.analysis.tracks.map((track) => `${track.name} — ${track.shapeName}\n${track.summary}`).join("\n\n"),
              "Theme reading copied as plain text.",
              setStatus,
            )}
          >
            Copy theme reading
          </button>
        </>
      )}
    </section>
  );
}

/* ---------------- World rules (worldDepth) ---------------- */

const WORLD_PART_CAP = 60;

function WorldSection(props: { documentText: string }): JSX.Element {
  const [entries, setEntries] = useState<WorldEntry[]>([]);
  const [assertions, setAssertions] = useState<WorldAssertion[]>([]);
  const [name, setName] = useState("");
  const [statement, setStatement] = useState("");
  const [kind, setKind] = useState<WorldEntryKind>("rule");
  const [domain, setDomain] = useState<WorldDomain>("unspecified");
  const [entryStatus, setEntryStatus] = useState<WorldStatus>("settled");
  const [visibility, setVisibility] = useState<WorldVisibility>("unspecified");
  const [subject, setSubject] = useState("");
  const [predicate, setPredicate] = useState("");
  const [value, setValue] = useState("");
  const [scope, setScope] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");
  const [terms, setTerms] = useState("");
  const [cost, setCost] = useState("");
  const [limit, setLimit] = useState("");
  const [consequence, setConsequence] = useState("");
  const [exceptionOfId, setExceptionOfId] = useState("");
  const [supersedesId, setSupersedesId] = useState("");
  const [selectedEntryId, setSelectedEntryId] = useState("");
  const [relation, setRelation] = useState<WorldRelation>("applies");
  const [evidence, setEvidence] = useState<WorldEvidenceMode>("unspecified");
  const [prominence, setProminence] = useState<WorldProminence>(2);
  const [status, setStatus] = useState("");
  const idCounter = useRef(0);

  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, WORLD_PART_CAP),
    [props.documentText],
  );
  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id,
      title: part.id,
      chapterId: "",
      kind: "part",
      wordCount: countWordsIn(part.text),
      storyTime: null,
    })),
    [parts],
  );
  const report = useMemo(
    () => buildWorldDepthReport({
      entries,
      assertions,
      sections,
      texts: parts.map((part) => ({ sectionId: part.id, text: part.text })),
    }),
    [entries, assertions, sections, parts],
  );
  const selectedEntry = entries.find((entry) => entry.id === selectedEntryId)
    ?? entries[0] ?? null;
  const entryName = (id: string): string =>
    entries.find((entry) => entry.id === id)?.name ?? id;

  const storyTimeOf = (text: string): number | null => {
    if (text.trim() === "") return null;
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const addEntry = () => {
    const trimmed = name.trim();
    if (trimmed === "") {
      setStatus("Give the world entry a name first — your words for the claim, like “Iron and running water”.");
      return;
    }
    if ((validFrom.trim() !== "" && storyTimeOf(validFrom) === null)
      || (validTo.trim() !== "" && storyTimeOf(validTo) === null)) {
      setStatus("Story-time bounds must be numbers on your own scale (years, days, eras), or left empty for unbounded.");
      return;
    }
    idCounter.current += 1;
    const id = `world-${idCounter.current}-${worldNameKey(trimmed).replace(/[^a-z0-9]+/g, "-")}`;
    const result = upsertWorldEntry(entries, {
      id,
      name: trimmed,
      statement: statement.trim(),
      kind,
      domain,
      status: entryStatus,
      visibility,
      subject: subject.trim(),
      predicate: predicate.trim(),
      value: value.trim(),
      scope: scope.trim(),
      validFrom: storyTimeOf(validFrom),
      validTo: storyTimeOf(validTo),
      exceptionOfId,
      supersedesId,
      cost: cost.trim(),
      limit: limit.trim(),
      consequence: consequence.trim(),
      terms: terms.split(",").map((term) => term.trim()).filter(Boolean),
      linkedEntityIds: [],
      colorToken: "",
      createdAt: 0,
      updatedAt: 0,
    });
    if (!result.ok) {
      setStatus("That entry could not be added. Check the name and try again.");
      return;
    }
    setEntries(result.entries);
    setSelectedEntryId(id);
    setName("");
    setStatement("");
    setSubject("");
    setPredicate("");
    setValue("");
    setTerms("");
    setCost("");
    setLimit("");
    setConsequence("");
    setExceptionOfId("");
    setSupersedesId("");
    setStatus(`“${trimmed}” declared for this visit. Now tag the parts where it is at work.`);
  };

  const removeEntry = (entry: WorldEntry) => {
    const kept = assertions.filter((assertion) => assertion.entryId !== entry.id);
    setEntries(removeWorldEntry(entries, entry.id));
    setAssertions(kept);
    if (selectedEntryId === entry.id) setSelectedEntryId("");
    setStatus(
      `“${entry.name}” removed from this visit, with its ${assertions.length - kept.length} part tags.`,
    );
  };

  const assertionFor = (entryId: string, sectionId: string): WorldAssertion | null =>
    assertions.find(
      (assertion) => assertion.entryId === entryId && assertion.sectionId === sectionId,
    ) ?? null;

  const toggleAssertion = (sectionId: string) => {
    if (!selectedEntry) return;
    const existing = assertionFor(selectedEntry.id, sectionId);
    if (existing) {
      setAssertions(assertions.filter((assertion) => assertion.id !== existing.id));
      setStatus(`“${selectedEntry.name}” untagged in ${sectionId}.`);
      return;
    }
    idCounter.current += 1;
    const result = upsertWorldAssertion(assertions, {
      id: `world-tag-${idCounter.current}`,
      entryId: selectedEntry.id,
      sectionId,
      relation,
      evidence,
      prominence,
      storyTime: null,
      note: "",
      pinnedEvidence: "",
      updatedAt: 0,
    });
    if (result.ok) {
      setAssertions(result.assertions);
      setStatus(`“${selectedEntry.name}” tagged in ${sectionId} as ${worldRelationById(relation)?.name.toLowerCase() ?? relation}.`);
    }
  };

  return (
    <section
      className="vp-tools-stack vp-tools-wave16-section"
      aria-label="World rules"
    >
      <SectionHeading
        title="World rules: claims your world keeps or breaks"
        explanation="Declare how your world is or works — “iron cannot cross running water”, “the capital is Vess” — then tag the parts where each claim is established, applied, bent, or broken. Presence is only ever your tag: words matching an entry's name are surface evidence kept apart from tags, never treated as presence. A deliberate contradiction is a structure, not a fault, so there is no consistency score. Entries and tags live in this visit only; this sheet has no store for them, so nothing here is saved."
      />

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-name">
          Entry name, in your words
        </label>
        <input
          id="vp-tools-world-name"
          className="vp-tools-input"
          type="text"
          value={name}
          placeholder="For example “Iron and running water”"
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-statement">
          The claim itself (optional)
        </label>
        <input
          id="vp-tools-world-statement"
          className="vp-tools-input"
          type="text"
          value={statement}
          placeholder="For example “Iron cannot cross running water; the ferryman refuses it”"
          autoComplete="off"
          onChange={(event) => setStatement(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-kind">
          What sort of claim it is
        </label>
        <select
          id="vp-tools-world-kind"
          className="vp-tools-input"
          value={kind}
          onChange={(event) => setKind(event.target.value as WorldEntryKind)}
        >
          {WORLD_ENTRY_KIND_DEFS.map((def) => (
            <option key={def.id} value={def.id}>{def.name} — {def.description}</option>
          ))}
        </select>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-domain">
          Part of the world it belongs to
        </label>
        <select
          id="vp-tools-world-domain"
          className="vp-tools-input"
          value={domain}
          onChange={(event) => setDomain(event.target.value as WorldDomain)}
        >
          {WORLD_DOMAIN_DEFS.map((def) => (
            <option key={def.id} value={def.id}>{def.name} — {def.description}</option>
          ))}
        </select>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-status">
          How settled it is in your canon
        </label>
        <select
          id="vp-tools-world-status"
          className="vp-tools-input"
          value={entryStatus}
          onChange={(event) => setEntryStatus(event.target.value as WorldStatus)}
        >
          {WORLD_STATUS_DEFS.map((def) => (
            <option key={def.id} value={def.id}>{def.name} — {def.description}</option>
          ))}
        </select>
        <p className="vp-tools-note">
          Tentative and in-world-disputed alternatives are reported apart
          from settled disagreements; a superseding entry retires the
          claim it replaces.
        </p>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-visibility">
          Who in the world knows it
        </label>
        <select
          id="vp-tools-world-visibility"
          className="vp-tools-input"
          value={visibility}
          onChange={(event) => setVisibility(event.target.value as WorldVisibility)}
        >
          {WORLD_VISIBILITY_DEFS.map((def) => (
            <option key={def.id} value={def.id}>{def.name} — {def.description}</option>
          ))}
        </select>
      </div>

      <SectionHeading
        title="Structured claim (optional, for disagreement checks)"
        explanation="Subject, predicate, and value — “the capital / is / Vess”. Only entries with all three are compared, and only where their scopes and story-time windows overlap. Normalization is shallow: case, spacing, a leading “the”, and pure numbers; “three” and “3” stay different values."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-subject">Subject</label>
        <input
          id="vp-tools-world-subject"
          className="vp-tools-input"
          type="text"
          value={subject}
          placeholder="For example “the capital”"
          autoComplete="off"
          onChange={(event) => setSubject(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-predicate">Predicate</label>
        <input
          id="vp-tools-world-predicate"
          className="vp-tools-input"
          type="text"
          value={predicate}
          placeholder="For example “is” or “cannot cross”"
          autoComplete="off"
          onChange={(event) => setPredicate(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-value">Value</label>
        <input
          id="vp-tools-world-value"
          className="vp-tools-input"
          type="text"
          value={value}
          placeholder="For example “Vess” or “running water”"
          autoComplete="off"
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-scope">
          Where it holds (optional scope path)
        </label>
        <input
          id="vp-tools-world-scope"
          className="vp-tools-input"
          type="text"
          value={scope}
          placeholder="Empty means everywhere; “kingdom/capital” holds only there"
          autoComplete="off"
          aria-describedby="vp-tools-world-scope-note"
          onChange={(event) => setScope(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-world-scope-note">
          A scope overlaps itself, its parents, and its children — never
          its siblings, so a rule for the capital and a rule for the port
          can disagree without either being wrong.
        </p>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-from">
          Holds from story-time (optional number, your scale)
        </label>
        <input
          id="vp-tools-world-from"
          className="vp-tools-input"
          type="number"
          inputMode="decimal"
          value={validFrom}
          placeholder="Empty means unbounded"
          onChange={(event) => setValidFrom(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-to">
          Holds until story-time (optional number, your scale)
        </label>
        <input
          id="vp-tools-world-to"
          className="vp-tools-input"
          type="number"
          inputMode="decimal"
          value={validTo}
          placeholder="Empty means unbounded"
          onChange={(event) => setValidTo(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-world-terms">
          Words to scan for (optional, comma-separated)
        </label>
        <input
          id="vp-tools-world-terms"
          className="vp-tools-input"
          type="text"
          value={terms}
          placeholder="Beside the entry name, which is always scanned"
          autoComplete="off"
          aria-describedby="vp-tools-world-terms-note"
          onChange={(event) => setTerms(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-world-terms-note">
          A word hit is a place to look, never proof the claim is at work
          there; a tagged part with no hit is the claim working unnamed.
        </p>
      </div>
      {kind === "rule" && (
        <>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-world-cost">
              What using it costs (optional, for rules)
            </label>
            <input
              id="vp-tools-world-cost"
              className="vp-tools-input"
              type="text"
              value={cost}
              autoComplete="off"
              onChange={(event) => setCost(event.target.value)}
            />
          </div>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-world-limit">
              Where it stops (optional, for rules)
            </label>
            <input
              id="vp-tools-world-limit"
              className="vp-tools-input"
              type="text"
              value={limit}
              autoComplete="off"
              onChange={(event) => setLimit(event.target.value)}
            />
          </div>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-world-consequence">
              What follows from it (optional, for rules)
            </label>
            <input
              id="vp-tools-world-consequence"
              className="vp-tools-input"
              type="text"
              value={consequence}
              autoComplete="off"
              onChange={(event) => setConsequence(event.target.value)}
            />
          </div>
        </>
      )}
      {entries.length > 0 && (
        <>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-world-exception">
              Declared exception to (optional)
            </label>
            <select
              id="vp-tools-world-exception"
              className="vp-tools-input"
              value={exceptionOfId}
              onChange={(event) => setExceptionOfId(event.target.value)}
            >
              <option value="">Not an exception to anything</option>
              {entries.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.name}</option>
              ))}
            </select>
            <p className="vp-tools-note">
              A declared exception is not a disagreement with the entry it
              qualifies.
            </p>
          </div>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-world-supersedes">
              Replaces an older entry (optional)
            </label>
            <select
              id="vp-tools-world-supersedes"
              className="vp-tools-input"
              value={supersedesId}
              onChange={(event) => setSupersedesId(event.target.value)}
            >
              <option value="">Replaces nothing</option>
              {entries.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.name}</option>
              ))}
            </select>
          </div>
        </>
      )}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addEntry}
      >
        Declare this world entry
      </button>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      {entries.length === 0 ? (
        <p className="vp-tools-note">
          No world entries declared yet. A fact stated once in chapter one
          and relied on silently ever after, and a rule applied on every
          page, are different designs; this section describes whichever
          you tag and grades neither.
        </p>
      ) : (
        <>
          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-world-pick-label">
              Entry to tag parts with
            </span>
            <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-world-pick-label">
              {entries.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={selectedEntry?.id === entry.id}
                  onClick={() => setSelectedEntryId(entry.id)}
                >
                  <span className="vp-tools-choice__name">{entry.name}</span>
                  <span className="vp-tools-choice__text">
                    {worldEntryKindById(entry.kind)?.name ?? entry.kind} ·{" "}
                    {worldDomainById(entry.domain)?.name ?? entry.domain} ·{" "}
                    {worldStatusById(entry.status)?.name ?? entry.status} ·{" "}
                    {worldVisibilityById(entry.visibility)?.name ?? entry.visibility}
                    {entry.statement !== "" ? ` — ${entry.statement}` : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-world-relation">
              How a tagged part stands toward the claim
            </label>
            <select
              id="vp-tools-world-relation"
              className="vp-tools-input"
              value={relation}
              onChange={(event) => setRelation(event.target.value as WorldRelation)}
            >
              {WORLD_RELATION_DEFS.map((def) => (
                <option key={def.id} value={def.id}>{def.name} — {def.description}</option>
              ))}
            </select>
          </div>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-world-evidence">
              How the part presents it
            </label>
            <select
              id="vp-tools-world-evidence"
              className="vp-tools-input"
              value={evidence}
              onChange={(event) => setEvidence(event.target.value as WorldEvidenceMode)}
            >
              {WORLD_EVIDENCE_DEFS.map((def) => (
                <option key={def.id} value={def.id}>{def.name} — {def.description}</option>
              ))}
            </select>
          </div>
          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-world-prominence-label">
              How much of the part it occupies
            </span>
            <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-world-prominence-label">
              {WORLD_PROMINENCE_DEFS.map((def) => (
                <button
                  key={def.value}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={prominence === def.value}
                  onClick={() => setProminence(def.value)}
                >
                  <span className="vp-tools-choice__name">{def.name}</span>
                  <span className="vp-tools-choice__text">{def.description}</span>
                </button>
              ))}
            </div>
          </div>

          <SectionHeading
            title={`Tag parts${selectedEntry ? ` with “${selectedEntry.name}”` : ""}`}
            explanation={`Your headed sections or paragraphs in order (first ${WORLD_PART_CAP}). Tagging uses the relation, presentation, and prominence chosen above, one tag per entry and part in this sheet; tap a tagged part to untag it.`}
          />
          {parts.length === 0 ? (
            <p className="vp-tools-note">No parts yet. Write something and its parts will be listed here to tag.</p>
          ) : (
            <ul className="vp-tools-list">
              {parts.map((part) => {
                const tag = selectedEntry
                  ? assertionFor(selectedEntry.id, part.id)
                  : null;
                return (
                  <li key={part.id} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">{part.id}</span>
                    <span className="vp-tools-row__text">
                      {snippetOf(part.text)}
                      {tag
                        ? ` · tagged: ${worldRelationById(tag.relation)?.name ?? tag.relation}, ${worldEvidenceById(tag.evidence)?.name ?? tag.evidence}, ${WORLD_PROMINENCE_DEFS.find((def) => def.value === tag.prominence)?.name ?? ""}`
                        : " · not tagged with this entry"}
                    </span>
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-pressed={tag !== null}
                      aria-label={tag
                        ? `Untag ${selectedEntry?.name ?? "entry"} in ${part.id}`
                        : `Tag ${selectedEntry?.name ?? "entry"} in ${part.id}`}
                      onClick={() => toggleAssertion(part.id)}
                    >
                      {tag ? "Untag this part" : "Tag this part"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <SectionHeading
            title="How each claim runs through the piece"
            explanation={`${report.headline.assertionCount} tags across ${report.headline.coveredSectionCount} of ${report.headline.sectionCount} parts (${percentText(report.headline.coverage)} of parts carry a tag); ${report.headline.settledCount} settled entries of ${report.headline.entryCount}. Spread, gaps, returns, bends, and breaks, described — no shape is presented as better than another.`}
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Settled disagreements"
              value={String(report.headline.settledConflictCount)}
              explanation="Settled structured claims with different values where scope and story-time overlap. Places to look, not faults."
            />
            <StatCard
              name="Alternatives held open"
              value={String(report.headline.alternativeCount)}
              explanation="Tentative or in-world-disputed values beside each other — options or rival accounts, kept apart from settled disagreements."
            />
            <StatCard
              name="Never tagged"
              value={String(report.headline.neverAssertedCount)}
              explanation="Live entries declared but not tagged in any part yet — bible-only canon so far."
            />
            <StatCard
              name="Word hits"
              value={report.headline.termHitCount === null ? "Not scanned" : String(report.headline.termHitCount)}
              explanation="Entry names and declared terms found in the parts. Surface evidence only, cross-tabulated against your tags below."
            />
          </div>

          {report.analysis.conflicts.length > 0 && (
            <>
              <SectionHeading
                title="Claims that disagree"
                explanation="Structured claims sharing a subject and predicate with different values, where scopes and validity windows overlap. Declared exceptions and superseded entries do not appear here."
              />
              <ul className="vp-tools-list">
                {report.analysis.conflicts.slice(0, WAVE16_ROW_CAP).map((group) => (
                  <li key={group.id} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">
                      {group.subject} {group.predicate} —{" "}
                      {group.kind === "settled-conflict"
                        ? "settled disagreement"
                        : group.kind === "disputed-alternative"
                          ? "disputed in-world"
                          : "tentative alternatives"}
                    </span>
                    <span className="vp-tools-row__text">
                      {group.values
                        .map((item) => `“${item.value}” (${item.entryIds.map(entryName).join(", ")})`)
                        .join(" versus ")}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {report.analysis.duplicates.length > 0 && (
            <p className="vp-tools-note">
              Same claim declared more than once:{" "}
              {report.analysis.duplicates
                .map((group) => `${group.subject} ${group.predicate} “${group.value}” (${group.entryIds.map(entryName).join(", ")})`)
                .join("; ")}
              .
            </p>
          )}
          {report.analysis.exceptionPairs.length > 0 && (
            <p className="vp-tools-note">
              Declared exceptions:{" "}
              {report.analysis.exceptionPairs
                .map((pair) => `“${entryName(pair.exceptionId)}” qualifies “${entryName(pair.parentId)}”`)
                .join("; ")}
              . Exceptions are not disagreements.
            </p>
          )}

          <ul className="vp-tools-list">
            {report.analysis.tracks.map((track) => {
              const coverage = report.termCoverage?.entries.find(
                (entry) => entry.entryId === track.entryId,
              );
              const entry = entries.find((item) => item.id === track.entryId);
              return (
                <li key={track.entryId} className="vp-tools-card">
                  <span className="vp-tools-row__name">
                    {track.name} — {track.shapeName}
                  </span>
                  <p className="vp-tools-card__text">{track.summary}</p>
                  <p className="vp-tools-card__text">
                    Tagged in {track.sectionCount} of {report.headline.sectionCount} parts
                    ({percentText(track.spread)})
                    {track.wordShare !== null
                      ? `, covering ${percentText(track.wordShare)} of the words`
                      : ""}
                    {track.longestAbsence !== null
                      ? `; longest absence ${track.longestAbsence} whole parts`
                      : ""}
                    {track.returns.length > 0
                      ? `; returns ${track.returns.length} ${track.returns.length === 1 ? "time" : "times"} after an absence`
                      : ""}
                    {track.foregroundCount > 0
                      ? `; foreground in ${track.foregroundCount} ${track.foregroundCount === 1 ? "part" : "parts"}`
                      : ""}
                    {track.preEstablishmentSectionIds.length > 0
                      ? `; leaned on before establishment in ${track.preEstablishmentSectionIds.join(", ")} (a mystery used before its reveal reads this way too)`
                      : ""}
                    {track.outsideValiditySectionIds.length > 0
                      ? `; tagged outside its story-time window in ${track.outsideValiditySectionIds.join(", ")} (flashbacks can explain this)`
                      : ""}
                    .
                  </p>
                  <div className="vp-tools-chiprow">
                    {WORLD_RELATION_DEFS.filter((def) => track.relationCounts[def.id] > 0).map((def) => (
                      <span key={def.id} className="vp-tools-tag">
                        {def.name}: {track.relationCounts[def.id]}
                      </span>
                    ))}
                    {WORLD_EVIDENCE_DEFS.filter((def) => track.evidenceCounts[def.id] > 0).map((def) => (
                      <span key={def.id} className="vp-tools-tag">
                        {def.name}: {track.evidenceCounts[def.id]}
                      </span>
                    ))}
                  </div>
                  {coverage && (
                    <p className="vp-tools-card__text">
                      Name and terms hit {coverage.termHitCount}{" "}
                      {coverage.termHitCount === 1 ? "time" : "times"}:{" "}
                      {coverage.assertedWithTermSectionIds.length} tagged parts
                      also hold a hit, {coverage.assertedWithoutTermSectionIds.length}{" "}
                      tagged parts hold none (at work without being named),
                      and {coverage.termWithoutAssertionSectionIds.length}{" "}
                      untagged parts hold a hit (places to look, not proof).
                    </p>
                  )}
                  {entry && (
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-label={`Remove world entry ${entry.name} and its tags`}
                      onClick={() => removeEntry(entry)}
                    >
                      Remove this entry
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {report.analysis.domainProfiles.some((profile) => profile.entryCount > 0) && (
            <>
              <SectionHeading
                title="By part of the world"
                explanation="Entries and tags grouped by domain. An empty domain is a choice about this world, not a gap to fill."
              />
              <ul className="vp-tools-list">
                {report.analysis.domainProfiles
                  .filter((profile) => profile.entryCount > 0)
                  .map((profile) => (
                    <li key={profile.domain} className="vp-tools-row">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">
                          {worldDomainById(profile.domain)?.name ?? profile.domain} —{" "}
                          {profile.entryCount} {profile.entryCount === 1 ? "entry" : "entries"}
                        </span>
                        <span className="vp-tools-row__text">
                          {profile.settledCount} settled · {profile.assertionCount} tags
                          across {profile.coveredSectionCount} parts
                        </span>
                      </div>
                    </li>
                  ))}
              </ul>
            </>
          )}
          {report.analysis.coOccurrences.length > 0 && (
            <>
              <SectionHeading
                title="Claims sharing a part"
                explanation="Pairs of entries tagged in the same part, most-shared first."
              />
              <ul className="vp-tools-list">
                {report.analysis.coOccurrences.slice(0, 8).map((pair) => (
                  <li key={`${pair.aId}-${pair.bId}`} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {entryName(pair.aId)} + {entryName(pair.bId)}
                      </span>
                      <span className="vp-tools-row__text">
                        Together in {pair.sectionCount}{" "}
                        {pair.sectionCount === 1 ? "part" : "parts"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="vp-tools-note">
            Declared detail: {report.analysis.completeness.entriesWithStatement} of{" "}
            {report.headline.entryCount} entries carry a statement,{" "}
            {report.analysis.completeness.entriesWithStructuredClaim} a full
            structured claim
            {report.analysis.completeness.entriesWithPartialClaim > 0
              ? `, ${report.analysis.completeness.entriesWithPartialClaim} a partial one (all three parts are needed before comparison)`
              : ""}
            , {report.analysis.completeness.entriesWithDeclaredTerms} declared
            scan terms
            {report.analysis.completeness.ruleCount > 0
              ? `; ${report.analysis.completeness.rulesWithConstraint} of ${report.analysis.completeness.ruleCount} rules carry a cost, limit, or consequence`
              : ""}
            . Completeness is reported, never required.
          </p>
          {report.notes.map((note) => (
            <p key={`${note.code}-${note.refId ?? ""}-${note.message}`} className="vp-tools-note">
              {note.message}
            </p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave16Copy(
              report.analysis.tracks
                .map((track) => `${track.name} — ${track.shapeName}\n${track.summary}`)
                .join("\n\n"),
              "World rules reading copied as plain text.",
              setStatus,
            )}
          >
            Copy world rules reading
          </button>
        </>
      )}
    </section>
  );
}

/* ---------------- Character arcs (arcDepth) ---------------- */

const ARC_DECLARED_LABELS: Record<string, string> = {
  want: "want", need: "need", wound: "wound", flaw: "flaw",
  startingBelief: "starting belief", endingBelief: "ending belief",
  stakes: "stakes",
};

function ArcSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(() => documentParts(props.documentText), [props.documentText]);
  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id,
      title: part.label,
      chapterId: "",
      kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const [arcs, setArcs] = useState<CharacterArc[]>([]);
  const [beats, setBeats] = useState<ArcBeat[]>([]);
  const counter = useRef(0);
  const [character, setCharacter] = useState("");
  const [arcName, setArcName] = useState("");
  const [kind, setKind] = useState<ArcKind>("unspecified");
  const [arcStatus, setArcStatus] = useState<ArcStatus>("active");
  const [want, setWant] = useState("");
  const [need, setNeed] = useState("");
  const [wound, setWound] = useState("");
  const [flaw, setFlaw] = useState("");
  const [startBelief, setStartBelief] = useState("");
  const [endBelief, setEndBelief] = useState("");
  const [stakes, setStakes] = useState("");
  const [beatArcId, setBeatArcId] = useState("");
  const [beatSectionId, setBeatSectionId] = useState("");
  const [stage, setStage] = useState<ArcStage>("unspecified");
  const [movement, setMovement] = useState<ArcMovement>("unspecified");
  const [agency, setAgency] = useState<ArcAgency>("unspecified");
  const [prominence, setProminence] = useState<"1" | "2" | "3">("2");
  const [position, setPosition] = useState("");
  const [pressure, setPressure] = useState("");
  const [status, setStatus] = useState("");

  const report = useMemo(
    () => buildArcDepthReport({ arcs, beats, sections }),
    [arcs, beats, sections],
  );
  const { headline, analysis } = report;
  const arcById = new Map(arcs.map((arc) => [arc.id, arc]));
  const kindDef = ARC_KIND_DEFS.find((def) => def.id === kind);
  const stageDef = ARC_STAGE_DEFS.find((def) => def.id === stage);

  const addArc = () => {
    if (character.trim() === "" && arcName.trim() === "") {
      setStatus("Name the character or the arc first — an unnamed arc cannot be told apart later.");
      return;
    }
    counter.current += 1;
    const id = `arc-${counter.current}`;
    const arc: CharacterArc = {
      id,
      characterId: character.trim().toLowerCase(),
      characterName: character.trim(),
      name: arcName.trim() || `${character.trim()} arc`,
      kind,
      status: arcStatus,
      want: want.trim(),
      need: need.trim(),
      wound: wound.trim(),
      flaw: flaw.trim(),
      startingBelief: startBelief.trim(),
      endingBelief: endBelief.trim(),
      stakes: stakes.trim(),
      colorToken: "",
      linkedThemeIds: [],
      linkedCharacterIds: [],
      createdAt: 0,
      updatedAt: 0,
    };
    setArcs((current) => upsertCharacterArc(current, arc).arcs);
    setBeatArcId(id);
    setStatus(`Arc “${arc.name}” declared for this visit. Tag beats below to trace it.`);
  };

  const addBeat = () => {
    const arcId = beatArcId || arcs[0]?.id || "";
    const sectionId = beatSectionId || sections[0]?.id || "";
    if (arcId === "" || sectionId === "") {
      setStatus("Declare an arc and make sure this piece has parts before tagging a beat.");
      return;
    }
    const parseScale = (raw: string): number | null => {
      if (raw.trim() === "") return null;
      const value = Number(raw);
      return Number.isFinite(value) ? Math.min(10, Math.max(0, value)) : null;
    };
    const beat: ArcBeat = {
      arcId,
      sectionId,
      stage,
      movement,
      agency,
      prominence: Number(prominence) as ArcProminence,
      position: parseScale(position),
      pressure: parseScale(pressure),
      note: "",
      evidence: "",
      updatedAt: 0,
    };
    setBeats((current) => upsertArcBeat(current, beat).beats);
    setStatus(
      `Beat tagged in ${sectionId}. Tagging the same arc in the same part replaces that beat.`,
    );
  };

  return (
    <section className="vp-tools-stack vp-tools-wave17-section" aria-label="Character arcs">
      <SectionHeading
        title="Character arcs: who changes, and how"
        explanation="Declare a character's arc and tag beats part by part; nothing is inferred."
      />
      <p className="vp-tools-note">
        Position runs 0 at the starting stance to 10 fully at the
        declared end stance — a fall rises toward its end exactly as
        a redemption does. Position and pressure are yours to tag or
        leave blank; they are never read from the text. This sheet
        receives no saved arcs, so declarations live for this visit
        only and nothing is saved. A flat arc, a fall, and a
        redemption are shapes, not ranks.
      </p>
      <p className="vp-tools-note">
        Parts in this piece: {sections.length === 0
          ? "none yet — write some text or add headers like [Chapter 2]."
          : sections.map((section) => section.id).join(" · ")}
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="Declare an arc"
        explanation="Only the character or arc name is required; the rest is your checklist."
      />
      <Wave17TextField
        id="vp-tools-arc-character"
        label="Character name"
        value={character}
        placeholder="For example “Mara”"
        onChange={setCharacter}
      />
      <Wave17TextField
        id="vp-tools-arc-name"
        label="Arc name (optional)"
        value={arcName}
        placeholder="For example “Mara learns to stay”"
        onChange={setArcName}
      />
      <Wave17Select
        id="vp-tools-arc-kind"
        label="Kind of change"
        value={kind}
        options={ARC_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))}
        onChange={setKind}
      />
      {kindDef && <p className="vp-tools-note">{kindDef.description}</p>}
      <Wave17Select
        id="vp-tools-arc-status"
        label="Arc status"
        value={arcStatus}
        options={ARC_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))}
        onChange={setArcStatus}
      />
      <Wave17TextField id="vp-tools-arc-want" label="Want — what they chase (optional)" value={want} placeholder="The visible goal" onChange={setWant} />
      <Wave17TextField id="vp-tools-arc-need" label="Need — what would heal or free them (optional)" value={need} placeholder="Often the opposite of the want" onChange={setNeed} />
      <Wave17TextField id="vp-tools-arc-wound" label="Wound (optional)" value={wound} placeholder="What taught them the starting stance" onChange={setWound} />
      <Wave17TextField id="vp-tools-arc-flaw" label="Flaw (optional)" value={flaw} placeholder="How the stance trips them" onChange={setFlaw} />
      <Wave17TextField id="vp-tools-arc-start" label="Starting belief (optional)" value={startBelief} placeholder="What they believe at the start" onChange={setStartBelief} />
      <Wave17TextField id="vp-tools-arc-end" label="Ending belief (optional)" value={endBelief} placeholder="The stance position 10 points at" onChange={setEndBelief} />
      <Wave17TextField id="vp-tools-arc-stakes" label="Stakes (optional)" value={stakes} placeholder="What it costs either way" onChange={setStakes} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addArc}>
        Declare this arc for this visit
      </button>

      {arcs.length > 0 && sections.length > 0 && (
        <>
          <SectionHeading
            title="Tag a beat"
            explanation="One beat per arc per part: stage, movement, agency, position."
          />
          <Wave17Select
            id="vp-tools-arc-beat-arc"
            label="Arc"
            value={beatArcId || arcs[0].id}
            options={arcs.map((arc) => ({ value: arc.id, label: arc.name }))}
            onChange={setBeatArcId}
          />
          <Wave17Select
            id="vp-tools-arc-beat-section"
            label="Part of this piece"
            value={beatSectionId || sections[0].id}
            options={sections.map((section) => ({ value: section.id, label: section.id }))}
            onChange={setBeatSectionId}
          />
          <Wave17Select
            id="vp-tools-arc-stage"
            label="Stage"
            value={stage}
            options={ARC_STAGE_DEFS.map((def) => ({ value: def.id, label: def.name }))}
            onChange={setStage}
          />
          {stageDef && <p className="vp-tools-note">{stageDef.description}</p>}
          <Wave17Select
            id="vp-tools-arc-movement"
            label="Movement"
            value={movement}
            options={ARC_MOVEMENT_DEFS.map((def) => ({ value: def.id, label: def.name }))}
            onChange={setMovement}
          />
          <Wave17Select
            id="vp-tools-arc-agency"
            label="Agency"
            value={agency}
            options={ARC_AGENCY_DEFS.map((def) => ({ value: def.id, label: def.name }))}
            onChange={setAgency}
          />
          <Wave17Select
            id="vp-tools-arc-prominence"
            label="Prominence in this part"
            value={prominence}
            options={[
              { value: "1", label: "1 — background" },
              { value: "2", label: "2 — present" },
              { value: "3", label: "3 — foreground" },
            ]}
            onChange={setProminence}
          />
          <Wave17TextField
            id="vp-tools-arc-position"
            label="Position toward end stance, 0–10 (optional)"
            value={position}
            placeholder="Blank stays untracked, never guessed"
            type="number"
            onChange={setPosition}
          />
          <Wave17TextField
            id="vp-tools-arc-pressure"
            label="Internal pressure, 0–10 (optional)"
            value={pressure}
            placeholder="How hard the stance is pressed here"
            type="number"
            onChange={setPressure}
          />
          <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>
            Tag this beat
          </button>
        </>
      )}

      <SectionHeading
        title="Arc reading"
        explanation="Trajectories, spread, and mixes from the beats you tagged."
      />
      <div className="vp-tools-stats">
        <StatCard name="Arcs declared" value={String(headline.arcCount)} explanation={`${headline.characterCount} characters, ${headline.activeArcCount} active.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`Across ${headline.taggedSectionCount} of ${headline.sectionCount} parts.`} />
        <StatCard name="Parts carrying a beat" value={wave17Share(headline.coverage)} explanation="Share of this piece's parts with any arc beat." />
        <StatCard name="Arcs landed" value={String(headline.landedArcCount)} explanation="Marked completed by you, never judged here." />
      </div>
      <PercentBar percent={headline.coverage * 100} label={`Parts carrying a beat: ${wave17Share(headline.coverage)}`} />
      {arcs.length === 0 && (
        <p className="vp-tools-note">
          No arcs declared yet. Declare one above; beats can stay
          sparse, and an arc declared in two lines may be fully intended.
        </p>
      )}
      {analysis.tracks.map((track) => {
        const shape = arcShapeById(track.shape);
        const arcBeats = beats.filter((beat) => beat.arcId === track.arcId);
        return (
          <div key={track.arcId} className="vp-tools-card">
            <h4 className="vp-tools-card__title">
              {track.name}{track.characterName ? ` — ${track.characterName}` : ""}
            </h4>
            <p className="vp-tools-card__text">
              {ARC_KIND_DEFS.find((def) => def.id === track.kind)?.name} ·{" "}
              {ARC_STATUS_DEFS.find((def) => def.id === track.status)?.name} ·{" "}
              shape: {shape?.name ?? track.shape}
            </p>
            {shape && <p className="vp-tools-card__text">{shape.description}</p>}
            <p className="vp-tools-card__text">
              Declared: {track.declaredPresent.length > 0
                ? track.declaredPresent.map((field) => ARC_DECLARED_LABELS[field] ?? field).join(", ")
                : "nothing yet"}
              {track.declaredMissing.length > 0
                ? `. Not declared: ${track.declaredMissing.map((field) => ARC_DECLARED_LABELS[field] ?? field).join(", ")} — a checklist, not a grade.`
                : "."}
            </p>
            <p className="vp-tools-card__text">
              {track.beatCount} beats in {track.sectionIds.length} parts
              {track.firstSectionId ? `, first in ${track.firstSectionId}` : ""}
              {track.lastSectionId && track.lastSectionId !== track.firstSectionId
                ? `, last in ${track.lastSectionId}` : ""}
              ; longest gap {track.longestGap} parts, {track.returns.length}{" "}
              returns after an absence.
            </p>
            {track.positionedBeats > 0 ? (
              <p className="vp-tools-card__text">
                Position {formatNumber(track.firstPosition)} →{" "}
                {formatNumber(track.lastPosition)} (net{" "}
                {track.netChange !== null && track.netChange > 0 ? "+" : ""}
                {formatNumber(track.netChange)}), range{" "}
                {formatNumber(track.minPosition)}–{formatNumber(track.maxPosition)},{" "}
                {track.directionChanges} direction changes, distance to the
                declared end {formatNumber(track.distanceToDeclaredEnd)}.
              </p>
            ) : (
              <p className="vp-tools-card__text">
                No positioned beats yet, so there is no trajectory to
                describe. Add a position when you tag a beat.
              </p>
            )}
            {track.pressureBeats > 0 && (
              <p className="vp-tools-card__text">
                Pressure averages {formatNumber(track.meanPressure)}, peaks{" "}
                {formatNumber(track.peakPressure)}
                {track.peakPressureSectionId ? ` in ${track.peakPressureSectionId}` : ""}.
              </p>
            )}
            <Wave17Chips
              label="Stages tagged"
              items={track.stageMix.map((entry) =>
                `${ARC_STAGE_DEFS.find((def) => def.id === entry.id)?.name ?? entry.id} ×${entry.beats}`)}
              emptyText="no beats tagged yet."
            />
            <Wave17Chips
              label="Movement tagged"
              items={track.movementMix.map((entry) =>
                `${ARC_MOVEMENT_DEFS.find((def) => def.id === entry.id)?.name ?? entry.id} ×${entry.beats}`)}
              emptyText="no beats tagged yet."
            />
            {arcBeats.length > 0 && (
              <ul className="vp-tools-list">
                {arcBeats.map((beat) => (
                  <li key={`${beat.arcId}-${beat.sectionId}`} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">{beat.sectionId}</span>
                      <span className="vp-tools-row__text">
                        {ARC_STAGE_DEFS.find((def) => def.id === beat.stage)?.name} ·{" "}
                        {ARC_MOVEMENT_DEFS.find((def) => def.id === beat.movement)?.name} ·{" "}
                        {ARC_AGENCY_DEFS.find((def) => def.id === beat.agency)?.name}
                        {beat.position !== null ? ` · position ${beat.position}` : " · no position"}
                        {beat.pressure !== null ? ` · pressure ${beat.pressure}` : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-label={`Remove beat in ${beat.sectionId}`}
                      onClick={() => setBeats((current) =>
                        removeArcBeat(current, beat.arcId, beat.sectionId))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="vp-tools-actions">
              <button
                type="button"
                className="vp-tools-button"
                aria-label={`Remove arc ${track.name}`}
                onClick={() => {
                  setArcs((current) => removeCharacterArc(current, track.arcId));
                  setBeats((current) => current.filter((beat) => beat.arcId !== track.arcId));
                }}
              >
                Remove arc
              </button>
            </div>
          </div>
        );
      })}
      {analysis.cooccurrences.length > 0 && (
        <ul className="vp-tools-list">
          {analysis.cooccurrences.slice(0, WAVE17_ROW_CAP).map((pair) => (
            <li key={`${pair.arcIdA}-${pair.arcIdB}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {arcById.get(pair.arcIdA)?.name ?? pair.arcIdA} with{" "}
                  {arcById.get(pair.arcIdB)?.name ?? pair.arcIdB}
                </span>
                <span className="vp-tools-row__text">
                  Share {pair.sharedSections} parts ({wave17Share(pair.jaccard)}{" "}
                  overlap of their tagged parts).
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {analysis.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
    </section>
  );
}

/* ---------------- Character depth (characterDepth) ---------------- */

function CharacterSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(() => documentParts(props.documentText), [props.documentText]);
  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id,
      title: part.label,
      chapterId: "",
      kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const [profiles, setProfiles] = useState<CharacterProfile[]>([]);
  const [traits, setTraits] = useState<CharacterTrait[]>([]);
  const [bonds, setBonds] = useState<CharacterBond[]>([]);
  const [appearances, setAppearances] = useState<CharacterAppearance[]>([]);
  const counter = useRef(0);
  const [status, setStatus] = useState("");

  const [name, setName] = useState("");
  const [aliases, setAliases] = useState("");
  const [role, setRole] = useState<CharacterRole>("unspecified");
  const [profileStatus, setProfileStatus] = useState<CharacterStatus>("active");
  const [facets, setFacets] = useState<Record<CharacterFacetId, string>>(
    () => Object.fromEntries(
      CHARACTER_FACET_DEFS.map((def) => [def.id, ""]),
    ) as Record<CharacterFacetId, string>,
  );

  const [traitCharacterId, setTraitCharacterId] = useState("");
  const [traitLabel, setTraitLabel] = useState("");
  const [traitDimension, setTraitDimension] =
    useState<CharacterTraitDimension>("unspecified");
  const [traitPolarity, setTraitPolarity] =
    useState<CharacterTraitPolarity>("unspecified");
  const [traitIntensity, setTraitIntensity] = useState("");
  const [tensionWithId, setTensionWithId] = useState("");

  const [bondFromId, setBondFromId] = useState("");
  const [bondToId, setBondToId] = useState("");
  const [bondKind, setBondKind] = useState<CharacterBondKind>("unspecified");
  const [bondLabel, setBondLabel] = useState("");
  const [bondWarmth, setBondWarmth] = useState("");
  const [bondPower, setBondPower] = useState("");
  const [bondHidden, setBondHidden] = useState(false);

  const [appCharacterId, setAppCharacterId] = useState("");
  const [appSectionId, setAppSectionId] = useState("");
  const [presence, setPresence] = useState<CharacterPresenceMode>("on-page");
  const [sceneFunction, setSceneFunction] =
    useState<CharacterSceneFunction>("unspecified");
  const [prominence, setProminence] = useState<"1" | "2" | "3">("2");
  const [interiority, setInteriority] = useState("");
  const [revealedFacets, setRevealedFacets] = useState<CharacterFacetId[]>([]);
  const [shownTraitIds, setShownTraitIds] = useState<string[]>([]);

  const report = useMemo(
    () => buildCharacterDepthReport({
      profiles, traits, bonds, appearances, sections,
    }),
    [profiles, traits, bonds, appearances, sections],
  );
  const { headline, analysis } = report;
  const nameOf = (id: string): string =>
    profiles.find((profile) => profile.id === id)?.name ?? id;
  const traitOwnerId = traitCharacterId || profiles[0]?.id || "";
  const ownerTraits = traits.filter((trait) => trait.characterId === traitOwnerId);
  const appOwnerId = appCharacterId || profiles[0]?.id || "";
  const appOwnerTraits = traits.filter((trait) => trait.characterId === appOwnerId);
  const roleDef = CHARACTER_ROLE_DEFS.find((def) => def.id === role);
  const presenceDef = CHARACTER_PRESENCE_DEFS.find((def) => def.id === presence);

  const addProfile = () => {
    if (name.trim() === "") {
      setStatus("Name the character first — an unnamed profile cannot be told apart later.");
      return;
    }
    counter.current += 1;
    const profile: CharacterProfile = {
      id: `character-${counter.current}`,
      codexId: "",
      name: name.trim(),
      aliases: wave17Words(aliases),
      role,
      status: profileStatus,
      facets: { ...facets },
      colorToken: "",
      linkedArcIds: [],
      createdAt: 0,
      updatedAt: 0,
    };
    setProfiles((current) => upsertCharacterProfile(current, profile).profiles);
    setTraitCharacterId(profile.id);
    setAppCharacterId(profile.id);
    if (bondFromId === "") setBondFromId(profile.id);
    setName("");
    setAliases("");
    setFacets(Object.fromEntries(
      CHARACTER_FACET_DEFS.map((def) => [def.id, ""]),
    ) as Record<CharacterFacetId, string>);
    setStatus(`“${profile.name}” declared for this visit. Add traits, bonds, and appearances below.`);
  };

  const addTrait = () => {
    if (traitOwnerId === "" || traitLabel.trim() === "") {
      setStatus("Declare a character and name the trait first.");
      return;
    }
    counter.current += 1;
    const trait: CharacterTrait = {
      id: `trait-${counter.current}`,
      characterId: traitOwnerId,
      label: traitLabel.trim(),
      dimension: traitDimension,
      polarity: traitPolarity,
      intensity: wave18Num(traitIntensity) ?? null,
      tensionWithId,
      note: "",
      updatedAt: 0,
    };
    setTraits((current) => upsertCharacterTrait(current, trait).traits);
    setTraitLabel("");
    setTensionWithId("");
    setStatus(`Trait “${trait.label}” declared for ${nameOf(traitOwnerId)}.`);
  };

  const addBond = () => {
    const fromId = bondFromId || profiles[0]?.id || "";
    const toId = bondToId || profiles.find((p) => p.id !== fromId)?.id || "";
    if (fromId === "" || toId === "" || fromId === toId) {
      setStatus("A bond needs two different declared characters.");
      return;
    }
    counter.current += 1;
    const bond: CharacterBond = {
      id: `bond-${counter.current}`,
      fromId,
      toId,
      kind: bondKind,
      label: bondLabel.trim(),
      warmth: wave18Num(bondWarmth) ?? null,
      power: wave18Num(bondPower) ?? null,
      hidden: bondHidden,
      note: "",
      updatedAt: 0,
    };
    setBonds((current) => upsertCharacterBond(current, bond).bonds);
    setStatus(
      `Bond declared from ${nameOf(fromId)} toward ${nameOf(toId)}. ` +
      "The reverse direction is its own declaration.",
    );
  };

  const addAppearance = () => {
    const sectionId = appSectionId || sections[0]?.id || "";
    if (appOwnerId === "" || sectionId === "") {
      setStatus("Declare a character and make sure this piece has parts first.");
      return;
    }
    const appearance: CharacterAppearance = {
      characterId: appOwnerId,
      sectionId,
      presence,
      sceneFunction,
      interiority: wave18Num(interiority) ?? null,
      prominence: Number(prominence) as CharacterProminence,
      shownTraitIds: shownTraitIds.filter((id) =>
        appOwnerTraits.some((trait) => trait.id === id)),
      revealedFacets,
      note: "",
      evidence: "",
      updatedAt: 0,
    };
    setAppearances((current) =>
      upsertCharacterAppearance(current, appearance).appearances);
    setStatus(
      `${nameOf(appOwnerId)} tagged in ${sectionId}. Tagging the same ` +
      "character in the same part replaces that tag.",
    );
  };

  const toggleInList = <T,>(list: T[], item: T): T[] =>
    list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];

  return (
    <section className="vp-tools-stack vp-tools-wave18-section" aria-label="Character depth">
      <SectionHeading
        title="Character depth: who they are, where they show"
        explanation="Declare facets, traits, and bonds; tag appearances part by part."
      />
      <p className="vp-tools-note">
        This sheet receives no saved cast, so declarations live for
        this visit only and nothing is saved. Presence is your tag,
        never a name search: being talked about is not being in the
        room, and an absence is a shape, never an inconsistency. A
        walk-on with one facet and a lead with thirteen are both
        legitimate; blank facets may be the design.
      </p>
      <p className="vp-tools-note">
        Parts in this piece: {sections.length === 0
          ? "none yet — write some text or add headers like [Chapter 2]."
          : sections.map((section) => section.id).join(" · ")}
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="Declare a character"
        explanation="Only the name is required; facets are your checklist."
      />
      <Wave17TextField
        id="vp-tools-character-name"
        label="Character name"
        value={name}
        placeholder="For example “Mara”"
        onChange={setName}
      />
      <Wave17TextField
        id="vp-tools-character-aliases"
        label="Other names you use (comma-separated, optional)"
        value={aliases}
        placeholder="Kept as your words, not searched in the text"
        onChange={setAliases}
      />
      <Wave17Select
        id="vp-tools-character-role"
        label="Role in the cast"
        value={role}
        options={CHARACTER_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))}
        onChange={setRole}
      />
      {roleDef && <p className="vp-tools-note">{roleDef.description}</p>}
      <Wave17Select
        id="vp-tools-character-status"
        label="Status as a piece of work"
        value={profileStatus}
        options={CHARACTER_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))}
        onChange={setProfileStatus}
      />
      {CHARACTER_FACET_DEFS.map((def) => (
        <Wave17TextField
          key={def.id}
          id={`vp-tools-character-facet-${def.id}`}
          label={`${def.name} (optional)`}
          value={facets[def.id]}
          placeholder={def.prompt}
          onChange={(value) => setFacets((current) => ({ ...current, [def.id]: value }))}
        />
      ))}
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addProfile}>
        Declare this character for this visit
      </button>

      {profiles.length > 0 && (
        <>
          <SectionHeading
            title="Add a trait"
            explanation="Dimension, how it cuts, and any trait it pulls against."
          />
          <Wave17Select
            id="vp-tools-trait-character"
            label="Character"
            value={traitOwnerId}
            options={profiles.map((profile) => ({ value: profile.id, label: profile.name }))}
            onChange={setTraitCharacterId}
          />
          <Wave17TextField
            id="vp-tools-trait-label"
            label="Trait, in your words"
            value={traitLabel}
            placeholder="For example “stubborn” or “perfect pitch”"
            onChange={setTraitLabel}
          />
          <Wave17Select
            id="vp-tools-trait-dimension"
            label="Kind of trait"
            value={traitDimension}
            options={CHARACTER_TRAIT_DIMENSION_DEFS.map((def) => ({ value: def.id, label: def.name }))}
            onChange={setTraitDimension}
          />
          <Wave17Select
            id="vp-tools-trait-polarity"
            label="How it cuts"
            value={traitPolarity}
            options={CHARACTER_TRAIT_POLARITY_DEFS.map((def) => ({ value: def.id, label: def.name }))}
            onChange={setTraitPolarity}
          />
          <Wave17TextField
            id="vp-tools-trait-intensity"
            label="Intensity, 1 hint to 5 defining (optional)"
            value={traitIntensity}
            placeholder="Blank stays untagged"
            type="number"
            onChange={setTraitIntensity}
          />
          {ownerTraits.length > 0 && (
            <Wave17Select
              id="vp-tools-trait-tension"
              label="Pulls against (optional)"
              value={tensionWithId}
              options={[
                { value: "", label: "No declared tension" },
                ...ownerTraits.map((trait) => ({ value: trait.id, label: trait.label })),
              ]}
              onChange={setTensionWithId}
            />
          )}
          <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addTrait}>
            Add this trait
          </button>
        </>
      )}

      {profiles.length > 1 && (
        <>
          <SectionHeading
            title="Declare a bond"
            explanation="A tie from one side; warmth and power only where you tag them."
          />
          <Wave17Select
            id="vp-tools-bond-from"
            label="From"
            value={bondFromId || profiles[0].id}
            options={profiles.map((profile) => ({ value: profile.id, label: profile.name }))}
            onChange={setBondFromId}
          />
          <Wave17Select
            id="vp-tools-bond-to"
            label="Toward"
            value={bondToId || profiles.find((p) => p.id !== (bondFromId || profiles[0].id))?.id || profiles[1].id}
            options={profiles.map((profile) => ({ value: profile.id, label: profile.name }))}
            onChange={setBondToId}
          />
          <Wave17Select
            id="vp-tools-bond-kind"
            label="Kind of tie, from the first side"
            value={bondKind}
            options={CHARACTER_BOND_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))}
            onChange={setBondKind}
          />
          <Wave17TextField
            id="vp-tools-bond-label"
            label="Your name for the tie (optional)"
            value={bondLabel}
            placeholder="For example “sisters in all but blood”"
            onChange={setBondLabel}
          />
          <Wave17TextField
            id="vp-tools-bond-warmth"
            label="Warmth, −5 cold to +5 warm (optional)"
            value={bondWarmth}
            placeholder="As the first side feels it"
            type="number"
            onChange={setBondWarmth}
          />
          <Wave17TextField
            id="vp-tools-bond-power"
            label="Power, −5 they hold it to +5 I hold it (optional)"
            value={bondPower}
            placeholder="Blank stays untagged, never inferred"
            type="number"
            onChange={setBondPower}
          />
          {wave18Toggle({
            label: "The tie itself is hidden in the story",
            text: "Recorded as declared; nothing is inferred from it.",
            pressed: bondHidden,
            onToggle: () => setBondHidden((value) => !value),
          })}
          <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBond}>
            Declare this bond
          </button>
        </>
      )}

      {profiles.length > 0 && sections.length > 0 && (
        <>
          <SectionHeading
            title="Tag an appearance"
            explanation="One tag per character per part: presence and function."
          />
          <Wave17Select
            id="vp-tools-appearance-character"
            label="Character"
            value={appOwnerId}
            options={profiles.map((profile) => ({ value: profile.id, label: profile.name }))}
            onChange={setAppCharacterId}
          />
          <Wave17Select
            id="vp-tools-appearance-section"
            label="Part of this piece"
            value={appSectionId || sections[0].id}
            options={sections.map((section) => ({ value: section.id, label: section.id }))}
            onChange={setAppSectionId}
          />
          <Wave17Select
            id="vp-tools-appearance-presence"
            label="How they are present"
            value={presence}
            options={CHARACTER_PRESENCE_DEFS.map((def) => ({ value: def.id, label: def.name }))}
            onChange={setPresence}
          />
          {presenceDef && <p className="vp-tools-note">{presenceDef.description}</p>}
          <Wave17Select
            id="vp-tools-appearance-function"
            label="What they do for this part"
            value={sceneFunction}
            options={CHARACTER_SCENE_FUNCTION_DEFS.map((def) => ({ value: def.id, label: def.name }))}
            onChange={setSceneFunction}
          />
          <Wave17Select
            id="vp-tools-appearance-prominence"
            label="Prominence in this part"
            value={prominence}
            options={CHARACTER_PROMINENCE_DEFS.map((def) => ({
              value: String(def.value) as "1" | "2" | "3",
              label: `${def.value} — ${def.name.toLowerCase()}`,
            }))}
            onChange={setProminence}
          />
          <Wave17TextField
            id="vp-tools-appearance-interiority"
            label="Interiority, 0 surface to 3 deep inside (optional)"
            value={interiority}
            placeholder="Blank stays untagged"
            type="number"
            onChange={setInteriority}
          />
          <div className="vp-tools-field">
            <span className="vp-tools-label">Facets revealed or exercised here</span>
            <div className="vp-tools-choices" role="group" aria-label="Facets revealed here">
              {CHARACTER_FACET_DEFS.map((def) => (
                <button
                  key={def.id}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={revealedFacets.includes(def.id)}
                  onClick={() => setRevealedFacets((current) => toggleInList(current, def.id))}
                >
                  <span className="vp-tools-choice__name">{def.name}</span>
                  <span className="vp-tools-choice__text">{def.prompt}</span>
                </button>
              ))}
            </div>
          </div>
          {appOwnerTraits.length > 0 && (
            <div className="vp-tools-field">
              <span className="vp-tools-label">Traits shown here</span>
              <div className="vp-tools-choices" role="group" aria-label="Traits shown here">
                {appOwnerTraits.map((trait) => (
                  <button
                    key={trait.id}
                    type="button"
                    className="vp-tools-choice"
                    aria-pressed={shownTraitIds.includes(trait.id)}
                    onClick={() => setShownTraitIds((current) => toggleInList(current, trait.id))}
                  >
                    <span className="vp-tools-choice__name">{trait.label}</span>
                    <span className="vp-tools-choice__text">
                      {CHARACTER_TRAIT_DIMENSION_DEFS.find((def) => def.id === trait.dimension)?.name}
                      {" · "}
                      {CHARACTER_TRAIT_POLARITY_DEFS.find((def) => def.id === trait.polarity)?.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addAppearance}>
            Tag this appearance
          </button>
        </>
      )}

      <SectionHeading
        title="Cast reading"
        explanation="Spread, presence, traits shown, bonds, and company, as tagged."
      />
      <div className="vp-tools-stats">
        <StatCard name="Characters declared" value={String(headline.characterCount)} explanation={`${headline.activeCharacterCount} active, ${headline.appearingCharacterCount} appearing.`} />
        <StatCard name="Appearances tagged" value={String(headline.appearanceCount)} explanation={`Across ${headline.taggedSectionCount} of ${headline.sectionCount} parts.`} />
        <StatCard name="Parts carrying a tag" value={wave17Share(headline.sectionCoverageShare)} explanation="Share of parts with any appearance tag." />
        <StatCard name="Traits and bonds" value={`${headline.traitCount} / ${headline.bondCount}`} explanation={`${headline.mutualBondPairCount} mutual bond pairs.`} />
      </div>
      <PercentBar
        percent={headline.sectionCoverageShare * 100}
        label={`Parts carrying a tag: ${wave17Share(headline.sectionCoverageShare)}`}
      />
      {profiles.length === 0 && (
        <p className="vp-tools-note">
          No characters declared yet. Declare one above; a profile
          in two lines may be fully intended.
        </p>
      )}
      {headline.topCharacterId && (
        <p className="vp-tools-note">
          Most-tagged character: {nameOf(headline.topCharacterId)} (
          {wave17Share(headline.topShare)} of appearance tags). The
          spread behaves like {formatNumber(headline.effectiveCharacterCount)}{" "}
          evenly-tagged characters — a shape, not a target.
        </p>
      )}
      <Wave17Chips
        label="Roles declared"
        items={analysis.roleTable.filter((row) => row.count > 0).map((row) =>
          `${CHARACTER_ROLE_DEFS.find((def) => def.id === row.id)?.name ?? row.id} ×${row.count}`)}
        emptyText="no characters declared yet."
      />
      <Wave17Chips
        label="Presence tagged"
        items={analysis.presenceTable.filter((row) => row.count > 0).map((row) =>
          `${CHARACTER_PRESENCE_DEFS.find((def) => def.id === row.id)?.name ?? row.id} ×${row.count}`)}
        emptyText="no appearances tagged yet."
      />
      <Wave17Chips
        label="Facets declared across the cast"
        items={analysis.facetDeclarationTable.map((row) =>
          `${characterFacetById(row.facetId)?.name ?? row.facetId} ×${row.declaredBy}`)}
        emptyText="no characters declared yet."
      />
      {analysis.isolatedCharacterIds.length > 0 && (
        <p className="vp-tools-note">
          No bonds and never directly present with anyone:{" "}
          {analysis.isolatedCharacterIds.map(nameOf).join(", ")}.
        </p>
      )}
      {analysis.indirectOnlyIds.length > 0 && (
        <p className="vp-tools-note">
          Tagged but never in the room — talked about, remembered,
          or written: {analysis.indirectOnlyIds.map(nameOf).join(", ")}.
        </p>
      )}
      {analysis.neverAppearingIds.length > 0 && (
        <p className="vp-tools-note">
          Declared but not yet tagged in any part:{" "}
          {analysis.neverAppearingIds.map(nameOf).join(", ")}.
        </p>
      )}

      {analysis.tracks.map((track) => {
        const ownTraits = traits.filter((trait) => trait.characterId === track.characterId);
        const ownAppearances = appearances.filter(
          (item) => item.characterId === track.characterId);
        const ownBonds = bonds.filter(
          (bond) => bond.fromId === track.characterId || bond.toId === track.characterId);
        return (
          <div key={track.characterId} className="vp-tools-card">
            <h4 className="vp-tools-card__title">{track.name}</h4>
            <p className="vp-tools-card__text">
              {CHARACTER_ROLE_DEFS.find((def) => def.id === track.role)?.name} ·{" "}
              {CHARACTER_STATUS_DEFS.find((def) => def.id === track.status)?.name} ·{" "}
              {track.declaredFacets.length} of 13 facets declared
              {track.undeclaredFacets.length > 0
                ? `; blank: ${track.undeclaredFacets.map((id) => characterFacetById(id)?.name ?? id).join(", ")}`
                : ""}.
            </p>
            <PercentBar
              percent={track.facetCompleteness * 100}
              label={`${track.name} facets declared: ${wave17Share(track.facetCompleteness)}`}
            />
            <p className="vp-tools-card__text">
              {track.traitCount} traits
              {track.doubleEdgedCount > 0 ? `, ${track.doubleEdgedCount} double-edged` : ""}
              {track.traitEvidenceShare !== null
                ? `; ${wave17Share(track.traitEvidenceShare)} shown on the page as tagged`
                : ""}
              {track.unevidencedTraitIds.length > 0
                ? `; never shown: ${track.unevidencedTraitIds.map((id) => ownTraits.find((t) => t.id === id)?.label ?? id).join(", ")}`
                : ""}.
            </p>
            {track.contradictionPairs.length > 0 && (
              <p className="vp-tools-card__text">
                Contradictions held as structure:{" "}
                {track.contradictionPairs.map((pair) =>
                  `${pair.labels[0]} against ${pair.labels[1]}`).join("; ")}.
              </p>
            )}
            <p className="vp-tools-card__text">
              {track.appearanceCount} appearances
              {track.appearanceCount > 0
                ? `, ${wave17Share(track.directShare)} directly present, ` +
                  `${track.povCount} point-of-view, spread over ` +
                  `${track.spreadSections} parts, longest absence ` +
                  `${track.longestInternalAbsence ?? "not measured"}, ` +
                  `${track.returns.length} returns`
                : " tagged yet"}
              {track.meanInteriority !== null
                ? `; mean interiority ${formatNumber(track.meanInteriority)} of 3`
                : ""}
              {track.wordShare !== null
                ? `; tagged parts carry ${wave17Share(track.wordShare)} of the words`
                : ""}.
            </p>
            {track.declaredUnrevealedFacets.length > 0 && (
              <p className="vp-tools-card__text">
                Declared, never revealed as tagged:{" "}
                {track.declaredUnrevealedFacets.map((id) => characterFacetById(id)?.name ?? id).join(", ")}.
              </p>
            )}
            {track.revealedUndeclaredFacets.length > 0 && (
              <p className="vp-tools-card__text">
                Revealed on the page, not yet declared:{" "}
                {track.revealedUndeclaredFacets.map((id) => characterFacetById(id)?.name ?? id).join(", ")}.
              </p>
            )}
            <p className="vp-tools-card__text">
              Bonds: {track.bondOutCount} declared outward, {track.bondInCount}{" "}
              inward, {track.oneWayBondCount} one-way
              {track.meanWarmthGiven !== null
                ? `; mean warmth given ${formatNumber(track.meanWarmthGiven)}`
                : ""}
              {track.meanWarmthReceived !== null
                ? `, received ${formatNumber(track.meanWarmthReceived)}`
                : ""}.
            </p>
            {track.coStars.length > 0 && (
              <Wave17Chips
                label="Directly present with"
                items={track.coStars.map((star) =>
                  `${nameOf(star.characterId)} ×${star.sharedSections} parts`)}
                emptyText="never directly present with anyone yet."
              />
            )}
            {ownTraits.length > 0 && (
              <ul className="vp-tools-list">
                {ownTraits.map((trait) => (
                  <li key={trait.id} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">{trait.label}</span>
                      <span className="vp-tools-row__text">
                        {CHARACTER_TRAIT_DIMENSION_DEFS.find((def) => def.id === trait.dimension)?.name}
                        {" · "}
                        {CHARACTER_TRAIT_POLARITY_DEFS.find((def) => def.id === trait.polarity)?.name}
                        {trait.intensity !== null ? ` · intensity ${trait.intensity} of 5` : ""}
                        {track.evidencedTraitIds.includes(trait.id) ? " · shown" : " · not shown yet"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-label={`Remove trait ${trait.label}`}
                      onClick={() => setTraits((current) => removeCharacterTrait(current, trait.id))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {ownAppearances.length > 0 && (
              <ul className="vp-tools-list">
                {ownAppearances.map((item) => (
                  <li key={`${item.characterId}-${item.sectionId}`} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">{item.sectionId}</span>
                      <span className="vp-tools-row__text">
                        {CHARACTER_PRESENCE_DEFS.find((def) => def.id === item.presence)?.name}
                        {" · "}
                        {CHARACTER_SCENE_FUNCTION_DEFS.find((def) => def.id === item.sceneFunction)?.name}
                        {` · prominence ${item.prominence}`}
                        {item.interiority !== null ? ` · interiority ${item.interiority}` : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-label={`Remove ${track.name} tag in ${item.sectionId}`}
                      onClick={() => setAppearances((current) =>
                        removeCharacterAppearance(current, item.characterId, item.sectionId))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {ownBonds.length > 0 && (
              <ul className="vp-tools-list">
                {ownBonds.map((bond) => (
                  <li key={bond.id} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {nameOf(bond.fromId)} → {nameOf(bond.toId)}
                      </span>
                      <span className="vp-tools-row__text">
                        {CHARACTER_BOND_KIND_DEFS.find((def) => def.id === bond.kind)?.name}
                        {bond.label ? ` · “${bond.label}”` : ""}
                        {bond.warmth !== null ? ` · warmth ${bond.warmth}` : ""}
                        {bond.power !== null ? ` · power ${bond.power}` : ""}
                        {bond.hidden ? " · hidden tie" : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-label={`Remove bond from ${nameOf(bond.fromId)} to ${nameOf(bond.toId)}`}
                      onClick={() => setBonds((current) => removeCharacterBond(current, bond.id))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="vp-tools-actions">
              <button
                type="button"
                className="vp-tools-button"
                aria-label={`Remove character ${track.name}`}
                onClick={() => {
                  setProfiles((current) => removeCharacterProfile(current, track.characterId));
                  setTraits((current) => current.filter((t) => t.characterId !== track.characterId));
                  setBonds((current) => current.filter(
                    (b) => b.fromId !== track.characterId && b.toId !== track.characterId));
                  setAppearances((current) => current.filter(
                    (a) => a.characterId !== track.characterId));
                }}
              >
                Remove character
              </button>
            </div>
          </div>
        );
      })}

      {analysis.coAppearancePairs.length > 0 && (
        <>
          <SectionHeading
            title="Together in the room"
            explanation="Pairs directly present in the same parts, as tagged."
          />
          <ul className="vp-tools-list">
            {analysis.coAppearancePairs.slice(0, WAVE18_ROW_CAP).map((pair) => (
              <li key={`${pair.aId}-${pair.bId}`} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {nameOf(pair.aId)} with {nameOf(pair.bId)}
                  </span>
                  <span className="vp-tools-row__text">
                    Share {pair.sharedSections} parts ({wave17Share(pair.jaccard)}{" "}
                    overlap of their direct-presence parts).
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {analysis.bondPairs.length > 0 && (
        <>
          <SectionHeading
            title="Bond pairs"
            explanation="Both directions side by side; gaps are shapes, not errors."
          />
          <ul className="vp-tools-list">
            {analysis.bondPairs.slice(0, WAVE18_ROW_CAP).map((pair) => (
              <li key={`${pair.aId}-${pair.bId}`} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {nameOf(pair.aId)} and {nameOf(pair.bId)}
                  </span>
                  <span className="vp-tools-row__text">
                    {pair.mutual ? "Declared both ways" : "Declared one way"}
                    {pair.warmthGap !== null
                      ? `; warmth gap ${formatNumber(pair.warmthGap)}${pair.warmthAsymmetric ? " (asymmetric at the stated gap)" : ""}`
                      : ""}
                    {pair.powerMirrorResidual !== null
                      ? `; power mirror ${formatNumber(pair.powerMirrorResidual)} (near zero, both sides agree)`
                      : ""}
                    {pair.hiddenEitherDirection ? "; hidden in at least one direction" : ""}.
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
    </section>
  );
}

/* ---------------- Conflict depth (conflictDepth) ---------------- */

function conflictDefName(
  defs: readonly { id: string; name: string }[],
  id: string,
): string {
  return defs.find((def) => def.id === id)?.name ?? id;
}

function ConflictSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [conflicts, setConflicts] = useState<StoryConflict[]>([]);
  const [beats, setBeats] = useState<ConflictBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ConflictKind>("interpersonal");
  const [scale, setScale] = useState<ConflictScale>("relational");
  const [statusKind, setStatusKind] = useState<ConflictStatus>("active");
  const [sideALabel, setSideALabel] = useState("");
  const [sideAWant, setSideAWant] = useState("");
  const [sideAParties, setSideAParties] = useState("");
  const [sideBLabel, setSideBLabel] = useState("");
  const [sideBWant, setSideBWant] = useState("");
  const [sideBParties, setSideBParties] = useState("");
  const [stakes, setStakes] = useState("");
  const [question, setQuestion] = useState("");
  const [costOfLosing, setCostOfLosing] = useState("");
  const [beatConflict, setBeatConflict] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [phase, setPhase] = useState<ConflictPhase>("seeded");
  const [move, setMove] = useState<ConflictMove>("demand");
  const [advantage, setAdvantage] = useState<ConflictAdvantage>("even");
  const [prominence, setProminence] = useState<string>("2");
  const [intensity, setIntensity] = useState("");
  const [cost, setCost] = useState<string>("");
  const [irreversible, setIrreversible] = useState(false);
  const [beatNote, setBeatNote] = useState("");
  const [status, setStatus] = useState("");

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id,
      title: part.label,
      chapterId: "",
      kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildConflictDepthReport({ conflicts, beats, sections }),
    [conflicts, beats, sections],
  );
  const conflictName = (id: string): string =>
    conflicts.find((item) => item.id === id)?.name ?? id;
  const partLabel = (id: string): string =>
    parts.find((part) => part.id === id)?.label ?? id;

  const addConflict = () => {
    if (name.trim() === "") {
      setStatus("Name the opposition first, in your own words.");
      return;
    }
    const id = `conflict-${conflicts.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    setConflicts((current) => upsertStoryConflict(current, {
      id,
      name: name.trim(),
      kind,
      scale,
      status: statusKind,
      sideA: { label: sideALabel, want: sideAWant, characterIds: wave17Words(sideAParties) },
      sideB: { label: sideBLabel, want: sideBWant, characterIds: wave17Words(sideBParties) },
      stakes,
      question,
      costOfLosing,
    }).conflicts);
    setBeatConflict(id);
    setStatus(`“${name.trim()}” declared. Tag where it is live in the parts below.`);
    setName("");
  };

  const addBeat = () => {
    const conflictId = beatConflict || conflicts[0]?.id || "";
    const sectionId = beatPart || parts[0]?.id || "";
    if (conflictId === "" || sectionId === "") {
      setStatus("Declare a conflict and write at least one part first.");
      return;
    }
    setBeats((current) => upsertConflictBeat(current, {
      conflictId,
      sectionId,
      phase,
      move,
      advantage,
      prominence: Number(prominence) as ConflictProminence,
      intensity: wave18Num(intensity) ?? null,
      cost: cost === "" ? null : Number(cost),
      irreversible,
      note: beatNote,
    }).beats);
    setStatus(
      `Beat tagged: ${conflictName(conflictId)} in ${partLabel(sectionId)}, ` +
      `${conflictDefName(CONFLICT_PHASE_DEFS, phase).toLowerCase()}.`,
    );
  };

  const { headline, analysis } = report;
  return (
    <section className="vp-tools-stack vp-tools-wave19-section" aria-label="Conflict depth">
      <SectionHeading
        title="Conflicts: oppositions you declare"
        explanation="Two sides, their wants, and beats you tag where the pressure moves."
      />
      <p className="vp-tools-note">
        Nothing here is read from the text: an untagged part is
        untagged, however heated it reads, and intensity is your
        number or absent. What you declare here stays in this sheet
        until you close it, and the document is not changed.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="Declare a conflict"
        explanation="Name both sides and what each wants; blanks stay blank on purpose."
      />
      <Wave17TextField id="vp-tools-conflict-name" label="Conflict name" value={name} placeholder="For example “Mara versus the harbour board”" onChange={setName} />
      <Wave17Select id="vp-tools-conflict-kind" label="Kind of opposition" value={kind} options={CONFLICT_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKind} />
      <Wave17Select id="vp-tools-conflict-scale" label="Scale" value={scale} options={CONFLICT_SCALE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setScale} />
      <Wave17Select id="vp-tools-conflict-status" label="Status as you declare it" value={statusKind} options={CONFLICT_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusKind} />
      <Wave17TextField id="vp-tools-conflict-side-a" label="Side A" value={sideALabel} placeholder="Who or what stands on this side" onChange={setSideALabel} />
      <Wave17TextField id="vp-tools-conflict-want-a" label="What side A wants" value={sideAWant} placeholder="In your words" onChange={setSideAWant} />
      <Wave17TextField id="vp-tools-conflict-parties-a" label="Side A parties (comma-separated, optional)" value={sideAParties} placeholder="Names you use for them" onChange={setSideAParties} />
      <Wave17TextField id="vp-tools-conflict-side-b" label="Side B" value={sideBLabel} placeholder="The opposing side; may be the same party" onChange={setSideBLabel} />
      <Wave17TextField id="vp-tools-conflict-want-b" label="What side B wants" value={sideBWant} placeholder="In your words" onChange={setSideBWant} />
      <Wave17TextField id="vp-tools-conflict-parties-b" label="Side B parties (comma-separated, optional)" value={sideBParties} placeholder="Names you use for them" onChange={setSideBParties} />
      <Wave17TextField id="vp-tools-conflict-stakes" label="Stakes (optional)" value={stakes} placeholder="What rides on the outcome" onChange={setStakes} />
      <Wave17TextField id="vp-tools-conflict-question" label="Open question (optional)" value={question} placeholder="The question the opposition keeps asking" onChange={setQuestion} />
      <Wave17TextField id="vp-tools-conflict-cost-losing" label="Cost of losing (optional)" value={costOfLosing} placeholder="What losing would spend" onChange={setCostOfLosing} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addConflict}>
        Declare this conflict
      </button>

      {conflicts.length > 0 && (
        <ul className="vp-tools-list">
          {conflicts.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {conflictDefName(CONFLICT_KIND_DEFS, item.kind)} ·{" "}
                  {conflictDefName(CONFLICT_SCALE_DEFS, item.scale)} ·{" "}
                  {conflictDefName(CONFLICT_STATUS_DEFS, item.status)}
                  {item.sideA.label || item.sideB.label
                    ? ` · ${item.sideA.label || "side A"} versus ${item.sideB.label || "side B"}`
                    : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => {
                  setConflicts((current) => removeStoryConflict(current, item.id));
                  setBeats((current) => current.filter((beat) => beat.conflictId !== item.id));
                  setStatus(`“${item.name}” and its tagged beats were removed from this sheet.`);
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Tag a beat"
        explanation="Where one conflict is live in one part, and how it moves there."
      />
      {parts.length === 0 ? (
        <p className="vp-tools-note">
          No parts read yet. Headed sections or blank-line parts in
          the piece become the places beats can be tagged.
        </p>
      ) : (
        <>
          <Wave17Select
            id="vp-tools-conflict-beat-conflict"
            label="Conflict"
            value={beatConflict || conflicts[0]?.id || ""}
            options={conflicts.length > 0
              ? conflicts.map((item) => ({ value: item.id, label: item.name }))
              : [{ value: "", label: "Declare a conflict first" }]}
            onChange={setBeatConflict}
          />
          <Wave17Select
            id="vp-tools-conflict-beat-part"
            label="Part of the piece"
            value={beatPart || parts[0].id}
            options={parts.map((part) => ({ value: part.id, label: part.id }))}
            onChange={setBeatPart}
          />
          <Wave17Select id="vp-tools-conflict-phase" label="Phase in this part" value={phase} options={CONFLICT_PHASE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setPhase} />
          <Wave17Select id="vp-tools-conflict-move" label="Move made" value={move} options={CONFLICT_MOVE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setMove} />
          <Wave17Select id="vp-tools-conflict-advantage" label="Advantage afterwards" value={advantage} options={CONFLICT_ADVANTAGE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setAdvantage} />
          <Wave17Select
            id="vp-tools-conflict-prominence"
            label="Prominence in this part"
            value={prominence}
            options={CONFLICT_PROMINENCE_DEFS.map((def) => ({
              value: String(def.value),
              label: `${def.name} — ${def.description}`,
            }))}
            onChange={setProminence}
          />
          <Wave17TextField id="vp-tools-conflict-intensity" label="Intensity, your 0–10 number (optional)" value={intensity} placeholder="Leave blank when you do not state it" type="number" onChange={setIntensity} />
          <Wave17Select
            id="vp-tools-conflict-cost"
            label="Cost paid in this beat (optional)"
            value={cost}
            options={[
              { value: "", label: "Not stated" },
              ...CONFLICT_COST_DEFS.map((def) => ({
                value: String(def.value),
                label: `${def.name} — ${def.description}`,
              })),
            ]}
            onChange={setCost}
          />
          {wave18Toggle({
            label: "This beat cannot be undone",
            text: "Your declaration; the text is not checked for it.",
            pressed: irreversible,
            onToggle: () => setIrreversible((value) => !value),
          })}
          <Wave17TextField id="vp-tools-conflict-beat-note" label="Beat note (optional)" value={beatNote} placeholder="What moves here, in your words" onChange={setBeatNote} />
          <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>
            Tag this beat
          </button>
        </>
      )}

      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat) => (
            <li key={`${beat.conflictId}-${beat.sectionId}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {conflictName(beat.conflictId)} · {partLabel(beat.sectionId)}
                </span>
                <span className="vp-tools-row__text">
                  {conflictDefName(CONFLICT_PHASE_DEFS, beat.phase)} ·{" "}
                  {conflictDefName(CONFLICT_MOVE_DEFS, beat.move)} · advantage{" "}
                  {conflictDefName(CONFLICT_ADVANTAGE_DEFS, beat.advantage).toLowerCase()}
                  {beat.intensity !== null ? ` · intensity ${beat.intensity}` : ""}
                  {beat.note ? ` · ${beat.note}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => setBeats((current) =>
                  removeConflictBeat(current, beat.conflictId, beat.sectionId))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Conflicts declared" value={String(headline.conflictCount)} explanation={`${headline.activeConflictCount} declared active.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`Across ${headline.taggedSectionCount} of ${headline.sectionCount} parts.`} />
        <StatCard name="Part coverage" value={wave17Share(headline.coverage)} explanation="Share of parts carrying at least one tagged beat." />
        <StatCard name="Endings" value={`${headline.resolvedEndingCount} resolved`} explanation={`${headline.openAtEndCount} still open at the last tagged part.`} />
      </div>

      <Wave19Rows
        title="Conflict tracks"
        explanation="Presence shape, phases, advantage, and stated intensity per conflict."
        emptyText="Declare a conflict and tag beats to see its track here."
        rows={analysis.tracks.map((track) => ({
          name: track.name,
          text: `${track.beatCount} beats, ${track.presenceShape.replace(/-/g, " ")} presence, ` +
            `ends ${track.ending.replace(/-/g, " ")}` +
            (track.meanIntensity !== null
              ? `, stated intensity ${wave19NumText(track.minIntensity)}–${wave19NumText(track.maxIntensity)}`
              : ", no stated intensity") +
            (track.declaredMissing.length > 0
              ? `; not declared: ${track.declaredMissing.join(", ")}`
              : "") + ".",
        }))}
      />
      <Wave19Rows
        title="Load by part"
        explanation="How many conflicts each part carries, from your tags alone."
        emptyText="No beats tagged yet, so every part reads untagged."
        rows={analysis.sectionProfiles
          .filter((profile) => profile.beatCount > 0)
          .map((profile) => ({
            name: profile.title || profile.sectionId,
            text: `${profile.beatCount} beats from ${profile.conflictIds.length} conflicts` +
              (profile.meanIntensity !== null
                ? `, mean stated intensity ${formatNumber(profile.meanIntensity)}`
                : "") +
              (profile.irreversibleCount > 0
                ? `, ${profile.irreversibleCount} declared irreversible`
                : "") + ".",
          }))}
      />
      <Wave19Rows
        title="Conflicts sharing parts"
        explanation="Pairs tagged in the same parts, and how their spans relate."
        emptyText="No two conflicts share a tagged part yet."
        rows={analysis.cooccurrence.map((pair) => ({
          name: `${conflictName(pair.conflictAId)} + ${conflictName(pair.conflictBId)}`,
          text: `Share ${pair.sharedCount} parts (${pair.relation.replace(/-/g, " ")}).`,
        }))}
      />
      <Wave19Rows
        title="Parties across conflicts"
        explanation="Names you placed on sides, and the beats their conflicts carry."
        emptyText="Name parties on either side to see them gathered here."
        rows={analysis.parties.map((party) => ({
          name: party.characterId,
          text: `Side A in ${party.sideACount}, side B in ${party.sideBCount}, ` +
            `${party.beatCount} tagged beats across those conflicts.`,
        }))}
      />
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
    </section>
  );
}

/* ---------------- Setting depth (settingDepth) ---------------- */

function settingDefName(
  defs: readonly { id: string; name: string }[],
  id: string,
): string {
  return defs.find((def) => def.id === id)?.name ?? id;
}

const SETTING_DECLARED_LABELS: Record<string, string> = {
  layout: "layout",
  sensorySignature: "sensory signature",
  atmosphere: "atmosphere",
  history: "history",
  meaning: "meaning",
  constraints: "constraints",
};

function SettingSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [settings, setSettings] = useState<StorySetting[]>([]);
  const [visits, setVisits] = useState<SettingVisit[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<SettingKind>("interior");
  const [scale, setScale] = useState<SettingScale>("room");
  const [access, setAccess] = useState<SettingAccess>("private");
  const [statusKind, setStatusKind] = useState<SettingStatus>("active");
  const [parentId, setParentId] = useState("");
  const [region, setRegion] = useState("");
  const [era, setEra] = useState("");
  const [layout, setLayout] = useState("");
  const [sensory, setSensory] = useState("");
  const [atmosphere, setAtmosphere] = useState("");
  const [history, setHistory] = useState("");
  const [meaning, setMeaning] = useState("");
  const [constraints, setConstraints] = useState("");
  const [aliases, setAliases] = useState("");
  const [visitSetting, setVisitSetting] = useState("");
  const [visitPart, setVisitPart] = useState("");
  const [role, setRole] = useState<SettingRole>("home");
  const [mode, setMode] = useState<SettingMode>("present");
  const [timeOfDay, setTimeOfDay] = useState<SettingTime>("unspecified");
  const [season, setSeason] = useState<SettingSeason>("unspecified");
  const [weather, setWeather] = useState<SettingWeather>("unspecified");
  const [condition, setCondition] = useState<SettingCondition>("unspecified");
  const [prominence, setProminence] = useState<string>("2");
  const [agency, setAgency] = useState<string>("");
  const [senses, setSenses] = useState<SettingSense[]>([]);
  const [visitNote, setVisitNote] = useState("");
  const [evidence, setEvidence] = useState("");
  const [status, setStatus] = useState("");

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id,
      title: part.label,
      chapterId: "",
      kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildSettingDepthReport({ settings, visits, sections }),
    [settings, visits, sections],
  );
  const settingName = (id: string): string =>
    settings.find((item) => item.id === id)?.name ?? id;
  const partLabel = (id: string): string =>
    parts.find((part) => part.id === id)?.label ?? id;

  const addSetting = () => {
    if (name.trim() === "") {
      setStatus("Name the place first, in your own words.");
      return;
    }
    const id = `setting-${settings.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    setSettings((current) => upsertStorySetting(current, {
      id,
      name: name.trim(),
      kind,
      scale,
      access,
      status: statusKind,
      parentSettingId: parentId,
      region,
      era,
      layout,
      sensorySignature: sensory,
      atmosphere,
      history,
      meaning,
      constraints,
      aliases: wave17Words(aliases),
    }).settings);
    setVisitSetting(id);
    setStatus(`“${name.trim()}” declared. Tag where the piece visits it below.`);
    setName("");
  };

  const addVisit = () => {
    const settingId = visitSetting || settings[0]?.id || "";
    const sectionId = visitPart || parts[0]?.id || "";
    if (settingId === "" || sectionId === "") {
      setStatus("Declare a setting and write at least one part first.");
      return;
    }
    setVisits((current) => upsertSettingVisit(current, {
      settingId,
      sectionId,
      role,
      mode,
      timeOfDay,
      season,
      weather,
      condition,
      prominence: Number(prominence) as SettingProminence,
      agency: agency === "" ? null : Number(agency),
      senses,
      note: visitNote,
      evidence,
    }).visits);
    setStatus(
      `Visit tagged: ${settingName(settingId)} in ${partLabel(sectionId)}, ` +
      `${settingDefName(SETTING_MODE_DEFS, mode).toLowerCase()}, ` +
      `${settingDefName(SETTING_ROLE_DEFS, role).toLowerCase()}.`,
    );
  };

  const { headline, analysis } = report;
  const sequence = analysis.sequence;
  return (
    <section className="vp-tools-stack vp-tools-wave20-section" aria-label="Setting depth">
      <SectionHeading
        title="Settings: places you declare and visit"
        explanation="Kind, scale, access, layout, senses, and tagged visits per part."
      />
      <p className="vp-tools-note">
        Nothing here is read from the text: a part you have not
        tagged has no setting here, however vivid its description,
        and a place named in dialogue is not a visit until you tag
        it. What you declare stays in this sheet until you close
        it, and the document is not changed.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="Declare a setting"
        explanation="Name the place and what kind of space it is; blanks stay blank."
      />
      <Wave17TextField id="vp-tools-setting-name" label="Setting name" value={name} placeholder="For example “the harbour house”" onChange={setName} />
      <Wave17Select id="vp-tools-setting-kind" label="Kind of space" value={kind} options={SETTING_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKind} />
      <Wave17Select id="vp-tools-setting-scale" label="Scale" value={scale} options={SETTING_SCALE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setScale} />
      <Wave17Select id="vp-tools-setting-access" label="Who may enter" value={access} options={SETTING_ACCESS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setAccess} />
      <Wave17Select id="vp-tools-setting-status" label="Status as you declare it" value={statusKind} options={SETTING_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusKind} />
      <Wave17Select
        id="vp-tools-setting-parent"
        label="Sits inside (optional)"
        value={parentId}
        options={[
          { value: "", label: "Top-level place" },
          ...settings.map((item) => ({ value: item.id, label: item.name })),
        ]}
        onChange={setParentId}
      />
      <Wave17TextField id="vp-tools-setting-region" label="Region, in your words (optional)" value={region} placeholder="Where it sits in the wider world" onChange={setRegion} />
      <Wave17TextField id="vp-tools-setting-era" label="Era, in your words (optional)" value={era} placeholder="For example “before the war”" onChange={setEra} />
      <Wave17TextField id="vp-tools-setting-layout" label="Layout (optional)" value={layout} placeholder="Rooms, routes, sightlines, exits" onChange={setLayout} />
      <Wave17TextField id="vp-tools-setting-sensory" label="Sensory signature (optional)" value={sensory} placeholder="How the place is recognised by the senses" onChange={setSensory} />
      <Wave17TextField id="vp-tools-setting-atmosphere" label="Atmosphere (optional)" value={atmosphere} placeholder="The feeling before anything happens" onChange={setAtmosphere} />
      <Wave17TextField id="vp-tools-setting-history" label="History (optional)" value={history} placeholder="What happened here before the story" onChange={setHistory} />
      <Wave17TextField id="vp-tools-setting-meaning" label="Meaning (optional)" value={meaning} placeholder="What the place means, and to whom" onChange={setMeaning} />
      <Wave17TextField id="vp-tools-setting-constraints" label="Constraints (optional)" value={constraints} placeholder="What it allows or forbids: locks, tides, distance" onChange={setConstraints} />
      <Wave17TextField id="vp-tools-setting-aliases" label="Other names (comma-separated, optional)" value={aliases} placeholder="Names the place also goes by" onChange={setAliases} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addSetting}>
        Declare this setting
      </button>

      {settings.length > 0 && (
        <ul className="vp-tools-list">
          {settings.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {settingDefName(SETTING_KIND_DEFS, item.kind)} ·{" "}
                  {settingDefName(SETTING_SCALE_DEFS, item.scale)} ·{" "}
                  {settingDefName(SETTING_ACCESS_DEFS, item.access)} ·{" "}
                  {settingDefName(SETTING_STATUS_DEFS, item.status)}
                  {item.parentSettingId
                    ? ` · inside ${settingName(item.parentSettingId)}`
                    : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => {
                  setSettings((current) => removeStorySetting(current, item.id));
                  setVisits((current) => current.filter((visit) => visit.settingId !== item.id));
                  setStatus(`“${item.name}” and its tagged visits were removed from this sheet.`);
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Tag a visit"
        explanation="Where one setting is live in one part, and under what conditions."
      />
      {parts.length === 0 ? (
        <p className="vp-tools-note">
          No parts read yet. Headed sections or blank-line parts in
          the piece become the places visits can be tagged.
        </p>
      ) : (
        <>
          <Wave17Select
            id="vp-tools-setting-visit-setting"
            label="Setting"
            value={visitSetting || settings[0]?.id || ""}
            options={settings.length > 0
              ? settings.map((item) => ({ value: item.id, label: item.name }))
              : [{ value: "", label: "Declare a setting first" }]}
            onChange={setVisitSetting}
          />
          <Wave17Select
            id="vp-tools-setting-visit-part"
            label="Part of the piece"
            value={visitPart || parts[0].id}
            options={parts.map((part) => ({ value: part.id, label: part.id }))}
            onChange={setVisitPart}
          />
          <Wave17Select id="vp-tools-setting-role" label="Role in this part" value={role} options={SETTING_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setRole} />
          <Wave17Select id="vp-tools-setting-mode" label="How the place is present" value={mode} options={SETTING_MODE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setMode} />
          <Wave17Select id="vp-tools-setting-time" label="Time of day" value={timeOfDay} options={SETTING_TIME_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setTimeOfDay} />
          <Wave17Select id="vp-tools-setting-season" label="Season" value={season} options={SETTING_SEASON_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setSeason} />
          <Wave17Select id="vp-tools-setting-weather" label="Weather" value={weather} options={SETTING_WEATHER_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setWeather} />
          <Wave17Select id="vp-tools-setting-condition" label="Condition of the place" value={condition} options={SETTING_CONDITION_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setCondition} />
          <Wave17Select
            id="vp-tools-setting-prominence"
            label="Prominence in this part"
            value={prominence}
            options={SETTING_PROMINENCE_DEFS.map((def) => ({
              value: String(def.value),
              label: `${def.name} — ${def.description}`,
            }))}
            onChange={setProminence}
          />
          <Wave17Select
            id="vp-tools-setting-agency"
            label="How hard the place pushes (optional)"
            value={agency}
            options={[
              { value: "", label: "Not tagged" },
              ...SETTING_AGENCY_DEFS.map((def) => ({
                value: String(def.value),
                label: `${def.name} — ${def.description}`,
              })),
            ]}
            onChange={setAgency}
          />
          <div className="vp-tools-field">
            <span className="vp-tools-label">Senses this visit is tagged through</span>
            <div className="vp-tools-choices" role="group" aria-label="Senses this visit is tagged through">
              {SETTING_SENSE_DEFS.map((def) => {
                const pressed = senses.includes(def.id);
                return (
                  <button
                    key={def.id}
                    type="button"
                    className="vp-tools-choice"
                    aria-pressed={pressed}
                    onClick={() => setSenses((current) =>
                      pressed
                        ? current.filter((sense) => sense !== def.id)
                        : [...current, def.id])}
                  >
                    <span className="vp-tools-choice__name">
                      {def.name}: {pressed ? "tagged" : "not tagged"}
                    </span>
                    <span className="vp-tools-choice__text">{def.description}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <Wave17TextField id="vp-tools-setting-visit-note" label="Visit note (optional)" value={visitNote} placeholder="What is different here this time" onChange={setVisitNote} />
          <Wave17TextField id="vp-tools-setting-evidence" label="Evidence line you pin to it (optional)" value={evidence} placeholder="Kept as written; not searched or scored" onChange={setEvidence} />
          <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addVisit}>
            Tag this visit
          </button>
        </>
      )}

      {visits.length > 0 && (
        <ul className="vp-tools-list">
          {visits.map((visit) => (
            <li key={`${visit.settingId}-${visit.sectionId}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {settingName(visit.settingId)} · {partLabel(visit.sectionId)}
                </span>
                <span className="vp-tools-row__text">
                  {settingDefName(SETTING_MODE_DEFS, visit.mode)} ·{" "}
                  {settingDefName(SETTING_ROLE_DEFS, visit.role).toLowerCase()}
                  {visit.condition !== "unspecified"
                    ? ` · ${settingDefName(SETTING_CONDITION_DEFS, visit.condition).toLowerCase()}`
                    : ""}
                  {visit.senses.length > 0
                    ? ` · senses: ${visit.senses.map((sense) => settingDefName(SETTING_SENSE_DEFS, sense).toLowerCase()).join(", ")}`
                    : ""}
                  {visit.note ? ` · ${visit.note}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => setVisits((current) =>
                  removeSettingVisit(current, visit.settingId, visit.sectionId))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Settings declared" value={String(headline.settingCount)} explanation={`${headline.activeSettingCount} declared active.`} />
        <StatCard name="Visits tagged" value={String(headline.visitCount)} explanation={`Across ${headline.taggedSectionCount} of ${headline.sectionCount} parts.`} />
        <StatCard name="Part coverage" value={wave17Share(headline.coverage)} explanation="Share of parts carrying at least one tagged visit." />
        <StatCard name="Home base" value={headline.homeBaseSettingId ? settingName(headline.homeBaseSettingId) : "not tagged"} explanation="Primary setting in the most parts, from your tags." />
      </div>

      <Wave19Rows
        title="Setting tracks"
        explanation="Presence, condition, senses, and agency per declared place."
        emptyText="Declare a setting and tag visits to see its track here."
        rows={analysis.tracks.map((track) => ({
          name: track.name,
          text: `${track.visitCount} visits, ${track.presenceShape} presence, ` +
            `ends ${track.ending}` +
            (track.conditionShape ? `, condition ${track.conditionShape.replace(/-/g, " ")}` : "") +
            `, senses ${track.sensesCovered.length} of 6` +
            (track.meanAgency !== null
              ? `, mean agency ${formatNumber(track.meanAgency)}`
              : ", agency not tagged") +
            (track.declaredMissing.length > 0
              ? `; not declared: ${track.declaredMissing.map((field) => SETTING_DECLARED_LABELS[field] ?? field).join(", ")}`
              : "") + ".",
        }))}
      />
      <Wave19Rows
        title="The journey through places"
        explanation="Primary setting per part; untagged parts break the journey."
        emptyText="Tag visits to read the journey from part to part."
        rows={[
          ...(sequence.steps.length > 0
            ? [{
                name: "Primary places in order",
                text: sequence.steps
                  .map((step) => settingName(step.settingId))
                  .join(" → ") +
                  `. ${sequence.transitionCount} moves, ${sequence.stayCount} stays` +
                  (sequence.returnsToStart ? "; ends where it began." : "."),
              }]
            : []),
          ...sequence.transitions.map((move) => ({
            name: `${settingName(move.fromSettingId)} → ${settingName(move.toSettingId)}`,
            text: `${move.count} adjacent-part moves this way.`,
          })),
          ...(sequence.longestStay
            ? [{
                name: "Longest stay",
                text: `${settingName(sequence.longestStay.settingId)} holds ` +
                  `${sequence.longestStay.length} parts in a row.`,
              }]
            : []),
        ]}
      />
      <Wave19Rows
        title="Load by part"
        explanation="How many settings each part carries, from your tags alone."
        emptyText="No visits tagged yet, so every part reads untagged."
        rows={analysis.sectionProfiles
          .filter((profile) => profile.visitCount > 0)
          .map((profile) => ({
            name: profile.title || profile.sectionId,
            text: `${profile.visitCount} visits` +
              (profile.primarySettingId
                ? `, primary ${settingName(profile.primarySettingId)}` +
                  (profile.primaryTie ? " (prominence tie)" : "")
                : "") +
              (profile.sensesPresent.length > 0
                ? `, senses: ${profile.sensesPresent.map((sense) => settingDefName(SETTING_SENSE_DEFS, sense).toLowerCase()).join(", ")}`
                : "") + ".",
          }))}
      />
      <Wave19Rows
        title="Places sharing parts"
        explanation="Pairs tagged in the same parts, and how their spans relate."
        emptyText="No two settings share a tagged part yet."
        rows={analysis.cooccurrence.map((pair) => ({
          name: `${settingName(pair.settingAId)} + ${settingName(pair.settingBId)}`,
          text: `Share ${pair.sharedCount} parts (${pair.relation.replace(/-/g, " ")}).`,
        }))}
      />
      {analysis.hierarchy.nesting.length > 0 && (
        <Wave19Rows
          title="Nesting as declared"
          explanation="Places inside places, and whether tagged spans sit inside."
          emptyText="No setting is declared inside another yet."
          rows={analysis.hierarchy.nesting.map((nest) => ({
            name: `${settingName(nest.settingId)} inside ${settingName(nest.parentSettingId)}`,
            text: nest.spanInsideParent === null
              ? "One side is untagged, so span containment is not read."
              : nest.spanInsideParent
                ? "Its tagged span sits inside the parent's span."
                : "Its tagged span reaches outside the parent's span.",
          }))}
        />
      )}
      <Wave17Chips
        label="Senses never tagged anywhere"
        items={analysis.sensesNeverUsed.map((sense) =>
          settingDefName(SETTING_SENSE_DEFS, sense))}
        emptyText="every sense is tagged somewhere."
      />
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          analysis.tracks.map((track) =>
            `${track.name}: ${track.visitCount} visits, ${track.presenceShape}, ends ${track.ending}.`,
          ).join("\n") || "No settings declared yet.",
          "Copied the setting tracks.",
          setStatus,
        )}
      >
        Copy setting tracks
      </button>
    </section>
  );
}

/* ---------------- Foreshadowing depth (foreshadowDepth) ---------------- */

function foreshadowDefName<T extends string>(
  defs: readonly { id: T; name: string }[],
  id: T,
): string {
  return defs.find((def) => def.id === id)?.name ?? id;
}

const FORESHADOW_FIELD_LABELS: Record<string, string> = {
  kind: "kind", status: "status", commitment: "commitment",
  payoffKind: "payoff kind", hint: "hint", payoff: "payoff",
  readerInference: "reader inference", notes: "notes", links: "links",
};

function ForeshadowSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [threads, setThreads] = useState<ForeshadowDefinition[]>([]);
  const [marks, setMarks] = useState<ForeshadowMark[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ForeshadowKind>("object");
  const [statusKind, setStatusKind] = useState<ForeshadowStatus>("open");
  const [commitment, setCommitment] = useState<ForeshadowCommitment>("tentative");
  const [payoffKind, setPayoffKind] = useState<ForeshadowPayoffKind>("reveal");
  const [hint, setHint] = useState("");
  const [payoff, setPayoff] = useState("");
  const [inference, setInference] = useState("");
  const [notes, setNotes] = useState("");
  const [markThread, setMarkThread] = useState("");
  const [markPart, setMarkPart] = useState("");
  const [role, setRole] = useState<ForeshadowMarkRole>("plant");
  const [visibility, setVisibility] = useState<string>("2");
  const [knowledge, setKnowledge] = useState<ForeshadowKnowledge>("reader");
  const [markNote, setMarkNote] = useState("");
  const [evidence, setEvidence] = useState("");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [dormantAfter, setDormantAfter] = useState("");
  const [status, setStatus] = useState("");

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id,
      title: part.label,
      chapterId: "",
      kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildForeshadowDepthReport({
      threads,
      marks,
      sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        dormantSections: wave18Num(dormantAfter),
      },
    }),
    [threads, marks, sections, returnAbsent, dormantAfter],
  );
  const threadName = (id: string): string =>
    threads.find((item) => item.id === id)?.name ?? id;
  const partLabel = (id: string): string =>
    parts.find((part) => part.id === id)?.label ?? id;

  const addThread = () => {
    if (name.trim() === "") {
      setStatus("Name the promise first, in your own words.");
      return;
    }
    const id = `foreshadow-${threads.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    setThreads((current) => upsertForeshadowDefinition(current, {
      id,
      name: name.trim(),
      kind,
      status: statusKind,
      commitment,
      payoffKind,
      hint,
      payoff,
      readerInference: inference,
      notes,
      colorToken: "",
      linkedCharacterIds: [],
      linkedMotifIds: [],
      linkedThemeIds: [],
      linkedStoryThreadIds: [],
      archived: false,
      createdAt: 0,
      updatedAt: 0,
    }).threads);
    setMarkThread(id);
    setStatus(`“${name.trim()}” declared. Tag where it is planted and paid off below.`);
    setName("");
  };

  const addMark = () => {
    const threadId = markThread || threads[0]?.id || "";
    const sectionId = markPart || parts[0]?.id || "";
    if (threadId === "" || sectionId === "") {
      setStatus("Declare a promise and write at least one part first.");
      return;
    }
    setMarks((current) => upsertForeshadowMark(current, {
      threadId,
      sectionId,
      role,
      visibility: Number(visibility) as ForeshadowVisibility,
      knowledge,
      note: markNote,
      evidence,
      updatedAt: 0,
    }).marks);
    setStatus(
      `${foreshadowDefName(FORESHADOW_MARK_ROLE_DEFS, role)} tagged: ` +
      `${threadName(threadId)} in ${partLabel(sectionId)}.`,
    );
  };

  const { headline, analysis } = report;
  return (
    <section className="vp-tools-stack vp-tools-wave21-section" aria-label="Foreshadowing depth">
      <SectionHeading
        title="Foreshadowing: promises you plant and pay off"
        explanation="Declared hints, tagged marks, spans, states, and shapes."
      />
      <p className="vp-tools-note">
        Nothing here is read from the text: a loaded gun on the
        wall is not a plant until you tag it, and a payoff is a
        payoff because you say so. An unpaid plant breaks no rule
        here — it is described beside its commitment level and
        left to you. What you declare stays in this sheet until
        you close it, and the document is not changed.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="Declare a promise"
        explanation="Name the hint and what it points at; blanks stay blank."
      />
      <Wave17TextField id="vp-tools-foreshadow-name" label="Promise name" value={name} placeholder="For example “the brass key”" onChange={setName} />
      <Wave17Select id="vp-tools-foreshadow-kind" label="What carries the hint" value={kind} options={FORESHADOW_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKind} />
      <Wave17Select id="vp-tools-foreshadow-status" label="Status as you declare it" value={statusKind} options={FORESHADOW_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusKind} />
      <Wave17Select id="vp-tools-foreshadow-commitment" label="How firmly you mean to keep it" value={commitment} options={FORESHADOW_COMMITMENT_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setCommitment} />
      <Wave17Select id="vp-tools-foreshadow-payoff-kind" label="Kind of payoff moment" value={payoffKind} options={FORESHADOW_PAYOFF_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setPayoffKind} />
      <Wave17TextField id="vp-tools-foreshadow-hint" label="What is hinted (optional)" value={hint} placeholder="The hint as planted, in your words" onChange={setHint} />
      <Wave17TextField id="vp-tools-foreshadow-payoff" label="What it points at (optional)" value={payoff} placeholder="Blank is fine for an exploratory plant" onChange={setPayoff} />
      <Wave17TextField id="vp-tools-foreshadow-inference" label="What a reader might infer (optional)" value={inference} placeholder="Kept apart from what you intend" onChange={setInference} />
      <Wave17TextField id="vp-tools-foreshadow-notes" label="Notes (optional)" value={notes} placeholder="Why this plant; what must not be said outright" onChange={setNotes} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addThread}>
        Declare this promise
      </button>

      {threads.length > 0 && (
        <ul className="vp-tools-list">
          {threads.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {foreshadowDefName(FORESHADOW_KIND_DEFS, item.kind)} ·{" "}
                  {foreshadowDefName(FORESHADOW_STATUS_DEFS, item.status)} ·{" "}
                  {foreshadowDefName(FORESHADOW_COMMITMENT_DEFS, item.commitment)}
                  {item.hint ? ` · hint: ${item.hint}` : ""}
                  {item.payoff ? ` · points at: ${item.payoff}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => {
                  setThreads((current) => removeForeshadowDefinition(current, item.id));
                  setMarks((current) => current.filter((mark) => mark.threadId !== item.id));
                  setStatus(`“${item.name}” and its tagged marks were removed from this sheet.`);
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Tag a mark"
        explanation="Where one promise is planted, echoed, or paid off."
      />
      {parts.length === 0 ? (
        <p className="vp-tools-note">
          No parts read yet. Headed sections or blank-line parts in
          the piece become the places marks can be tagged.
        </p>
      ) : (
        <>
          <Wave17Select
            id="vp-tools-foreshadow-mark-thread"
            label="Promise"
            value={markThread || threads[0]?.id || ""}
            options={threads.length > 0
              ? threads.map((item) => ({ value: item.id, label: item.name }))
              : [{ value: "", label: "Declare a promise first" }]}
            onChange={setMarkThread}
          />
          <Wave17Select
            id="vp-tools-foreshadow-mark-part"
            label="Part of the piece"
            value={markPart || parts[0].id}
            options={parts.map((part) => ({ value: part.id, label: part.id }))}
            onChange={setMarkPart}
          />
          <Wave17Select id="vp-tools-foreshadow-role" label="What this mark does" value={role} options={FORESHADOW_MARK_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setRole} />
          <Wave17Select
            id="vp-tools-foreshadow-visibility"
            label="How hard the hint presses"
            value={visibility}
            options={FORESHADOW_VISIBILITY_DEFS.map((def) => ({
              value: String(def.value),
              label: `${def.name} — ${def.description}`,
            }))}
            onChange={setVisibility}
          />
          <Wave17Select id="vp-tools-foreshadow-knowledge" label="Who can read the hint here" value={knowledge} options={FORESHADOW_KNOWLEDGE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKnowledge} />
          <Wave17TextField id="vp-tools-foreshadow-mark-note" label="Mark note (optional)" value={markNote} placeholder="What changes at this touch" onChange={setMarkNote} />
          <Wave17TextField id="vp-tools-foreshadow-evidence" label="Evidence line you pin to it (optional)" value={evidence} placeholder="Kept as written; not searched or scored" onChange={setEvidence} />
          <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addMark}>
            Tag this mark
          </button>
        </>
      )}
      <Wave17TextField id="vp-tools-foreshadow-return-absent" label="Absent parts before a return counts (optional)" value={returnAbsent} placeholder="Default 2 parts away" type="number" onChange={setReturnAbsent} />
      <Wave17TextField id="vp-tools-foreshadow-dormant" label="Quiet parts before a committed promise reads dormant (optional)" value={dormantAfter} placeholder="Default 3 parts untouched" type="number" onChange={setDormantAfter} />

      {marks.length > 0 && (
        <ul className="vp-tools-list">
          {marks.map((mark) => (
            <li key={`${mark.threadId}-${mark.sectionId}-${mark.role}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {threadName(mark.threadId)} · {partLabel(mark.sectionId)}
                </span>
                <span className="vp-tools-row__text">
                  {foreshadowDefName(FORESHADOW_MARK_ROLE_DEFS, mark.role)} ·{" "}
                  {foreshadowDefName(FORESHADOW_KNOWLEDGE_DEFS, mark.knowledge).toLowerCase()}
                  {mark.note ? ` · ${mark.note}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => setMarks((current) =>
                  removeForeshadowMark(current, mark.threadId, mark.sectionId, mark.role))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Promises declared" value={String(headline.threadCount)} explanation={`${headline.activeThreadCount} active, from your declarations.`} />
        <StatCard name="Marks tagged" value={String(headline.markCount)} explanation={`Across ${headline.taggedSectionCount} of ${headline.sectionCount} parts.`} />
        <StatCard name="Open promises" value={String(headline.openCount)} explanation={`${headline.openCommittedCount} committed, ${headline.dormantCount} dormant.`} />
        <StatCard name="Median span" value={headline.medianSpan === null ? "not stated" : `${formatNumber(headline.medianSpan)} parts`} explanation={`${headline.resolvedCount} promises with a measured span.`} />
      </div>

      <Wave19Rows
        title="Promise tracks"
        explanation="State from marks beside your declared status, per promise."
        emptyText="Declare a promise and tag marks to see its track here."
        rows={analysis.tracks.map((track) => ({
          name: track.name,
          text: `${foreshadowDerivedStateById(track.state)?.name ?? track.state}; ` +
            `${foreshadowShapeById(track.shape)?.name ?? track.shape} shape; ` +
            `${track.markCount} marks (${track.plantCount} plants, ` +
            `${track.echoCount} echoes, ${track.payoffCount} payoffs, ` +
            `${track.subvertCount} subversions)` +
            (track.spanSections === null
              ? "; span not measured"
              : `; span ${track.spanSections} parts`) +
            (track.statusMismatch
              ? "; declared status and marks disagree — yours to settle"
              : "") +
            (track.isDormant ? "; dormant at the stated quiet span" : "") +
            (track.missingFields.length > 0
              ? `; not declared: ${track.missingFields.map((field) => FORESHADOW_FIELD_LABELS[field] ?? field).join(", ")}`
              : "") + ".",
        }))}
      />
      <Wave19Rows
        title="Marks by role and kind"
        explanation="Role mix counts marks; kind mix counts declared promises."
        emptyText="Tag marks to read the mixes here."
        rows={[
          ...analysis.roleMix
            .filter((entry) => entry.count > 0)
            .map((entry) => ({
              name: foreshadowDefName(FORESHADOW_MARK_ROLE_DEFS, entry.id),
              text: `${entry.count} marks (${wave17Share(entry.share)}).`,
            })),
          ...analysis.kindMix
            .filter((entry) => entry.count > 0)
            .map((entry) => ({
              name: `Kind: ${foreshadowDefName(FORESHADOW_KIND_DEFS, entry.id)}`,
              text: `${entry.count} promises (${wave17Share(entry.share)}).`,
            })),
          ...analysis.segmentTotals.map((segment) => ({
            name: `${segment.segment} third`,
            text: `${segment.markCount} marks: ${segment.plantCount} plants, ` +
              `${segment.echoCount} echoes, ${segment.payoffCount} payoffs, ` +
              `${segment.subvertCount} subversions.`,
          })),
        ]}
      />
      <Wave19Rows
        title="Promises sharing parts"
        explanation="Pairs tagged in the same parts, from your marks alone."
        emptyText="No two promises share a tagged part yet."
        rows={analysis.cooccurrence.map((pair) => ({
          name: `${threadName(pair.threadAId)} + ${threadName(pair.threadBId)}`,
          text: `Share ${pair.sharedCount} parts.`,
        }))}
      />
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          analysis.tracks.map((track) =>
            `${track.name}: ${track.state}, ${track.shape}, ${track.markCount} marks.`,
          ).join("\n") || "No promises declared yet.",
          "Copied the promise tracks.",
          setStatus,
        )}
      >
        Copy promise tracks
      </button>
    </section>
  );
}

/* ---------------- Subplot depth (subplotDepth) ---------------- */

const SUBPLOT_FIELD_LABELS: Record<string, string> = {
  kind: "kind", relation: "relation", status: "status",
  importance: "importance", landingKind: "landing kind",
  premise: "premise", goal: "goal", obstacle: "obstacle",
  stakes: "stakes", thematicEcho: "thematic echo",
  mainPlotLink: "main-plot link", intendedLanding: "intended landing",
  intendedShare: "intended share", hierarchy: "hierarchy",
  links: "links", notes: "notes",
};

function SubplotSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [lines, setLines] = useState<SubplotDepthLine[]>([]);
  const [beats, setBeats] = useState<SubplotDepthBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<SubplotDepthKind>("unspecified");
  const [relation, setRelation] = useState<SubplotDepthRelation>("unspecified");
  const [statusKind, setStatusKind] = useState<SubplotDepthStatus>("planned");
  const [importance, setImportance] = useState<SubplotDepthImportance>("unspecified");
  const [landingKind, setLandingKind] = useState<SubplotDepthLandingKind>("unspecified");
  const [premise, setPremise] = useState("");
  const [goal, setGoal] = useState("");
  const [obstacle, setObstacle] = useState("");
  const [stakes, setStakes] = useState("");
  const [echo, setEcho] = useState("");
  const [mainLink, setMainLink] = useState("");
  const [landing, setLanding] = useState("");
  const [share, setShare] = useState("");
  const [parent, setParent] = useState("");
  const [notes, setNotes] = useState("");
  const [beatLine, setBeatLine] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [role, setRole] = useState<SubplotDepthBeatRole>("launch");
  const [contact, setContact] = useState<SubplotDepthContact>("separate");
  const [prominence, setProminence] = useState("2");
  const [beatNote, setBeatNote] = useState("");
  const [evidence, setEvidence] = useState("");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [dormantAfter, setDormantAfter] = useState("");
  const [status, setStatus] = useState("");

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id,
      title: part.label,
      chapterId: "",
      kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildSubplotDepthReport({
      lines,
      beats,
      sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        dormantSections: wave18Num(dormantAfter),
      },
    }),
    [lines, beats, sections, returnAbsent, dormantAfter],
  );
  const lineName = (id: string): string =>
    lines.find((item) => item.id === id)?.name ?? id;
  const partLabel = (id: string): string =>
    parts.find((part) => part.id === id)?.label ?? id;

  const addLine = () => {
    if (name.trim() === "") {
      setStatus("Name the subplot line first, in your own words.");
      return;
    }
    const id = `subplot-${lines.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    setLines((current) => upsertSubplotDepthLine(current, {
      id,
      name: name.trim(),
      kind,
      relation,
      status: statusKind,
      importance,
      landingKind,
      premise,
      goal,
      obstacle,
      stakes,
      thematicEcho: echo,
      mainPlotLink: mainLink,
      intendedLanding: landing,
      notes,
      colorToken: "",
      intendedSharePercent: wave18Num(share) ?? null,
      parentLineId: parent || null,
      dependsOnLineIds: [],
      ownerCharacterIds: [],
      linkedThemeIds: [],
      linkedArcIds: [],
      linkedConflictIds: [],
      linkedForeshadowIds: [],
      linkedNovelThreadIds: [],
      archived: false,
      createdAt: 0,
      updatedAt: 0,
    }).lines);
    setBeatLine(id);
    setStatus(`“${name.trim()}” declared. Tag where it is live below.`);
    setName("");
  };

  const addBeat = () => {
    const lineId = beatLine || lines[0]?.id || "";
    const sectionId = beatPart || parts[0]?.id || "";
    if (lineId === "" || sectionId === "") {
      setStatus("Declare a subplot line and write at least one part first.");
      return;
    }
    setBeats((current) => upsertSubplotDepthBeat(current, {
      lineId,
      sectionId,
      role,
      contact,
      prominence: Number(prominence) as SubplotDepthProminence,
      characterIds: [],
      note: beatNote,
      evidence,
      updatedAt: 0,
    }).beats);
    setStatus(
      `${foreshadowDefName(SUBPLOT_DEPTH_BEAT_ROLE_DEFS, role)} tagged: ` +
      `${lineName(lineId)} in ${partLabel(sectionId)}, ` +
      `${foreshadowDefName(SUBPLOT_DEPTH_CONTACT_DEFS, contact).toLowerCase()} from the main plot.`,
    );
  };

  const { headline, analysis } = report;
  return (
    <section className="vp-tools-stack vp-tools-wave22-section" aria-label="Subplot depth">
      <SectionHeading
        title="Subplots: secondary lines beside the main plot"
        explanation="Declared lines, tagged beats, contact, weaving, and landings."
      />
      <p className="vp-tools-note">
        Nothing here is read from the text: a secondary line is
        a line because you declare it, and a beat touches the
        main plot because you tag the contact. A line that
        never touches the main plot, one told in a single part,
        and one left open are each described as they stand.
        What you declare stays in this sheet until you close
        it, and the document is not changed.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="Declare a subplot line"
        explanation="Name the line and how it stands; blanks stay blank."
      />
      <Wave17TextField id="vp-tools-subplot-name" label="Line name" value={name} placeholder="For example “Mara and the ferryman”" onChange={setName} />
      <Wave17Select id="vp-tools-subplot-kind" label="What kind of line" value={kind} options={SUBPLOT_DEPTH_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKind} />
      <Wave17Select id="vp-tools-subplot-relation" label="Relation to the main plot" value={relation} options={SUBPLOT_DEPTH_RELATION_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setRelation} />
      <Wave17Select id="vp-tools-subplot-status" label="Status as you declare it" value={statusKind} options={SUBPLOT_DEPTH_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusKind} />
      <Wave17Select id="vp-tools-subplot-importance" label="Weight you give it" value={importance} options={SUBPLOT_DEPTH_IMPORTANCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setImportance} />
      <Wave17Select id="vp-tools-subplot-landing-kind" label="How it is meant to land" value={landingKind} options={SUBPLOT_DEPTH_LANDING_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setLandingKind} />
      <Wave17TextField id="vp-tools-subplot-premise" label="The line in one breath (optional)" value={premise} placeholder="In your own words" onChange={setPremise} />
      <Wave17TextField id="vp-tools-subplot-goal" label="What its people want (optional)" value={goal} placeholder="Inside this line, not the main plot" onChange={setGoal} />
      <Wave17TextField id="vp-tools-subplot-obstacle" label="What stands in the way (optional)" value={obstacle} placeholder="The line's own obstacle" onChange={setObstacle} />
      <Wave17TextField id="vp-tools-subplot-stakes" label="What is at stake in the line (optional)" value={stakes} placeholder="Its own stakes, kept apart" onChange={setStakes} />
      <Wave17TextField id="vp-tools-subplot-echo" label="What it says beside the main plot (optional)" value={echo} placeholder="The rhyme, contrast, or argument by existing" onChange={setEcho} />
      <Wave17TextField id="vp-tools-subplot-link" label="How it touches the main plot (optional)" value={mainLink} placeholder="Or how it deliberately never does" onChange={setMainLink} />
      <Wave17TextField id="vp-tools-subplot-landing" label="Intended landing, in words (optional)" value={landing} placeholder="Blank is fine for a texture line" onChange={setLanding} />
      <Wave17TextField id="vp-tools-subplot-share" label="Intended share of the piece, percent (optional)" value={share} placeholder="Read beside measured share, descriptively" type="number" onChange={setShare} />
      <Wave17Select
        id="vp-tools-subplot-parent"
        label="Nested inside another line (optional)"
        value={parent}
        options={[
          { value: "", label: "Top-level line" },
          ...lines.map((item) => ({ value: item.id, label: item.name })),
        ]}
        onChange={setParent}
      />
      <Wave17TextField id="vp-tools-subplot-notes" label="Notes (optional)" value={notes} placeholder="Why this line; what stays separate" onChange={setNotes} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addLine}>
        Declare this line
      </button>

      {lines.length > 0 && (
        <ul className="vp-tools-list">
          {lines.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {foreshadowDefName(SUBPLOT_DEPTH_KIND_DEFS, item.kind)} ·{" "}
                  {foreshadowDefName(SUBPLOT_DEPTH_RELATION_DEFS, item.relation)} ·{" "}
                  {foreshadowDefName(SUBPLOT_DEPTH_STATUS_DEFS, item.status)}
                  {item.premise ? ` · ${item.premise}` : ""}
                  {item.thematicEcho ? ` · echo: ${item.thematicEcho}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => {
                  setLines((current) => removeSubplotDepthLine(current, item.id));
                  setBeats((current) => current.filter((beat) => beat.lineId !== item.id));
                  setStatus(`“${item.name}” and its tagged beats were removed from this sheet.`);
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Tag a beat"
        explanation="Where one line is live, and how it stands to the main plot."
      />
      {parts.length === 0 ? (
        <p className="vp-tools-note">
          No parts read yet. Headed sections or blank-line parts
          in the piece become the places beats can be tagged.
        </p>
      ) : (
        <>
          <Wave17Select
            id="vp-tools-subplot-beat-line"
            label="Subplot line"
            value={beatLine || lines[0]?.id || ""}
            options={lines.length > 0
              ? lines.map((item) => ({ value: item.id, label: item.name }))
              : [{ value: "", label: "Declare a line first" }]}
            onChange={setBeatLine}
          />
          <Wave17Select
            id="vp-tools-subplot-beat-part"
            label="Part of the piece"
            value={beatPart || parts[0].id}
            options={parts.map((part) => ({ value: part.id, label: part.id }))}
            onChange={setBeatPart}
          />
          <Wave17Select id="vp-tools-subplot-role" label="What this beat does" value={role} options={SUBPLOT_DEPTH_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setRole} />
          <Wave17Select id="vp-tools-subplot-contact" label="Contact with the main plot" value={contact} options={SUBPLOT_DEPTH_CONTACT_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setContact} />
          <Wave17Select
            id="vp-tools-subplot-prominence"
            label="How hard the line presses here"
            value={prominence}
            options={SUBPLOT_DEPTH_PROMINENCE_DEFS.map((def) => ({
              value: String(def.value),
              label: `${def.name} — ${def.description}`,
            }))}
            onChange={setProminence}
          />
          <Wave17TextField id="vp-tools-subplot-beat-note" label="Beat note (optional)" value={beatNote} placeholder="What changes at this touch" onChange={setBeatNote} />
          <Wave17TextField id="vp-tools-subplot-evidence" label="Evidence line you pin to it (optional)" value={evidence} placeholder="Kept as written; not searched or read" onChange={setEvidence} />
          <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>
            Tag this beat
          </button>
        </>
      )}
      <Wave17TextField id="vp-tools-subplot-return-absent" label="Absent parts before a return counts (optional)" value={returnAbsent} placeholder="Default 2 parts away" type="number" onChange={setReturnAbsent} />
      <Wave17TextField id="vp-tools-subplot-dormant" label="Quiet parts before a line reads dormant (optional)" value={dormantAfter} placeholder="Default 3 parts untouched" type="number" onChange={setDormantAfter} />

      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat) => (
            <li key={`${beat.lineId}-${beat.sectionId}-${beat.role}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {lineName(beat.lineId)} · {partLabel(beat.sectionId)}
                </span>
                <span className="vp-tools-row__text">
                  {foreshadowDefName(SUBPLOT_DEPTH_BEAT_ROLE_DEFS, beat.role)} ·{" "}
                  {foreshadowDefName(SUBPLOT_DEPTH_CONTACT_DEFS, beat.contact).toLowerCase()}
                  {beat.note ? ` · ${beat.note}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => setBeats((current) =>
                  removeSubplotDepthBeat(current, beat.lineId, beat.sectionId, beat.role))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Lines declared" value={String(headline.lineCount)} explanation={`${headline.activeLineCount} active, from your declarations.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`Across ${headline.taggedSectionCount} of ${headline.sectionCount} parts.`} />
        <StatCard name="Open lines" value={String(headline.openCount)} explanation={`${headline.openCoreCount} core, ${headline.dormantCount} dormant.`} />
        <StatCard name="Median span" value={headline.medianSpan === null ? "not stated" : `${formatNumber(headline.medianSpan)} parts`} explanation={`${headline.landedCount} landed, ${headline.mergedCount} merged.`} />
      </div>

      <Wave19Rows
        title="Line tracks"
        explanation="State from beats beside your declared status, per line."
        emptyText="Declare a line and tag beats to see its track here."
        rows={analysis.tracks.map((track) => ({
          name: track.name,
          text: `${subplotDepthDerivedStateById(track.state)?.name ?? track.state}; ` +
            `${subplotDepthShapeById(track.shape)?.name ?? track.shape} shape; ` +
            `${track.beatCount} beats in ${track.sectionCount} parts ` +
            `(${wave17Share(track.coverage)} coverage); ` +
            `${track.mainContactBeatCount} beats in main-plot contact, ` +
            `${track.echoBeatCount} echoing, ${track.separateBeatCount} separate` +
            (track.spanSections === null
              ? "; span not measured"
              : `; span ${track.spanSections} parts`) +
            (track.intendedSharePercent === null || track.wordShare === null
              ? ""
              : `; intended ${formatNumber(track.intendedSharePercent)} percent beside ` +
                `measured ${wave17Share(track.wordShare)} of tagged words`) +
            (track.statusMismatch
              ? "; declared status and beats disagree — yours to settle"
              : "") +
            (track.isDormant ? "; dormant at the stated quiet span" : "") +
            (track.missingFields.length > 0
              ? `; not declared: ${track.missingFields.map((field) => SUBPLOT_FIELD_LABELS[field] ?? field).join(", ")}`
              : "") + ".",
        }))}
      />
      <Wave19Rows
        title="Beats by role and contact"
        explanation="Role mix counts beats; contact mix counts main-plot standing."
        emptyText="Tag beats to read the mixes here."
        rows={[
          ...analysis.roleMix
            .filter((entry) => entry.count > 0)
            .map((entry) => ({
              name: foreshadowDefName(SUBPLOT_DEPTH_BEAT_ROLE_DEFS, entry.id),
              text: `${entry.count} beats (${wave17Share(entry.share)}).`,
            })),
          ...analysis.contactMix
            .filter((entry) => entry.count > 0)
            .map((entry) => ({
              name: `Contact: ${foreshadowDefName(SUBPLOT_DEPTH_CONTACT_DEFS, entry.id)}`,
              text: `${entry.count} beats (${wave17Share(entry.share)}).`,
            })),
          ...analysis.segmentTotals.map((segment) => ({
            name: `${segment.segment} third`,
            text: `${segment.beatCount} beats: ${segment.launchCount} launches, ` +
              `${segment.crossMainCount} crossings, ${segment.landingCount} landings, ` +
              `${segment.contactCount} in main-plot contact.`,
          })),
        ]}
      />
      <Wave19Rows
        title="Weaving and shared parts"
        explanation="Solo, shared, and crossover parts, from your tags alone."
        emptyText="No two lines share a tagged part yet."
        rows={[
          {
            name: "Weaving",
            text: `${analysis.weaving.soloSectionIds.length} solo parts, ` +
              `${analysis.weaving.sharedSectionIds.length} shared, ` +
              `${analysis.weaving.crossoverSectionIds.length} crossover, ` +
              `${analysis.weaving.unmarkedSectionIds.length} unmarked; ` +
              `most lines in one part: ${analysis.weaving.maxLinesInSection}.`,
          },
          ...analysis.cooccurrence.map((pair) => ({
            name: `${lineName(pair.lineAId)} + ${lineName(pair.lineBId)}`,
            text: `Share ${pair.sharedCount} parts (${pair.relation.replace(/-/g, " ")}).`,
          })),
        ]}
      />
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          analysis.tracks.map((track) =>
            `${track.name}: ${track.state}, ${track.shape}, ${track.beatCount} beats.`,
          ).join("\n") || "No subplot lines declared yet.",
          "Copied the line tracks.",
          setStatus,
        )}
      >
        Copy line tracks
      </button>
    </section>
  );
}

/* ---------------- Story timeline (timelineStoryDepth) ---------------- */

function StoryTimelineSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [strands, setStrands] = useState<TimelineStoryStrand[]>([]);
  const [eras, setEras] = useState<TimelineStoryEra[]>([]);
  const [entries, setEntries] = useState<TimelineStoryEntry[]>([]);
  const [strandName, setStrandName] = useState("");
  const [strandKind, setStrandKind] = useState<TimelineStoryStrandKind>(
    TIMELINE_STORY_STRAND_KIND_DEFS[0].id,
  );
  const [eraName, setEraName] = useState("");
  const [eraStart, setEraStart] = useState("");
  const [eraEnd, setEraEnd] = useState("");
  const [title, setTitle] = useState("");
  const [entryStrand, setEntryStrand] = useState("");
  const [entryEra, setEntryEra] = useState("");
  const [entryPart, setEntryPart] = useState("");
  const [startDay, setStartDay] = useState("");
  const [endDay, setEndDay] = useState("");
  const [presentation, setPresentation] = useState<TimelineStoryPresentation>(
    TIMELINE_STORY_PRESENTATION_DEFS[0].id,
  );
  const [role, setRole] = useState<TimelineStoryRole>(TIMELINE_STORY_ROLE_DEFS[0].id);
  const [intentional, setIntentional] = useState(false);
  const [gapDays, setGapDays] = useState("");
  const [status, setStatus] = useState("");

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id, title: part.label, chapterId: null, kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildTimelineStoryDepthReport({
      strands, eras, entries, sections,
      options: { gapThresholdDays: wave18Num(gapDays) },
    }),
    [strands, eras, entries, sections, gapDays],
  );
  const slug = (name: string, count: number): string =>
    `${count + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  const addStrand = () => {
    if (strandName.trim() === "") { setStatus("Name the strand first, in your own words."); return; }
    const id = `strand-${slug(strandName, strands.length)}`;
    setStrands((items) => upsertTimelineStoryStrand(items, {
      id, name: strandName.trim(), kind: strandKind, status: "active",
      description: "", colorToken: "", linkedStrandIds: [], archived: false,
      createdAt: 0, updatedAt: 0,
    }).records);
    setEntryStrand(id);
    setStatus(`Strand “${strandName.trim()}” declared for this visit.`);
    setStrandName("");
  };
  const addEra = () => {
    if (eraName.trim() === "") { setStatus("Name the era first, in your own words."); return; }
    const id = `era-${slug(eraName, eras.length)}`;
    setEras((items) => upsertTimelineStoryEra(items, {
      id, name: eraName.trim(), status: "active", description: "",
      startDay: wave18Num(eraStart) ?? null, endDay: wave18Num(eraEnd) ?? null,
      strandId: null, archived: false, createdAt: 0, updatedAt: 0,
    }).records);
    setEntryEra(id);
    setStatus(`Era “${eraName.trim()}” declared for this visit.`);
    setEraName("");
  };
  const addEntry = () => {
    if (title.trim() === "") { setStatus("Title the timeline entry first."); return; }
    const id = `entry-${slug(title, entries.length)}`;
    setEntries((items) => upsertTimelineStoryEntry(items, {
      id, title: title.trim(), summary: "",
      strandId: entryStrand || null, eraId: entryEra || null,
      sectionId: entryPart || parts[0]?.id || null,
      startDay: wave18Num(startDay) ?? null, endDay: wave18Num(endDay) ?? null,
      precision: "exact", presentation, role,
      entityIds: [], locationIds: [], causalPredecessorIds: [], ages: [],
      discourseWords: null, intentionalAnachrony: intentional,
      archived: false, createdAt: 0, updatedAt: 0,
    }).records);
    setStatus(`“${title.trim()}” placed on the timeline for this visit.`);
    setTitle("");
  };

  const { headline, analysis } = report;
  return (
    <section className="vp-tools-stack vp-tools-wave23-section" aria-label="Story timeline">
      <SectionHeading
        title="Story timeline: told order beside story days"
        explanation="Declared strands, eras, and entries against draft order."
      />
      <p className="vp-tools-note">{TIMELINE_STORY_DISCLAIMER}</p>
      <p className="vp-tools-note">
        Nothing is read from the text: story days are numbers
        you state, with day 0 wherever you put it. What you
        declare stays in this sheet until you close it.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading title="Declare a strand" explanation="A line of time the telling follows, in your words." />
      <Wave17TextField id="vp-tools-timeline-strand" label="Strand name" value={strandName} placeholder="For example “Mara, present day”" onChange={setStrandName} />
      <Wave17Select id="vp-tools-timeline-strand-kind" label="Kind of strand" value={strandKind} options={TIMELINE_STORY_STRAND_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStrandKind} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addStrand}>Declare this strand</button>

      <SectionHeading title="Declare an era" explanation="A named stretch of story days, bounds optional." />
      <Wave17TextField id="vp-tools-timeline-era" label="Era name" value={eraName} placeholder="For example “the war years”" onChange={setEraName} />
      <Wave17TextField id="vp-tools-timeline-era-start" label="First story day (optional)" value={eraStart} placeholder="A number you state" type="number" onChange={setEraStart} />
      <Wave17TextField id="vp-tools-timeline-era-end" label="Last story day (optional)" value={eraEnd} placeholder="A number you state" type="number" onChange={setEraEnd} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEra}>Declare this era</button>

      <SectionHeading title="Place an entry" explanation="One event, its part, and its story day as you state it." />
      <Wave17TextField id="vp-tools-timeline-title" label="Entry title" value={title} placeholder="In your own words" onChange={setTitle} />
      <Wave17Select id="vp-tools-timeline-entry-strand" label="Strand (optional)" value={entryStrand} options={[{ value: "", label: "No strand" }, ...strands.map((item) => ({ value: item.id, label: item.name }))]} onChange={setEntryStrand} />
      <Wave17Select id="vp-tools-timeline-entry-era" label="Era (optional)" value={entryEra} options={[{ value: "", label: "No era" }, ...eras.map((item) => ({ value: item.id, label: item.name }))]} onChange={setEntryEra} />
      <Wave17Select id="vp-tools-timeline-entry-part" label="Told in this part" value={entryPart} options={[{ value: "", label: parts[0]?.label ?? "First part" }, ...parts.map((part) => ({ value: part.id, label: part.label }))]} onChange={setEntryPart} />
      <Wave17TextField id="vp-tools-timeline-start" label="Story day it starts (optional)" value={startDay} placeholder="Blank stays undated" type="number" onChange={setStartDay} />
      <Wave17TextField id="vp-tools-timeline-end" label="Story day it ends (optional)" value={endDay} placeholder="Blank reads as the start day" type="number" onChange={setEndDay} />
      <Wave17Select id="vp-tools-timeline-presentation" label="How it is told" value={presentation} options={TIMELINE_STORY_PRESENTATION_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setPresentation} />
      <Wave17Select id="vp-tools-timeline-role" label="Its job in the chronology" value={role} options={TIMELINE_STORY_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setRole} />
      {wave18Toggle({
        label: "Backward step is intended",
        text: "Marks a deliberate move to earlier story days.",
        pressed: intentional,
        onToggle: () => setIntentional((value) => !value),
      })}
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>Place this entry</button>
      <Wave17TextField id="vp-tools-timeline-gap" label="Coverage gap counts from this many days (optional)" value={gapDays} placeholder="Default stated in the reading" type="number" onChange={setGapDays} />

      {entries.length > 0 && (
        <ul className="vp-tools-list">
          {entries.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.title}</span>
                <span className="vp-tools-row__text">
                  {entry.startDay === null ? "Undated" : `Story day ${entry.startDay}`}
                  {entry.intentionalAnachrony ? " · backward step intended" : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setEntries((items) => removeTimelineStoryEntry(items, entry.id).records)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Entries" value={String(headline.entryCount)} explanation={`${headline.datedPlacedCount} dated and placed in a part.`} />
        <StatCard name="Shape" value={timelineStoryShapeById(headline.shape)?.name ?? headline.shape} explanation={`${headline.backwardSteps} backward steps in told order.`} />
        <StatCard name="Story span" value={headline.spanDays === null ? "not stated" : `${headline.spanDays} days`} explanation={`${analysis.coveredDays} days covered by entries.`} />
        <StatCard name="Parts carrying entries" value={wave17Share(headline.sectionCoverage)} explanation={`${analysis.sectionsWithEntries} of ${headline.sectionCount} parts.`} />
      </div>

      <Wave19Rows
        title="Strands and eras"
        explanation="Each declared line with its entries and span."
        emptyText="Declare strands or eras and place entries to see them here."
        rows={[
          ...report.byStrand.map((row) => ({
            name: `Strand: ${row.label}`,
            text: `${row.entryCount} entries (${wave17Share(row.share)}), ${row.datedCount} dated` +
              (row.spanDays === null ? "." : `, spanning ${row.spanDays} story days.`),
          })),
          ...report.byEra.map((row) => ({
            name: `Era: ${row.label}`,
            text: `${row.entryCount} entries (${wave17Share(row.share)}), ${row.datedCount} dated` +
              (row.spanDays === null ? "." : `, spanning ${row.spanDays} story days.`),
          })),
          ...report.byPresentation.map((row) => ({
            name: `Told as: ${row.label}`,
            text: `${row.entryCount} entries (${wave17Share(row.share)}).`,
          })),
        ]}
      />
      <Wave19Rows
        title="Excursions and gaps"
        explanation="Trips to earlier days, and stretches no entry covers."
        emptyText="Place dated entries to read excursions and gaps here."
        rows={[
          ...analysis.excursions.map((row) => ({
            name: `Excursion ${row.depthDays} days back`,
            text: `${row.entryIds.length} entries reaching day ${row.earliestDay}; ` +
              (row.closed ? "the telling returns to the frontier." : "still open at the last entry."),
          })),
          ...analysis.coverageGaps.map((row) => ({
            name: `Uncovered stretch, ${row.days} days`,
            text: `Story days ${row.startDay} to ${row.endDay} carry no entry.`,
          })),
          {
            name: "Jumps in told order",
            text: `Largest forward jump ${wave19NumText(analysis.largestForwardJumpDays)} days; ` +
              `largest backward jump ${wave19NumText(analysis.largestBackwardJumpDays)} days; ` +
              `${analysis.intentionalBackwardSteps} backward steps marked intended.`,
          },
        ]}
      />
      {report.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.observations].join("\n"),
          "Copied the timeline reading.",
          setStatus,
        )}
      >
        Copy timeline reading
      </button>
    </section>
  );
}

/* ---------------- Ending depth (endingDepth) ---------------- */

function EndingSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [candidates, setCandidates] = useState<EndingCandidate[]>([]);
  const [beats, setBeats] = useState<EndingBeat[]>([]);
  const [name, setName] = useState("");
  const [closureKind, setClosureKind] = useState<EndingClosureKind>("unspecified");
  const [tone, setTone] = useState<EndingTone>("unspecified");
  const [scope, setScope] = useState<EndingScope>("document");
  const [statusValue, setStatusValue] = useState<EndingCandidateStatus>("planned");
  const [finalQuestion, setFinalQuestion] = useState("");
  const [closingImage, setClosingImage] = useState("");
  const [finalLine, setFinalLine] = useState("");
  const [whatChanges, setWhatChanges] = useState("");
  const [whatRemainsOpen, setWhatRemainsOpen] = useState("");
  const [beatCandidate, setBeatCandidate] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<EndingBeatRole>("resolution");
  const [beatPresence, setBeatPresence] = useState<EndingPresence>("on-page");
  const [beatWeight, setBeatWeight] = useState("2");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [trailing, setTrailing] = useState("");
  const [status, setStatus] = useState("");

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id, title: part.label, chapterId: "", kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildEndingDepthReport({
      candidates, beats, sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        trailingSections: wave18Num(trailing),
      },
    }),
    [candidates, beats, sections, returnAbsent, trailing],
  );
  const slug = (value: string, count: number): string =>
    `${count + 1}-${value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  const addCandidate = () => {
    if (name.trim() === "") { setStatus("Name the ending candidate first, in your own words."); return; }
    const id = `ending-${slug(name, candidates.length)}`;
    setCandidates((items) => upsertEndingCandidate(items, {
      id, name: name.trim(), closureKind, tone, scope,
      status: statusValue, scopeLabel: "", finalQuestion,
      closingImage, finalLine, whatChanges, whatRemainsOpen,
      intendedFeeling: "", notes: "", colorToken: "",
      finalVoiceId: null, sceneVoiceAlternateId: null,
      linkedCharacterIds: [], linkedThemeIds: [],
      linkedForeshadowIds: [], linkedArcIds: [],
      archived: false, createdAt: 0, updatedAt: 0,
    }).candidates);
    setBeatCandidate(id);
    setStatus(`“${name.trim()}” declared for this visit. Tag its beats below.`);
    setName(""); setFinalQuestion(""); setClosingImage("");
    setFinalLine(""); setWhatChanges(""); setWhatRemainsOpen("");
  };
  const addBeat = () => {
    const candidateId = beatCandidate || candidates[0]?.id || "";
    if (candidateId === "") { setStatus("Declare an ending candidate first, then tag its beats."); return; }
    setBeats((items) => upsertEndingBeat(items, {
      candidateId,
      sectionId: beatPart || parts[0]?.id || "",
      role: beatRole, presence: beatPresence,
      weight: wave18Num(beatWeight) ?? 2,
      note: "", evidence: "", updatedAt: 0,
    }).beats);
    setStatus("Beat tagged for this visit. The reading below counts it.");
  };

  const { headline, analysis } = report;
  const candidateName = (id: string): string =>
    candidates.find((item) => item.id === id)?.name ?? id;
  return (
    <section className="vp-tools-stack vp-tools-wave24-section" aria-label="Ending depth">
      <SectionHeading
        title="Endings: closing designs you declare"
        explanation="Candidates, their beats, landings, tails, and trailing parts."
      />
      <p className="vp-tools-note">
        Nothing is read from the text: a part is a resolution
        here only when you tag it, and a final line is one
        because you say so. Several candidates can stand side
        by side; chosen is your filing decision, kept beside
        the alternates. What you declare stays in this sheet
        until you close it.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading title="Declare an ending candidate" explanation="How this piece, or one strand of it, might land." />
      <Wave17TextField id="vp-tools-ending-name" label="Candidate name" value={name} placeholder="For example “the quiet coda”" onChange={setName} />
      <Wave17Select id="vp-tools-ending-closure" label="Closure kind" value={closureKind} options={ENDING_CLOSURE_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setClosureKind} />
      <Wave17Select id="vp-tools-ending-tone" label="Tone" value={tone} options={ENDING_TONE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setTone} />
      <Wave17Select id="vp-tools-ending-scope" label="What it ends" value={scope} options={ENDING_SCOPE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setScope} />
      <Wave17Select id="vp-tools-ending-status" label="Standing" value={statusValue} options={ENDING_CANDIDATE_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusValue} />
      <Wave17TextField id="vp-tools-ending-question" label="Final question (optional)" value={finalQuestion} placeholder="What the ending leaves asking" onChange={setFinalQuestion} />
      <Wave17TextField id="vp-tools-ending-image" label="Closing image (optional)" value={closingImage} placeholder="The picture it lands on" onChange={setClosingImage} />
      <Wave17TextField id="vp-tools-ending-line" label="Final line (optional)" value={finalLine} placeholder="As you would write it" onChange={setFinalLine} />
      <Wave17TextField id="vp-tools-ending-changes" label="What changes (optional)" value={whatChanges} placeholder="In your own words" onChange={setWhatChanges} />
      <Wave17TextField id="vp-tools-ending-open" label="What stays open (optional)" value={whatRemainsOpen} placeholder="Left open on purpose, or not yet known" onChange={setWhatRemainsOpen} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addCandidate}>Declare this candidate</button>

      <SectionHeading title="Tag a closing beat" explanation="Where one candidate's closing movement sits." />
      <Wave17Select id="vp-tools-ending-beat-candidate" label="Candidate" value={beatCandidate} options={[{ value: "", label: candidates[0]?.name ?? "Declare a candidate first" }, ...candidates.map((item) => ({ value: item.id, label: item.name }))]} onChange={setBeatCandidate} />
      <Wave17Select id="vp-tools-ending-beat-part" label="In this part" value={beatPart} options={[{ value: "", label: parts[0]?.label ?? "First part" }, ...parts.map((part) => ({ value: part.id, label: part.label }))]} onChange={setBeatPart} />
      <Wave17Select id="vp-tools-ending-beat-role" label="Beat role" value={beatRole} options={ENDING_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatRole} />
      <Wave17Select id="vp-tools-ending-beat-presence" label="Presence" value={beatPresence} options={ENDING_PRESENCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatPresence} />
      <Wave17Select id="vp-tools-ending-beat-weight" label="Weight, as you judge it" value={beatWeight} options={[{ value: "1", label: "1 — light" }, { value: "2", label: "2 — middle" }, { value: "3", label: "3 — heavy" }]} onChange={setBeatWeight} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>Tag this beat</button>
      <Wave17TextField id="vp-tools-ending-return" label="Absent parts before a return counts (optional)" value={returnAbsent} placeholder="Default stated in the reading" type="number" onChange={setReturnAbsent} />
      <Wave17TextField id="vp-tools-ending-trailing" label="Trailing parts counted after a landing (optional)" value={trailing} placeholder="Default stated in the reading" type="number" onChange={setTrailing} />

      {candidates.length > 0 && (
        <ul className="vp-tools-list">
          {candidates.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {endingClosureKindById(item.closureKind)?.name ?? item.closureKind}
                  {" · "}{endingToneById(item.tone)?.name ?? item.tone}
                  {" · "}{endingCandidateStatusById(item.status)?.name ?? item.status}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setCandidates((items) => chooseEndingCandidate(items, item.id).candidates)}>
                Choose
              </button>
              <button type="button" className="vp-tools-button" onClick={() => setCandidates((items) => removeEndingCandidate(items, item.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat, index) => (
            <li key={`${beat.candidateId}-${beat.sectionId}-${beat.role}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {candidateName(beat.candidateId)}: {endingBeatRoleById(beat.role)?.name ?? beat.role}
                </span>
                <span className="vp-tools-row__text">
                  {beat.sectionId} · {endingPresenceById(beat.presence)?.name ?? beat.presence} · weight {beat.weight}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setBeats((items) => removeEndingBeat(items, beat.candidateId, beat.sectionId, beat.role))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Candidates" value={String(headline.candidateCount)} explanation={`${headline.chosenCount} chosen, ${headline.landedCount} landed.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`${headline.taggedSectionCount} of ${headline.sectionCount} parts carry one.`} />
        <StatCard name="Turn to landing" value={headline.medianTurnToLandingSpan === null ? "not tagged" : `${formatNumber(headline.medianTurnToLandingSpan)} parts`} explanation="Median span across candidates that turn and land." />
        <StatCard name="Trailing parts" value={headline.trailingAfterChosenLanding === null ? "not tagged" : String(headline.trailingAfterChosenLanding)} explanation="Parts after the chosen candidate's last landing." />
      </div>

      <Wave19Rows
        title="Candidate by candidate"
        explanation="State, shape, spans, and tail for each candidate."
        emptyText="Declare a candidate and tag its beats to read it here."
        rows={analysis.tracks.map((track) => ({
          name: track.name,
          text: `${endingDerivedStateById(track.state)?.name ?? track.state}; ` +
            `${endingShapeById(track.shape)?.name ?? track.shape} shape; ` +
            `${track.beatCount} beats in ${track.sectionCount} parts ` +
            `(${track.turnCount} turn, ${track.landingCount} landing, ${track.tailCount} tail)` +
            (track.turnToLandingSections === null
              ? ""
              : `; turn to landing ${track.turnToLandingSections} parts`) +
            (track.tailSections === null ? "" : `; tail ${track.tailSections} parts`) +
            (track.beatsAfterFinalLine > 0
              ? `; ${track.beatsAfterFinalLine} beats after the final line`
              : "") + ".",
        }))}
      />
      <Wave19Rows
        title="Mixes across candidates"
        explanation="Closure, tone, standing, state, and shape counted."
        emptyText="Declare candidates to see the mixes here."
        rows={[
          ...analysis.closureKindMix.filter((row) => row.count > 0).map((row) => ({
            name: `Closure: ${endingClosureKindById(row.id)?.name ?? row.id}`,
            text: `${row.count} candidates (${wave17Share(row.share)}).`,
          })),
          ...analysis.toneMix.filter((row) => row.count > 0).map((row) => ({
            name: `Tone: ${endingToneById(row.id)?.name ?? row.id}`,
            text: `${row.count} candidates (${wave17Share(row.share)}).`,
          })),
          ...analysis.stateMix.filter((row) => row.count > 0).map((row) => ({
            name: `State: ${endingDerivedStateById(row.id)?.name ?? row.id}`,
            text: `${row.count} candidates (${wave17Share(row.share)}).`,
          })),
          ...analysis.shapeMix.filter((row) => row.count > 0).map((row) => ({
            name: `Shape: ${endingShapeById(row.id)?.name ?? row.id}`,
            text: `${row.count} candidates (${wave17Share(row.share)}).`,
          })),
          ...analysis.segmentTotals.map((row) => ({
            name: `Segment: ${row.segment}`,
            text: `${row.beatCount} beats (${row.turnCount} turn, ${row.landingCount} landing, ${row.tailCount} tail).`,
          })),
        ]}
      />
      <Wave19Rows
        title="Candidates sharing parts"
        explanation="Where two closing designs occupy the same parts."
        emptyText="Tag beats for two candidates to see shared parts here."
        rows={analysis.cooccurrence.filter((row) => row.sharedCount > 0).map((row) => ({
          name: `${candidateName(row.candidateAId)} with ${candidateName(row.candidateBId)}`,
          text: `${row.sharedCount} shared parts; relation ${row.relation.replace(/-/g, " ")}` +
            (row.landingSharedSectionIds.length > 0
              ? `; landings share ${row.landingSharedSectionIds.length} parts`
              : "") + ".",
        }))}
      />
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          report.notes.map((note) => note.message).join("\n") ||
            `${headline.candidateCount} ending candidates, ${headline.beatCount} beats tagged.`,
          "Copied the ending reading.",
          setStatus,
        )}
      >
        Copy ending reading
      </button>
    </section>
  );
}

/* ---------------- Reveal depth (revealDepth) ---------------- */

function RevealSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [definitions, setDefinitions] = useState<RevealDefinition[]>([]);
  const [beats, setBeats] = useState<RevealBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<RevealKind>("unspecified");
  const [statusValue, setStatusValue] = useState<RevealStatus>("planned");
  const [stance, setStance] = useState<RevealAudienceStance>("unspecified");
  const [scope, setScope] = useState<RevealScope>("document");
  const [truth, setTruth] = useState("");
  const [coverStory, setCoverStory] = useState("");
  const [readerQuestion, setReaderQuestion] = useState("");
  const [stakes, setStakes] = useState("");
  const [cost, setCost] = useState("");
  const [holders, setHolders] = useState("");
  const [subjects, setSubjects] = useState("");
  const [beatReveal, setBeatReveal] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<RevealBeatRole>("clue");
  const [beatChannel, setBeatChannel] = useState<RevealChannel>("unspecified");
  const [beatAudience, setBeatAudience] = useState<RevealAudienceState>("unspecified");
  const [beatWeight, setBeatWeight] = useState("2");
  const [learners, setLearners] = useState("");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [dormant, setDormant] = useState("");
  const [status, setStatus] = useState("");

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id, title: part.label, chapterId: "", kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildRevealDepthReport({
      definitions, beats, sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        dormantSections: wave18Num(dormant),
      },
    }),
    [definitions, beats, sections, returnAbsent, dormant],
  );

  const addDefinition = () => {
    if (name.trim() === "") { setStatus("Name the reveal first, in your own words."); return; }
    const id = `reveal-${definitions.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    setDefinitions((items) => upsertRevealDefinition(items, {
      id, name: name.trim(), kind, status: statusValue,
      audienceStance: stance, scope, scopeLabel: "",
      truth, coverStory, readerQuestion, stakes,
      costOfReveal: cost, notes: "", colorToken: "",
      holderIds: wave17Words(holders), subjectIds: wave17Words(subjects),
      linkedCharacterIds: [], linkedForeshadowIds: [],
      linkedThemeIds: [], linkedArcIds: [],
      archived: false, createdAt: 0, updatedAt: 0,
    }).definitions);
    setBeatReveal(id);
    setStatus(`“${name.trim()}” declared for this visit. Tag its beats below.`);
    setName(""); setTruth(""); setCoverStory(""); setReaderQuestion("");
    setStakes(""); setCost(""); setHolders(""); setSubjects("");
  };
  const addBeat = () => {
    const revealId = beatReveal || definitions[0]?.id || "";
    if (revealId === "") { setStatus("Declare a reveal first, then tag its beats."); return; }
    setBeats((items) => upsertRevealBeat(items, {
      revealId,
      sectionId: beatPart || parts[0]?.id || "",
      role: beatRole, channel: beatChannel, audienceState: beatAudience,
      weight: wave18Num(beatWeight) ?? 2,
      learnerIds: wave17Words(learners),
      note: "", evidence: "", updatedAt: 0,
    }).beats);
    setStatus("Beat tagged for this visit. The reading below counts it.");
  };

  const { headline, analysis } = report;
  const revealName = (id: string): string =>
    definitions.find((item) => item.id === id)?.name ?? id;
  const mixRows = <T extends string>(
    rows: readonly { id: T; count: number; share: number }[],
    prefix: string,
    label: (id: T) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${label(row.id)}`,
    text: `${row.count} reveals (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave25-section" aria-label="Reveal depth">
      <SectionHeading
        title="Reveals: secrets you declare and place"
        explanation="Setup, disclosure, aftermath, and who knows when."
      />
      <p className="vp-tools-note">
        Nothing is read from the text: a part holds a clue or a
        disclosure here only when you tag it, and who knows is
        who you say knows. Several reveals can stand side by
        side. What you declare stays in this sheet until you
        close it, and nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading title="Declare a reveal" explanation="The secret, its cover, and who holds it." />
      <Wave17TextField id="vp-tools-reveal-name" label="Reveal name" value={name} placeholder="For example “the second key”" onChange={setName} />
      <Wave17Select id="vp-tools-reveal-kind" label="Kind" value={kind} options={REVEAL_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKind} />
      <Wave17Select id="vp-tools-reveal-status" label="Standing" value={statusValue} options={REVEAL_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusValue} />
      <Wave17Select id="vp-tools-reveal-stance" label="Audience stance" value={stance} options={REVEAL_AUDIENCE_STANCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStance} />
      <Wave17Select id="vp-tools-reveal-scope" label="What it spans" value={scope} options={REVEAL_SCOPE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setScope} />
      <Wave17TextField id="vp-tools-reveal-truth" label="The truth (optional)" value={truth} placeholder="In your own words" onChange={setTruth} />
      <Wave17TextField id="vp-tools-reveal-cover" label="Cover story (optional)" value={coverStory} placeholder="What stands in its place meanwhile" onChange={setCoverStory} />
      <Wave17TextField id="vp-tools-reveal-question" label="Reader question (optional)" value={readerQuestion} placeholder="What the reader is left asking" onChange={setReaderQuestion} />
      <Wave17TextField id="vp-tools-reveal-stakes" label="Stakes (optional)" value={stakes} placeholder="What rides on it, as you state it" onChange={setStakes} />
      <Wave17TextField id="vp-tools-reveal-cost" label="Cost of revealing (optional)" value={cost} placeholder="What disclosure changes" onChange={setCost} />
      <Wave17TextField id="vp-tools-reveal-holders" label="Who already knows (comma-separated, optional)" value={holders} placeholder="Names as you use them" onChange={setHolders} />
      <Wave17TextField id="vp-tools-reveal-subjects" label="Who or what it is about (comma-separated, optional)" value={subjects} placeholder="Names as you use them" onChange={setSubjects} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDefinition}>Declare this reveal</button>

      <SectionHeading title="Tag a reveal beat" explanation="Where one reveal is seeded, told, or felt." />
      <Wave17Select id="vp-tools-reveal-beat-reveal" label="Reveal" value={beatReveal} options={[{ value: "", label: definitions[0]?.name ?? "Declare a reveal first" }, ...definitions.map((item) => ({ value: item.id, label: item.name }))]} onChange={setBeatReveal} />
      <Wave17Select id="vp-tools-reveal-beat-part" label="In this part" value={beatPart} options={[{ value: "", label: parts[0]?.label ?? "First part" }, ...parts.map((part) => ({ value: part.id, label: part.label }))]} onChange={setBeatPart} />
      <Wave17Select id="vp-tools-reveal-beat-role" label="Beat role" value={beatRole} options={REVEAL_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatRole} />
      <Wave17Select id="vp-tools-reveal-beat-channel" label="Channel" value={beatChannel} options={REVEAL_CHANNEL_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatChannel} />
      <Wave17Select id="vp-tools-reveal-beat-audience" label="Audience state after" value={beatAudience} options={REVEAL_AUDIENCE_STATE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatAudience} />
      <Wave17Select id="vp-tools-reveal-beat-weight" label="Weight, as you judge it" value={beatWeight} options={[{ value: "1", label: "1 — light" }, { value: "2", label: "2 — middle" }, { value: "3", label: "3 — heavy" }]} onChange={setBeatWeight} />
      <Wave17TextField id="vp-tools-reveal-learners" label="Who learns here (comma-separated, optional)" value={learners} placeholder="Names as you use them" onChange={setLearners} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>Tag this beat</button>
      <Wave17TextField id="vp-tools-reveal-return" label="Absent parts before a return counts (optional)" value={returnAbsent} placeholder="Default stated in the reading" type="number" onChange={setReturnAbsent} />
      <Wave17TextField id="vp-tools-reveal-dormant" label="Quiet parts before a reveal reads dormant (optional)" value={dormant} placeholder="Default stated in the reading" type="number" onChange={setDormant} />

      {definitions.length > 0 && (
        <ul className="vp-tools-list">
          {definitions.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {revealKindById(item.kind)?.name ?? item.kind}
                  {" · "}{revealStatusById(item.status)?.name ?? item.status}
                  {" · "}{revealAudienceStanceById(item.audienceStance)?.name ?? item.audienceStance}
                  {" · "}{revealScopeById(item.scope)?.name ?? item.scope}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => setRevealStatus(items, item.id, "revealed").definitions)}>
                Mark revealed
              </button>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => removeRevealDefinition(items, item.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat, index) => (
            <li key={`${beat.revealId}-${beat.sectionId}-${beat.role}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {revealName(beat.revealId)}: {revealBeatRoleById(beat.role)?.name ?? beat.role}
                </span>
                <span className="vp-tools-row__text">
                  {beat.sectionId} · {revealChannelById(beat.channel)?.name ?? beat.channel}
                  {" · "}{revealAudienceStateById(beat.audienceState)?.name ?? beat.audienceState}
                  {" · weight "}{beat.weight}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setBeats((items) => removeRevealBeat(items, beat.revealId, beat.sectionId, beat.role))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Reveals" value={String(headline.revealCount)} explanation={`${headline.revealedCount} revealed, ${headline.withheldCount} withheld.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`${headline.taggedSectionCount} of ${headline.sectionCount} parts carry one.`} />
        <StatCard name="Setup to disclosure" value={headline.medianSetupToDisclosureSpan === null ? "not tagged" : `${formatNumber(headline.medianSetupToDisclosureSpan)} parts`} explanation="Median span across reveals that seed and tell." />
        <StatCard name="Audience ahead" value={String(headline.audienceAheadCount)} explanation={`${headline.suddenCount} sudden, ${headline.slowBurnCount} slow burn.`} />
      </div>

      <Wave19Rows
        title="Reveal by reveal"
        explanation="State, shape, build, spans, and audience per reveal."
        emptyText="Declare a reveal and tag its beats to read it here."
        rows={analysis.tracks.map((track) => ({
          name: track.name,
          text: `${revealDerivedStateById(track.state)?.name ?? track.state}; ` +
            `${revealShapeById(track.shape)?.name ?? track.shape} shape; ` +
            `${revealBuildById(track.build)?.name ?? track.build} build; ` +
            `${track.beatCount} beats in ${track.sectionCount} parts ` +
            `(${track.setupCount} setup, ${track.disclosureCount} disclosure, ` +
            `${track.aftermathCount} aftermath)` +
            (track.setupToDisclosureSections === null
              ? ""
              : `; setup to disclosure ${track.setupToDisclosureSections} parts`) +
            (track.audienceLeadSections === null
              ? ""
              : `; audience lead ${track.audienceLeadSections} parts`) +
            `; audience ends ${revealAudienceStateById(track.finalAudienceState)?.name ?? track.finalAudienceState}.`,
        }))}
      />
      <Wave19Rows
        title="Mixes across reveals"
        explanation="Kind, standing, stance, state, shape, and build counted."
        emptyText="Declare reveals to see the mixes here."
        rows={[
          ...mixRows(analysis.kindMix, "Kind", (id) => revealKindById(id)?.name ?? id),
          ...mixRows(analysis.statusMix, "Standing", (id) => revealStatusById(id)?.name ?? id),
          ...mixRows(analysis.audienceStanceMix, "Stance", (id) => revealAudienceStanceById(id)?.name ?? id),
          ...mixRows(analysis.stateMix, "State", (id) => revealDerivedStateById(id)?.name ?? id),
          ...mixRows(analysis.shapeMix, "Shape", (id) => revealShapeById(id)?.name ?? id),
          ...mixRows(analysis.buildMix, "Build", (id) => revealBuildById(id)?.name ?? id),
          ...mixRows(analysis.channelMix, "Channel", (id) => revealChannelById(id)?.name ?? id),
        ]}
      />
      <Wave19Rows
        title="Reveals sharing parts"
        explanation="Where two secrets occupy the same parts."
        emptyText="Tag beats for two reveals to see shared parts here."
        rows={analysis.cooccurrence.filter((row) => row.sharedCount > 0).map((row) => ({
          name: `${revealName(row.revealAId)} with ${revealName(row.revealBId)}`,
          text: `${row.sharedCount} shared parts; relation ${row.relation.replace(/-/g, " ")}` +
            (row.disclosureSharedSectionIds.length > 0
              ? `; disclosures share ${row.disclosureSharedSectionIds.length} parts`
              : "") + ".",
        }))}
      />
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          report.notes.map((note) => note.message).join("\n") ||
            `${headline.revealCount} reveals, ${headline.beatCount} beats tagged.`,
          "Copied the reveal reading.",
          setStatus,
        )}
      >
        Copy reveal reading
      </button>
    </section>
  );
}

/* ---------------- Opening story depth (openingStoryDepth) ---------------- */

type OpeningStoryView = "all" | "candidates" | "mixes" | "sharing" | "groups";

const OPENING_STORY_VIEWS: readonly { id: OpeningStoryView; name: string; explanation: string }[] = [
  { id: "all", name: "All opening readings", explanation: "Candidates, mixes, shared parts, and groups together." },
  { id: "candidates", name: "Opening by opening", explanation: "State, shape, grounding, ignition, and lead-in per opening." },
  { id: "mixes", name: "Mixes across openings", explanation: "Entry kind, tone, standing, state, shape, and roles counted." },
  { id: "sharing", name: "Openings sharing parts", explanation: "Where two entry designs occupy the same parts." },
  { id: "groups", name: "Groups", explanation: "Candidates grouped by entry kind and by standing." },
];

function OpeningStorySection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [view, setView] = useState<OpeningStoryView>("all");
  const [candidates, setCandidates] = useState<OpeningStoryCandidate[]>([]);
  const [beats, setBeats] = useState<OpeningStoryBeat[]>([]);
  const [name, setName] = useState("");
  const [entryKind, setEntryKind] = useState<OpeningStoryEntryKind>("unspecified");
  const [tone, setTone] = useState<OpeningStoryTone>("unspecified");
  const [statusValue, setStatusValue] = useState<OpeningStoryCandidateStatus>("planned");
  const [scope, setScope] = useState<OpeningStoryScope>("document");
  const [scopeLabel, setScopeLabel] = useState("");
  const [question, setQuestion] = useState("");
  const [image, setImage] = useState("");
  const [firstLine, setFirstLine] = useState("");
  const [ordinaryWorld, setOrdinaryWorld] = useState("");
  const [disrupts, setDisrupts] = useState("");
  const [promise, setPromise] = useState("");
  const [feeling, setFeeling] = useState("");
  const [beatCandidate, setBeatCandidate] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<OpeningStoryBeatRole>("first-line");
  const [beatPresence, setBeatPresence] = useState<OpeningStoryPresence>("unspecified");
  const [beatWeight, setBeatWeight] = useState("2");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [leadIn, setLeadIn] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<OpeningStoryView, "all">): boolean => view === "all" || view === id;

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id, title: part.label, chapterId: "", kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildOpeningStoryDepthReport({
      candidates, beats, sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        leadInSections: wave18Num(leadIn),
      },
    }),
    [candidates, beats, sections, returnAbsent, leadIn],
  );

  const addCandidate = () => {
    if (name.trim() === "") { setStatus("Name the opening first, in your own words."); return; }
    const id = `opening-${candidates.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    setCandidates((items) => upsertOpeningStoryCandidate(items, {
      id, name: name.trim(), entryKind, tone, status: statusValue,
      scope, scopeLabel: scopeLabel.trim(),
      openingQuestion: question, openingImage: image, firstLine,
      ordinaryWorld, whatDisrupts: disrupts, promiseToReader: promise,
      intendedFeeling: feeling, notes: "", colorToken: "",
      firstVoiceId: null,
      linkedCharacterIds: [], linkedThemeIds: [],
      linkedForeshadowIds: [], linkedArcIds: [], linkedEndingIds: [],
      archived: false, createdAt: 0, updatedAt: 0,
    }).candidates);
    setBeatCandidate(id);
    setStatus(`“${name.trim()}” declared for this visit. Tag its beats below.`);
    setName(""); setScopeLabel(""); setQuestion(""); setImage("");
    setFirstLine(""); setOrdinaryWorld(""); setDisrupts("");
    setPromise(""); setFeeling("");
  };
  const addBeat = () => {
    const candidateId = beatCandidate || candidates[0]?.id || "";
    if (candidateId === "") { setStatus("Declare an opening first, then tag its beats."); return; }
    setBeats((items) => upsertOpeningStoryBeat(items, {
      candidateId,
      sectionId: beatPart || parts[0]?.id || "",
      role: beatRole, presence: beatPresence,
      weight: wave18Num(beatWeight) ?? 2,
      note: "", evidence: "", updatedAt: 0,
    }).beats);
    setStatus("Beat tagged for this visit. The reading below counts it.");
  };

  const { headline, analysis } = report;
  const candidateName = (id: string): string =>
    candidates.find((item) => item.id === id)?.name ?? id;
  const mixRows = <T extends string>(
    rows: readonly { id: T; count: number; share: number }[],
    prefix: string,
    label: (id: T) => string,
    unit: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${label(row.id)}`,
    text: `${row.count} ${unit} (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave26-section" aria-label="Opening story depth">
      <SectionHeading
        title="Openings: entry designs you declare and place"
        explanation="Entry kind, grounding, ignition, promise, and lead-in."
      />
      <p className="vp-tools-note">
        Nothing is read from the text: a part holds a first
        line, grounding, or ignition here only when you tag
        it, and several openings can stand side by side as
        alternates. Chosen is your filing decision, never a
        verdict. What you declare stays in this sheet until
        you close it, and nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which opening reading to show" options={OPENING_STORY_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="Declare an opening" explanation="How it enters, what it asks, and what it promises." />
      <Wave17TextField id="vp-tools-opening-name" label="Opening name" value={name} placeholder="For example “the harbour bell, already ringing”" onChange={setName} />
      <Wave17Select id="vp-tools-opening-kind" label="Entry kind" value={entryKind} options={OPENING_STORY_ENTRY_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setEntryKind} />
      <Wave17Select id="vp-tools-opening-tone" label="Tone" value={tone} options={OPENING_STORY_TONE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setTone} />
      <Wave17Select id="vp-tools-opening-status" label="Standing" value={statusValue} options={OPENING_STORY_CANDIDATE_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusValue} />
      <Wave17Select id="vp-tools-opening-scope" label="What it opens" value={scope} options={OPENING_STORY_SCOPE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setScope} />
      <Wave17TextField id="vp-tools-opening-scope-label" label="Which one, in your words (optional)" value={scopeLabel} placeholder="For example a storyline or character name" onChange={setScopeLabel} />
      <Wave17TextField id="vp-tools-opening-question" label="Opening question (optional)" value={question} placeholder="What the reader is left asking" onChange={setQuestion} />
      <Wave17TextField id="vp-tools-opening-image" label="Opening image (optional)" value={image} placeholder="The picture it opens on" onChange={setImage} />
      <Wave17TextField id="vp-tools-opening-first-line" label="Intended first line (optional)" value={firstLine} placeholder="As you mean it to stand" onChange={setFirstLine} />
      <Wave17TextField id="vp-tools-opening-ordinary" label="Ordinary world (optional)" value={ordinaryWorld} placeholder="Normal life before the break" onChange={setOrdinaryWorld} />
      <Wave17TextField id="vp-tools-opening-disrupts" label="What disrupts it (optional)" value={disrupts} placeholder="What breaks the ordinary run" onChange={setDisrupts} />
      <Wave17TextField id="vp-tools-opening-promise" label="Promise to the reader (optional)" value={promise} placeholder="The contract the rest owes" onChange={setPromise} />
      <Wave17TextField id="vp-tools-opening-feeling" label="Feeling struck first (optional)" value={feeling} placeholder="In your own words" onChange={setFeeling} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addCandidate}>Declare this opening</button>

      <SectionHeading title="Tag an opening beat" explanation="Where one opening enters, grounds, or ignites." />
      <Wave17Select id="vp-tools-opening-beat-candidate" label="Opening" value={beatCandidate} options={[{ value: "", label: candidates[0]?.name ?? "Declare an opening first" }, ...candidates.map((item) => ({ value: item.id, label: item.name }))]} onChange={setBeatCandidate} />
      <Wave17Select id="vp-tools-opening-beat-part" label="In this part" value={beatPart} options={[{ value: "", label: parts[0]?.label ?? "First part" }, ...parts.map((part) => ({ value: part.id, label: part.label }))]} onChange={setBeatPart} />
      <Wave17Select id="vp-tools-opening-beat-role" label="Beat role" value={beatRole} options={OPENING_STORY_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatRole} />
      <Wave17Select id="vp-tools-opening-beat-presence" label="Presence" value={beatPresence} options={OPENING_STORY_PRESENCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatPresence} />
      <Wave17Select id="vp-tools-opening-beat-weight" label="Weight, as you judge it" value={beatWeight} options={[{ value: "1", label: "1 — light" }, { value: "2", label: "2 — middle" }, { value: "3", label: "3 — heavy" }]} onChange={setBeatWeight} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>Tag this beat</button>
      <Wave17TextField id="vp-tools-opening-return" label="Absent parts before a return counts (optional)" value={returnAbsent} placeholder="Default stated in the reading" type="number" onChange={setReturnAbsent} />
      <Wave17TextField id="vp-tools-opening-leadin" label="Lead-in parts before a note (optional)" value={leadIn} placeholder="Default stated in the reading" type="number" onChange={setLeadIn} />

      {candidates.length > 0 && (
        <ul className="vp-tools-list">
          {candidates.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {openingStoryEntryKindById(item.entryKind)?.name ?? item.entryKind}
                  {" · "}{openingStoryCandidateStatusById(item.status)?.name ?? item.status}
                  {" · "}{openingStoryScopeById(item.scope)?.name ?? item.scope}
                  {item.scopeLabel !== "" ? `: ${item.scopeLabel}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setCandidates((items) => chooseOpeningStoryCandidate(items, item.id).candidates)}>
                Mark chosen
              </button>
              <button type="button" className="vp-tools-button" onClick={() => setCandidates((items) => removeOpeningStoryCandidate(items, item.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat, index) => (
            <li key={`${beat.candidateId}-${beat.sectionId}-${beat.role}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {candidateName(beat.candidateId)}: {openingStoryBeatRoleById(beat.role)?.name ?? beat.role}
                </span>
                <span className="vp-tools-row__text">
                  {beat.sectionId} · {openingStoryPresenceById(beat.presence)?.name ?? beat.presence}
                  {" · weight "}{beat.weight}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setBeats((items) => removeOpeningStoryBeat(items, beat.candidateId, beat.sectionId, beat.role))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Openings" value={String(headline.candidateCount)} explanation={`${headline.chosenCount} chosen, ${headline.launchedCount} launched in beats.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`${headline.taggedSectionCount} of ${headline.sectionCount} parts carry one.`} />
        <StatCard name="Grounding to ignition" value={headline.medianGroundingToIgnitionSpan === null ? "not tagged" : `${formatNumber(headline.medianGroundingToIgnitionSpan)} parts`} explanation="Median span across openings that ground and ignite." />
        <StatCard name="Chosen lead-in" value={headline.leadInBeforeChosenIgnition === null ? "not tagged" : `${headline.leadInBeforeChosenIgnition} parts`} explanation={`${headline.initialCount} openings begin with the document.`} />
      </div>

      {show("candidates") && (
        <Wave19Rows
          title="Opening by opening"
          explanation="State, shape, spans, and declared fields per opening."
          emptyText="Declare an opening and tag its beats to read it here."
          rows={analysis.tracks.map((track) => ({
            name: track.name,
            text: `${openingStoryDerivedStateById(track.state)?.name ?? track.state}; ` +
              `${openingStoryShapeById(track.shape)?.name ?? track.shape} shape; ` +
              `${track.beatCount} beats in ${track.sectionCount} parts ` +
              `(${track.entryCount} entry, ${track.groundingCount} grounding, ` +
              `${track.ignitionCount} ignition)` +
              (track.groundingToIgnitionSections === null
                ? ""
                : `; grounding to ignition ${track.groundingToIgnitionSections} parts`) +
              (track.sectionsBeforeFirstBeat === null
                ? ""
                : `; ${track.sectionsBeforeFirstBeat} parts before its first beat`) +
              `; ${track.declaredFields.length} fields declared` +
              (track.statusMismatch ? "; standing and beats tell different stories" : "") + ".",
          }))}
        />
      )}
      {show("mixes") && (
        <Wave19Rows
          title="Mixes across openings"
          explanation="Entry kind, tone, standing, state, shape, roles."
          emptyText="Declare openings to see the mixes here."
          rows={[
            ...mixRows(analysis.entryKindMix, "Entry kind", (id) => openingStoryEntryKindById(id)?.name ?? id, "openings"),
            ...mixRows(analysis.toneMix, "Tone", (id) => openingStoryToneById(id)?.name ?? id, "openings"),
            ...mixRows(analysis.statusMix, "Standing", (id) => openingStoryCandidateStatusById(id)?.name ?? id, "openings"),
            ...mixRows(analysis.scopeMix, "Scope", (id) => openingStoryScopeById(id)?.name ?? id, "openings"),
            ...mixRows(analysis.stateMix, "State", (id) => openingStoryDerivedStateById(id)?.name ?? id, "openings"),
            ...mixRows(analysis.shapeMix, "Shape", (id) => openingStoryShapeById(id)?.name ?? id, "openings"),
            ...mixRows(analysis.roleMix, "Beat role", (id) => openingStoryBeatRoleById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.presenceMix, "Presence", (id) => openingStoryPresenceById(id)?.name ?? id, "beats"),
          ]}
        />
      )}
      {show("sharing") && (
        <Wave19Rows
          title="Openings sharing parts"
          explanation="Where two entry designs occupy the same parts."
          emptyText="Tag beats for two openings to see shared parts here."
          rows={analysis.cooccurrence.filter((row) => row.sharedCount > 0).map((row) => ({
            name: `${candidateName(row.candidateAId)} with ${candidateName(row.candidateBId)}`,
            text: `${row.sharedCount} shared parts; relation ${row.relation}` +
              (row.ignitionSharedSectionIds.length > 0
                ? `; ignitions share ${row.ignitionSharedSectionIds.length} parts`
                : "") + ".",
          }))}
        />
      )}
      {show("groups") && (
        <Wave19Rows
          title="Groups by kind and standing"
          explanation="Beats, launches, and spans inside each group."
          emptyText="Declare openings to group them here."
          rows={[
            ...report.byEntryKind.map((row) => ({
              name: `Entry kind: ${openingStoryEntryKindById(row.key)?.name ?? row.key}`,
              text: `${row.candidateCount} openings, ${row.beatCount} beats, ` +
                `${row.launchedCount} launched, ${row.chosenCount} chosen.`,
            })),
            ...report.byStatus.map((row) => ({
              name: `Standing: ${openingStoryCandidateStatusById(row.key)?.name ?? row.key}`,
              text: `${row.candidateCount} openings, ${row.beatCount} beats, ` +
                `${row.entryCount} entry, ${row.groundingCount} grounding, ` +
                `${row.ignitionCount} ignition.`,
            })),
          ]}
        />
      )}
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          report.notes.map((note) => note.message).join("\n") ||
            `${headline.candidateCount} openings, ${headline.beatCount} beats tagged.`,
          "Copied the opening reading.",
          setStatus,
        )}
      >
        Copy opening reading
      </button>
    </section>
  );
}

/* ---------------- Climax depth (climaxDepth) ---------------- */

type ClimaxView = "all" | "peaks" | "mixes" | "sharing" | "groups";

const CLIMAX_VIEWS: readonly { id: ClimaxView; name: string; explanation: string }[] = [
  { id: "all", name: "All climax readings", explanation: "Peaks, mixes, shared parts, and groups together." },
  { id: "peaks", name: "Peak by peak", explanation: "State, shape, build, release, and threads per peak." },
  { id: "mixes", name: "Mixes across peaks", explanation: "Kind, stakes, standing, state, shape, and roles counted." },
  { id: "sharing", name: "Peaks sharing parts", explanation: "Where two declared peaks occupy the same parts." },
  { id: "groups", name: "Groups", explanation: "Peaks grouped by kind, standing, and part group." },
];

function ClimaxSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [view, setView] = useState<ClimaxView>("all");
  const [definitions, setDefinitions] = useState<ClimaxDefinition[]>([]);
  const [beats, setBeats] = useState<ClimaxBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ClimaxKind>("unspecified");
  const [statusValue, setStatusValue] = useState<ClimaxStatus>("planned");
  const [stakesKind, setStakesKind] = useState<ClimaxStakesKind>("unspecified");
  const [scope, setScope] = useState<ClimaxScope>("document");
  const [scopeLabel, setScopeLabel] = useState("");
  const [question, setQuestion] = useState("");
  const [stakes, setStakes] = useState("");
  const [choicePoint, setChoicePoint] = useState("");
  const [cost, setCost] = useState("");
  const [reversal, setReversal] = useState("");
  const [outcome, setOutcome] = useState("");
  const [whatChanges, setWhatChanges] = useState("");
  const [targetPercent, setTargetPercent] = useState("");
  const [participants, setParticipants] = useState("");
  const [costBearers, setCostBearers] = useState("");
  const [unresolvedThreads, setUnresolvedThreads] = useState("");
  const [beatClimax, setBeatClimax] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<ClimaxBeatRole>("peak");
  const [beatPressure, setBeatPressure] = useState<ClimaxPressure>("unspecified");
  const [beatChoice, setBeatChoice] = useState<ClimaxChoiceState>("unspecified");
  const [beatCost, setBeatCost] = useState<ClimaxCostState>("unspecified");
  const [beatWeight, setBeatWeight] = useState("2");
  const [beatPeople, setBeatPeople] = useState("");
  const [beatThreads, setBeatThreads] = useState("");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [dormant, setDormant] = useState("");
  const [peakCluster, setPeakCluster] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<ClimaxView, "all">): boolean => view === "all" || view === id;

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id, title: part.label, chapterId: "", kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildClimaxDepthReport({
      definitions, beats, sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        dormantSections: wave18Num(dormant),
        peakClusterSections: wave18Num(peakCluster),
      },
    }),
    [definitions, beats, sections, returnAbsent, dormant, peakCluster],
  );

  const addDefinition = () => {
    if (name.trim() === "") { setStatus("Name the peak first, in your own words."); return; }
    const id = `climax-${definitions.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const target = wave18Num(targetPercent);
    setDefinitions((items) => upsertClimaxDefinition(items, {
      id, name: name.trim(), kind, status: statusValue,
      stakesKind, scope, scopeLabel: scopeLabel.trim(),
      centralQuestion: question, stakes, choicePoint, cost,
      reversal, outcome, whatChanges, notes: "", colorToken: "",
      targetPosition: target === undefined
        ? null : Math.min(100, Math.max(0, target)) / 100,
      participantIds: wave17Words(participants),
      costBearerIds: wave17Words(costBearers),
      unresolvedThreadIds: wave17Words(unresolvedThreads),
      linkedCharacterIds: [], linkedConflictIds: [],
      linkedRevealIds: [], linkedEndingIds: [],
      linkedArcIds: [], linkedForeshadowIds: [],
      archived: false, createdAt: 0, updatedAt: 0,
    }).definitions);
    setBeatClimax(id);
    setStatus(`“${name.trim()}” declared for this visit. Tag its beats below.`);
    setName(""); setScopeLabel(""); setQuestion(""); setStakes("");
    setChoicePoint(""); setCost(""); setReversal(""); setOutcome("");
    setWhatChanges(""); setTargetPercent(""); setParticipants("");
    setCostBearers(""); setUnresolvedThreads("");
  };
  const addBeat = () => {
    const climaxId = beatClimax || definitions[0]?.id || "";
    if (climaxId === "") { setStatus("Declare a peak first, then tag its beats."); return; }
    setBeats((items) => upsertClimaxBeat(items, {
      climaxId,
      sectionId: beatPart || parts[0]?.id || "",
      role: beatRole, pressure: beatPressure,
      choiceState: beatChoice, costState: beatCost,
      weight: wave18Num(beatWeight) ?? 2,
      participantIds: wave17Words(beatPeople),
      openThreadIds: wave17Words(beatThreads),
      note: "", evidence: "", updatedAt: 0,
    }).beats);
    setStatus("Beat tagged for this visit. The reading below counts it.");
  };

  const { headline, analysis } = report;
  const climaxName = (id: string): string =>
    definitions.find((item) => item.id === id)?.name ?? id;
  const mixRows = <T extends string>(
    rows: readonly { id: T; count: number; share: number }[],
    prefix: string,
    label: (id: T) => string,
    unit: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${label(row.id)}`,
    text: `${row.count} ${unit} (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave27-section" aria-label="Climax depth">
      <SectionHeading
        title="Climaxes: peaks you declare and place"
        explanation="Build, crest, release, choice, cost, and open threads."
      />
      <p className="vp-tools-note">
        Nothing is read from the text: a part holds escalation,
        a peak, or release here only when you tag it, and
        several peaks can stand side by side. Peaked and
        deferred are your filing decisions, never verdicts.
        What you declare stays in this sheet until you close
        it, and nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which climax reading to show" options={CLIMAX_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="Declare a peak" explanation="What is at stake, forced, paid, and turned." />
      <Wave17TextField id="vp-tools-climax-name" label="Peak name" value={name} placeholder="For example “the harbour confrontation”" onChange={setName} />
      <Wave17Select id="vp-tools-climax-kind" label="Peak kind" value={kind} options={CLIMAX_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKind} />
      <Wave17Select id="vp-tools-climax-status" label="Standing" value={statusValue} options={CLIMAX_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusValue} />
      <Wave17Select id="vp-tools-climax-stakes-kind" label="Where the stakes land" value={stakesKind} options={CLIMAX_STAKES_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStakesKind} />
      <Wave17Select id="vp-tools-climax-scope" label="What it peaks" value={scope} options={CLIMAX_SCOPE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setScope} />
      <Wave17TextField id="vp-tools-climax-scope-label" label="Which one, in your words (optional)" value={scopeLabel} placeholder="For example a storyline or character name" onChange={setScopeLabel} />
      <Wave17TextField id="vp-tools-climax-question" label="Question the peak forces (optional)" value={question} placeholder="In your own words" onChange={setQuestion} />
      <Wave17TextField id="vp-tools-climax-stakes" label="What is at stake (optional)" value={stakes} placeholder="The specifics beside the label above" onChange={setStakes} />
      <Wave17TextField id="vp-tools-climax-choice" label="Choice it forces (optional)" value={choicePoint} placeholder="Empty is fine — some peaks happen to a character" onChange={setChoicePoint} />
      <Wave17TextField id="vp-tools-climax-cost" label="What it costs (optional)" value={cost} placeholder="And the shape of the payment" onChange={setCost} />
      <Wave17TextField id="vp-tools-climax-reversal" label="Reversal it turns on (optional)" value={reversal} placeholder="What flips, from what to what" onChange={setReversal} />
      <Wave17TextField id="vp-tools-climax-outcome" label="How it comes out (optional)" value={outcome} placeholder="As declared, beside the beats" onChange={setOutcome} />
      <Wave17TextField id="vp-tools-climax-changes" label="What is different after (optional)" value={whatChanges} placeholder="Because the peak happened" onChange={setWhatChanges} />
      <Wave17TextField id="vp-tools-climax-target" label="Where it should sit, percent through (optional)" value={targetPercent} placeholder="0 to 100; drift is described, never scored" type="number" onChange={setTargetPercent} />
      <Wave17TextField id="vp-tools-climax-participants" label="Who is present (comma-separated, optional)" value={participants} placeholder="Your own word for each person" onChange={setParticipants} />
      <Wave17TextField id="vp-tools-climax-bearers" label="Who bears the cost (comma-separated, optional)" value={costBearers} placeholder="Even someone not in the room" onChange={setCostBearers} />
      <Wave17TextField id="vp-tools-climax-threads" label="Threads unresolved at the peak (comma-separated, optional)" value={unresolvedThreads} placeholder="Your own word for each thread" onChange={setUnresolvedThreads} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDefinition}>Declare this peak</button>

      <SectionHeading title="Tag a climax beat" explanation="Where pressure builds, crests, or releases." />
      <Wave17Select id="vp-tools-climax-beat-peak" label="Peak" value={beatClimax} options={[{ value: "", label: definitions[0]?.name ?? "Declare a peak first" }, ...definitions.map((item) => ({ value: item.id, label: item.name }))]} onChange={setBeatClimax} />
      <Wave17Select id="vp-tools-climax-beat-part" label="In this part" value={beatPart} options={[{ value: "", label: parts[0]?.label ?? "First part" }, ...parts.map((part) => ({ value: part.id, label: part.label }))]} onChange={setBeatPart} />
      <Wave17Select id="vp-tools-climax-beat-role" label="Beat role" value={beatRole} options={CLIMAX_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatRole} />
      <Wave17Select id="vp-tools-climax-beat-pressure" label="Pressure after the beat" value={beatPressure} options={CLIMAX_PRESSURE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatPressure} />
      <Wave17Select id="vp-tools-climax-beat-choice" label="Choice state there" value={beatChoice} options={CLIMAX_CHOICE_STATE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatChoice} />
      <Wave17Select id="vp-tools-climax-beat-cost" label="Cost state there" value={beatCost} options={CLIMAX_COST_STATE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatCost} />
      <Wave17Select id="vp-tools-climax-beat-weight" label="Weight, as you judge it" value={beatWeight} options={[{ value: "1", label: "1 — light" }, { value: "2", label: "2 — middle" }, { value: "3", label: "3 — heavy" }]} onChange={setBeatWeight} />
      <Wave17TextField id="vp-tools-climax-beat-people" label="Who is present (comma-separated, optional)" value={beatPeople} placeholder="As you judge it" onChange={setBeatPeople} />
      <Wave17TextField id="vp-tools-climax-beat-threads" label="Threads open here (comma-separated, optional)" value={beatThreads} placeholder="Read at the peak from its own tags" onChange={setBeatThreads} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>Tag this beat</button>
      <Wave17TextField id="vp-tools-climax-return" label="Absent parts before a return counts (optional)" value={returnAbsent} placeholder="Default 2 parts" type="number" onChange={setReturnAbsent} />
      <Wave17TextField id="vp-tools-climax-dormant" label="Quiet parts before a peak reads dormant (optional)" value={dormant} placeholder="Default 3 parts" type="number" onChange={setDormant} />
      <Wave17TextField id="vp-tools-climax-cluster" label="Parts within which peaks cluster (optional)" value={peakCluster} placeholder="Default 1 part" type="number" onChange={setPeakCluster} />

      {definitions.length > 0 && (
        <ul className="vp-tools-list">
          {definitions.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {climaxKindById(item.kind)?.name ?? item.kind}
                  {" · "}{climaxStatusById(item.status)?.name ?? item.status}
                  {" · "}{climaxScopeById(item.scope)?.name ?? item.scope}
                  {item.scopeLabel !== "" ? `: ${item.scopeLabel}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => setClimaxStatus(items, item.id, "peaked").definitions)}>
                Mark peaked
              </button>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => removeClimaxDefinition(items, item.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat, index) => (
            <li key={`${beat.climaxId}-${beat.sectionId}-${beat.role}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {climaxName(beat.climaxId)}: {climaxBeatRoleById(beat.role)?.name ?? beat.role}
                </span>
                <span className="vp-tools-row__text">
                  {beat.sectionId} · {climaxPressureById(beat.pressure)?.name ?? beat.pressure}
                  {" · weight "}{beat.weight}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setBeats((items) => removeClimaxBeat(items, beat.climaxId, beat.sectionId, beat.role))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Peaks" value={String(headline.climaxCount)} explanation={`${headline.peakedCount} peaked, ${headline.deferredCount} deferred.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`${headline.taggedSectionCount} of ${headline.sectionCount} parts carry one.`} />
        <StatCard name="Build to peak" value={headline.medianBuildToPeakSpan === null ? "not tagged" : `${formatNumber(headline.medianBuildToPeakSpan)} parts`} explanation="Median span across peaks that build and crest." />
        <StatCard name="Peak spacing" value={headline.medianPeakGap === null ? "not tagged" : `${formatNumber(headline.medianPeakGap)} parts`} explanation={`${headline.longestPeakFreeRun} parts in the longest peak-free run.`} />
      </div>

      {show("peaks") && (
        <Wave19Rows
          title="Peak by peak"
          explanation="State, shape, spans, threads, and declared fields."
          emptyText="Declare a peak and tag its beats to read it here."
          rows={analysis.tracks.map((track) => ({
            name: track.name,
            text: `${climaxDerivedStateById(track.state)?.name ?? track.state}; ` +
              `${climaxShapeById(track.shape)?.name ?? track.shape} shape; ` +
              `${climaxBuildById(track.build)?.name ?? track.build} build, ` +
              `${climaxReleaseById(track.release)?.name ?? track.release} release; ` +
              `${track.beatCount} beats in ${track.sectionCount} parts ` +
              `(${track.buildCount} build, ${track.turnCount} turn, ` +
              `${track.peakCount} peak, ${track.releaseCount} release)` +
              (track.buildToPeakSections === null
                ? ""
                : `; build to peak ${track.buildToPeakSections} parts`) +
              (track.peakToReleaseSections === null
                ? ""
                : `; peak to release ${track.peakToReleaseSections} parts`) +
              (track.unresolvedAtPeakThreadIds.length > 0
                ? `; unresolved at peak: ${track.unresolvedAtPeakThreadIds.join(", ")}`
                : "") +
              `; ${track.declaredFields.length} fields declared` +
              (track.statusMismatch ? "; standing and beats tell different stories" : "") + ".",
          }))}
        />
      )}
      {show("mixes") && (
        <Wave19Rows
          title="Mixes across peaks"
          explanation="Kind, stakes, standing, state, shape, build, roles."
          emptyText="Declare peaks to see the mixes here."
          rows={[
            ...mixRows(analysis.kindMix, "Kind", (id) => climaxKindById(id)?.name ?? id, "peaks"),
            ...mixRows(analysis.statusMix, "Standing", (id) => climaxStatusById(id)?.name ?? id, "peaks"),
            ...mixRows(analysis.stakesKindMix, "Stakes", (id) => climaxStakesKindById(id)?.name ?? id, "peaks"),
            ...mixRows(analysis.scopeMix, "Scope", (id) => climaxScopeById(id)?.name ?? id, "peaks"),
            ...mixRows(analysis.stateMix, "State", (id) => climaxDerivedStateById(id)?.name ?? id, "peaks"),
            ...mixRows(analysis.shapeMix, "Shape", (id) => climaxShapeById(id)?.name ?? id, "peaks"),
            ...mixRows(analysis.buildMix, "Build", (id) => climaxBuildById(id)?.name ?? id, "peaks"),
            ...mixRows(analysis.releaseMix, "Release", (id) => climaxReleaseById(id)?.name ?? id, "peaks"),
            ...mixRows(analysis.roleMix, "Beat role", (id) => climaxBeatRoleById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.pressureMix, "Pressure", (id) => climaxPressureById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.choiceStateMix, "Choice state", (id) => climaxChoiceStateById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.costStateMix, "Cost state", (id) => climaxCostStateById(id)?.name ?? id, "beats"),
            ...analysis.segmentTotals.map((row) => ({
              name: `${row.segment} third`,
              text: `${row.beatCount} beats: ${row.buildCount} build, ` +
                `${row.turnCount} turn, ${row.peakCount} peak, ${row.releaseCount} release.`,
            })),
          ]}
        />
      )}
      {show("sharing") && (
        <Wave19Rows
          title="Peaks sharing parts"
          explanation="Where two declared peaks occupy the same parts."
          emptyText="Tag beats for two peaks to see shared parts here."
          rows={analysis.cooccurrence.filter((row) => row.sharedCount > 0).map((row) => ({
            name: `${climaxName(row.climaxAId)} with ${climaxName(row.climaxBId)}`,
            text: `${row.sharedCount} shared parts; relation ${row.relation.replace(/-/g, " ")}` +
              (row.peakSharedSectionIds.length > 0
                ? `; peaks share ${row.peakSharedSectionIds.length} parts`
                : "") + ".",
          }))}
        />
      )}
      {show("groups") && (
        <Wave19Rows
          title="Groups by kind and standing"
          explanation="Beats, crests, and build spans inside each group."
          emptyText="Declare peaks to group them here."
          rows={[
            ...report.byKind.map((row) => ({
              name: `Kind: ${climaxKindById(row.key)?.name ?? row.key}`,
              text: `${row.climaxCount} peaks, ${row.beatCount} beats, ` +
                `${row.peakedCount} peaked, ${row.deferredCount} deferred.`,
            })),
            ...report.byStatus.map((row) => ({
              name: `Standing: ${climaxStatusById(row.key)?.name ?? row.key}`,
              text: `${row.climaxCount} peaks, ${row.beatCount} beats, ` +
                `${row.buildCount} build, ${row.peakCount} peak, ${row.releaseCount} release.`,
            })),
            ...report.byChapter.map((row) => ({
              name: `Part group: ${row.key || "ungrouped"}`,
              text: `${row.climaxCount} peaks, ${row.beatCount} beats across ` +
                `${row.sectionCount} parts.`,
            })),
          ]}
        />
      )}
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          report.notes.map((note) => note.message).join("\n") ||
            `${headline.climaxCount} peaks, ${headline.beatCount} beats tagged.`,
          "Copied the climax reading.",
          setStatus,
        )}
      >
        Copy climax reading
      </button>
    </section>
  );
}

/* ---------------- Backstory depth (backstoryDepth) ---------------- */

type BackstoryView = "all" | "pasts" | "knowledge" | "mixes" | "sharing" | "groups";

const BACKSTORY_VIEWS: readonly { id: BackstoryView; name: string; explanation: string }[] = [
  { id: "all", name: "All backstory readings", explanation: "Pasts, who knows, mixes, shared parts, and groups together." },
  { id: "pasts", name: "Past by past", explanation: "State, reveal shape, drip, disclosure, and threads per past." },
  { id: "knowledge", name: "Who knows what", explanation: "Knowers, keepers, learners, and who is still unaware." },
  { id: "mixes", name: "Mixes across pasts", explanation: "Kind, standing, distance, scope, state, and roles counted." },
  { id: "sharing", name: "Pasts sharing parts", explanation: "Where two declared pasts occupy the same parts." },
  { id: "groups", name: "Groups", explanation: "Pasts grouped by kind, standing, and part group." },
];

function BackstorySection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [view, setView] = useState<BackstoryView>("all");
  const [definitions, setDefinitions] = useState<BackstoryDefinition[]>([]);
  const [beats, setBeats] = useState<BackstoryBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<BackstoryKind>("unspecified");
  const [statusValue, setStatusValue] = useState<BackstoryStatus>("planned");
  const [distance, setDistance] = useState<BackstoryTemporalDistance>("unspecified");
  const [scope, setScope] = useState<BackstoryScope>("document");
  const [scopeLabel, setScopeLabel] = useState("");
  const [pastEvent, setPastEvent] = useState("");
  const [whenLabel, setWhenLabel] = useState("");
  const [whereLabel, setWhereLabel] = useState("");
  const [presentPressure, setPresentPressure] = useState("");
  const [legacy, setLegacy] = useState("");
  const [openQuestion, setOpenQuestion] = useState("");
  const [intendedReveal, setIntendedReveal] = useState("");
  const [intendedAudience, setIntendedAudience] = useState<BackstoryAudience>("unspecified");
  const [whatChanges, setWhatChanges] = useState("");
  const [targetPercent, setTargetPercent] = useState("");
  const [subjects, setSubjects] = useState("");
  const [knowers, setKnowers] = useState("");
  const [unaware, setUnaware] = useState("");
  const [keepers, setKeepers] = useState("");
  const [unresolvedThreads, setUnresolvedThreads] = useState("");
  const [presentLinks, setPresentLinks] = useState("");
  const [beatBackstory, setBeatBackstory] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<BackstoryBeatRole>("hint");
  const [beatDisclosure, setBeatDisclosure] = useState<BackstoryDisclosure>("hinted");
  const [beatAudience, setBeatAudience] = useState<BackstoryAudience>("reader");
  const [beatReliability, setBeatReliability] = useState<BackstoryReliability>("unspecified");
  const [beatWeight, setBeatWeight] = useState("2");
  const [beatPresent, setBeatPresent] = useState("");
  const [beatLearners, setBeatLearners] = useState("");
  const [beatUnaware, setBeatUnaware] = useState("");
  const [beatPresentBeats, setBeatPresentBeats] = useState("");
  const [beatThreads, setBeatThreads] = useState("");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [dormant, setDormant] = useState("");
  const [revealCluster, setRevealCluster] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<BackstoryView, "all">): boolean => view === "all" || view === id;

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id, title: part.label, chapterId: "", kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildBackstoryDepthReport({
      definitions, beats, sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        dormantSections: wave18Num(dormant),
        revealClusterSections: wave18Num(revealCluster),
      },
    }),
    [definitions, beats, sections, returnAbsent, dormant, revealCluster],
  );

  const addDefinition = () => {
    if (name.trim() === "") { setStatus("Name the past event first, in your own words."); return; }
    const id = `backstory-${definitions.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const target = wave18Num(targetPercent);
    setDefinitions((items) => upsertBackstoryDefinition(items, {
      id, name: name.trim(), kind, status: statusValue,
      temporalDistance: distance, scope, scopeLabel: scopeLabel.trim(),
      pastEvent, whenLabel, whereLabel, presentPressure, legacy,
      openQuestion, intendedReveal, intendedAudience, whatChangesWhenKnown: whatChanges,
      notes: "", colorToken: "",
      targetRevealPosition: target === undefined
        ? null : Math.min(100, Math.max(0, target)) / 100,
      subjectIds: wave17Words(subjects),
      knowerIds: wave17Words(knowers),
      unawareIds: wave17Words(unaware),
      keeperIds: wave17Words(keepers),
      unresolvedThreadIds: wave17Words(unresolvedThreads),
      linkedPresentBeatIds: wave17Words(presentLinks),
      linkedCharacterIds: [], linkedConflictIds: [],
      linkedRevealIds: [], linkedClimaxIds: [],
      linkedArcIds: [], linkedForeshadowIds: [], linkedEndingIds: [],
      archived: false, createdAt: 0, updatedAt: 0,
    }).definitions);
    setBeatBackstory(id);
    setStatus(`“${name.trim()}” declared for this visit. Tag where it surfaces below.`);
    setName(""); setScopeLabel(""); setPastEvent(""); setWhenLabel("");
    setWhereLabel(""); setPresentPressure(""); setLegacy("");
    setOpenQuestion(""); setIntendedReveal(""); setWhatChanges("");
    setTargetPercent(""); setSubjects(""); setKnowers(""); setUnaware("");
    setKeepers(""); setUnresolvedThreads(""); setPresentLinks("");
  };
  const addBeat = () => {
    const backstoryId = beatBackstory || definitions[0]?.id || "";
    if (backstoryId === "") { setStatus("Declare a past first, then tag its beats."); return; }
    setBeats((items) => upsertBackstoryBeat(items, {
      backstoryId,
      sectionId: beatPart || parts[0]?.id || "",
      role: beatRole, disclosure: beatDisclosure,
      audience: beatAudience, reliability: beatReliability,
      weight: wave18Num(beatWeight) ?? 2,
      presentIds: wave17Words(beatPresent),
      learnerIds: wave17Words(beatLearners),
      stillUnawareIds: wave17Words(beatUnaware),
      presentBeatIds: wave17Words(beatPresentBeats),
      openThreadIds: wave17Words(beatThreads),
      note: "", evidence: "", updatedAt: 0,
    }).beats);
    setStatus("Beat tagged for this visit. The reading below counts it.");
  };

  const { headline, analysis } = report;
  const backstoryName = (id: string): string =>
    definitions.find((item) => item.id === id)?.name ?? id;
  const mixRows = <T extends string>(
    rows: readonly { id: T; count: number; share: number }[],
    prefix: string,
    label: (id: T) => string,
    unit: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${label(row.id)}`,
    text: `${row.count} ${unit} (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave28-section" aria-label="Backstory depth">
      <SectionHeading
        title="Backstory: pasts you declare and place"
        explanation="Seeding, showing, withholding, revealing, and who knows."
      />
      <p className="vp-tools-note">
        Nothing is read from the text: a part holds a hint, a
        flashback, or a reveal here only when you tag it, and
        nobody knows anything here unless you declare or tag
        them as knowing. Revealed and withheld are your filing
        decisions, never verdicts. What you declare stays in
        this sheet until you close it, and nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which backstory reading to show" options={BACKSTORY_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="Declare a past event" explanation="What happened, whose it is, and who already knows." />
      <Wave17TextField id="vp-tools-backstory-name" label="Past name" value={name} placeholder="For example “the night the harbour burned”" onChange={setName} />
      <Wave17Select id="vp-tools-backstory-kind" label="Past kind" value={kind} options={BACKSTORY_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKind} />
      <Wave17Select id="vp-tools-backstory-status" label="Standing" value={statusValue} options={BACKSTORY_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusValue} />
      <Wave17Select id="vp-tools-backstory-distance" label="How far back it sits" value={distance} options={BACKSTORY_TEMPORAL_DISTANCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setDistance} />
      <Wave17Select id="vp-tools-backstory-scope" label="Whose past it is" value={scope} options={BACKSTORY_SCOPE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setScope} />
      <Wave17TextField id="vp-tools-backstory-scope-label" label="Which one, in your words (optional)" value={scopeLabel} placeholder="For example a storyline or character name" onChange={setScopeLabel} />
      <Wave17TextField id="vp-tools-backstory-event" label="What happened (optional)" value={pastEvent} placeholder="The past event itself, in your words" onChange={setPastEvent} />
      <Wave17TextField id="vp-tools-backstory-when" label="When it sits (optional)" value={whenLabel} placeholder="For example “the winter before the story opens”" onChange={setWhenLabel} />
      <Wave17TextField id="vp-tools-backstory-where" label="Where it sits (optional)" value={whereLabel} placeholder="The place the past belongs to" onChange={setWhereLabel} />
      <Wave17TextField id="vp-tools-backstory-pressure" label="Pressure it puts on the present (optional)" value={presentPressure} placeholder="How it leans on what is happening now" onChange={setPresentPressure} />
      <Wave17TextField id="vp-tools-backstory-legacy" label="What it left behind (optional)" value={legacy} placeholder="Habits, debts, names, objects" onChange={setLegacy} />
      <Wave17TextField id="vp-tools-backstory-question" label="Question it leaves open (optional)" value={openQuestion} placeholder="In your own words" onChange={setOpenQuestion} />
      <Wave17TextField id="vp-tools-backstory-intended" label="How you mean it to surface (optional)" value={intendedReveal} placeholder="Confession, flashback, testimony, never" onChange={setIntendedReveal} />
      <Wave17Select id="vp-tools-backstory-audience" label="Who is meant to learn it" value={intendedAudience} options={BACKSTORY_AUDIENCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setIntendedAudience} />
      <Wave17TextField id="vp-tools-backstory-changes" label="What changes when it is known (optional)" value={whatChanges} placeholder="Because the past came out" onChange={setWhatChanges} />
      <Wave17TextField id="vp-tools-backstory-target" label="Where the reveal should sit, percent through (optional)" value={targetPercent} placeholder="0 to 100; drift is described, never scored" type="number" onChange={setTargetPercent} />
      <Wave17TextField id="vp-tools-backstory-subjects" label="Whose past it is (comma-separated, optional)" value={subjects} placeholder="Your own word for each person" onChange={setSubjects} />
      <Wave17TextField id="vp-tools-backstory-knowers" label="Who already knows (comma-separated, optional)" value={knowers} placeholder="Declared knowers, before any beat" onChange={setKnowers} />
      <Wave17TextField id="vp-tools-backstory-unaware" label="Who does not know (comma-separated, optional)" value={unaware} placeholder="Declared unaware, before any beat" onChange={setUnaware} />
      <Wave17TextField id="vp-tools-backstory-keepers" label="Who keeps it back (comma-separated, optional)" value={keepers} placeholder="Even someone who does not know it all" onChange={setKeepers} />
      <Wave17TextField id="vp-tools-backstory-threads" label="Past threads still unresolved (comma-separated, optional)" value={unresolvedThreads} placeholder="Your own word for each thread" onChange={setUnresolvedThreads} />
      <Wave17TextField id="vp-tools-backstory-links" label="Present beats it touches (comma-separated, optional)" value={presentLinks} placeholder="Your own word for each present beat" onChange={setPresentLinks} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDefinition}>Declare this past</button>

      <SectionHeading title="Tag a backstory beat" explanation="Where the past surfaces, and whom it reaches." />
      <Wave17Select id="vp-tools-backstory-beat-past" label="Past" value={beatBackstory} options={[{ value: "", label: definitions[0]?.name ?? "Declare a past first" }, ...definitions.map((item) => ({ value: item.id, label: item.name }))]} onChange={setBeatBackstory} />
      <Wave17Select id="vp-tools-backstory-beat-part" label="In this part" value={beatPart} options={[{ value: "", label: parts[0]?.label ?? "First part" }, ...parts.map((part) => ({ value: part.id, label: part.label }))]} onChange={setBeatPart} />
      <Wave17Select id="vp-tools-backstory-beat-role" label="Beat role" value={beatRole} options={BACKSTORY_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatRole} />
      <Wave17Select id="vp-tools-backstory-beat-disclosure" label="How the past is handled there" value={beatDisclosure} options={BACKSTORY_DISCLOSURE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatDisclosure} />
      <Wave17Select id="vp-tools-backstory-beat-audience" label="Whom it reaches" value={beatAudience} options={BACKSTORY_AUDIENCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatAudience} />
      <Wave17Select id="vp-tools-backstory-beat-reliability" label="How reliable that version is" value={beatReliability} options={BACKSTORY_RELIABILITY_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatReliability} />
      <Wave17Select id="vp-tools-backstory-beat-weight" label="Weight, as you judge it" value={beatWeight} options={[{ value: "1", label: "1 — light" }, { value: "2", label: "2 — standard" }, { value: "3", label: "3 — load-bearing" }]} onChange={setBeatWeight} />
      <Wave17TextField id="vp-tools-backstory-beat-present" label="Who is present (comma-separated, optional)" value={beatPresent} placeholder="As you judge it" onChange={setBeatPresent} />
      <Wave17TextField id="vp-tools-backstory-beat-learners" label="Who learns here (comma-separated, optional)" value={beatLearners} placeholder="Only whom you tag as learning" onChange={setBeatLearners} />
      <Wave17TextField id="vp-tools-backstory-beat-unaware" label="Who is still unaware (comma-separated, optional)" value={beatUnaware} placeholder="Still outside the telling here" onChange={setBeatUnaware} />
      <Wave17TextField id="vp-tools-backstory-beat-links" label="Present beats touched here (comma-separated, optional)" value={beatPresentBeats} placeholder="Your own word for each present beat" onChange={setBeatPresentBeats} />
      <Wave17TextField id="vp-tools-backstory-beat-threads" label="Past threads open here (comma-separated, optional)" value={beatThreads} placeholder="Read at the reveal from its own tags" onChange={setBeatThreads} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>Tag this beat</button>
      <Wave17TextField id="vp-tools-backstory-return" label="Absent parts before a return counts (optional)" value={returnAbsent} placeholder="Default 2 parts" type="number" onChange={setReturnAbsent} />
      <Wave17TextField id="vp-tools-backstory-dormant" label="Quiet parts before a past reads dormant (optional)" value={dormant} placeholder="Default 3 parts" type="number" onChange={setDormant} />
      <Wave17TextField id="vp-tools-backstory-cluster" label="Parts within which reveals cluster (optional)" value={revealCluster} placeholder="Default 1 part" type="number" onChange={setRevealCluster} />

      {definitions.length > 0 && (
        <ul className="vp-tools-list">
          {definitions.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {backstoryKindById(item.kind)?.name ?? item.kind}
                  {" · "}{backstoryStatusById(item.status)?.name ?? item.status}
                  {" · "}{backstoryTemporalDistanceById(item.temporalDistance)?.name ?? item.temporalDistance}
                  {" · "}{backstoryScopeById(item.scope)?.name ?? item.scope}
                  {item.scopeLabel !== "" ? `: ${item.scopeLabel}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => setBackstoryStatus(items, item.id, "revealed").definitions)}>
                Mark revealed
              </button>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => removeBackstoryDefinition(items, item.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat, index) => (
            <li key={`${beat.backstoryId}-${beat.sectionId}-${beat.role}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {backstoryName(beat.backstoryId)}: {backstoryBeatRoleById(beat.role)?.name ?? beat.role}
                </span>
                <span className="vp-tools-row__text">
                  {beat.sectionId} · {backstoryDisclosureById(beat.disclosure)?.name ?? beat.disclosure}
                  {" · reaches "}{backstoryAudienceById(beat.audience)?.name ?? beat.audience}
                  {" · weight "}{beat.weight}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setBeats((items) => removeBackstoryBeat(items, beat.backstoryId, beat.sectionId, beat.role))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Pasts" value={String(headline.backstoryCount)} explanation={`${headline.revealedCount} revealed, ${headline.unrevealedCount} unrevealed.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`${headline.taggedSectionCount} of ${headline.sectionCount} parts carry one.`} />
        <StatCard name="Seed to reveal" value={headline.medianSeedToRevealSpan === null ? "not tagged" : `${formatNumber(headline.medianSeedToRevealSpan)} parts`} explanation="Median span across pasts that seed and reveal." />
        <StatCard name="Reveal spacing" value={headline.medianRevealGap === null ? "not tagged" : `${formatNumber(headline.medianRevealGap)} parts`} explanation={`${headline.longestRevealFreeRun} parts in the longest reveal-free run.`} />
      </div>

      {show("pasts") && (
        <Wave19Rows
          title="Past by past"
          explanation="State, shape, spans, threads, and declared fields."
          emptyText="Declare a past and tag its beats to read it here."
          rows={analysis.tracks.map((track) => ({
            name: track.name,
            text: `${backstoryDerivedStateById(track.state)?.name ?? track.state}; ` +
              `${backstoryRevealShapeById(track.revealShape)?.name ?? track.revealShape} reveal, ` +
              `${backstoryDripById(track.drip)?.name ?? track.drip} drip, ` +
              `${backstoryDisclosureClassById(track.disclosureClass)?.name ?? track.disclosureClass} disclosure, ` +
              `${backstoryAftermathById(track.aftermath)?.name ?? track.aftermath} aftermath; ` +
              `${track.beatCount} beats in ${track.sectionCount} parts ` +
              `(${track.seedCount} seed, ${track.showCount} show, ` +
              `${track.withholdCount} withhold, ${track.revealCount} reveal, ` +
              `${track.aftermathCount} aftermath)` +
              (track.seedToRevealSections === null
                ? ""
                : `; seed to reveal ${track.seedToRevealSections} parts`) +
              (track.placementDelta === null
                ? ""
                : `; reveal sits ${formatNumber(Math.abs(track.placementDelta) * 100)} percent ` +
                  `${track.placementDelta > 0 ? "after" : "before"} your target`) +
              (track.unresolvedAtRevealThreadIds.length > 0
                ? `; unresolved at reveal: ${track.unresolvedAtRevealThreadIds.join(", ")}`
                : "") +
              `; ${track.declaredFields.length} fields declared` +
              (track.statusMismatch ? "; standing and beats tell different stories" : "") + ".",
          }))}
        />
      )}
      {show("knowledge") && (
        <Wave19Rows
          title="Who knows, learns, and stays unaware"
          explanation="Declared knowledge beside tagged learning, per past."
          emptyText="Declare knowers or tag learners to read knowledge here."
          rows={analysis.tracks.flatMap((track) => [
            {
              name: track.name,
              text: `${track.readerShownBeatCount} beats show the reader, ` +
                `${track.castShownBeatCount} show the cast` +
                (track.readerCastKnowledgeGap === null
                  ? ""
                  : `; reader and cast first shown ${Math.abs(track.readerCastKnowledgeGap)} parts apart`) +
                (track.declaredKnowerIds.length > 0
                  ? `; declared knowers: ${track.declaredKnowerIds.join(", ")}` : "") +
                (track.keeperIds.length > 0
                  ? `; keepers: ${track.keeperIds.join(", ")}` : "") +
                (track.unawareWhoLearnIds.length > 0
                  ? `; unaware who learn: ${track.unawareWhoLearnIds.join(", ")}` : "") +
                (track.unawareNeverLearnIds.length > 0
                  ? `; unaware who never learn here: ${track.unawareNeverLearnIds.join(", ")}` : "") +
                (track.stillUnawareAfterRevealIds.length > 0
                  ? `; still unaware after the reveal: ${track.stillUnawareAfterRevealIds.join(", ")}` : "") + ".",
            },
            ...track.knowledge.map((person) => ({
              name: `${track.name}: ${person.personId}`,
              text: `${person.declaredKnower ? "declared knower; " : ""}` +
                `${person.declaredUnaware ? "declared unaware; " : ""}` +
                `${person.isKeeper ? "keeps it back; " : ""}` +
                (person.firstLearnIndex === null
                  ? "never tagged as learning"
                  : `first learns in part ${person.firstLearnIndex + 1}`) +
                `; present at ${person.presentCount} beats` +
                `${person.presentAtReveal ? ", including the reveal" : ""}.`,
            })),
          ])}
        />
      )}
      {show("mixes") && (
        <Wave19Rows
          title="Mixes across pasts"
          explanation="Kind, distance, scope, state, shape, drip, roles."
          emptyText="Declare pasts to see the mixes here."
          rows={[
            ...mixRows(analysis.kindMix, "Kind", (id) => backstoryKindById(id)?.name ?? id, "pasts"),
            ...mixRows(analysis.statusMix, "Standing", (id) => backstoryStatusById(id)?.name ?? id, "pasts"),
            ...mixRows(analysis.temporalDistanceMix, "Distance", (id) => backstoryTemporalDistanceById(id)?.name ?? id, "pasts"),
            ...mixRows(analysis.scopeMix, "Scope", (id) => backstoryScopeById(id)?.name ?? id, "pasts"),
            ...mixRows(analysis.stateMix, "State", (id) => backstoryDerivedStateById(id)?.name ?? id, "pasts"),
            ...mixRows(analysis.revealShapeMix, "Reveal shape", (id) => backstoryRevealShapeById(id)?.name ?? id, "pasts"),
            ...mixRows(analysis.dripMix, "Drip", (id) => backstoryDripById(id)?.name ?? id, "pasts"),
            ...mixRows(analysis.disclosureClassMix, "Disclosure", (id) => backstoryDisclosureClassById(id)?.name ?? id, "pasts"),
            ...mixRows(analysis.aftermathMix, "Aftermath", (id) => backstoryAftermathById(id)?.name ?? id, "pasts"),
            ...mixRows(analysis.roleMix, "Beat role", (id) => backstoryBeatRoleById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.disclosureMix, "Beat disclosure", (id) => backstoryDisclosureById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.audienceMix, "Beat audience", (id) => backstoryAudienceById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.reliabilityMix, "Reliability", (id) => backstoryReliabilityById(id)?.name ?? id, "beats"),
            ...analysis.segmentTotals.map((row) => ({
              name: `${row.segment} third`,
              text: `${row.beatCount} beats: ${row.seedCount} seed, ` +
                `${row.showCount} show, ${row.withholdCount} withhold, ` +
                `${row.revealCount} reveal, ${row.aftermathCount} aftermath.`,
            })),
          ]}
        />
      )}
      {show("sharing") && (
        <Wave19Rows
          title="Pasts sharing parts"
          explanation="Where two declared pasts occupy the same parts."
          emptyText="Tag beats for two pasts to see shared parts here."
          rows={analysis.cooccurrence.filter((row) => row.sharedCount > 0).map((row) => ({
            name: `${backstoryName(row.backstoryAId)} with ${backstoryName(row.backstoryBId)}`,
            text: `${row.sharedCount} shared parts; relation ${row.relation.replace(/-/g, " ")}` +
              (row.revealSharedSectionIds.length > 0
                ? `; reveals share ${row.revealSharedSectionIds.length} parts`
                : "") + ".",
          }))}
        />
      )}
      {show("groups") && (
        <Wave19Rows
          title="Groups by kind and standing"
          explanation="Beats, reveals, and seed spans inside each group."
          emptyText="Declare pasts to group them here."
          rows={[
            ...report.byKind.map((row) => ({
              name: `Kind: ${backstoryKindById(row.key)?.name ?? row.key}`,
              text: `${row.backstoryCount} pasts, ${row.beatCount} beats, ` +
                `${row.revealedCount} revealed, ${row.withheldCount} withheld.`,
            })),
            ...report.byStatus.map((row) => ({
              name: `Standing: ${backstoryStatusById(row.key)?.name ?? row.key}`,
              text: `${row.backstoryCount} pasts, ${row.beatCount} beats, ` +
                `${row.seedCount} seed, ${row.showCount} show, ` +
                `${row.withholdCount} withhold, ${row.revealCount} reveal, ` +
                `${row.aftermathCount} aftermath.`,
            })),
            ...report.byChapter.map((row) => ({
              name: `Part group: ${row.key || "ungrouped"}`,
              text: `${row.backstoryCount} pasts, ${row.beatCount} beats across ` +
                `${row.sectionCount} parts.`,
            })),
          ]}
        />
      )}
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [
            `${headline.backstoryCount} pasts, ${headline.beatCount} beats tagged; ` +
              `${headline.revealedCount} revealed, ${headline.unrevealedCount} unrevealed.`,
            ...analysis.tracks.map((track) =>
              `${track.name}: ${backstoryDerivedStateById(track.state)?.name ?? track.state}, ` +
              `${track.beatCount} beats, ${track.revealCount} reveal beats.`),
            ...report.notes.map((note) => note.message),
          ].join("\n"),
          "Copied the backstory reading.",
          setStatus,
        )}
      >
        Copy backstory reading
      </button>
    </section>
  );
}

/* ---------------- Mystery depth (mysteryDepth) ---------------- */

type MysteryView = "all" | "mysteries" | "apparatus" | "knowledge" | "mixes" | "sharing" | "groups";

const MYSTERY_VIEWS: readonly { id: MysteryView; name: string; explanation: string }[] = [
  { id: "all", name: "All mystery readings", explanation: "Questions, apparatus, who knows, mixes, sharing, groups." },
  { id: "mysteries", name: "Mystery by mystery", explanation: "State, answer shape, spans, and declared fields per question." },
  { id: "apparatus", name: "Clues and suspects", explanation: "Declared beside placed, cleared, and still standing." },
  { id: "knowledge", name: "Who knows what", explanation: "Knowers, investigators, concealers, learners, unaware." },
  { id: "mixes", name: "Mixes across mysteries", explanation: "Kind, standing, scope, state, shape, and roles counted." },
  { id: "sharing", name: "Mysteries sharing parts", explanation: "Where two declared questions occupy the same parts." },
  { id: "groups", name: "Groups", explanation: "Questions grouped by kind, standing, and part group." },
];

function MysterySection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [view, setView] = useState<MysteryView>("all");
  const [definitions, setDefinitions] = useState<MysteryDefinition[]>([]);
  const [beats, setBeats] = useState<MysteryBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<MysteryKind>("unspecified");
  const [statusValue, setStatusValue] = useState<MysteryStatus>("planned");
  const [scope, setScope] = useState<MysteryScope>("document");
  const [scopeLabel, setScopeLabel] = useState("");
  const [centralQuestion, setCentralQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [answerTiming, setAnswerTiming] = useState("");
  const [intendedAnswer, setIntendedAnswer] = useState("");
  const [intendedAudience, setIntendedAudience] = useState<MysteryAudience>("unspecified");
  const [stakes, setStakes] = useState("");
  const [whatChanges, setWhatChanges] = useState("");
  const [targetPercent, setTargetPercent] = useState("");
  const [subQuestions, setSubQuestions] = useState("");
  const [clues, setClues] = useState("");
  const [suspects, setSuspects] = useState("");
  const [possibilities, setPossibilities] = useState("");
  const [redHerrings, setRedHerrings] = useState("");
  const [trueSuspects, setTrueSuspects] = useState("");
  const [truePossibilities, setTruePossibilities] = useState("");
  const [knowers, setKnowers] = useState("");
  const [unaware, setUnaware] = useState("");
  const [investigators, setInvestigators] = useState("");
  const [concealers, setConcealers] = useState("");
  const [presentLinks, setPresentLinks] = useState("");
  const [beatMystery, setBeatMystery] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<MysteryBeatRole>("question-posed");
  const [beatVisibility, setBeatVisibility] = useState<MysteryVisibility>("shown");
  const [beatAudience, setBeatAudience] = useState<MysteryAudience>("reader");
  const [beatReliability, setBeatReliability] = useState<MysteryReliability>("unspecified");
  const [beatWeight, setBeatWeight] = useState("2");
  const [beatClues, setBeatClues] = useState("");
  const [beatSuspects, setBeatSuspects] = useState("");
  const [beatPossibilities, setBeatPossibilities] = useState("");
  const [beatRedHerrings, setBeatRedHerrings] = useState("");
  const [beatCleared, setBeatCleared] = useState("");
  const [beatEliminated, setBeatEliminated] = useState("");
  const [beatPresent, setBeatPresent] = useState("");
  const [beatLearners, setBeatLearners] = useState("");
  const [beatUnaware, setBeatUnaware] = useState("");
  const [beatOpenSub, setBeatOpenSub] = useState("");
  const [beatPresentBeats, setBeatPresentBeats] = useState("");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [dormant, setDormant] = useState("");
  const [answerCluster, setAnswerCluster] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<MysteryView, "all">): boolean => view === "all" || view === id;

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id, title: part.label, chapterId: "", kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildMysteryDepthReport({
      definitions, beats, sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        dormantSections: wave18Num(dormant),
        answerClusterSections: wave18Num(answerCluster),
      },
    }),
    [definitions, beats, sections, returnAbsent, dormant, answerCluster],
  );

  const addDefinition = () => {
    if (name.trim() === "") { setStatus("Name the mystery first, in your own words."); return; }
    const id = `mystery-${definitions.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const target = wave18Num(targetPercent);
    setDefinitions((items) => upsertMysteryDefinition(items, {
      id, name: name.trim(), kind, status: statusValue,
      scope, scopeLabel: scopeLabel.trim(),
      centralQuestion, answer, answerTimingLabel: answerTiming,
      intendedAnswer, intendedAudience, stakes,
      whatChangesWhenKnown: whatChanges,
      notes: "", colorToken: "",
      targetAnswerPosition: target === undefined
        ? null : Math.min(100, Math.max(0, target)) / 100,
      subQuestionIds: wave17Words(subQuestions),
      declaredClueIds: wave17Words(clues),
      declaredSuspectIds: wave17Words(suspects),
      declaredPossibilityIds: wave17Words(possibilities),
      declaredRedHerringIds: wave17Words(redHerrings),
      trueAnswerSuspectIds: wave17Words(trueSuspects),
      trueAnswerPossibilityIds: wave17Words(truePossibilities),
      knowerIds: wave17Words(knowers),
      unawareIds: wave17Words(unaware),
      investigatorIds: wave17Words(investigators),
      concealerIds: wave17Words(concealers),
      linkedPresentBeatIds: wave17Words(presentLinks),
      linkedCharacterIds: [], linkedConflictIds: [],
      linkedRevealIds: [], linkedClimaxIds: [],
      linkedArcIds: [], linkedForeshadowIds: [],
      linkedBackstoryIds: [], linkedEndingIds: [],
      archived: false, createdAt: 0, updatedAt: 0,
    }).definitions);
    setBeatMystery(id);
    setStatus(`“${name.trim()}” declared for this visit. Tag where it is investigated below.`);
    setName(""); setScopeLabel(""); setCentralQuestion(""); setAnswer("");
    setAnswerTiming(""); setIntendedAnswer(""); setStakes("");
    setWhatChanges(""); setTargetPercent(""); setSubQuestions("");
    setClues(""); setSuspects(""); setPossibilities(""); setRedHerrings("");
    setTrueSuspects(""); setTruePossibilities(""); setKnowers("");
    setUnaware(""); setInvestigators(""); setConcealers("");
    setPresentLinks("");
  };
  const addBeat = () => {
    const mysteryId = beatMystery || definitions[0]?.id || "";
    if (mysteryId === "") { setStatus("Declare a mystery first, then tag its beats."); return; }
    if (parts.length === 0) { setStatus("This piece has no parts yet, so there is nowhere to tag a beat."); return; }
    setBeats((items) => upsertMysteryBeat(items, {
      mysteryId,
      sectionId: beatPart || parts[0]?.id || "",
      role: beatRole, visibility: beatVisibility,
      audience: beatAudience, reliability: beatReliability,
      weight: (wave18Num(beatWeight) ?? 2) as MysteryWeight,
      clueIds: wave17Words(beatClues),
      suspectIds: wave17Words(beatSuspects),
      possibilityIds: wave17Words(beatPossibilities),
      redHerringIds: wave17Words(beatRedHerrings),
      clearedSuspectIds: wave17Words(beatCleared),
      eliminatedPossibilityIds: wave17Words(beatEliminated),
      presentIds: wave17Words(beatPresent),
      learnerIds: wave17Words(beatLearners),
      stillUnawareIds: wave17Words(beatUnaware),
      openSubQuestionIds: wave17Words(beatOpenSub),
      presentBeatIds: wave17Words(beatPresentBeats),
      note: "", evidence: "", updatedAt: 0,
    }).beats);
    setStatus("Beat tagged for this visit. The reading below counts it.");
  };

  const { headline, analysis } = report;
  const mysteryName = (id: string): string =>
    definitions.find((item) => item.id === id)?.name ?? id;
  const mixRows = <T extends string>(
    rows: readonly { id: T; count: number; share: number }[],
    prefix: string,
    label: (id: T) => string,
    unit: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${label(row.id)}`,
    text: `${row.count} ${unit} (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave29-section" aria-label="Mystery depth">
      <SectionHeading
        title="Mysteries: questions you declare and place"
        explanation="Clues, suspects, investigation, answers, and who knows."
      />
      <p className="vp-tools-note">
        Nothing is read from the text: a clue counts here
        only when you declare or tag it, a suspect is cleared
        only when you tag them cleared, and the true answer
        is whatever you file, never a deduction. Answered and
        deliberately unanswered are your filing decisions.
        What you declare stays in this sheet, and nothing is
        saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which mystery reading to show" options={MYSTERY_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="Declare a mystery" explanation="The question, its apparatus, and who already knows." />
      <Wave17TextField id="vp-tools-mystery-name" label="Mystery name" value={name} placeholder="For example “who signed the crossing order”" onChange={setName} />
      <Wave17Select id="vp-tools-mystery-kind" label="Mystery kind" value={kind} options={MYSTERY_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKind} />
      <Wave17Select id="vp-tools-mystery-status" label="Standing" value={statusValue} options={MYSTERY_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusValue} />
      <Wave17Select id="vp-tools-mystery-scope" label="Whose question it is" value={scope} options={MYSTERY_SCOPE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setScope} />
      <Wave17TextField id="vp-tools-mystery-scope-label" label="Which one, in your words (optional)" value={scopeLabel} placeholder="For example a storyline or character name" onChange={setScopeLabel} />
      <Wave17TextField id="vp-tools-mystery-question" label="Central question (optional)" value={centralQuestion} placeholder="The question as you would ask it" onChange={setCentralQuestion} />
      <Wave17TextField id="vp-tools-mystery-answer" label="Answer as you know it (optional)" value={answer} placeholder="Recorded as yours; the draft may never give it" onChange={setAnswer} />
      <Wave17TextField id="vp-tools-mystery-timing" label="When the answer should land (optional)" value={answerTiming} placeholder="For example “the harbour scene”, or “never, on purpose”" onChange={setAnswerTiming} />
      <Wave17TextField id="vp-tools-mystery-intended" label="How the answer should arrive (optional)" value={intendedAnswer} placeholder="Confession, evidence, deduction, never" onChange={setIntendedAnswer} />
      <Wave17Select id="vp-tools-mystery-audience" label="Who is meant to learn it" value={intendedAudience} options={MYSTERY_AUDIENCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setIntendedAudience} />
      <Wave17TextField id="vp-tools-mystery-stakes" label="What rides on the question (optional)" value={stakes} placeholder="What asking, or answering, costs" onChange={setStakes} />
      <Wave17TextField id="vp-tools-mystery-changes" label="What changes when it is known (optional)" value={whatChanges} placeholder="Because the answer came out" onChange={setWhatChanges} />
      <Wave17TextField id="vp-tools-mystery-target" label="Where the answer should sit, percent through (optional)" value={targetPercent} placeholder="0 to 100; drift is described, never scored" type="number" onChange={setTargetPercent} />
      <Wave17TextField id="vp-tools-mystery-subquestions" label="Sub-questions (comma-separated, optional)" value={subQuestions} placeholder="Your own word for each smaller question" onChange={setSubQuestions} />
      <Wave17TextField id="vp-tools-mystery-clues" label="Clues declared (comma-separated, optional)" value={clues} placeholder="Your own word for each clue" onChange={setClues} />
      <Wave17TextField id="vp-tools-mystery-suspects" label="Suspects declared (comma-separated, optional)" value={suspects} placeholder="Your own word for each suspect" onChange={setSuspects} />
      <Wave17TextField id="vp-tools-mystery-possibilities" label="Possibilities declared (comma-separated, optional)" value={possibilities} placeholder="Explanations or theories, in your words" onChange={setPossibilities} />
      <Wave17TextField id="vp-tools-mystery-redherrings" label="Red herrings declared (comma-separated, optional)" value={redHerrings} placeholder="False trails laid on purpose, as filed" onChange={setRedHerrings} />
      <Wave17TextField id="vp-tools-mystery-truesuspects" label="Suspect filed as the true answer (optional)" value={trueSuspects} placeholder="Only as you file it; never deduced here" onChange={setTrueSuspects} />
      <Wave17TextField id="vp-tools-mystery-truepossibilities" label="Possibility filed as true (optional)" value={truePossibilities} placeholder="Only as you file it; never deduced here" onChange={setTruePossibilities} />
      <Wave17TextField id="vp-tools-mystery-knowers" label="Who already knows (comma-separated, optional)" value={knowers} placeholder="Declared knowers, before any beat" onChange={setKnowers} />
      <Wave17TextField id="vp-tools-mystery-unaware" label="Who does not know (comma-separated, optional)" value={unaware} placeholder="Declared unaware, before any beat" onChange={setUnaware} />
      <Wave17TextField id="vp-tools-mystery-investigators" label="Who is investigating (comma-separated, optional)" value={investigators} placeholder="As you declare them" onChange={setInvestigators} />
      <Wave17TextField id="vp-tools-mystery-concealers" label="Who is concealing it (comma-separated, optional)" value={concealers} placeholder="Even someone who does not know it all" onChange={setConcealers} />
      <Wave17TextField id="vp-tools-mystery-links" label="Present beats it touches (comma-separated, optional)" value={presentLinks} placeholder="Your own word for each present beat" onChange={setPresentLinks} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDefinition}>Declare this mystery</button>

      <SectionHeading title="Tag a mystery beat" explanation="Where the apparatus appears, and whom it reaches." />
      <Wave17Select id="vp-tools-mystery-beat-mystery" label="Mystery" value={beatMystery} options={[{ value: "", label: definitions[0]?.name ?? "Declare a mystery first" }, ...definitions.map((item) => ({ value: item.id, label: item.name }))]} onChange={setBeatMystery} />
      <Wave17Select id="vp-tools-mystery-beat-part" label="In this part" value={beatPart} options={[{ value: "", label: parts[0]?.label ?? "First part" }, ...parts.map((part) => ({ value: part.id, label: part.label }))]} onChange={setBeatPart} />
      <Wave17Select id="vp-tools-mystery-beat-role" label="Beat role" value={beatRole} options={MYSTERY_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatRole} />
      <Wave17Select id="vp-tools-mystery-beat-visibility" label="How visible it is there" value={beatVisibility} options={MYSTERY_VISIBILITY_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatVisibility} />
      <Wave17Select id="vp-tools-mystery-beat-audience" label="Whom it reaches" value={beatAudience} options={MYSTERY_AUDIENCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatAudience} />
      <Wave17Select id="vp-tools-mystery-beat-reliability" label="How reliable it is" value={beatReliability} options={MYSTERY_RELIABILITY_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatReliability} />
      <Wave17Select id="vp-tools-mystery-beat-weight" label="Weight, as you judge it" value={beatWeight} options={[{ value: "1", label: "1 — light" }, { value: "2", label: "2 — standard" }, { value: "3", label: "3 — load-bearing" }]} onChange={setBeatWeight} />
      <Wave17TextField id="vp-tools-mystery-beat-clues" label="Clues touched here (comma-separated, optional)" value={beatClues} placeholder="The same words you declared them by" onChange={setBeatClues} />
      <Wave17TextField id="vp-tools-mystery-beat-suspects" label="Suspects touched here (comma-separated, optional)" value={beatSuspects} placeholder="The same words you declared them by" onChange={setBeatSuspects} />
      <Wave17TextField id="vp-tools-mystery-beat-possibilities" label="Possibilities touched here (comma-separated, optional)" value={beatPossibilities} placeholder="The same words you declared them by" onChange={setBeatPossibilities} />
      <Wave17TextField id="vp-tools-mystery-beat-redherrings" label="Red herrings touched here (comma-separated, optional)" value={beatRedHerrings} placeholder="The same words you declared them by" onChange={setBeatRedHerrings} />
      <Wave17TextField id="vp-tools-mystery-beat-cleared" label="Suspects cleared here (comma-separated, optional)" value={beatCleared} placeholder="Cleared only as you tag them" onChange={setBeatCleared} />
      <Wave17TextField id="vp-tools-mystery-beat-eliminated" label="Possibilities eliminated here (comma-separated, optional)" value={beatEliminated} placeholder="Eliminated only as you tag them" onChange={setBeatEliminated} />
      <Wave17TextField id="vp-tools-mystery-beat-present" label="Who is present (comma-separated, optional)" value={beatPresent} placeholder="As you judge it" onChange={setBeatPresent} />
      <Wave17TextField id="vp-tools-mystery-beat-learners" label="Who learns the answer here (comma-separated, optional)" value={beatLearners} placeholder="Only whom you tag as learning" onChange={setBeatLearners} />
      <Wave17TextField id="vp-tools-mystery-beat-unaware" label="Who is still unaware (comma-separated, optional)" value={beatUnaware} placeholder="Still outside the telling here" onChange={setBeatUnaware} />
      <Wave17TextField id="vp-tools-mystery-beat-opensub" label="Sub-questions still open here (comma-separated, optional)" value={beatOpenSub} placeholder="Read at the answer from its own tags" onChange={setBeatOpenSub} />
      <Wave17TextField id="vp-tools-mystery-beat-links" label="Present beats touched here (comma-separated, optional)" value={beatPresentBeats} placeholder="Your own word for each present beat" onChange={setBeatPresentBeats} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>Tag this beat</button>
      <Wave17TextField id="vp-tools-mystery-return" label="Absent parts before a return counts (optional)" value={returnAbsent} placeholder="Default 2 parts" type="number" onChange={setReturnAbsent} />
      <Wave17TextField id="vp-tools-mystery-dormant" label="Quiet parts before a mystery reads dormant (optional)" value={dormant} placeholder="Default 3 parts" type="number" onChange={setDormant} />
      <Wave17TextField id="vp-tools-mystery-cluster" label="Parts within which answers cluster (optional)" value={answerCluster} placeholder="Default 1 part" type="number" onChange={setAnswerCluster} />

      {definitions.length > 0 && (
        <ul className="vp-tools-list">
          {definitions.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {mysteryKindById(item.kind)?.name ?? item.kind}
                  {" · "}{mysteryStatusById(item.status)?.name ?? item.status}
                  {" · "}{mysteryScopeById(item.scope)?.name ?? item.scope}
                  {item.scopeLabel !== "" ? `: ${item.scopeLabel}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => setMysteryStatus(items, item.id, "answered").definitions)}>
                Mark answered
              </button>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => removeMysteryDefinition(items, item.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat, index) => (
            <li key={`${beat.mysteryId}-${beat.sectionId}-${beat.role}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {mysteryName(beat.mysteryId)}: {mysteryBeatRoleById(beat.role)?.name ?? beat.role}
                </span>
                <span className="vp-tools-row__text">
                  {beat.sectionId} · {mysteryVisibilityById(beat.visibility)?.name ?? beat.visibility}
                  {" · reaches "}{mysteryAudienceById(beat.audience)?.name ?? beat.audience}
                  {" · weight "}{beat.weight}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setBeats((items) => removeMysteryBeat(items, beat.mysteryId, beat.sectionId, beat.role))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Mysteries" value={String(headline.mysteryCount)} explanation={`${headline.answeredCount} answered, ${headline.unansweredCount} unanswered.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`${headline.taggedSectionCount} of ${headline.sectionCount} parts carry one.`} />
        <StatCard name="Question to answer" value={headline.medianQuestionToAnswerSpan === null ? "not tagged" : `${formatNumber(headline.medianQuestionToAnswerSpan)} parts`} explanation="Median span where both are tagged." />
        <StatCard name="Answer spacing" value={headline.medianAnswerGap === null ? "not tagged" : `${formatNumber(headline.medianAnswerGap)} parts`} explanation={`${headline.longestAnswerFreeRun} parts in the longest answer-free run.`} />
      </div>

      {show("mysteries") && (
        <Wave19Rows
          title="Mystery by mystery"
          explanation="State, shape, spans, sub-questions, declared fields."
          emptyText="Declare a mystery and tag its beats to read it here."
          rows={analysis.tracks.map((track) => ({
            name: track.name,
            text: `${mysteryDerivedStateById(track.state)?.name ?? track.state}; ` +
              `${mysteryAnswerShapeById(track.answerShape)?.name ?? track.answerShape} answer, ` +
              `${mysteryInvestigationById(track.investigation)?.name ?? track.investigation} investigation, ` +
              `${mysteryVisibilityClassById(track.visibilityClass)?.name ?? track.visibilityClass} visibility, ` +
              `${mysteryAftermathById(track.aftermath)?.name ?? track.aftermath} aftermath; ` +
              `${track.beatCount} beats in ${track.sectionCount} parts ` +
              `(${track.questionCount} question, ${track.clueCount} clue, ` +
              `${track.suspectCount} suspect, ${track.investigationCount} investigation, ` +
              `${track.falseAnswerCount} false answer, ${track.answerCount} answer, ` +
              `${track.aftermathCount} aftermath)` +
              (track.questionToAnswerSections === null
                ? ""
                : `; question to answer ${track.questionToAnswerSections} parts`) +
              (track.placementDelta === null
                ? ""
                : `; answer sits ${formatNumber(Math.abs(track.placementDelta) * 100)} percent ` +
                  `${track.placementDelta > 0 ? "after" : "before"} your target`) +
              (track.openAtAnswerSubQuestionIds.length > 0
                ? `; open at the answer: ${track.openAtAnswerSubQuestionIds.join(", ")}`
                : "") +
              `; ${track.declaredFields.length} fields declared` +
              (track.statusMismatch ? "; standing and beats tell different stories" : "") + ".",
          }))}
        />
      )}
      {show("apparatus") && (
        <Wave19Rows
          title="Clues, suspects, possibilities, red herrings"
          explanation="Declared beside placed; neither record overwrites the other."
          emptyText="Declare clues or suspects to read the apparatus here."
          rows={analysis.tracks.flatMap((track) => [
            {
              name: `${track.name}: clues`,
              text: `${track.declaredClueIds.length} declared, ${track.placedClueIds.length} placed` +
                (track.unplacedDeclaredClueIds.length > 0
                  ? `; declared, never placed: ${track.unplacedDeclaredClueIds.join(", ")}` : "") +
                (track.undeclaredPlacedClueIds.length > 0
                  ? `; placed, never declared: ${track.undeclaredPlacedClueIds.join(", ")}` : "") +
                `; planted ${track.cluePlantedCount}, noticed ${track.clueNoticedCount}, ` +
                `interpreted ${track.clueInterpretedCount}.`,
            },
            {
              name: `${track.name}: suspects`,
              text: `${track.declaredSuspectIds.length} declared, ${track.placedSuspectIds.length} placed; ` +
                `introduced: ${track.introducedSuspectIds.join(", ") || "none tagged"}; ` +
                `cleared: ${track.clearedSuspectIds.join(", ") || "none tagged"}; ` +
                `still standing: ${track.unclearedSuspectIds.join(", ") || "none"}` +
                (track.trueAnswerSuspectIds.length > 0
                  ? `; filed as the true answer: ${track.trueAnswerSuspectIds.join(", ")}` : "") + ".",
            },
            {
              name: `${track.name}: possibilities`,
              text: `${track.declaredPossibilityIds.length} declared, ${track.placedPossibilityIds.length} placed; ` +
                `raised: ${track.raisedPossibilityIds.join(", ") || "none tagged"}; ` +
                `eliminated: ${track.eliminatedPossibilityIds.join(", ") || "none tagged"}; ` +
                `remaining: ${track.remainingPossibilityIds.join(", ") || "none"}` +
                (track.trueAnswerPossibilityIds.length > 0
                  ? `; filed as true: ${track.trueAnswerPossibilityIds.join(", ")}` : "") + ".",
            },
            {
              name: `${track.name}: red herrings`,
              text: `${track.declaredRedHerringIds.length} declared, ${track.placedRedHerringIds.length} placed; ` +
                `planted: ${track.plantedRedHerringIds.join(", ") || "none tagged"}; ` +
                `pursued: ${track.pursuedRedHerringIds.join(", ") || "none tagged"}; ` +
                `exposed: ${track.exposedRedHerringIds.join(", ") || "none tagged"}; ` +
                `unexposed: ${track.unexposedRedHerringIds.join(", ") || "none"}.`,
            },
          ])}
        />
      )}
      {show("knowledge") && (
        <Wave19Rows
          title="Who knows, learns, and stays unaware"
          explanation="Declared knowledge beside tagged learning, per mystery."
          emptyText="Declare knowers or tag learners to read knowledge here."
          rows={analysis.tracks.flatMap((track) => [
            {
              name: track.name,
              text: `${track.readerShownBeatCount} beats show the reader, ` +
                `${track.castShownBeatCount} show the cast` +
                (track.readerCastKnowledgeGap === null
                  ? ""
                  : `; reader and cast first shown ${Math.abs(track.readerCastKnowledgeGap)} parts apart`) +
                (track.declaredKnowerIds.length > 0
                  ? `; declared knowers: ${track.declaredKnowerIds.join(", ")}` : "") +
                (track.investigatorIds.length > 0
                  ? `; investigators: ${track.investigatorIds.join(", ")}` : "") +
                (track.concealerIds.length > 0
                  ? `; concealers: ${track.concealerIds.join(", ")}` : "") +
                (track.unawareWhoLearnIds.length > 0
                  ? `; unaware who learn: ${track.unawareWhoLearnIds.join(", ")}` : "") +
                (track.unawareNeverLearnIds.length > 0
                  ? `; unaware who never learn here: ${track.unawareNeverLearnIds.join(", ")}` : "") +
                (track.stillUnawareAfterAnswerIds.length > 0
                  ? `; still unaware after the answer: ${track.stillUnawareAfterAnswerIds.join(", ")}` : "") + ".",
            },
            ...track.knowledge.map((person) => ({
              name: `${track.name}: ${person.personId}`,
              text: `${person.declaredKnower ? "declared knower; " : ""}` +
                `${person.declaredUnaware ? "declared unaware; " : ""}` +
                `${person.isInvestigator ? "investigates; " : ""}` +
                `${person.isConcealer ? "conceals; " : ""}` +
                (person.firstLearnIndex === null
                  ? "never tagged as learning"
                  : `first learns in part ${person.firstLearnIndex + 1}`) +
                `; present at ${person.presentCount} beats` +
                `${person.presentAtAnswer ? ", including the answer" : ""}.`,
            })),
          ])}
        />
      )}
      {show("mixes") && (
        <Wave19Rows
          title="Mixes across mysteries"
          explanation="Kind, scope, state, shape, investigation, roles."
          emptyText="Declare mysteries to see the mixes here."
          rows={[
            ...mixRows(analysis.kindMix, "Kind", (id) => mysteryKindById(id)?.name ?? id, "mysteries"),
            ...mixRows(analysis.statusMix, "Standing", (id) => mysteryStatusById(id)?.name ?? id, "mysteries"),
            ...mixRows(analysis.scopeMix, "Scope", (id) => mysteryScopeById(id)?.name ?? id, "mysteries"),
            ...mixRows(analysis.stateMix, "State", (id) => mysteryDerivedStateById(id)?.name ?? id, "mysteries"),
            ...mixRows(analysis.answerShapeMix, "Answer shape", (id) => mysteryAnswerShapeById(id)?.name ?? id, "mysteries"),
            ...mixRows(analysis.investigationMix, "Investigation", (id) => mysteryInvestigationById(id)?.name ?? id, "mysteries"),
            ...mixRows(analysis.visibilityClassMix, "Visibility", (id) => mysteryVisibilityClassById(id)?.name ?? id, "mysteries"),
            ...mixRows(analysis.aftermathMix, "Aftermath", (id) => mysteryAftermathById(id)?.name ?? id, "mysteries"),
            ...mixRows(analysis.roleMix, "Beat role", (id) => mysteryBeatRoleById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.visibilityMix, "Beat visibility", (id) => mysteryVisibilityById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.audienceMix, "Beat audience", (id) => mysteryAudienceById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.reliabilityMix, "Reliability", (id) => mysteryReliabilityById(id)?.name ?? id, "beats"),
            ...analysis.segmentTotals.map((row) => ({
              name: `${row.segment} third`,
              text: `${row.beatCount} beats: ${row.questionCount} question, ` +
                `${row.clueCount} clue, ${row.suspectCount} suspect, ` +
                `${row.investigationCount} investigation, ${row.answerCount} answer, ` +
                `${row.aftermathCount} aftermath.`,
            })),
          ]}
        />
      )}
      {show("sharing") && (
        <Wave19Rows
          title="Mysteries sharing parts"
          explanation="Where two declared questions occupy the same parts."
          emptyText="Tag beats for two mysteries to see shared parts here."
          rows={analysis.cooccurrence.filter((row) => row.sharedCount > 0).map((row) => ({
            name: `${mysteryName(row.mysteryAId)} with ${mysteryName(row.mysteryBId)}`,
            text: `${row.sharedCount} shared parts; relation ${row.relation.replace(/-/g, " ")}` +
              (row.answerSharedSectionIds.length > 0
                ? `; answers share ${row.answerSharedSectionIds.length} parts`
                : "") + ".",
          }))}
        />
      )}
      {show("groups") && (
        <Wave19Rows
          title="Groups by kind and standing"
          explanation="Beats, answers, and question spans inside each group."
          emptyText="Declare mysteries to group them here."
          rows={[
            ...report.byKind.map((row) => ({
              name: `Kind: ${mysteryKindById(row.key)?.name ?? row.key}`,
              text: `${row.mysteryCount} mysteries, ${row.beatCount} beats, ` +
                `${row.answeredCount} answered, ` +
                `${row.deliberatelyUnansweredCount} deliberately unanswered.`,
            })),
            ...report.byStatus.map((row) => ({
              name: `Standing: ${mysteryStatusById(row.key)?.name ?? row.key}`,
              text: `${row.mysteryCount} mysteries, ${row.beatCount} beats, ` +
                `${row.questionCount} question, ${row.clueCount} clue, ` +
                `${row.investigationCount} investigation, ${row.answerCount} answer.`,
            })),
            ...report.byChapter.map((row) => ({
              name: `Part group: ${row.key || "ungrouped"}`,
              text: `${row.mysteryCount} mysteries, ${row.beatCount} beats across ` +
                `${row.sectionCount} parts.`,
            })),
          ]}
        />
      )}
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [
            `${headline.mysteryCount} mysteries, ${headline.beatCount} beats tagged; ` +
              `${headline.answeredCount} answered, ${headline.unansweredCount} unanswered.`,
            ...analysis.tracks.map((track) =>
              `${track.name}: ${mysteryDerivedStateById(track.state)?.name ?? track.state}, ` +
              `${track.beatCount} beats, ${track.answerCount} answer beats.`),
            ...report.notes.map((note) => note.message),
          ].join("\n"),
          "Copied the mystery reading.",
          setStatus,
        )}
      >
        Copy mystery reading
      </button>
    </section>
  );
}

/* ---------------- Romance depth (romanceDepth) ---------------- */

type RomanceView = "all" | "connections" | "apparatus" | "knowledge" | "mixes" | "sharing" | "groups";

const ROMANCE_VIEWS: readonly { id: RomanceView; name: string; explanation: string }[] = [
  { id: "all", name: "All romance readings", explanation: "Connections, apparatus, who knows, mixes, sharing, groups." },
  { id: "connections", name: "Connection by connection", explanation: "State, choice shape, spans, and declared fields per connection." },
  { id: "apparatus", name: "Barriers and threads", explanation: "Declared beside placed, addressed, answered, still open." },
  { id: "knowledge", name: "Who knows what", explanation: "Knowers, confidants, learners, and who stays unaware." },
  { id: "mixes", name: "Mixes across connections", explanation: "Kind, standing, scope, state, shape, and roles counted." },
  { id: "sharing", name: "Connections sharing parts", explanation: "Where two declared connections occupy the same parts." },
  { id: "groups", name: "Groups", explanation: "Connections grouped by kind, standing, and part group." },
];

function RomanceSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [view, setView] = useState<RomanceView>("all");
  const [definitions, setDefinitions] = useState<RomanceDefinition[]>([]);
  const [beats, setBeats] = useState<RomanceBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<RomanceKind>("unspecified");
  const [statusValue, setStatusValue] = useState<RomanceStatus>("planned");
  const [scope, setScope] = useState<RomanceScope>("document");
  const [scopeLabel, setScopeLabel] = useState("");
  const [participants, setParticipants] = useState("");
  const [premise, setPremise] = useState("");
  const [wants, setWants] = useState("");
  const [boundaries, setBoundaries] = useState("");
  const [care, setCare] = useState("");
  const [intendedForm, setIntendedForm] = useState("");
  const [choiceTiming, setChoiceTiming] = useState("");
  const [intendedAudience, setIntendedAudience] = useState<RomanceAudience>("unspecified");
  const [stakes, setStakes] = useState("");
  const [whatChanges, setWhatChanges] = useState("");
  const [targetPercent, setTargetPercent] = useState("");
  const [questions, setQuestions] = useState("");
  const [barriers, setBarriers] = useState("");
  const [sharedThreads, setSharedThreads] = useState("");
  const [agreements, setAgreements] = useState("");
  const [knowers, setKnowers] = useState("");
  const [unaware, setUnaware] = useState("");
  const [confidants, setConfidants] = useState("");
  const [presentLinks, setPresentLinks] = useState("");
  const [beatRomance, setBeatRomance] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<RomanceBeatRole>("meet");
  const [beatVisibility, setBeatVisibility] = useState<RomanceVisibility>("shown");
  const [beatAudience, setBeatAudience] = useState<RomanceAudience>("reader");
  const [beatAlignment, setBeatAlignment] = useState<RomanceAlignment>("unspecified");
  const [beatWeight, setBeatWeight] = useState("2");
  const [beatParticipants, setBeatParticipants] = useState("");
  const [beatBarriers, setBeatBarriers] = useState("");
  const [beatThreads, setBeatThreads] = useState("");
  const [beatQuestions, setBeatQuestions] = useState("");
  const [beatAgreements, setBeatAgreements] = useState("");
  const [beatAddressed, setBeatAddressed] = useState("");
  const [beatAnswered, setBeatAnswered] = useState("");
  const [beatPresent, setBeatPresent] = useState("");
  const [beatLearners, setBeatLearners] = useState("");
  const [beatUnaware, setBeatUnaware] = useState("");
  const [beatOpen, setBeatOpen] = useState("");
  const [beatPresentBeats, setBeatPresentBeats] = useState("");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [dormant, setDormant] = useState("");
  const [choiceCluster, setChoiceCluster] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<RomanceView, "all">): boolean => view === "all" || view === id;

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id, title: part.label, chapterId: "", kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildRomanceDepthReport({
      definitions, beats, sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        dormantSections: wave18Num(dormant),
        choiceClusterSections: wave18Num(choiceCluster),
      },
    }),
    [definitions, beats, sections, returnAbsent, dormant, choiceCluster],
  );

  const addDefinition = () => {
    if (name.trim() === "") { setStatus("Name the connection first, in your own words."); return; }
    const id = `romance-${definitions.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const target = wave18Num(targetPercent);
    setDefinitions((items) => upsertRomanceDefinition(items, {
      id, name: name.trim(), kind, status: statusValue,
      scope, scopeLabel: scopeLabel.trim(),
      participantIds: wave17Words(participants),
      premise, wantsLabel: wants, boundariesLabel: boundaries,
      careLabel: care, intendedForm,
      choiceTimingLabel: choiceTiming,
      intendedAudience, stakes,
      whatChangesWhenChosen: whatChanges,
      notes: "", colorToken: "",
      targetChoicePosition: target === undefined
        ? null : Math.min(100, Math.max(0, target)) / 100,
      declaredQuestionIds: wave17Words(questions),
      declaredBarrierIds: wave17Words(barriers),
      declaredSharedThreadIds: wave17Words(sharedThreads),
      declaredAgreementIds: wave17Words(agreements),
      knowerIds: wave17Words(knowers),
      unawareIds: wave17Words(unaware),
      confidantIds: wave17Words(confidants),
      linkedPresentBeatIds: wave17Words(presentLinks),
      linkedCharacterIds: [], linkedConflictIds: [],
      linkedRevealIds: [], linkedClimaxIds: [],
      linkedArcIds: [], linkedForeshadowIds: [],
      linkedBackstoryIds: [], linkedMysteryIds: [],
      linkedEndingIds: [],
      archived: false, createdAt: 0, updatedAt: 0,
    }).definitions);
    setBeatRomance(id);
    setStatus(`“${name.trim()}” declared for this visit. Tag where it moves below.`);
    setName(""); setScopeLabel(""); setParticipants(""); setPremise("");
    setWants(""); setBoundaries(""); setCare(""); setIntendedForm("");
    setChoiceTiming(""); setStakes(""); setWhatChanges("");
    setTargetPercent(""); setQuestions(""); setBarriers("");
    setSharedThreads(""); setAgreements(""); setKnowers("");
    setUnaware(""); setConfidants(""); setPresentLinks("");
  };
  const addBeat = () => {
    const romanceId = beatRomance || definitions[0]?.id || "";
    if (romanceId === "") { setStatus("Declare a connection first, then tag its beats."); return; }
    if (parts.length === 0) { setStatus("This piece has no parts yet, so there is nowhere to tag a beat."); return; }
    setBeats((items) => upsertRomanceBeat(items, {
      romanceId,
      sectionId: beatPart || parts[0]?.id || "",
      role: beatRole, visibility: beatVisibility,
      audience: beatAudience, alignment: beatAlignment,
      weight: (wave18Num(beatWeight) ?? 2) as RomanceWeight,
      participantIds: wave17Words(beatParticipants),
      barrierIds: wave17Words(beatBarriers),
      sharedThreadIds: wave17Words(beatThreads),
      questionIds: wave17Words(beatQuestions),
      agreementIds: wave17Words(beatAgreements),
      addressedBarrierIds: wave17Words(beatAddressed),
      answeredQuestionIds: wave17Words(beatAnswered),
      presentIds: wave17Words(beatPresent),
      learnerIds: wave17Words(beatLearners),
      stillUnawareIds: wave17Words(beatUnaware),
      openQuestionIds: wave17Words(beatOpen),
      presentBeatIds: wave17Words(beatPresentBeats),
      note: "", evidence: "", updatedAt: 0,
    }).beats);
    setStatus("Beat tagged for this visit. The reading below counts it.");
  };

  const { headline, analysis } = report;
  const romanceName = (id: string): string =>
    definitions.find((item) => item.id === id)?.name ?? id;
  const mixRows = <T extends string>(
    rows: readonly { id: T; count: number; share: number }[],
    prefix: string,
    label: (id: T) => string,
    unit: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${label(row.id)}`,
    text: `${row.count} ${unit} (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave30-section" aria-label="Romance depth">
      <SectionHeading
        title="Romances: connections you declare and place"
        explanation="Meetings, closeness, barriers, choices, and who knows."
      />
      <p className="vp-tools-note">
        Nothing is read from the text: a connection counts
        here only when you declare it, a beat only where you
        tag it, and togetherness only from present tags you
        state. No form a connection takes is treated as the
        endpoint it travels toward; staying, parting well,
        and never naming it are each a complete intention.
        What you declare stays in this sheet, and nothing
        is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which romance reading to show" options={ROMANCE_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="Declare a connection" explanation="The people, the premise, and who already knows." />
      <Wave17TextField id="vp-tools-romance-name" label="Connection name" value={name} placeholder="For example “Mara and Tom”" onChange={setName} />
      <Wave17Select id="vp-tools-romance-kind" label="Connection kind" value={kind} options={ROMANCE_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setKind} />
      <Wave17Select id="vp-tools-romance-status" label="Standing" value={statusValue} options={ROMANCE_STATUS_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setStatusValue} />
      <Wave17Select id="vp-tools-romance-scope" label="Whose connection it is" value={scope} options={ROMANCE_SCOPE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setScope} />
      <Wave17TextField id="vp-tools-romance-scope-label" label="Which one, in your words (optional)" value={scopeLabel} placeholder="For example a storyline or character name" onChange={setScopeLabel} />
      <Wave17TextField id="vp-tools-romance-participants" label="People in it (comma-separated, optional)" value={participants} placeholder="Your own word for each person" onChange={setParticipants} />
      <Wave17TextField id="vp-tools-romance-premise" label="What the connection is (optional)" value={premise} placeholder="In your words, as declared" onChange={setPremise} />
      <Wave17TextField id="vp-tools-romance-wants" label="What the people want (optional)" value={wants} placeholder="Each want kept on the record" onChange={setWants} />
      <Wave17TextField id="vp-tools-romance-boundaries" label="Boundaries and needs declared (optional)" value={boundaries} placeholder="As you state them for the people" onChange={setBoundaries} />
      <Wave17TextField id="vp-tools-romance-care" label="How care is shown (optional)" value={care} placeholder="In your words" onChange={setCare} />
      <Wave17TextField id="vp-tools-romance-form" label="Form it is meant to take (optional)" value={intendedForm} placeholder="For example “staying, on new terms”, or “never named”" onChange={setIntendedForm} />
      <Wave17TextField id="vp-tools-romance-timing" label="When any choice is meant to land (optional)" value={choiceTiming} placeholder="For example “the harbour scene”, or “never, on purpose”" onChange={setChoiceTiming} />
      <Wave17Select id="vp-tools-romance-audience" label="Whom any disclosure is meant to reach" value={intendedAudience} options={ROMANCE_AUDIENCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setIntendedAudience} />
      <Wave17TextField id="vp-tools-romance-stakes" label="What rides on the connection (optional)" value={stakes} placeholder="What choosing, or not choosing, costs" onChange={setStakes} />
      <Wave17TextField id="vp-tools-romance-changes" label="What changes when the choice is made (optional)" value={whatChanges} placeholder="For the people, the reader, or both" onChange={setWhatChanges} />
      <Wave17TextField id="vp-tools-romance-target" label="Where the first choice is meant to sit, percent through (optional)" value={targetPercent} placeholder="0 to 100; drift is described plainly" type="number" onChange={setTargetPercent} />
      <Wave17TextField id="vp-tools-romance-questions" label="Open questions declared (comma-separated, optional)" value={questions} placeholder="Your own word for each question between them" onChange={setQuestions} />
      <Wave17TextField id="vp-tools-romance-barriers" label="Barriers declared (comma-separated, optional)" value={barriers} placeholder="Distance, timing, obligations, in your words" onChange={setBarriers} />
      <Wave17TextField id="vp-tools-romance-threads" label="Shared threads declared (comma-separated, optional)" value={sharedThreads} placeholder="An activity, place, object, or ritual" onChange={setSharedThreads} />
      <Wave17TextField id="vp-tools-romance-agreements" label="Agreements declared (comma-separated, optional)" value={agreements} placeholder="Agreements the people have named" onChange={setAgreements} />
      <Wave17TextField id="vp-tools-romance-knowers" label="Who already knows (comma-separated, optional)" value={knowers} placeholder="Declared knowers, before any beat" onChange={setKnowers} />
      <Wave17TextField id="vp-tools-romance-unaware" label="Who does not know (comma-separated, optional)" value={unaware} placeholder="Declared unaware, before any beat" onChange={setUnaware} />
      <Wave17TextField id="vp-tools-romance-confidants" label="Confidants (comma-separated, optional)" value={confidants} placeholder="Whom a participant talks to about it" onChange={setConfidants} />
      <Wave17TextField id="vp-tools-romance-links" label="Present beats it touches (comma-separated, optional)" value={presentLinks} placeholder="Your own word for each present beat" onChange={setPresentLinks} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDefinition}>Declare this connection</button>

      <SectionHeading title="Tag a romance beat" explanation="Where the connection moves, and whom it reaches." />
      <Wave17Select id="vp-tools-romance-beat-romance" label="Connection" value={beatRomance} options={[{ value: "", label: definitions[0]?.name ?? "Declare a connection first" }, ...definitions.map((item) => ({ value: item.id, label: item.name }))]} onChange={setBeatRomance} />
      <Wave17Select id="vp-tools-romance-beat-part" label="In this part" value={beatPart} options={[{ value: "", label: parts[0]?.label ?? "First part" }, ...parts.map((part) => ({ value: part.id, label: part.label }))]} onChange={setBeatPart} />
      <Wave17Select id="vp-tools-romance-beat-role" label="Beat role" value={beatRole} options={ROMANCE_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatRole} />
      <Wave17Select id="vp-tools-romance-beat-visibility" label="How visible it is there" value={beatVisibility} options={ROMANCE_VISIBILITY_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatVisibility} />
      <Wave17Select id="vp-tools-romance-beat-audience" label="Whom it reaches" value={beatAudience} options={ROMANCE_AUDIENCE_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatAudience} />
      <Wave17Select id="vp-tools-romance-beat-alignment" label="How the people are aligned" value={beatAlignment} options={ROMANCE_ALIGNMENT_DEFS.map((def) => ({ value: def.id, label: def.name }))} onChange={setBeatAlignment} />
      <Wave17Select id="vp-tools-romance-beat-weight" label="Weight, as you judge it" value={beatWeight} options={[{ value: "1", label: "1 — light" }, { value: "2", label: "2 — standard" }, { value: "3", label: "3 — load-bearing" }]} onChange={setBeatWeight} />
      <Wave17TextField id="vp-tools-romance-beat-participants" label="People this beat is about (comma-separated, optional)" value={beatParticipants} placeholder="Present or not, as you tag them" onChange={setBeatParticipants} />
      <Wave17TextField id="vp-tools-romance-beat-barriers" label="Barriers touched here (comma-separated, optional)" value={beatBarriers} placeholder="The same words you declared them by" onChange={setBeatBarriers} />
      <Wave17TextField id="vp-tools-romance-beat-threads" label="Shared threads touched here (comma-separated, optional)" value={beatThreads} placeholder="The same words you declared them by" onChange={setBeatThreads} />
      <Wave17TextField id="vp-tools-romance-beat-questions" label="Questions touched here (comma-separated, optional)" value={beatQuestions} placeholder="The same words you declared them by" onChange={setBeatQuestions} />
      <Wave17TextField id="vp-tools-romance-beat-agreements" label="Agreements touched here (comma-separated, optional)" value={beatAgreements} placeholder="Named, kept, changed, or set aside" onChange={setBeatAgreements} />
      <Wave17TextField id="vp-tools-romance-beat-addressed" label="Barriers addressed here (comma-separated, optional)" value={beatAddressed} placeholder="Addressed is your word for it" onChange={setBeatAddressed} />
      <Wave17TextField id="vp-tools-romance-beat-answered" label="Questions answered here (comma-separated, optional)" value={beatAnswered} placeholder="Answered between the people, as tagged" onChange={setBeatAnswered} />
      <Wave17TextField id="vp-tools-romance-beat-present" label="Who is present (comma-separated, optional)" value={beatPresent} placeholder="Togetherness is read from this list only" onChange={setBeatPresent} />
      <Wave17TextField id="vp-tools-romance-beat-learners" label="Who learns of it here (comma-separated, optional)" value={beatLearners} placeholder="Only whom you tag as learning" onChange={setBeatLearners} />
      <Wave17TextField id="vp-tools-romance-beat-unaware" label="Who is still unaware (comma-separated, optional)" value={beatUnaware} placeholder="Still outside the telling here" onChange={setBeatUnaware} />
      <Wave17TextField id="vp-tools-romance-beat-open" label="Questions still open here (comma-separated, optional)" value={beatOpen} placeholder="Read at the choice from its own tags" onChange={setBeatOpen} />
      <Wave17TextField id="vp-tools-romance-beat-links" label="Present beats touched here (comma-separated, optional)" value={beatPresentBeats} placeholder="Your own word for each present beat" onChange={setBeatPresentBeats} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>Tag this beat</button>
      <Wave17TextField id="vp-tools-romance-return" label="Absent parts before a return counts (optional)" value={returnAbsent} placeholder="Default 2 parts" type="number" onChange={setReturnAbsent} />
      <Wave17TextField id="vp-tools-romance-dormant" label="Quiet parts before a connection reads dormant (optional)" value={dormant} placeholder="Default 3 parts" type="number" onChange={setDormant} />
      <Wave17TextField id="vp-tools-romance-cluster" label="Parts within which choices cluster (optional)" value={choiceCluster} placeholder="Default 1 part" type="number" onChange={setChoiceCluster} />

      {definitions.length > 0 && (
        <ul className="vp-tools-list">
          {definitions.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {romanceKindById(item.kind)?.name ?? item.kind}
                  {" · "}{romanceStatusById(item.status)?.name ?? item.status}
                  {" · "}{romanceScopeById(item.scope)?.name ?? item.scope}
                  {item.scopeLabel !== "" ? `: ${item.scopeLabel}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => setRomanceStatus(items, item.id, "decided").definitions)}>
                Mark decided
              </button>
              <button type="button" className="vp-tools-button" onClick={() => setDefinitions((items) => removeRomanceDefinition(items, item.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat, index) => (
            <li key={`${beat.romanceId}-${beat.sectionId}-${beat.role}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {romanceName(beat.romanceId)}: {romanceBeatRoleById(beat.role)?.name ?? beat.role}
                </span>
                <span className="vp-tools-row__text">
                  {beat.sectionId} · {romanceVisibilityById(beat.visibility)?.name ?? beat.visibility}
                  {" · reaches "}{romanceAudienceById(beat.audience)?.name ?? beat.audience}
                  {" · "}{romanceAlignmentById(beat.alignment)?.name ?? beat.alignment}
                  {" · weight "}{beat.weight}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setBeats((items) => removeRomanceBeat(items, beat.romanceId, beat.sectionId, beat.role))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Connections" value={String(headline.romanceCount)} explanation={`${headline.decidedCount} decided, ${headline.undecidedCount} undecided.`} />
        <StatCard name="Beats tagged" value={String(headline.beatCount)} explanation={`${headline.taggedSectionCount} of ${headline.sectionCount} parts carry one.`} />
        <StatCard name="Meet to choice" value={headline.medianMeetToChoiceSpan === null ? "not tagged" : `${formatNumber(headline.medianMeetToChoiceSpan)} parts`} explanation="Median span where both are tagged." />
        <StatCard name="Choice spacing" value={headline.medianChoiceGap === null ? "not tagged" : `${formatNumber(headline.medianChoiceGap)} parts`} explanation={`${headline.longestChoiceFreeRun} parts in the longest choice-free run.`} />
      </div>

      {show("connections") && (
        <Wave19Rows
          title="Connection by connection"
          explanation="State, shape, balance, spans, declared fields."
          emptyText="Declare a connection and tag its beats to read it here."
          rows={analysis.tracks.map((track) => ({
            name: track.name,
            text: `${romanceDerivedStateById(track.state)?.name ?? track.state}; ` +
              `${romanceChoiceShapeById(track.choiceShape)?.name ?? track.choiceShape} choice, ` +
              `${romanceBalanceById(track.balance)?.name ?? track.balance} balance, ` +
              `${romanceSpacingClassById(track.spacingClass)?.name ?? track.spacingClass} spacing, ` +
              `${romanceVisibilityClassById(track.visibilityClass)?.name ?? track.visibilityClass} visibility, ` +
              `${romanceAftermathById(track.aftermath)?.name ?? track.aftermath} aftermath; ` +
              `${track.beatCount} beats in ${track.sectionCount} parts ` +
              `(${track.encounterCount} encounter, ${track.closenessCount} closeness, ` +
              `${track.disclosureCount} disclosure, ${track.conflictCount} conflict, ` +
              `${track.distanceCount} distance, ${track.choiceCount} choice, ` +
              `${track.echoCount} echo); together in ${track.togetherSectionCount} parts` +
              (track.meetToChoiceSections === null
                ? ""
                : `; meet to choice ${track.meetToChoiceSections} parts`) +
              (track.placementDelta === null
                ? ""
                : `; choice sits ${formatNumber(Math.abs(track.placementDelta) * 100)} percent ` +
                  `${track.placementDelta > 0 ? "after" : "before"} your target`) +
              (track.openAtChoiceQuestionIds.length > 0
                ? `; open at the choice: ${track.openAtChoiceQuestionIds.join(", ")}`
                : "") +
              `; ${track.declaredFields.length} fields declared` +
              (track.statusMismatch ? "; standing and beats tell different stories" : "") + ".",
          }))}
        />
      )}
      {show("apparatus") && (
        <Wave19Rows
          title="Barriers, threads, questions, agreements"
          explanation="Declared beside placed; neither record overwrites the other."
          emptyText="Declare barriers or threads to read the apparatus here."
          rows={analysis.tracks.flatMap((track) => [
            {
              name: `${track.name}: barriers`,
              text: `${track.declaredBarrierIds.length} declared, ${track.placedBarrierIds.length} placed` +
                (track.unplacedDeclaredBarrierIds.length > 0
                  ? `; declared, never placed: ${track.unplacedDeclaredBarrierIds.join(", ")}` : "") +
                (track.undeclaredPlacedBarrierIds.length > 0
                  ? `; placed, never declared: ${track.undeclaredPlacedBarrierIds.join(", ")}` : "") +
                `; addressed: ${track.addressedBarrierIds.join(", ") || "none tagged"}; ` +
                `unaddressed: ${track.unaddressedBarrierIds.join(", ") || "none"}.`,
            },
            {
              name: `${track.name}: shared threads`,
              text: `${track.declaredSharedThreadIds.length} declared, ${track.placedSharedThreadIds.length} placed` +
                (track.unplacedDeclaredSharedThreadIds.length > 0
                  ? `; declared, never placed: ${track.unplacedDeclaredSharedThreadIds.join(", ")}` : "") +
                (track.undeclaredPlacedSharedThreadIds.length > 0
                  ? `; placed, never declared: ${track.undeclaredPlacedSharedThreadIds.join(", ")}` : "") + ".",
            },
            {
              name: `${track.name}: questions`,
              text: `${track.declaredQuestionIds.length} declared, ${track.placedQuestionIds.length} placed; ` +
                `answered: ${track.answeredQuestionIds.join(", ") || "none tagged"}; ` +
                `unanswered: ${track.unansweredQuestionIds.join(", ") || "none"}` +
                (track.questionsCarriedPastChoiceIds.length > 0
                  ? `; carried past the choice: ${track.questionsCarriedPastChoiceIds.join(", ")}` : "") + ".",
            },
            {
              name: `${track.name}: agreements`,
              text: `${track.declaredAgreementIds.length} declared, ${track.placedAgreementIds.length} placed` +
                (track.unplacedDeclaredAgreementIds.length > 0
                  ? `; declared, never placed: ${track.unplacedDeclaredAgreementIds.join(", ")}` : "") +
                (track.undeclaredPlacedAgreementIds.length > 0
                  ? `; placed, never declared: ${track.undeclaredPlacedAgreementIds.join(", ")}` : "") + ".",
            },
          ])}
        />
      )}
      {show("knowledge") && (
        <Wave19Rows
          title="Who knows, learns, and stays unaware"
          explanation="Declared knowledge beside tagged learning, per connection."
          emptyText="Declare knowers or tag learners to read knowledge here."
          rows={analysis.tracks.flatMap((track) => [
            {
              name: track.name,
              text: `${track.readerShownBeatCount} beats show the reader, ` +
                `${track.castShownBeatCount} show the cast` +
                (track.readerCastKnowledgeGap === null
                  ? ""
                  : `; reader and cast first shown ${Math.abs(track.readerCastKnowledgeGap)} parts apart`) +
                (track.declaredKnowerIds.length > 0
                  ? `; declared knowers: ${track.declaredKnowerIds.join(", ")}` : "") +
                (track.confidantIds.length > 0
                  ? `; confidants: ${track.confidantIds.join(", ")}` : "") +
                (track.unawareWhoLearnIds.length > 0
                  ? `; unaware who learn: ${track.unawareWhoLearnIds.join(", ")}` : "") +
                (track.unawareNeverLearnIds.length > 0
                  ? `; unaware who never learn here: ${track.unawareNeverLearnIds.join(", ")}` : "") +
                (track.stillUnawareAfterChoiceIds.length > 0
                  ? `; still unaware after the choice: ${track.stillUnawareAfterChoiceIds.join(", ")}` : "") + ".",
            },
            ...track.knowledge.map((person) => ({
              name: `${track.name}: ${person.personId}`,
              text: `${person.declaredKnower ? "declared knower; " : ""}` +
                `${person.declaredUnaware ? "declared unaware; " : ""}` +
                `${person.isConfidant ? "confidant; " : ""}` +
                `${person.isParticipant ? "participant; " : ""}` +
                (person.firstLearnIndex === null
                  ? "never tagged as learning"
                  : `first learns in part ${person.firstLearnIndex + 1}`) +
                `; present at ${person.presentCount} beats` +
                `${person.presentAtChoice ? ", including the choice" : ""}.`,
            })),
            ...track.participants.map((person) => ({
              name: `${track.name}: ${person.participantId} present`,
              text: `Present at ${person.presentCount} beats, together with ` +
                `another participant in ${person.togetherSectionCount} parts, ` +
                `alone in ${person.aloneSectionCount}; about them while ` +
                `absent at ${person.aboutWhileAbsentCount} beats.`,
            })),
          ])}
        />
      )}
      {show("mixes") && (
        <Wave19Rows
          title="Mixes across connections"
          explanation="Kind, scope, state, shape, balance, roles."
          emptyText="Declare connections to see the mixes here."
          rows={[
            ...mixRows(analysis.kindMix, "Kind", (id) => romanceKindById(id)?.name ?? id, "connections"),
            ...mixRows(analysis.statusMix, "Standing", (id) => romanceStatusById(id)?.name ?? id, "connections"),
            ...mixRows(analysis.scopeMix, "Scope", (id) => romanceScopeById(id)?.name ?? id, "connections"),
            ...mixRows(analysis.stateMix, "State", (id) => romanceDerivedStateById(id)?.name ?? id, "connections"),
            ...mixRows(analysis.choiceShapeMix, "Choice shape", (id) => romanceChoiceShapeById(id)?.name ?? id, "connections"),
            ...mixRows(analysis.balanceMix, "Balance", (id) => romanceBalanceById(id)?.name ?? id, "connections"),
            ...mixRows(analysis.spacingMix, "Spacing", (id) => romanceSpacingClassById(id)?.name ?? id, "connections"),
            ...mixRows(analysis.visibilityClassMix, "Visibility", (id) => romanceVisibilityClassById(id)?.name ?? id, "connections"),
            ...mixRows(analysis.aftermathMix, "Aftermath", (id) => romanceAftermathById(id)?.name ?? id, "connections"),
            ...mixRows(analysis.roleMix, "Beat role", (id) => romanceBeatRoleById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.visibilityMix, "Beat visibility", (id) => romanceVisibilityById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.audienceMix, "Beat audience", (id) => romanceAudienceById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.alignmentMix, "Alignment", (id) => romanceAlignmentById(id)?.name ?? id, "beats"),
            ...analysis.segmentTotals.map((row) => ({
              name: `${row.segment} third`,
              text: `${row.beatCount} beats: ${row.encounterCount} encounter, ` +
                `${row.closenessCount} closeness, ${row.disclosureCount} disclosure, ` +
                `${row.conflictCount} conflict, ${row.distanceCount} distance, ` +
                `${row.choiceCount} choice, ${row.echoCount} echo.`,
            })),
          ]}
        />
      )}
      {show("sharing") && (
        <Wave19Rows
          title="Connections sharing parts"
          explanation="Where two declared connections occupy the same parts."
          emptyText="Tag beats for two connections to see shared parts here."
          rows={analysis.cooccurrence.filter((row) => row.sharedCount > 0).map((row) => ({
            name: `${romanceName(row.romanceAId)} with ${romanceName(row.romanceBId)}`,
            text: `${row.sharedCount} shared parts; relation ${row.relation}` +
              (row.choiceSharedSectionIds.length > 0
                ? `; choices share ${row.choiceSharedSectionIds.length} parts`
                : "") +
              (row.sharedParticipantIds.length > 0
                ? `; shared participants: ${row.sharedParticipantIds.join(", ")}`
                : "") + ".",
          }))}
        />
      )}
      {show("groups") && (
        <Wave19Rows
          title="Groups by kind and standing"
          explanation="Beats, choices, and closeness inside each group."
          emptyText="Declare connections to group them here."
          rows={[
            ...report.byKind.map((row) => ({
              name: `Kind: ${romanceKindById(row.key)?.name ?? row.key}`,
              text: `${row.romanceCount} connections, ${row.beatCount} beats, ` +
                `${row.decidedCount} decided, ${row.openEndedCount} open-ended, ` +
                `${row.endedCount} ended.`,
            })),
            ...report.byStatus.map((row) => ({
              name: `Standing: ${romanceStatusById(row.key)?.name ?? row.key}`,
              text: `${row.romanceCount} connections, ${row.beatCount} beats, ` +
                `${row.encounterCount} encounter, ${row.closenessCount} closeness, ` +
                `${row.conflictCount} conflict, ${row.choiceCount} choice.`,
            })),
            ...report.byChapter.map((row) => ({
              name: `Part group: ${row.key || "ungrouped"}`,
              text: `${row.romanceCount} connections, ${row.beatCount} beats across ` +
                `${row.sectionCount} parts.`,
            })),
          ]}
        />
      )}
      {report.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [
            `${headline.romanceCount} connections, ${headline.beatCount} beats tagged; ` +
              `${headline.decidedCount} decided, ${headline.undecidedCount} undecided.`,
            ...analysis.tracks.map((track) =>
              `${track.name}: ${romanceDerivedStateById(track.state)?.name ?? track.state}, ` +
              `${track.beatCount} beats, ${track.choiceCount} choice beats.`),
            ...report.notes.map((note) => note.message),
          ].join("\n"),
          "Copied the romance reading.",
          setStatus,
        )}
      >
        Copy romance reading
      </button>
    </section>
  );
}

/* ---------------- Horror depth (horrorDepth) ---------------- */

type HorrorView = "all" | "threats" | "apparatus" | "knowledge"
  | "mixes" | "sharing" | "groups";

const HORROR_VIEWS: readonly {
  id: HorrorView; name: string; explanation: string;
}[] = [
  { id: "all", name: "All horror readings",
    explanation: "Threats, signs and rules, who knows, mixes, sharing, groups." },
  { id: "threats", name: "Threat by threat",
    explanation: "State, balance, spans, and declared fields per threat." },
  { id: "apparatus", name: "Signs, rules, refuges, costs",
    explanation: "Declared beside placed, learned, paid, still open." },
  { id: "knowledge", name: "Who knows what",
    explanation: "Knowers, skeptics, protectors, learners, unaware." },
  { id: "mixes", name: "Mixes across threats",
    explanation: "Kind, standing, scope, state, shape, and roles counted." },
  { id: "sharing", name: "Threats sharing parts",
    explanation: "Where two declared threats occupy the same parts." },
  { id: "groups", name: "Groups",
    explanation: "Threats grouped by kind, standing, and scope." },
];

function HorrorSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200),
    [props.documentText],
  );
  const [view, setView] = useState<HorrorView>("all");
  const [definitions, setDefinitions] =
    useState<HorrorDefinition[]>([]);
  const [beats, setBeats] = useState<HorrorBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<HorrorKind>("unspecified");
  const [statusValue, setStatusValue] =
    useState<HorrorStatus>("planned");
  const [scope, setScope] = useState<HorrorScope>("document");
  const [scopeLabel, setScopeLabel] = useState("");
  const [threat, setThreat] = useState("");
  const [dread, setDread] = useState("");
  const [rulesLabel, setRulesLabel] = useState("");
  const [signsLabel, setSignsLabel] = useState("");
  const [vulnerability, setVulnerability] = useState("");
  const [refugeLabel, setRefugeLabel] = useState("");
  const [confrontation, setConfrontation] = useState("");
  const [timing, setTiming] = useState("");
  const [intendedAudience, setIntendedAudience] =
    useState<HorrorAudience>("unspecified");
  const [stakes, setStakes] = useState("");
  const [changes, setChanges] = useState("");
  const [targetPercent, setTargetPercent] = useState("");
  const [signs, setSigns] = useState("");
  const [rules, setRules] = useState("");
  const [refuges, setRefuges] = useState("");
  const [costs, setCosts] = useState("");
  const [threatened, setThreatened] = useState("");
  const [knowers, setKnowers] = useState("");
  const [unaware, setUnaware] = useState("");
  const [skeptics, setSkeptics] = useState("");
  const [protectors, setProtectors] = useState("");
  const [presentLinks, setPresentLinks] = useState("");
  const [beatHorror, setBeatHorror] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<HorrorBeatRole>("unease");
  const [beatVisibility, setBeatVisibility] =
    useState<HorrorVisibility>("hinted");
  const [beatAudience, setBeatAudience] =
    useState<HorrorAudience>("reader");
  const [beatCertainty, setBeatCertainty] =
    useState<HorrorCertainty>("ambiguous");
  const [beatWeight, setBeatWeight] = useState("2");
  const [beatSigns, setBeatSigns] = useState("");
  const [beatRules, setBeatRules] = useState("");
  const [beatRefuges, setBeatRefuges] = useState("");
  const [beatCosts, setBeatCosts] = useState("");
  const [beatLearned, setBeatLearned] = useState("");
  const [beatCrossed, setBeatCrossed] = useState("");
  const [beatPaid, setBeatPaid] = useState("");
  const [beatPresent, setBeatPresent] = useState("");
  const [beatThreatened, setBeatThreatened] = useState("");
  const [beatLearners, setBeatLearners] = useState("");
  const [beatUnaware, setBeatUnaware] = useState("");
  const [beatOpenSigns, setBeatOpenSigns] = useState("");
  const [beatPresentBeats, setBeatPresentBeats] = useState("");
  const [returnAbsent, setReturnAbsent] = useState("");
  const [dormant, setDormant] = useState("");
  const [cluster, setCluster] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<HorrorView, "all">): boolean =>
    view === "all" || view === id;

  const sections = useMemo(
    () => parts.map((part) => ({
      id: part.id, title: part.label, chapterId: "", kind: "",
      wordCount: countWordsIn(part.text),
    })),
    [parts],
  );
  const report = useMemo(
    () => buildHorrorDepthReport({
      definitions, beats, sections,
      options: {
        returnAbsentSections: wave18Num(returnAbsent),
        dormantSections: wave18Num(dormant),
        resolutionClusterSections: wave18Num(cluster),
      },
    }),
    [definitions, beats, sections, returnAbsent, dormant, cluster],
  );

  const addDefinition = () => {
    if (name.trim() === "") {
      setStatus("Name the dread or threat first, in your own words.");
      return;
    }
    const id = `horror-${definitions.length + 1}-` +
      name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const aim = wave18Num(targetPercent);
    setDefinitions((items) => upsertHorrorDefinition(items, {
      id, name: name.trim(), kind, status: statusValue,
      scope, scopeLabel: scopeLabel.trim(),
      threatLabel: threat, dreadLabel: dread,
      rulesLabel, signsLabel,
      vulnerabilityLabel: vulnerability,
      refugeLabel, intendedConfrontation: confrontation,
      confrontationTimingLabel: timing,
      intendedAudience, stakes,
      whatChangesWhenFaced: changes,
      notes: "", colorToken: "",
      targetResolutionPosition: aim === undefined
        ? null : Math.min(100, Math.max(0, aim)) / 100,
      declaredSignIds: wave17Words(signs),
      declaredRuleIds: wave17Words(rules),
      declaredRefugeIds: wave17Words(refuges),
      declaredCostIds: wave17Words(costs),
      threatenedIds: wave17Words(threatened),
      knowerIds: wave17Words(knowers),
      unawareIds: wave17Words(unaware),
      skepticIds: wave17Words(skeptics),
      protectorIds: wave17Words(protectors),
      linkedPresentBeatIds: wave17Words(presentLinks),
      linkedCharacterIds: [], linkedConflictIds: [],
      linkedMysteryIds: [], linkedRevealIds: [],
      linkedClimaxIds: [], linkedArcIds: [],
      linkedForeshadowIds: [], linkedSettingIds: [],
      linkedEndingIds: [],
      archived: false, createdAt: 0, updatedAt: 0,
    }).definitions);
    setBeatHorror(id);
    setStatus(
      `“${name.trim()}” declared for this visit. ` +
      "Tag where it lands below.");
    setName(""); setScopeLabel(""); setThreat(""); setDread("");
    setRulesLabel(""); setSignsLabel(""); setVulnerability("");
    setRefugeLabel(""); setConfrontation(""); setTiming("");
    setStakes(""); setChanges(""); setTargetPercent("");
    setSigns(""); setRules(""); setRefuges(""); setCosts("");
    setThreatened(""); setKnowers(""); setUnaware("");
    setSkeptics(""); setProtectors(""); setPresentLinks("");
  };
  const addBeat = () => {
    const horrorId = beatHorror || definitions[0]?.id || "";
    if (horrorId === "") {
      setStatus("Declare a dread or threat first, then tag its beats.");
      return;
    }
    if (parts.length === 0) {
      setStatus("This piece has no parts yet, so there is nowhere to tag a beat.");
      return;
    }
    setBeats((items) => upsertHorrorBeat(items, {
      horrorId,
      sectionId: beatPart || parts[0]?.id || "",
      role: beatRole, visibility: beatVisibility,
      audience: beatAudience, certainty: beatCertainty,
      weight: (wave18Num(beatWeight) ?? 2) as HorrorWeight,
      signIds: wave17Words(beatSigns),
      ruleIds: wave17Words(beatRules),
      refugeIds: wave17Words(beatRefuges),
      costIds: wave17Words(beatCosts),
      learnedRuleIds: wave17Words(beatLearned),
      brokenRuleIds: wave17Words(beatCrossed),
      paidCostIds: wave17Words(beatPaid),
      presentIds: wave17Words(beatPresent),
      threatenedIds: wave17Words(beatThreatened),
      learnerIds: wave17Words(beatLearners),
      stillUnawareIds: wave17Words(beatUnaware),
      openSignIds: wave17Words(beatOpenSigns),
      presentBeatIds: wave17Words(beatPresentBeats),
      note: "", evidence: "", updatedAt: 0,
    }).beats);
    setStatus("Beat tagged for this visit. The reading below counts it.");
  };

  const { analysis } = report;
  const horrorName = (id: string): string =>
    definitions.find((item) => item.id === id)?.name ?? id;
  const mixRows = <T extends string>(
    rows: readonly { id: T; count: number; share: number }[],
    prefix: string,
    label: (id: T) => string,
    unit: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${label(row.id)}`,
    text: `${row.count} ${unit} (${wave17Share(row.share)}).`,
  }));
  const spanText = (value: number | null, unit: string): string =>
    value === null ? "not tagged" : `${formatNumber(value)} ${unit}`;

  return (
    <section
      className="vp-tools-stack vp-tools-wave31-section"
      aria-label="Horror depth"
    >
      <SectionHeading
        title="Horrors: dread and threats you declare and place"
        explanation="Signs, rules, refuges, costs, and who knows."
      />
      <p className="vp-tools-note">
        Nothing is read from the text: a threat counts here
        only when you declare it, a beat only where you tag
        it, and a refuge is safe only in your filing. Whether
        the threat is real, imagined, or explained away stays
        whatever you file; leaving it unresolved on purpose
        is a complete design. What you declare stays in this
        sheet, and nothing is saved.
      </p>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      <Wave17Choices
        label="Which horror reading to show"
        options={HORROR_VIEWS} value={view} onPick={setView}
      />

      <SectionHeading
        title="Declare a dread or threat"
        explanation="What is feared, its rules, and who already knows."
      />
      <Wave17TextField
        id="vp-tools-horror-name" label="Dread or threat name"
        value={name} placeholder="For example “the thing in the walls”"
        onChange={setName}
      />
      <Wave17Select
        id="vp-tools-horror-kind" label="Threat kind" value={kind}
        options={HORROR_KIND_DEFS.map((def) => ({
          value: def.id, label: def.name,
        }))}
        onChange={setKind}
      />
      <Wave17Select
        id="vp-tools-horror-status" label="Standing"
        value={statusValue}
        options={HORROR_STATUS_DEFS.map((def) => ({
          value: def.id, label: def.name,
        }))}
        onChange={setStatusValue}
      />
      <Wave17Select
        id="vp-tools-horror-scope" label="Where the dread sits"
        value={scope}
        options={HORROR_SCOPE_DEFS.map((def) => ({
          value: def.id, label: def.name,
        }))}
        onChange={setScope}
      />
      <Wave17TextField
        id="vp-tools-horror-scope-label"
        label="Which one, in your words (optional)"
        value={scopeLabel}
        placeholder="For example a character or place name"
        onChange={setScopeLabel}
      />
      <Wave17TextField
        id="vp-tools-horror-threat"
        label="What the threat is, as declared (optional)"
        value={threat}
        placeholder="Unknown or rumoured is a complete filing"
        onChange={setThreat}
      />
      <Wave17TextField
        id="vp-tools-horror-dread"
        label="What is feared (optional)" value={dread}
        placeholder="In your words, as declared" onChange={setDread}
      />
      <Wave17TextField
        id="vp-tools-horror-rules-label"
        label="Rules and limits declared (optional)"
        value={rulesLabel} placeholder="How it works, as you state it"
        onChange={setRulesLabel}
      />
      <Wave17TextField
        id="vp-tools-horror-signs-label"
        label="Signs declared (optional)" value={signsLabel}
        placeholder="Traces or omens, in your words"
        onChange={setSignsLabel}
      />
      <Wave17TextField
        id="vp-tools-horror-vulnerability"
        label="Weakness or limit declared (optional)"
        value={vulnerability} placeholder="As you state it"
        onChange={setVulnerability}
      />
      <Wave17TextField
        id="vp-tools-horror-refuge-label"
        label="Refuge declared (optional)" value={refugeLabel}
        placeholder="Safety as you file it, for as long as it holds"
        onChange={setRefugeLabel}
      />
      <Wave17TextField
        id="vp-tools-horror-confrontation"
        label="How any facing is meant to arrive (optional)"
        value={confrontation}
        placeholder="For example “she opens the door herself”"
        onChange={setConfrontation}
      />
      <Wave17TextField
        id="vp-tools-horror-timing"
        label="When that facing is meant to land (optional)"
        value={timing}
        placeholder="For example “the last night”, or “never, on purpose”"
        onChange={setTiming}
      />
      <Wave17Select
        id="vp-tools-horror-audience"
        label="Whom the material is meant to reach"
        value={intendedAudience}
        options={HORROR_AUDIENCE_DEFS.map((def) => ({
          value: def.id, label: def.name,
        }))}
        onChange={setIntendedAudience}
      />
      <Wave17TextField
        id="vp-tools-horror-stakes"
        label="What rides on the threat (optional)" value={stakes}
        placeholder="What facing it, or not facing it, costs"
        onChange={setStakes}
      />
      <Wave17TextField
        id="vp-tools-horror-changes"
        label="What changes when it is faced (optional)"
        value={changes} placeholder="For the cast, the reader, or both"
        onChange={setChanges}
      />
      <Wave17TextField
        id="vp-tools-horror-aim"
        label="Where the first resolution is meant to sit, percent through (optional)"
        value={targetPercent}
        placeholder="0 to 100; drift is described plainly"
        type="number" onChange={setTargetPercent}
      />
      <Wave17TextField
        id="vp-tools-horror-signs"
        label="Signs declared (comma-separated, optional)"
        value={signs} placeholder="Your own word for each sign"
        onChange={setSigns}
      />
      <Wave17TextField
        id="vp-tools-horror-rules"
        label="Rules declared (comma-separated, optional)"
        value={rules} placeholder="Your own word for each rule"
        onChange={setRules}
      />
      <Wave17TextField
        id="vp-tools-horror-refuges"
        label="Refuges declared (comma-separated, optional)"
        value={refuges} placeholder="Your own word for each refuge"
        onChange={setRefuges}
      />
      <Wave17TextField
        id="vp-tools-horror-costs"
        label="Costs declared (comma-separated, optional)"
        value={costs} placeholder="Your own word for each cost"
        onChange={setCosts}
      />
      <Wave17TextField
        id="vp-tools-horror-threatened"
        label="Who is threatened (comma-separated, optional)"
        value={threatened} placeholder="Your own word for each person"
        onChange={setThreatened}
      />
      <Wave17TextField
        id="vp-tools-horror-knowers"
        label="Who already knows (comma-separated, optional)"
        value={knowers} placeholder="Declared knowers, before any beat"
        onChange={setKnowers}
      />
      <Wave17TextField
        id="vp-tools-horror-unaware"
        label="Who does not know (comma-separated, optional)"
        value={unaware} placeholder="Declared unaware, before any beat"
        onChange={setUnaware}
      />
      <Wave17TextField
        id="vp-tools-horror-skeptics"
        label="Who doubts (comma-separated, optional)"
        value={skeptics} placeholder="Declared skeptics, as you file them"
        onChange={setSkeptics}
      />
      <Wave17TextField
        id="vp-tools-horror-protectors"
        label="Who protects (comma-separated, optional)"
        value={protectors} placeholder="Declared protectors, as you file them"
        onChange={setProtectors}
      />
      <Wave17TextField
        id="vp-tools-horror-links"
        label="Present beats it touches (comma-separated, optional)"
        value={presentLinks} placeholder="Your own word for each present beat"
        onChange={setPresentLinks}
      />
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addDefinition}
      >
        Declare this dread or threat
      </button>
      {definitions.length > 0 && (
        <ul className="vp-tools-list">
          {definitions.map((item) => (
            <li key={item.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {horrorKindById(item.kind)?.name ?? item.kind}
                  {" · "}
                  {horrorStatusById(item.status)?.name ?? item.status}
                </span>
              </div>
              <button
                type="button" className="vp-tools-button"
                onClick={() => setDefinitions((items) =>
                  setHorrorStatus(
                    items, item.id, "deliberately-unresolved",
                  ).definitions)}
              >
                Leave unresolved
              </button>
              <button
                type="button" className="vp-tools-button"
                onClick={() => setDefinitions(
                  (items) => removeHorrorDefinition(items, item.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Tag a horror beat"
        explanation="Where the dread lands, and whom it reaches."
      />
      <Wave17Select
        id="vp-tools-horror-beat-horror" label="Dread or threat"
        value={beatHorror}
        options={[
          { value: "",
            label: definitions[0]?.name ?? "Declare a threat first" },
          ...definitions.map((item) => ({
            value: item.id, label: item.name,
          })),
        ]}
        onChange={setBeatHorror}
      />
      <Wave17Select
        id="vp-tools-horror-beat-part" label="In this part"
        value={beatPart}
        options={[
          { value: "", label: parts[0]?.label ?? "First part" },
          ...parts.map((part) => ({
            value: part.id, label: part.label,
          })),
        ]}
        onChange={setBeatPart}
      />
      <Wave17Select
        id="vp-tools-horror-beat-role" label="Beat role"
        value={beatRole}
        options={HORROR_BEAT_ROLE_DEFS.map((def) => ({
          value: def.id, label: def.name,
        }))}
        onChange={setBeatRole}
      />
      <Wave17Select
        id="vp-tools-horror-beat-visibility" label="How visible"
        value={beatVisibility}
        options={HORROR_VISIBILITY_DEFS.map((def) => ({
          value: def.id, label: def.name,
        }))}
        onChange={setBeatVisibility}
      />
      <Wave17Select
        id="vp-tools-horror-beat-audience" label="Whom it reaches"
        value={beatAudience}
        options={HORROR_AUDIENCE_DEFS.map((def) => ({
          value: def.id, label: def.name,
        }))}
        onChange={setBeatAudience}
      />
      <Wave17Select
        id="vp-tools-horror-beat-certainty" label="How certain, as filed"
        value={beatCertainty}
        options={HORROR_CERTAINTY_DEFS.map((def) => ({
          value: def.id, label: def.name,
        }))}
        onChange={setBeatCertainty}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-weight"
        label="Weight you give this beat, 1 to 3"
        value={beatWeight} placeholder="1 light, 2 standard, 3 load-bearing"
        type="number" onChange={setBeatWeight}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-signs"
        label="Signs touched here (comma-separated, optional)"
        value={beatSigns} placeholder="The words you declared them under"
        onChange={setBeatSigns}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-rules"
        label="Rules touched here (comma-separated, optional)"
        value={beatRules} placeholder="The words you declared them under"
        onChange={setBeatRules}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-refuges"
        label="Refuges touched here (comma-separated, optional)"
        value={beatRefuges} placeholder="The words you declared them under"
        onChange={setBeatRefuges}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-costs"
        label="Costs touched here (comma-separated, optional)"
        value={beatCosts} placeholder="The words you declared them under"
        onChange={setBeatCosts}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-learned"
        label="Rules learned here (comma-separated, optional)"
        value={beatLearned} placeholder="Learned, or believed learned"
        onChange={setBeatLearned}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-crossed"
        label="Rules tagged as not holding here (comma-separated, optional)"
        value={beatCrossed} placeholder="As you file them at this beat"
        onChange={setBeatCrossed}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-paid"
        label="Costs paid here (comma-separated, optional)"
        value={beatPaid} placeholder="Costs this beat pays, as tagged"
        onChange={setBeatPaid}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-present"
        label="Who is present (comma-separated, optional)"
        value={beatPresent} placeholder="Your own word for each person"
        onChange={setBeatPresent}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-threatened"
        label="Who is threatened here (comma-separated, optional)"
        value={beatThreatened} placeholder="As you file them at this beat"
        onChange={setBeatThreatened}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-learners"
        label="Who learns here (comma-separated, optional)"
        value={beatLearners} placeholder="Who learns of it at this beat"
        onChange={setBeatLearners}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-unaware"
        label="Who is still unaware (comma-separated, optional)"
        value={beatUnaware} placeholder="Still unaware after this beat"
        onChange={setBeatUnaware}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-open"
        label="Signs still open here (comma-separated, optional)"
        value={beatOpenSigns} placeholder="Unexplained or unanswered, as tagged"
        onChange={setBeatOpenSigns}
      />
      <Wave17TextField
        id="vp-tools-horror-beat-present-beats"
        label="Present beats touched (comma-separated, optional)"
        value={beatPresentBeats} placeholder="Your own word for each present beat"
        onChange={setBeatPresentBeats}
      />
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addBeat}
      >
        Tag this beat
      </button>
      <Wave17TextField
        id="vp-tools-horror-return"
        label="Quiet parts before a return counts (optional)"
        value={returnAbsent} placeholder="Default 2 parts"
        type="number" onChange={setReturnAbsent}
      />
      <Wave17TextField
        id="vp-tools-horror-dormant"
        label="Quiet parts before a looming threat reads dormant (optional)"
        value={dormant} placeholder="Default 3 parts; a description only"
        type="number" onChange={setDormant}
      />
      <Wave17TextField
        id="vp-tools-horror-cluster"
        label="Parts apart before resolutions read clustered (optional)"
        value={cluster} placeholder="Default 1 part"
        type="number" onChange={setCluster}
      />
      {beats.length > 0 && (
        <ul className="vp-tools-list">
          {beats.map((beat, index) => (
            <li
              key={`${beat.horrorId}-${beat.sectionId}-${beat.role}-${index}`}
              className="vp-tools-row"
            >
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {horrorName(beat.horrorId)}
                </span>
                <span className="vp-tools-row__text">
                  {horrorBeatRoleById(beat.role)?.name ?? beat.role}
                  {" in "}
                  {parts.find((part) => part.id === beat.sectionId)
                    ?.label ?? beat.sectionId}
                  {" · "}
                  {horrorVisibilityById(beat.visibility)?.name
                    ?? beat.visibility}
                </span>
              </div>
              <button
                type="button" className="vp-tools-button"
                onClick={() => setBeats((items) => removeHorrorBeat(
                  items, beat.horrorId, beat.sectionId, beat.role))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard
          name="Threats declared"
          value={String(analysis.horrorCount)}
          explanation={
            `${analysis.activeHorrorCount} active, ` +
            `${analysis.archivedHorrorCount} archived.`}
        />
        <StatCard
          name="Beats tagged"
          value={String(analysis.beatCount)}
          explanation={
            `${analysis.markedSectionCount} of ` +
            `${analysis.sectionCount} parts carry one.`}
        />
        <StatCard
          name="Part coverage"
          value={wave17Share(analysis.coverage)}
          explanation="Parts carrying a tagged beat, of all parts."
        />
        <StatCard
          name="Unplaced threats"
          value={String(analysis.unplacedIds.length)}
          explanation={
            `${analysis.dormantIds.length} read dormant ` +
            "at the quiet-parts setting."}
        />
      </div>

      {show("threats") && (
        <Wave19Rows
          title="Threat by threat"
          explanation="State from beats, balance, spans, declared fields."
          emptyText="Declare a dread or threat above to read it here."
          rows={analysis.tracks.map((track) => ({
            name: track.name,
            text: `${horrorKindById(track.kind)?.name ?? track.kind}; ` +
              `declared ` +
              `${horrorStatusById(track.declaredStatus)?.name
                ?? track.declaredStatus}, beats read ` +
              `${horrorDerivedStateById(track.state)?.name
                ?? track.state}` +
              `${track.statusMismatch
                ? "; the two filings differ, yours to settle" : ""}; ` +
              `${track.beatCount} beats in ${track.sectionCount} ` +
              `parts (${wave17Share(track.coverage)}); ` +
              `${track.dreadCount} dread, ${track.contactCount} ` +
              `contact, ${track.pressureCount} pressure, ` +
              `${track.respiteCount} respite, ` +
              `${track.resolutionCount} resolution, ` +
              `${track.aftermathCount} aftermath; balance ` +
              `${horrorBalanceById(track.balance)?.name
                ?? track.balance}; spacing ` +
              `${horrorSpacingClassById(track.spacingClass)?.name
                ?? track.spacingClass}; visibility ` +
              `${horrorVisibilityClassById(track.visibilityClass)
                ?.name ?? track.visibilityClass}; aftermath ` +
              `${horrorAftermathById(track.aftermath)?.name
                ?? track.aftermath}; resolution shape ` +
              `${horrorResolutionShapeById(track.resolutionShape)
                ?.name ?? track.resolutionShape}; ` +
              `dread to contact ${spanText(
                track.dreadToContactSections, "parts")}, ` +
              `contact to resolution ${spanText(
                track.contactToResolutionSections, "parts")}, ` +
              `harm to refuge ${spanText(
                track.harmToRefugeSections, "parts")}; ` +
              `declared fields: ${track.declaredFields
                .join(", ") || "none yet"}.`,
          }))}
        />
      )}
      {show("apparatus") && (
        <Wave19Rows
          title="Signs, rules, refuges, and costs"
          explanation="Declared beside placed; neither record overwrites."
          emptyText="Declare signs, rules, refuges, or costs above."
          rows={analysis.tracks.flatMap((track) => [
            {
              name: `${track.name}: signs`,
              text: `declared ${track.declaredSignIds.join(", ")
                || "none"}; placed ${track.placedSignIds.join(", ")
                || "none"}; declared, not yet placed: ` +
                `${track.unplacedDeclaredSignIds.join(", ")
                  || "none"}; placed, never declared: ` +
                `${track.undeclaredPlacedSignIds.join(", ")
                  || "none"}; open at the resolution: ` +
                `${track.signsOpenAtResolution.join(", ") || "none"}; ` +
                `open after it: ` +
                `${track.signsOpenAfterResolution.join(", ")
                  || "none"}.`,
            },
            {
              name: `${track.name}: rules`,
              text: `declared ${track.declaredRuleIds.join(", ")
                || "none"}; placed ${track.placedRuleIds.join(", ")
                || "none"}; learned ${track.learnedRuleIds
                  .join(", ") || "none"}; tagged as not holding ` +
                `${track.brokenRuleIds.join(", ") || "none"}; ` +
                `never learned as tagged: ` +
                `${track.unlearnedRuleIds.join(", ") || "none"}.`,
            },
            {
              name: `${track.name}: refuges and costs`,
              text: `refuges declared ` +
                `${track.declaredRefugeIds.join(", ") || "none"}, ` +
                `placed ${track.placedRefugeIds.join(", ")
                  || "none"}; costs declared ` +
                `${track.declaredCostIds.join(", ") || "none"}, ` +
                `placed ${track.placedCostIds.join(", ") || "none"}, ` +
                `paid ${track.paidCostIds.join(", ") || "none"}, ` +
                `not paid as tagged ` +
                `${track.unpaidCostIds.join(", ") || "none"}.`,
            },
          ])}
        />
      )}
      {show("knowledge") && (
        <Wave19Rows
          title="Who knows, doubts, protects, and learns"
          explanation="Declared knowers beside tagged learning."
          emptyText="Declare knowers or tag learners to read them here."
          rows={analysis.tracks.flatMap((track) => [
            {
              name: `${track.name}: reader beside cast`,
              text: `${track.readerShownBeatCount} beats shown to ` +
                `the reader, ${track.castShownBeatCount} shown to ` +
                `the cast, ${track.readerHintBeatCount} reader ` +
                `hints, ${track.castHintBeatCount} cast hints; ` +
                `knowledge gap ${spanText(
                  track.readerCastKnowledgeGap, "parts")}; ` +
                `learners tagged: ${track.learnerIds.join(", ")
                  || "none"}; never tagged learning: ` +
                `${track.neverLearnedIds.join(", ") || "none"}.`,
            },
            ...track.knowledge.map((person) => ({
              name: `${track.name}: ${person.personId}`,
              text: `${person.declaredKnower ? "declared knower; " : ""}` +
                `${person.declaredUnaware
                  ? "declared unaware; " : ""}` +
                `${person.isSkeptic ? "skeptic; " : ""}` +
                `${person.isProtector ? "protector; " : ""}` +
                `${person.declaredThreatened
                  ? "declared threatened; " : ""}` +
                `present at ${person.presentCount} beats, ` +
                `threatened at ${person.threatenedCount}, ` +
                `learns at ${person.learnCount}` +
                (person.firstLearnIndex === null
                  ? "; no learning beat tagged"
                  : `, first in part ${person.firstLearnIndex + 1}`) +
                `${person.presentAtKnowledge
                  ? "; present at a knowledge beat" : ""}` +
                `${person.presentAtContact
                  ? "; present at contact" : ""}` +
                `${person.presentAtResolution
                  ? "; present at the resolution" : ""}.`,
            })),
          ])}
        />
      )}
      {show("mixes") && (
        <Wave19Rows
          title="Mixes across threats"
          explanation="Counts and shares, each axis kept apart."
          emptyText="Declare threats and tag beats to count mixes here."
          rows={[
            ...mixRows(analysis.kindMix, "Kind",
              (id) => horrorKindById(id)?.name ?? id, "threats"),
            ...mixRows(analysis.statusMix, "Standing",
              (id) => horrorStatusById(id)?.name ?? id, "threats"),
            ...mixRows(analysis.scopeMix, "Scope",
              (id) => horrorScopeById(id)?.name ?? id, "threats"),
            ...mixRows(analysis.stateMix, "State from beats",
              (id) => horrorDerivedStateById(id)?.name ?? id,
              "threats"),
            ...mixRows(analysis.resolutionShapeMix,
              "Resolution shape",
              (id) => horrorResolutionShapeById(id)?.name ?? id,
              "threats"),
            ...mixRows(analysis.balanceMix, "Balance",
              (id) => horrorBalanceById(id)?.name ?? id, "threats"),
            ...mixRows(analysis.roleMix, "Beat role",
              (id) => horrorBeatRoleById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.beatVisibilityMix, "Visibility",
              (id) => horrorVisibilityById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.beatAudienceMix, "Audience",
              (id) => horrorAudienceById(id)?.name ?? id, "beats"),
            ...mixRows(analysis.beatCertaintyMix, "Certainty",
              (id) => horrorCertaintyById(id)?.name ?? id, "beats"),
            {
              name: "Spacing of first beats",
              text: `dread firsts: ${analysis.dreadSpacing
                .entries.length} placed; contact firsts: ` +
                `${analysis.contactSpacing.entries.length}; ` +
                `resolution firsts: ` +
                `${analysis.resolutionSpacing.entries.length}; ` +
                `clustered resolution pairs: ` +
                `${analysis.resolutionSpacing.clusteredPairs
                  .length}.`,
            },
            {
              name: "Concentration across threats",
              text: `effective threat count ` +
                `${formatNumber(analysis.concentration.effectiveCount, 2)}` +
                (analysis.concentration.topHorrorId
                  ? `; largest share ` +
                    `${wave17Share(analysis.concentration.topShare)} ` +
                    `(${horrorName(
                      analysis.concentration.topHorrorId)})`
                  : "") + ".",
            },
          ]}
        />
      )}
      {show("sharing") && (
        <Wave19Rows
          title="Threats sharing parts"
          explanation="Declared threats occupying the same parts."
          emptyText="Two threats tagged in one part read here."
          rows={analysis.cooccurrence.map((row) => ({
            name: `${horrorName(row.aId)} with ${horrorName(row.bId)}`,
            text: `${row.relation.replace(/-/g, " ")}; ` +
              `${row.count} shared` +
              (row.sharedIds.length > 0
                ? `: ${row.sharedIds.join(", ")}` : "") + ".",
          }))}
        />
      )}
      {show("groups") && (
        <Wave19Rows
          title="Groups by kind, standing, and scope"
          explanation="Threats and beats in each declared group."
          emptyText="Declare a threat to group it here."
          rows={[
            ...report.kindProfiles.map((row) => ({
              name: `Kind: ${horrorKindById(row.groupId)?.name
                ?? row.groupId}`,
              text: `${row.horrorCount} threats, ${row.beatCount} ` +
                `beats, ${row.dreadCount} dread, ` +
                `${row.contactCount} contact, ` +
                `${row.resolutionCount} resolution.`,
            })),
            ...report.statusProfiles.map((row) => ({
              name: `Standing: ${horrorStatusById(row.groupId)?.name
                ?? row.groupId}`,
              text: `${row.horrorCount} threats, ${row.beatCount} beats.`,
            })),
            ...report.scopeProfiles.map((row) => ({
              name: `Scope: ${horrorScopeById(row.groupId)?.name
                ?? row.groupId}`,
              text: `${row.horrorCount} threats, ${row.beatCount} beats.`,
            })),
            ...analysis.segmentProfiles.map((row) => ({
              name: `Part third: ${row.segment}`,
              text: `${row.beatCount} beats: ${row.dreadCount} ` +
                `dread, ${row.contactCount} contact, ` +
                `${row.pressureCount} pressure, ` +
                `${row.respiteCount} respite, ` +
                `${row.resolutionCount} resolution, ` +
                `${row.aftermathCount} aftermath.`,
            })),
          ]}
        />
      )}
      {analysis.notes.map((note, index) => (
        <p key={index} className="vp-tools-note">{note.message}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [
            `${analysis.horrorCount} threats declared, ` +
              `${analysis.beatCount} beats tagged in ` +
              `${analysis.markedSectionCount} of ` +
              `${analysis.sectionCount} parts.`,
            ...analysis.tracks.map((track) =>
              `${track.name}: ` +
              `${horrorDerivedStateById(track.state)?.name
                ?? track.state}, ${track.beatCount} beats, ` +
              `${track.dreadCount} dread, ` +
              `${track.contactCount} contact, ` +
              `${track.resolutionCount} resolution.`),
            ...analysis.notes.map((note) => note.message),
          ].join("\n"),
          "Copied the horror reading.",
          setStatus,
        )}
      >
        Copy horror reading
      </button>
    </section>
  );
}

function ComedySection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200), [props.documentText]);
  const [definitions, setDefinitions] = useState<ComedyDefinition[]>([]);
  const [beats, setBeats] = useState<ComedyBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ComedyKind>("unspecified");
  const [premise, setPremise] = useState("");
  const [setup, setSetup] = useState("");
  const [payoff, setPayoff] = useState("");
  const [beatThread, setBeatThread] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<ComedyBeatRole>("setup");
  const [status, setStatus] = useState("");
  const sections = useMemo(() => parts.map((part) => ({
    id: part.id, title: part.label, chapterId: "", kind: "", wordCount: countWordsIn(part.text),
  })), [parts]);
  const report = useMemo(
    () => buildComedyDepthReport({ definitions, beats, sections }),
    [definitions, beats, sections]);
  const addThread = () => {
    if (name.trim() === "") {
      setStatus("Name the comic thread first, in your own words."); return;
    }
    const id = `comedy-${definitions.length + 1}-` +
      name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
    setDefinitions((items) => upsertComedyDefinition(items, {
      id, name: name.trim(), kind, premiseLabel: premise,
      setupLabel: setup, payoffLabel: payoff,
    }).definitions);
    setBeatThread(id); setName(""); setPremise(""); setSetup(""); setPayoff("");
    setStatus(`“${name.trim()}” declared for this visit. Tag where it lands below.`);
  };
  const addBeat = () => {
    const comedyId = beatThread || definitions[0]?.id || "";
    if (comedyId === "" || parts.length === 0) {
      setStatus("Declare a thread first, in a piece with parts to tag."); return;
    }
    setBeats((items) => upsertComedyBeat(items, {
      comedyId, sectionId: beatPart || parts[0].id, role: beatRole,
    }).beats);
    setStatus("Beat tagged for this visit; the reading below counts it.");
  };
  return (
    <section className="vp-tools-stack vp-tools-wave32-section" aria-label="Comedy depth">
      <SectionHeading title="Comedy: threads you declare and beats you tag"
        explanation="Setups, payoffs, callbacks, and who is in on it, as you file them." />
      <p className="vp-tools-note">
        Nothing is read from the text: a thread is comedy here because you
        declare it, and whether a payoff lands is whatever you file. No
        funniness is judged, a setup left unpaid is a structure, and
        nothing is saved — declarations live in this visit only.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17TextField id="vp-tools-comedy-name" label="Thread name"
        value={name} placeholder="For example “the ladder”" onChange={setName} />
      <Wave17Select id="vp-tools-comedy-kind" label="Kind you declare" value={kind}
        options={COMEDY_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))}
        onChange={setKind} />
      <Wave17TextField id="vp-tools-comedy-premise" label="Premise (optional)"
        value={premise} placeholder="In your words" onChange={setPremise} />
      <Wave17TextField id="vp-tools-comedy-setup" label="Declared setup (optional)"
        value={setup} placeholder="What is planted or misunderstood" onChange={setSetup} />
      <Wave17TextField id="vp-tools-comedy-payoff" label="Declared payoff (optional)"
        value={payoff} placeholder="“Never” is a complete declaration" onChange={setPayoff} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addThread}>
        Declare this thread
      </button>
      <Wave17Select id="vp-tools-comedy-beat-thread" label="Thread to tag"
        value={beatThread || definitions[0]?.id || ""}
        options={definitions.map((d) => ({ value: d.id, label: d.name }))}
        onChange={setBeatThread} />
      <Wave17Select id="vp-tools-comedy-beat-part" label="Part it lands in"
        value={beatPart || parts[0]?.id || ""}
        options={parts.map((part) => ({ value: part.id, label: part.label }))}
        onChange={setBeatPart} />
      <Wave17Select id="vp-tools-comedy-beat-role" label="Beat role you file"
        value={beatRole}
        options={COMEDY_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))}
        onChange={setBeatRole} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>
        Tag this beat
      </button>
      <Wave32Rows label="Declared threads" empty="No thread declared yet."
        rows={report.analysis.tracks.map((track) => ({
          name: track.name,
          text: `${track.state.replace(/-/g, " ")}; ${track.beatCount} beats ` +
            `(${track.setupCount} setup, ${track.payoffCount} payoff, ` +
            `${track.callbackCount} callback) across ${track.sectionCount} parts.`,
        }))} />
      {definitions.map((d) => (
        <button key={d.id} type="button" className="vp-tools-button"
          onClick={() => setDefinitions((items) => removeComedyDefinition(items, d.id))}>
          Remove “{d.name}” from this visit
        </button>
      ))}
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          report.analysis.tracks.map((t) =>
            `${t.name}: ${t.state}, ${t.beatCount} beats.`).join("\n") ||
            "No comedy thread declared.",
          "Copied the comedy reading.", setStatus)}>
        Copy comedy reading
      </button>
    </section>
  );
}

function QuestSection(props: { documentText: string }): JSX.Element {
  const parts = useMemo(
    () => documentParts(props.documentText).slice(0, 200), [props.documentText]);
  const [definitions, setDefinitions] = useState<QuestDefinition[]>([]);
  const [beats, setBeats] = useState<QuestBeat[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<QuestKind>("unspecified");
  const [objective, setObjective] = useState("");
  const [destination, setDestination] = useState("");
  const [stakes, setStakes] = useState("");
  const [beatQuest, setBeatQuest] = useState("");
  const [beatPart, setBeatPart] = useState("");
  const [beatRole, setBeatRole] = useState<QuestBeatRole>("call");
  const [status, setStatus] = useState("");
  const sections = useMemo(() => parts.map((part) => ({
    id: part.id, title: part.label, chapterId: "", kind: "",
    wordCount: countWordsIn(part.text),
  })), [parts]);
  const report = useMemo(
    () => buildQuestDepthReport({ definitions, beats, sections }),
    [definitions, beats, sections]);
  const addQuest = () => {
    if (name.trim() === "") {
      setStatus("Name the quest first, in your own words."); return;
    }
    const id = `quest-${definitions.length + 1}-` +
      name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
    setDefinitions((items) => upsertQuestDefinition(items, {
      id, name: name.trim(), kind, statedObjective: objective,
      destinationLabel: destination, stakes,
    }).definitions);
    setBeatQuest(id); setName(""); setObjective(""); setDestination(""); setStakes("");
    setStatus(`“${name.trim()}” declared for this visit. Tag where it moves below.`);
  };
  const addBeat = () => {
    const questId = beatQuest || definitions[0]?.id || "";
    if (questId === "" || parts.length === 0) {
      setStatus("Declare a quest first, in a piece with parts to tag."); return;
    }
    setBeats((items) => upsertQuestBeat(items, {
      questId, sectionId: beatPart || parts[0].id, role: beatRole,
    }).beats);
    setStatus("Beat tagged for this visit; the reading below counts it.");
  };
  return (
    <section className="vp-tools-stack vp-tools-wave33-section" aria-label="Quest depth">
      <SectionHeading title="Quests: undertakings you declare and beats you tag"
        explanation="Calls, ordeals, attainments, and what is left open, as you file them." />
      <p className="vp-tools-note">
        Nothing is read from the text: an undertaking is a quest here
        because you declare it, and attainment is whatever you file. No
        quest is graded, one left open is a structure, and nothing is
        saved — declarations live in this visit only.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17TextField id="vp-tools-quest-name" label="Quest name"
        value={name} placeholder="For example “fetch the harbour ledger”" onChange={setName} />
      <Wave17Select id="vp-tools-quest-kind" label="Kind you declare" value={kind}
        options={QUEST_KIND_DEFS.map((def) => ({ value: def.id, label: def.name }))}
        onChange={setKind} />
      <Wave17TextField id="vp-tools-quest-objective" label="Stated objective (optional)"
        value={objective} placeholder="As stated to the seeker, in your words" onChange={setObjective} />
      <Wave17TextField id="vp-tools-quest-destination" label="Destination (optional)"
        value={destination} placeholder="Where it is headed, in your words" onChange={setDestination} />
      <Wave17TextField id="vp-tools-quest-stakes" label="Stakes (optional)"
        value={stakes} placeholder="What failing or refusing costs" onChange={setStakes} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addQuest}>Declare this quest</button>
      <Wave17Select id="vp-tools-quest-beat-quest" label="Quest to tag"
        value={beatQuest || definitions[0]?.id || ""}
        options={definitions.map((d) => ({ value: d.id, label: d.name }))}
        onChange={setBeatQuest} />
      <Wave17Select id="vp-tools-quest-beat-part" label="Part it lands in"
        value={beatPart || parts[0]?.id || ""}
        options={parts.map((part) => ({ value: part.id, label: part.label }))}
        onChange={setBeatPart} />
      <Wave17Select id="vp-tools-quest-beat-role" label="Beat role you file"
        value={beatRole}
        options={QUEST_BEAT_ROLE_DEFS.map((def) => ({ value: def.id, label: def.name }))}
        onChange={setBeatRole} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addBeat}>
        Tag this beat
      </button>
      <Wave32Rows label="Declared quests" empty="No quest declared yet."
        rows={report.analysis.tracks.map((track) => ({
          name: track.name,
          text: `${track.state.replace(/-/g, " ")}; ${track.beatCount} beats ` +
            `(${track.callCount} call, ${track.ordealCount} ordeal, ` +
            `${track.attainmentCount} attainment, ${track.failureCount} failure) ` +
            `across ${track.markedSectionCount} parts.`,
        }))} />
      {definitions.slice(0, 12).map((d) => (
        <button key={d.id} type="button" className="vp-tools-button"
          onClick={() => setDefinitions((items) => removeQuestDefinition(items, d.id))}>
          Remove “{d.name}” from this visit
        </button>
      ))}
      {definitions.length > 12 &&
        <p className="vp-tools-note">{definitions.length - 12} more not shown here.</p>}
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          report.analysis.tracks.map((t) =>
            `${t.name}: ${t.state}, ${t.beatCount} beats.`).join("\n") ||
            "No quest declared.",
          "Copied the quest reading.", setStatus)}>
        Copy quest reading
      </button>
    </section>
  );
}

/** Binder panel: the story tab, mounted only when visited. */
const StoryPanel = memo(function StoryPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--story">
      <StoryStructure documentText={props.documentText} />
      <PacingSection documentText={props.documentText} />
      <StoryThemesSection documentText={props.documentText} />
      <WorldSection documentText={props.documentText} />
      <ArcSection documentText={props.documentText} />
      <CharacterSection documentText={props.documentText} />
      <ConflictSection documentText={props.documentText} />
      <SettingSection documentText={props.documentText} />
      <ForeshadowSection documentText={props.documentText} />
      <SubplotSection documentText={props.documentText} />
      <StoryTimelineSection documentText={props.documentText} />
      <EndingSection documentText={props.documentText} />
      <RevealSection documentText={props.documentText} />
      <OpeningStorySection documentText={props.documentText} />
      <ClimaxSection documentText={props.documentText} />
      <BackstorySection documentText={props.documentText} />
      <MysterySection documentText={props.documentText} />
      <RomanceSection documentText={props.documentText} />
      <HorrorSection documentText={props.documentText} />
      <ComedySection documentText={props.documentText} />
      <QuestSection documentText={props.documentText} />
    </div>
  );
});
export default StoryPanel;
