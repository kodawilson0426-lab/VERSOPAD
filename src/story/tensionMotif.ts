// VersoPad wave3 lane3 — tension arc + motif tracker.
//
// Pure models only: no storage, no DOM, no App/screen wiring. The
// coordinator persists tags/motifs and owns undo; views render these
// derivations. This module is deliberately standalone (no imports) so
// it can be wired into src/story/index.ts by the coordinator.
//
// Two descriptive tools, in the same spirit as the structure lenses
// (lenses.ts): the writer's own numbers and words are reported back,
// never graded.
//
// 1. Tension arc. Tension is WRITER-TAGGED per section on a 0–10
//    scale. It is never inferred from text, sentiment, or word choice
//    — an untagged section stays untagged (null), and every summary
//    says how much of the document the arc actually covers. Shape
//    names ("rising", "peak", "oscillating", …) describe the tagged
//    points only; none of them is presented as better than another.
//
// 2. Motif tracker. A motif is a writer-named recurring element with
//    one or more surface forms (phrases/variants). Occurrences are
//    found by whole-word/phrase matching across section texts in
//    document order, with longest-form-wins overlap handling and
//    exact-span ambiguity reported rather than auto-resolved (the
//    same rules as codex mention indexing). A "return" is an
//    occurrence after the motif has been absent for a configurable
//    number of sections — the classic plant-and-return pattern,
//    reported as evidence, not judged.
//
// PRIVACY: same limit as codex.ts — callers must not index or store
// motif data for locked private documents.

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const cleanText = (raw: unknown, cap: number): string =>
  typeof raw === "string"
    ? raw.replace(/\s+/g, " ").trim().slice(0, cap)
    : "";

const cleanId = (raw: unknown): string =>
  typeof raw === "string" ? raw.trim().slice(0, 200) : "";

const round1 = (n: number): number => Math.round(n * 10) / 10;
const round2 = (n: number): number => Math.round(n * 100) / 100;

/** A section in document order. `title` is only used in summaries. */
export interface SectionRef {
  id: string;
  title?: string;
}

const sectionLabel = (sections: readonly SectionRef[], id: string): string => {
  const found = sections.find((s) => s.id === id);
  return found?.title?.trim() ? found.title.trim() : id;
};

/** Position of index i in a list of n as 0..1 (single item = 0). */
const positionOf = (index: number, count: number): number =>
  count <= 1 ? 0 : round2(index / (count - 1));

/* ------------------------------------------------------------------ */
/* Tension tags (writer-tagged, 0–10)                                  */
/* ------------------------------------------------------------------ */

export const TENSION_MIN = 0;
export const TENSION_MAX = 10;
/** Step changes smaller than this count as "level" for shape naming. */
export const TENSION_FLAT_EPSILON = 0.5;

export interface TensionTag {
  sectionId: string;
  /** Writer-tagged tension, 0 (still) to 10 (maximum), 1 decimal. */
  tension: number;
  /** Optional writer note ("the letter arrives", "false calm"). */
  note: string;
}

/** Clamp a finite number onto the 0–10 scale at 1-decimal precision.
 *  Returns null for non-numbers / NaN / infinities. */
export function clampTension(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return round1(Math.min(TENSION_MAX, Math.max(TENSION_MIN, raw)));
}

/** Sanitize untrusted data. Null = unusable (no section, no number). */
export function sanitizeTensionTag(raw: unknown): TensionTag | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const sectionId = cleanId(r.sectionId);
  const tension = clampTension(r.tension);
  if (!sectionId || tension === null) return null;
  return { sectionId, tension, note: cleanText(r.note, 280) };
}

/** Sanitize a list; when a section is tagged twice the later tag wins
 *  (it is the more recent edit). Order follows first appearance. */
export function sanitizeTensionTags(raw: unknown): TensionTag[] {
  if (!Array.isArray(raw)) return [];
  const bySection = new Map<string, TensionTag>();
  for (const item of raw) {
    const tag = sanitizeTensionTag(item);
    if (tag) bySection.set(tag.sectionId, tag);
  }
  return [...bySection.values()];
}

export interface TensionEditResult {
  ok: boolean;
  tags: TensionTag[];
  reason?: "invalid-section" | "invalid-tension";
}

/** Set (or, with value === null, clear) one section's tag. Pure.
 *  Out-of-range numbers clamp onto the scale, as a slider would. */
export function setTension(
  tags: readonly TensionTag[],
  sectionId: string,
  value: number | null,
  note?: string,
): TensionEditResult {
  const id = cleanId(sectionId);
  if (!id) return { ok: false, tags: [...tags], reason: "invalid-section" };
  const rest = tags.filter((t) => t.sectionId !== id);
  if (value === null) return { ok: true, tags: rest };
  const tension = clampTension(value);
  if (tension === null) {
    return { ok: false, tags: [...tags], reason: "invalid-tension" };
  }
  const previous = tags.find((t) => t.sectionId === id);
  return {
    ok: true,
    tags: [...rest, {
      sectionId: id,
      tension,
      note: note === undefined ? (previous?.note ?? "") : cleanText(note, 280),
    }],
  };
}

/** The writer's tag for a section, or null when untagged. */
export function tensionFor(
  tags: readonly TensionTag[],
  sectionId: string,
): number | null {
  return tags.find((t) => t.sectionId === sectionId)?.tension ?? null;
}

/** Drop tags whose section no longer exists; reports the count. */
export function pruneTensionTags(
  tags: readonly TensionTag[],
  sectionIds: readonly string[],
): { tags: TensionTag[]; pruned: number } {
  const known = new Set(sectionIds);
  const kept = tags.filter((t) => known.has(t.sectionId));
  return { tags: kept, pruned: tags.length - kept.length };
}

/* ------------------------------------------------------------------ */
/* Tension arc shapes (descriptive catalog)                            */
/* ------------------------------------------------------------------ */

export type TensionShapeId =
  | "untagged"
  | "single-point"
  | "level"
  | "rising"
  | "falling"
  | "peak"
  | "valley"
  | "oscillating";

export interface TensionShape {
  id: TensionShapeId;
  name: string;
  /** What the tagged points do — description, not advice. */
  description: string;
}

/** Every shape a tagged arc can take. No shape ranks above another;
 *  a level arc suits some pieces exactly as a peak suits others. */
export const TENSION_SHAPES: readonly TensionShape[] = [
  { id: "untagged", name: "Untagged",
    description: "No section carries a tension tag yet, so there is no arc to describe." },
  { id: "single-point", name: "Single point",
    description: "One tagged section. A level, not yet a shape — direction needs at least two points." },
  { id: "level", name: "Level",
    description: "Tagged tension stays within half a point from step to step: a sustained register rather than a climb or release." },
  { id: "rising", name: "Rising",
    description: "Tagged tension climbs overall without a sustained fall — pressure accumulates toward the end." },
  { id: "falling", name: "Falling",
    description: "Tagged tension eases overall without a sustained climb — the piece opens hot and cools, or resolves early and dwells in the aftermath." },
  { id: "peak", name: "Peak (arch)",
    description: "Tagged tension climbs to an interior high point, then comes down — rise, crest, and release inside the piece." },
  { id: "valley", name: "Valley",
    description: "Tagged tension dips in the middle and recovers — a quiet or low stretch framed by higher pressure on both sides." },
  { id: "oscillating", name: "Oscillating",
    description: "Tagged tension alternates direction several times — waves of pressure and release rather than one climb." },
];

export function tensionShapeById(id: string): TensionShape | null {
  return TENSION_SHAPES.find((s) => s.id === id) ?? null;
}

/** Name the shape of tagged values in document order. Steps smaller
 *  than TENSION_FLAT_EPSILON are treated as level, so small wobble on
 *  a climb still reads as rising. */
export function classifyTensionShape(values: readonly number[]): TensionShapeId {
  if (values.length === 0) return "untagged";
  if (values.length === 1) return "single-point";
  const signs: number[] = [];
  for (let i = 1; i < values.length; i++) {
    const delta = values[i] - values[i - 1];
    if (Math.abs(delta) < TENSION_FLAT_EPSILON) continue;
    const sign = delta > 0 ? 1 : -1;
    if (signs[signs.length - 1] !== sign) signs.push(sign);
  }
  if (signs.length === 0) return "level";
  if (signs.length === 1) return signs[0] > 0 ? "rising" : "falling";
  if (signs.length === 2) return signs[0] > 0 ? "peak" : "valley";
  return "oscillating";
}

/* ------------------------------------------------------------------ */
/* Tension arc derivation                                              */
/* ------------------------------------------------------------------ */

export interface TensionPoint {
  sectionId: string;
  /** Index in document order. */
  index: number;
  /** 0..1 through the document (by section count). */
  position: number;
  /** Writer tag, or null when the section is untagged. */
  tension: number | null;
  note: string;
  /** Change from the previous TAGGED section; null for the first
   *  tagged section and for untagged sections. */
  deltaFromPrevTagged: number | null;
}

export interface TensionStep {
  fromSectionId: string;
  toSectionId: string;
  /** Signed change, 1 decimal. */
  delta: number;
}

export interface TensionArc {
  points: TensionPoint[];
  sectionCount: number;
  taggedCount: number;
  untaggedSectionIds: string[];
  /** taggedCount / sectionCount, 0..1 (0 for an empty document). */
  coverage: number;
  /** Tags pointing at sections not in the document; ignored above. */
  orphanTagCount: number;
  min: number | null;
  max: number | null;
  mean: number | null;
  /** Every section tagged at the maximum / minimum, in order. */
  peakSectionIds: string[];
  troughSectionIds: string[];
  /** Position (0..1) of the first peak; null when untagged. */
  peakPosition: number | null;
  startTension: number | null;
  endTension: number | null;
  /** endTension − startTension over tagged points. */
  netChange: number | null;
  largestRise: TensionStep | null;
  largestFall: TensionStep | null;
  shape: TensionShapeId;
  shapeName: string;
  /** Plain descriptive sentences about the tagged points. */
  observations: string[];
}

export function tensionArc(
  sections: readonly SectionRef[],
  tags: readonly TensionTag[],
): TensionArc {
  const known = new Set(sections.map((s) => s.id));
  const bySection = new Map<string, TensionTag>();
  let orphanTagCount = 0;
  for (const tag of tags) {
    if (!known.has(tag.sectionId)) { orphanTagCount++; continue; }
    bySection.set(tag.sectionId, tag); // later tag wins, as sanitize
  }

  const points: TensionPoint[] = [];
  let prevTagged: TensionPoint | null = null;
  sections.forEach((section, index) => {
    const tag = bySection.get(section.id);
    const point: TensionPoint = {
      sectionId: section.id,
      index,
      position: positionOf(index, sections.length),
      tension: tag ? tag.tension : null,
      note: tag?.note ?? "",
      deltaFromPrevTagged:
        tag && prevTagged?.tension != null
          ? round1(tag.tension - prevTagged.tension)
          : null,
    };
    points.push(point);
    if (tag) prevTagged = point;
  });

  const tagged = points.filter(
    (p): p is TensionPoint & { tension: number } => p.tension !== null);
  const values = tagged.map((p) => p.tension);
  const shape = classifyTensionShape(values);
  const min = values.length ? Math.min(...values) : null;
  const max = values.length ? Math.max(...values) : null;

  let largestRise: TensionStep | null = null;
  let largestFall: TensionStep | null = null;
  for (let i = 1; i < tagged.length; i++) {
    const delta = round1(tagged[i].tension - tagged[i - 1].tension);
    const step: TensionStep = {
      fromSectionId: tagged[i - 1].sectionId,
      toSectionId: tagged[i].sectionId,
      delta,
    };
    if (delta > 0 && (!largestRise || delta > largestRise.delta)) {
      largestRise = step;
    }
    if (delta < 0 && (!largestFall || delta < largestFall.delta)) {
      largestFall = step;
    }
  }

  const peakSectionIds = max === null ? []
    : tagged.filter((p) => p.tension === max).map((p) => p.sectionId);
  const troughSectionIds = min === null ? []
    : tagged.filter((p) => p.tension === min).map((p) => p.sectionId);
  const firstPeak = peakSectionIds.length
    ? tagged.find((p) => p.sectionId === peakSectionIds[0]) ?? null
    : null;

  const observations: string[] = [];
  if (tagged.length === 0) {
    observations.push(sections.length === 0
      ? "The document has no sections yet."
      : "No section is tagged yet; tag tension section by section to see the arc.");
  } else {
    const shapeInfo = tensionShapeById(shape);
    observations.push(
      `Tagged tension reads as ${shapeInfo?.name.toLowerCase() ?? shape}: ` +
      `${tagged.length} of ${sections.length} section${sections.length === 1 ? "" : "s"} tagged.`);
    if (max !== null && firstPeak) {
      observations.push(
        `Highest tagged tension is ${max} at “${sectionLabel(sections, firstPeak.sectionId)}”, ` +
        `${Math.round(firstPeak.position * 100)}% through the document` +
        (peakSectionIds.length > 1
          ? ` (shared by ${peakSectionIds.length} sections).` : "."));
    }
    if (largestRise) {
      observations.push(
        `Largest rise is +${largestRise.delta}, from “${sectionLabel(sections, largestRise.fromSectionId)}” ` +
        `to “${sectionLabel(sections, largestRise.toSectionId)}”.`);
    }
    if (largestFall) {
      observations.push(
        `Largest fall is ${largestFall.delta}, from “${sectionLabel(sections, largestFall.fromSectionId)}” ` +
        `to “${sectionLabel(sections, largestFall.toSectionId)}”.`);
    }
    const untagged = sections.length - tagged.length;
    if (untagged > 0) {
      observations.push(
        `${untagged} section${untagged === 1 ? " is" : "s are"} untagged; ` +
        "the arc describes tagged sections only.");
    }
  }

  return {
    points,
    sectionCount: sections.length,
    taggedCount: tagged.length,
    untaggedSectionIds: points
      .filter((p) => p.tension === null).map((p) => p.sectionId),
    coverage: sections.length === 0
      ? 0 : round2(tagged.length / sections.length),
    orphanTagCount,
    min,
    max,
    mean: values.length
      ? round2(values.reduce((a, b) => a + b, 0) / values.length) : null,
    peakSectionIds,
    troughSectionIds,
    peakPosition: firstPeak?.position ?? null,
    startTension: values.length ? values[0] : null,
    endTension: values.length ? values[values.length - 1] : null,
    netChange: values.length > 1
      ? round1(values[values.length - 1] - values[0]) : null,
    largestRise,
    largestFall,
    shape,
    shapeName: tensionShapeById(shape)?.name ?? shape,
    observations,
  };
}

/** Polyline segments for drawing the arc: one segment per run of
 *  tagged sections, so untagged gaps break the line instead of being
 *  interpolated over. Coordinates are in a width×height box, y down
 *  (tension 10 at the top). */
export function tensionSegments(
  arc: TensionArc,
  width: number,
  height: number,
): { sectionId: string; x: number; y: number; tension: number }[][] {
  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const segments: { sectionId: string; x: number; y: number; tension: number }[][] = [];
  let current: { sectionId: string; x: number; y: number; tension: number }[] = [];
  for (const point of arc.points) {
    if (point.tension === null) {
      if (current.length) segments.push(current);
      current = [];
      continue;
    }
    current.push({
      sectionId: point.sectionId,
      x: round2(point.position * w),
      y: round2(h - (point.tension / TENSION_MAX) * h),
      tension: point.tension,
    });
  }
  if (current.length) segments.push(current);
  return segments;
}

/* ------------------------------------------------------------------ */
/* Motifs                                                              */
/* ------------------------------------------------------------------ */

export const MAX_MOTIF_FORMS = 24;
export const MAX_MOTIFS = 200;
/** Default absence (in whole sections) before a reappearance counts
 *  as a return rather than a continuation. */
export const DEFAULT_RETURN_ABSENT_SECTIONS = 2;

export interface Motif {
  id: string;
  /** Writer's name for the motif ("Brass key", "the refrain"). */
  name: string;
  /** Surface forms to match: the name phrase and its variants.
   *  Always non-empty after sanitize; deduped case-insensitively. */
  forms: string[];
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Match forms case-sensitively (common-word motifs). */
  caseSensitive: boolean;
}

const cleanForms = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const form = cleanText(item, 80);
    const key = form.toLowerCase();
    if (form && !seen.has(key)) { seen.add(key); out.push(form); }
    if (out.length >= MAX_MOTIF_FORMS) break;
  }
  return out;
};

/** Sanitize untrusted data. Null = unusable (no id, or neither a name
 *  nor any form). A missing name falls back to the first form; a
 *  missing form list falls back to the name as its only form. */
export function sanitizeMotif(raw: unknown): Motif | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = cleanId(r.id);
  if (!id) return null;
  let forms = cleanForms(r.forms);
  let name = cleanText(r.name, 80);
  if (!name && forms.length) name = forms[0];
  if (!name) return null;
  if (!forms.length) forms = [name];
  return {
    id,
    name,
    forms,
    notes: cleanText(r.notes, 500),
    colorToken: cleanText(r.colorToken, 40),
    caseSensitive: r.caseSensitive === true,
  };
}

/** Sanitize a list; duplicate ids keep the later record. Capped. */
export function sanitizeMotifs(raw: unknown): Motif[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, Motif>();
  for (const item of raw) {
    const motif = sanitizeMotif(item);
    if (motif) byId.set(motif.id, motif);
  }
  return [...byId.values()].slice(0, MAX_MOTIFS);
}

/** Insert or replace a motif by id. Pure; invalid input is a no-op. */
export function upsertMotif(
  motifs: readonly Motif[],
  raw: unknown,
): { ok: boolean; motifs: Motif[] } {
  const motif = sanitizeMotif(raw);
  if (!motif) return { ok: false, motifs: [...motifs] };
  const rest = motifs.filter((m) => m.id !== motif.id);
  if (rest.length >= MAX_MOTIFS) return { ok: false, motifs: [...motifs] };
  return { ok: true, motifs: [...rest, motif] };
}

export function removeMotif(
  motifs: readonly Motif[],
  motifId: string,
): Motif[] {
  return motifs.filter((m) => m.id !== motifId);
}

/* ------------------------------------------------------------------ */
/* Motif occurrence tracking                                           */
/* ------------------------------------------------------------------ */

export interface SectionText {
  sectionId: string;
  text: string;
}

export interface MotifOccurrence {
  motifId: string;
  sectionId: string;
  /** Index of the section in document order. */
  sectionIndex: number;
  /** Character offsets within the section text, [start, end). */
  start: number;
  end: number;
  /** 0-based line within the section text. */
  line: number;
  /** The text as written in the document. */
  matchedText: string;
  /** The declared form that matched. */
  form: string;
}

/** Stable key for dismissing one occurrence ("not the motif here"). */
export const motifOccurrenceKey = (
  occ: Pick<MotifOccurrence, "motifId" | "sectionId" | "start" | "end">,
): string => `${occ.motifId}|${occ.sectionId}|${occ.start}|${occ.end}`;

export interface AmbiguousMotifMatch {
  sectionId: string;
  sectionIndex: number;
  start: number;
  end: number;
  matchedText: string;
  /** Motifs whose forms claim exactly this span; none is counted. */
  motifIds: string[];
}

export interface MotifReturn {
  motifId: string;
  sectionId: string;
  sectionIndex: number;
  /** 0..1 through the document. */
  position: number;
  previousSectionId: string;
  /** Whole sections with no occurrence between the two appearances. */
  absentSections: number;
}

export interface MotifTrack {
  motifId: string;
  name: string;
  occurrenceCount: number;
  /** Sections containing the motif, document order, unique. */
  sectionIds: string[];
  /** Occurrence count per section, aligned with the input sections. */
  countsBySection: number[];
  /** sectionIds.length / sectionCount, 0..1. */
  spread: number;
  first: { sectionId: string; sectionIndex: number; position: number } | null;
  last: { sectionId: string; sectionIndex: number; position: number } | null;
  /** Longest run of whole sections with no occurrence, between the
   *  first and last appearance. Null when it appears in <2 sections. */
  longestAbsence: number | null;
  /** Reappearances after at least the configured absence. */
  returns: MotifReturn[];
  /** True when the final appearance is itself a return. */
  endsWithReturn: boolean;
  summary: string;
}

export interface MotifReport {
  /** All counted occurrences, document order then offset. */
  occurrences: MotifOccurrence[];
  ambiguous: AmbiguousMotifMatch[];
  tracks: MotifTrack[];
  sectionCount: number;
}

export interface TrackMotifsOptions {
  /** Absence (whole sections) required for a return. Default 2,
   *  minimum 1. */
  returnAfterAbsentSections?: number;
  /** Occurrence keys (motifOccurrenceKey) the writer dismissed. */
  dismissed?: Iterable<string>;
}

const WORD_CHAR = /[\p{L}\p{N}_]/u;
const escapeRegExp = (s: string): string =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface Candidate extends MotifOccurrence {
  /** Declared form length, for longest-wins overlap resolution. */
  formLength: number;
}

/** All raw matches of one form in one section, whole-word/phrase
 *  bounded. A trailing possessive ("key's", "keys'") is allowed and
 *  excluded from the span. */
function findFormMatches(
  motif: Motif,
  form: string,
  section: SectionText,
  sectionIndex: number,
): Candidate[] {
  const text = section.text ?? "";
  if (!text || !form) return [];
  const flags = motif.caseSensitive ? "gu" : "giu";
  // Flexible whitespace inside phrases ("brass   key", line breaks).
  const pattern = form.split(/\s+/).map(escapeRegExp).join("\\s+");
  const regex = new RegExp(pattern, flags);
  const firstIsWord = WORD_CHAR.test(form[0]);
  const lastIsWord = WORD_CHAR.test(form[form.length - 1]);
  const newlines: number[] = [];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") newlines.push(i);
  const lineAt = (offset: number): number => {
    let lo = 0, hi = newlines.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (newlines[mid] < offset) lo = mid + 1; else hi = mid;
    }
    return lo;
  };
  const out: Candidate[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (match[0].length === 0) { regex.lastIndex++; continue; }
    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";
    const beforeOk = !firstIsWord || !WORD_CHAR.test(before);
    // Possessive tail: 's / ’s / s' directly after a word-final form.
    const possessive = lastIsWord &&
      /^['’](?:s(?![\p{L}\p{N}_])|(?![\p{L}\p{N}_]))/u
        .test(text.slice(end, end + 3));
    const afterOk = !lastIsWord || !WORD_CHAR.test(after) || possessive;
    if (!beforeOk || !afterOk) continue;
    const line = lineAt(start);
    out.push({
      motifId: motif.id,
      sectionId: section.sectionId,
      sectionIndex,
      start,
      end,
      line,
      matchedText: match[0],
      form,
      formLength: form.length,
    });
  }
  return out;
}

/** Track every motif across the document. Sections are taken in the
 *  order given (document order). Overlaps: the longest form wins; two motifs
 *  claiming the exact same span are reported ambiguous and neither
 *  occurrence is counted. */
export function trackMotifs(
  motifs: readonly Motif[],
  sections: readonly SectionText[],
  options: TrackMotifsOptions = {},
): MotifReport {
  const requested = options.returnAfterAbsentSections;
  const returnAfter = requested !== undefined && Number.isFinite(requested)
    ? Math.max(1, Math.trunc(requested))
    : DEFAULT_RETURN_ABSENT_SECTIONS;
  const dismissed = new Set(options.dismissed ?? []);

  const candidates: Candidate[] = [];
  sections.forEach((section, sectionIndex) => {
    for (const motif of motifs) {
      for (const form of motif.forms) {
        candidates.push(...findFormMatches(motif, form, section, sectionIndex));
      }
    }
  });

  // Exact-span rivals across different motifs are ambiguous.
  const bySpan = new Map<string, Candidate[]>();
  for (const c of candidates) {
    const key = `${c.sectionIndex}|${c.start}|${c.end}`;
    const group = bySpan.get(key);
    if (group) group.push(c); else bySpan.set(key, [c]);
  }
  const ambiguous: AmbiguousMotifMatch[] = [];
  const contested = new Set<Candidate>();
  for (const group of bySpan.values()) {
    const motifIds = [...new Set(group.map((c) => c.motifId))].sort();
    if (motifIds.length > 1) {
      for (const c of group) contested.add(c);
      const first = group[0];
      ambiguous.push({
        sectionId: first.sectionId,
        sectionIndex: first.sectionIndex,
        start: first.start,
        end: first.end,
        matchedText: first.matchedText,
        motifIds,
      });
    }
  }
  ambiguous.sort((a, b) =>
    a.sectionIndex - b.sectionIndex || a.start - b.start);

  // Longest form wins overlaps; ties break by earlier start, then id,
  // so resolution is deterministic.
  const ranked = candidates
    .filter((c) => !contested.has(c))
    .sort((a, b) =>
      a.sectionIndex - b.sectionIndex ||
      b.formLength - a.formLength ||
      a.start - b.start ||
      a.motifId.localeCompare(b.motifId));
  const accepted: Candidate[] = [];
  const takenBySection = new Map<number, { start: number; end: number }[]>();
  for (const c of ranked) {
    const taken = takenBySection.get(c.sectionIndex) ?? [];
    if (taken.some((t) => c.start < t.end && t.start < c.end)) continue;
    taken.push({ start: c.start, end: c.end });
    takenBySection.set(c.sectionIndex, taken);
    accepted.push(c);
  }

  const occurrences: MotifOccurrence[] = accepted
    .filter((c) => !dismissed.has(motifOccurrenceKey(c)))
    .sort((a, b) => a.sectionIndex - b.sectionIndex || a.start - b.start)
    .map(({ formLength: _formLength, ...occ }) => occ);

  const tracks = motifs.map((motif) =>
    buildTrack(motif, occurrences, sections, returnAfter));

  return { occurrences, ambiguous, tracks, sectionCount: sections.length };
}

function buildTrack(
  motif: Motif,
  occurrences: readonly MotifOccurrence[],
  sections: readonly SectionText[],
  returnAfter: number,
): MotifTrack {
  const mine = occurrences.filter((o) => o.motifId === motif.id);
  const countsBySection = sections.map(() => 0);
  for (const occ of mine) countsBySection[occ.sectionIndex]++;

  const presentIndexes = countsBySection
    .map((count, i) => (count > 0 ? i : -1))
    .filter((i) => i >= 0);
  const sectionIds = presentIndexes.map((i) => sections[i].sectionId);

  const returns: MotifReturn[] = [];
  let longestAbsence: number | null = null;
  for (let i = 1; i < presentIndexes.length; i++) {
    const absent = presentIndexes[i] - presentIndexes[i - 1] - 1;
    longestAbsence = longestAbsence === null
      ? absent : Math.max(longestAbsence, absent);
    if (absent >= returnAfter) {
      returns.push({
        motifId: motif.id,
        sectionId: sections[presentIndexes[i]].sectionId,
        sectionIndex: presentIndexes[i],
        position: positionOf(presentIndexes[i], sections.length),
        previousSectionId: sections[presentIndexes[i - 1]].sectionId,
        absentSections: absent,
      });
    }
  }

  const first = presentIndexes.length ? {
    sectionId: sections[presentIndexes[0]].sectionId,
    sectionIndex: presentIndexes[0],
    position: positionOf(presentIndexes[0], sections.length),
  } : null;
  const lastIndex = presentIndexes[presentIndexes.length - 1];
  const last = presentIndexes.length ? {
    sectionId: sections[lastIndex].sectionId,
    sectionIndex: lastIndex,
    position: positionOf(lastIndex, sections.length),
  } : null;
  const endsWithReturn = returns.length > 0 &&
    returns[returns.length - 1].sectionIndex === lastIndex;

  let summary: string;
  if (mine.length === 0) {
    summary = `“${motif.name}” does not appear in the text yet.`;
  } else if (sectionIds.length === 1) {
    summary = `“${motif.name}” appears ${mine.length} time${mine.length === 1 ? "" : "s"}, ` +
      `all in one section (${sectionIds[0]}).`;
  } else {
    summary = `“${motif.name}” appears ${mine.length} times across ` +
      `${sectionIds.length} of ${sections.length} sections, first in ` +
      `${first?.sectionId}, last in ${last?.sectionId}` +
      (returns.length
        ? `; it returns ${returns.length} time${returns.length === 1 ? "" : "s"} ` +
          `after an absence (longest ${longestAbsence} sections).`
        : ".");
  }

  return {
    motifId: motif.id,
    name: motif.name,
    occurrenceCount: mine.length,
    sectionIds,
    countsBySection,
    spread: sections.length === 0
      ? 0 : round2(sectionIds.length / sections.length),
    first,
    last,
    longestAbsence,
    returns,
    endsWithReturn,
    summary,
  };
}

/** Occurrences of one motif in one section (for highlighting). */
export function motifOccurrencesInSection(
  report: MotifReport,
  sectionId: string,
  motifId?: string,
): MotifOccurrence[] {
  return report.occurrences.filter((o) =>
    o.sectionId === sectionId &&
    (motifId === undefined || o.motifId === motifId));
}

/* ------------------------------------------------------------------ */
/* Motif × tension context (descriptive cross-read)                    */
/* ------------------------------------------------------------------ */

export interface MotifTensionContext {
  motifId: string;
  /** Mean writer-tagged tension of tagged sections containing the
   *  motif; null when none of those sections is tagged. */
  meanTensionWherePresent: number | null;
  meanTensionWhereAbsent: number | null;
  taggedPresentCount: number;
  taggedAbsentCount: number;
  /** present − absent, when both sides have tagged sections. This is
   *  co-occurrence in the writer's own tags, not a cause. */
  difference: number | null;
}

/** For each motif, the average tagged tension where it appears vs
 *  where it does not. Sections without tags contribute to neither
 *  side, and the counts say how much evidence each mean rests on. */
export function motifTensionContext(
  report: MotifReport,
  sections: readonly SectionRef[],
  tags: readonly TensionTag[],
): MotifTensionContext[] {
  const arc = tensionArc(sections, tags);
  const tensionBySection = new Map(
    arc.points.map((p) => [p.sectionId, p.tension]));
  return report.tracks.map((track) => {
    const present = new Set(track.sectionIds);
    let presentSum = 0, presentCount = 0, absentSum = 0, absentCount = 0;
    for (const section of sections) {
      const tension = tensionBySection.get(section.id);
      if (tension === null || tension === undefined) continue;
      if (present.has(section.id)) { presentSum += tension; presentCount++; }
      else { absentSum += tension; absentCount++; }
    }
    const meanPresent = presentCount
      ? round2(presentSum / presentCount) : null;
    const meanAbsent = absentCount
      ? round2(absentSum / absentCount) : null;
    return {
      motifId: track.motifId,
      meanTensionWherePresent: meanPresent,
      meanTensionWhereAbsent: meanAbsent,
      taggedPresentCount: presentCount,
      taggedAbsentCount: absentCount,
      difference: meanPresent !== null && meanAbsent !== null
        ? round2(meanPresent - meanAbsent) : null,
    };
  });
}
