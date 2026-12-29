// History panel (S6 phase 2 / M7): snapshot list grouped by branch,
// take-snapshot form, restore with inline confirm + diff summary, and
// branch-from. Props-driven only — the coordinator owns the snapshot
// store and the document, passes summaries/diffs in, and receives
// callbacks. No bridge import, no storage access. Omitting a callback
// hides that action (e.g. to gate private documents; pair with
// `privateDocumentWarning`). Universal across document types.

import { useMemo, useState } from "react";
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
            ? `Snapshot “${label}” taken on ${selectedCreateBranch}.`
            : `Snapshot taken on ${selectedCreateBranch}.`,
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
        setFeedback(`Restored “${snapshot.label}”.`);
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
        setFeedback(`Branch “${branchName}” created from “${snapshot.label}”.`);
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
        setFeedback(`Snapshot “${snapshot.label}” deleted.`);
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
    <section aria-label="Version history" className={className} style={panelStyles.root}>
      <PanelHeader
        title="Version history"
        subtitle={
          documentTitle
            ? `Snapshots of “${documentTitle}”, grouped by branch.`
            : "Snapshots grouped by branch. Restoring replaces the current title and text."
        }
        onClose={onClose}
      />
      {warning ? <PrivateDocumentWarningBanner text={warning} /> : null}
      <PanelError message={error} />
      <PanelFeedback message={feedback} />

      {onCreateSnapshot ? (
        <div style={panelStyles.card}>
          <div>
            <label htmlFor="vp-history-label" style={panelStyles.label}>
              New snapshot label (optional)
            </label>
            <input
              id="vp-history-label"
              style={panelStyles.input}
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
          <div style={panelStyles.row}>
            {branchNames.length > 1 ? (
              <>
                <label htmlFor="vp-history-branch" style={{ ...panelStyles.label, marginBottom: 0 }}>
                  Branch
                </label>
                <select
                  id="vp-history-branch"
                  style={panelStyles.select}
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
            <PanelButton
              variant="primary"
              disabled={anyBusy}
              onClick={takeSnapshot}
              ariaLabel={`Take snapshot on ${selectedCreateBranch}`}
            >
              {busy === "create" ? "Taking snapshot…" : "Take snapshot"}
            </PanelButton>
          </div>
        </div>
      ) : null}

      {groups.length > 1 ? (
        <div style={panelStyles.row} role="group" aria-label="Filter by branch">
          <FilterChip
            label={`All branches (${snapshots.length})`}
            active={effectiveBranchFilter === null}
            onClick={() => setBranchFilter(null)}
          />
          {groups.map((group) => (
            <FilterChip
              key={group.name}
              label={`${group.name} (${group.snapshotCount})`}
              active={effectiveBranchFilter === group.name}
              onClick={() => setBranchFilter(group.name)}
              ariaLabel={`Show only branch ${group.name}`}
            />
          ))}
        </div>
      ) : null}

      {snapshots.length === 0 ? (
        <div style={panelStyles.empty}>
          No snapshots yet.
          {onCreateSnapshot
            ? " Take one before a big rewrite and you can always come back to this version."
            : ""}
        </div>
      ) : (
        shownGroups.map((group) => (
          <div key={group.name} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ ...panelStyles.row, gap: 8 }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: "var(--vp-text-base, 1rem)",
                  fontWeight: 650,
                }}
              >
                {group.name}
              </h3>
              {group.isMain ? <Badge tone="accent">Main branch</Badge> : null}
              {activeBranchName === group.name ? <Badge>Current</Badge> : null}
              <span style={panelStyles.meta}>
                {`${plural(group.snapshotCount, "snapshot")}${
                  group.updatedAt > 0
                    ? ` · updated ${formatPanelTime(group.updatedAt, clock)}`
                    : ""
                }`}
              </span>
            </div>

            {group.snapshots.length === 0 ? (
              <div style={panelStyles.empty}>No snapshots on this branch yet.</div>
            ) : (
              group.snapshots.map((snapshot) => {
                const diff = diffSummaries?.get(snapshot.id);
                const isPending = pending?.snapshotId === snapshot.id;
                return (
                  <article key={snapshot.id} style={panelStyles.card}>
                    <div style={{ ...panelStyles.row, alignItems: "baseline" }}>
                      <strong style={{ fontSize: "var(--vp-text-base, 1rem)", overflowWrap: "anywhere" }}>
                        {snapshot.label}
                      </strong>
                      {snapshot.isBranchHead ? <Badge tone="accent">Branch head</Badge> : null}
                      <span
                        style={panelStyles.meta}
                        title={formatPanelTimeTitle(snapshot.createdAt)}
                      >
                        {formatPanelTime(snapshot.createdAt, clock)}
                      </span>
                    </div>
                    <div style={panelStyles.meta}>
                      <span>{plural(snapshot.wordCount, "word")}</span>
                      <span>{plural(snapshot.lineCount, "line")}</span>
                      {diff ? (
                        <span>
                          {diff.identical
                            ? "Matches current text"
                            : `Current vs this: ${diff.summaryText}`}
                        </span>
                      ) : null}
                      {documentTitle && snapshot.title !== documentTitle ? (
                        <span>{`Title then: “${snapshot.title}”`}</span>
                      ) : null}
                    </div>
                    {snapshot.note ? (
                      <p style={{ ...panelStyles.bodyText, color: panelColors.muted, fontSize: "var(--vp-text-sm, 0.875rem)" }}>
                        {snapshot.note}
                      </p>
                    ) : null}
                    {wordDiffs?.get(snapshot.id)?.pairs.length ? (
                      <div
                        aria-label={`Word changes since ${snapshot.label}`}
                        style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}
                      >
                        {wordDiffs.get(snapshot.id)!.pairs.slice(0, 3).map((pair) => (
                          <p
                            key={`${pair.aIndex}-${pair.bIndex}`}
                            style={{
                              ...panelStyles.bodyText,
                              fontSize: "var(--vp-text-sm, 0.875rem)",
                              overflowWrap: "anywhere",
                            }}
                          >
                            <span style={{ color: panelColors.faint }}>
                              {`L${pair.bIndex + 1}: `}
                            </span>
                            {pair.words.ops.map((op, opIndex) =>
                              op.type === "equal" ? (
                                <span key={opIndex}>{op.text}</span>
                              ) : op.type === "remove" ? (
                                <del
                                  key={opIndex}
                                  style={{
                                    color: panelColors.danger,
                                    background: panelColors.dangerSoft,
                                    textDecoration: "line-through",
                                  }}
                                >
                                  {op.text}
                                </del>
                              ) : (
                                <ins
                                  key={opIndex}
                                  style={{
                                    color: panelColors.success,
                                    textDecoration: "none",
                                  }}
                                >
                                  {op.text}
                                </ins>
                              ),
                            )}
                          </p>
                        ))}
                        {wordDiffs.get(snapshot.id)!.pairs.length > 3 ||
                        wordDiffs.get(snapshot.id)!.truncatedPairs > 0 ? (
                          <span style={panelStyles.meta}>
                            {`+${wordDiffs.get(snapshot.id)!.pairs.length - 3 + wordDiffs.get(snapshot.id)!.truncatedPairs} more changed lines`}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {!isPending &&
                    (onRestoreSnapshot || onBranchFromSnapshot || onDeleteSnapshot) ? (
                      <div style={panelStyles.row}>
                        {onRestoreSnapshot ? (
                          <PanelButton
                            disabled={anyBusy}
                            onClick={() => openPending({ kind: "restore", snapshotId: snapshot.id })}
                            ariaLabel={`Restore snapshot ${snapshot.label}`}
                          >
                            Restore…
                          </PanelButton>
                        ) : null}
                        {onBranchFromSnapshot ? (
                          <PanelButton
                            variant="ghost"
                            disabled={anyBusy}
                            onClick={() => openPending({ kind: "branch", snapshotId: snapshot.id })}
                            ariaLabel={`Branch from snapshot ${snapshot.label}`}
                          >
                            Branch from here…
                          </PanelButton>
                        ) : null}
                        {onDeleteSnapshot ? (
                          <PanelButton
                            variant="ghost"
                            disabled={anyBusy}
                            onClick={() => openPending({ kind: "delete", snapshotId: snapshot.id })}
                            ariaLabel={`Delete snapshot ${snapshot.label}`}
                          >
                            Delete…
                          </PanelButton>
                        ) : null}
                      </div>
                    ) : null}

                    {isPending && pending.kind === "restore" ? (
                      <div
                        style={panelStyles.confirmBox}
                        role="group"
                        aria-label={`Confirm restore of ${snapshot.label}`}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setPending(null);
                        }}
                      >
                        <p style={{ ...panelStyles.bodyText, fontSize: "var(--vp-text-sm, 0.875rem)" }}>
                          Restore “{snapshot.label}” ({snapshot.branchName})? This replaces
                          the current title and text with that snapshot.
                        </p>
                        <p style={{ ...panelStyles.bodyText, fontSize: "var(--vp-text-sm, 0.875rem)", color: panelColors.muted }}>
                          {diff
                            ? diff.identical
                              ? "Its text matches your current text, so only the title may change."
                              : `Compared with this snapshot, your current document is: ${diff.summaryText}. Restoring undoes that difference.`
                            : "Change summary unavailable for this snapshot."}{" "}
                          {preRestoreSnapshot
                            ? "A snapshot of the current version will be taken first, so this is reversible."
                            : "Consider taking a snapshot of the current version first if you might want it back."}
                        </p>
                        <div style={panelStyles.row}>
                          <PanelButton
                            variant="primary"
                            disabled={anyBusy}
                            onClick={() => confirmRestore(snapshot)}
                            ariaLabel={`Confirm restore of ${snapshot.label}`}
                          >
                            {busy === `restore:${snapshot.id}` ? "Restoring…" : "Restore this version"}
                          </PanelButton>
                          <PanelButton variant="ghost" disabled={anyBusy} onClick={() => setPending(null)}>
                            Cancel
                          </PanelButton>
                        </div>
                      </div>
                    ) : null}

                    {isPending && pending.kind === "branch" ? (
                      <div
                        style={panelStyles.confirmBox}
                        role="group"
                        aria-label={`Branch from ${snapshot.label}`}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setPending(null);
                        }}
                      >
                        <div>
                          <label htmlFor={`vp-branch-name-${snapshot.id}`} style={panelStyles.label}>
                            New branch name
                          </label>
                          <input
                            id={`vp-branch-name-${snapshot.id}`}
                            style={panelStyles.input}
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
                            <p role="alert" style={{ ...panelStyles.feedback, color: panelColors.danger, marginTop: 6 }}>
                              {branchNameError}
                            </p>
                          ) : (
                            <p style={{ ...panelStyles.subtitle, marginTop: 6 }}>
                              Starts from “{snapshot.label}” without changing {snapshot.branchName}.
                            </p>
                          )}
                        </div>
                        <div style={panelStyles.row}>
                          <PanelButton
                            variant="primary"
                            disabled={anyBusy}
                            onClick={() => confirmBranch(snapshot)}
                            ariaLabel={`Create branch from ${snapshot.label}`}
                          >
                            {busy === `branch:${snapshot.id}` ? "Creating branch…" : "Create branch"}
                          </PanelButton>
                          <PanelButton variant="ghost" disabled={anyBusy} onClick={() => setPending(null)}>
                            Cancel
                          </PanelButton>
                        </div>
                      </div>
                    ) : null}

                    {isPending && pending.kind === "delete" ? (
                      <div
                        style={panelStyles.confirmBox}
                        role="group"
                        aria-label={`Confirm delete of ${snapshot.label}`}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setPending(null);
                        }}
                      >
                        <p style={{ ...panelStyles.bodyText, fontSize: "var(--vp-text-sm, 0.875rem)" }}>
                          Delete snapshot “{snapshot.label}”? This cannot be undone; the
                          document itself is not changed.
                        </p>
                        <div style={panelStyles.row}>
                          <PanelButton
                            variant="danger"
                            disabled={anyBusy}
                            onClick={() => confirmDelete(snapshot)}
                            ariaLabel={`Confirm delete of ${snapshot.label}`}
                          >
                            {busy === `delete:${snapshot.id}` ? "Deleting…" : "Delete snapshot"}
                          </PanelButton>
                          <PanelButton variant="ghost" disabled={anyBusy} onClick={() => setPending(null)}>
                            Cancel
                          </PanelButton>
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
