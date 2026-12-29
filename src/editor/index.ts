// VersoPad editor layer (lane 4) — public surface for the UI lane.
// Importing VersoEditor also pulls in editor.css.
//
// M1 contract (docs/CONTRACT.md addendum): VersoEditor with props
// {initialBodyJson, onChange(bodyJson, bodyText, sections), rhymeGroups?,
// focusMode?, onCursorSectionChange?} and a VersoEditorHandle ref
// {addSection, moveSection, setSectionKind, scrollToSection, undo, redo,
// findReplace, insertTextAtCursor, getCursorSectionId}; plus
// getSections(bodyJson). The remaining exports are the pre-existing M0
// surface (schema/text helpers other lanes already consume).

export { VersoEditor } from "./Editor";
export type { VersoEditorHandle, VersoEditorProps } from "./Editor";
export { versoSchema, emptyDoc, docFromJson, newSectionNode } from "./schema";
export {
  emptyDocJson,
  textToDocJson,
  docJsonToText,
  docObjectToText,
  docObjectToTextAndSections,
  countTextStats,
  getSections,
  sectionsFromDocObject,
} from "./text";
export type { ExtractedDoc, TextStats } from "./text";
export {
  SECTION_KINDS,
  SECTION_KIND_LABELS,
  isSectionKind,
} from "./sections";
export type { SectionInfo, SectionKind } from "./sections";
export { cursorSectionId, insertTextTransaction } from "./operations";
