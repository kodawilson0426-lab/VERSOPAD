// VersoEditor — original React editor layer on ProseMirror core primitives
// (prosemirror-state/view/keymap/commands/history, Tier B). No Tiptap.
//
// Contract with the UI lane (M1, docs/CONTRACT.md addendum):
// - `initialBodyJson` is read ONCE at mount (M0 docs migrate to sections).
//   Later prop changes are ignored on purpose (re-applying them would
//   clobber the cursor/selection). To open a different document, remount
//   with a new React `key` (e.g. key={document.id}).
// - `onChange(bodyJson, bodyText, sections)` fires on every doc-changing
//   transaction (no debounce here; the UI lane debounces autosave).
//   bodyText excludes section labels; sections index into bodyText.
// - `rhymeGroups` is per bodyText line (null = no group); the end word of
//   grouped lines is highlighted. `focusMode` dims non-current sections.
//   Both props are live: changing them re-decorates without touching the
//   document or firing onChange.
// - Imperative handle via ref: addSection / moveSection / setSectionKind /
//   scrollToSection / undo / redo / findReplace / insertTextAtCursor /
//   getCursorSectionId (see VersoEditorHandle).
// - `onCursorSectionChange(sectionId)` fires on mount and whenever the
//   section containing the selection anchor changes (typing, tapping,
//   jumps, undo) — the cursor-tracked active section, replacing any
//   last-jumped-to pinning in the UI lane.
// - Empty or invalid `initialBodyJson` starts an empty document; the
//   editor never crashes on stored data (see docFromJson).

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import {
  EditorState,
  Plugin,
  Selection,
  TextSelection,
} from "prosemirror-state";
import type { Command } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { keymap } from "prosemirror-keymap";
import { baseKeymap, setBlockType, toggleMark } from "prosemirror-commands";
import { history, redo, undo } from "prosemirror-history";

import type { SectionInfo, SectionKind } from "../contract";
import { decorationPlugin, decorationPluginKey } from "./decorations";
import type { DecorationConfig } from "./decorations";
import {
  addSectionTransaction,
  cursorSectionId,
  findReplaceTransaction,
  insertTextTransaction,
  findSection,
  moveSectionTransaction,
  repairSectionIdsTransaction,
  setSectionKindTransaction,
} from "./operations";
import { docFromJson, versoSchema } from "./schema";
import { cameraScrollTop } from "./camera";
import type { CameraMode } from "./camera";
import { docObjectToTextAndSections } from "./text";
import type { TextStats } from "./text";
import "./editor.css";

export interface VersoEditorProps {
  initialBodyJson: string;
  onChange: (
    bodyJson: string,
    bodyText: string,
    sections: SectionInfo[],
    stats: TextStats,
  ) => void;
  /** Per bodyText line; null = no rhyme group. Live-updatable. */
  rhymeGroups?: (number | null)[];
  /** Dim every section except the cursor's. Live-updatable. */
  focusMode?: boolean;
  /** "paragraph" (Pure Focus) also dims non-cursor paragraphs. */
  focusGranularity?: "section" | "paragraph";
  /**
   * Cursor camera (1.2.1): keep the typing spot in frame.
   * "band" (normal canvas) moves only when the cursor leaves the
   * comfortable band; "typewriter" (Pure Focus) holds the line at a
   * fixed fraction. Live-updatable; tracking runs on typing,
   * selection moves, focus, and keyboard/viewport resize.
   */
  cameraTracking?: CameraMode;
  /**
   * Fires on mount and when the cursor's section changes. Live: the
   * latest closure is used without recreating the EditorView.
   */
  onCursorSectionChange?: (sectionId: string | null) => void;
  ariaLabel?: string;
  placeholder?: string;
}

export interface VersoEditorHandle {
  /** Insert an empty section after the cursor's section; cursor moves in. */
  addSection(kind: SectionKind): void;
  /** Swap a section with its neighbour (no-op at the edges). */
  moveSection(id: string, dir: -1 | 1): void;
  /** Change kind; auto labels regenerate, custom labels are kept. */
  setSectionKind(id: string, kind: SectionKind): void;
  /** Move the cursor to the section start, focus, and scroll it into view. */
  scrollToSection(id: string): void;
  /** Returns false when there is nothing to undo. */
  undo(): boolean;
  /** Returns false when there is nothing to redo. */
  redo(): boolean;
  /**
   * Plain-text, case-insensitive find/replace (all=false: first match
   * only). Returns the number of replacements. See operations.ts for the
   * exact semantics (marks, boundaries, newlines).
   */
  findReplace(query: string, replacement: string, all: boolean): number;
  /**
   * Replace the current selection with plain text (one undo step;
   * "\n" becomes a hard break; marks at the cursor are inherited),
   * focus the editor, and leave the cursor after the inserted text.
   * Works off ProseMirror state, so the selection survives focus
   * moving to a sheet/palette. Returns false for empty text or when
   * the editor is not mounted — callers keep their copy fallback.
   */
  insertTextAtCursor(text: string): boolean;
  /** Section containing the selection anchor right now, or null. */
  getCursorSectionId(): string | null;
  /**
   * Typewriter scrolling: scroll the editor's scroll container so the
   * cursor line sits at `fraction` of its visible height. No-op when
   * already within 2px (no jitter) or when there is no scrollable
   * ancestor. Returns true when a scroll was issued.
   */
  scrollCursorToFraction(
    fraction: number,
    behavior?: ScrollBehavior,
  ): boolean;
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

function buildPlugins(initialDecorations: DecorationConfig) {
  const { strong, em } = versoSchema.marks;
  const { paragraph, heading } = versoSchema.nodes;
  return [
    history(),
    // Pasting a copied section duplicates its id; repair immediately so
    // id-addressed handle methods always target one section.
    new Plugin({
      appendTransaction: (transactions, _oldState, newState) => {
        if (!transactions.some((tr) => tr.docChanged)) return null;
        const repair = repairSectionIdsTransaction(newState);
        return repair?.setMeta("addToHistory", false) ?? null;
      },
    }),
    decorationPlugin(initialDecorations),
    keymap({
      "Mod-z": undo,
      "Mod-y": redo,
      "Shift-Mod-z": redo,
      "Mod-b": toggleMark(strong),
      "Mod-i": toggleMark(em),
      // Headings are keyboard-driven (no toolbar dependency in the editor;
      // the UI lane drives sections through the handle).
      "Mod-Alt-0": setBlockType(paragraph),
      "Mod-Alt-1": setBlockType(heading, { level: 1 }),
      "Mod-Alt-2": setBlockType(heading, { level: 2 }),
      "Mod-Alt-3": setBlockType(heading, { level: 3 }),
      "Shift-Enter": insertHardBreak,
      // Enter/Backspace/Delete fall through to baseKeymap: Enter splits
      // the paragraph inside its section; Backspace at a section's first
      // line joins into the previous section (merging if it was the only
      // block); deleting everything leaves one section + paragraph
      // (schema section+/block+ fitting). Verified headlessly, lane doc.
    }),
    keymap(baseKeymap),
  ];
}

function isEmptyDoc(state: EditorState): boolean {
  const { doc } = state;
  const section = doc.firstChild;
  return (
    doc.childCount === 1 &&
    section !== null &&
    section.childCount === 1 &&
    section.firstChild?.content.size === 0
  );
}

export const VersoEditor = forwardRef<VersoEditorHandle, VersoEditorProps>(
  function VersoEditor(
    {
      initialBodyJson,
      onChange,
      rhymeGroups,
      focusMode = false,
      focusGranularity = "section",
      cameraTracking = "band",
      onCursorSectionChange,
      ariaLabel,
      placeholder = "Write the first bar…",
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    // Latest callback without recreating the EditorView when the parent
    // re-renders with a new closure.
    const onChangeRef = useRef(onChange);
    useEffect(() => {
      onChangeRef.current = onChange;
    });
    const onCursorSectionChangeRef = useRef(onCursorSectionChange);
    useEffect(() => {
      onCursorSectionChangeRef.current = onCursorSectionChange;
    });
    // Last section id reported, so the callback fires on change only.
    const reportedSectionRef = useRef<string | null | undefined>(undefined);
    const reportCursorSection = (state: EditorState) => {
      const id = cursorSectionId(state);
      if (id === reportedSectionRef.current) return;
      reportedSectionRef.current = id;
      onCursorSectionChangeRef.current?.(id);
    };
    // Initial decoration config is captured at mount; later prop changes
    // are pushed through plugin meta by the effect below.
    const initialDecorationsRef = useRef<DecorationConfig>({
      rhymeGroups,
      focusMode,
      focusGranularity,
    });

    // Cursor camera state: latest mode without recreating the view,
    // and one coalesced rAF so fast typing never queues scrolls.
    const cameraModeRef = useRef<CameraMode>(cameraTracking);
    useEffect(() => {
      cameraModeRef.current = cameraTracking;
    }, [cameraTracking]);
    const cameraRafRef = useRef<number | null>(null);
    const trackCursorCamera = (behavior: ScrollBehavior = "auto") => {
      if (cameraRafRef.current !== null) return;
      cameraRafRef.current = window.requestAnimationFrame(() => {
        cameraRafRef.current = null;
        const view = viewRef.current;
        if (!view || !view.hasFocus()) return;
        let container: HTMLElement | null = view.dom.parentElement;
        while (container) {
          const style = window.getComputedStyle(container);
          if (/(auto|scroll)/.test(style.overflowY)) break;
          container = container.parentElement;
        }
        if (!container) return;
        let coords: { top: number; bottom: number };
        try {
          coords = view.coordsAtPos(view.state.selection.head);
        } catch {
          return;
        }
        const rect = container.getBoundingClientRect();
        const target = cameraScrollTop({
          scrollTop: container.scrollTop,
          cursorTop: coords.top,
          cursorBottom: coords.bottom,
          containerTop: rect.top,
          containerHeight: container.clientHeight,
          mode: cameraModeRef.current,
          maxScrollTop: container.scrollHeight - container.clientHeight,
        });
        if (target !== null) container.scrollTo({ top: target, behavior });
      });
    };
    const trackCursorCameraRef = useRef(trackCursorCamera);
    trackCursorCameraRef.current = trackCursorCamera;

    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      const view = new EditorView(mount, {
        state: EditorState.create({
          schema: versoSchema,
          doc: docFromJson(initialBodyJson),
          plugins: buildPlugins(initialDecorationsRef.current),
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
          reportCursorSection(nextState);
          if (
            (transaction.docChanged || transaction.selectionSet) &&
            transaction.getMeta("versopad:camera") !== false
          ) {
            trackCursorCameraRef.current();
          }
          view.dom.classList.toggle("vp-editor--empty", isEmptyDoc(nextState));
          if (transaction.docChanged) {
            const docJson = nextState.doc.toJSON() as unknown;
            // One traversal for text+sections+stats (lane G3): this is
            // the per-keystroke path on large documents.
            const extracted = docObjectToTextAndSections(docJson);
            onChangeRef.current(
              JSON.stringify(docJson),
              extracted.text,
              extracted.sections,
              extracted.stats,
            );
          }
        },
      });
      viewRef.current = view;
      view.dom.classList.toggle("vp-editor--empty", isEmptyDoc(view.state));
      reportCursorSection(view.state);

      // Keyboard open/close and rotation shrink/grow the pane under
      // the cursor without any transaction: re-track so the typing
      // spot is never left behind the keyboard or off-screen.
      const onViewportChange = () => trackCursorCameraRef.current();
      const onFocus = () => trackCursorCameraRef.current();
      window.visualViewport?.addEventListener("resize", onViewportChange);
      window.addEventListener("resize", onViewportChange);
      view.dom.addEventListener("focus", onFocus);

      return () => {
        window.visualViewport?.removeEventListener(
          "resize",
          onViewportChange,
        );
        window.removeEventListener("resize", onViewportChange);
        view.dom.removeEventListener("focus", onFocus);
        if (cameraRafRef.current !== null) {
          window.cancelAnimationFrame(cameraRafRef.current);
          cameraRafRef.current = null;
        }
        viewRef.current = null;
        view.destroy();
      };
      // Mount-once by design: initialBodyJson/ariaLabel/placeholder are
      // initial values. Remount via `key` to open another document.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Live decoration props: meta-only transaction, no doc change, no
    // onChange, no history entry.
    const decorationPropsRef = useRef({
      rhymeGroups,
      focusMode,
      focusGranularity,
    });
    useEffect(() => {
      const prev = decorationPropsRef.current;
      if (
        prev.rhymeGroups === rhymeGroups &&
        prev.focusMode === focusMode &&
        prev.focusGranularity === focusGranularity
      ) {
        return;
      }
      decorationPropsRef.current = { rhymeGroups, focusMode, focusGranularity };
      const view = viewRef.current;
      if (!view) return;
      view.dispatch(
        view.state.tr.setMeta(decorationPluginKey, {
          config: {
            rhymeGroups,
            focusMode,
            focusGranularity,
          } satisfies DecorationConfig,
        }),
      );
    }, [rhymeGroups, focusMode, focusGranularity]);

    useImperativeHandle(
      ref,
      (): VersoEditorHandle => ({
        addSection(kind) {
          const view = viewRef.current;
          if (!view) return;
          view.dispatch(addSectionTransaction(view.state, kind));
          view.focus();
        },
        moveSection(id, dir) {
          const view = viewRef.current;
          if (!view) return;
          const tr = moveSectionTransaction(view.state, id, dir);
          if (tr) view.dispatch(tr);
        },
        setSectionKind(id, kind) {
          const view = viewRef.current;
          if (!view) return;
          const tr = setSectionKindTransaction(view.state, id, kind);
          if (tr) view.dispatch(tr);
        },
        scrollToSection(id) {
          const view = viewRef.current;
          if (!view) return;
          const range = findSection(view.state.doc, id);
          if (!range) return;
          // range.pos+2 = start of the section's first block content.
          const target = Math.min(
            range.pos + 2,
            view.state.doc.content.size,
          );
          let selection: Selection;
          try {
            selection = TextSelection.create(view.state.doc, target);
          } catch {
            selection = Selection.near(view.state.doc.resolve(target));
          }
          view.dispatch(
            view.state.tr
              .setSelection(selection)
              .setMeta("versopad:camera", false)
              .scrollIntoView(),
          );
          view.focus();
          // Belt-and-braces for WebView scroll containers PM can't see.
          const escaped =
            typeof CSS !== "undefined" && typeof CSS.escape === "function"
              ? CSS.escape(id)
              : id.replace(/["\\]/g, "\\$&");
          view.dom
            .querySelector(`[data-section-id="${escaped}"]`)
            ?.scrollIntoView({ block: "start", behavior: "smooth" });
        },
        undo() {
          const view = viewRef.current;
          if (!view) return false;
          const done = undo(view.state, view.dispatch);
          if (done) view.focus();
          return done;
        },
        redo() {
          const view = viewRef.current;
          if (!view) return false;
          const done = redo(view.state, view.dispatch);
          if (done) view.focus();
          return done;
        },
        findReplace(query, replacement, all) {
          const view = viewRef.current;
          if (!view) return 0;
          const { transaction, count } = findReplaceTransaction(
            view.state,
            query,
            replacement,
            all,
          );
          if (transaction) view.dispatch(transaction);
          return count;
        },
        insertTextAtCursor(text) {
          const view = viewRef.current;
          if (!view) return false;
          const transaction = insertTextTransaction(view.state, text);
          if (!transaction) return false;
          view.dispatch(transaction);
          view.focus();
          return true;
        },
        getCursorSectionId() {
          const view = viewRef.current;
          return view ? cursorSectionId(view.state) : null;
        },
        scrollCursorToFraction(fraction, behavior = "smooth") {
          const view = viewRef.current;
          if (!view) return false;
          // Nearest scrollable ancestor (the canvas editor pane).
          let container: HTMLElement | null = view.dom.parentElement;
          while (container) {
            const style = window.getComputedStyle(container);
            if (/(auto|scroll)/.test(style.overflowY)) {
              break;
            }
            container = container.parentElement;
          }
          if (!container) return false;
          let coords: { top: number };
          try {
            coords = view.coordsAtPos(view.state.selection.head);
          } catch {
            return false;
          }
          const containerRect = container.getBoundingClientRect();
          const target =
            container.scrollTop +
            (coords.top - containerRect.top) -
            container.clientHeight * fraction;
          const clamped = Math.max(0, target);
          if (Math.abs(clamped - container.scrollTop) < 2) return false;
          container.scrollTo({ top: clamped, behavior });
          return true;
        },
      }),
      [],
    );

    // Living margin (identity lane 3): when rhyme families exist,
    // editor.css draws a rhyme dot + thread in the left margin for
    // each rhymed line (pure CSS :has() over the existing rhyme
    // decorations — no extra DOM, no per-keystroke JS, camera and
    // decoration behaviour untouched).
    const hasRhymeMargin =
      rhymeGroups?.some((group) => group !== null && group >= 0) ?? false;
    return (
      <div
        ref={mountRef}
        className={"vp-editor" + (hasRhymeMargin ? " vp-editor--rhyme-margin" : "")}
      />
    );
  },
);
