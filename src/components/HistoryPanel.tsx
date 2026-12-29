// History panel (S6 phase 2 / M7): snapshot list grouped by branch,
// take-snapshot form, restore with inline confirm + diff summary, and
// branch-from. Props-driven only — the coordinator owns the snapshot
// store and the document, passes summaries/diffs in, and receives
// callbacks. No bridge import, no storage access. Omitting a callback
// hides that action (e.g. to gate private documents; pair with
// `privateDocumentWarning`). Universal across document types.
//
// Readability (wave 4): every snapshot says in plain words what it is
// (a saved copy), when it was saved (relative + exact local time, not
// a hover-only tooltip), what changed since (plain sentences first,
// the compact "+2 lines" count kept beside them), and what restoring
// does before it happens. Changed lines are grouped Was/Now so the
// reader never has to decode colour or +/- alone. Every tappable
// target in this panel is >= 48dp (the shared .vp-pad classes in
// panels.css floor every control there). Filed-pages identity: serif
// snapshot labels, mono tallies, stamps for branch state.

import { useMemo, useState, type ReactNode } from "react";
import "./panels.css";
import type { DiffSummary, PairedLineDiffs } from "../creative/diff";
import {
  formatPanelTime,
  formatPanelTimeTitle,
  groupSnapshotsByBranch,
  plural,
  privateWarningText,
  validateBranchName,
  type PanelActionResult,
  type PrivateDocumentWarning,
} from "../creative/panelLogic";
import {
  Badge,
  PanelError,
  PanelFeedback,
  PrivateDocumentWarningBanner,
  usePanelAction,
  type PanelButtonVariant,
} from "../creative/panelUi";
import { CloseIcon } from "../icons";
import {
  MAIN_BRANCH,
  type BranchSummary,
  type SnapshotSummary,
} from "../creative/snapshots";

export interface CreateSnapshotRequest {
  /** Trimmed label, omitted when the writer left it blank (store auto-numbers). */
  label?: string;
  /** Branch the snapshot belongs to ("main" unless chosen otherwise). */
  branchName: string;
}

export interface HistoryPanelProps {
  /** Snapshot summaries for one document, any order (grouped/sorted here). */
  snapshots: readonly SnapshotSummary[];
  /** Branch summaries from listBranches(); enriches groups + pickers. */
  branches?: readonly BranchSummary[];
  /**
   * Diff of each snapshot against the current document text, keyed by
   * snapshot id — i.e. store.diffAgainst(documentId, id, currentText),
   * so "+3 lines" means the current document has 3 more lines than the
   * snapshot. Shown on the row and in the restore confirm.
   */
  diffSummaries?: ReadonlyMap<string, DiffSummary>;
  /**
   * Word-level changed lines per snapshot id, i.e.
   * store.wordDiffAgainst(documentId, id, currentText). Rendered as
   * inline removed/added word runs under the snapshot row (first 3
   * pairs; the rest summarized). Omit to hide — e.g. private docs.
   */
  wordDiffs?: ReadonlyMap<string, PairedLineDiffs>;
  /** Current document title; snapshot rows flag a differing stored title. */
  documentTitle?: string;
  /** Branch the writer is currently working on, if the coordinator tracks it. */
  activeBranchName?: string;
  /**
   * True when the coordinator takes a snapshot of the current version
   * before applying a restore — the confirm then promises that safety
   * net. Default false: the confirm suggests taking one first instead.
   */
  preRestoreSnapshot?: boolean;
  onCreateSnapshot?: (request: CreateSnapshotRequest) => PanelActionResult;
  onRestoreSnapshot?: (snapshot: SnapshotSummary) => PanelActionResult;
  onBranchFromSnapshot?: (
    snapshot: SnapshotSummary,
    branchName: string,
  ) => PanelActionResult;
  onDeleteSnapshot?: (snapshot: SnapshotSummary) => PanelActionResult;
  onClose?: () => void;
  /** See PrivateDocumentWarning in creative/panelLogic. */
  privateDocumentWarning?: PrivateDocumentWarning;
  /** Disables every action (e.g. while the coordinator is saving). */
  disabled?: boolean;
  /** Clock for relative times; injectable for deterministic rendering. */
  now?: number;
  className?: string;
}

const DEFAULT_PRIVATE_WARNING =
  "This document is private. Snapshots are stored as plain text on this " +
  "device, outside the document's protection — only take snapshots here " +
  "if that trade-off is acceptable.";

type PendingAction =
  | { kind: "restore"; snapshotId: string }
  | { kind: "branch"; snapshotId: string }
  | { kind: "delete"; snapshotId: string }
  | null;

/* ---- 48dp local chrome (shared .vp-pad classes) ---- */

function HistoryButton({
  children,
  onClick,
  variant = "secondary",
  disabled = false,
  ariaLabel,
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: PanelButtonVariant;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      className={`vp-pad__btn${variant === "secondary" ? "" : ` vp-pad__btn--${variant}`}`}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function HistoryChip({
  label,
  active,
  onClick,
  ariaLabel,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      className="vp-pad__chip"
      aria-pressed={active}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

/* ---- plain-language time + change descriptions (display only) ---- */

/** Exact local date/time, shown on the card — never tooltip-only. */
function exactSavedTime(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(timestamp));
  } catch {
    return formatPanelTimeTitle(timestamp);
  }
}

/**
 * What changed since a snapshot, in plain sentences. Direction is the
 * trap in compact counts ("+2 lines" — added to what?), so spell it
 * out: added = in the current text but not the snapshot; removed =
 * in the snapshot but no longer in the current text.
 */
function plainChangeSentences(diff: DiffSummary): string[] {
  if (diff.identical) {
    return ["Your current text is exactly the same as this saved copy."];
  }
  const sentences: string[] = [];
  const lineParts: string[] = [];
  if (diff.addedLines > 0) {
    lineParts.push(
      `${plural(diff.addedLines, "line")} in your current text ${
        diff.addedLines === 1 ? "is" : "are"
      } not in this saved copy`,
    );
  }
  if (diff.removedLines > 0) {
    lineParts.push(
      `${plural(diff.removedLines, "line")} from this saved copy ${
        diff.removedLines === 1 ? "is" : "are"
      } no longer in your current text`,
    );
  }
  if (lineParts.length > 0) sentences.push(`${lineParts.join(", and ")}.`);
  const wordParts: string[] = [];
  if (diff.addedWords > 0) {
    wordParts.push(`${plural(diff.addedWords, "word")} added since`);
  }
  if (diff.removedWords > 0) {
    wordParts.push(`${plural(diff.removedWords, "word")} removed since`);
  }
  if (wordParts.length > 0) sentences.push(`${wordParts.join(", ")}.`);
  if (diff.firstChangedLine >= 0) {
    sentences.push(
      `The first difference is at line ${diff.firstChangedLine + 1} of your current text.`,
    );
  }
  if (diff.approximate) {
    sentences.push(
      "These counts are approximate because the document is large; the saved copy itself is exact.",
    );
  }
  return sentences;
}

export function HistoryPanel({
  snapshots,
  branches = [],
  diffSummaries,
  wordDiffs,
  documentTitle,
  activeBranchName,
  preRestoreSnapshot = false,
  onCreateSnapshot,
  onRestoreSnapshot,
  onBranchFromSnapshot,
  onDeleteSnapshot,
  onClose,
  privateDocumentWarning,
  disabled = false,
  now,
  className,
}: HistoryPanelProps) {
  const clock = now ?? Date.now();
  const groups = useMemo(
    () => groupSnapshotsByBranch(snapshots, branches),
    [snapshots, branches],
  );
  const branchNames = useMemo(() => groups.map((g) => g.name), [groups]);

  const [branchFilter, setBranchFilter] = useState<string | null>(null); // null = all
  const [labelDraft, setLabelDraft] = useState("");
  const [createBranch, setCreateBranch] = useState<string | null>(null); // null = default
  const [pending, setPending] = useState<PendingAction>(null);
  const [branchNameDraft, setBranchNameDraft] = useState("");
  const [branchNameError, setBranchNameError] = useState<string | null>(null);

  const warning = privateWarningText(privateDocumentWarning, DEFAULT_PRIVATE_WARNING);
  // A filter pointing at a branch that no longer exists falls back to
  // "all branches" rather than a confusing empty panel.
  const effectiveBranchFilter =
    branchFilter !== null && branchNames.includes(branchFilter) ? branchFilter : null;
  const shownGroups =
    effectiveBranchFilter === null
      ? groups
      : groups.filter((g) => g.name === effectiveBranchFilter);
  const defaultCreateBranch =
    effectiveBranchFilter ??
    (activeBranchName && branchNames.includes(activeBranchName)
      ? activeBranchName
      : MAIN_BRANCH);
  const selectedCreateBranch =
    createBranch !== null && branchNames.includes(createBranch)
      ? createBranch
      : defaultCreateBranch;
  const { busy, error, feedback, setError, setFeedback, run, anyBusy } =
    usePanelAction(disabled);

  const takeSnapshot = () => {
    if (!onCreateSnapshot) return;
    const label = labelDraft.trim();
    void run(
      "create",
      () =>
        onCreateSnapshot({
          ...(label.length > 0 ? { label } : {}),
          branchName: selectedCreateBranch,
        }),
      () => {
        setLabelDraft("");
        setFeedback(
          label.length > 0
            ? `Saved copy “${label}” taken on ${selectedCreateBranch}. You can restore it from the list below.`
            : `Snapshot taken on ${selectedCreateBranch}. You can restore it from the list below.`,
        );
      },
      "Could not take the snapshot. Try again.",
    );
  };

  const confirmRestore = (snapshot: SnapshotSummary) => {
    if (!onRestoreSnapshot) return;
    void run(
      `restore:${snapshot.id}`,
      () => onRestoreSnapshot(snapshot),
      () => {
        setPending(null);
        setFeedback(`Restored “${snapshot.label}” — your document now matches that saved copy.`);
      },
      "Could not restore that snapshot. Your current document is unchanged.",
    );
  };

  const confirmBranch = (snapshot: SnapshotSummary) => {
    if (!onBranchFromSnapshot) return;
    const validation = validateBranchName(branchNameDraft, branchNames);
    if (validation) {
      setBranchNameError(validation);
      return;
    }
    const branchName = branchNameDraft.trim();
    void run(
      `branch:${snapshot.id}`,
      () => onBranchFromSnapshot(snapshot, branchName),
      () => {
        setPending(null);
        setBranchNameDraft("");
        setBranchNameError(null);
        setFeedback(`Branch “${branchName}” created from “${snapshot.label}”. Your current document did not change.`);
      },
      "Could not create that branch. Try again.",
    );
  };

  const confirmDelete = (snapshot: SnapshotSummary) => {
    if (!onDeleteSnapshot) return;
    void run(
      `delete:${snapshot.id}`,
      () => onDeleteSnapshot(snapshot),
      () => {
        setPending(null);
        setFeedback(`Snapshot “${snapshot.label}” deleted. Your current document did not change.`);
      },
      "Could not delete that snapshot. Try again.",
    );
  };

  const openPending = (next: PendingAction) => {
    setPending(next);
    setBranchNameDraft("");
    setBranchNameError(null);
    setError(null);
    setFeedback(null);
  };

  return (
    <section aria-label="Version history" className={`vp-pad vp-pad--filed${className ? ` ${className}` : ""}`}>
      <div className="vp-pad__header">
        <div className="vp-pad__header-text">
          <h2 className="vp-pad__title">Version history</h2>
          <p className="vp-pad__subtitle">
            {documentTitle
              ? `Saved copies of “${documentTitle}”, grouped by branch. `
              : "Saved copies of this document, grouped by branch. "}
            Restoring a copy replaces your current title and text with that
            copy — you will be asked to confirm first.
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            aria-label="Close Version history"
            onClick={onClose}
            className="vp-pad__close"
          >
            <CloseIcon size={20} />
            Close
          </button>
        ) : null}
      </div>
      {warning ? <PrivateDocumentWarningBanner text={warning} /> : null}
      <PanelError message={error} />
      <PanelFeedback message={feedback} />

      {onCreateSnapshot ? (
        <div className="vp-pad__card">
          <h3 className="vp-pad__section-title">Save a copy of how it reads right now</h3>
          <p className="vp-pad__helper">
            A snapshot saves the current title and text exactly as they are.
            Taking one does not change your document — it just gives you a
            version you can come back to.
          </p>
          <div>
            <label htmlFor="vp-history-label" className="vp-pad__label">
              Name for this saved copy (optional)
            </label>
            <input
              id="vp-history-label"
              className="vp-pad__input"
              value={labelDraft}
              maxLength={120}
              placeholder="Before the rewrite…"
              disabled={anyBusy}
              onChange={(event) => setLabelDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  takeSnapshot();
                }
              }}
            />
          </div>
          <div className="vp-pad__row">
            {branchNames.length > 1 ? (
              <>
                <label htmlFor="vp-history-branch" className="vp-pad__label vp-pad__label--inline">
                  Save it on branch
                </label>
                <select
                  id="vp-history-branch"
                  className="vp-pad__select"
                  value={selectedCreateBranch}
                  disabled={anyBusy}
                  onChange={(event) => setCreateBranch(event.target.value)}
                >
                  {branchNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
            <HistoryButton
              variant="primary"
              disabled={anyBusy}
              onClick={takeSnapshot}
              ariaLabel={`Take snapshot on ${selectedCreateBranch}`}
            >
              {busy === "create" ? "Taking snapshot…" : "Take snapshot"}
            </HistoryButton>
          </div>
        </div>
      ) : null}

      {groups.length > 1 ? (
        <div className="vp-pad__stack">
          <p className="vp-pad__helper">
            A branch is a separate line of saved copies — for example, a
            different ending kept apart from your main version. Show:
          </p>
          <div className="vp-pad__row" role="group" aria-label="Show snapshots from branch">
          <HistoryChip
            label={`All branches (${snapshots.length})`}
            active={effectiveBranchFilter === null}
            onClick={() => setBranchFilter(null)}
          />
          {groups.map((group) => (
            <HistoryChip
              key={group.name}
              label={`${group.name} (${group.snapshotCount})`}
              active={effectiveBranchFilter === group.name}
              onClick={() => setBranchFilter(group.name)}
              ariaLabel={`Show only branch ${group.name}`}
            />
          ))}
          </div>
        </div>
      ) : null}

      {snapshots.length === 0 ? (
        <div className="vp-pad__empty">
          No snapshots yet — there is no saved copy to restore.
          {onCreateSnapshot
            ? " Take one before a big rewrite and you can always come back to the version you have now."
            : ""}
        </div>
      ) : (
        shownGroups.map((group) => (
          <div key={group.name} className="vp-pad__stack vp-pad__stack--lg">
            <div className="vp-pad__row">
              <h3 className="vp-pad__section-title">
                {group.name}
              </h3>
              {group.isMain ? <Badge tone="accent">Main branch</Badge> : null}
              {activeBranchName === group.name ? <Badge>Current</Badge> : null}
              <span className="vp-pad__meta">
                {`${plural(group.snapshotCount, "saved copy", "saved copies")}${
                  group.updatedAt > 0
                    ? ` · newest saved ${formatPanelTime(group.updatedAt, clock)} (${exactSavedTime(group.updatedAt)})`
                    : ""
                }`}
              </span>
              {activeBranchName === group.name ? (
                <span className="vp-pad__meta">
                  You are working on this branch now.
                </span>
              ) : null}
            </div>

            {group.snapshots.length === 0 ? (
              <div className="vp-pad__empty">No saved copies on this branch yet.</div>
            ) : (
              group.snapshots.map((snapshot) => {
                const diff = diffSummaries?.get(snapshot.id);
                const isPending = pending?.snapshotId === snapshot.id;
                return (
                  <article key={snapshot.id} className="vp-pad__card">
                    <div className="vp-pad__row vp-pad__row--baseline">
                      <strong className="vp-pad__plan-title">
                        {snapshot.label}
                      </strong>
                      {snapshot.isBranchHead ? <Badge tone="accent">Branch head</Badge> : null}
                    </div>
                    <p className="vp-pad__helper">
                      Saved{" "}
                      <time
                        dateTime={
                          snapshot.createdAt > 0
                            ? new Date(snapshot.createdAt).toISOString()
                            : undefined
                        }
                        title={formatPanelTimeTitle(snapshot.createdAt)}
                      >
                        {formatPanelTime(snapshot.createdAt, clock)}
                        {exactSavedTime(snapshot.createdAt)
                          ? ` · ${exactSavedTime(snapshot.createdAt)}`
                          : ""}
                      </time>{" "}
                      on branch “{snapshot.branchName}”
                      {snapshot.isBranchHead
                        ? " — this is the newest saved copy on that branch"
                        : ""}
                      .
                    </p>
                    <div className="vp-pad__meta">
                      <span>
                        {`This copy: ${plural(snapshot.wordCount, "word")} · ${plural(snapshot.lineCount, "line")}`}
                      </span>
                      {documentTitle && snapshot.title !== documentTitle ? (
                        <span>
                          {`Its title was “${snapshot.title}” (yours now is “${documentTitle}”)`}
                        </span>
                      ) : null}
                    </div>
                    {diff ? (
                      <div
                        role="group"
                        aria-label={`What changed since ${snapshot.label}`}
                        className="vp-pad__stack vp-pad__stack--sm"
                      >
                        <h4 className="vp-pad__section-title">
                          What changed since this snapshot
                        </h4>
                        <p className="vp-pad__helper">
                          {plainChangeSentences(diff).join(" ")}{" "}
                          <span className="vp-pad__meta">
                            {diff.identical
                              ? "Matches current text"
                              : `Current vs this: ${diff.summaryText}`}
                          </span>
                        </p>
                      </div>
                    ) : null}
                    {snapshot.note ? (
                      <p className="vp-pad__body vp-pad__body--sm vp-pad__body--muted">
                        {snapshot.note}
                      </p>
                    ) : null}
                    {wordDiffs?.get(snapshot.id)?.pairs.length ? (
                      <div
                        role="group"
                        aria-label={`Changed lines since ${snapshot.label}`}
                        className="vp-pad__stack"
                      >
                        <h4 className="vp-pad__section-title">
                          {`Changed lines — showing ${Math.min(3, wordDiffs.get(snapshot.id)!.pairs.length)} of ${
                            wordDiffs.get(snapshot.id)!.pairs.length +
                            wordDiffs.get(snapshot.id)!.truncatedPairs
                          } edited ${wordDiffs.get(snapshot.id)!.pairs.length + wordDiffs.get(snapshot.id)!.truncatedPairs === 1 ? "line" : "lines"}`}
                        </h4>
                        <p className="vp-pad__helper">
                          Each line is shown twice: <strong>Was</strong> is how
                          it reads in this saved copy (struck-through words are
                          gone now), <strong>Now</strong> is how it reads in
                          your current text (highlighted words are new).
                          Lines added or removed whole are counted above but
                          not listed here.
                        </p>
                        {wordDiffs.get(snapshot.id)!.pairs.slice(0, 3).map((pair) => (
                          <div
                            key={`${pair.aIndex}-${pair.bIndex}`}
                            className="vp-pad__diff-pair"
                          >
                            <span className="vp-pad__meta">
                              {pair.bIndex >= 0
                                ? `Line ${pair.bIndex + 1} in your current text`
                                : "Changed line"}
                            </span>
                            <p
                              className="vp-pad__body vp-pad__body--sm"
                            >
                              <strong>Was: </strong>
                              {pair.words.ops
                                .filter((op) => op.type !== "add")
                                .map((op, opIndex) =>
                                  op.type === "equal" ? (
                                    <span key={opIndex}>{op.text}</span>
                                  ) : (
                                    <del
                                      key={opIndex}
                                      className="vp-pad__del"
                                    >
                                      {op.text}
                                    </del>
                                  ),
                                )}
                            </p>
                            <p
                              className="vp-pad__body vp-pad__body--sm"
                            >
                              <strong>Now: </strong>
                              {pair.words.ops
                                .filter((op) => op.type !== "remove")
                                .map((op, opIndex) =>
                                  op.type === "equal" ? (
                                    <span key={opIndex}>{op.text}</span>
                                  ) : (
                                    <ins
                                      key={opIndex}
                                      className="vp-pad__ins"
                                    >
                                      {op.text}
                                    </ins>
                                  ),
                                )}
                            </p>
                          </div>
                        ))}
                        {wordDiffs.get(snapshot.id)!.pairs.length -
                          Math.min(3, wordDiffs.get(snapshot.id)!.pairs.length) +
                          wordDiffs.get(snapshot.id)!.truncatedPairs >
                        0 ? (
                          <span className="vp-pad__meta">
                            {`${wordDiffs.get(snapshot.id)!.pairs.length - Math.min(3, wordDiffs.get(snapshot.id)!.pairs.length) + wordDiffs.get(snapshot.id)!.truncatedPairs} more edited lines are not shown here — the counts above still cover all of them.`}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {!isPending &&
                    (onRestoreSnapshot || onBranchFromSnapshot || onDeleteSnapshot) ? (
                      <div className="vp-pad__row">
                        {onRestoreSnapshot ? (
                          <HistoryButton
                            disabled={anyBusy}
                            onClick={() => openPending({ kind: "restore", snapshotId: snapshot.id })}
                            ariaLabel={`Restore snapshot ${snapshot.label}`}
                          >
                            Restore…
                          </HistoryButton>
                        ) : null}
                        {onBranchFromSnapshot ? (
                          <HistoryButton
                            variant="ghost"
                            disabled={anyBusy}
                            onClick={() => openPending({ kind: "branch", snapshotId: snapshot.id })}
                            ariaLabel={`Branch from snapshot ${snapshot.label}`}
                          >
                            Branch from here…
                          </HistoryButton>
                        ) : null}
                        {onDeleteSnapshot ? (
                          <HistoryButton
                            variant="ghost"
                            disabled={anyBusy}
                            onClick={() => openPending({ kind: "delete", snapshotId: snapshot.id })}
                            ariaLabel={`Delete snapshot ${snapshot.label}`}
                          >
                            Delete…
                          </HistoryButton>
                        ) : null}
                      </div>
                    ) : null}
                    {!isPending && onRestoreSnapshot ? (
                      <p className="vp-pad__helper">
                        Restore makes your document match this saved copy
                        again. Nothing changes until you confirm on the next
                        step.
                      </p>
                    ) : null}

                    {isPending && pending.kind === "restore" ? (
                      <div
                        className="vp-pad__card vp-pad__card--confirm"
                        role="group"
                        aria-label={`Confirm restore of ${snapshot.label}`}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setPending(null);
                        }}
                      >
                        <h4 className="vp-pad__section-title">
                          Restore this saved copy?
                        </h4>
                        <p className="vp-pad__body vp-pad__body--sm">
                          “{snapshot.label}” was saved{" "}
                          {formatPanelTime(snapshot.createdAt, clock)}
                          {exactSavedTime(snapshot.createdAt)
                            ? ` (${exactSavedTime(snapshot.createdAt)})`
                            : ""}{" "}
                          on branch “{snapshot.branchName}”. Restoring replaces
                          your current title and text with that copy, exactly
                          as it was then.
                        </p>
                        <p className="vp-pad__body vp-pad__body--sm vp-pad__body--muted">
                          {diff
                            ? diff.identical
                              ? "Its text already matches your current text, so only the title may change."
                              : `${plainChangeSentences(diff).join(" ")} Restoring undoes all of that.`
                            : "We could not work out how this copy differs from your current text, so check the saved date above before restoring."}{" "}
                          {preRestoreSnapshot
                            ? "Before anything is replaced, your current version is saved as a new snapshot — so you can undo this restore by restoring that one."
                            : "Your current version will not be saved automatically. If you might want it back, cancel and take a snapshot of it first."}
                        </p>
                        <div className="vp-pad__row">
                          <HistoryButton
                            variant="primary"
                            disabled={anyBusy}
                            onClick={() => confirmRestore(snapshot)}
                            ariaLabel={`Confirm restore of ${snapshot.label}`}
                          >
                            {busy === `restore:${snapshot.id}` ? "Restoring…" : "Yes, restore this version"}
                          </HistoryButton>
                          <HistoryButton variant="ghost" disabled={anyBusy} onClick={() => setPending(null)}>
                            Cancel — change nothing
                          </HistoryButton>
                        </div>
                      </div>
                    ) : null}

                    {isPending && pending.kind === "branch" ? (
                      <div
                        className="vp-pad__card vp-pad__card--confirm"
                        role="group"
                        aria-label={`Branch from ${snapshot.label}`}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setPending(null);
                        }}
                      >
                        <div>
                          <label htmlFor={`vp-branch-name-${snapshot.id}`} className="vp-pad__label">
                            Name for the new branch
                          </label>
                          <input
                            id={`vp-branch-name-${snapshot.id}`}
                            className="vp-pad__input"
                            value={branchNameDraft}
                            maxLength={60}
                            placeholder="darker-ending"
                            disabled={anyBusy}
                            aria-invalid={branchNameError ? true : undefined}
                            onChange={(event) => {
                              setBranchNameDraft(event.target.value);
                              setBranchNameError(null);
                            }}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                confirmBranch(snapshot);
                              }
                            }}
                          />
                          {branchNameError ? (
                            <p role="alert" className="vp-pad__feedback vp-pad__feedback--danger vp-pad__feedback--spaced">
                              {branchNameError}
                            </p>
                          ) : (
                            <p className="vp-pad__helper">
                              A branch is a separate line of saved copies. The
                              new one starts from “{snapshot.label}” so you can
                              take that version in a different direction —
                              branch “{snapshot.branchName}” and your current
                              document stay exactly as they are.
                            </p>
                          )}
                        </div>
                        <div className="vp-pad__row">
                          <HistoryButton
                            variant="primary"
                            disabled={anyBusy}
                            onClick={() => confirmBranch(snapshot)}
                            ariaLabel={`Create branch from ${snapshot.label}`}
                          >
                            {busy === `branch:${snapshot.id}` ? "Creating branch…" : "Create branch"}
                          </HistoryButton>
                          <HistoryButton variant="ghost" disabled={anyBusy} onClick={() => setPending(null)}>
                            Cancel — change nothing
                          </HistoryButton>
                        </div>
                      </div>
                    ) : null}

                    {isPending && pending.kind === "delete" ? (
                      <div
                        className="vp-pad__card vp-pad__card--confirm"
                        role="group"
                        aria-label={`Confirm delete of ${snapshot.label}`}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setPending(null);
                        }}
                      >
                        <h4 className="vp-pad__section-title">Delete this saved copy?</h4>
                        <p className="vp-pad__body vp-pad__body--sm">
                          “{snapshot.label}” (saved{" "}
                          {formatPanelTime(snapshot.createdAt, clock)}
                          {exactSavedTime(snapshot.createdAt)
                            ? `, ${exactSavedTime(snapshot.createdAt)}`
                            : ""}
                          ) will be deleted for good — you will no longer be
                          able to restore it. Your current document is not
                          changed.
                        </p>
                        <div className="vp-pad__row">
                          <HistoryButton
                            variant="danger"
                            disabled={anyBusy}
                            onClick={() => confirmDelete(snapshot)}
                            ariaLabel={`Confirm delete of ${snapshot.label}`}
                          >
                            {busy === `delete:${snapshot.id}` ? "Deleting…" : "Yes, delete this copy"}
                          </HistoryButton>
                          <HistoryButton variant="ghost" disabled={anyBusy} onClick={() => setPending(null)}>
                            Cancel — change nothing
                          </HistoryButton>
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </div>
        ))
      )}
    </section>
  );
}
