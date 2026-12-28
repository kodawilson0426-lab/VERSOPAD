// Screenplay formatting class names (M5 / S4). The stylesheet lives in
// screenplay.css next to ScreenplayView; these constants are the stable
// contract other surfaces (editor decorations, export preview) can key
// off without importing the component. Industry geometry: 6in text
// column, dialogue block 3.3in wide starting 1in in, character cue
// starting 2.2in in, parenthetical 1.6in in — expressed as percentages
// of the column so the page scales down to phone width.

import type { ScreenplayElementType } from "./fountain";

export const SCREENPLAY_CLASS_NAMES = {
  root: "vp-screenplay",
  titlePage: "vp-screenplay__title-page",
  title: "vp-screenplay__title",
  titleEntry: "vp-screenplay__title-entry",
  sceneNumber: "vp-screenplay__scene-number",
  element: (type: ScreenplayElementType): string =>
    `vp-screenplay__element vp-screenplay__element--${type.replace(/_/g, "-")}`,
} as const;

export const SCREENPLAY_ELEMENT_CLASS: Record<ScreenplayElementType, string> = {
  scene_heading: SCREENPLAY_CLASS_NAMES.element("scene_heading"),
  action: SCREENPLAY_CLASS_NAMES.element("action"),
  character: SCREENPLAY_CLASS_NAMES.element("character"),
  dialogue: SCREENPLAY_CLASS_NAMES.element("dialogue"),
  parenthetical: SCREENPLAY_CLASS_NAMES.element("parenthetical"),
  transition: SCREENPLAY_CLASS_NAMES.element("transition"),
  centered: SCREENPLAY_CLASS_NAMES.element("centered"),
  lyrics: SCREENPLAY_CLASS_NAMES.element("lyrics"),
  note: SCREENPLAY_CLASS_NAMES.element("note"),
  section: SCREENPLAY_CLASS_NAMES.element("section"),
  synopsis: SCREENPLAY_CLASS_NAMES.element("synopsis"),
  page_break: SCREENPLAY_CLASS_NAMES.element("page_break"),
  boneyard: SCREENPLAY_CLASS_NAMES.element("boneyard"),
};
