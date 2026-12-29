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
 * Styling: card-catalogue classes in panels.css (index cards,
 * kind stamps, margin tallies). No assets.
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
import "./panels.css";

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
    <div ref={trapRootRef} className="vp-panel-shell vp-anim-panel-in vp-pad vp-pad--catalogue">
      <div className="vp-pad__row vp-pad__row--baseline">
        <span className="vp-pad__title">Entities</span>
        <span className="vp-pad__meta">
          {`${entities.length} note${entities.length === 1 ? "" : "s"}` +
            (warnCount > 0 ? ` · ${warnCount} continuity warning${warnCount === 1 ? "" : "s"}` : "")}
        </span>
      </div>

      {isPrivateDocument && (
        <div className="vp-pad__warning" role="alert">
          This is a private document. People-and-places notes are stored
          separately as plain, readable text, outside its encryption — do
          not add names or notes here that need to stay locked.
        </div>
      )}

      {entities.length > 0 && (
        <>
          <div className="vp-pad__row">
            <input className="vp-pad__input vp-pad__grow" type="search" value={query}
              placeholder="Search name, alias, notes, tag…"
              aria-label="Search entities"
              onChange={(e) => setQuery(e.target.value)} />
            {query && (
              <button type="button" className="vp-pad__btn" aria-label="Clear search"
                onClick={() => setQuery("")}>×</button>
            )}
          </div>
          <div className="vp-pad__row" role="group" aria-label="Filter by entity kind">
            <button type="button" aria-pressed={!kindFilter} className="vp-pad__chip"
              onClick={() => setKindFilter(undefined)}>All</button>
            {kinds.map((kind) => {
              const count = entities.filter((e) => e.kind === kind).length;
              if (count === 0) return null;
              return (
                <button key={kind} type="button" aria-pressed={kindFilter === kind}
                  className="vp-pad__chip"
                  onClick={() => setKindFilter(kindFilter === kind ? undefined : kind)}>
                  {`${ENTITY_KIND_LABELS[kind]}s · ${count}`}
                </button>
              );
            })}
          </div>
        </>
      )}

      {canEdit && onCreate && (
        <div className="vp-pad__row">
          <select className="vp-pad__select" value={createDraft.kind}
            aria-label="New entity kind"
            onChange={(e) => setCreateDraft({ ...createDraft, kind: e.target.value as EntityKind })}>
            {kinds.map((kind) => (
              <option key={kind} value={kind}>{ENTITY_KIND_LABELS[kind]}</option>
            ))}
          </select>
          <input className="vp-pad__input vp-pad__grow" value={createDraft.name}
            placeholder={`New ${ENTITY_KIND_LABELS[createDraft.kind].toLowerCase()} name…`}
            aria-label="New entity name"
            onChange={(e) => setCreateDraft({ ...createDraft, name: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter") applyCreate(); }} />
          <button type="button" className="vp-pad__btn vp-pad__btn--primary"
            onClick={applyCreate}>Add</button>
          {createError && <span className="vp-pad__error-text" role="alert">{createError}</span>}
        </div>
      )}

      {entities.length === 0 ? (
        <div className="vp-pad__empty">
          No entities yet. Add a {ENTITY_KIND_LABELS[kinds[0]].toLowerCase()} above to
          track who and where your writing mentions — links and continuity
          warnings will show up here.
        </div>
      ) : visible.length === 0 ? (
        <div className="vp-pad__empty">No entities match this search or filter.</div>
      ) : groups.map((group, groupIndex) => (
        <div key={group.kind}>
          <div className="vp-pad__group-label">{`${group.label}s · ${group.entities.length}`}</div>
          {group.entities.map((entity, entityIndex) => {
            const entityWarnings = warningsByEntity.get(entity.id) ?? [];
            const warnOnly = entityWarnings.filter((w) => w.severity === "warn").length;
            const mentions = totalMentions.get(entity.id);
            return (
              <button key={entity.id} type="button"
                className="vp-identity-card vp-anim-card-in vp-pad__entity-row"
                style={{ "--vp-i": groupIndex + entityIndex } as CSSProperties}
                aria-pressed={selectedId === entity.id}
                aria-label={`Edit ${entity.name}`}
                onClick={() => select(selectedId === entity.id ? null : entity.id)}>
                <span className="vp-pad__entity-head">
                  <span className="vp-pad__kind-stamp" aria-hidden>{ENTITY_KIND_ICONS[entity.kind]}</span>
                  <span className="vp-pad__entity-name">{entity.name}</span>
                  {warnOnly > 0 && (
                    <span className="vp-pad__stamp vp-pad__stamp--warn">{`${warnOnly} warning${warnOnly === 1 ? "" : "s"}`}</span>
                  )}
                </span>
                <span className="vp-pad__meta">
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
    <div className="vp-anim-panel-in vp-pad__editor" aria-label={`Edit ${entity.name}`}>
      <div className="vp-pad__row vp-pad__row--baseline">
        <span className="vp-pad__kind-stamp" aria-hidden>{ENTITY_KIND_ICONS[entity.kind]}</span>
        <span className="vp-pad__title vp-pad__grow">{entity.name}</span>
        <button type="button" className="vp-pad__btn" onClick={props.onClose}>Close</button>
      </div>

      {warnings.map((warning, i) => (
        <div key={`${warning.code}:${warning.sectionId ?? ""}:${i}`}
          className={`vp-pad__warning-row${warning.severity === "info" ? " vp-pad__warning-row--info" : ""}`}
          role={warning.severity === "warn" ? "alert" : undefined}>
          <span className="vp-pad__grow">{warning.message}</span>
          {canEdit && warning.code === "mentioned-not-linked" && warning.sectionId && (
            <button type="button" className="vp-pad__btn vp-pad__btn--primary"
              aria-label={`Link ${entity.name} to ${props.sectionLabel(warning.sectionId)}`}
              onClick={() => props.onToggleLink(warning.sectionId as string, true)}>
              Link it
            </button>
          )}
          {warning.sectionId && props.onSelectSection &&
            sections.some((s) => s.id === warning.sectionId) && (
            <button type="button" className="vp-pad__btn"
              aria-label={`Go to ${props.sectionLabel(warning.sectionId)}`}
              onClick={() => props.onSelectSection?.(warning.sectionId as string)}>
              Go to section
            </button>
          )}
        </div>
      ))}
      {canEdit && dangling.length > 0 && (
        <div className="vp-pad__row">
          <button type="button" className="vp-pad__btn vp-pad__btn--danger"
            onClick={props.onPruneDangling}>
            {`Remove ${dangling.length} dangling link${dangling.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}

      <div>
        <label className="vp-pad__label" htmlFor={`entity-kind-${entity.id}`}>Kind</label>
        <select id={`entity-kind-${entity.id}`} className="vp-pad__select" value={draft.kind}
          disabled={!canEdit}
          onChange={(e) => setDraft({ ...draft, kind: e.target.value as EntityKind })}>
          {(Object.keys(ENTITY_KIND_LABELS) as EntityKind[]).map((kind) => (
            <option key={kind} value={kind}>{ENTITY_KIND_LABELS[kind]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="vp-pad__label" htmlFor={`entity-name-${entity.id}`}>Name</label>
        <input id={`entity-name-${entity.id}`} className="vp-pad__input" value={draft.name}
          disabled={!canEdit}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </div>
      <div>
        <label className="vp-pad__label" htmlFor={`entity-aliases-${entity.id}`}>
          Aliases (comma-separated — also matched for mentions)
        </label>
        <input id={`entity-aliases-${entity.id}`} className="vp-pad__input" value={draft.aliasesText}
          disabled={!canEdit} placeholder="MJ, Mary"
          onChange={(e) => setDraft({ ...draft, aliasesText: e.target.value })} />
      </div>
      <div>
        <label className="vp-pad__label" htmlFor={`entity-tags-${entity.id}`}>
          Tags (comma-separated)
        </label>
        <input id={`entity-tags-${entity.id}`} className="vp-pad__input" value={draft.tagsText}
          disabled={!canEdit} placeholder="lead, arc-1"
          onChange={(e) => setDraft({ ...draft, tagsText: e.target.value })} />
      </div>
      <div>
        <label className="vp-pad__label" htmlFor={`entity-notes-${entity.id}`}>Notes</label>
        <textarea id={`entity-notes-${entity.id}`} className="vp-pad__textarea" value={draft.notes}
          disabled={!canEdit}
          placeholder="Voice, look, arc, facts that must stay consistent…"
          onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
      </div>

      {sections.length > 0 && (
        <div>
          <div className="vp-pad__label">Linked sections</div>
          {sections.map((section) => {
            const linked = entity.linkedSectionIds.includes(section.id);
            const mentions = mentionCounts.get(section.id) ?? 0;
            const label = section.label?.trim() || sectionKindMeta(section.kind).label;
            return (
              <div key={section.id} className="vp-pad__link-row">
                <label className="vp-pad__link-label">
                  <input type="checkbox" className="vp-pad__checkbox" checked={linked}
                    disabled={!canEdit}
                    aria-label={`Link ${entity.name} to ${label}`}
                    onChange={(e) => props.onToggleLink(section.id, e.target.checked)} />
                  <span className="vp-pad__link-text">
                    {label}
                    <span className="vp-pad__meta">{` · ${sectionKindMeta(section.kind).label}`}</span>
                  </span>
                </label>
                {mentions > 0 && (
                  <span className="vp-pad__meta">{`${mentions} mention${mentions === 1 ? "" : "s"}`}</span>
                )}
                {props.onSelectSection && (
                  <button type="button" className="vp-pad__btn"
                    aria-label={`Go to ${label}`}
                    onClick={() => props.onSelectSection?.(section.id)}>Go</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {errors.length > 0 && (
        <div className="vp-pad__error-text" role="alert">{errors.join(" ")}</div>
      )}

      {canEdit && (
        <div className="vp-pad__row">
          <button type="button" className="vp-pad__btn vp-pad__btn--primary"
            disabled={!dirty} onClick={save}>
            {dirty ? "Save changes" : "Saved"}
          </button>
          {dirty && (
            <button type="button" className="vp-pad__btn"
              onClick={() => { setDraft(draftFromEntity(entity)); setErrors([]); }}>
              Discard
            </button>
          )}
          <span className="vp-pad__spacer" />
          {props.onDelete && !confirmingDelete && (
            <button type="button" className="vp-pad__btn vp-pad__btn--danger"
              aria-label={`Delete ${entity.name}`}
              onClick={() => setConfirmingDelete(true)}>Delete</button>
          )}
          {props.onDelete && confirmingDelete && (
            <>
              <span className="vp-pad__meta">Delete {entity.name}?</span>
              <button type="button" className="vp-pad__btn vp-pad__btn--danger"
                onClick={props.onDelete}>Yes, delete</button>
              <button type="button" className="vp-pad__btn"
                onClick={() => setConfirmingDelete(false)}>Keep</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default EntityPanel;
