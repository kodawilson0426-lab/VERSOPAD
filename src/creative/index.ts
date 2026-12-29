// VersoPad S6 creative systems (M7) — public API barrel.
// Components (imported by path so this barrel stays pure logic):
// src/components/CommandPalette.tsx, HistoryPanel.tsx,
// ClipboardPanel.tsx, InboxPanel.tsx, and
// src/creative/PresentationView.tsx. Panel chrome/hook:
// src/creative/panelUi.tsx. See docs/lanes/S6-creative.md.

export {
  CreativeError,
  createMemoryStore,
  defaultStore,
  normalizeTags,
  countWords,
  splitLines,
  type CreativeErrorCode,
  type KeyValueStore,
  type StoreOptions,
} from "./core";

export {
  diffLines,
  diffSummary,
  diffWords,
  pairedLineWordDiffs,
  tokenizeWords,
  type ChangedLinePair,
  type DiffOp,
  type DiffOpType,
  type DiffSummary,
  type LineDiff,
  type PairedLineDiffs,
  type WordDiff,
  type WordDiffOp,
} from "./diff";

export {
  createSnapshotStore,
  MAIN_BRANCH,
  DEFAULT_MAX_SNAPSHOTS_PER_DOCUMENT,
  MAX_SNAPSHOT_TEXT_CHARS,
  type BranchSummary,
  type CreateSnapshotInput,
  type RestorePayload,
  type Snapshot,
  type SnapshotStore,
  type SnapshotStoreOptions,
  type SnapshotSummary,
} from "./snapshots";

export {
  createClipboardStore,
  classifyClip,
  insertTextFor,
  MAX_CLIPS,
  MAX_CLIP_CHARS,
  type AddClipInput,
  type Clip,
  type ClipKind,
  type ClipSearchOptions,
  type ClipboardStore,
} from "./clipboard";

export {
  createInboxStore,
  deriveIdeaTitle,
  deriveSectionLabel,
  isSectionKind,
  SECTION_KINDS,
  MAX_IDEAS,
  MAX_IDEA_CHARS,
  type Idea,
  type IdeaDocumentPayload,
  type IdeaSectionPayload,
  type IdeaStatus,
  type InboxStore,
} from "./inbox";

export {
  fuzzyMatch,
  rankCommands,
  type CommandLike,
  type FuzzyMatch,
  type RankedCommand,
} from "./fuzzy";

export {
  presentationFromSections,
  presentationFromText,
  presentationReducer,
  initialPresentationState,
  presentationProgress,
  slideDwellMs,
  autoScrollOffset,
  type Presentation,
  type PresentationAction,
  type PresentationOptions,
  type PresentationSlide,
  type PresentationState,
} from "./presentation";

export {
  groupSnapshotsByBranch,
  validateBranchName,
  filterClips,
  clipTagCounts,
  filterIdeas,
  ideaStatusCounts,
  parseTagInput,
  formatPanelTime,
  formatPanelTimeTitle,
  previewText,
  privateWarningText,
  panelErrorMessage,
  type PanelActionResult,
  type PrivateDocumentWarning,
  type SnapshotBranchGroup,
  type ClipFilter,
  type IdeaFilter,
  type IdeaStatusFilter,
} from "./panelLogic";
