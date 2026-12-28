// VersoPad editor layer (lane 4) — public surface for the UI lane.
// Importing VersoEditor also pulls in editor.css.

export { VersoEditor } from "./Editor";
export type { VersoEditorProps } from "./Editor";
export { versoSchema, emptyDoc, docFromJson } from "./schema";
export {
  emptyDocJson,
  textToDocJson,
  docJsonToText,
  docObjectToText,
} from "./text";
