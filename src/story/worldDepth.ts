// VersoPad wave15 lane5 — worldbuilding consistency (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like themeDepth.ts / pacingDepth.ts /
// dialogueDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists world entries
// and assertions and owns undo; views render these derivations.
//
// Deliberately distinct from its neighbours:
//   - codex.ts records ENTITIES (people, places, factions) and where
//     their names are mentioned. A world entry here is a CLAIM about
//     how the world is or works ("iron cannot cross running water",
//     "the capital is Vess", "the dead are ferried, never buried"),
//     declared by the writer. Entries may link to codex entities by
//     opaque id; nothing here reads entity records.
//   - continuity.ts checks timeline order, POV/tense, and entity
//     mention tracks. This module checks the writer's own declared
//     canon against itself: structured claims that disagree,
//     exceptions and supersessions, validity windows, and where each
//     claim is established, applied, bent, or broken across sections.
//   - themeDepth.ts tracks ideas. A world entry is not an idea the
//     text explores; it is a fact or rule the text can keep or break.
//
// Descriptive, never graded, and no consistency score: a deliberate
// contradiction (an unreliable chronicle, a rule broken at the
// climax, a mystery used before it is explained) is a structure, not
// a fault. So the vocabulary keeps the writer's intent visible —
// tentative and in-world-disputed claims are reported separately
// from settled ones, declared exceptions are not conflicts, a
// superseding entry retires the claim it replaces, and every note
// says "look here", never "fix this". Presence is writer-tagged
// (assertions); the term scan is surface evidence cross-tabulated
// against those tags, never treated as an assertion.
//
// Structured claims: an entry may carry subject/predicate/value
// ("the capital" / "is" / "Vess"). Only entries with all three take
// part in conflict/duplicate detection, and only when their scopes
// and validity windows overlap. Normalization is shallow and stated:
// case, whitespace, a leading article, a trailing full stop, digit
// commas, and pure-number spelling ("3.0" = "3"). "Three" and "3"
// are different values here — the module does not guess synonyms.
//
// Scope is a slash path ("kingdom/capital"); "" is global. A scope
// overlaps itself, its ancestors, and its descendants, never its
// siblings: a rule for the capital and a rule for the port can
// disagree without either being wrong. Validity windows are
// inclusive story-time ordinals on whatever scale the writer uses
// (years, days, eras as numbers); null is unbounded, and an inverted
// window is kept as written and reported, never silently swapped.
//
// PRIVACY: same limit as codex.ts — callers must not compute or store
// world data for locked private documents.

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const cleanText = (raw: unknown, cap: number): string =>
  typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, cap) : "";
const cleanId = (raw: unknown): string =>
  typeof raw === "string" ? raw.trim().slice(0, 200) : "";
const cleanTs = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;
const cleanCount = (v: unknown, cap: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0
    ? Math.min(cap, Math.trunc(v)) : null;
/** Story-time ordinal: any finite number (negative years allowed),
 *  kept fractional, clamped to a sane magnitude. Null = not given. */
const cleanStoryTime = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.max(-1e9, Math.min(1e9, v)) : null;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 10000) / 10000;
const share = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;
const clampInt = (
  v: number | undefined, fallback: number, min: number, max: number,
): number => v !== undefined && Number.isFinite(v)
  ? Math.max(min, Math.min(max, Math.trunc(v))) : fallback;

/** Position of index i in a list of n as 0..1 (single item = 0). */
const positionOf = (index: number, count: number): number =>
  count <= 1 ? 0 : round2(index / (count - 1));

export interface WorldDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Entry/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs, no ranking)                     */
/* ------------------------------------------------------------------ */

export const WORLD_DOMAINS = [
  "geography", "history", "culture", "language", "politics",
  "economy", "ecology", "magic", "technology", "religion",
  "calendar", "species", "unspecified",
] as const;
export type WorldDomain = (typeof WORLD_DOMAINS)[number];

export interface WorldVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

export const WORLD_DOMAIN_DEFS: readonly WorldVocabDef<WorldDomain>[] = [
  { id: "geography", name: "Geography",
    description: "Places, distances, borders, climate, and what lies where." },
  { id: "history", name: "History",
    description: "What happened before the story, and in what order." },
  { id: "culture", name: "Culture",
    description: "Customs, manners, taboos, dress, food, and social expectation." },
  { id: "language", name: "Language",
    description: "Words, names, tongues, scripts, and what things are called." },
  { id: "politics", name: "Politics",
    description: "Who rules, who obeys, law, rank, and allegiance." },
  { id: "economy", name: "Economy",
    description: "Money, trade, prices, labour, scarcity, and who owns what." },
  { id: "ecology", name: "Ecology",
    description: "Animals, plants, seasons, disease, and the living world." },
  { id: "magic", name: "Magic",
    description: "Supernatural rules, costs, limits, and who can do what." },
  { id: "technology", name: "Technology",
    description: "Tools, machines, transport, weapons, and what can be built." },
  { id: "religion", name: "Religion",
    description: "Gods, rites, beliefs, afterlives, and sacred prohibitions." },
  { id: "calendar", name: "Calendar & time",
    description: "Years, months, days, ages, festivals, and how time is counted." },
  { id: "species", name: "Species & bodies",
    description: "Kinds of people or creatures, lifespans, senses, and bodies." },
  { id: "unspecified", name: "Unspecified",
    description: "Domain not recorded. The entry still counts everywhere else." },
];

export function worldDomainById(id: string): WorldVocabDef<WorldDomain> | null {
  return WORLD_DOMAIN_DEFS.find((d) => d.id === id) ?? null;
}

/** What sort of claim the entry makes. A fact can be contradicted; a
 *  rule can also be bent or broken in a scene; a practice is what
 *  people do (and may stop doing); a term fixes what a word means. */
export const WORLD_ENTRY_KINDS = [
  "fact", "rule", "practice", "term", "unspecified",
] as const;
export type WorldEntryKind = (typeof WORLD_ENTRY_KINDS)[number];

export const WORLD_ENTRY_KIND_DEFS:
  readonly WorldVocabDef<WorldEntryKind>[] = [
  { id: "fact", name: "Fact",
    description: "How things are: a place, a date, a name, a state of affairs." },
  { id: "rule", name: "Rule",
    description: "How things work: a constraint with a cost, limit, or consequence." },
  { id: "practice", name: "Practice",
    description: "What people habitually do — custom as behaviour, not law." },
  { id: "term", name: "Term",
    description: "What a word or name means in this world, and who uses it." },
  { id: "unspecified", name: "Unspecified",
    description: "Kind not recorded. The entry still counts everywhere else." },
];

export function worldEntryKindById(
  id: string,
): WorldVocabDef<WorldEntryKind> | null {
  return WORLD_ENTRY_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** How settled the claim is in the writer's canon. "Disputed" means
 *  disputed IN the world (two chronicles disagree) — the writer may
 *  hold both on purpose. Superseded/retired entries leave conflict
 *  detection but stay readable with their assertions. */
export const WORLD_STATUSES = [
  "settled", "tentative", "disputed", "superseded", "retired",
] as const;
export type WorldStatus = (typeof WORLD_STATUSES)[number];

export const WORLD_STATUS_DEFS: readonly WorldVocabDef<WorldStatus>[] = [
  { id: "settled", name: "Settled",
    description: "Canon as far as the writer is concerned; the text is expected to keep it." },
  { id: "tentative", name: "Tentative",
    description: "Still being decided. Alternatives beside it are options, not conflicts." },
  { id: "disputed", name: "Disputed in-world",
    description: "The world itself disagrees — rival accounts the writer holds on purpose." },
  { id: "superseded", name: "Superseded",
    description: "Replaced by a newer entry (see supersedesId on the replacement)." },
  { id: "retired", name: "Retired",
    description: "No longer part of the world; kept for the record and its assertions." },
];

export function worldStatusById(id: string): WorldVocabDef<WorldStatus> | null {
  return WORLD_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** Who in the world knows this. A hidden rule the reader has not met
 *  and a public custom behave differently on the page; both are
 *  recorded, neither is preferred. */
export const WORLD_VISIBILITIES = [
  "open", "restricted", "hidden", "unspecified",
] as const;
export type WorldVisibility = (typeof WORLD_VISIBILITIES)[number];

export const WORLD_VISIBILITY_DEFS:
  readonly WorldVocabDef<WorldVisibility>[] = [
  { id: "open", name: "Open",
    description: "Common knowledge in the world; anyone could state it." },
  { id: "restricted", name: "Restricted",
    description: "Known to some — a guild, a family, a priesthood, a region." },
  { id: "hidden", name: "Hidden",
    description: "Secret in-world, or known only to the writer so far." },
  { id: "unspecified", name: "Unspecified",
    description: "Visibility not recorded." },
];

export function worldVisibilityById(
  id: string,
): WorldVocabDef<WorldVisibility> | null {
  return WORLD_VISIBILITY_DEFS.find((d) => d.id === id) ?? null;
}

/** How a section stands toward an entry. "Bends" is the declared
 *  exception in action; "breaks" is a violation on the page, which
 *  may be the point of the scene. Neither is scored. */
export const WORLD_RELATIONS = [
  "establishes", "reinforces", "applies", "tests", "bends", "breaks",
  "questions", "reveals", "retires", "unspecified",
] as const;
export type WorldRelation = (typeof WORLD_RELATIONS)[number];

export const WORLD_RELATION_DEFS: readonly WorldVocabDef<WorldRelation>[] = [
  { id: "establishes", name: "Establishes",
    description: "The section first puts the claim on the page for the reader." },
  { id: "reinforces", name: "Reinforces",
    description: "The section restates or confirms the claim without depending on it." },
  { id: "applies", name: "Applies",
    description: "The claim does work here: a decision, outcome, or cost follows from it." },
  { id: "tests", name: "Tests",
    description: "The section pushes at the claim's edge without settling whether it holds." },
  { id: "bends", name: "Bends",
    description: "An exception, loophole, or special case is used — the claim survives, qualified." },
  { id: "breaks", name: "Breaks",
    description: "The section violates the claim as written, deliberately or otherwise." },
  { id: "questions", name: "Questions",
    description: "The section doubts the claim, or a character disputes it in-world." },
  { id: "reveals", name: "Reveals",
    description: "A hidden or restricted claim becomes known — to characters, reader, or both." },
  { id: "retires", name: "Retires",
    description: "The claim stops holding here: repealed, destroyed, outgrown, disproven." },
  { id: "unspecified", name: "Unspecified",
    description: "Present in the section, relation not recorded." },
];

export function worldRelationById(
  id: string,
): WorldVocabDef<WorldRelation> | null {
  return WORLD_RELATION_DEFS.find((d) => d.id === id) ?? null;
}

/** How the section presents the claim. Rumour and inference are how
 *  disputed canon usually arrives; shown and told differ in weight. */
export const WORLD_EVIDENCE_MODES = [
  "shown", "told", "rumored", "documented", "inferred", "unspecified",
] as const;
export type WorldEvidenceMode = (typeof WORLD_EVIDENCE_MODES)[number];

export const WORLD_EVIDENCE_DEFS:
  readonly WorldVocabDef<WorldEvidenceMode>[] = [
  { id: "shown", name: "Shown",
    description: "The reader sees it happen or sees its effects directly." },
  { id: "told", name: "Told",
    description: "Narration or a character states it outright." },
  { id: "rumored", name: "Rumored",
    description: "It arrives as hearsay, legend, or an account that may be wrong." },
  { id: "documented", name: "Documented",
    description: "An in-world text carries it: a letter, law, inscription, chronicle." },
  { id: "inferred", name: "Inferred",
    description: "Never stated; the reader can work it out from what happens." },
  { id: "unspecified", name: "Unspecified",
    description: "Presentation not recorded." },
];

export function worldEvidenceById(
  id: string,
): WorldVocabDef<WorldEvidenceMode> | null {
  return WORLD_EVIDENCE_DEFS.find((d) => d.id === id) ?? null;
}

/** How much of the section the entry occupies, writer-judged. */
export type WorldProminence = 1 | 2 | 3;
export const WORLD_PROMINENCES: readonly WorldProminence[] = [1, 2, 3];

export const WORLD_PROMINENCE_DEFS: readonly {
  value: WorldProminence;
  name: string;
  description: string;
}[] = [
  { value: 1, name: "Background",
    description: "Texture: a detail, a word, a passing constraint." },
  { value: 2, name: "Present",
    description: "A real thread in the section, alongside others." },
  { value: 3, name: "Foreground",
    description: "The section turns on this claim." },
];

/** Round and clamp onto 1–3; null for non-numbers. */
export function clampWorldProminence(raw: unknown): WorldProminence | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.min(3, Math.max(1, Math.round(raw))) as WorldProminence;
}

/* ------------------------------------------------------------------ */
/* World entries (writer-declared canon)                               */
/* ------------------------------------------------------------------ */

export const MAX_WORLD_ENTRIES = 500;
export const MAX_WORLD_TERMS = 24;
export const MAX_WORLD_LINKS = 50;
export const MAX_WORLD_ASSERTIONS = 5000;
/** Default absence (in whole sections) before a reappearance counts
 *  as a return rather than a continuation. */
export const DEFAULT_WORLD_RETURN_ABSENT_SECTIONS = 2;

export interface WorldEntry {
  id: string;
  /** Writer's name for the claim ("Iron and running water"). */
  name: string;
  /** The claim in the writer's words. Empty is allowed and reported. */
  statement: string;
  kind: WorldEntryKind;
  domain: WorldDomain;
  status: WorldStatus;
  visibility: WorldVisibility;
  /** Structured claim parts for conflict detection. All three are
   *  needed to take part; a partial claim is reported, not guessed. */
  subject: string;
  predicate: string;
  value: string;
  /** Slash path the claim holds in ("kingdom/capital"); "" = global. */
  scope: string;
  /** Inclusive story-time window the claim holds in; null unbounded. */
  validFrom: number | null;
  validTo: number | null;
  /** Entry this one is a declared exception to, or "" — exceptions
   *  are not conflicts with their parent. */
  exceptionOfId: string;
  /** Older entry this one replaces, or "". */
  supersedesId: string;
  /** For rules: what using it costs, where it stops, what follows.
   *  Free text; completeness is reported, never required. */
  cost: string;
  limit: string;
  consequence: string;
  /** Surface terms for the term scan, beside the name (always
   *  scanned). Deduped case-insensitively. */
  terms: string[];
  /** Opaque links to codex entities this claim is about. */
  linkedEntityIds: string[];
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  createdAt: number;
  updatedAt: number;
}

const cleanStringList = (raw: unknown, cap: number, itemCap: number): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const value = cleanText(item, itemCap);
    const key = value.toLowerCase();
    if (value && !seen.has(key)) { seen.add(key); out.push(value); }
    if (out.length >= cap) break;
  }
  return out;
};

const cleanIdList = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = cleanId(item);
    if (id && !seen.has(id)) { seen.add(id); out.push(id); }
    if (out.length >= MAX_WORLD_LINKS) break;
  }
  return out;
};

/** Normalized name key for duplicate detection ("Vess" ~ " vess "). */
export const worldNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

/** Normalize a scope path: lowercase segments joined by "/".
 *  "", "global", and "everywhere" all mean global (""). */
export function normalizeWorldScope(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const segments = raw
    .replace(/\\/g, "/")
    .split("/")
    .map((s) => s.replace(/\s+/g, " ").trim().toLowerCase())
    .filter((s) => s !== "" && s !== ".");
  if (segments.length === 1 &&
      (segments[0] === "global" || segments[0] === "everywhere")) {
    return "";
  }
  return segments.join("/").slice(0, 200);
}

/** True when `parent` scope contains `child` (global contains all;
 *  a scope contains itself and its descendants, never siblings). */
export function worldScopeContains(parent: string, child: string): boolean {
  const p = normalizeWorldScope(parent);
  const c = normalizeWorldScope(child);
  return p === "" || c === p || c.startsWith(`${p}/`);
}

/** Two scopes overlap when either contains the other. */
export function worldScopesOverlap(a: string, b: string): boolean {
  return worldScopeContains(a, b) || worldScopeContains(b, a);
}

export const worldScopeDepth = (scope: string): number => {
  const normalized = normalizeWorldScope(scope);
  return normalized === "" ? 0 : normalized.split("/").length;
};

const cleanDomain = (raw: unknown): WorldDomain =>
  WORLD_DOMAINS.includes(raw as WorldDomain)
    ? (raw as WorldDomain) : "unspecified";
const cleanKind = (raw: unknown): WorldEntryKind =>
  WORLD_ENTRY_KINDS.includes(raw as WorldEntryKind)
    ? (raw as WorldEntryKind) : "unspecified";
/** Unknown status reads tentative, never settled: an unreadable
 *  record must not manufacture settled conflicts. */
const cleanStatus = (raw: unknown): WorldStatus =>
  WORLD_STATUSES.includes(raw as WorldStatus)
    ? (raw as WorldStatus) : "tentative";
const cleanVisibility = (raw: unknown): WorldVisibility =>
  WORLD_VISIBILITIES.includes(raw as WorldVisibility)
    ? (raw as WorldVisibility) : "unspecified";
const cleanRelation = (raw: unknown): WorldRelation =>
  WORLD_RELATIONS.includes(raw as WorldRelation)
    ? (raw as WorldRelation) : "unspecified";
const cleanEvidence = (raw: unknown): WorldEvidenceMode =>
  WORLD_EVIDENCE_MODES.includes(raw as WorldEvidenceMode)
    ? (raw as WorldEvidenceMode) : "unspecified";

/** Sanitize untrusted data. Null = unusable (no id or no name).
 *  An inverted validity window is kept as written (and reported by
 *  analysis), because swapping it would rewrite the writer's dates. */
export function sanitizeWorldEntry(raw: unknown): WorldEntry | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 160);
  if (!id || !name) return null;
  return {
    id,
    name,
    statement: cleanText(raw.statement, 1000),
    kind: cleanKind(raw.kind),
    domain: cleanDomain(raw.domain),
    status: cleanStatus(raw.status),
    visibility: cleanVisibility(raw.visibility),
    subject: cleanText(raw.subject, 160),
    predicate: cleanText(raw.predicate, 80),
    value: cleanText(raw.value, 160),
    scope: normalizeWorldScope(raw.scope),
    validFrom: cleanStoryTime(raw.validFrom),
    validTo: cleanStoryTime(raw.validTo),
    exceptionOfId: cleanId(raw.exceptionOfId),
    supersedesId: cleanId(raw.supersedesId),
    cost: cleanText(raw.cost, 400),
    limit: cleanText(raw.limit, 400),
    consequence: cleanText(raw.consequence, 400),
    terms: cleanStringList(raw.terms, MAX_WORLD_TERMS, 80),
    linkedEntityIds: cleanIdList(raw.linkedEntityIds),
    colorToken: cleanText(raw.colorToken, 40),
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; duplicate ids keep the later record. Capped. */
export function sanitizeWorldEntries(raw: unknown): WorldEntry[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, WorldEntry>();
  for (const item of raw) {
    const entry = sanitizeWorldEntry(item);
    if (entry) byId.set(entry.id, entry);
  }
  return [...byId.values()].slice(0, MAX_WORLD_ENTRIES);
}

/** Insert or replace an entry by id. Pure; invalid input is a no-op. */
export function upsertWorldEntry(
  entries: readonly WorldEntry[],
  raw: unknown,
): { ok: boolean; entries: WorldEntry[] } {
  const entry = sanitizeWorldEntry(raw);
  if (!entry) return { ok: false, entries: [...entries] };
  const rest = entries.filter((e) => e.id !== entry.id);
  if (rest.length >= MAX_WORLD_ENTRIES) {
    return { ok: false, entries: [...entries] };
  }
  return { ok: true, entries: [...rest, entry] };
}

/** Remove an entry. Its assertions are not touched here — prune them
 *  with pruneWorldAssertions so the removal count stays visible. */
export function removeWorldEntry(
  entries: readonly WorldEntry[],
  entryId: string,
): WorldEntry[] {
  return entries.filter((e) => e.id !== entryId);
}

export function worldEntryById(
  entries: readonly WorldEntry[],
  entryId: string,
): WorldEntry | null {
  return entries.find((e) => e.id === entryId) ?? null;
}

/** Terms the scan looks for: the name, then declared terms, deduped
 *  case-insensitively. The name is always surface evidence. */
export function effectiveWorldTerms(entry: WorldEntry): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const term of [entry.name, ...entry.terms]) {
    const key = term.toLowerCase();
    if (term && !seen.has(key)) { seen.add(key); out.push(term); }
  }
  return out;
}

/** Entries grouped by domain in catalog order (empty domains kept),
 *  each group settled-first then by name — a world-bible table of
 *  contents. */
export interface WorldLedgerGroup {
  domain: WorldDomain;
  entries: WorldEntry[];
}

const STATUS_ORDER: Record<WorldStatus, number> = {
  settled: 0, disputed: 1, tentative: 2, superseded: 3, retired: 4,
};

export function worldLedgerByDomain(
  entries: readonly WorldEntry[],
): WorldLedgerGroup[] {
  return WORLD_DOMAINS.map((domain) => ({
    domain,
    entries: entries
      .filter((e) => e.domain === domain)
      .sort((a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
  }));
}

/** Substring search over name, statement, structured claim, terms,
 *  and domain. Name matches first, then alphabetical. Empty query
 *  returns every entry in ledger order (domain, status, name). */
export function searchWorldEntries(
  entries: readonly WorldEntry[],
  query: string,
): WorldEntry[] {
  const q = query.replace(/\s+/g, " ").trim().toLowerCase();
  if (!q) {
    return worldLedgerByDomain(entries).flatMap((g) => g.entries);
  }
  const scored: { entry: WorldEntry; rank: number }[] = [];
  for (const entry of entries) {
    const name = entry.name.toLowerCase();
    let rank: number | null = null;
    if (name.startsWith(q)) rank = 0;
    else if (name.includes(q)) rank = 1;
    else if (effectiveWorldTerms(entry)
      .some((t) => t.toLowerCase().includes(q))) rank = 2;
    else if ([entry.statement, entry.subject, entry.predicate,
      entry.value, entry.scope, entry.domain]
      .some((f) => f.toLowerCase().includes(q))) rank = 3;
    if (rank !== null) scored.push({ entry, rank });
  }
  return scored
    .sort((a, b) => a.rank - b.rank ||
      a.entry.name.localeCompare(b.entry.name) ||
      a.entry.id.localeCompare(b.entry.id))
    .map((s) => s.entry);
}

/* ------------------------------------------------------------------ */
/* Sections in document order                                          */
/* ------------------------------------------------------------------ */

export interface WorldSectionRef {
  id: string;
  title: string;
  /** Chapter/group the section belongs to; "" when ungrouped. */
  chapterId: string;
  /** Open kind vocabulary ("scene", "chapter", "verse", …). */
  kind: string;
  /** Word count when known; null when not supplied. Word share is
   *  reported only when every section carries one. */
  wordCount: number | null;
  /** Story-time ordinal of the section, when known. Assertions
   *  without their own storyTime inherit this for window checks. */
  storyTime: number | null;
}

export function sanitizeWorldSection(raw: unknown): WorldSectionRef | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return {
    id,
    title: cleanText(raw.title, 200),
    chapterId: cleanId(raw.chapterId),
    kind: cleanText(raw.kind, 60),
    wordCount: cleanCount(raw.wordCount, 10_000_000),
    storyTime: cleanStoryTime(raw.storyTime),
  };
}

export interface SanitizedWorldSections {
  sections: WorldSectionRef[];
  /** Ids that appeared more than once; the first occurrence is kept,
   *  because document order is positional. */
  duplicateIds: string[];
  /** Entries dropped as unusable (no id). */
  dropped: number;
}

export function sanitizeWorldSections(raw: unknown): SanitizedWorldSections {
  if (!Array.isArray(raw)) return { sections: [], duplicateIds: [], dropped: 0 };
  const sections: WorldSectionRef[] = [];
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeWorldSection(item);
    if (!section) { dropped++; continue; }
    if (seen.has(section.id)) {
      if (!duplicateIds.includes(section.id)) duplicateIds.push(section.id);
      continue;
    }
    seen.add(section.id);
    sections.push(section);
  }
  return { sections, duplicateIds, dropped };
}

/* ------------------------------------------------------------------ */
/* Assertions (writer-tagged claim in a section)                       */
/* ------------------------------------------------------------------ */

/** One tagged appearance of an entry in a section. A section may
 *  carry several assertions for the same entry (applies, then
 *  breaks), so assertions have their own ids. */
export interface WorldAssertion {
  id: string;
  entryId: string;
  sectionId: string;
  relation: WorldRelation;
  evidence: WorldEvidenceMode;
  prominence: WorldProminence;
  /** Story-time of this appearance; null inherits the section's. */
  storyTime: number | null;
  /** Writer note ("the ferry toll is refused"). */
  note: string;
  /** Optional evidence excerpt pinned by the writer. Stored as
   *  given (whitespace-collapsed); never searched or scored. */
  pinnedEvidence: string;
  updatedAt: number;
}

/** Sanitize untrusted data. Null = unusable (no id/entry/section).
 *  Unknown relation/evidence become "unspecified" and a missing
 *  prominence becomes 2: the tag's existence is the writer's signal,
 *  so a partial tag is kept rather than dropped. */
export function sanitizeWorldAssertion(raw: unknown): WorldAssertion | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const entryId = cleanId(raw.entryId);
  const sectionId = cleanId(raw.sectionId);
  if (!id || !entryId || !sectionId) return null;
  return {
    id,
    entryId,
    sectionId,
    relation: cleanRelation(raw.relation),
    evidence: cleanEvidence(raw.evidence),
    prominence: clampWorldProminence(raw.prominence) ?? 2,
    storyTime: cleanStoryTime(raw.storyTime),
    note: cleanText(raw.note, 280),
    pinnedEvidence: cleanText(raw.pinnedEvidence, 500),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; duplicate ids keep the later record. Capped. */
export function sanitizeWorldAssertions(raw: unknown): WorldAssertion[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, WorldAssertion>();
  for (const item of raw) {
    const assertion = sanitizeWorldAssertion(item);
    if (assertion) byId.set(assertion.id, assertion);
  }
  return [...byId.values()].slice(0, MAX_WORLD_ASSERTIONS);
}

/** Insert or replace one assertion by id. Pure; invalid = no-op. */
export function upsertWorldAssertion(
  assertions: readonly WorldAssertion[],
  raw: unknown,
): { ok: boolean; assertions: WorldAssertion[] } {
  const assertion = sanitizeWorldAssertion(raw);
  if (!assertion) return { ok: false, assertions: [...assertions] };
  const rest = assertions.filter((a) => a.id !== assertion.id);
  if (rest.length >= MAX_WORLD_ASSERTIONS) {
    return { ok: false, assertions: [...assertions] };
  }
  return { ok: true, assertions: [...rest, assertion] };
}

export function removeWorldAssertion(
  assertions: readonly WorldAssertion[],
  assertionId: string,
): WorldAssertion[] {
  return assertions.filter((a) => a.id !== assertionId);
}

export function worldAssertionsForEntry(
  assertions: readonly WorldAssertion[],
  entryId: string,
): WorldAssertion[] {
  return assertions.filter((a) => a.entryId === entryId);
}

export function worldAssertionsForSection(
  assertions: readonly WorldAssertion[],
  sectionId: string,
): WorldAssertion[] {
  return assertions.filter((a) => a.sectionId === sectionId);
}

export interface PrunedWorldAssertions {
  assertions: WorldAssertion[];
  pruned: number;
  /** Pruned because the entry no longer exists. */
  orphanEntryCount: number;
  /** Pruned because the section no longer exists. An assertion
   *  missing both counts once, under orphanEntryCount. */
  orphanSectionCount: number;
}

/** Drop assertions pointing at deleted entries/sections. */
export function pruneWorldAssertions(
  assertions: readonly WorldAssertion[],
  entryIds: readonly string[],
  sectionIds: readonly string[],
): PrunedWorldAssertions {
  const entries = new Set(entryIds);
  const sections = new Set(sectionIds);
  const kept: WorldAssertion[] = [];
  let orphanEntryCount = 0;
  let orphanSectionCount = 0;
  for (const assertion of assertions) {
    if (!entries.has(assertion.entryId)) { orphanEntryCount++; continue; }
    if (!sections.has(assertion.sectionId)) { orphanSectionCount++; continue; }
    kept.push(assertion);
  }
  return {
    assertions: kept,
    pruned: assertions.length - kept.length,
    orphanEntryCount,
    orphanSectionCount,
  };
}

/* ------------------------------------------------------------------ */
/* Structured claims, validity, supersession, exceptions               */
/* ------------------------------------------------------------------ */

/** Shallow claim normalization: case, whitespace, one leading
 *  article, one trailing full stop. Synonyms are never guessed. */
export function normalizeWorldClaimPart(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/^(?:the|a|an)\s+/, "")
    .replace(/\.$/, "")
    .trim();
}

/** Value key: claim-part normalization plus digit commas removed
 *  ("1,000" = "1000") and pure numbers canonicalized ("3.0" = "3").
 *  Number words are not converted ("three" ≠ "3"). */
export function worldValueKey(value: string): string {
  const base = normalizeWorldClaimPart(value).replace(/(\d),(?=\d)/g, "$1");
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(base)) {
    const n = Number(base);
    if (Number.isFinite(n)) return String(n);
  }
  return base;
}

/** "subject␀predicate" when both parts are present, else null. */
export function worldClaimKey(
  claim: Pick<WorldEntry, "subject" | "predicate">,
): string | null {
  const subject = normalizeWorldClaimPart(claim.subject);
  const predicate = normalizeWorldClaimPart(claim.predicate);
  return subject && predicate ? `${subject}\u0000${predicate}` : null;
}

/** All three structured parts present (the entry can be compared). */
export const hasWorldStructuredClaim = (entry: WorldEntry): boolean =>
  worldClaimKey(entry) !== null && worldValueKey(entry.value) !== "";

/** Some but not all structured parts present — reported, not used. */
export const hasWorldPartialClaim = (entry: WorldEntry): boolean => {
  const parts = [entry.subject, entry.predicate, entry.value]
    .filter((p) => normalizeWorldClaimPart(p) !== "").length;
  return parts > 0 && parts < 3;
};

export const worldValidityWindowValid = (
  entry: Pick<WorldEntry, "validFrom" | "validTo">,
): boolean =>
  entry.validFrom === null || entry.validTo === null ||
  entry.validFrom <= entry.validTo;

/** Inclusive windows overlap; null is unbounded. An inverted window
 *  overlaps nothing (it is reported separately). */
export function worldValidityOverlaps(
  a: Pick<WorldEntry, "validFrom" | "validTo">,
  b: Pick<WorldEntry, "validFrom" | "validTo">,
): boolean {
  if (!worldValidityWindowValid(a) || !worldValidityWindowValid(b)) {
    return false;
  }
  const from = Math.max(a.validFrom ?? -Infinity, b.validFrom ?? -Infinity);
  const to = Math.min(a.validTo ?? Infinity, b.validTo ?? Infinity);
  return from <= to;
}

/** Does the entry's window cover a story-time? Null time = unknown
 *  (null out), an inverted window covers nothing. */
export function worldEntryCoversStoryTime(
  entry: Pick<WorldEntry, "validFrom" | "validTo">,
  storyTime: number | null,
): boolean | null {
  if (storyTime === null || !Number.isFinite(storyTime)) return null;
  if (!worldValidityWindowValid(entry)) return false;
  return (entry.validFrom === null || storyTime >= entry.validFrom) &&
    (entry.validTo === null || storyTime <= entry.validTo);
}

/** Entries whose window covers the time and whose scope overlaps
 *  the given scope (global when omitted), in ledger order. Retired
 *  and superseded entries are excluded unless asked for. */
export function worldEntriesAtStoryTime(
  entries: readonly WorldEntry[],
  storyTime: number,
  options: { scope?: string; includeInactive?: boolean } = {},
): WorldEntry[] {
  const scope = options.scope ?? "";
  return searchWorldEntries(entries, "").filter((entry) =>
    (options.includeInactive ||
      (entry.status !== "retired" && entry.status !== "superseded")) &&
    worldEntryCoversStoryTime(entry, storyTime) === true &&
    worldScopesOverlap(entry.scope, scope));
}

export interface WorldSupersessionChain {
  entryId: string;
  /** The entry, then each entry it supersedes, newest first. Stops
   *  before repeating an id in a cycle or following a dangling id. */
  chainIds: string[];
  /** Ids forming a cycle, in walk order; empty when acyclic. */
  cycleIds: string[];
  /** Supersedes id that names no entry (or the unknown start id). */
  danglingId: string | null;
}

export function worldSupersessionChain(
  entries: readonly WorldEntry[],
  entryId: string,
): WorldSupersessionChain {
  const byId = new Map(entries.map((e) => [e.id, e]));
  if (!byId.has(entryId)) {
    return { entryId, chainIds: [], cycleIds: [], danglingId: entryId };
  }
  const chainIds: string[] = [];
  const seenAt = new Map<string, number>();
  let current: string | null = entryId;
  let danglingId: string | null = null;
  let cycleIds: string[] = [];
  while (current !== null) {
    const seenIndex = seenAt.get(current);
    if (seenIndex !== undefined) {
      cycleIds = chainIds.slice(seenIndex);
      break;
    }
    const entry = byId.get(current);
    if (!entry) { danglingId = current; break; }
    seenAt.set(current, chainIds.length);
    chainIds.push(current);
    current = entry.supersedesId === "" ? null : entry.supersedesId;
  }
  return { entryId, chainIds, cycleIds, danglingId };
}

/** True when `entryId` replaces `olderId` directly or through a
 *  chain. An entry does not supersede itself, even in a cycle. */
export function worldSupersedesTransitively(
  entries: readonly WorldEntry[],
  entryId: string,
  olderId: string,
): boolean {
  if (entryId === olderId) return false;
  return worldSupersessionChain(entries, entryId).chainIds
    .slice(1).includes(olderId);
}

export interface WorldExceptionPair {
  exceptionId: string;
  parentId: string;
  /** Exception scope sits inside the parent's scope. A wider
   *  exception swallows its parent wherever they overlap. */
  scopeWithinParent: boolean;
  validityOverlaps: boolean;
}

/** Declared exception links that resolve to a different entry. */
export function worldExceptionPairs(
  entries: readonly WorldEntry[],
): WorldExceptionPair[] {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const pairs: WorldExceptionPair[] = [];
  for (const entry of entries) {
    if (!entry.exceptionOfId || entry.exceptionOfId === entry.id) continue;
    const parent = byId.get(entry.exceptionOfId);
    if (!parent) continue;
    pairs.push({
      exceptionId: entry.id,
      parentId: parent.id,
      scopeWithinParent: worldScopeContains(parent.scope, entry.scope),
      validityOverlaps: worldValidityOverlaps(entry, parent),
    });
  }
  return pairs.sort((a, b) =>
    a.parentId.localeCompare(b.parentId) ||
    a.exceptionId.localeCompare(b.exceptionId));
}

/* ------------------------------------------------------------------ */
/* Claim conflicts and duplicates                                      */
/* ------------------------------------------------------------------ */

/** How a disagreement reads. Only settled-vs-settled is a conflict
 *  proper; tentative/disputed alternatives may be the design. */
export type WorldClaimConflictKind =
  | "settled-conflict"
  | "disputed-alternative"
  | "tentative-alternative";

export interface WorldClaimPair {
  aId: string;
  bId: string;
  kind: WorldClaimConflictKind;
  aValue: string;
  bValue: string;
}

export interface WorldClaimGroup {
  /** Deterministic identity: claim key + sorted entry ids. */
  id: string;
  claimKey: string;
  /** Display subject/predicate from the first entry in input order. */
  subject: string;
  predicate: string;
  kind: WorldClaimConflictKind;
  entryIds: string[];
  values: { value: string; valueKey: string; entryIds: string[] }[];
  pairs: WorldClaimPair[];
}

export interface WorldDuplicateGroup {
  id: string;
  claimKey: string;
  subject: string;
  predicate: string;
  value: string;
  entryIds: string[];
}

const CONFLICT_KIND_ORDER: Record<WorldClaimConflictKind, number> = {
  "settled-conflict": 0,
  "disputed-alternative": 1,
  "tentative-alternative": 2,
};

const classifyConflictPair = (
  a: WorldEntry, b: WorldEntry,
): WorldClaimConflictKind =>
  a.status === "settled" && b.status === "settled"
    ? "settled-conflict"
    : a.status === "disputed" || b.status === "disputed"
      ? "disputed-alternative"
      : "tentative-alternative";

/** Entries eligible for claim comparison: structured claim present,
 *  not superseded/retired (history does not contradict the present). */
const claimEligible = (entries: readonly WorldEntry[]): WorldEntry[] =>
  entries.filter((e) =>
    hasWorldStructuredClaim(e) &&
    e.status !== "superseded" && e.status !== "retired");

interface ClaimEdge { a: WorldEntry; b: WorldEntry; kind: WorldClaimConflictKind }

/** Pairwise comparable edges: same claim key, overlapping scope and
 *  validity, not an exception pair, neither superseding the other.
 *  `sameValue` picks duplicates (true) or conflicts (false). */
function claimEdges(
  entries: readonly WorldEntry[],
  sameValue: boolean,
): ClaimEdge[] {
  const eligible = claimEligible(entries);
  const ancestors = new Map<string, Set<string>>();
  for (const entry of eligible) {
    ancestors.set(entry.id, new Set(
      worldSupersessionChain(entries, entry.id).chainIds.slice(1)));
  }
  const edges: ClaimEdge[] = [];
  for (let i = 0; i < eligible.length; i++) {
    for (let j = i + 1; j < eligible.length; j++) {
      const a = eligible[i];
      const b = eligible[j];
      if (worldClaimKey(a) !== worldClaimKey(b)) continue;
      const valuesEqual = worldValueKey(a.value) === worldValueKey(b.value);
      if (valuesEqual !== sameValue) continue;
      if (!worldScopesOverlap(a.scope, b.scope)) continue;
      if (!worldValidityOverlaps(a, b)) continue;
      if (a.exceptionOfId === b.id || b.exceptionOfId === a.id) continue;
      if (ancestors.get(a.id)?.has(b.id) ||
          ancestors.get(b.id)?.has(a.id)) continue;
      edges.push({ a, b, kind: classifyConflictPair(a, b) });
    }
  }
  return edges;
}

/** Connected components over claim edges, entry ids in input order. */
function claimComponents(
  entries: readonly WorldEntry[],
  edges: readonly ClaimEdge[],
): { members: WorldEntry[]; edges: ClaimEdge[] }[] {
  const adjacency = new Map<string, Set<string>>();
  const byId = new Map(entries.map((e) => [e.id, e]));
  for (const edge of edges) {
    for (const [from, to] of [[edge.a.id, edge.b.id], [edge.b.id, edge.a.id]]) {
      let set = adjacency.get(from);
      if (!set) { set = new Set(); adjacency.set(from, set); }
      set.add(to);
    }
  }
  const inputOrder = new Map(entries.map((e, i) => [e.id, i]));
  const visited = new Set<string>();
  const components: { members: WorldEntry[]; edges: ClaimEdge[] }[] = [];
  for (const startId of adjacency.keys()) {
    if (visited.has(startId)) continue;
    const memberIds: string[] = [];
    const queue = [startId];
    visited.add(startId);
    while (queue.length > 0) {
      const id = queue.pop() as string;
      memberIds.push(id);
      for (const next of adjacency.get(id) ?? []) {
        if (!visited.has(next)) { visited.add(next); queue.push(next); }
      }
    }
    memberIds.sort((x, y) =>
      (inputOrder.get(x) ?? 0) - (inputOrder.get(y) ?? 0));
    const memberSet = new Set(memberIds);
    components.push({
      members: memberIds
        .map((id) => byId.get(id))
        .filter((e): e is WorldEntry => e !== undefined),
      edges: edges.filter(
        (e) => memberSet.has(e.a.id) && memberSet.has(e.b.id)),
    });
  }
  return components;
}

/** Structured claims that disagree where their scopes and validity
 *  windows overlap. Declared exceptions and supersession chains are
 *  resolved before anything is called a conflict, and tentative or
 *  in-world-disputed alternatives are labelled as such. Groups are
 *  connected components, so claims that never actually overlap are
 *  never lumped together. */
export function findWorldClaimConflicts(
  entries: readonly WorldEntry[],
): WorldClaimGroup[] {
  const groups: WorldClaimGroup[] = [];
  for (const component of claimComponents(entries, claimEdges(entries, false))) {
    const { members, edges } = component;
    const claimKey = worldClaimKey(members[0]) as string;
    const kind = edges
      .map((e) => e.kind)
      .sort((x, y) => CONFLICT_KIND_ORDER[x] - CONFLICT_KIND_ORDER[y])[0];
    const valueMap = new Map<string, { value: string; entryIds: string[] }>();
    for (const member of members) {
      const valueKey = worldValueKey(member.value);
      let bucket = valueMap.get(valueKey);
      if (!bucket) {
        bucket = { value: member.value, entryIds: [] };
        valueMap.set(valueKey, bucket);
      }
      bucket.entryIds.push(member.id);
    }
    const entryIds = members.map((m) => m.id);
    groups.push({
      id: `${claimKey}::${[...entryIds].sort().join(",")}`,
      claimKey,
      subject: members[0].subject,
      predicate: members[0].predicate,
      kind,
      entryIds,
      values: [...valueMap.entries()]
        .map(([valueKey, bucket]) => ({ valueKey, ...bucket }))
        .sort((x, y) => x.valueKey.localeCompare(y.valueKey)),
      pairs: edges.map((e) => ({
        aId: e.a.id, bId: e.b.id, kind: e.kind,
        aValue: e.a.value, bValue: e.b.value,
      })),
    });
  }
  return groups.sort((a, b) =>
    CONFLICT_KIND_ORDER[a.kind] - CONFLICT_KIND_ORDER[b.kind] ||
    a.subject.localeCompare(b.subject) ||
    a.predicate.localeCompare(b.predicate) ||
    a.id.localeCompare(b.id));
}

/** The same structured claim recorded more than once where scopes
 *  and windows overlap — restatement, which may be deliberate
 *  (a regional wording of a global fact) or a merge candidate. */
export function findWorldClaimDuplicates(
  entries: readonly WorldEntry[],
): WorldDuplicateGroup[] {
  const groups: WorldDuplicateGroup[] = [];
  for (const component of claimComponents(entries, claimEdges(entries, true))) {
    const { members } = component;
    const claimKey = worldClaimKey(members[0]) as string;
    const entryIds = members.map((m) => m.id);
    groups.push({
      id: `${claimKey}::${[...entryIds].sort().join(",")}`,
      claimKey,
      subject: members[0].subject,
      predicate: members[0].predicate,
      value: members[0].value,
      entryIds,
    });
  }
  return groups.sort((a, b) =>
    a.subject.localeCompare(b.subject) ||
    a.predicate.localeCompare(b.predicate) ||
    a.id.localeCompare(b.id));
}

/* ------------------------------------------------------------------ */
/* Presence shapes (descriptive catalog)                               */
/* ------------------------------------------------------------------ */

export type WorldPresenceShape =
  | "absent"
  | "single"
  | "bookended"
  | "sustained"
  | "early"
  | "late"
  | "clustered"
  | "intermittent";

export interface WorldPresenceShapeDef {
  id: WorldPresenceShape;
  name: string;
  description: string;
}

/** Every shape an entry's asserted presence can take. No shape ranks
 *  above another; a fact stated once in chapter one and relied on
 *  silently ever after is a different design from a rule applied on
 *  every page, not a worse one. */
export const WORLD_PRESENCE_SHAPES: readonly WorldPresenceShapeDef[] = [
  { id: "absent", name: "Absent",
    description: "Declared but not asserted in any section yet — bible-only canon." },
  { id: "single", name: "Single appearance",
    description: "Asserted in exactly one section." },
  { id: "bookended", name: "Bookended",
    description: "Present in the opening and closing thirds with the middle third unasserted: planted, left, and returned to." },
  { id: "sustained", name: "Sustained",
    description: "Asserted in at least 70% of sections: load-bearing throughout." },
  { id: "early", name: "Early",
    description: "All asserted sections fall in the first third of the document." },
  { id: "late", name: "Late-emerging",
    description: "All asserted sections fall in the final third of the document." },
  { id: "clustered", name: "Clustered",
    description: "Asserted sections form one dense stretch (at least 75% of its span) covering at most half the document." },
  { id: "intermittent", name: "Intermittent",
    description: "Asserted sections recur across the document with gaps, without settling into one stretch." },
];

export function worldPresenceShapeById(
  id: string,
): WorldPresenceShapeDef | null {
  return WORLD_PRESENCE_SHAPES.find((s) => s.id === id) ?? null;
}

/** Segment (0 opening, 1 middle, 2 closing) of a section index,
 *  splitting the document into thirds by section count. */
export const worldSegmentOf = (index: number, sectionCount: number): 0 | 1 | 2 =>
  sectionCount <= 0
    ? 0
    : (Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2);

export const WORLD_SEGMENTS = ["opening", "middle", "closing"] as const;
export type WorldSegmentId = (typeof WORLD_SEGMENTS)[number];

/** Name the shape of asserted presence. Rules apply in this order,
 *  so classification is deterministic: absent → single → bookended
 *  (opening + closing thirds, middle empty) → sustained (spread
 *  ≥ 0.7) → early (last position ≤ 1/3) → late (first position
 *  ≥ 2/3) → clustered (density in first–last span ≥ 0.75 and span
 *  ≤ half the document) → intermittent. Positions are index/(n−1). */
export function classifyWorldPresenceShape(
  presentIndexes: readonly number[],
  sectionCount: number,
): WorldPresenceShape {
  const present = [...new Set(presentIndexes)]
    .filter((i) => i >= 0 && i < sectionCount)
    .sort((a, b) => a - b);
  if (present.length === 0 || sectionCount <= 0) return "absent";
  if (present.length === 1) return "single";
  const segments = new Set(present.map((i) => worldSegmentOf(i, sectionCount)));
  if (segments.has(0) && segments.has(2) && !segments.has(1)) {
    return "bookended";
  }
  if (present.length / sectionCount >= 0.7) return "sustained";
  const firstPos = positionOf(present[0], sectionCount);
  const lastPos = positionOf(present[present.length - 1], sectionCount);
  if (lastPos <= 1 / 3) return "early";
  if (firstPos >= 2 / 3) return "late";
  const span = present[present.length - 1] - present[0] + 1;
  if (present.length / span >= 0.75 && span <= sectionCount / 2) {
    return "clustered";
  }
  return "intermittent";
}

/* ------------------------------------------------------------------ */
/* Per-entry track                                                     */
/* ------------------------------------------------------------------ */

export interface WorldReturn {
  entryId: string;
  sectionId: string;
  sectionIndex: number;
  /** 0..1 through the document. */
  position: number;
  previousSectionId: string;
  /** Whole sections with no assertion between the appearances. */
  absentSections: number;
}

export interface WorldRun {
  startSectionId: string;
  endSectionId: string;
  startIndex: number;
  endIndex: number;
  /** Consecutive asserted sections in the run. */
  length: number;
}

export interface WorldSegmentProfile {
  segment: WorldSegmentId;
  sectionCount: number;
  assertedCount: number;
  /** assertedCount / entry's asserted sections. */
  shareOfEntry: number;
  /** assertedCount / sectionCount. */
  coverage: number;
}

export interface WorldEntryTrack {
  entryId: string;
  name: string;
  kind: WorldEntryKind;
  domain: WorldDomain;
  status: WorldStatus;
  /** Assertions for this entry in known sections. */
  assertionCount: number;
  /** Distinct asserted sections, document order. */
  sectionIds: string[];
  sectionCount: number;
  /** sectionCount / document section count, 0..1. */
  spread: number;
  /** Share of document words in asserted sections. Null unless
   *  every section carries a word count and the total is positive. */
  wordShare: number | null;
  first: { sectionId: string; sectionIndex: number; position: number } | null;
  last: { sectionId: string; sectionIndex: number; position: number } | null;
  /** Longest run of whole unasserted sections between first and
   *  last appearance. Null when asserted in fewer than two. */
  longestAbsence: number | null;
  returns: WorldReturn[];
  runs: WorldRun[];
  longestRun: WorldRun | null;
  segments: WorldSegmentProfile[];
  relationCounts: Record<WorldRelation, number>;
  evidenceCounts: Record<WorldEvidenceMode, number>;
  prominenceCounts: Record<WorldProminence, number>;
  meanProminence: number | null;
  foregroundCount: number;
  distinctRelations: number;
  firstRelation: WorldRelation | null;
  lastRelation: WorldRelation | null;
  /** First section that establishes or reveals the entry. */
  establishedAt: { sectionId: string; sectionIndex: number } | null;
  /** Assertions that lean on the claim (reinforces/applies/tests/
   *  bends/breaks/retires) before it is established or revealed —
   *  or anywhere, when it never is. Questions and unspecified tags
   *  do not count: doubting a mystery before its reveal is normal.
   *  Use-before-establishment is reported, not faulted. */
  preEstablishmentAssertionIds: string[];
  preEstablishmentSectionIds: string[];
  bendCount: number;
  breakCount: number;
  questionCount: number;
  /** (bends + breaks) / assertionCount: how often the claim is
   *  qualified or violated where it appears. */
  exceptionShare: number;
  /** Assertions whose effective story-time falls outside the
   *  entry's validity window (flashbacks can explain these). */
  outsideValidityAssertionIds: string[];
  outsideValiditySectionIds: string[];
  shape: WorldPresenceShape;
  shapeName: string;
  summary: string;
}

const emptyRelationCounts = (): Record<WorldRelation, number> => ({
  establishes: 0, reinforces: 0, applies: 0, tests: 0, bends: 0,
  breaks: 0, questions: 0, reveals: 0, retires: 0, unspecified: 0,
});
const emptyEvidenceCounts = (): Record<WorldEvidenceMode, number> => ({
  shown: 0, told: 0, rumored: 0, documented: 0, inferred: 0,
  unspecified: 0,
});

const ESTABLISHING: ReadonlySet<WorldRelation> =
  new Set(["establishes", "reveals"]);
const LEANING: ReadonlySet<WorldRelation> = new Set([
  "reinforces", "applies", "tests", "bends", "breaks", "retires",
]);

interface PlacedAssertion {
  assertion: WorldAssertion;
  sectionIndex: number;
}

function buildTrack(
  entry: WorldEntry,
  placed: readonly PlacedAssertion[],
  sections: readonly WorldSectionRef[],
  returnAfter: number,
  wordTotal: number | null,
): WorldEntryTrack {
  const ordered = [...placed].sort((a, b) => a.sectionIndex - b.sectionIndex);
  const presentIndexes = [...new Set(ordered.map((p) => p.sectionIndex))]
    .sort((a, b) => a - b);
  const sectionIds = presentIndexes.map((i) => sections[i].id);
  const sectionCount = presentIndexes.length;
  const assertionCount = ordered.length;

  const relationCounts = emptyRelationCounts();
  const evidenceCounts = emptyEvidenceCounts();
  const prominenceCounts: Record<WorldProminence, number> = { 1: 0, 2: 0, 3: 0 };
  for (const { assertion } of ordered) {
    relationCounts[assertion.relation]++;
    evidenceCounts[assertion.evidence]++;
    prominenceCounts[assertion.prominence]++;
  }

  const returns: WorldReturn[] = [];
  let longestAbsence: number | null = null;
  for (let i = 1; i < presentIndexes.length; i++) {
    const absent = presentIndexes[i] - presentIndexes[i - 1] - 1;
    longestAbsence = longestAbsence === null
      ? absent : Math.max(longestAbsence, absent);
    if (absent >= returnAfter) {
      returns.push({
        entryId: entry.id,
        sectionId: sections[presentIndexes[i]].id,
        sectionIndex: presentIndexes[i],
        position: positionOf(presentIndexes[i], sections.length),
        previousSectionId: sections[presentIndexes[i - 1]].id,
        absentSections: absent,
      });
    }
  }

  const runs: WorldRun[] = [];
  for (const index of presentIndexes) {
    const lastRun = runs[runs.length - 1];
    if (lastRun && index === lastRun.endIndex + 1) {
      lastRun.endIndex = index;
      lastRun.endSectionId = sections[index].id;
      lastRun.length++;
    } else {
      runs.push({
        startSectionId: sections[index].id,
        endSectionId: sections[index].id,
        startIndex: index,
        endIndex: index,
        length: 1,
      });
    }
  }
  const longestRun = runs.length === 0 ? null
    : runs.reduce((best, run) => (run.length > best.length ? run : best));

  const segments: WorldSegmentProfile[] = WORLD_SEGMENTS.map(
    (segment, segmentIndex) => {
      const inSegment = sections.filter(
        (_, i) => worldSegmentOf(i, sections.length) === segmentIndex).length;
      const asserted = presentIndexes.filter(
        (i) => worldSegmentOf(i, sections.length) === segmentIndex).length;
      return {
        segment,
        sectionCount: inSegment,
        assertedCount: asserted,
        shareOfEntry: share(asserted, sectionCount),
        coverage: share(asserted, inSegment),
      };
    });

  const establishing = ordered.find(
    (p) => ESTABLISHING.has(p.assertion.relation));
  const establishedAt = establishing
    ? {
        sectionId: sections[establishing.sectionIndex].id,
        sectionIndex: establishing.sectionIndex,
      }
    : null;
  const preEstablishment = ordered.filter((p) =>
    LEANING.has(p.assertion.relation) &&
    (establishedAt === null || p.sectionIndex < establishedAt.sectionIndex));

  const outsideValidity = ordered.filter((p) => {
    const storyTime = p.assertion.storyTime ??
      sections[p.sectionIndex].storyTime;
    return worldEntryCoversStoryTime(entry, storyTime) === false;
  });

  const shape = classifyWorldPresenceShape(presentIndexes, sections.length);
  const shapeName = worldPresenceShapeById(shape)?.name ?? shape;
  const wordShare = wordTotal !== null && wordTotal > 0
    ? share(
        presentIndexes.reduce(
          (sum, i) => sum + (sections[i].wordCount ?? 0), 0),
        wordTotal)
    : null;
  const meanProminence = assertionCount === 0 ? null
    : round2(ordered.reduce((s, p) => s + p.assertion.prominence, 0) /
        assertionCount);

  const summaryParts = [
    `${entry.name}: asserted in ${sectionCount} of ${sections.length} ` +
      `sections (${shapeName.toLowerCase()}), ${assertionCount} ` +
      `assertion${assertionCount === 1 ? "" : "s"}.`,
  ];
  if (relationCounts.bends > 0 || relationCounts.breaks > 0) {
    summaryParts.push(
      `${relationCounts.bends} bend${relationCounts.bends === 1 ? "" : "s"}, ` +
      `${relationCounts.breaks} break${relationCounts.breaks === 1 ? "" : "s"}.`);
  }
  if (preEstablishment.length > 0) {
    summaryParts.push(establishedAt
      ? `Used in ${preEstablishment.length} assertion` +
        `${preEstablishment.length === 1 ? "" : "s"} before it is established.`
      : "Used without an establishing or revealing assertion.");
  }

  return {
    entryId: entry.id,
    name: entry.name,
    kind: entry.kind,
    domain: entry.domain,
    status: entry.status,
    assertionCount,
    sectionIds,
    sectionCount,
    spread: share(sectionCount, sections.length),
    wordShare,
    first: sectionCount === 0 ? null : {
      sectionId: sectionIds[0],
      sectionIndex: presentIndexes[0],
      position: positionOf(presentIndexes[0], sections.length),
    },
    last: sectionCount === 0 ? null : {
      sectionId: sectionIds[sectionCount - 1],
      sectionIndex: presentIndexes[sectionCount - 1],
      position: positionOf(presentIndexes[sectionCount - 1], sections.length),
    },
    longestAbsence,
    returns,
    runs,
    longestRun,
    segments,
    relationCounts,
    evidenceCounts,
    prominenceCounts,
    meanProminence,
    foregroundCount: prominenceCounts[3],
    distinctRelations: WORLD_RELATIONS
      .filter((r) => relationCounts[r] > 0).length,
    firstRelation: ordered[0]?.assertion.relation ?? null,
    lastRelation: ordered[assertionCount - 1]?.assertion.relation ?? null,
    establishedAt,
    preEstablishmentAssertionIds: preEstablishment.map((p) => p.assertion.id),
    preEstablishmentSectionIds: [...new Set(
      preEstablishment.map((p) => sections[p.sectionIndex].id))],
    bendCount: relationCounts.bends,
    breakCount: relationCounts.breaks,
    questionCount: relationCounts.questions,
    exceptionShare: share(
      relationCounts.bends + relationCounts.breaks, assertionCount),
    outsideValidityAssertionIds: outsideValidity.map((p) => p.assertion.id),
    outsideValiditySectionIds: [...new Set(
      outsideValidity.map((p) => sections[p.sectionIndex].id))],
    shape,
    shapeName,
    summary: summaryParts.join(" "),
  };
}

/* ------------------------------------------------------------------ */
/* Whole-ledger analysis                                               */
/* ------------------------------------------------------------------ */

export interface WorldDomainProfile {
  domain: WorldDomain;
  entryCount: number;
  settledCount: number;
  assertionCount: number;
  /** Distinct sections asserting any entry in this domain. */
  coveredSectionCount: number;
  entryIds: string[];
}

export interface WorldConcentration {
  /** Shannon entropy over assertion shares, in nats. */
  entropy: number;
  /** exp(entropy): how many entries the assertions act like. */
  effectiveEntryCount: number;
  topEntryId: string | null;
  topShare: number;
}

export interface WorldCoOccurrence {
  aId: string;
  bId: string;
  /** Sections asserting both entries. */
  sectionCount: number;
  /** sectionCount / sections asserting either entry. */
  jaccard: number;
}

export interface WorldAmbiguousTerm {
  /** Normalized term shared by more than one entry. */
  term: string;
  entryIds: string[];
}

export interface WorldCompleteness {
  entriesWithStatement: number;
  statementShare: number;
  entriesWithStructuredClaim: number;
  structuredClaimShare: number;
  entriesWithPartialClaim: number;
  entriesWithDeclaredTerms: number;
  ruleCount: number;
  /** Rules carrying a cost, limit, or consequence. */
  rulesWithConstraint: number;
  ruleConstraintShare: number;
  /** Live entries (not superseded/retired) never asserted. */
  neverAssertedEntryIds: string[];
  /** Asserted live entries with no establishes/reveals assertion. */
  neverEstablishedEntryIds: string[];
}

export interface WorldAnalysis {
  entryCount: number;
  statusCounts: Record<WorldStatus, number>;
  kindCounts: Record<WorldEntryKind, number>;
  domainCounts: Record<WorldDomain, number>;
  visibilityCounts: Record<WorldVisibility, number>;
  sectionCount: number;
  /** Assertions counted (known entry and section). */
  assertionCount: number;
  /** Assertions dropped from derivations (unknown entry/section). */
  orphanAssertionCount: number;
  coveredSectionCount: number;
  /** coveredSectionCount / sectionCount. */
  coverage: number;
  uncoveredSectionIds: string[];
  tracks: WorldEntryTrack[];
  conflicts: WorldClaimGroup[];
  settledConflictCount: number;
  alternativeCount: number;
  duplicates: WorldDuplicateGroup[];
  exceptionPairs: WorldExceptionPair[];
  domainProfiles: WorldDomainProfile[];
  concentration: WorldConcentration;
  coOccurrences: WorldCoOccurrence[];
  ambiguousTerms: WorldAmbiguousTerm[];
  completeness: WorldCompleteness;
  notes: WorldDepthNote[];
}

export interface AnalyzeWorldOptions {
  /** Absence (whole sections) required for a return. Default 2. */
  returnAfterAbsentSections?: number;
  /** Co-occurrence pairs kept, most-shared first. Default 50. */
  maxCoOccurrences?: number;
}

const countBy = <T extends string>(
  values: readonly T[], catalog: readonly T[],
): Record<T, number> => {
  const counts = Object.fromEntries(catalog.map((c) => [c, 0])) as
    Record<T, number>;
  for (const value of values) counts[value]++;
  return counts;
};

function worldNotes(
  entries: readonly WorldEntry[],
  tracks: readonly WorldEntryTrack[],
  conflicts: readonly WorldClaimGroup[],
  duplicates: readonly WorldDuplicateGroup[],
  exceptionPairs: readonly WorldExceptionPair[],
  ambiguousTerms: readonly WorldAmbiguousTerm[],
  orphanAssertionCount: number,
): WorldDepthNote[] {
  const notes: WorldDepthNote[] = [];
  const byId = new Map(entries.map((e) => [e.id, e]));
  const push = (
    code: string, severity: "warn" | "info",
    message: string, refId: string | null,
  ): void => { notes.push({ code, severity, message, refId }); };

  const nameGroups = new Map<string, WorldEntry[]>();
  for (const entry of entries) {
    const key = worldNameKey(entry.name);
    const group = nameGroups.get(key) ?? [];
    group.push(entry);
    nameGroups.set(key, group);
  }
  for (const group of nameGroups.values()) {
    if (group.length > 1) {
      push("duplicate-name", "warn",
        `${group.length} entries share the name “${group[0].name}”; ` +
        "term hits and tags cannot tell them apart by name alone.",
        group[0].id);
    }
  }

  for (const entry of entries) {
    if (!entry.statement) {
      push("entry-without-statement", "info",
        `“${entry.name}” has no statement yet; the name is carrying the claim.`,
        entry.id);
    }
    if (hasWorldPartialClaim(entry)) {
      push("partial-structured-claim", "warn",
        `“${entry.name}” has a partial structured claim; subject, ` +
        "predicate, and value are all needed before it can be " +
        "compared with other claims.", entry.id);
    }
    if (!worldValidityWindowValid(entry)) {
      push("invalid-validity-window", "warn",
        `“${entry.name}” has an inverted validity window ` +
        `(${entry.validFrom} to ${entry.validTo}); it overlaps ` +
        "nothing and covers no story-time until the dates are read again.",
        entry.id);
    }
    if (entry.exceptionOfId === entry.id && entry.exceptionOfId !== "") {
      push("self-exception", "warn",
        `“${entry.name}” is recorded as an exception to itself.`, entry.id);
    } else if (entry.exceptionOfId && !byId.has(entry.exceptionOfId)) {
      push("dangling-exception", "warn",
        `“${entry.name}” is an exception to a missing entry ` +
        `(${entry.exceptionOfId}).`, entry.id);
    }
    if (entry.supersedesId === entry.id && entry.supersedesId !== "") {
      push("self-supersession", "warn",
        `“${entry.name}” is recorded as superseding itself.`, entry.id);
    } else if (entry.supersedesId && !byId.has(entry.supersedesId)) {
      push("dangling-supersession", "warn",
        `“${entry.name}” supersedes a missing entry ` +
        `(${entry.supersedesId}).`, entry.id);
    }
  }

  const cycleKeys = new Set<string>();
  for (const entry of entries) {
    const chain = worldSupersessionChain(entries, entry.id);
    // A one-entry cycle is the self-supersession already noted above.
    if (chain.cycleIds.length > 1) {
      const key = [...chain.cycleIds].sort().join(",");
      if (!cycleKeys.has(key)) {
        cycleKeys.add(key);
        push("supersession-cycle", "warn",
          "Supersession links form a cycle among " +
          chain.cycleIds.map((id) => `“${byId.get(id)?.name ?? id}”`)
            .join(", ") +
          "; none of them can be the current version.", chain.cycleIds[0]);
      }
    }
  }

  for (const pair of exceptionPairs) {
    if (!pair.scopeWithinParent) {
      push("exception-scope-wider-than-parent", "warn",
        `Exception “${byId.get(pair.exceptionId)?.name ?? pair.exceptionId}” ` +
        `is scoped wider than “${byId.get(pair.parentId)?.name ?? pair.parentId}”; ` +
        "wherever they overlap, the exception is the rule.", pair.exceptionId);
    }
    if (!pair.validityOverlaps) {
      push("exception-outside-parent-window", "info",
        `Exception “${byId.get(pair.exceptionId)?.name ?? pair.exceptionId}” ` +
        "never overlaps its parent's validity window; the two claims " +
        "do not meet in story-time.", pair.exceptionId);
    }
  }

  for (const group of conflicts) {
    const values = group.values.map((v) => `“${v.value}”`).join(" vs ");
    if (group.kind === "settled-conflict") {
      push("settled-claim-conflict", "warn",
        `Settled claims disagree: ${group.subject} ${group.predicate} ` +
        `${values}, where their scopes and windows overlap.`,
        group.entryIds[0]);
    } else {
      push("claim-alternative", "info",
        `Alternatives on record: ${group.subject} ${group.predicate} ` +
        `${values} (${group.kind === "disputed-alternative"
          ? "disputed in-world" : "at least one tentative"}).`,
        group.entryIds[0]);
    }
  }
  for (const group of duplicates) {
    push("duplicate-claim", "info",
      `The claim ${group.subject} ${group.predicate} “${group.value}” ` +
      `is recorded ${group.entryIds.length} times where scopes and ` +
      "windows overlap; restatement or a merge candidate.",
      group.entryIds[0]);
  }

  const exceptionParentIds = new Set(exceptionPairs.map((p) => p.parentId));
  for (const track of tracks) {
    const entry = byId.get(track.entryId);
    if (!entry) continue;
    const live = entry.status !== "superseded" && entry.status !== "retired";
    if (live && track.assertionCount === 0) {
      push("entry-never-asserted", "info",
        `“${entry.name}” is declared but asserted in no section; ` +
        "bible-only canon so far.", entry.id);
    }
    if (track.preEstablishmentAssertionIds.length > 0) {
      push("used-before-established", "info",
        track.establishedAt
          ? `“${entry.name}” is leaned on in ` +
            `${track.preEstablishmentSectionIds.length} section` +
            `${track.preEstablishmentSectionIds.length === 1 ? "" : "s"} ` +
            "before the section that establishes or reveals it."
          : `“${entry.name}” is leaned on without an establishing or ` +
            "revealing assertion anywhere.", entry.id);
    }
    if (track.breakCount > 0 && !exceptionParentIds.has(entry.id)) {
      push("breaks-without-exception", "info",
        `“${entry.name}” is broken in ${track.breakCount} assertion` +
        `${track.breakCount === 1 ? "" : "s"} with no declared ` +
        "exception entry; the break may be the point, or an " +
        "exception waiting to be named.", entry.id);
    }
    if (track.outsideValidityAssertionIds.length > 0) {
      push("asserted-outside-validity", "info",
        `“${entry.name}” is asserted at a story-time outside its ` +
        `validity window in ${track.outsideValiditySectionIds.length} ` +
        `section${track.outsideValiditySectionIds.length === 1 ? "" : "s"}; ` +
        "a flashback or a date to re-read.", entry.id);
    }
  }

  for (const ambiguous of ambiguousTerms) {
    push("ambiguous-term", "info",
      `The term “${ambiguous.term}” belongs to ${ambiguous.entryIds.length} ` +
      "entries; surface hits for it cannot be assigned by name alone.",
      ambiguous.entryIds[0]);
  }
  if (orphanAssertionCount > 0) {
    push("orphan-assertions", "warn",
      `${orphanAssertionCount} assertion` +
      `${orphanAssertionCount === 1 ? "" : "s"} point at a missing ` +
      "entry or section and were left out of the derivations.", null);
  }
  return notes;
}

/** Derive the whole-ledger picture. Assertions pointing at unknown
 *  entries/sections are counted as orphans and excluded; everything
 *  else is reported, including retired entries' tracks. */
export function analyzeWorld(
  entries: readonly WorldEntry[],
  assertions: readonly WorldAssertion[],
  sections: readonly WorldSectionRef[],
  options: AnalyzeWorldOptions = {},
): WorldAnalysis {
  const returnAfter = clampInt(
    options.returnAfterAbsentSections,
    DEFAULT_WORLD_RETURN_ABSENT_SECTIONS, 1, 1000);
  const maxCoOccurrences = clampInt(options.maxCoOccurrences, 50, 0, 500);
  const entryIds = new Set(entries.map((e) => e.id));
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));

  const placedByEntry = new Map<string, PlacedAssertion[]>();
  const entriesBySection = new Map<number, Set<string>>();
  let assertionCount = 0;
  let orphanAssertionCount = 0;
  for (const assertion of assertions) {
    const index = sectionIndex.get(assertion.sectionId);
    if (!entryIds.has(assertion.entryId) || index === undefined) {
      orphanAssertionCount++;
      continue;
    }
    assertionCount++;
    const placed = placedByEntry.get(assertion.entryId) ?? [];
    placed.push({ assertion, sectionIndex: index });
    placedByEntry.set(assertion.entryId, placed);
    const here = entriesBySection.get(index) ?? new Set<string>();
    here.add(assertion.entryId);
    entriesBySection.set(index, here);
  }

  const wordTotal = sections.length > 0 &&
      sections.every((s) => s.wordCount !== null)
    ? sections.reduce((sum, s) => sum + (s.wordCount ?? 0), 0)
    : null;
  const tracks = entries.map((entry) => buildTrack(
    entry, placedByEntry.get(entry.id) ?? [], sections,
    returnAfter, wordTotal));
  const trackById = new Map(tracks.map((t) => [t.entryId, t]));

  const coveredIndexes = new Set(entriesBySection.keys());
  const uncoveredSectionIds = sections
    .filter((_, i) => !coveredIndexes.has(i)).map((s) => s.id);

  const conflicts = findWorldClaimConflicts(entries);
  const duplicates = findWorldClaimDuplicates(entries);
  const exceptionPairs = worldExceptionPairs(entries);

  const domainProfiles: WorldDomainProfile[] = WORLD_DOMAINS.map((domain) => {
    const inDomain = entries.filter((e) => e.domain === domain);
    const covered = new Set<string>();
    let domainAssertions = 0;
    for (const entry of inDomain) {
      const track = trackById.get(entry.id);
      if (!track) continue;
      domainAssertions += track.assertionCount;
      for (const sectionId of track.sectionIds) covered.add(sectionId);
    }
    return {
      domain,
      entryCount: inDomain.length,
      settledCount: inDomain.filter((e) => e.status === "settled").length,
      assertionCount: domainAssertions,
      coveredSectionCount: covered.size,
      entryIds: inDomain.map((e) => e.id),
    };
  });

  let entropy = 0;
  let topEntryId: string | null = null;
  let topShare = 0;
  if (assertionCount > 0) {
    for (const track of tracks) {
      if (track.assertionCount === 0) continue;
      const p = track.assertionCount / assertionCount;
      entropy -= p * Math.log(p);
      if (p > topShare) { topShare = p; topEntryId = track.entryId; }
    }
  }
  const concentration: WorldConcentration = {
    entropy: round4(entropy),
    effectiveEntryCount: assertionCount === 0 ? 0 : round2(Math.exp(entropy)),
    topEntryId,
    topShare: round4(topShare),
  };

  const pairCounts = new Map<string, WorldCoOccurrence>();
  for (const here of entriesBySection.values()) {
    const ids = [...here].sort();
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const key = `${ids[i]}\u0000${ids[j]}`;
        const pair = pairCounts.get(key) ?? {
          aId: ids[i], bId: ids[j], sectionCount: 0, jaccard: 0,
        };
        pair.sectionCount++;
        pairCounts.set(key, pair);
      }
    }
  }
  const coOccurrences = [...pairCounts.values()]
    .map((pair) => {
      const aSections = new Set(trackById.get(pair.aId)?.sectionIds ?? []);
      const bSections = trackById.get(pair.bId)?.sectionIds ?? [];
      const union = new Set([...aSections, ...bSections]).size;
      return { ...pair, jaccard: share(pair.sectionCount, union) };
    })
    .sort((a, b) => b.sectionCount - a.sectionCount ||
      b.jaccard - a.jaccard ||
      a.aId.localeCompare(b.aId) || a.bId.localeCompare(b.bId))
    .slice(0, maxCoOccurrences);

  const termOwners = new Map<string, string[]>();
  for (const entry of entries) {
    for (const term of effectiveWorldTerms(entry)) {
      const key = term.toLowerCase();
      const owners = termOwners.get(key) ?? [];
      if (!owners.includes(entry.id)) owners.push(entry.id);
      termOwners.set(key, owners);
    }
  }
  const ambiguousTerms: WorldAmbiguousTerm[] = [...termOwners.entries()]
    .filter(([, owners]) => owners.length > 1)
    .map(([term, owners]) => ({ term, entryIds: owners }))
    .sort((a, b) => a.term.localeCompare(b.term));

  const liveTracks = tracks.filter(
    (t) => t.status !== "superseded" && t.status !== "retired");
  const rules = entries.filter((e) => e.kind === "rule");
  const rulesWithConstraint = rules.filter(
    (e) => e.cost !== "" || e.limit !== "" || e.consequence !== "").length;
  const completeness: WorldCompleteness = {
    entriesWithStatement: entries.filter((e) => e.statement !== "").length,
    statementShare: share(
      entries.filter((e) => e.statement !== "").length, entries.length),
    entriesWithStructuredClaim: entries.filter(hasWorldStructuredClaim).length,
    structuredClaimShare: share(
      entries.filter(hasWorldStructuredClaim).length, entries.length),
    entriesWithPartialClaim: entries.filter(hasWorldPartialClaim).length,
    entriesWithDeclaredTerms: entries.filter((e) => e.terms.length > 0).length,
    ruleCount: rules.length,
    rulesWithConstraint,
    ruleConstraintShare: share(rulesWithConstraint, rules.length),
    neverAssertedEntryIds: liveTracks
      .filter((t) => t.assertionCount === 0).map((t) => t.entryId),
    neverEstablishedEntryIds: liveTracks
      .filter((t) => t.assertionCount > 0 && t.establishedAt === null)
      .map((t) => t.entryId),
  };

  return {
    entryCount: entries.length,
    statusCounts: countBy(entries.map((e) => e.status), WORLD_STATUSES),
    kindCounts: countBy(entries.map((e) => e.kind), WORLD_ENTRY_KINDS),
    domainCounts: countBy(entries.map((e) => e.domain), WORLD_DOMAINS),
    visibilityCounts: countBy(
      entries.map((e) => e.visibility), WORLD_VISIBILITIES),
    sectionCount: sections.length,
    assertionCount,
    orphanAssertionCount,
    coveredSectionCount: coveredIndexes.size,
    coverage: share(coveredIndexes.size, sections.length),
    uncoveredSectionIds,
    tracks,
    conflicts,
    settledConflictCount: conflicts
      .filter((g) => g.kind === "settled-conflict").length,
    alternativeCount: conflicts
      .filter((g) => g.kind !== "settled-conflict").length,
    duplicates,
    exceptionPairs,
    domainProfiles,
    concentration,
    coOccurrences,
    ambiguousTerms,
    completeness,
    notes: worldNotes(
      entries, tracks, conflicts, duplicates, exceptionPairs,
      ambiguousTerms, orphanAssertionCount),
  };
}

/** One entry's track from an analysis, or null. */
export function worldTrackFor(
  analysis: WorldAnalysis,
  entryId: string,
): WorldEntryTrack | null {
  return analysis.tracks.find((t) => t.entryId === entryId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Term surface scan (evidence, never an assertion)                    */
/* ------------------------------------------------------------------ */

export interface WorldSectionText {
  sectionId: string;
  text: string;
}

export interface WorldTermHit {
  entryId: string;
  sectionId: string;
  /** Index of the section in the supplied text order. */
  sectionIndex: number;
  /** Character offsets within the section text, [start, end). */
  start: number;
  end: number;
  /** 0-based line within the section text. */
  line: number;
  /** The text as written in the document. */
  matchedText: string;
  /** The declared term (or entry name) that matched. */
  term: string;
}

export interface WorldTermEntryTotal {
  entryId: string;
  hitCount: number;
  /** Sections with at least one hit, in supplied text order. */
  sectionIds: string[];
  /** Hit count per section, aligned with the supplied texts. */
  countsBySection: number[];
}

export interface WorldTermScan {
  /** All hits, text order then offset then entry id. */
  hits: WorldTermHit[];
  byEntry: WorldTermEntryTotal[];
  sectionCount: number;
}

const WORD_CHAR = /[\p{L}\p{N}_]/u;
const escapeRegExp = (s: string): string =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface TermCandidate extends WorldTermHit {
  termLength: number;
}

/** All raw matches of one term in one section, whole-word/phrase
 *  bounded, case-insensitive. A trailing possessive ("Vess's") is
 *  allowed and excluded from the span. */
function findTermMatches(
  entryId: string,
  term: string,
  section: WorldSectionText,
  sectionIndex: number,
): TermCandidate[] {
  const text = section.text ?? "";
  if (!text || !term) return [];
  const pattern = term.split(/\s+/).map(escapeRegExp).join("\\s+");
  const regex = new RegExp(pattern, "giu");
  const firstIsWord = WORD_CHAR.test(term[0]);
  const lastIsWord = WORD_CHAR.test(term[term.length - 1]);
  const newlines: number[] = [];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") newlines.push(i);
  const lineAt = (offset: number): number => {
    let lo = 0;
    let hi = newlines.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (newlines[mid] < offset) lo = mid + 1; else hi = mid;
    }
    return lo;
  };
  const out: TermCandidate[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (match[0].length === 0) { regex.lastIndex++; continue; }
    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";
    const beforeOk = !firstIsWord || !WORD_CHAR.test(before);
    const possessive = lastIsWord &&
      /^['’](?:s(?![\p{L}\p{N}_])|(?![\p{L}\p{N}_]))/u
        .test(text.slice(end, end + 3));
    const afterOk = !lastIsWord || !WORD_CHAR.test(after) || possessive;
    if (!beforeOk || !afterOk) continue;
    out.push({
      entryId,
      sectionId: section.sectionId,
      sectionIndex,
      start,
      end,
      line: lineAt(start),
      matchedText: match[0],
      term,
      termLength: term.length,
    });
  }
  return out;
}

/** Count term hits per entry (name plus declared terms). Overlaps
 *  resolve longest-term-wins WITHIN an entry; entries are scanned
 *  independently, so one word may belong to two entries and is
 *  counted for both — see ambiguousTerms in the analysis. */
export function scanWorldTerms(
  entries: readonly WorldEntry[],
  texts: readonly WorldSectionText[],
): WorldTermScan {
  const hits: WorldTermHit[] = [];
  const byEntry: WorldTermEntryTotal[] = [];

  for (const entry of entries) {
    const candidates: TermCandidate[] = [];
    texts.forEach((section, sectionIndex) => {
      for (const term of effectiveWorldTerms(entry)) {
        candidates.push(...findTermMatches(entry.id, term, section, sectionIndex));
      }
    });
    const ranked = candidates.sort((a, b) =>
      a.sectionIndex - b.sectionIndex ||
      b.termLength - a.termLength ||
      a.start - b.start ||
      a.term.localeCompare(b.term));
    const accepted: TermCandidate[] = [];
    const takenBySection = new Map<number, { start: number; end: number }[]>();
    for (const candidate of ranked) {
      const taken = takenBySection.get(candidate.sectionIndex) ?? [];
      if (taken.some((t) => candidate.start < t.end && t.start < candidate.end)) {
        continue;
      }
      taken.push({ start: candidate.start, end: candidate.end });
      takenBySection.set(candidate.sectionIndex, taken);
      accepted.push(candidate);
    }
    const mine = accepted
      .sort((a, b) => a.sectionIndex - b.sectionIndex || a.start - b.start)
      .map(({ termLength: _termLength, ...hit }) => hit);
    hits.push(...mine);
    const countsBySection = texts.map(() => 0);
    for (const hit of mine) countsBySection[hit.sectionIndex]++;
    byEntry.push({
      entryId: entry.id,
      hitCount: mine.length,
      sectionIds: texts
        .filter((_, i) => countsBySection[i] > 0)
        .map((s) => s.sectionId),
      countsBySection,
    });
  }

  hits.sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    a.start - b.start ||
    a.entryId.localeCompare(b.entryId));
  return { hits, byEntry, sectionCount: texts.length };
}

/** Term hits for one section (for highlighting), optionally one entry. */
export function worldTermHitsInSection(
  scan: WorldTermScan,
  sectionId: string,
  entryId?: string,
): WorldTermHit[] {
  return scan.hits.filter((h) =>
    h.sectionId === sectionId &&
    (entryId === undefined || h.entryId === entryId));
}

export interface WorldTermCoverageEntry {
  entryId: string;
  termHitCount: number;
  /** Asserted sections that also contain a term hit. */
  assertedWithTermSectionIds: string[];
  /** Asserted with no term hit: the claim is at work without being
   *  named — shown, inferred, or carried by its consequences. */
  assertedWithoutTermSectionIds: string[];
  /** Term hits in unasserted sections: places to look, not proof
   *  the claim is asserted there. */
  termWithoutAssertionSectionIds: string[];
  neitherCount: number;
}

export interface WorldTermCoverage {
  entries: WorldTermCoverageEntry[];
  notes: WorldDepthNote[];
}

/** Cross-tabulate writer assertions against term hits, per entry,
 *  over the given sections. The scan's texts are matched by section
 *  id, so a section missing from the scan simply has no hits. */
export function worldTermCoverage(
  entries: readonly WorldEntry[],
  assertions: readonly WorldAssertion[],
  sections: readonly WorldSectionRef[],
  scan: WorldTermScan,
): WorldTermCoverage {
  const sectionIds = new Set(sections.map((s) => s.id));
  const coverageEntries: WorldTermCoverageEntry[] = [];
  const notes: WorldDepthNote[] = [];

  for (const entry of entries) {
    const asserted = new Set(
      assertions
        .filter((a) => a.entryId === entry.id && sectionIds.has(a.sectionId))
        .map((a) => a.sectionId));
    const total = scan.byEntry.find((t) => t.entryId === entry.id);
    const termed = new Set(
      (total?.sectionIds ?? []).filter((id) => sectionIds.has(id)));
    const assertedWithTermSectionIds: string[] = [];
    const assertedWithoutTermSectionIds: string[] = [];
    const termWithoutAssertionSectionIds: string[] = [];
    let neitherCount = 0;
    for (const section of sections) {
      const isAsserted = asserted.has(section.id);
      const hasTerm = termed.has(section.id);
      if (isAsserted && hasTerm) assertedWithTermSectionIds.push(section.id);
      else if (isAsserted) assertedWithoutTermSectionIds.push(section.id);
      else if (hasTerm) termWithoutAssertionSectionIds.push(section.id);
      else neitherCount++;
    }
    coverageEntries.push({
      entryId: entry.id,
      termHitCount: total?.hitCount ?? 0,
      assertedWithTermSectionIds,
      assertedWithoutTermSectionIds,
      termWithoutAssertionSectionIds,
      neitherCount,
    });
    if (termWithoutAssertionSectionIds.length > 0) {
      notes.push({
        code: "term-without-assertion",
        severity: "info",
        refId: entry.id,
        message: `Terms for “${entry.name}” appear in ` +
          `${termWithoutAssertionSectionIds.length} unasserted ` +
          `section${termWithoutAssertionSectionIds.length === 1 ? "" : "s"}; ` +
          "a term hit is a place to look, not an assertion.",
      });
    }
    if (assertedWithoutTermSectionIds.length > 0) {
      notes.push({
        code: "assertion-without-term",
        severity: "info",
        refId: entry.id,
        message: `“${entry.name}” is asserted in ` +
          `${assertedWithoutTermSectionIds.length} ` +
          `section${assertedWithoutTermSectionIds.length === 1 ? "" : "s"} ` +
          "with no term present; the claim is at work without being named there.",
      });
    }
  }
  return { entries: coverageEntries, notes };
}

/* ------------------------------------------------------------------ */
/* Chapter / kind group profiles                                       */
/* ------------------------------------------------------------------ */

export interface WorldGroupProfile {
  /** Chapter id or kind; "" is the ungrouped bucket. */
  groupId: string;
  sectionCount: number;
  coveredSectionCount: number;
  assertionCount: number;
  /** Assertion count per entry id (only entries asserted here). */
  entryCounts: Record<string, number>;
  /** Entries tied for the highest count here; empty when uncovered. */
  dominantEntryIds: string[];
}

/** World assertions grouped by chapter or by section kind, in
 *  first-appearance order of the groups. */
export function worldGroupProfiles(
  entries: readonly WorldEntry[],
  assertions: readonly WorldAssertion[],
  sections: readonly WorldSectionRef[],
  groupBy: "chapter" | "kind",
): WorldGroupProfile[] {
  const entryIds = new Set(entries.map((e) => e.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const bySection = new Map<string, WorldAssertion[]>();
  for (const assertion of assertions) {
    if (!entryIds.has(assertion.entryId) ||
        !sectionIds.has(assertion.sectionId)) continue;
    const list = bySection.get(assertion.sectionId) ?? [];
    list.push(assertion);
    bySection.set(assertion.sectionId, list);
  }
  const groups = new Map<string, WorldGroupProfile>();
  for (const section of sections) {
    const groupId = groupBy === "chapter" ? section.chapterId : section.kind;
    let group = groups.get(groupId);
    if (!group) {
      group = {
        groupId,
        sectionCount: 0,
        coveredSectionCount: 0,
        assertionCount: 0,
        entryCounts: {},
        dominantEntryIds: [],
      };
      groups.set(groupId, group);
    }
    group.sectionCount++;
    const here = bySection.get(section.id) ?? [];
    if (here.length > 0) group.coveredSectionCount++;
    group.assertionCount += here.length;
    for (const assertion of here) {
      group.entryCounts[assertion.entryId] =
        (group.entryCounts[assertion.entryId] ?? 0) + 1;
    }
  }
  for (const group of groups.values()) {
    const counts = Object.values(group.entryCounts);
    if (counts.length > 0) {
      const max = Math.max(...counts);
      group.dominantEntryIds = entries
        .map((e) => e.id)
        .filter((id) => group.entryCounts[id] === max);
    }
  }
  return [...groups.values()];
}

/* ------------------------------------------------------------------ */
/* Combined report                                                     */
/* ------------------------------------------------------------------ */

export interface WorldDepthInput {
  entries: readonly WorldEntry[];
  assertions: readonly WorldAssertion[];
  sections: readonly WorldSectionRef[];
  /** Section texts for the term scan; omit to skip term derivations. */
  texts?: readonly WorldSectionText[];
  options?: AnalyzeWorldOptions;
}

export interface WorldDepthReport {
  headline: {
    entryCount: number;
    settledCount: number;
    sectionCount: number;
    assertionCount: number;
    coveredSectionCount: number;
    coverage: number;
    settledConflictCount: number;
    alternativeCount: number;
    duplicateCount: number;
    neverAssertedCount: number;
    topEntryId: string | null;
    effectiveEntryCount: number;
    termHitCount: number | null;
  };
  analysis: WorldAnalysis;
  termScan: WorldTermScan | null;
  termCoverage: WorldTermCoverage | null;
  byChapter: WorldGroupProfile[];
  byKind: WorldGroupProfile[];
  notes: WorldDepthNote[];
}

export function buildWorldDepthReport(
  input: WorldDepthInput,
): WorldDepthReport {
  const analysis = analyzeWorld(
    input.entries, input.assertions, input.sections, input.options ?? {});
  const termScan = input.texts
    ? scanWorldTerms(input.entries, input.texts) : null;
  const termCoverage = termScan
    ? worldTermCoverage(
        input.entries, input.assertions, input.sections, termScan)
    : null;
  return {
    headline: {
      entryCount: analysis.entryCount,
      settledCount: analysis.statusCounts.settled,
      sectionCount: analysis.sectionCount,
      assertionCount: analysis.assertionCount,
      coveredSectionCount: analysis.coveredSectionCount,
      coverage: analysis.coverage,
      settledConflictCount: analysis.settledConflictCount,
      alternativeCount: analysis.alternativeCount,
      duplicateCount: analysis.duplicates.length,
      neverAssertedCount: analysis.completeness.neverAssertedEntryIds.length,
      topEntryId: analysis.concentration.topEntryId,
      effectiveEntryCount: analysis.concentration.effectiveEntryCount,
      termHitCount: termScan ? termScan.hits.length : null,
    },
    analysis,
    termScan,
    termCoverage,
    byChapter: worldGroupProfiles(
      input.entries, input.assertions, input.sections, "chapter"),
    byKind: worldGroupProfiles(
      input.entries, input.assertions, input.sections, "kind"),
    notes: [...analysis.notes, ...(termCoverage?.notes ?? [])],
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface WorldTrackDelta {
  entryId: string;
  name: string;
  statusBefore: WorldStatus;
  statusAfter: WorldStatus;
  statusChanged: boolean;
  assertionCountBefore: number;
  assertionCountAfter: number;
  assertionCountDelta: number;
  spreadBefore: number;
  spreadAfter: number;
  shapeBefore: WorldPresenceShape;
  shapeAfter: WorldPresenceShape;
  shapeChanged: boolean;
  breakCountBefore: number;
  breakCountAfter: number;
}

export interface WorldAnalysisComparison {
  /** Entries present in both snapshots, largest absolute change first. */
  deltas: WorldTrackDelta[];
  addedEntryIds: string[];
  removedEntryIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  assertionCountBefore: number;
  assertionCountAfter: number;
  settledConflictCountBefore: number;
  settledConflictCountAfter: number;
  /** Conflict group ids only in the later / earlier snapshot. */
  newConflictIds: string[];
  resolvedConflictIds: string[];
}

/** Compare two analyses (e.g. before/after a consistency pass).
 *  Pure arithmetic on the derivations; neither snapshot is the
 *  standard, and a resolved conflict is a change, not a grade. */
export function compareWorldAnalyses(
  before: WorldAnalysis,
  after: WorldAnalysis,
): WorldAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.entryId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.entryId, t]));
  const deltas: WorldTrackDelta[] = [];
  for (const [entryId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(entryId);
    if (!beforeTrack) continue;
    deltas.push({
      entryId,
      name: afterTrack.name,
      statusBefore: beforeTrack.status,
      statusAfter: afterTrack.status,
      statusChanged: beforeTrack.status !== afterTrack.status,
      assertionCountBefore: beforeTrack.assertionCount,
      assertionCountAfter: afterTrack.assertionCount,
      assertionCountDelta:
        afterTrack.assertionCount - beforeTrack.assertionCount,
      spreadBefore: beforeTrack.spread,
      spreadAfter: afterTrack.spread,
      shapeBefore: beforeTrack.shape,
      shapeAfter: afterTrack.shape,
      shapeChanged: beforeTrack.shape !== afterTrack.shape,
      breakCountBefore: beforeTrack.breakCount,
      breakCountAfter: afterTrack.breakCount,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.assertionCountDelta) - Math.abs(a.assertionCountDelta) ||
    a.entryId.localeCompare(b.entryId));
  const beforeConflicts = new Set(before.conflicts.map((g) => g.id));
  const afterConflicts = new Set(after.conflicts.map((g) => g.id));
  return {
    deltas,
    addedEntryIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedEntryIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    assertionCountBefore: before.assertionCount,
    assertionCountAfter: after.assertionCount,
    settledConflictCountBefore: before.settledConflictCount,
    settledConflictCountAfter: after.settledConflictCount,
    newConflictIds: [...afterConflicts]
      .filter((id) => !beforeConflicts.has(id)).sort(),
    resolvedConflictIds: [...beforeConflicts]
      .filter((id) => !afterConflicts.has(id)).sort(),
  };
}
