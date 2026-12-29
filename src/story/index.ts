// VersoPad M12 story engine public API (lane 5/8).
// Pure models only — no storage, no DOM, no App/screen wiring. The
// coordinator persists nodes/plotlines/codex/tags and owns undo; views
// render these derivations. See docs/detailed/B-m12-m13.md §1.

export {
  DEFAULT_STORY_STATUSES,
  MAX_TREE_DEPTH,
  MIGRATION_PARENTS,
  RANK_STEP,
  ancestorsOf,
  childrenMap,
  childrenOf,
  compileOrder,
  depthOfNode,
  draftOrder,
  flattenTree,
  fromFlatSections,
  indentNode,
  insertNode,
  moveNode,
  moveSibling,
  outdentNode,
  removeNode,
  rollupWords,
  rootNodes,
  sanitizeStoryNode,
  sanitizeStoryNodes,
  sanitizeStoryTime,
  subtreeHeight,
  subtreeIds,
  updateNode,
  validateTree,
  visibleRows,
} from "./tree";
export type {
  FlatRow, InsertResult, MoveResult, StoryNode, StoryNodeInput,
  StoryTime, TreeIssue, TreeRepair,
} from "./tree";

export {
  assignPlotline,
  buildOutlineGrid,
  outlineRows,
  plotlineScenes,
  pruneMemberships,
  sanitizeMemberships,
  sanitizePlotline,
  sortByStoryTime,
  storyOrderReport,
  storyTimeLabel,
  storyTimeSortValue,
  togglePlotline,
  unassignPlotline,
} from "./grid";
export type {
  GridCell, GridRow, OutlineFilter, OutlineGrid, OutlineRow,
  Plotline, PlotlineMembership, StoryOrderReport,
} from "./grid";

export {
  CODEX_KIND_SUGGESTIONS,
  checkStoryThreads,
  continuityChecks,
  entityAppearances,
  fromBoardEntity,
  indexMentions,
  mentionKey,
  sanitizeCodexEntity,
  sanitizeStoryThread,
  toBoardEntity,
} from "./codex";
export type {
  AmbiguousMention, CodexEntity, CodexMention, CodexRelationship,
  ContinuityCode, ContinuityIssue, EntityAppearance, MentionIndex,
  NodeText, StoryThread, StoryThreadKind, ThreadReport,
} from "./codex";

export {
  STRUCTURE_LENSES,
  compareLenses,
  lensById,
  lensFitReport,
  lensOverlay,
  tagLensBeat,
  untagLensBeat,
} from "./lenses";
export type {
  LensBeat, LensBeatFit, LensFitReport, LensOverlayMarker,
  LensTag, StructureLens,
} from "./lenses";

export {
  PAGE_SETUPS,
  comparePageSetups,
  customPageSetup,
  eighthLabel,
  estimateWithSetup,
  linesForPageGeometry,
  pageBreakWarnings,
  pageSetupById,
  runtimeEstimates,
  scenePageSpans,
} from "./pagination";
export type {
  PageBreakWarning, PageBreakWarningCode, PageSetup,
  RuntimeEstimates, ScenePageSpan, SetupEstimate,
} from "./pagination";

// Depth modules (waves 3–7), barrelled wave 8 with explicit named
// exports like the rest of this barrel. One collision, resolved
// explicitly: continuity.ts and novelDepth.ts both export the type
// WordsByNode (identical alias: ReadonlyMap<string, number> |
// Record<string, number>). The bare name is continuity's (earlier
// module); novelDepth's is re-exported as NovelDepthWordsByNode.
export {
  CONTINUITY_RESEARCH_KINDS, DEFAULT_CONTINUITY_CHAPTER_KINDS,
  DEFAULT_CONTINUITY_UNIT_KINDS, TENSE_ALIASES, buildNovelContinuityReport,
  canonicalTense, chapterGoalProgress, checkTimelineConsistency,
  comparableStoryTime, describePovTenseConsistency,
  estimateNarrativeSignals, trackEntityMentions,
} from "./continuity";
export type {
  ChapterGoalEntry, ChapterGoalProgress, ChapterGoalProgressOptions,
  ChapterGoalState, ComparableStoryTime, EntityAbsence,
  EntityChapterPresence, EntityCoOccurrence, EntityMentionPoint,
  EntityMentionTrack, EntityMentionTrackOptions, EntityMentionTracking,
  EntityNodePresence, MentionFormUsage, NarrativePersonEstimate,
  NarrativeSignals, NarrativeTenseEstimate, NovelContinuityCategory,
  NovelContinuityInput, NovelContinuityNote, NovelContinuityNoteCode,
  NovelContinuityOptions, NovelContinuityReport, PovTenseChapterSummary,
  PovTenseConsistency, PovTenseConsistencyOptions, PovTenseTransition,
  PovTenseUnit, StoryTimeScale, TimelineConsistency,
  TimelineConsistencyOptions, TimelineTransition, TimelineUnit,
  ValueDistribution, ValueIsland, ValueRun, WordsByNode,
} from "./continuity";

export {
  MAX_PACE_SCHEDULE_DAYS, SUBPLOT_BEAT_ROLES, SUBPLOT_STATUSES,
  SUBPLOT_TRANSITIONS, TIMELINE_CERTAINTIES, addSubplotBeat,
  allocateWordGoal, analyzeSubplotThreads, analyzeTimelineEvents,
  buildNovelDepthReport, moveSubplotBeat, paceSchedule,
  planChapterSceneGoals, planWritingPace, reconcileSceneGoals,
  removeSubplotBeat, sanitizePovPlan, sanitizeSubplotBeat,
  sanitizeSubplotThread, sanitizeSubplotThreads, sanitizeTimelineEvent,
  sanitizeTimelineEvents, sortTimelineEvents, timelineEventDuration,
  timelineEventsInRange, trackPovBalance, transitionSubplotStatus,
} from "./novelDepth";
export type {
  ChapterSceneGoalPlan, GoalAllocation, GoalAllocationEntry,
  GoalAllocationResult, GoalReconciliation, NovelDepthInput,
  NovelDepthIssue, NovelDepthReport, PaceScheduleEntry, PovBalanceReport,
  PovPlanEntry, PovTrackEntry, SceneGoalEntry, SubplotBeat,
  SubplotEditResult, SubplotReport, SubplotStatus, SubplotThread,
  SubplotThreadReport, TimelineCertainty, TimelineEvent, TimelineOverlap,
  TimelineReport, WordsByNode as NovelDepthWordsByNode, WritingPacePlan,
} from "./novelDepth";

export {
  EMPTY_ENDING_TRACKER, ENDING_STATE_DEFS, ENDING_STATE_KINDS,
  LETTER_STATES, MARKER_KIND_SUGGESTIONS, PERFORMANCE_MARK_DEFS,
  PERFORMANCE_MARK_KINDS, PERSPECTIVE_PERSONS,
  SCENE_BLOCK_KIND_SUGGESTIONS, SCENE_RANK_STEP, UNSPECIFIED_PERSPECTIVE,
  VOICE_KIND_SUGGESTIONS, addAlternateEnding, addPerformanceMark,
  blocksForVoice, chooseAlternateEnding, clearVoiceReferences,
  createBlockMarker, createPerformanceMark, createSceneBlock,
  createVoiceTag, deriveBlockMarkers, dialogueTurns, effectiveEnding,
  emptySceneVoiceDocument, endingReport, formatPerformanceLine,
  letterReport, marksForBlock, marksForLine, mergeMarkers, moveSceneBlock,
  parsePerformanceMarks, performanceMarkCounts, perspectiveShifts,
  pruneOrphanAnnotations, removeAlternateEnding, removePerformanceMark,
  removeSceneBlock, removeVoiceTag, renumberSceneBlocks,
  sanitizeAlternateEnding, sanitizeBlockMarker, sanitizeEndingState,
  sanitizeEndingTracker, sanitizeLetterFrame, sanitizePerformanceMark,
  sanitizePerspective, sanitizeSceneBlock, sanitizeSceneVoiceDocument,
  sanitizeVoiceTag, sceneSummaries, setBlockAddressee, setBlockLetter,
  setBlockPerspective, setBlockVoice, setEndingState, setLetterState,
  shiftPerformanceMarks, sortSceneBlocks, upsertSceneBlock, upsertVoiceTag,
  validateSceneVoice, voiceShare, voicesInBlocks,
} from "./sceneVoice";
export type {
  AlternateEnding, BlockMarker, BlockMarkerInput, DialogueTurn,
  EndingReport, EndingState, EndingStateDef, EndingTracker, LetterFrame,
  LetterReport, LetterState, ParsePerformanceOptions, ParsedPerformance,
  PerformanceFormatStyle, PerformanceMark, PerformanceMarkDef,
  PerformanceMarkInput, Perspective, PerspectivePerson, PerspectiveShift,
  SceneBlock, SceneBlockInput, SceneSummary, SceneVoiceDocument,
  SceneVoiceIssue, SceneVoiceIssueCode, SceneVoiceRepair,
  ValidateSceneVoiceOptions, VoiceShare, VoiceTag, VoiceTagInput,
} from "./sceneVoice";

export {
  DEFAULT_RETURN_ABSENT_SECTIONS, MAX_MOTIFS, MAX_MOTIF_FORMS,
  TENSION_FLAT_EPSILON, TENSION_MAX, TENSION_MIN, TENSION_SHAPES,
  clampTension, classifyTensionShape, motifOccurrenceKey,
  motifOccurrencesInSection, motifTensionContext, pruneTensionTags,
  removeMotif, sanitizeMotif, sanitizeMotifs, sanitizeTensionTag,
  sanitizeTensionTags, setTension, tensionArc, tensionFor, tensionSegments,
  tensionShapeById, trackMotifs, upsertMotif,
} from "./tensionMotif";
export type {
  AmbiguousMotifMatch, Motif, MotifOccurrence, MotifReport, MotifReturn,
  MotifTensionContext, MotifTrack, SectionRef, SectionText, TensionArc,
  TensionEditResult, TensionPoint, TensionShape, TensionShapeId,
  TensionStep, TensionTag, TrackMotifsOptions,
} from "./tensionMotif";
