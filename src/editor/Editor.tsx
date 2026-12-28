// VersoEditor — original React editor layer on ProseMirror core primitives
// (prosemirror-state/view/keymap/commands/history, Tier B). No Tiptap.
//
// Contract with the UI lane:
// - `initialBodyJson` is read ONCE at mount. Later prop changes are ignored
//   on purpose (re-applying them would clobber the cursor/selection).
//   To open a different document, remount with a new React `key`
//   (e.g. key={document.id}).
// - `onChange` fires on every doc-changing transaction (no debounce here;
//   the UI lane debounces autosave). It receives the serialized bodyJson
//   and the derived bodyText, ready for saveDocument.
// - Empty or invalid `initialBodyJson` starts an empty document; the
//   editor never crashes on stored data (see docFromJson).

import { useEffect, useRef } from "react";
import { EditorState } from "prosemirror-state";
import type { Command } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { keymap } from "prosemirror-keymap";
import { baseKeymap, setBlockType, toggleMark } from "prosemirror-commands";
import { history, redo, undo } from "prosemirror-history";

import { docFromJson, versoSchema } from "./schema";
import { docObjectToText } from "./text";
import "./editor.css";

export interface VersoEditorProps {
  initialBodyJson: string;
  onChange: (bodyJson: string, bodyText: string) => void;
  ariaLabel?: string;
  placeholder?: string;
}

const insertHardBreak: Command = (state, dispatch) => {
  if (dispatch) {
    dispatch(
      state.tr
        .replaceSelectionWith(versoSchema.nodes.hard_break.create())
        .scrollIntoView(),
    );
  }
  return true;
};

function buildPlugins() {
  const { strong, em } = versoSchema.marks;
  const { paragraph, heading } = versoSchema.nodes;
  return [
    history(),
    keymap({
      "Mod-z": undo,
      "Mod-y": redo,
      "Shift-Mod-z": redo,
      "Mod-b": toggleMark(strong),
      "Mod-i": toggleMark(em),
      // No toolbar in M0, so headings are keyboard-driven. (Markdown-ish
      // input rules would need prosemirror-inputrules, which is not an
      // approved M0 dependency; keymap-only keeps the dep list tight.)
      "Mod-Alt-0": setBlockType(paragraph),
      "Mod-Alt-1": setBlockType(heading, { level: 1 }),
      "Mod-Alt-2": setBlockType(heading, { level: 2 }),
      "Mod-Alt-3": setBlockType(heading, { level: 3 }),
      "Shift-Enter": insertHardBreak,
    }),
    keymap(baseKeymap),
  ];
}

function isEmptyDoc(state: EditorState): boolean {
  const { doc } = state;
  return doc.childCount === 1 && doc.firstChild?.content.size === 0;
}

export function VersoEditor({
  initialBodyJson,
  onChange,
  ariaLabel,
  placeholder = "Write the first bar…",
}: VersoEditorProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  // Latest callback without recreating the EditorView when the parent
  // re-renders with a new closure.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const view = new EditorView(mount, {
      state: EditorState.create({
        schema: versoSchema,
        doc: docFromJson(initialBodyJson),
        plugins: buildPlugins(),
      }),
      // Android WebView keyboard behavior: sentence capitalization,
      // autocorrect, and spellcheck on the editable surface.
      attributes: {
        class: "vp-editor-surface",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": ariaLabel ?? "Document editor",
        "data-placeholder": placeholder,
        autocapitalize: "sentences",
        autocorrect: "on",
        spellcheck: "true",
      },
      dispatchTransaction(transaction) {
        const nextState = view.state.apply(transaction);
        view.updateState(nextState);
        view.dom.classList.toggle("vp-editor--empty", isEmptyDoc(nextState));
        if (transaction.docChanged) {
          const docJson = nextState.doc.toJSON() as unknown;
          onChangeRef.current(
            JSON.stringify(docJson),
            docObjectToText(docJson),
          );
        }
      },
    });
    view.dom.classList.toggle("vp-editor--empty", isEmptyDoc(view.state));

    return () => {
      view.destroy();
    };
    // Mount-once by design: initialBodyJson/ariaLabel/placeholder are
    // initial values. Remount via `key` to open another document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={mountRef} className="vp-editor" />;
}
