// Idea inbox panel (S6 phase 2 / M7): quick capture, status-filtered
// list with search, convert-to-document (with document-type choice),
// archive/reopen, and optional delete. Props-driven only — the
// coordinator owns the inbox store and document creation, passes
// ideas in, and receives callbacks. No bridge import, no storage
// access. Omitting a callback hides that action. Universal across
// document types.

import { useEffect, useMemo, useState } from "react";
import type { DocumentType, SectionKind } from "../contract";
import { deriveIdeaTitle, type Idea } from "../creative/inbox";
import {
  filterIdeas,
  formatPanelTime,
  formatPanelTimeTitle,
  ideaStatusCounts,
  parseTagInput,
  plural,
  previewText,
  privateWarningText,
  type IdeaStatusFilter,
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

export interface CaptureIdeaRequest {
  text: string;
  tags: string[];
}

export interface InboxPanelProps {
  /** All ideas (any status), in display order (store list("all"): newest first). */
  ideas: readonly Idea[];
  onCaptureIdea?: (request: CaptureIdeaRequest) => PanelActionResult;
  /**
   * Create a document from the idea. The coordinator runs
   * convertToDocument + document creation + markConverted; the panel
   * only collects the chosen document type and confirms first.
   */
  onConvertIdea?: (idea: Idea, docType: DocumentType) => PanelActionResult;
  /**
   * Add the idea as a new section of the document the coordinator
   * chooses (typically the open one). Coordinator runs
   * convertToSection + section insert, reopening on failure. Omit
   * to hide the action (e.g. no document open, or private target).
   */
  onConvertIdeaToSection?: (idea: Idea, kind: SectionKind) => PanelActionResult;
  /** Section kinds offered; default a song/general set. */
  sectionKindOptions?: readonly { value: SectionKind; label: string }[];
  /** Kind preselected in the section confirm. Default "notes". */
  defaultSectionKind?: SectionKind;
  onArchiveIdea?: (idea: Idea) => PanelActionResult;
  /** Move an archived/converted idea back to the inbox. */
  onReopenIdea?: (idea: Idea) => PanelActionResult;
  onDeleteIdea?: (idea: Idea) => PanelActionResult;
  /** Document type preselected in the convert confirm. Default "general". */
  defaultConvertDocType?: DocumentType;
  /** Status tab shown first. Default "inbox". */
  initialStatusFilter?: IdeaStatusFilter;
  onClose?: () => void;
  /** See PrivateDocumentWarning in creative/panelLogic. */
  privateDocumentWarning?: PrivateDocumentWarning;
  /** Disables every action (e.g. while the coordinator is saving). */
  disabled?: boolean;
  /** Focus the capture field on mount. Default false (embedded panel). */
  autoFocusCapture?: boolean;
  /** Cards rendered before "Show more". Default 50. */
  pageSize?: number;
  /** Clock for relative times; injectable for deterministic rendering. */
  now?: number;
  className?: string;
}

const DEFAULT_PRIVATE_WARNING =
  "Ideas are stored as plain text on this device. Anything captured " +
  "from a private document or journal stays readable here, outside " +
  "that document's protection.";

const STATUS_FILTERS: { status: IdeaStatusFilter; label: string }[] = [
  { status: "inbox", label: "Inbox" },
  { status: "converted", label: "Converted" },
  { status: "archived", label: "Archived" },
  { status: "all", label: "All" },
];

const DOC_TYPE_OPTIONS: { value: DocumentType; label: string }[] = [
  { value: "general", label: "General document" },
  { value: "song", label: "Song" },
  { value: "novel", label: "Novel" },
  { value: "poem", label: "Poem" },
  { value: "screenplay", label: "Screenplay" },
  { value: "journal", label: "Journal" },
];

const DEFAULT_SECTION_KIND_OPTIONS: { value: SectionKind; label: string }[] = [
  { value: "notes", label: "Notes" },
  { value: "verse", label: "Verse" },
  { value: "hook", label: "Hook" },
  { value: "chorus", label: "Chorus" },
  { value: "bridge", label: "Bridge" },
  { value: "intro", label: "Intro" },
  { value: "outro", label: "Outro" },
  { value: "chapter", label: "Chapter" },
  { value: "scene", label: "Scene" },
  { value: "stanza", label: "Stanza" },
];

const EMPTY_BY_STATUS: Record<IdeaStatusFilter, string> = {
  inbox: "Inbox zero. Capture the next line, scene, or concept before it slips away.",
  converted: "Nothing converted yet. Convert an idea and it becomes a real document.",
  archived: "Nothing archived. Archiving clears the inbox without deleting the idea.",
  all: "No ideas yet. Capture the first one above.",
};

export function InboxPanel({
  ideas,
  onCaptureIdea,
  onConvertIdea,
  onConvertIdeaToSection,
  sectionKindOptions = DEFAULT_SECTION_KIND_OPTIONS,
  defaultSectionKind = "notes",
  onArchiveIdea,
  onReopenIdea,
  onDeleteIdea,
  defaultConvertDocType = "general",
  initialStatusFilter = "inbox",
  onClose,
  privateDocumentWarning,
  disabled = false,
  autoFocusCapture = false,
  pageSize = 50,
  now,
  className,
}: InboxPanelProps) {
  const clock = now ?? Date.now();
  const [draft, setDraft] = useState("");
  const [draftTags, setDraftTags] = useState("");
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<IdeaStatusFilter>(initialStatusFilter);
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [convertDocType, setConvertDocType] = useState<DocumentType>(defaultConvertDocType);
  const [sectioningId, setSectioningId] = useState<string | null>(null);
  const [sectionKind, setSectionKind] = useState<SectionKind>(defaultSectionKind);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const warning = privateWarningText(privateDocumentWarning, DEFAULT_PRIVATE_WARNING);
  const counts = useMemo(() => ideaStatusCounts(ideas), [ideas]);
  const filtered = useMemo(
    () => filterIdeas(ideas, { query, status: statusFilter }),
    [ideas, query, statusFilter],
  );
  const visible = filtered.slice(0, Math.max(1, visibleCount));
  const { busy, error, feedback, setError, setFeedback, run, anyBusy } =
    usePanelAction(disabled);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [query, statusFilter, pageSize]);

  const capture = () => {
    if (!onCaptureIdea) return;
    const text = draft.trim();
    if (text.length === 0) {
      setCaptureError("Write the idea first — even a fragment counts.");
      return;
    }
    setCaptureError(null);
    void run(
      "capture",
      () => onCaptureIdea({ text, tags: parseTagInput(draftTags) }),
      () => {
        setDraft("");
        setDraftTags("");
        setFeedback("Captured. It is waiting in the inbox.");
        if (statusFilter !== "inbox" && statusFilter !== "all") setStatusFilter("inbox");
      },
      "Could not capture that idea. Your draft is still here — try again.",
    );
  };

  const convert = (idea: Idea) => {
    if (!onConvertIdea) return;
    void run(
      `convert:${idea.id}`,
      () => onConvertIdea(idea, convertDocType),
      () => {
        setConvertingId(null);
        setFeedback(`“${deriveIdeaTitle(idea.text)}” is now a document.`);
      },
      "Could not convert that idea. It is still in the inbox.",
    );
  };

  const convertToSection = (idea: Idea) => {
    if (!onConvertIdeaToSection) return;
    void run(
      `section:${idea.id}`,
      () => onConvertIdeaToSection(idea, sectionKind),
      () => {
        setSectioningId(null);
        setFeedback(`“${deriveIdeaTitle(idea.text)}” added as a section.`);
      },
      "Could not add that idea as a section. It is still in the inbox.",
    );
  };

  const archive = (idea: Idea) => {
    if (!onArchiveIdea) return;
    void run(
      `archive:${idea.id}`,
      () => onArchiveIdea(idea),
      () => setFeedback("Archived. Find it under the Archived tab."),
      "Could not archive that idea. Try again.",
    );
  };

  const reopen = (idea: Idea) => {
    if (!onReopenIdea) return;
    void run(
      `reopen:${idea.id}`,
      () => onReopenIdea(idea),
      () => setFeedback("Back in the inbox."),
      "Could not reopen that idea. Try again.",
    );
  };

  const deleteIdea = (idea: Idea) => {
    if (!onDeleteIdea) return;
    void run(
      `delete:${idea.id}`,
      () => onDeleteIdea(idea),
      () => {
        setConfirmDeleteId(null);
        setFeedback("Idea deleted.");
      },
      "Could not delete that idea. Try again.",
    );
  };

  return (
    <section aria-label="Idea inbox" className={className} style={panelStyles.root}>
      <PanelHeader
        title="Idea inbox"
        subtitle="Capture lines, scenes, and concepts now; turn the keepers into documents later."
        onClose={onClose}
      />
      {warning ? <PrivateDocumentWarningBanner text={warning} /> : null}
      <PanelError message={error} />
      <PanelFeedback message={feedback} />

      {onCaptureIdea ? (
        <div style={panelStyles.card}>
          <div>
            <label htmlFor="vp-inbox-capture" style={panelStyles.label}>
              Capture an idea
            </label>
            <textarea
              id="vp-inbox-capture"
              style={panelStyles.textarea}
              rows={3}
              value={draft}
              placeholder="A hook, a scene, a character, a title…"
              disabled={anyBusy}
              autoFocus={autoFocusCapture}
              aria-invalid={captureError ? true : undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                if (event.target.value.trim().length > 0) setCaptureError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  capture();
                }
              }}
            />
            {captureError ? (
              <p role="alert" style={{ ...panelStyles.feedback, color: panelColors.danger, marginTop: 6 }}>
                {captureError}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="vp-inbox-tags" style={panelStyles.label}>
              Tags (optional, comma or space separated)
            </label>
            <input
              id="vp-inbox-tags"
              style={panelStyles.input}
              value={draftTags}
              placeholder="song, horror, bridge"
              disabled={anyBusy}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              onChange={(event) => setDraftTags(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  capture();
                }
              }}
            />
          </div>
          <div style={panelStyles.row}>
            <PanelButton variant="primary" disabled={anyBusy} onClick={capture}>
              {busy === "capture" ? "Capturing…" : "Capture idea"}
            </PanelButton>
            <span style={panelStyles.meta}>Ctrl/⌘ + Enter in the idea box also captures.</span>
          </div>
        </div>
      ) : null}

      <div style={panelStyles.row} role="group" aria-label="Filter ideas by status">
        {STATUS_FILTERS.map(({ status, label }) => (
          <FilterChip
            key={status}
            label={`${label} (${counts[status]})`}
            active={statusFilter === status}
            onClick={() => setStatusFilter(status)}
            ariaLabel={`Show ${label.toLowerCase()} ideas`}
          />
        ))}
      </div>

      <div>
        <label htmlFor="vp-inbox-search" style={panelStyles.label}>
          Search ideas
        </label>
        <input
          id="vp-inbox-search"
          style={panelStyles.input}
          value={query}
          placeholder="Words or tags…"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div style={panelStyles.empty}>
          {query.trim().length > 0 ? (
            <>
              <p style={{ margin: "0 0 10px" }}>
                No {statusFilter === "all" ? "" : `${statusFilter} `}ideas match “
                {query.trim()}”.
              </p>
              <PanelButton onClick={() => setQuery("")}>Clear search</PanelButton>
            </>
          ) : (
            EMPTY_BY_STATUS[statusFilter]
          )}
        </div>
      ) : (
        <>
          <p style={{ ...panelStyles.meta, margin: 0 }} aria-live="polite">
            {`Showing ${visible.length} of ${plural(filtered.length, "idea")}`}
          </p>
          {visible.map((idea) => {
            const converting = convertingId === idea.id;
            const sectioning = sectioningId === idea.id;
            const confirmingDelete = confirmDeleteId === idea.id;
            const title = deriveIdeaTitle(idea.text);
            return (
              <article key={idea.id} style={panelStyles.card}>
                <div style={panelStyles.row}>
                  {idea.status === "converted" ? (
                    <Badge tone="accent">
                      {idea.convertedTo === "section"
                        ? `Section${idea.convertedSectionKind ? ` · ${idea.convertedSectionKind}` : ""}`
                        : "Converted"}
                    </Badge>
                  ) : null}
                  {idea.status === "archived" ? <Badge>Archived</Badge> : null}
                  <span style={panelStyles.meta} title={formatPanelTimeTitle(idea.createdAt)}>
                    {`captured ${formatPanelTime(idea.createdAt, clock)}`}
                  </span>
                  {idea.convertedAt ? (
                    <span style={panelStyles.meta} title={formatPanelTimeTitle(idea.convertedAt)}>
                      {`converted ${formatPanelTime(idea.convertedAt, clock)}`}
                    </span>
                  ) : null}
                  {idea.tags.map((tag) => (
                    <span key={tag} style={{ ...panelStyles.meta, color: panelColors.accentStrong }}>
                      {`#${tag}`}
                    </span>
                  ))}
                </div>

                <p style={panelStyles.bodyText}>{previewText(idea.text, 420)}</p>

                {converting && onConvertIdea ? (
                  <div
                    style={panelStyles.confirmBox}
                    role="group"
                    aria-label={`Convert idea to document: ${title}`}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setConvertingId(null);
                    }}
                  >
                    <p style={{ ...panelStyles.bodyText, fontSize: "var(--vp-text-sm, 0.875rem)" }}>
                      Create a document titled “{title}” from this idea? The idea
                      moves to Converted; its full text becomes the document body.
                    </p>
                    <div style={panelStyles.row}>
                      <label
                        htmlFor={`vp-convert-type-${idea.id}`}
                        style={{ ...panelStyles.label, marginBottom: 0 }}
                      >
                        Document type
                      </label>
                      <select
                        id={`vp-convert-type-${idea.id}`}
                        style={panelStyles.select}
                        value={convertDocType}
                        disabled={anyBusy}
                        onChange={(event) =>
                          setConvertDocType(event.target.value as DocumentType)
                        }
                      >
                        {DOC_TYPE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={panelStyles.row}>
                      <PanelButton
                        variant="primary"
                        disabled={anyBusy}
                        onClick={() => convert(idea)}
                        ariaLabel={`Create document from idea: ${title}`}
                      >
                        {busy === `convert:${idea.id}` ? "Creating document…" : "Create document"}
                      </PanelButton>
                      <PanelButton
                        variant="ghost"
                        disabled={anyBusy}
                        onClick={() => setConvertingId(null)}
                      >
                        Not yet
                      </PanelButton>
                    </div>
                  </div>
                ) : sectioning && onConvertIdeaToSection ? (
                  <div
                    style={panelStyles.confirmBox}
                    role="group"
                    aria-label={`Add idea as section: ${title}`}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setSectioningId(null);
                    }}
                  >
                    <p style={{ ...panelStyles.bodyText, fontSize: "var(--vp-text-sm, 0.875rem)" }}>
                      Add “{title}” as a new section of the open document? The
                      idea moves to Converted; its full text becomes the section.
                    </p>
                    <div style={panelStyles.row}>
                      <label
                        htmlFor={`vp-section-kind-${idea.id}`}
                        style={{ ...panelStyles.label, marginBottom: 0 }}
                      >
                        Section kind
                      </label>
                      <select
                        id={`vp-section-kind-${idea.id}`}
                        style={panelStyles.select}
                        value={sectionKind}
                        disabled={anyBusy}
                        onChange={(event) =>
                          setSectionKind(event.target.value as SectionKind)
                        }
                      >
                        {sectionKindOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={panelStyles.row}>
                      <PanelButton
                        variant="primary"
                        disabled={anyBusy}
                        onClick={() => convertToSection(idea)}
                        ariaLabel={`Add as section: ${title}`}
                      >
                        {busy === `section:${idea.id}` ? "Adding section…" : "Add as section"}
                      </PanelButton>
                      <PanelButton
                        variant="ghost"
                        disabled={anyBusy}
                        onClick={() => setSectioningId(null)}
                      >
                        Not yet
                      </PanelButton>
                    </div>
                  </div>
                ) : confirmingDelete ? (
                  <div
                    style={panelStyles.confirmBox}
                    role="group"
                    aria-label={`Confirm delete of idea: ${title}`}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setConfirmDeleteId(null);
                    }}
                  >
                    <p style={{ ...panelStyles.bodyText, fontSize: "var(--vp-text-sm, 0.875rem)" }}>
                      Delete “{title}” for good? Archiving keeps it without cluttering
                      the inbox.
                    </p>
                    <div style={panelStyles.row}>
                      <PanelButton
                        variant="danger"
                        disabled={anyBusy}
                        onClick={() => deleteIdea(idea)}
                        ariaLabel={`Confirm delete of idea: ${title}`}
                      >
                        {busy === `delete:${idea.id}` ? "Deleting…" : "Delete idea"}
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
                    {idea.status === "inbox" && onConvertIdea ? (
                      <PanelButton
                        variant="primary"
                        disabled={anyBusy}
                        onClick={() => {
                          setConvertingId(idea.id);
                          setConvertDocType(defaultConvertDocType);
                          setError(null);
                          setFeedback(null);
                        }}
                        ariaLabel={`Convert idea to document: ${title}`}
                      >
                        Convert to document…
                      </PanelButton>
                    ) : null}
                    {idea.status === "inbox" && onConvertIdeaToSection ? (
                      <PanelButton
                        disabled={anyBusy}
                        onClick={() => {
                          setSectioningId(idea.id);
                          setSectionKind(defaultSectionKind);
                          setError(null);
                          setFeedback(null);
                        }}
                        ariaLabel={`Add idea as a section: ${title}`}
                      >
                        Add as section…
                      </PanelButton>
                    ) : null}
                    {idea.status === "inbox" && onArchiveIdea ? (
                      <PanelButton
                        disabled={anyBusy}
                        onClick={() => archive(idea)}
                        ariaLabel={`Archive idea: ${title}`}
                      >
                        {busy === `archive:${idea.id}` ? "Archiving…" : "Archive"}
                      </PanelButton>
                    ) : null}
                    {idea.status !== "inbox" && onReopenIdea ? (
                      <PanelButton
                        disabled={anyBusy}
                        onClick={() => reopen(idea)}
                        ariaLabel={`Move idea back to inbox: ${title}`}
                      >
                        {busy === `reopen:${idea.id}` ? "Reopening…" : "Back to inbox"}
                      </PanelButton>
                    ) : null}
                    {onDeleteIdea ? (
                      <PanelButton
                        variant="ghost"
                        disabled={anyBusy}
                        onClick={() => {
                          setConfirmDeleteId(idea.id);
                          setError(null);
                          setFeedback(null);
                        }}
                        ariaLabel={`Delete idea: ${title}`}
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
        </>
      )}
    </section>
  );
}
