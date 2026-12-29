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
 * Styling: inline styles over design tokens, same as BoardView. No assets.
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

const c = {
  surface: "var(--vp-color-surface, #17181d)",
  raised: "var(--vp-color-surface-raised, #1f2129)",
  border: "var(--vp-color-border, #2b2e38)",
  text: "var(--vp-color-text, #eceef4)",
  muted: "var(--vp-color-muted, #9ba1b1)",
  accent: "var(--vp-color-accent, #e8b34b)",
  accentSoft: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
  danger: "var(--vp-color-danger, #f0716b)",
};

const styles: Record<string, CSSProperties> = {
  root: { display: "flex", flexDirection: "column", gap: 12, color: c.text },
  header: { display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" },
  title: { fontWeight: 700, fontSize: "1rem" },
  muted: { color: c.muted, fontSize: "0.8rem" },
  searchRow: { display: "flex", gap: 6 },
  input: {
    flex: 1, minHeight: 44, borderRadius: 10, border: `1px solid ${c.border}`,
    background: c.surface, color: c.text, padding: "8px 12px", fontSize: "1rem",
    minWidth: 0,
  },
  smallInput: {
    minHeight: 44, borderRadius: 8, border: `1px solid ${c.border}`,
    background: c.surface, color: c.text, padding: "6px 10px", fontSize: "1rem",
    flex: 1, minWidth: 0,
  },
  select: {
    minHeight: 44, borderRadius: 8, border: `1px solid ${c.border}`,
    background: c.raised, color: c.text, padding: "6px 8px", fontSize: "1rem", maxWidth: "100%",
  },
  chipRow: { display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" },
  chip: {
    minHeight: 44, borderRadius: 999, border: `1px solid ${c.border}`,
    background: c.raised, color: c.text, padding: "4px 12px",
    fontSize: "0.82rem", cursor: "pointer",
  },
  chipActive: { background: c.accentSoft, borderColor: c.accent, color: c.accent },
  sectionLabel: {
    fontSize: "0.72rem", color: c.muted, textTransform: "uppercase",
    letterSpacing: "0.06em", marginBottom: 4,
  },
  treeRow: { display: "flex", alignItems: "center", gap: 4 },
  treeBtn: {
    flex: 1, textAlign: "left", minHeight: 44, borderRadius: 8,
    border: "1px solid transparent", background: "transparent", color: c.text,
    padding: "6px 10px", fontSize: "0.9rem", cursor: "pointer",
    display: "flex", justifyContent: "space-between", gap: 8, minWidth: 0,
  },
  treeBtnActive: { background: c.accentSoft, borderColor: c.accent, color: c.accent },
  iconBtn: {
    minWidth: 44, minHeight: 44, borderRadius: 8, border: `1px solid ${c.border}`,
    background: c.raised, color: c.muted, fontSize: "0.85rem", cursor: "pointer",
    flexShrink: 0,
  },
  groupLabel: {
    fontSize: "0.78rem", fontWeight: 700, color: c.muted,
    textTransform: "uppercase", letterSpacing: "0.05em", margin: "10px 0 6px",
  },
  row: {
    background: c.surface, border: `1px solid ${c.border}`,
    borderRadius: "var(--vp-radius-md, 12px)", padding: "10px 12px 10px 16px",
    display: "flex", flexDirection: "column", gap: 5, marginBottom: 8,
  },
  rowHead: { display: "flex", alignItems: "baseline", gap: 7, minWidth: 0 },
  typeIcon: {
    fontSize: "0.68rem", fontWeight: 700, background: c.raised,
    border: `1px solid ${c.border}`, borderRadius: 6, padding: "1px 5px",
    color: c.muted, flexShrink: 0,
  },
  docTitle: {
    fontWeight: 600, fontSize: "0.95rem", overflowWrap: "anywhere",
    background: "none", border: "none", color: c.text, padding: 0,
    textAlign: "left", cursor: "pointer", flex: 1, minWidth: 0,
  },
  badge: {
    fontSize: "0.68rem", background: c.raised, color: c.muted,
    border: `1px solid ${c.border}`, borderRadius: 999, padding: "1px 7px",
    flexShrink: 0,
  },
  meta: { fontSize: "0.78rem", color: c.muted, display: "flex", gap: 8, flexWrap: "wrap" },
  goalTrack: { height: 5, borderRadius: 999, background: c.raised, overflow: "hidden" },
  goalFill: { height: "100%", width: "100%", background: c.accent, borderRadius: 999 },
  actionRow: { display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" },
  actionBtn: {
    minHeight: 44, borderRadius: 8, border: `1px solid ${c.border}`,
    background: c.raised, color: c.text, padding: "4px 12px",
    fontSize: "0.82rem", cursor: "pointer",
  },
  primaryBtn: { background: c.accentSoft, borderColor: c.accent, color: c.accent },
  empty: { color: c.muted, fontSize: "0.9rem", padding: "16px 4px" },
  error: { color: c.danger, fontSize: "0.82rem" },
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
    return <div ref={trapRootRef} className="vp-anim-panel-in" style={styles.empty}>No documents yet — create one to start the binder.</div>;
  }

  return (
    <div ref={trapRootRef} className="vp-panel-shell vp-anim-panel-in" style={styles.root}>
      <div style={styles.header}>
        <span style={styles.title}>Binder</span>
        <span style={styles.muted}>
          {view.filterActive
            ? `${view.filteredCount} of ${view.totalCount} documents`
            : `${view.totalCount} document${view.totalCount === 1 ? "" : "s"}`}
        </span>
        {goalSummary.combined && (
          <span style={styles.muted}>
            Goals: {goalSummary.combined.label} ({goalSummary.goalsReached}/
            {goalSummary.documentsWithGoals} reached)
          </span>
        )}
      </div>

      <div style={styles.searchRow}>
        <input
          style={styles.input} type="search" value={query}
          placeholder="Search title, folder, tag, type…"
          aria-label="Search documents"
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button type="button" style={styles.iconBtn} aria-label="Clear search"
            onClick={() => setQuery("")}>×</button>
        )}
      </div>

      {view.docTypes.length > 1 && (
        <div style={styles.chipRow} role="group" aria-label="Filter by document type">
          <button type="button" aria-pressed={!docType}
            style={{ ...styles.chip, ...(!docType ? styles.chipActive : {}) }}
            onClick={() => setDocType(undefined)}>All types</button>
          {view.docTypes.map((t) => (
            <button key={t.docType} type="button" aria-pressed={docType === t.docType}
              style={{ ...styles.chip, ...(docType === t.docType ? styles.chipActive : {}) }}
              onClick={() => setDocType(docType === t.docType ? undefined : t.docType)}>
              {`${t.iconText} ${t.label} · ${t.count}`}
            </button>
          ))}
        </div>
      )}

      <div>
        <div style={styles.sectionLabel}>Folders</div>
        <div style={styles.treeRow}>
          <button type="button" aria-pressed={folder === undefined}
            style={{ ...styles.treeBtn, ...(folder === undefined ? styles.treeBtnActive : {}) }}
            onClick={() => setFolder(undefined)}>
            <span>All documents</span><span style={styles.muted}>{view.totalCount}</span>
          </button>
        </div>
        {visibleTree.map((node) => (
          <div key={node.path} style={{ ...styles.treeRow, paddingLeft: node.depth * 18 }}>
            {node.children.length > 0 ? (
              <button type="button" style={styles.iconBtn}
                aria-label={`${collapsed.has(node.path) ? "Expand" : "Collapse"} folder ${node.path}`}
                aria-expanded={!collapsed.has(node.path)}
                onClick={() => toggleCollapsed(node.path)}>
                {collapsed.has(node.path) ? "›" : "⌄"}
              </button>
            ) : <span style={{ width: 44, flexShrink: 0 }} aria-hidden />}
            {renamingFolder?.path === node.path ? (
              <>
                <input style={styles.smallInput} value={renamingFolder.draft}
                  aria-label={`New name for folder ${node.path}`} autoFocus
                  onChange={(e) => setRenamingFolder({ path: node.path, draft: e.target.value })}
                  onKeyDown={(e) => { if (e.key === "Enter") applyRenameFolder(); }} />
                <button type="button" style={{ ...styles.actionBtn, ...styles.primaryBtn }}
                  onClick={applyRenameFolder}>Rename</button>
                <button type="button" style={styles.actionBtn}
                  onClick={() => setRenamingFolder(null)}>Cancel</button>
              </>
            ) : (
              <>
                <button type="button" aria-pressed={folder === node.path}
                  style={{ ...styles.treeBtn, ...(folder === node.path ? styles.treeBtnActive : {}) }}
                  onClick={() => setFolder(folder === node.path ? undefined : node.path)}>
                  <span style={{ overflowWrap: "anywhere" }}>{node.name}</span>
                  <span style={styles.muted}>{node.subtreeCount}</span>
                </button>
                {canEdit && onRenameFolder && (
                  <button type="button" style={styles.iconBtn}
                    aria-label={`Rename folder ${node.path}`}
                    onClick={() => { setRenamingFolder({ path: node.path, draft: node.path }); setActionError(null); }}>
                    ✎
                  </button>
                )}
              </>
            )}
          </div>
        ))}
        <div style={styles.treeRow}>
          <span style={{ width: 44, flexShrink: 0 }} aria-hidden />
          <button type="button" aria-pressed={folder === null}
            style={{ ...styles.treeBtn, ...(folder === null ? styles.treeBtnActive : {}) }}
            onClick={() => setFolder(folder === null ? undefined : null)}>
            <span>Unfiled</span><span style={styles.muted}>{view.unfiledCount}</span>
          </button>
        </div>
      </div>

      {view.tags.length > 0 && (
        <div>
          <div style={styles.sectionLabel}>Tags{tags.length > 1 ? " (all must match)" : ""}</div>
          <div style={styles.chipRow}>
            {view.tags.map(({ name, count }) => (
              <span key={name} style={{ display: "inline-flex", gap: 2, alignItems: "center" }}>
                <button type="button" aria-pressed={tags.includes(name)}
                  style={{ ...styles.chip, ...(tags.includes(name) ? styles.chipActive : {}) }}
                  onClick={() => setTags((prev) => toggleTagSelection(prev, name))}>
                  {`#${name} · ${count}`}
                </button>
                {canEdit && onRenameTag && renamingTag?.tag !== name && (
                  <button type="button" className="vp-pressable" style={{ ...styles.iconBtn, minWidth: 44, minHeight: 44 }}
                    aria-label={`Rename tag ${name}`}
                    onClick={() => { setRenamingTag({ tag: name, draft: name }); setActionError(null); }}>
                    ✎
                  </button>
                )}
              </span>
            ))}
          </div>
          {renamingTag && (
            <div style={{ ...styles.actionRow, marginTop: 8 }}>
              <input style={styles.smallInput} value={renamingTag.draft} autoFocus
                aria-label={`New name for tag ${renamingTag.tag}`}
                onChange={(e) => setRenamingTag({ tag: renamingTag.tag, draft: e.target.value })}
                onKeyDown={(e) => { if (e.key === "Enter") applyRenameTag(); }} />
              <button type="button" style={{ ...styles.actionBtn, ...styles.primaryBtn }}
                onClick={applyRenameTag}>Rename tag</button>
              <button type="button" style={styles.actionBtn}
                onClick={() => setRenamingTag(null)}>Cancel</button>
            </div>
          )}
        </div>
      )}

      <div style={styles.actionRow}>
        <label style={styles.muted}>Group
          <select style={{ ...styles.select, marginLeft: 6 }} value={groupBy}
            aria-label="Group documents by"
            onChange={(e) => setGroupBy(e.target.value as BinderGroupBy)}>
            <option value="folder">Folder</option>
            <option value="tag">Tag</option>
            <option value="docType">Type</option>
            <option value="none">None</option>
          </select>
        </label>
        <label style={styles.muted}>Sort
          <select style={{ ...styles.select, marginLeft: 6 }} value={sort}
            aria-label="Sort documents"
            onChange={(e) => setSort(e.target.value as BinderSort)}>
            <option value="updatedDesc">Recently edited</option>
            <option value="updatedAsc">Oldest edited</option>
            <option value="titleAsc">Title A–Z</option>
            <option value="wordsDesc">Most words</option>
          </select>
        </label>
        {view.filterActive && (
          <button type="button" style={styles.actionBtn} onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {actionError && <div style={styles.error} role="alert">{actionError}</div>}

      {view.filteredCount === 0 ? (
        <div style={styles.empty}>
          No documents match these filters.{" "}
          <button type="button" style={styles.actionBtn} onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : view.groups.map((group, groupIndex) => (
        <div key={group.key}>
          {groupBy !== "none" && (
            <div style={styles.groupLabel}>{`${group.label} · ${group.documents.length}`}</div>
          )}
          {group.documents.map((doc, docIndex) => {
            const defaults = docTypeDefaults(doc.docType);
            const progress = goalProgress(doc.wordCount, doc.goalWords);
            const action = rowAction?.id === doc.id && rowAction.groupKey === group.key
              ? rowAction.kind : null;
            return (
              <article key={`${group.key}:${doc.id}`}
                className="vp-identity-card vp-anim-card-in" style={{
                ...styles.row,
                outline: selectedId === doc.id ? `2px solid ${c.accent}` : "none",
                outlineOffset: -2,
                "--vp-i": groupIndex + docIndex,
              } as CSSProperties}>
                <div style={styles.rowHead}>
                  <span style={styles.typeIcon} aria-hidden>{defaults.iconText}</span>
                  <button type="button" style={styles.docTitle}
                    aria-label={`Open ${doc.title}`}
                    onClick={() => onOpen?.(doc.id)}>{doc.title}</button>
                  {doc.isPrivate && <span style={styles.badge}>Private</span>}
                </div>
                <div style={styles.meta}>
                  <span>{defaults.label}</span>
                  <span>{doc.wordCount.toLocaleString("en-US")} words</span>
                  <span>{`Edited ${formatUpdatedAt(doc.updatedAt, now)}`}</span>
                  {doc.folder && <span>{doc.folder}</span>}
                </div>
                {progress && (
                  <div aria-label={`Word goal: ${progress.label}`}>
                    <div style={styles.goalTrack}>
                      <div className="vp-goal-fill" style={{ ...styles.goalFill, transform: `scaleX(${progress.percent / 100})` }} />
                    </div>
                    <div style={styles.muted}>{progress.label}</div>
                  </div>
                )}
                {doc.tags.length > 0 && (
                  <div style={styles.chipRow}>
                    {doc.tags.map((tag) => (
                      <button key={tag} type="button" aria-pressed={tags.includes(tag)}
                        className="vp-pressable" style={{ ...styles.chip, minHeight: 44, fontSize: "0.82rem",
                          ...(tags.includes(tag) ? styles.chipActive : {}) }}
                        onClick={() => setTags((prev) => toggleTagSelection(prev, tag))}>
                        {`#${tag}`}
                      </button>
                    ))}
                  </div>
                )}
                {canEdit && (onMoveToFolder || onSetTags) && action === null && (
                  <div style={styles.actionRow}>
                    {onMoveToFolder && (
                      <button type="button" style={styles.actionBtn}
                        aria-label={`Move ${doc.title} to a folder`}
                        onClick={() => openMove(doc.id, doc.folder, group.key)}>Move…</button>
                    )}
                    {onSetTags && (
                      <button type="button" style={styles.actionBtn}
                        aria-label={`Edit tags for ${doc.title}`}
                        onClick={() => {
                          setRowAction({ id: doc.id, kind: "tags", groupKey: group.key });
                          setTagsDraft(formatListInput(doc.tags));
                        }}>Tags…</button>
                    )}
                  </div>
                )}
                {action === "move" && (
                  <div style={styles.actionRow}>
                    <select style={styles.select} value={moveChoice}
                      aria-label={`Folder for ${doc.title}`}
                      onChange={(e) => setMoveChoice(e.target.value)}>
                      <option value="__unfiled__">Unfiled</option>
                      {view.folderPaths.map((path) => (
                        <option key={path} value={path}>{path}</option>
                      ))}
                      <option value="__new__">New folder…</option>
                    </select>
                    {moveChoice === "__new__" && (
                      <input style={styles.smallInput} value={newFolder} autoFocus
                        placeholder="Albums/2027" aria-label="New folder name"
                        onChange={(e) => setNewFolder(e.target.value)} />
                    )}
                    <button type="button" style={{ ...styles.actionBtn, ...styles.primaryBtn }}
                      onClick={() => applyMove(doc.id)}>Move</button>
                    <button type="button" style={styles.actionBtn}
                      onClick={() => setRowAction(null)}>Cancel</button>
                  </div>
                )}
                {action === "tags" && (
                  <div style={styles.actionRow}>
                    <input style={styles.smallInput} value={tagsDraft} autoFocus
                      placeholder="dark, trap, draft" aria-label={`Tags for ${doc.title}`}
                      onChange={(e) => setTagsDraft(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") applyTags(doc.id); }} />
                    <button type="button" style={{ ...styles.actionBtn, ...styles.primaryBtn }}
                      onClick={() => applyTags(doc.id)}>Save tags</button>
                    <button type="button" style={styles.actionBtn}
                      onClick={() => setRowAction(null)}>Cancel</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default BinderPanel;
