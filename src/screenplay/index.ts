// VersoPad screenplay stream (M5 / S4) public API.
// See docs/lanes/S4-screenplay.md for the coordinator wiring notes.

export {
  classifyLine,
  cycleElementType,
  estimatePages,
  extractCharacters,
  extractInlineNotes,
  extractScenes,
  formattedLineCount,
  generateFountain,
  isActSection,
  paginateScreenplay,
  paginateScript,
  SCREENPLAY_LINES_PER_PAGE,
  isSceneHeadingLine,
  isTransitionLine,
  parseCharacterLine,
  parseFountain,
  parseSceneHeading,
  scriptTitle,
  suggestNextElement,
} from "./fountain";
export type {
  ActEstimate,
  CharacterInfo,
  ClassifyContext,
  DialogueContinuation,
  ElementPlacement,
  LineClassification,
  PageContinuationMarker,
  PaginationOptions,
  ScenePageBreakRule,
  ScreenplayPage,
  ScreenplayPagination,
  TitlePageEstimate,
  SceneInfo,
  ScreenplayElement,
  ScreenplayElementType,
  ScreenplayScript,
  TitlePageEntry,
} from "./fountain";

export {
  fromVersoPadDocument,
  screenplayToSections,
  toVersoPadDocument,
} from "./verso";
export type { ScreenplayDocument, ScreenplaySection } from "./verso";

export { SCREENPLAY_CLASS_NAMES, SCREENPLAY_ELEMENT_CLASS } from "./format";
export { ScreenplayView } from "./ScreenplayView";
export type { ScreenplayViewProps } from "./ScreenplayView";

// Phase 2: panels, beat board, revision colors, SmartType.
export {
  BeatBoard,
  CharacterList,
  RevisionLegend,
  SceneList,
} from "./Panels";
export type {
  BeatBoardProps,
  CharacterListProps,
  RevisionLegendProps,
  SceneListProps,
} from "./Panels";

export {
  buildBeatCards,
  formatPageLength,
  moveBeatCard,
  reorderBeatCards,
  reorderScenes,
} from "./beatboard";
export type { BeatCard } from "./beatboard";

export {
  EMPTY_REVISION_LAYER,
  REVISION_COLORS,
  clearRevisionTags,
  filterByRevision,
  highlightRevision,
  isRevisionColor,
  nextRevisionColor,
  parseRevisionLayer,
  revisionClassName,
  revisionColorForDraft,
  revisionColorInfo,
  revisionLabelForDraft,
  revisionSummary,
  serializeRevisionLayer,
  tagRevision,
  withRevisions,
} from "./revisions";
export type {
  HighlightedElement,
  RevisedElement,
  RevisionColor,
  RevisionColorInfo,
  RevisionFilter,
  RevisionLayer,
  RevisionSummary,
  RevisionSummaryEntry,
  RevisionTag,
} from "./revisions";

export {
  applySuggestion,
  buildSmartTypeIndex,
  suggestForLine,
  suggestSmartType,
} from "./smarttype";
export type {
  LineCompletion,
  SmartTypeEntry,
  SmartTypeIndex,
  SmartTypeKind,
  SmartTypeSuggestion,
  SuggestOptions,
} from "./smarttype";

// Depth module (wave 7), barrelled wave 8 with explicit named
// exports like the rest of this barrel. No export-name collisions
// with the modules above (audited wave 8).
export {
  actStructure, characterDialogueStats, formatEighths, parseActLabel,
  parseSceneHeadingDetailed, refineElementPageEstimate, refinePageEstimate,
  sceneHeadingBreakdown, screenplayDepthReport,
} from "./depth";
export type {
  ActLabel, ActSegment, ActSegmentCharacter, ActStructureReport,
  CharacterCoAppearance, CharacterDialogueStats, CountShare,
  DetailedSceneHeading, DialogueStatsOptions, DialogueStatsReport,
  DialogueTotals, ElementTypeBreakdown, InteriorExterior,
  LengthDistribution, PageEstimateRefinement, PageRefinementOptions,
  SceneHeadingBreakdown, SceneHeadingObservation, SceneLocationSummary,
  SceneTimeCategory, ScreenplayDepthOptions, ScreenplayDepthReport,
  TurnTransition,
} from "./depth";
