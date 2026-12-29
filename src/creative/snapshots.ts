// Snapshots + version branching (M7), universal across document types.
//
// A snapshot is an immutable copy of a document's title/bodyJson/
// bodyText at a moment, stored in localStorage under a key derived
// from the document id. Branching: every snapshot belongs to a named
// branch ("main" by default) and records its parent snapshot, so
// "branch from" forks a new named line from any older version without
// touching the original. Restore is a pure read: it returns the
// payload for the coordinator to apply through the normal save path
// (bridge saveDocument), so this module never edits documents itself.
//
// Retention: at most `maxPerDocument` snapshots per document (default
// 50). When the cap is hit the oldest snapshots are pruned first, but
// the newest snapshot of each branch (its head) is never pruned, so a
// branch can never lose its tip to housekeeping.

import type { DocumentType } from "../contract";
import {
  CreativeError,
  countWords,
  creativeKey,
  defaultIdGen,
  defaultStore,
  readItems,
  requireNonEmpty,
  requireString,
  splitLines,
  writeItems,
  type KeyValueStore,
  type StoreOptions,
} from "./core";
import {
  diffSummary,
  pairedLineWordDiffs,
  type DiffSummary,
  type PairedLineDiffs,
} from "./diff";

export const MAIN_BRANCH = "main";
export const DEFAULT_MAX_SNAPSHOTS_PER_DOCUMENT = 50;
/** Matches the bridge text ceiling (contract: text max 2,000,000 chars). */
export const MAX_SNAPSHOT_TEXT_CHARS = 2_000_000;

export interface Snapshot {
  id: string;
  documentId: string;
  /** Writer-facing label, e.g. "Before the rewrite". */
  label: string;
  note?: string;
  createdAt: number;
  /** Snapshot this one was taken/branched from; null for a root. */
  parentId: string | null;
  branchName: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType?: DocumentType;
  wordCount: number;
  lineCount: number;
}

export interface SnapshotSummary {
  id: string;
  documentId: string;
  label: string;
  note?: string;
  createdAt: number;
  parentId: string | null;
  branchName: string;
  title: string;
  docType?: DocumentType;
  wordCount: number;
  lineCount: number;
  /** True when this is the newest snapshot on its branch. */
  isBranchHead: boolean;
}

export interface BranchSummary {
  name: string;
  headId: string;
  snapshotCount: number;
  updatedAt: number;
}

export interface CreateSnapshotInput {
  documentId: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType?: DocumentType;
  label?: string;
  note?: string;
  branchName?: string;
  parentId?: string | null;
}

export interface RestorePayload {
  snapshotId: string;
  documentId: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType?: DocumentType;
}

export interface SnapshotStoreOptions extends StoreOptions {
  maxPerDocument?: number;
}

export interface SnapshotStore {
  create(input: CreateSnapshotInput): Snapshot;
  /** Newest first. Optionally restrict to one branch. */
  list(documentId: string, branchName?: string): SnapshotSummary[];
  get(documentId: string, snapshotId: string): Snapshot;
  /** Fork a new branch whose first snapshot copies the source content. */
  branchFrom(
    documentId: string,
    snapshotId: string,
    branchName: string,
    label?: string,
  ): Snapshot;
  listBranches(documentId: string): BranchSummary[];
  /** Payload for the coordinator to save back into the document. */
  restore(documentId: string, snapshotId: string): RestorePayload;
  remove(documentId: string, snapshotId: string): boolean;
  /** Diff of a snapshot against supplied current text (snapshot = before). */
  diffAgainst(documentId: string, snapshotId: string, currentBodyText: string): DiffSummary;
  /** Diff between two snapshots of the same document (a = before, b = after). */
  diffBetween(documentId: string, aId: string, bId: string): DiffSummary;
  /**
   * Word-level changed-line pairs of a snapshot against supplied
   * current text (snapshot = before), for HistoryPanel's inline
   * word diff. Same plaintext posture as diffAgainst: coordinator
   * gates private documents.
   */
  wordDiffAgainst(
    documentId: string,
    snapshotId: string,
    currentBodyText: string,
    options?: { maxPairs?: number },
  ): PairedLineDiffs;
}

function toSummary(snapshot: Snapshot, headIds: Set<string>): SnapshotSummary {
  const { bodyJson: _bodyJson, bodyText: _bodyText, ...rest } = snapshot;
  return { ...rest, isBranchHead: headIds.has(snapshot.id) };
}

function branchHeadIds(snapshots: Snapshot[]): Set<string> {
  const heads = new Map<string, Snapshot>();
  for (const s of snapshots) {
    const current = heads.get(s.branchName);
    if (!current || s.createdAt >= current.createdAt) heads.set(s.branchName, s);
  }
  return new Set([...heads.values()].map((s) => s.id));
}

export function createSnapshotStore(options: SnapshotStoreOptions = {}): SnapshotStore {
  const store: KeyValueStore = options.store ?? defaultStore();
  const now = options.now ?? Date.now;
  const idGen = options.idGen ?? defaultIdGen;
  const maxPerDocument = Math.max(
    1,
    Math.floor(options.maxPerDocument ?? DEFAULT_MAX_SNAPSHOTS_PER_DOCUMENT),
  );

  const keyFor = (documentId: string) => creativeKey("snapshots", documentId);

  function load(documentId: string): Snapshot[] {
    requireNonEmpty(documentId, "documentId");
    return readItems<Snapshot>(store, keyFor(documentId)).filter(
      (s) => s && typeof s.id === "string" && s.documentId === documentId,
    );
  }

  function save(documentId: string, snapshots: Snapshot[]): void {
    writeItems(store, keyFor(documentId), snapshots);
  }

  function find(documentId: string, snapshotId: string): Snapshot {
    const snapshot = load(documentId).find((s) => s.id === snapshotId);
    if (!snapshot) {
      throw new CreativeError("NOT_FOUND", `No snapshot ${snapshotId} for this document.`);
    }
    return snapshot;
  }

  function prune(snapshots: Snapshot[]): Snapshot[] {
    if (snapshots.length <= maxPerDocument) return snapshots;
    const heads = branchHeadIds(snapshots);
    const sorted = [...snapshots].sort((x, y) => x.createdAt - y.createdAt);
    const kept: Snapshot[] = [];
    let toDrop = snapshots.length - maxPerDocument;
    for (const s of sorted) {
      if (toDrop > 0 && !heads.has(s.id)) {
        toDrop -= 1;
        continue;
      }
      kept.push(s);
    }
    return kept;
  }

  function insert(documentId: string, snapshot: Snapshot): Snapshot {
    const snapshots = prune([...load(documentId), snapshot]);
    save(documentId, snapshots);
    return snapshot;
  }

  function buildSnapshot(
    input: CreateSnapshotInput,
    branchName: string,
    parentId: string | null,
    label: string,
  ): Snapshot {
    const bodyText = requireString(input.bodyText, "bodyText");
    const bodyJson = requireString(input.bodyJson, "bodyJson");
    if (bodyText.length > MAX_SNAPSHOT_TEXT_CHARS || bodyJson.length > MAX_SNAPSHOT_TEXT_CHARS) {
      throw new CreativeError(
        "TOO_LARGE",
        `Snapshot text exceeds ${MAX_SNAPSHOT_TEXT_CHARS} characters.`,
      );
    }
    const snapshot: Snapshot = {
      id: idGen(),
      documentId: input.documentId,
      label,
      createdAt: now(),
      parentId,
      branchName,
      title: requireString(input.title, "title").slice(0, 500),
      bodyJson,
      bodyText,
      wordCount: countWords(bodyText),
      lineCount: splitLines(bodyText).length,
    };
    if (input.note !== undefined && input.note.trim().length > 0) {
      snapshot.note = input.note.trim().slice(0, 1000);
    }
    if (input.docType !== undefined) snapshot.docType = input.docType;
    return snapshot;
  }

  return {
    create(input) {
      requireNonEmpty(input.documentId, "documentId");
      const existing = load(input.documentId);
      const branchName =
        input.branchName !== undefined && input.branchName.trim().length > 0
          ? input.branchName.trim().slice(0, 60)
          : MAIN_BRANCH;
      // Default parent: the current head of the target branch, so a
      // plain "take snapshot" chains onto the branch's history.
      let parentId: string | null;
      if (input.parentId !== undefined) {
        parentId = input.parentId;
        if (parentId !== null && !existing.some((s) => s.id === parentId)) {
          throw new CreativeError("NOT_FOUND", `Parent snapshot ${parentId} not found.`);
        }
      } else {
        const heads = existing
          .filter((s) => s.branchName === branchName)
          .sort((x, y) => y.createdAt - x.createdAt);
        parentId = heads.length > 0 ? heads[0].id : null;
      }
      // Default label numbers keep climbing even after pruning: take
      // the highest existing "Snapshot N" and add one.
      const highestNumbered = existing.reduce((max, s) => {
        const match = /^Snapshot (\d+)$/.exec(s.label);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 0);
      const label =
        input.label !== undefined && input.label.trim().length > 0
          ? input.label.trim().slice(0, 120)
          : `Snapshot ${highestNumbered + 1}`;
      return insert(input.documentId, buildSnapshot(input, branchName, parentId, label));
    },

    list(documentId, branchName) {
      const snapshots = load(documentId);
      const heads = branchHeadIds(snapshots);
      return snapshots
        .filter((s) => branchName === undefined || s.branchName === branchName)
        .sort((x, y) => y.createdAt - x.createdAt)
        .map((s) => toSummary(s, heads));
    },

    get(documentId, snapshotId) {
      return find(documentId, snapshotId);
    },

    branchFrom(documentId, snapshotId, branchName, label) {
      const name = requireNonEmpty(branchName, "branchName").slice(0, 60);
      const source = find(documentId, snapshotId);
      const existing = load(documentId);
      if (existing.some((s) => s.branchName === name)) {
        throw new CreativeError(
          "VALIDATION",
          `Branch "${name}" already exists for this document.`,
        );
      }
      const snapshot = buildSnapshot(
        {
          documentId,
          title: source.title,
          bodyJson: source.bodyJson,
          bodyText: source.bodyText,
          docType: source.docType,
          note: `Branched from "${source.label}" (${source.branchName})`,
        },
        name,
        source.id,
        label !== undefined && label.trim().length > 0
          ? label.trim().slice(0, 120)
          : `Branch: ${name}`,
      );
      return insert(documentId, snapshot);
    },

    listBranches(documentId) {
      const snapshots = load(documentId);
      const byName = new Map<string, BranchSummary>();
      for (const s of snapshots) {
        const current = byName.get(s.branchName);
        if (!current) {
          byName.set(s.branchName, {
            name: s.branchName,
            headId: s.id,
            snapshotCount: 1,
            updatedAt: s.createdAt,
          });
        } else {
          current.snapshotCount += 1;
          if (s.createdAt >= current.updatedAt) {
            current.headId = s.id;
            current.updatedAt = s.createdAt;
          }
        }
      }
      return [...byName.values()].sort((x, y) => y.updatedAt - x.updatedAt);
    },

    restore(documentId, snapshotId) {
      const s = find(documentId, snapshotId);
      const payload: RestorePayload = {
        snapshotId: s.id,
        documentId: s.documentId,
        title: s.title,
        bodyJson: s.bodyJson,
        bodyText: s.bodyText,
      };
      if (s.docType !== undefined) payload.docType = s.docType;
      return payload;
    },

    remove(documentId, snapshotId) {
      const snapshots = load(documentId);
      const next = snapshots.filter((s) => s.id !== snapshotId);
      if (next.length === snapshots.length) return false;
      save(documentId, next);
      return true;
    },

    diffAgainst(documentId, snapshotId, currentBodyText) {
      const s = find(documentId, snapshotId);
      return diffSummary(s.bodyText, requireString(currentBodyText, "currentBodyText"));
    },

    diffBetween(documentId, aId, bId) {
      const a = find(documentId, aId);
      const b = find(documentId, bId);
      return diffSummary(a.bodyText, b.bodyText);
    },

    wordDiffAgainst(documentId, snapshotId, currentBodyText, wordOptions) {
      const s = find(documentId, snapshotId);
      return pairedLineWordDiffs(
        s.bodyText,
        requireString(currentBodyText, "currentBodyText"),
        wordOptions,
      );
    },
  };
}
