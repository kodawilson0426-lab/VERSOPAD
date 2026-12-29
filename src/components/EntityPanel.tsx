/*
 * VersoPad S3 EntityPanel (M4 universal entity UI).
 *
 * Character/location/world/item notes for one document: grouped list,
 * editor, section links, continuity warnings (mentioned-not-linked,
 * linked-not-mentioned, dangling links, orphans). Controlled: no
 * bridge/storage import — the coordinator owns persistence (e.g.
 * createEntityStore + createEntity/updateEntity from src/board) and
 * passes entities in; edits come back as intent callbacks.
 *
 * Props:
 *   entities           BoardEntity[] for the open document.
 *   sections?          BoardSectionInput[] (SectionInfo fits) — enables
 *                      section linking; with bodyText, continuity checks.
 *   bodyText?          Plain text sections index into. Without it only
 *                      dangling-link warnings are shown (mention warnings
 *                      would be false positives).
 *   docType?           Suggested entity kinds first in the create menu.
 *   selectedId?        Controlled selection; omit for internal state.
 *   onSelect?          (id|null) => void.
 *   onCreate?          ({kind,name,aliases,notes,tags}) => void —
 *                      coordinator adds docId/id/now via createEntity.
 *   onUpdate?          (id, patch) => void — editor saves AND immediate
 *                      link toggles / warning fixes use this.
 *   onDelete?          (id) => void — two-step confirm in the editor.
 *   onSelectSection?   (sectionId) => void — jump-to-section buttons.
 *   isPrivateDocument? Shows the plaintext-storage warning banner.
 *   readOnly?          No create/edit/delete/link changes.
 *
 * PRIVACY: entity notes persist via the coordinator's store; the phase-1
 * localStorage store is plaintext, so private/journal-encrypted docs
 * must not attach entities until an encrypted store exists — hence the
 * banner, not silent acceptance.
 *
 * Styling: inline styles over design tokens, same as BoardView. No assets.
 */

import { useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { DocumentType } from "../contract";
import type { BoardSectionInput } from "../board/board";
import { sectionKindMeta } from "../board/board";
import {
  ENTITY_KIND_ICONS, ENTITY_KIND_LABELS, continuityReport,
  groupEntitiesByKind, searchEntities,
} from "../board/entities";
import type { BoardEntity, EntityKind } from "../board/entities";
import {
  continuityWarnings, danglingLinkWarnings, draftFromEntity,
  entityConsistencyWarnings,
  emptyEntityDraft, formatListInput, isEntityDraftDirty, orderedEntityKinds,
  validateEntityDraft,
} from "../board/panels";
import type { ContinuityWarning, EntityDraft, EntityDraftValue } from "../board/panels";
import { useDialogFocusTrap } from "../creative/panelUi";

export interface EntityPanelProps {
  entities: readonly BoardEntity[];
  sections?: readonly BoardSectionInput[];
  bodyText?: string;
  docType?: DocumentType | string;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onCreate?: (input: EntityDraftValue) => void;
  onUpdate?: (id: string, patch: Partial<Omit<BoardEntity, "id" | "docId" | "createdAt">>) => void;
  onDelete?: (id: string) => void;
  onSelectSection?: (sectionId: string) => void;
  isPrivateDocument?: boolean;
  readOnly?: boolean;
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
  warn: "var(--vp-color-warn, #f0a35e)",
  warnSoft: "var(--vp-color-warn-soft, rgba(240,163,94,0.14))",
};

const styles: Record<string, CSSProperties> = {
  root: { display: "flex", flexDirection: "column", gap: 12, color: c.text },
  header: { display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" },
  title: { fontWeight: 700, fontSize: "1rem" },
  muted: { color: c.muted, fontSize: "0.8rem" },
  banner: {
    background: c.warnSoft, border: `1px solid ${c.danger}`, borderRadius: 10,
    padding: "10px 12px", fontSize: "0.85rem", lineHeight: 1.45,
  },
  searchRow: { display: "flex", gap: 6 },
  input: {
    flex: 1, minHeight: 44, borderRadius: 10, border: `1px solid ${c.border}`,
    background: c.surface, color: c.text, padding: "8px 12px",
    fontSize: "1rem", minWidth: 0, width: "100%", boxSizing: "border-box",
  },
  textarea: {
    width: "100%", boxSizing: "border-box", minHeight: 96, borderRadius: 10,
    border: `1px solid ${c.border}`, background: c.surface, color: c.text,
    padding: "8px 12px", fontSize: "1rem", lineHeight: 1.5, resize: "vertical",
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
  groupLabel: {
    fontSize: "0.78rem", fontWeight: 700, color: c.muted,
    textTransform: "uppercase", letterSpacing: "0.05em", margin: "10px 0 6px",
  },
  row: {
    width: "100%", textAlign: "left", background: c.surface,
    border: `1px solid ${c.border}`, borderRadius: "var(--vp-radius-md, 12px)",
    padding: "10px 12px 10px 16px", display: "flex", flexDirection: "column", gap: 4,
    marginBottom: 8, cursor: "pointer", color: c.text, boxSizing: "border-box",
  },
  rowHead: { display: "flex", alignItems: "baseline", gap: 7, minWidth: 0 },
  kindIcon: {
    fontSize: "0.68rem", fontWeight: 700, background: c.raised,
    border: `1px solid ${c.border}`, borderRadius: 6, padding: "1px 5px",
    color: c.muted, flexShrink: 0,
  },
  name: { fontWeight: 600, fontSize: "0.95rem", overflowWrap: "anywhere", flex: 1, minWidth: 0 },
  warnBadge: {
    fontSize: "0.68rem", background: c.warnSoft, color: c.warn,
    borderRadius: 999, padding: "1px 7px", flexShrink: 0,
  },
  meta: { fontSize: "0.78rem", color: c.muted, display: "flex", gap: 8, flexWrap: "wrap" },
  editor: {
    background: c.surface, border: `1px solid ${c.accent}`,
    borderRadius: "var(--vp-radius-md, 12px)", padding: 12,
    display: "flex", flexDirection: "column", gap: 10,
  },
  fieldLabel: { fontSize: "0.78rem", color: c.muted, display: "block", marginBottom: 4 },
  actionRow: { display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" },
  actionBtn: {
    minHeight: 44, borderRadius: 8, border: `1px solid ${c.border}`,
    background: c.raised, color: c.text, padding: "4px 14px",
    fontSize: "0.85rem", cursor: "pointer",
  },
  primaryBtn: { background: c.accentSoft, borderColor: c.accent, color: c.accent },
  dangerBtn: { borderColor: c.danger, color: c.danger },
  warning: {
    display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap",
    background: c.warnSoft, borderRadius: 8, padding: "8px 10px",
    fontSize: "0.85rem", lineHeight: 1.4,
  },
  warningInfo: { background: c.raised },
  linkRow: {
    display: "flex", alignItems: "center", gap: 8, minHeight: 44, flexWrap: "wrap",
    fontSize: "0.9rem",
  },
  checkbox: { width: 20, height: 20, accentColor: c.accent, flexShrink: 0 },
  empty: { color: c.muted, fontSize: "0.9rem", padding: "16px 4px", lineHeight: 1.5 },
  error: { color: c.danger, fontSize: "0.85rem" },
};

export function EntityPanel(props: EntityPanelProps) {
  const {
    entities, sections, bodyText, docType, onCreate, onUpdate, onDelete,
    onSelectSection, isPrivateDocument, readOnly, onRequestClose,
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

  const canEdit = !readOnly;
  const kinds = useMemo(() => orderedEntityKinds(docType), [docType]);

  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const selectedId = props.selectedId !== undefined ? props.selectedId : internalSelected;
  const select = (id: string | null) => {
    if (props.selectedId === undefined) setInternalSelected(id);
    props.onSelect?.(id);
  };

  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<EntityKind | undefined>(undefined);
  const [createDraft, setCreateDraft] = useState<EntityDraft>(() => emptyEntityDraft(kinds[0]));
  const [createError, setCreateError] = useState<string | null>(null);

  const sectionLabel = useMemo(() => {
    const byId = new Map((sections ?? []).map((s) => [s.id, s.label?.trim() || sectionKindMeta(s.kind).label]));
    return (id: string) => byId.get(id) ?? "a removed section";
  }, [sections]);

  const report = useMemo(
    () => (sections && bodyText !== undefined
      ? continuityReport(entities, sections, bodyText) : null),
    [entities, sections, bodyText],
  );
  const warnings = useMemo<ContinuityWarning[]>(
    () => (report && sections && bodyText !== undefined
      ? [
          ...continuityWarnings(report, sectionLabel),
          ...entityConsistencyWarnings(entities, sections, bodyText),
        ]
      : sections ? danglingLinkWarnings(entities, sections.map((s) => s.id)) : []),
    [report, sections, entities, sectionLabel, bodyText],
  );
  const warningsByEntity = useMemo(() => {
    const map = new Map<string, ContinuityWarning[]>();
    for (const warning of warnings) {
      const list = map.get(warning.entityId) ?? [];
      list.push(warning);
      map.set(warning.entityId, list);
    }
    return map;
  }, [warnings]);
  const mentionCounts = useMemo(() => {
    const map = new Map<string, Map<string, number>>();
    for (const entry of report ?? []) {
      map.set(entry.entityId, new Map(entry.mentions.map((m) => [m.sectionId, m.count])));
    }
    return map;
  }, [report]);
  const totalMentions = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of report ?? []) map.set(entry.entityId, entry.totalMentions);
    return map;
  }, [report]);

  const visible = useMemo(() => {
    const searched = searchEntities(entities, query);
    return kindFilter ? searched.filter((e) => e.kind === kindFilter) : searched;
  }, [entities, query, kindFilter]);
  const groups = useMemo(() => groupEntitiesByKind(visible), [visible]);
  const selected = entities.find((e) => e.id === selectedId) ?? null;
  const warnCount = warnings.filter((w) => w.severity === "warn").length;

  const applyCreate = () => {
    const result = validateEntityDraft(createDraft);
    if (!result.ok) { setCreateError(result.errors.join(" ")); return; }
    onCreate?.(result.value);
    setCreateDraft(emptyEntityDraft(createDraft.kind));
    setCreateError(null);
  };

  const toggleLink = (entity: BoardEntity, sectionId: string, linked: boolean) => {
    onUpdate?.(entity.id, {
      linkedSectionIds: linked
        ? [...entity.linkedSectionIds, sectionId]
        : entity.linkedSectionIds.filter((id) => id !== sectionId),
    });
  };

  return (
    <div ref={trapRootRef} className="vp-panel-shell vp-anim-panel-in" style={styles.root}>
      <div style={styles.header}>
        <span style={styles.title}>Entities</span>
        <span style={styles.muted}>
          {`${entities.length} note${entities.length === 1 ? "" : "s"}` +
            (warnCount > 0 ? ` · ${warnCount} continuity warning${warnCount === 1 ? "" : "s"}` : "")}
        </span>
      </div>

      {isPrivateDocument && (
        <div style={styles.banner} role="alert">
          This is a private document. People-and-places notes are stored
          separately as plain, readable text, outside its encryption — do
          not add names or notes here that need to stay locked.
        </div>
      )}

      {entities.length > 0 && (
        <>
          <div style={styles.searchRow}>
            <input style={styles.input} type="search" value={query}
              placeholder="Search name, alias, notes, tag…"
              aria-label="Search entities"
              onChange={(e) => setQuery(e.target.value)} />
            {query && (
              <button type="button" style={styles.actionBtn} aria-label="Clear search"
                onClick={() => setQuery("")}>×</button>
            )}
          </div>
          <div style={styles.chipRow} role="group" aria-label="Filter by entity kind">
            <button type="button" aria-pressed={!kindFilter}
              style={{ ...styles.chip, ...(!kindFilter ? styles.chipActive : {}) }}
              onClick={() => setKindFilter(undefined)}>All</button>
            {kinds.map((kind) => {
              const count = entities.filter((e) => e.kind === kind).length;
              if (count === 0) return null;
              return (
                <button key={kind} type="button" aria-pressed={kindFilter === kind}
                  style={{ ...styles.chip, ...(kindFilter === kind ? styles.chipActive : {}) }}
                  onClick={() => setKindFilter(kindFilter === kind ? undefined : kind)}>
                  {`${ENTITY_KIND_LABELS[kind]}s · ${count}`}
                </button>
              );
            })}
          </div>
        </>
      )}

      {canEdit && onCreate && (
        <div style={styles.actionRow}>
          <select style={styles.select} value={createDraft.kind}
            aria-label="New entity kind"
            onChange={(e) => setCreateDraft({ ...createDraft, kind: e.target.value as EntityKind })}>
            {kinds.map((kind) => (
              <option key={kind} value={kind}>{ENTITY_KIND_LABELS[kind]}</option>
            ))}
          </select>
          <input style={{ ...styles.input, flex: 1, width: "auto" }} value={createDraft.name}
            placeholder={`New ${ENTITY_KIND_LABELS[createDraft.kind].toLowerCase()} name…`}
            aria-label="New entity name"
            onChange={(e) => setCreateDraft({ ...createDraft, name: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter") applyCreate(); }} />
          <button type="button" style={{ ...styles.actionBtn, ...styles.primaryBtn }}
            onClick={applyCreate}>Add</button>
          {createError && <span style={styles.error} role="alert">{createError}</span>}
        </div>
      )}

      {entities.length === 0 ? (
        <div style={styles.empty}>
          No entities yet. Add a {ENTITY_KIND_LABELS[kinds[0]].toLowerCase()} above to
          track who and where your writing mentions — links and continuity
          warnings will show up here.
        </div>
      ) : visible.length === 0 ? (
        <div style={styles.empty}>No entities match this search or filter.</div>
      ) : groups.map((group, groupIndex) => (
        <div key={group.kind}>
          <div style={styles.groupLabel}>{`${group.label}s · ${group.entities.length}`}</div>
          {group.entities.map((entity, entityIndex) => {
            const entityWarnings = warningsByEntity.get(entity.id) ?? [];
            const warnOnly = entityWarnings.filter((w) => w.severity === "warn").length;
            const mentions = totalMentions.get(entity.id);
            return (
              <button key={entity.id} type="button"
                className="vp-identity-card vp-anim-card-in" style={{
                ...styles.row,
                outline: selectedId === entity.id ? `2px solid ${c.accent}` : "none",
                outlineOffset: -2,
                "--vp-i": groupIndex + entityIndex,
              } as CSSProperties} aria-pressed={selectedId === entity.id}
                aria-label={`Edit ${entity.name}`}
                onClick={() => select(selectedId === entity.id ? null : entity.id)}>
                <span style={styles.rowHead}>
                  <span style={styles.kindIcon} aria-hidden>{ENTITY_KIND_ICONS[entity.kind]}</span>
                  <span style={styles.name}>{entity.name}</span>
                  {warnOnly > 0 && (
                    <span style={styles.warnBadge}>{`${warnOnly} warning${warnOnly === 1 ? "" : "s"}`}</span>
                  )}
                </span>
                <span style={styles.meta}>
                  {entity.aliases.length > 0 && <span>{`aka ${entity.aliases.join(", ")}`}</span>}
                  <span>{`${entity.linkedSectionIds.length} linked section${entity.linkedSectionIds.length === 1 ? "" : "s"}`}</span>
                  {mentions !== undefined && (
                    <span>{`${mentions} mention${mentions === 1 ? "" : "s"}`}</span>
                  )}
                  {entity.tags.map((tag) => <span key={tag}>{`#${tag}`}</span>)}
                </span>
              </button>
            );
          })}
        </div>
      ))}

      {selected && (
        <EntityEditor
          key={selected.id}
          entity={selected}
          sections={sections ?? []}
          mentionCounts={mentionCounts.get(selected.id) ?? new Map()}
          warnings={warningsByEntity.get(selected.id) ?? []}
          sectionLabel={sectionLabel}
          canEdit={canEdit}
          onSave={(patch) => onUpdate?.(selected.id, patch)}
          onDelete={onDelete ? () => { onDelete(selected.id); select(null); } : undefined}
          onToggleLink={(sectionId, linked) => toggleLink(selected, sectionId, linked)}
          onPruneDangling={() => onUpdate?.(selected.id, {
            linkedSectionIds: selected.linkedSectionIds.filter(
              (id) => (sections ?? []).some((sec) => sec.id === id)),
          })}
          onSelectSection={onSelectSection}
          onClose={() => select(null)}
        />
      )}
    </div>
  );
}

interface EntityEditorProps {
  entity: BoardEntity;
  sections: readonly BoardSectionInput[];
  mentionCounts: ReadonlyMap<string, number>;
  warnings: readonly ContinuityWarning[];
  sectionLabel: (sectionId: string) => string;
  canEdit: boolean;
  onSave: (patch: EntityDraftValue) => void;
  onDelete?: () => void;
  onToggleLink: (sectionId: string, linked: boolean) => void;
  onPruneDangling: () => void;
  onSelectSection?: (sectionId: string) => void;
  onClose: () => void;
}

/** Draft-local editor: fields save explicitly; section links toggle
 *  immediately (they are structure, not prose). Keyed by entity id in
 *  the parent, so switching entities resets the draft. */
function EntityEditor(props: EntityEditorProps) {
  const { entity, sections, mentionCounts, warnings, canEdit } = props;
  const [draft, setDraft] = useState<EntityDraft>(() => draftFromEntity(entity));
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const dirty = isEntityDraftDirty(draft, entity);
  const dangling = entity.linkedSectionIds.filter(
    (id) => !sections.some((s) => s.id === id));

  const save = () => {
    const result = validateEntityDraft(draft);
    if (!result.ok) { setErrors(result.errors); return; }
    setErrors([]);
    // Reflect normalization (trimmed name, normalized tags) in the draft
    // so "Saved" state is truthful once the coordinator applies the patch.
    setDraft({
      kind: result.value.kind, name: result.value.name,
      aliasesText: formatListInput(result.value.aliases),
      notes: result.value.notes,
      tagsText: formatListInput(result.value.tags),
    });
    props.onSave(result.value);
  };

  return (
    <div className="vp-anim-panel-in" style={styles.editor} aria-label={`Edit ${entity.name}`}>
      <div style={styles.header}>
        <span style={styles.kindIcon} aria-hidden>{ENTITY_KIND_ICONS[entity.kind]}</span>
        <span style={{ ...styles.title, flex: 1 }}>{entity.name}</span>
        <button type="button" style={styles.actionBtn} onClick={props.onClose}>Close</button>
      </div>

      {warnings.map((warning, i) => (
        <div key={`${warning.code}:${warning.sectionId ?? ""}:${i}`}
          style={{ ...styles.warning, ...(warning.severity === "info" ? styles.warningInfo : {}) }}
          role={warning.severity === "warn" ? "alert" : undefined}>
          <span style={{ flex: 1 }}>{warning.message}</span>
          {canEdit && warning.code === "mentioned-not-linked" && warning.sectionId && (
            <button type="button" style={{ ...styles.actionBtn, ...styles.primaryBtn }}
              aria-label={`Link ${entity.name} to ${props.sectionLabel(warning.sectionId)}`}
              onClick={() => props.onToggleLink(warning.sectionId as string, true)}>
              Link it
            </button>
          )}
          {warning.sectionId && props.onSelectSection &&
            sections.some((s) => s.id === warning.sectionId) && (
            <button type="button" style={styles.actionBtn}
              aria-label={`Go to ${props.sectionLabel(warning.sectionId)}`}
              onClick={() => props.onSelectSection?.(warning.sectionId as string)}>
              Go to section
            </button>
          )}
        </div>
      ))}
      {canEdit && dangling.length > 0 && (
        <div style={styles.actionRow}>
          <button type="button" style={{ ...styles.actionBtn, ...styles.dangerBtn }}
            onClick={props.onPruneDangling}>
            {`Remove ${dangling.length} dangling link${dangling.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}

      <div>
        <label style={styles.fieldLabel} htmlFor={`entity-kind-${entity.id}`}>Kind</label>
        <select id={`entity-kind-${entity.id}`} style={styles.select} value={draft.kind}
          disabled={!canEdit}
          onChange={(e) => setDraft({ ...draft, kind: e.target.value as EntityKind })}>
          {(Object.keys(ENTITY_KIND_LABELS) as EntityKind[]).map((kind) => (
            <option key={kind} value={kind}>{ENTITY_KIND_LABELS[kind]}</option>
          ))}
        </select>
      </div>
      <div>
        <label style={styles.fieldLabel} htmlFor={`entity-name-${entity.id}`}>Name</label>
        <input id={`entity-name-${entity.id}`} style={styles.input} value={draft.name}
          disabled={!canEdit}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </div>
      <div>
        <label style={styles.fieldLabel} htmlFor={`entity-aliases-${entity.id}`}>
          Aliases (comma-separated — also matched for mentions)
        </label>
        <input id={`entity-aliases-${entity.id}`} style={styles.input} value={draft.aliasesText}
          disabled={!canEdit} placeholder="MJ, Mary"
          onChange={(e) => setDraft({ ...draft, aliasesText: e.target.value })} />
      </div>
      <div>
        <label style={styles.fieldLabel} htmlFor={`entity-tags-${entity.id}`}>
          Tags (comma-separated)
        </label>
        <input id={`entity-tags-${entity.id}`} style={styles.input} value={draft.tagsText}
          disabled={!canEdit} placeholder="lead, arc-1"
          onChange={(e) => setDraft({ ...draft, tagsText: e.target.value })} />
      </div>
      <div>
        <label style={styles.fieldLabel} htmlFor={`entity-notes-${entity.id}`}>Notes</label>
        <textarea id={`entity-notes-${entity.id}`} style={styles.textarea} value={draft.notes}
          disabled={!canEdit}
          placeholder="Voice, look, arc, facts that must stay consistent…"
          onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
      </div>

      {sections.length > 0 && (
        <div>
          <div style={styles.fieldLabel}>Linked sections</div>
          {sections.map((section) => {
            const linked = entity.linkedSectionIds.includes(section.id);
            const mentions = mentionCounts.get(section.id) ?? 0;
            const label = section.label?.trim() || sectionKindMeta(section.kind).label;
            return (
              <div key={section.id} style={styles.linkRow}>
                <input type="checkbox" style={styles.checkbox} checked={linked}
                  disabled={!canEdit}
                  aria-label={`Link ${entity.name} to ${label}`}
                  onChange={(e) => props.onToggleLink(section.id, e.target.checked)} />
                <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                  {label}
                  <span style={styles.muted}>{` · ${sectionKindMeta(section.kind).label}`}</span>
                </span>
                {mentions > 0 && (
                  <span style={styles.muted}>{`${mentions} mention${mentions === 1 ? "" : "s"}`}</span>
                )}
                {props.onSelectSection && (
                  <button type="button" style={styles.actionBtn}
                    aria-label={`Go to ${label}`}
                    onClick={() => props.onSelectSection?.(section.id)}>Go</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {errors.length > 0 && (
        <div style={styles.error} role="alert">{errors.join(" ")}</div>
      )}

      {canEdit && (
        <div style={styles.actionRow}>
          <button type="button" style={{ ...styles.actionBtn, ...styles.primaryBtn }}
            disabled={!dirty} onClick={save}>
            {dirty ? "Save changes" : "Saved"}
          </button>
          {dirty && (
            <button type="button" style={styles.actionBtn}
              onClick={() => { setDraft(draftFromEntity(entity)); setErrors([]); }}>
              Discard
            </button>
          )}
          <span style={{ flex: 1 }} />
          {props.onDelete && !confirmingDelete && (
            <button type="button" style={{ ...styles.actionBtn, ...styles.dangerBtn }}
              aria-label={`Delete ${entity.name}`}
              onClick={() => setConfirmingDelete(true)}>Delete</button>
          )}
          {props.onDelete && confirmingDelete && (
            <>
              <span style={styles.muted}>Delete {entity.name}?</span>
              <button type="button" style={{ ...styles.actionBtn, ...styles.dangerBtn }}
                onClick={props.onDelete}>Yes, delete</button>
              <button type="button" style={styles.actionBtn}
                onClick={() => setConfirmingDelete(false)}>Keep</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default EntityPanel;
