// Clipboard panel (S6 phase 2 / M7): searchable stash of saved bars,
// phrases, and paragraphs with tag/kind filters, use (insert), copy,
// tag editing, and delete. Props-driven only — the coordinator owns
// the clipboard store and the editor/system clipboard, passes clips
// in, and receives callbacks. No bridge import, no storage access.
// Omitting a callback hides that action (e.g. no insert target, or
// gating private documents; pair with `privateDocumentWarning`).
// Universal across document types.

import { useEffect, useMemo, useState } from "react";
import type { Clip, ClipKind } from "../creative/clipboard";
import {
  clipTagCounts,
  filterClips,
  formatPanelTime,
  formatPanelTimeTitle,
  parseTagInput,
  plural,
  previewText,
  privateWarningText,
  type PanelActionResult,
  type PrivateDocumentWarning,
} from "../creative/panelLogic";
import {
  Badge,
  FilterChip,
  PanelButton,
  PanelError,
  PanelFeedback,
  PanelHeader,
  PrivateDocumentWarningBanner,
  panelColors,
  panelStyles,
  usePanelAction,
} from "../creative/panelUi";

export interface ClipboardPanelProps {
  /** All clips, in display order (store list(): recently used first). */
  clips: readonly Clip[];
  /** Insert the clip at the cursor (coordinator calls store.use + inserts). */
  onUseClip?: (clip: Clip) => PanelActionResult;
  /** Copy the clip to the system clipboard (coordinator owns the API call). */
  onCopyClip?: (clip: Clip) => PanelActionResult;
  onDeleteClip?: (clip: Clip) => PanelActionResult;
  /** Replace a clip's tags with the parsed, normalized list. */
  onUpdateClipTags?: (clip: Clip, tags: string[]) => PanelActionResult;
  onClose?: () => void;
  /** See PrivateDocumentWarning in creative/panelLogic. */
  privateDocumentWarning?: PrivateDocumentWarning;
  /** Disables every action (e.g. while the coordinator is saving). */
  disabled?: boolean;
  /** Focus the search field on mount. Default false (embedded panel). */
  autoFocusSearch?: boolean;
  /** Cards rendered before "Show more". Default 50. */
  pageSize?: number;
  /** Clock for relative times; injectable for deterministic rendering. */
  now?: number;
  className?: string;
}

const DEFAULT_PRIVATE_WARNING =
  "Clips are stored as plain text on this device and travel between " +
  "documents. Anything saved from a private document stays readable " +
  "here, outside that document's protection.";

const KIND_FILTERS: { kind: ClipKind | null; label: string }[] = [
  { kind: null, label: "All kinds" },
  { kind: "bar", label: "Bars" },
  { kind: "phrase", label: "Phrases" },
  { kind: "paragraph", label: "Paragraphs" },
];

export function ClipboardPanel({
  clips,
  onUseClip,
  onCopyClip,
  onDeleteClip,
  onUpdateClipTags,
  onClose,
  privateDocumentWarning,
  disabled = false,
  autoFocusSearch = false,
  pageSize = 50,
  now,
  className,
}: ClipboardPanelProps) {
  const clock = now ?? Date.now();
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<ClipKind | null>(null);
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingTagsId, setEditingTagsId] = useState<string | null>(null);
  const [tagsDraft, setTagsDraft] = useState("");

  const warning = privateWarningText(privateDocumentWarning, DEFAULT_PRIVATE_WARNING);
  const tags = useMemo(() => clipTagCounts(clips), [clips]);
  const filtered = useMemo(
    () => filterClips(clips, { query, tag: tagFilter, kind: kindFilter }),
    [clips, query, tagFilter, kindFilter],
  );
  const visible = filtered.slice(0, Math.max(1, visibleCount));
  const filtersActive = query.trim().length > 0 || tagFilter !== null || kindFilter !== null;
  const { busy, error, feedback, setError, setFeedback, run, anyBusy } =
    usePanelAction(disabled);

  // New filter = start from the first page again.
  useEffect(() => {
    setVisibleCount(pageSize);
  }, [query, tagFilter, kindFilter, pageSize]);

  const clearFilters = () => {
    setQuery("");
    setTagFilter(null);
    setKindFilter(null);
  };

  const useClip = (clip: Clip) => {
    if (!onUseClip) return;
    void run(
      `use:${clip.id}`,
      () => onUseClip(clip),
      () => setFeedback("Inserted into the document."),
      "Could not insert that clip. Try again.",
    );
  };

  const copyClip = (clip: Clip) => {
    if (!onCopyClip) return;
    void run(
      `copy:${clip.id}`,
      () => onCopyClip(clip),
      () => setFeedback("Copied to the clipboard."),
      "Copy failed on this device. Use Insert instead, or copy the text manually.",
    );
  };

  const deleteClip = (clip: Clip) => {
    if (!onDeleteClip) return;
    void run(
      `delete:${clip.id}`,
      () => onDeleteClip(clip),
      () => {
        setConfirmDeleteId(null);
        setFeedback("Clip deleted.");
      },
      "Could not delete that clip. Try again.",
    );
  };

  const saveTags = (clip: Clip) => {
    if (!onUpdateClipTags) return;
    const nextTags = parseTagInput(tagsDraft);
    void run(
      `tags:${clip.id}`,
      () => onUpdateClipTags(clip, nextTags),
      () => {
        setEditingTagsId(null);
        setFeedback(nextTags.length > 0 ? `Tags saved: ${nextTags.join(", ")}.` : "Tags cleared.");
      },
      "Could not save those tags. Try again.",
    );
  };

  return (
    <section aria-label="Creative clipboard" className={className} style={panelStyles.root}>
      <PanelHeader
        title="Creative clipboard"
        subtitle="Saved bars, phrases, and paragraphs. Search by words or tags, then insert or copy."
        onClose={onClose}
      />
      {warning ? <PrivateDocumentWarningBanner text={warning} /> : null}
      <PanelError message={error} />
      <PanelFeedback message={feedback} />

      <div>
        <label htmlFor="vp-clipboard-search" style={panelStyles.label}>
          Search clips
        </label>
        <input
          id="vp-clipboard-search"
          style={panelStyles.input}
          value={query}
          placeholder="Words, tags, or source title…"
          autoFocus={autoFocusSearch}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div style={panelStyles.row} role="group" aria-label="Filter by kind">
        {KIND_FILTERS.map(({ kind, label }) => (
          <FilterChip
            key={label}
            label={label}
            active={kindFilter === kind}
            onClick={() => setKindFilter(kind)}
            ariaLabel={`Show ${label.toLowerCase()}`}
          />
        ))}
      </div>

      {tags.length > 0 ? (
        <div style={panelStyles.row} role="group" aria-label="Filter by tag">
          {tags.map(({ tag, count }) => (
            <FilterChip
              key={tag}
              label={`#${tag} (${count})`}
              active={tagFilter === tag}
              onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
              ariaLabel={
                tagFilter === tag ? `Clear tag filter ${tag}` : `Show clips tagged ${tag}`
              }
            />
          ))}
        </div>
      ) : null}

      {clips.length === 0 ? (
        <div style={panelStyles.empty}>
          Nothing saved yet. Select a bar, phrase, or paragraph in a document and
          save it here to reuse it anywhere.
        </div>
      ) : filtered.length === 0 ? (
        <div style={panelStyles.empty}>
          <p style={{ margin: "0 0 10px" }}>
            No clips match
            {query.trim() ? ` “${query.trim()}”` : ""}
            {tagFilter ? ` with tag #${tagFilter}` : ""}
            {kindFilter ? ` of kind ${kindFilter}` : ""}.
          </p>
          <PanelButton onClick={clearFilters}>Clear search and filters</PanelButton>
        </div>
      ) : (
        <>
          <p style={{ ...panelStyles.meta, margin: 0 }} aria-live="polite">
            {`Showing ${visible.length} of ${plural(filtered.length, "clip")}${
              filtersActive ? ` (${clips.length} saved in total)` : ""
            }`}
          </p>
          {visible.map((clip) => {
            const confirmingDelete = confirmDeleteId === clip.id;
            const editingTags = editingTagsId === clip.id;
            return (
              <article key={clip.id} style={panelStyles.card}>
                <div style={panelStyles.row}>
                  <Badge tone="accent">{clip.kind}</Badge>
                  {clip.sourceTitle ? (
                    <span style={panelStyles.meta}>{`from “${clip.sourceTitle}”`}</span>
                  ) : null}
                  <span style={panelStyles.meta} title={formatPanelTimeTitle(clip.createdAt)}>
                    {`saved ${formatPanelTime(clip.createdAt, clock)}`}
                  </span>
                  {clip.useCount > 0 ? (
                    <span style={panelStyles.meta}>
                      {`used ${plural(clip.useCount, "time")}${
                        clip.lastUsedAt
                          ? ` · last ${formatPanelTime(clip.lastUsedAt, clock)}`
                          : ""
                      }`}
                    </span>
                  ) : null}
                </div>

                <p style={panelStyles.bodyText}>{previewText(clip.text)}</p>

                {clip.tags.length > 0 && !editingTags ? (
                  <div style={panelStyles.row} role="group" aria-label="Clip tags">
                    {clip.tags.map((tag) => (
                      <FilterChip
                        key={tag}
                        label={`#${tag}`}
                        active={tagFilter === tag}
                        onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
                        ariaLabel={`Filter by tag ${tag}`}
                      />
                    ))}
                  </div>
                ) : null}

                {editingTags && onUpdateClipTags ? (
                  <div>
                    <label htmlFor={`vp-clip-tags-${clip.id}`} style={panelStyles.label}>
                      Tags (comma or space separated)
                    </label>
                    <input
                      id={`vp-clip-tags-${clip.id}`}
                      style={panelStyles.input}
                      value={tagsDraft}
                      placeholder="hook, dark, bridge"
                      disabled={anyBusy}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      onChange={(event) => setTagsDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          saveTags(clip);
                        } else if (event.key === "Escape") {
                          setEditingTagsId(null);
                        }
                      }}
                    />
                    <div style={{ ...panelStyles.row, marginTop: 8 }}>
                      <PanelButton
                        variant="primary"
                        disabled={anyBusy}
                        onClick={() => saveTags(clip)}
                        ariaLabel="Save clip tags"
                      >
                        {busy === `tags:${clip.id}` ? "Saving…" : "Save tags"}
                      </PanelButton>
                      <PanelButton
                        variant="ghost"
                        disabled={anyBusy}
                        onClick={() => setEditingTagsId(null)}
                      >
                        Cancel
                      </PanelButton>
                    </div>
                  </div>
                ) : confirmingDelete ? (
                  <div
                    style={panelStyles.confirmBox}
                    role="group"
                    aria-label="Confirm clip delete"
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setConfirmDeleteId(null);
                    }}
                  >
                    <p style={{ ...panelStyles.bodyText, fontSize: "var(--vp-text-sm, 0.875rem)" }}>
                      Delete this {clip.kind}? The document it came from is not changed.
                    </p>
                    <div style={panelStyles.row}>
                      <PanelButton
                        variant="danger"
                        disabled={anyBusy}
                        onClick={() => deleteClip(clip)}
                        ariaLabel={`Confirm delete of clip: ${previewText(clip.text, 60)}`}
                      >
                        {busy === `delete:${clip.id}` ? "Deleting…" : "Delete clip"}
                      </PanelButton>
                      <PanelButton
                        variant="ghost"
                        disabled={anyBusy}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Keep it
                      </PanelButton>
                    </div>
                  </div>
                ) : (
                  <div style={panelStyles.row}>
                    {onUseClip ? (
                      <PanelButton
                        variant="primary"
                        disabled={anyBusy}
                        onClick={() => useClip(clip)}
                        ariaLabel={`Insert clip into document: ${previewText(clip.text, 60)}`}
                      >
                        {busy === `use:${clip.id}` ? "Inserting…" : "Insert"}
                      </PanelButton>
                    ) : null}
                    {onCopyClip ? (
                      <PanelButton
                        disabled={anyBusy}
                        onClick={() => copyClip(clip)}
                        ariaLabel={`Copy clip: ${previewText(clip.text, 60)}`}
                      >
                        {busy === `copy:${clip.id}` ? "Copying…" : "Copy"}
                      </PanelButton>
                    ) : null}
                    {onUpdateClipTags ? (
                      <PanelButton
                        variant="ghost"
                        disabled={anyBusy}
                        onClick={() => {
                          setEditingTagsId(clip.id);
                          setTagsDraft(clip.tags.join(", "));
                          setError(null);
                          setFeedback(null);
                        }}
                        ariaLabel={`Edit tags for clip: ${previewText(clip.text, 60)}`}
                      >
                        Tags…
                      </PanelButton>
                    ) : null}
                    {onDeleteClip ? (
                      <PanelButton
                        variant="ghost"
                        disabled={anyBusy}
                        onClick={() => {
                          setConfirmDeleteId(clip.id);
                          setError(null);
                          setFeedback(null);
                        }}
                        ariaLabel={`Delete clip: ${previewText(clip.text, 60)}`}
                      >
                        Delete…
                      </PanelButton>
                    ) : null}
                  </div>
                )}
              </article>
            );
          })}
          {visible.length < filtered.length ? (
            <PanelButton onClick={() => setVisibleCount((count) => count + pageSize)}>
              {`Show more (${filtered.length - visible.length} remaining)`}
            </PanelButton>
          ) : null}
          {onUseClip ? (
            <p style={{ ...panelStyles.meta, margin: 0, color: panelColors.faint }}>
              Insert places the clip at the cursor in the open document.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
