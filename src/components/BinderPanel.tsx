/*
 * VersoPad S3 BinderPanel (M4 universal binder UI).
 *
 * Folder tree + tag chips + doc-type filter + search + grouped document
 * list, over the pure logic in src/board (deriveBinderView). Controlled:
 * no bridge/storage import — the coordinator passes document summaries
 * (with docType/metadata when available) and persists via callbacks.
 * Metadata edits are reported as intent (move/rename/set-tags); use
 * moveToFolder/renameFolder/renameTag/setDocumentTags from src/board to
 * turn them into MetadataEdit[] for the bridge.
 *
 * Props:
 *   documents       BinderDocument[] summaries (+ docType/metadata).
 *   selectedId?     Highlighted document (e.g. currently open).
 *   onOpen?         (id) => void — row tap.
 *   onMoveToFolder? (id, folder|null) => void — null = unfile.
 *   onRenameFolder? (from, to) => void — nested children follow.
 *   onRenameTag?    (from, to) => void — applies binder-wide.
 *   onSetTags?      (id, tags) => void — normalized tag list.
 *   initialFilter?  BinderViewState seed (query/folder/tags/type/group).
 *   readOnly?       Hide move/rename/tag editing (filtering still works).
 *   now?            Clock for "3h ago" labels (tests/determinism).
 *
 * Identity (lane 5): the binder as contents leaf — folder tabs, ruled
 * document rows with the library spine mirror (kind in vertical type),
 * Private stamp, goal tally, mono counts. Classes in
 * src/screens/library.css, imported here; targets >=48dp, text >=12px.
 */

import { useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { docTypeDefaults } from "../board/board";
import { normalizeFolder } from "../board/binder";
import type { BinderDocument, BinderGroupBy, BinderSort } from "../board/binder";
import { goalProgress } from "../board/goals";
import {
  deriveBinderView, flattenFolderTree, formatListInput, formatUpdatedAt,
  parseTagInput, toggleTagSelection,
} from "../board/panels";
import type { BinderViewState } from "../board/panels";
import { useDialogFocusTrap } from "../creative/panelUi";
import "../screens/library.css";

export interface BinderPanelProps {
  documents: readonly BinderDocument[];
  selectedId?: string | null;
  onOpen?: (id: string) => void;
  onMoveToFolder?: (id: string, folder: string | null) => void;
  onRenameFolder?: (from: string, to: string) => void;
  onRenameTag?: (from: string, to: string) => void;
  onSetTags?: (id: string, tags: string[]) => void;
  initialFilter?: BinderViewState;
  readOnly?: boolean;
  now?: number;
  /** Sheet-host contract (J2): supply only when hosted in a modal
   *  sheet; enables the focus trap + Escape-to-close. Omit inline. */
  onRequestClose?: () => void;
}

/* Doc-type spine hues, mirroring DOC_TYPE_SPINE in libraryWiring
 * (kept local so the binder chunk never pulls the library wiring). */
const DOC_TYPE_SPINE: Record<string, string> = {
  song: "var(--vp-section-verse, #e8b34b)",
  novel: "var(--vp-section-bridge, #7bb8e8)",
  poem: "var(--vp-section-chorus, #e88bb0)",
  screenplay: "var(--vp-section-outro, #b49ae0)",
  journal: "var(--vp-section-notes, #9ba1b1)",
  general: "var(--vp-section-adlibs, #e89a5b)",
};

// groupKey scopes the open editor to one row (tag grouping repeats docs).
type RowAction = { id: string; kind: "move" | "tags"; groupKey: string } | null;

export function BinderPanel(props: BinderPanelProps) {
  const {
    documents, selectedId, onOpen, onMoveToFolder, onRenameFolder,
    onRenameTag, onSetTags, readOnly, onRequestClose,
  } = props;
  // J2 sheet-host focus trap: this panel is not itself a modal (it
  // renders inside a host sheet or inline in a page), so the trap is
  // opt-in via onRequestClose. When the host supplies it, Tab cycles
  // inside the enclosing aria-modal sheet (header/tabs included) or
  // this root, Escape requests close of exactly that layer, and focus
  // restores to the invoker. Without it: no trap, no behavior change
  // (trapping an inline panel would strand keyboard users).
  const sheetTrapRef = useRef<HTMLElement | null>(null);
  useDialogFocusTrap({
    active: onRequestClose !== undefined,
    containerRef: sheetTrapRef,
    onEscape: () => onRequestClose?.(),
  });
  const trapRootRef = (el: HTMLElement | null) => {
    sheetTrapRef.current =
      el?.closest<HTMLElement>('[aria-modal="true"]') ?? el;
  };

  const now = props.now ?? Date.now();
  const initial = props.initialFilter ?? {};

  const [query, setQuery] = useState(initial.query ?? "");
  const [folder, setFolder] = useState<string | null | undefined>(initial.folder);
  const [tags, setTags] = useState<string[]>(initial.tags ?? []);
  const [docType, setDocType] = useState<string | undefined>(
    initial.docType ? String(initial.docType) : undefined);
  const [groupBy, setGroupBy] = useState<BinderGroupBy>(initial.groupBy ?? "folder");
  const [sort, setSort] = useState<BinderSort>(initial.sort ?? "updatedDesc");
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [rowAction, setRowAction] = useState<RowAction>(null);
  const [moveChoice, setMoveChoice] = useState<string>("__unfiled__");
  const [newFolder, setNewFolder] = useState("");
  const [tagsDraft, setTagsDraft] = useState("");
  const [renamingFolder, setRenamingFolder] = useState<{ path: string; draft: string } | null>(null);
  const [renamingTag, setRenamingTag] = useState<{ tag: string; draft: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const view = useMemo(
    () => deriveBinderView(documents, { query, folder, tags, docType, groupBy, sort }),
    [documents, query, folder, tags, docType, groupBy, sort],
  );
  const visibleTree = useMemo(
    () => flattenFolderTree(view.folderTree, collapsed), [view.folderTree, collapsed]);
  const canEdit = !readOnly;
  const { goalSummary } = view;

  const clearFilters = () => {
    setQuery(""); setFolder(undefined); setTags([]); setDocType(undefined);
  };
  const toggleCollapsed = (path: string) => setCollapsed((prev) => {
    const next = new Set(prev);
    if (next.has(path)) next.delete(path); else next.add(path);
    return next;
  });

  const openMove = (id: string, currentFolder: string | null, groupKey: string) => {
    setRowAction({ id, kind: "move", groupKey });
    setMoveChoice(currentFolder ?? "__unfiled__");
    setNewFolder(""); setActionError(null);
  };
  const applyMove = (id: string) => {
    const target = moveChoice === "__unfiled__" ? null
      : moveChoice === "__new__" ? normalizeFolder(newFolder)
      : moveChoice;
    if (moveChoice === "__new__" && !target) {
      setActionError("Enter a folder name (use / for nested folders).");
      return;
    }
    onMoveToFolder?.(id, target);
    setRowAction(null); setActionError(null);
  };
  const applyTags = (id: string) => {
    onSetTags?.(id, parseTagInput(tagsDraft));
    setRowAction(null);
  };
  const applyRenameFolder = () => {
    if (!renamingFolder) return;
    const to = normalizeFolder(renamingFolder.draft);
    if (!to) { setActionError("Folder name cannot be empty."); return; }
    if (to !== renamingFolder.path) {
      onRenameFolder?.(renamingFolder.path, to);
      // Keep the active folder filter pointing at the renamed subtree.
      if (folder === renamingFolder.path) setFolder(to);
      else if (folder && folder.startsWith(renamingFolder.path + "/")) {
        setFolder(to + folder.slice(renamingFolder.path.length));
      }
    }
    setRenamingFolder(null); setActionError(null);
  };
  const applyRenameTag = () => {
    if (!renamingTag) return;
    const parsed = parseTagInput(renamingTag.draft);
    if (parsed.length !== 1) {
      setActionError("Enter exactly one tag name.");
      return;
    }
    if (parsed[0] !== renamingTag.tag) {
      onRenameTag?.(renamingTag.tag, parsed[0]);
      setTags((prev) => toggleTagSelection(
        prev.filter((t) => t !== renamingTag.tag), parsed[0]));
    }
    setRenamingTag(null); setActionError(null);
  };

  if (view.totalCount === 0) {
    return <div ref={trapRootRef} className="vp-anim-panel-in vp-l5-empty">No documents yet — create one to start the binder.</div>;
  }

  return (
    <div ref={trapRootRef} className="vp-panel-shell vp-anim-panel-in vp-l5-binder">
      <div className="vp-l5-binder__header">
        <span className="vp-l5-binder__title">Binder</span>
        <span className="vp-l5-binder__muted">
          {view.filterActive
            ? `${view.filteredCount} of ${view.totalCount} documents`
            : `${view.totalCount} document${view.totalCount === 1 ? "" : "s"}`}
        </span>
        {goalSummary.combined && (
          <span className="vp-l5-binder__muted">
            Goals: {goalSummary.combined.label} ({goalSummary.goalsReached}/
            {goalSummary.documentsWithGoals} reached)
          </span>
        )}
      </div>

      <div className="vp-l5-binder__search">
        <input
          className="vp-l5-input" type="search" value={query}
          placeholder="Search title, folder, tag, type…"
          aria-label="Search documents"
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button type="button" className="vp-l5-icon-btn" aria-label="Clear search"
            onClick={() => setQuery("")}>×</button>
        )}
      </div>

      {view.docTypes.length > 1 && (
        <div className="vp-l5-chip-row" role="group" aria-label="Filter by document type">
          <button type="button" aria-pressed={!docType}
            className="vp-l5-chip"
            onClick={() => setDocType(undefined)}>All types</button>
          {view.docTypes.map((t) => (
            <button key={t.docType} type="button" aria-pressed={docType === t.docType}
              className="vp-l5-chip"
              onClick={() => setDocType(docType === t.docType ? undefined : t.docType)}>
              {`${t.iconText} ${t.label} · ${t.count}`}
            </button>
          ))}
        </div>
      )}

      <div>
        <div className="vp-l5-section-label">Folders</div>
        <div className="vp-l5-tree-row">
          <button type="button" aria-pressed={folder === undefined}
            className="vp-l5-folder-tab"
            onClick={() => setFolder(undefined)}>
            <span>All documents</span><span className="vp-l5-binder__muted">{view.totalCount}</span>
          </button>
        </div>
        {visibleTree.map((node) => (
          <div key={node.path} className="vp-l5-tree-row" style={{ paddingLeft: node.depth * 18 }}>
            {node.children.length > 0 ? (
              <button type="button" className="vp-l5-icon-btn"
                aria-label={`${collapsed.has(node.path) ? "Expand" : "Collapse"} folder ${node.path}`}
                aria-expanded={!collapsed.has(node.path)}
                onClick={() => toggleCollapsed(node.path)}>
                {collapsed.has(node.path) ? "›" : "⌄"}
              </button>
            ) : <span className="vp-l5-tree-spacer" aria-hidden />}
            {renamingFolder?.path === node.path ? (
              <>
                <input className="vp-l5-input" value={renamingFolder.draft}
                  aria-label={`New name for folder ${node.path}`} autoFocus
                  onChange={(e) => setRenamingFolder({ path: node.path, draft: e.target.value })}
                  onKeyDown={(e) => { if (e.key === "Enter") applyRenameFolder(); }} />
                <button type="button" className="vp-l5-btn vp-j4-btn--primary"
                  onClick={applyRenameFolder}>Rename</button>
                <button type="button" className="vp-l5-btn"
                  onClick={() => setRenamingFolder(null)}>Cancel</button>
              </>
            ) : (
              <>
                <button type="button" aria-pressed={folder === node.path}
                  className="vp-l5-folder-tab"
                  onClick={() => setFolder(folder === node.path ? undefined : node.path)}>
                  <span style={{ overflowWrap: "anywhere" }}>{node.name}</span>
                  <span className="vp-l5-binder__muted">{node.subtreeCount}</span>
                </button>
                {canEdit && onRenameFolder && (
                  <button type="button" className="vp-l5-icon-btn"
                    aria-label={`Rename folder ${node.path}`}
                    onClick={() => { setRenamingFolder({ path: node.path, draft: node.path }); setActionError(null); }}>
                    ✎
                  </button>
                )}
              </>
            )}
          </div>
        ))}
        <div className="vp-l5-tree-row">
          <span className="vp-l5-tree-spacer" aria-hidden />
          <button type="button" aria-pressed={folder === null}
            className="vp-l5-folder-tab"
            onClick={() => setFolder(folder === null ? undefined : null)}>
            <span>Unfiled</span><span className="vp-l5-binder__muted">{view.unfiledCount}</span>
          </button>
        </div>
      </div>

      {view.tags.length > 0 && (
        <div>
          <div className="vp-l5-section-label">Tags{tags.length > 1 ? " (all must match)" : ""}</div>
          <div className="vp-l5-chip-row">
            {view.tags.map(({ name, count }) => (
              <span key={name} className="vp-l5-chip-row">
                <button type="button" aria-pressed={tags.includes(name)}
                  className="vp-l5-chip"
                  onClick={() => setTags((prev) => toggleTagSelection(prev, name))}>
                  {`#${name} · ${count}`}
                </button>
                {canEdit && onRenameTag && renamingTag?.tag !== name && (
                  <button type="button" className="vp-pressable vp-l5-icon-btn"
                    aria-label={`Rename tag ${name}`}
                    onClick={() => { setRenamingTag({ tag: name, draft: name }); setActionError(null); }}>
                    ✎
                  </button>
                )}
              </span>
            ))}
          </div>
          {renamingTag && (
            <div className="vp-l5-action-row">
              <input className="vp-l5-input" value={renamingTag.draft} autoFocus
                aria-label={`New name for tag ${renamingTag.tag}`}
                onChange={(e) => setRenamingTag({ tag: renamingTag.tag, draft: e.target.value })}
                onKeyDown={(e) => { if (e.key === "Enter") applyRenameTag(); }} />
              <button type="button" className="vp-l5-btn vp-j4-btn--primary"
                onClick={applyRenameTag}>Rename tag</button>
              <button type="button" className="vp-l5-btn"
                onClick={() => setRenamingTag(null)}>Cancel</button>
            </div>
          )}
        </div>
      )}

      <div className="vp-l5-binder__controls">
        <label>Group
          <select className="vp-l5-select" value={groupBy}
            aria-label="Group documents by"
            onChange={(e) => setGroupBy(e.target.value as BinderGroupBy)}>
            <option value="folder">Folder</option>
            <option value="tag">Tag</option>
            <option value="docType">Type</option>
            <option value="none">None</option>
          </select>
        </label>
        <label>Sort
          <select className="vp-l5-select" value={sort}
            aria-label="Sort documents"
            onChange={(e) => setSort(e.target.value as BinderSort)}>
            <option value="updatedDesc">Recently edited</option>
            <option value="updatedAsc">Oldest edited</option>
            <option value="titleAsc">Title A–Z</option>
            <option value="wordsDesc">Most words</option>
          </select>
        </label>
        {view.filterActive && (
          <button type="button" className="vp-l5-btn" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {actionError && <div className="vp-l5-error" role="alert">{actionError}</div>}

      {view.filteredCount === 0 ? (
        <div className="vp-l5-empty">
          No documents match these filters.{" "}
          <button type="button" className="vp-l5-btn" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : view.groups.map((group, groupIndex) => (
        <div key={group.key}>
          {groupBy !== "none" && (
            <div className="vp-l5-group-label">{`${group.label} · ${group.documents.length}`}</div>
          )}
          {group.documents.map((doc, docIndex) => {
            const defaults = docTypeDefaults(doc.docType);
            const progress = goalProgress(doc.wordCount, doc.goalWords);
            const action = rowAction?.id === doc.id && rowAction.groupKey === group.key
              ? rowAction.kind : null;
            return (
              <article key={`${group.key}:${doc.id}`}
                className="vp-anim-card-in vp-l5-binder-row" style={{
                outline: selectedId === doc.id
                  ? "2px solid var(--vp-color-accent, #e8b34b)" : "none",
                outlineOffset: -2,
                "--vp-i": groupIndex + docIndex,
                "--vp-spine": DOC_TYPE_SPINE[String(doc.docType)] ??
                  "var(--vp-section-notes, #9ba1b1)",
              } as CSSProperties}>
                <span className="vp-l5-spine-band" aria-hidden>
                  <span className="vp-g6-type-mark">{doc.docType === "screenplay" ? "Script" : defaults.label}</span>
                </span>
                <div className="vp-l5-binder-row__main">
                <div className="vp-l5-binder-row__head">
                  <button type="button" className="vp-l5-binder-row__title"
                    aria-label={`Open ${doc.title}`}
                    onClick={() => onOpen?.(doc.id)}>{doc.title}</button>
                  {doc.isPrivate && <span className="vp-l5-stamp">Private</span>}
                </div>
                <div className="vp-l5-tally">
                  <span>{defaults.label}</span>
                  <span>{doc.wordCount.toLocaleString("en-US")} words</span>
                  <span>{`Edited ${formatUpdatedAt(doc.updatedAt, now)}`}</span>
                  {doc.folder && <span>{doc.folder}</span>}
                </div>
                {progress && (
                  <div aria-label={`Word goal: ${progress.label}`}>
                    <div className="vp-l5-goal-track">
                      <div className="vp-goal-fill vp-l5-goal-fill" style={{ transform: `scaleX(${progress.percent / 100})` }} />
                    </div>
                    <div className="vp-l5-binder__muted">{progress.label}</div>
                  </div>
                )}
                {doc.tags.length > 0 && (
                  <div className="vp-l5-chip-row">
                    {doc.tags.map((tag) => (
                      <button key={tag} type="button" aria-pressed={tags.includes(tag)}
                        className="vp-pressable vp-l5-chip"
                        onClick={() => setTags((prev) => toggleTagSelection(prev, tag))}>
                        {`#${tag}`}
                      </button>
                    ))}
                  </div>
                )}
                {canEdit && (onMoveToFolder || onSetTags) && action === null && (
                  <div className="vp-l5-action-row">
                    {onMoveToFolder && (
                      <button type="button" className="vp-l5-btn"
                        aria-label={`Move ${doc.title} to a folder`}
                        onClick={() => openMove(doc.id, doc.folder, group.key)}>Move…</button>
                    )}
                    {onSetTags && (
                      <button type="button" className="vp-l5-btn"
                        aria-label={`Edit tags for ${doc.title}`}
                        onClick={() => {
                          setRowAction({ id: doc.id, kind: "tags", groupKey: group.key });
                          setTagsDraft(formatListInput(doc.tags));
                        }}>Tags…</button>
                    )}
                  </div>
                )}
                {action === "move" && (
                  <div className="vp-l5-action-row">
                    <select className="vp-l5-select" value={moveChoice}
                      aria-label={`Folder for ${doc.title}`}
                      onChange={(e) => setMoveChoice(e.target.value)}>
                      <option value="__unfiled__">Unfiled</option>
                      {view.folderPaths.map((path) => (
                        <option key={path} value={path}>{path}</option>
                      ))}
                      <option value="__new__">New folder…</option>
                    </select>
                    {moveChoice === "__new__" && (
                      <input className="vp-l5-input" value={newFolder} autoFocus
                        placeholder="Albums/2027" aria-label="New folder name"
                        onChange={(e) => setNewFolder(e.target.value)} />
                    )}
                    <button type="button" className="vp-l5-btn vp-j4-btn--primary"
                      onClick={() => applyMove(doc.id)}>Move</button>
                    <button type="button" className="vp-l5-btn"
                      onClick={() => setRowAction(null)}>Cancel</button>
                  </div>
                )}
                {action === "tags" && (
                  <div className="vp-l5-action-row">
                    <input className="vp-l5-input" value={tagsDraft} autoFocus
                      placeholder="dark, trap, draft" aria-label={`Tags for ${doc.title}`}
                      onChange={(e) => setTagsDraft(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") applyTags(doc.id); }} />
                    <button type="button" className="vp-l5-btn vp-j4-btn--primary"
                      onClick={() => applyTags(doc.id)}>Save tags</button>
                    <button type="button" className="vp-l5-btn"
                      onClick={() => setRowAction(null)}>Cancel</button>
                  </div>
                )}
                </div>
              </article>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default BinderPanel;
