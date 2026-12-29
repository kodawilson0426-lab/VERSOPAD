/*
 * ToolsHub — the binder (identity overhaul, lane 2).
 *
 * This file used to be 55,298 lines: every one of the 19 tabs and
 * ~125 sections in a single module, all mounted (hidden) the moment
 * the sheet opened, behind a wall of 19 pill buttons. Its built
 * chunk was ~7.5MB, parsed on a phone CPU in the tap's critical
 * path — that was the "opening tools lags" defect.
 *
 * Now this file is only the binder shell:
 *   - Spine tabs grouped by writing act (Write / Shape / Sound-out /
 *     Knowledge / Keep), each act with one line of orientation.
 *     Within an act, its tabs are a contents list of ruled rows.
 *   - A page preview of the writer's own lines at the head of the
 *     binder, so tools visibly act on the writing.
 *   - Each tab is a lazily imported panel (./toolsHub/tabs/<tab>),
 *     mounted only when first visited; visited tabs stay mounted
 *     (hidden) so returning is instant and in-progress section state
 *     survives tab switches. Unvisited tabs cost nothing: no DOM,
 *     no effects, no analysis, and their code is not even parsed
 *     until asked for (preload on pointer-down/focus intent, and
 *     idle-preload of the current act's other tabs).
 *   - An instant shell: binder chrome and a skeleton page paint
 *     while a tab chunk loads, never a blank sheet.
 *
 * The sections themselves moved verbatim into the tab modules;
 * helpers shared by more than one tab live in ./toolsHub/shared.tsx
 * (its header carries the full honesty/readability contract that
 * used to live here), document-type wording in ./toolsHub/docType.ts,
 * and whole-document analyses shared between sections go through
 * ./toolsHub/analysisCache.ts. Nothing that worked was removed:
 * all 19 tabs and every section keep their names, explanations, and
 * behaviour. Readability floors hold: sentence text stays at the
 * 14px token or above, meta is small mono, every target is at
 * least 48dp, colours come only from the design tokens, amber ink
 * means active and nothing else, and motion is removed under
 * reduced-motion (toolsHub.css).
 */

import {
  Suspense,
  lazy,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ComponentType, JSX, LazyExoticComponent } from "react";
import { useDialogFocusTrap } from "../creative/panelUi";
import { CloseIcon } from "../icons";
import { plainDocType, workspaceFor } from "./toolsHub/docType";
import "./toolsHub.css";

type TabId =
  | "words" | "layers" | "genre" | "rehearsal" | "rhyme" | "flow"
  | "harmony" | "forms" | "knowledge" | "story" | "scene" | "tension"
  | "rhetoric" | "continuity" | "depth" | "journal"
  | "goals" | "themes" | "shortcuts";

/**
 * Wave 9 section labels, kept local to this file on purpose: the
 * coordinator registers them in the shared label catalog; until
 * then these are the single source for the new tabs' names and
 * one-line explanations.
 */
const WAVE9_LABELS = {
  goalsTab: "Goals & sessions",
  goalsTabExplanation:
    "Count writing days, reading time, session shape, and focus you log. Days only add.",
  themesTab: "Themes",
  themesTabExplanation:
    "Pick app colors and preview how each writing surface would feel.",
  shortcutsTab: "Keyboard shortcuts",
  shortcutsTabExplanation:
    "Every keyboard shortcut in plain words: what it does, the keys, and where it works.",
} as const;

const TABS: readonly { id: TabId; name: string; explanation: string }[] = [
  { id: "words", name: "Dictionary", explanation: "Meaning, families, roots, compounds, blends, suffixes, idioms, synonyms, homophones." },
  { id: "layers", name: "Word layers", explanation: "Historical layers, register texture, and where your words travelled from." },
  { id: "genre", name: "Genre packs", explanation: "Pick one genre or mix a few, then read the conventions writers in them often use." },
  { id: "rehearsal", name: "Rehearsal", explanation: "Memorize your own lines: read a cue, recall the part, then reveal and check." },
  { id: "rhyme", name: "Rhyme scheme", explanation: "Scheme letters, rhyming line endings, and how your sounds repeat." },
  { id: "flow", name: "Flow & cadence", explanation: "Syllables, grid, rhythm, hook, cadence, refrain, delivery, tempo, intro, bridge, outro." },
  { id: "harmony", name: "Chords & harmony", explanation: "Pick a key, see its chords, build voicings, and read a typed melody." },
  { id: "forms", name: "Poem forms", explanation: "Compare your lines with a traditional shape. It describes, never grades." },
  { id: "knowledge", name: "Knowledge lenses", explanation: "Choose a tradition and read what it would notice in your lines, and why." },
  { id: "story", name: "Story structure", explanation: "Shapes, pacing, themes, arcs, conflicts, settings, subplots, reveals, endings, openings." },
  { id: "scene", name: "Scene & voice", explanation: "Scenes, speakers, fingerprints, dialogue markers, voice, and tone." },
  { id: "tension", name: "Tension & motifs", explanation: "Tag tension yourself; track declared motifs and returning words and phrases." },
  { id: "rhetoric", name: "Rhetoric figures", explanation: "Repeated openings, parallels, metaphors, imagery, symbols, allusions, paradoxes, irony." },
  { id: "continuity", name: "Continuity checks", explanation: "Voice, tense, names, leftovers, and point of view with dialogue kept apart." },
  { id: "depth", name: "Depth", explanation: "Rap, poem, prosody, screenplay, opening, transitions, montages, locations, beats, novel." },
  { id: "journal", name: "Journal prompts", explanation: "Prompts, mood, reflection, gratitude, letters, memory, seasons, energy, places, people." },
  { id: "goals", name: WAVE9_LABELS.goalsTab, explanation: WAVE9_LABELS.goalsTabExplanation },
  { id: "themes", name: WAVE9_LABELS.themesTab, explanation: WAVE9_LABELS.themesTabExplanation },
  { id: "shortcuts", name: WAVE9_LABELS.shortcutsTab, explanation: WAVE9_LABELS.shortcutsTabExplanation },
];

/*
 * The binder's five acts — the order a writer moves through work.
 * Every tab survives under exactly one act; the grouping is the
 * navigation. One line of orientation per act replaces explaining
 * every section up front (sections still explain themselves).
 */
type ActId = "write" | "shape" | "sound" | "knowledge" | "keep";

const ACTS: readonly {
  id: ActId;
  name: string;
  question: string;
  tabs: readonly TabId[];
}[] = [
  {
    id: "write", name: "Write",
    question: "What words, what lines?",
    tabs: ["words", "layers", "genre", "journal"],
  },
  {
    id: "shape", name: "Shape",
    question: "What form does it take?",
    tabs: ["forms", "story", "scene", "tension", "rhetoric", "continuity", "depth"],
  },
  {
    id: "sound", name: "Sound-out",
    question: "How does it sound aloud?",
    tabs: ["rhyme", "flow", "harmony", "rehearsal"],
  },
  {
    id: "knowledge", name: "Knowledge",
    question: "What do traditions notice?",
    tabs: ["knowledge"],
  },
  {
    id: "keep", name: "Keep",
    question: "How do I hold onto it?",
    tabs: ["goals", "themes", "shortcuts"],
  },
];

const ACT_OF_TAB: Record<TabId, ActId> = Object.fromEntries(
  ACTS.flatMap((act) => act.tabs.map((tab) => [tab, act.id])),
) as Record<TabId, ActId>;

const TAB_BY_ID: Record<TabId, (typeof TABS)[number]> = Object.fromEntries(
  TABS.map((tab) => [tab.id, tab]),
) as Record<TabId, (typeof TABS)[number]>;

function defaultTab(docType: string): TabId {
  switch (workspaceFor(docType)) {
    case "song": case "poem": return "rhyme";
    case "novel": case "screenplay": return "story";
    case "journal": return "journal";
    default: return "words";
  }
}

/* ------------------------------------------------------------------ */
/* Lazy tab panels: one chunk per tab, loaded on first visit.         */
/* ------------------------------------------------------------------ */

interface PanelProps {
  documentText: string;
  docType: string;
}

type PanelLoader = () => Promise<{ default: ComponentType<PanelProps> }>;

const TAB_LOADERS: Record<TabId, PanelLoader> = {
  words: () => import("./toolsHub/tabs/words"),
  layers: () => import("./toolsHub/tabs/layers"),
  genre: () => import("./toolsHub/tabs/genre"),
  rehearsal: () => import("./toolsHub/tabs/rehearsal"),
  rhyme: () => import("./toolsHub/tabs/rhyme"),
  flow: () => import("./toolsHub/tabs/flow"),
  harmony: () => import("./toolsHub/tabs/harmony"),
  forms: () => import("./toolsHub/tabs/forms"),
  knowledge: () => import("./toolsHub/tabs/knowledge"),
  story: () => import("./toolsHub/tabs/story"),
  scene: () => import("./toolsHub/tabs/scene"),
  tension: () => import("./toolsHub/tabs/tension"),
  rhetoric: () => import("./toolsHub/tabs/rhetoric"),
  continuity: () => import("./toolsHub/tabs/continuity"),
  depth: () => import("./toolsHub/tabs/depth"),
  journal: () => import("./toolsHub/tabs/journal"),
  goals: () => import("./toolsHub/tabs/goals"),
  themes: () => import("./toolsHub/tabs/themes"),
  shortcuts: () => import("./toolsHub/tabs/shortcuts"),
};

const TAB_PANELS: Record<TabId, LazyExoticComponent<ComponentType<PanelProps>>> =
  Object.fromEntries(
    (Object.keys(TAB_LOADERS) as TabId[]).map((id) => [id, lazy(TAB_LOADERS[id])]),
  ) as Record<TabId, LazyExoticComponent<ComponentType<PanelProps>>>;

/*
 * Preload on intent: pointer-down or focus on a contents row starts
 * fetching that tab's chunk before the tap lands, so the switch
 * rarely waits. A failed preload is swallowed here; the lazy panel
 * makes its own attempt when actually opened.
 */
const preloaded = new Set<TabId>();
function preloadTab(id: TabId): void {
  if (preloaded.has(id)) return;
  preloaded.add(id);
  void TAB_LOADERS[id]().catch(() => {
    preloaded.delete(id);
  });
}

/* ------------------------------------------------------------------ */
/* Page preview: the writer's own lines at the head of the binder.    */
/* ------------------------------------------------------------------ */

const PREVIEW_LINE_CAP = 4;
const PREVIEW_SCAN_CAP = 20_000;

const PagePreview = memo(function PagePreview(props: {
  documentText: string;
  docType: string;
}): JSX.Element {
  const [markedLine, setMarkedLine] = useState<number | null>(null);
  const preview = useMemo(() => {
    const text = props.documentText;
    const lines = text.slice(0, PREVIEW_SCAN_CAP).split("\n");
    const shown: { number: number; text: string }[] = [];
    for (let i = 0; i < lines.length && shown.length < PREVIEW_LINE_CAP; i += 1) {
      const line = lines[i]!.trim();
      if (line) shown.push({ number: i + 1, text: line });
    }
    let lineCount = 0;
    for (let i = 0; i < text.length; i += 1) {
      if (text.charCodeAt(i) === 10) lineCount += 1;
    }
    if (text.length > 0 && !text.endsWith("\n")) lineCount += 1;
    const wordCount = text.match(/\S+/g)?.length ?? 0;
    return { shown, lineCount, wordCount };
  }, [props.documentText]);

  return (
    <div className="vp-tools-preview-page" aria-label={`Your ${plainDocType(props.docType)}, preview`}>
      <div className="vp-tools-preview-page__body">
        {preview.shown.length > 0 ? (
          preview.shown.map((line) => (
            <button
              key={line.number}
              type="button"
              className="vp-tools-preview-line"
              aria-pressed={markedLine === line.number}
              aria-label={`Line ${line.number}: ${line.text}`}
              onClick={() =>
                setMarkedLine((current) => (current === line.number ? null : line.number))
              }
            >
              <span className="vp-tools-preview-line__number" aria-hidden={true}>
                {line.number}
              </span>
              <span className="vp-tools-preview-line__text">{line.text}</span>
              {markedLine === line.number && (
                <span className="vp-tools-stamp" aria-hidden={true}>Marked</span>
              )}
            </button>
          ))
        ) : (
          <p className="vp-tools-preview-page__blank">
            A blank page. The tools below read whatever you write here.
          </p>
        )}
        <p className="vp-tools-tally" aria-label={`${preview.lineCount} lines, ${preview.wordCount} words`}>
          <span aria-hidden={true}>
            Lines {preview.lineCount} · Words {preview.wordCount} ·{" "}
            {plainDocType(props.docType)}
          </span>
        </p>
      </div>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Skeleton page: instant shell while a tab chunk loads.              */
/* ------------------------------------------------------------------ */

function PanelSkeleton(props: { tabName: string }): JSX.Element {
  return (
    <div className="vp-tools-skeleton" role="status" aria-label={`Opening ${props.tabName}`}>
      <p className="vp-tools-skeleton__label">Opening {props.tabName}…</p>
      <div className="vp-tools-skeleton__lines" aria-hidden={true}>
        <span /><span /><span /><span /><span /><span />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The binder shell.                                                  */
/* ------------------------------------------------------------------ */

export function ToolsHub(props:{open:boolean;onClose:()=>void;documentText:string;docType:string}): JSX.Element|null {
  const { open, onClose, documentText, docType } = props;
  const [tab, setTab] = useState<TabId>(() => defaultTab(docType));
  /* Visited tabs stay mounted (hidden) for instant return; a tab
   * joins the set only when the writer actually opens it. */
  const [visited, setVisited] = useState<readonly TabId[]>(() => [defaultTab(docType)]);
  /* Last tab opened in each act, so flipping back to an act returns
   * to where the writer left it. */
  const lastTabInAct = useRef<Partial<Record<ActId, TabId>>>({});
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const tabRefs = useRef(new Map<TabId, HTMLButtonElement>());

  useDialogFocusTrap({
    active: open,
    containerRef: sheetRef,
    onEscape: onClose,
    initialFocusRef: closeRef,
  });

  const act = ACTS.find((item) => item.id === ACT_OF_TAB[tab]) ?? ACTS[0]!;

  const openTab = (id: TabId) => {
    lastTabInAct.current[ACT_OF_TAB[id]] = id;
    setVisited((current) => (current.includes(id) ? current : [...current, id]));
    setTab(id);
  };

  const openAct = (actId: ActId) => {
    const target =
      lastTabInAct.current[actId] ??
      ACTS.find((item) => item.id === actId)!.tabs[0]!;
    preloadTab(target);
    openTab(target);
  };

  /* Idle-preload the rest of the current act after first paint: the
   * tabs a writer is most likely to flip to next, fetched without
   * competing with the tab they asked for. */
  useEffect(() => {
    if (!open) return;
    const siblings = act.tabs.filter((id) => id !== tab);
    let cancelled = false;
    const run = () => {
      if (!cancelled) siblings.forEach(preloadTab);
    };
    const idle = window.requestIdleCallback?.(run, { timeout: 2000 });
    const timer = idle === undefined ? window.setTimeout(run, 600) : undefined;
    return () => {
      cancelled = true;
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [open, act, tab]);

  if (!open) return null;

  const onTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    const tabs = act.tabs;
    let next: number | null = null;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (index + 1) % tabs.length;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    const id = tabs[next]!;
    openTab(id);
    tabRefs.current.get(id)?.focus();
  };

  return (
    <div className="vp-sheet-backdrop vp-tools-backdrop" onClick={onClose}>
      <section
        ref={sheetRef}
        className="vp-sheet vp-tools-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vp-tools-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="vp-sheet__grab" aria-hidden={true} />
        <header className="vp-sheet__header vp-tools-header">
          <div className="vp-tools-header__text">
            <h2 className="vp-sheet__title vp-tools-title" id="vp-tools-title">Writing tools</h2>
            <p className="vp-tools-header__subtitle">
              The binder for this {plainDocType(docType)}. Flip to an act,
              pick a tool; every one explains itself in plain words.
            </p>
          </div>
          <button
            type="button"
            ref={closeRef}
            className="vp-tools-button vp-tools-close"
            onClick={onClose}
          >
            <CloseIcon />
            Close
          </button>
        </header>

        <div className="vp-sheet__scroll vp-tools-scroll">
          <PagePreview documentText={documentText} docType={docType} />

          <nav className="vp-tools-spine" aria-label="Writing acts">
            {ACTS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="vp-tools-spine-tab"
                aria-pressed={act.id === item.id}
                aria-label={`${item.name}. ${item.question}`}
                onPointerDown={() =>
                  preloadTab(lastTabInAct.current[item.id] ?? item.tabs[0]!)
                }
                onFocus={() =>
                  preloadTab(lastTabInAct.current[item.id] ?? item.tabs[0]!)
                }
                onClick={() => openAct(item.id)}
              >
                {item.name}
              </button>
            ))}
          </nav>
          <p className="vp-tools-act-line" role="status">
            <span className="vp-tools-act-line__name">{act.name}</span>
            {act.question}
          </p>

          <div
            key={act.id}
            className="vp-tools-contents"
            role="tablist"
            aria-label={`${act.name} tools`}
            aria-orientation="vertical"
          >
            {act.tabs.map((id, index) => {
              const item = TAB_BY_ID[id];
              const isActive = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`vp-tools-tab-${id}`}
                  aria-selected={isActive}
                  aria-controls={`vp-tools-panel-${id}`}
                  aria-label={`${item.name}. ${item.explanation}`}
                  tabIndex={isActive ? 0 : -1}
                  ref={(element) => {
                    if (element) tabRefs.current.set(id, element);
                    else tabRefs.current.delete(id);
                  }}
                  className="vp-tools-contents-row"
                  onPointerDown={() => preloadTab(id)}
                  onFocus={() => preloadTab(id)}
                  onClick={() => openTab(id)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                >
                  <span className="vp-tools-contents-row__index" aria-hidden={true}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="vp-tools-contents-row__main">
                    <span className="vp-tools-contents-row__name">{item.name}</span>
                    <span className="vp-tools-contents-row__hint" aria-hidden={true}>
                      {item.explanation}
                    </span>
                  </span>
                  {isActive ? (
                    <span className="vp-tools-stamp" aria-hidden={true}>Open</span>
                  ) : visited.includes(id) ? (
                    <span className="vp-tools-contents-row__seen" aria-hidden={true} />
                  ) : null}
                </button>
              );
            })}
          </div>

          {visited.map((id) => {
            const Panel = TAB_PANELS[id];
            const isActive = tab === id;
            return (
              <div
                key={id}
                role="tabpanel"
                id={`vp-tools-panel-${id}`}
                aria-label={TAB_BY_ID[id].name}
                hidden={!isActive}
                className="vp-tools-panel"
              >
                <Suspense
                  fallback={
                    isActive ? <PanelSkeleton tabName={TAB_BY_ID[id].name} /> : null
                  }
                >
                  <Panel documentText={documentText} docType={docType} />
                </Suspense>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
