// Creative clipboard (M7): a writer's stash of saved bars, phrases,
// and paragraphs, universal across document types. Clips carry tags
// and their source document, are searchable by text + tags, and hand
// back insert-ready text for the editor. Persisted in localStorage
// (one global list — clips are meant to travel between documents).

import {
  CreativeError,
  countWords,
  creativeKey,
  defaultIdGen,
  defaultStore,
  normalizeTags,
  readItems,
  requireNonEmpty,
  splitLines,
  writeItems,
  type KeyValueStore,
  type StoreOptions,
} from "./core";

export type ClipKind = "bar" | "phrase" | "paragraph";

export interface Clip {
  id: string;
  text: string;
  kind: ClipKind;
  tags: string[];
  sourceDocumentId?: string;
  sourceTitle?: string;
  createdAt: number;
  useCount: number;
  lastUsedAt?: number;
}

export interface AddClipInput {
  text: string;
  kind?: ClipKind;
  tags?: string[];
  sourceDocumentId?: string;
  sourceTitle?: string;
}

export interface ClipSearchOptions {
  /** All of these tags must be present (normalized before matching). */
  tags?: string[];
  kind?: ClipKind;
  limit?: number;
}

export const MAX_CLIPS = 500;
export const MAX_CLIP_CHARS = 20_000;

/**
 * Heuristic kind for captured text: multi-line or long text is a
 * paragraph; a single line with a bar's weight (>= 5 words) is a bar;
 * anything shorter is a phrase. Callers can always override.
 */
export function classifyClip(text: string): ClipKind {
  const trimmed = text.trim();
  const lines = splitLines(trimmed).filter((l) => l.trim().length > 0);
  if (lines.length > 1 || trimmed.length > 280) return "paragraph";
  return countWords(trimmed) >= 5 ? "bar" : "phrase";
}

/**
 * Insert-ready form: outer blank lines removed, trailing spaces on
 * each line stripped, internal line breaks preserved exactly.
 */
export function insertTextFor(clip: Pick<Clip, "text">): string {
  return clip.text
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/^\n+/, "")
    .replace(/\n+$/, "");
}

export interface ClipboardStore {
  add(input: AddClipInput): Clip;
  /** Most recently used first, then newest. */
  list(): Clip[];
  search(query: string, options?: ClipSearchOptions): Clip[];
  get(clipId: string): Clip;
  updateTags(clipId: string, tags: string[]): Clip;
  remove(clipId: string): boolean;
  /** Record an insertion and return the insert-ready text. */
  use(clipId: string): string;
  /** All tags in use with counts, most used first. */
  tagCounts(): { tag: string; count: number }[];
}

export function createClipboardStore(options: StoreOptions = {}): ClipboardStore {
  const store: KeyValueStore = options.store ?? defaultStore();
  const now = options.now ?? Date.now;
  const idGen = options.idGen ?? defaultIdGen;
  const key = creativeKey("clipboard");

  const load = (): Clip[] =>
    readItems<Clip>(store, key).filter((c) => c && typeof c.id === "string");
  const save = (clips: Clip[]): void => writeItems(store, key, clips);

  function find(clips: Clip[], clipId: string): Clip {
    const clip = clips.find((c) => c.id === clipId);
    if (!clip) throw new CreativeError("NOT_FOUND", `No clip ${clipId}.`);
    return clip;
  }

  function sorted(clips: Clip[]): Clip[] {
    return [...clips].sort((x, y) => {
      const xUsed = x.lastUsedAt ?? 0;
      const yUsed = y.lastUsedAt ?? 0;
      if (yUsed !== xUsed) return yUsed - xUsed;
      return y.createdAt - x.createdAt;
    });
  }

  return {
    add(input) {
      const text = requireNonEmpty(input.text, "text");
      if (text.length > MAX_CLIP_CHARS) {
        throw new CreativeError("TOO_LARGE", `Clip exceeds ${MAX_CLIP_CHARS} characters.`);
      }
      const clip: Clip = {
        id: idGen(),
        text,
        kind: input.kind ?? classifyClip(text),
        tags: normalizeTags(input.tags),
        createdAt: now(),
        useCount: 0,
      };
      if (input.sourceDocumentId !== undefined) clip.sourceDocumentId = input.sourceDocumentId;
      if (input.sourceTitle !== undefined) clip.sourceTitle = input.sourceTitle.slice(0, 500);
      const clips = load();
      clips.push(clip);
      // Cap: drop least-recently-used/oldest beyond the limit.
      const kept = sorted(clips).slice(0, MAX_CLIPS);
      save(kept);
      return clip;
    },

    list() {
      return sorted(load());
    },

    search(query, searchOptions = {}) {
      const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
      const requiredTags = normalizeTags(searchOptions.tags);
      const limit = Math.max(1, Math.floor(searchOptions.limit ?? 100));
      return sorted(load())
        .filter((clip) => {
          if (searchOptions.kind !== undefined && clip.kind !== searchOptions.kind) return false;
          if (!requiredTags.every((t) => clip.tags.includes(t))) return false;
          if (tokens.length === 0) return true;
          const haystack = `${clip.text.toLowerCase()} ${clip.tags.join(" ")}`;
          return tokens.every((token) => haystack.includes(token));
        })
        .slice(0, limit);
    },

    get(clipId) {
      return find(load(), clipId);
    },

    updateTags(clipId, tags) {
      const clips = load();
      const clip = find(clips, clipId);
      clip.tags = normalizeTags(tags);
      save(clips);
      return clip;
    },

    remove(clipId) {
      const clips = load();
      const next = clips.filter((c) => c.id !== clipId);
      if (next.length === clips.length) return false;
      save(next);
      return true;
    },

    use(clipId) {
      const clips = load();
      const clip = find(clips, clipId);
      clip.useCount += 1;
      clip.lastUsedAt = now();
      save(clips);
      return insertTextFor(clip);
    },

    tagCounts() {
      const counts = new Map<string, number>();
      for (const clip of load()) {
        for (const tag of clip.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
      return [...counts.entries()]
        .map(([tag, count]) => ({ tag, count }))
        .sort((x, y) => y.count - x.count || x.tag.localeCompare(y.tag));
    },
  };
}
