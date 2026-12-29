// Bias / license gates (wave 3, lane 5) — pure auditors, no I/O.
//
// Plan §4.7 / §9.6-9.7 acceptance, made executable as one gate module
// the test suite (tests/bias-license-gates.test.ts) runs against the
// real tree:
//
//  1. Every engine flag names its tradition — on the flag itself and
//     in its Why — carries provenance in a clean license lane, names
//     how to turn it off, and is a description, never an error, grade,
//     score, or severity. Error language in flag copy is a gate
//     failure, so dialect/code-switch fixtures can assert "no errors"
//     mechanically instead of by eyeballing output.
//  2. No restricted-license (SA / NC / reciprocal) text markers in src
//     datasets. The scanner runs over every src text file (stricter
//     than datasets alone); the only exemptions are the three
//     non-dataset mentions pinned in LICENSE_MARKER_ALLOWLIST, each
//     scoped to specific marker ids so the exemption cannot shelter
//     actual dataset text. Marker patterns are assembled from
//     fragments so this file does not match its own scanner and needs
//     no exemption of its own.
//  3. Readability label completeness: every shipped tool surface
//     resolves to a plain-language registry label, or — for the few
//     surfaces that still carry only a local name+explanation — is
//     reported as locally labeled so the test can pin that set
//     exactly and it cannot grow silently.
//
// Nothing here touches the DOM, storage, the network, or the
// filesystem; callers feed it descriptions, file texts, and surface
// inventories. Contrast floors live in src/design/readability.ts and
// are gated from the same test file against the shipped tokens.css.

import type { EngineFlag, LensDescription, Provenance } from "./types";

/* ------------------------------------------------------------------ */
/* 1. Flags name their tradition; no error language                    */
/* ------------------------------------------------------------------ */

/** License lanes allowed to ship in engine/dataset provenance. */
export const CLEAN_LICENSE_LANES: readonly Provenance["licenseLane"][] = [
  "original",
  "public-domain-facts",
  "open-license",
];

/** The only flag kinds that exist. There is deliberately no "error". */
export const ALLOWED_FLAG_KINDS: readonly EngineFlag["kind"][] = [
  "observation",
  "convention-note",
  "variety-note",
];

/**
 * Keys a flag must never grow. A score/severity/error field would turn
 * description into grading (§4.0), whatever the copy around it says.
 */
export const FORBIDDEN_FLAG_KEYS: readonly string[] = [
  "error",
  "severity",
  "score",
  "rank",
  "grade",
  "level",
  "correct",
  "fix",
];

/**
 * Phrases that frame a writer's language as wrong. Deliberately
 * phrase-shaped, not single words: honest copy may say a feature is
 * "never treated as a mistake" — that is the opposite claim and must
 * not trip the gate — while "is a mistake", "incorrect", "bad
 * grammar", or "must fix" always fail.
 */
const ERROR_LANGUAGE: readonly { id: string; pattern: RegExp }[] = [
  { id: "incorrect", pattern: /\bincorrect(ly)?\b/i },
  { id: "ungrammatical", pattern: /\bungrammatical\b/i },
  { id: "grammar-error", pattern: /\b(grammar|spelling|usage) error\b/i },
  { id: "error-flag", pattern: /\berror flag\b/i },
  { id: "is-a-mistake", pattern: /\b(is|are) (a )?mistakes?\b/i },
  { id: "is-wrong", pattern: /\bis wrong\b/i },
  { id: "wrong-form", pattern: /\bwrong (grammar|word|spelling|form)\b/i },
  { id: "bad-grammar", pattern: /\b(bad|broken) (grammar|english)\b/i },
  { id: "proper-english", pattern: /\bproper english\b/i },
  { id: "must-fix", pattern: /\b(must|should) (fix|correct|change) (this|it|your)\b/i },
  { id: "fix-this", pattern: /\bfix (this|your) (line|grammar|word|spelling)\b/i },
];

/** The error-language phrase id found in `text`, or null when clean. */
export function errorLanguageIn(text: string): string | null {
  for (const { id, pattern } of ERROR_LANGUAGE) {
    if (pattern.test(text)) return id;
  }
  return null;
}

/**
 * Audit lens descriptions against the §4.7 bias invariants. Returns
 * human-readable issues; [] means every flag names its tradition,
 * carries a complete Why with clean-lane provenance and an off
 * switch, and no flag is framed as an error or grade. Unavailable
 * descriptions must carry a reason and zero flags (never fake flags).
 */
export function auditFlagTraditions(
  descriptions: readonly LensDescription[],
): string[] {
  const issues: string[] = [];
  for (const description of descriptions) {
    const where = `lens "${description.lensId}"`;
    if (!description.tradition.trim()) {
      issues.push(`${where}: description names no tradition`);
    }
    if (description.status === "unavailable") {
      if (description.flags.length > 0) {
        issues.push(`${where}: unavailable lens produced flags`);
      }
      if (!description.unavailableReason?.trim()) {
        issues.push(`${where}: unavailable lens gives no reason`);
      }
      continue;
    }
    if (
      description.tradition.trim() &&
      !description.summary.includes(description.tradition)
    ) {
      issues.push(`${where}: summary does not name its tradition`);
    }
    for (const flag of description.flags) {
      const at = `${where} flag "${flag.id}"`;
      if (flag.lensId !== description.lensId) {
        issues.push(`${at}: lensId does not match its description`);
      }
      if (!flag.tradition.trim()) {
        issues.push(`${at}: flag names no tradition`);
      } else if (flag.tradition !== description.tradition) {
        issues.push(
          `${at}: flag tradition "${flag.tradition}" differs from lens tradition "${description.tradition}"`,
        );
      }
      if (!ALLOWED_FLAG_KINDS.includes(flag.kind)) {
        issues.push(`${at}: kind "${flag.kind}" is not a descriptive kind`);
      }
      for (const key of FORBIDDEN_FLAG_KEYS) {
        if (key in flag) issues.push(`${at}: forbidden grading key "${key}"`);
      }
      if (!flag.message.trim()) issues.push(`${at}: empty message`);
      const messageError = errorLanguageIn(flag.message);
      if (messageError) {
        issues.push(`${at}: message uses error language (${messageError})`);
      }
      const why = flag.why;
      if (!why) {
        issues.push(`${at}: flag carries no Why`);
        continue;
      }
      if (why.lensId !== flag.lensId) issues.push(`${at}: Why lensId mismatch`);
      if (why.ruleId !== flag.ruleId) issues.push(`${at}: Why ruleId mismatch`);
      if (!why.tradition.trim()) {
        issues.push(`${at}: Why names no tradition`);
      } else if (why.tradition !== flag.tradition) {
        issues.push(`${at}: Why tradition differs from flag tradition`);
      }
      if (!why.lensName.trim() || !why.ruleLabel.trim()) {
        issues.push(`${at}: Why is missing lens name or rule label`);
      }
      if (!why.howToDisable.trim()) {
        issues.push(`${at}: Why gives no way to turn the lens off`);
      } else if (why.lensName && !why.howToDisable.includes(why.lensName)) {
        issues.push(`${at}: how-to-disable does not name the lens`);
      }
      if (why.assumptions.length === 0) {
        issues.push(`${at}: Why states no assumptions`);
      }
      if (why.limits.length === 0) issues.push(`${at}: Why states no limits`);
      const headlineError = errorLanguageIn(why.headline);
      if (headlineError) {
        issues.push(`${at}: Why headline uses error language (${headlineError})`);
      }
      issues.push(...provenanceIssues(why.provenance, at));
    }
  }
  return issues;
}

/** Provenance completeness + clean lane, for flags and dataset rows. */
export function provenanceIssues(
  provenance: Provenance | undefined,
  where: string,
): string[] {
  if (!provenance) return [`${where}: missing provenance`];
  const issues: string[] = [];
  if (!provenance.source?.trim()) issues.push(`${where}: provenance source is empty`);
  if (!provenance.version?.trim()) {
    issues.push(`${where}: provenance version is empty`);
  }
  if (!CLEAN_LICENSE_LANES.includes(provenance.licenseLane)) {
    issues.push(
      `${where}: license lane "${provenance.licenseLane}" is not a clean lane (${CLEAN_LICENSE_LANES.join(", ")})`,
    );
  }
  return issues;
}

/**
 * Audit a dataset table: every row carries complete provenance in a
 * clean lane. Rows are structural so engine tables, genre packs, and
 * lexicon entries (whose provenance adds fields) all fit.
 */
export function auditDatasetProvenance(
  rows: readonly { id?: string; provenance?: Provenance }[],
  table: string,
): string[] {
  if (rows.length === 0) return [`${table}: dataset is empty (gate would be vacuous)`];
  return rows.flatMap((row, index) =>
    provenanceIssues(row.provenance, `${table}[${row.id ?? index}]`),
  );
}

/* ------------------------------------------------------------------ */
/* 2. License-marker scan over src                                     */
/* ------------------------------------------------------------------ */

export interface LicenseMarker {
  id: string;
  /** What the marker would mean if it appeared in dataset text. */
  label: string;
  pattern: RegExp;
}

// Assembled from fragments: the literal marker text never appears in
// this file, so the scanner needs no self-exemption (see header).
const CC = "C" + "C";
const BY = "B" + "Y";
const SA = "S" + "A";
const NC = "N" + "C";
const ND = "N" + "D";
const GP_L = "G" + "PL";
const GNU = "G" + "NU";

export const LICENSE_MARKERS: readonly LicenseMarker[] = [
  {
    id: "cc-sa",
    label: "SA-licensed Creative Commons text",
    pattern: new RegExp(`\\b${CC}[-\\s]${BY}[-\\s]${SA}\\b`, "i"),
  },
  {
    id: "cc-nc",
    label: "NC-licensed Creative Commons text",
    pattern: new RegExp(`\\b${CC}[-\\s]${BY}[-\\s]${NC}\\b`, "i"),
  },
  {
    id: "cc-nd",
    label: "ND-licensed Creative Commons text",
    pattern: new RegExp(`\\b${CC}[-\\s]${BY}[-\\s]${ND}\\b`, "i"),
  },
  {
    id: "sa-terms",
    label: "SA licensing terms",
    pattern: /share[-\s]?alike/i,
  },
  {
    id: "nc-terms",
    label: "NC licensing terms",
    pattern: /non[-\s]?commercial/i,
  },
  {
    id: "gnu-family",
    label: "reciprocal-license (GNU-family) code or text",
    pattern: new RegExp(`\\b[AL]?${GP_L}(?:[-\\s]?v?\\d+(?:\\.\\d+)?)?\\b`, "i"),
  },
  {
    id: "fdl",
    label: "free-documentation-license text",
    pattern: new RegExp(`\\b${GNU[0]}FDL\\b`, "i"),
  },
  {
    id: "gnu-license",
    label: "GNU license text",
    pattern: new RegExp(
      `\\b${GNU} (?:Affero |Lesser )?(?:General Public|Free Documentation) License\\b`,
      "i",
    ),
  },
  {
    id: "reciprocal",
    label: "reciprocal licensing",
    pattern: new RegExp(`\\b${"copy" + "left"}\\b`, "i"),
  },
];

export interface LicenseMarkerExemption {
  /** Repo-relative path, forward slashes, e.g. "src/engine/types.ts". */
  path: string;
  /** Only these marker ids are exempt in this file; others still fail. */
  markerIds: readonly string[];
  /** Why this mention is not dataset text. Reviewed, not assumed. */
  reason: string;
}

/**
 * The complete, pinned exemption list. Every entry is a mention of a
 * license regime in order to exclude it or to name it as vocabulary —
 * never ingested text or data. Adding an entry is a deliberate,
 * reviewed act; the test pins this list so it cannot grow quietly.
 */
export const LICENSE_MARKER_ALLOWLIST: readonly LicenseMarkerExemption[] = [
  {
    path: "src/creative/pluginManifest.ts",
    markerIds: ["cc-sa", "cc-nc", "cc-nd", "sa-terms", "nc-terms"],
    reason:
      "SPDX id vocabulary for licenses a user may declare on their own plugin; names only, no dataset text or data ships under them.",
  },
  {
    path: "src/engine/types.ts",
    markerIds: ["sa-terms", "nc-terms", "reciprocal"],
    reason:
      "Provenance doc comment stating such material never enters the engine; an exclusion rule, not content.",
  },
  {
    path: "src/sync/webdav.ts",
    markerIds: ["gnu-family"],
    reason:
      "Comment noting a third-party server's license never enters the APK; the client code is original.",
  },
];

export interface LicenseMarkerHit {
  path: string;
  /** 1-based line number. */
  line: number;
  markerId: string;
  excerpt: string;
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "");
}

/**
 * Scan file texts for forbidden license markers. Exemptions apply
 * per (path, marker id) only: a reciprocal-license marker inside
 * the plugin manifest vocabulary file still fails, and an SA marker in
 * any dataset file always fails.
 */
export function scanLicenseMarkers(
  files: readonly { path: string; text: string }[],
  allowlist: readonly LicenseMarkerExemption[] = LICENSE_MARKER_ALLOWLIST,
): LicenseMarkerHit[] {
  const exempt = new Map<string, ReadonlySet<string>>(
    allowlist.map((entry) => [normalizePath(entry.path), new Set(entry.markerIds)]),
  );
  const hits: LicenseMarkerHit[] = [];
  for (const file of files) {
    const path = normalizePath(file.path);
    const exemptIds = exempt.get(path);
    file.text.split("\n").forEach((lineText, index) => {
      for (const marker of LICENSE_MARKERS) {
        if (exemptIds?.has(marker.id)) continue;
        if (marker.pattern.test(lineText)) {
          hits.push({
            path,
            line: index + 1,
            markerId: marker.id,
            excerpt: lineText.trim().slice(0, 160),
          });
        }
      }
    });
  }
  return hits;
}

/* ------------------------------------------------------------------ */
/* 3. Tool-surface label completeness                                  */
/* ------------------------------------------------------------------ */

/**
 * Plain-language budgets, mirroring READABILITY_STANDARD in
 * src/design/readability.ts. The test asserts the two stay equal so
 * this structural copy cannot drift from the standard.
 */
export const LABEL_GATE = {
  maxToolNameWords: 4,
  maxExplanationChars: 110,
} as const;

/** Structural slice of a readability ToolLabel (avoids a layer import). */
export interface ToolLabelLike {
  id: string;
  name: string;
  explanation: string;
  group: string;
  glance: string;
  keywords: readonly string[];
}

/** One shipped tool surface, wherever it is defined. */
export interface ToolSurface {
  id: string;
  /** Where the surface was found, e.g. "CanvasScreen TOOL_TABS". */
  source: string;
  /** Name carried at the definition site, when it has one. */
  localName?: string;
  /** One-line explanation carried at the definition site, when any. */
  localExplanation?: string;
}

export interface ToolSurfaceAudit {
  issues: string[];
  /** Surface ids resolved to a registry label. */
  registryCovered: string[];
  /**
   * Surface ids with only a local name+explanation and no registry
   * label. Not an issue by itself — the words are plain and present —
   * but reported so the caller can pin the set exactly.
   */
  locallyLabeled: string[];
  /** Surface ids with neither a registry label nor a local one. */
  unlabeled: string[];
}

function plainLabelIssues(
  where: string,
  name: string,
  explanation: string,
): string[] {
  const issues: string[] = [];
  if (!name.trim()) issues.push(`${where}: name is empty`);
  if (name.trim().split(/\s+/).filter(Boolean).length > LABEL_GATE.maxToolNameWords) {
    issues.push(
      `${where}: name "${name}" is longer than ${LABEL_GATE.maxToolNameWords} words`,
    );
  }
  const trimmed = explanation.trim();
  if (!trimmed) issues.push(`${where}: explanation is empty`);
  if (trimmed.includes("\n")) issues.push(`${where}: explanation is not one line`);
  if (trimmed.length > LABEL_GATE.maxExplanationChars) {
    issues.push(
      `${where}: explanation is ${trimmed.length} characters (max ${LABEL_GATE.maxExplanationChars})`,
    );
  }
  return issues;
}

/**
 * Resolve every shipped surface against the label registry. The same
 * surface id may be defined in several places (canvas tab + library
 * view); it is audited once, with all sources named. Registry labels
 * themselves are checked for plainness, glance text, known group,
 * and search keywords; duplicate registry ids are an issue.
 */
export function auditToolSurfaces(
  surfaces: readonly ToolSurface[],
  labels: readonly ToolLabelLike[],
  knownGroups: readonly string[],
): ToolSurfaceAudit {
  const issues: string[] = [];
  const labelById = new Map<string, ToolLabelLike>();
  for (const label of labels) {
    if (labelById.has(label.id)) {
      issues.push(`label registry: duplicate id "${label.id}"`);
    }
    labelById.set(label.id, label);
    issues.push(...plainLabelIssues(`label "${label.id}"`, label.name, label.explanation));
    if (!label.glance.trim()) {
      issues.push(`label "${label.id}": no at-a-glance result description`);
    }
    if (!knownGroups.includes(label.group)) {
      issues.push(`label "${label.id}": unknown group "${label.group}"`);
    }
    if (label.keywords.length === 0) {
      issues.push(`label "${label.id}": no search keywords`);
    }
  }

  const bySurfaceId = new Map<string, ToolSurface[]>();
  for (const surface of surfaces) {
    const group = bySurfaceId.get(surface.id) ?? [];
    group.push(surface);
    bySurfaceId.set(surface.id, group);
  }

  const registryCovered: string[] = [];
  const locallyLabeled: string[] = [];
  const unlabeled: string[] = [];
  for (const [id, definitions] of bySurfaceId) {
    const sources = definitions.map((d) => d.source).join(", ");
    if (labelById.has(id)) {
      registryCovered.push(id);
      continue;
    }
    const local = definitions.find(
      (d) => d.localName?.trim() && d.localExplanation?.trim(),
    );
    if (local) {
      locallyLabeled.push(id);
      issues.push(
        ...plainLabelIssues(
          `surface "${id}" (${sources}) local label`,
          local.localName!,
          local.localExplanation!,
        ),
      );
    } else {
      unlabeled.push(id);
      issues.push(
        `surface "${id}" (${sources}) has no registry label and no local name+explanation`,
      );
    }
  }

  return {
    issues,
    registryCovered: registryCovered.sort(),
    locallyLabeled: locallyLabeled.sort(),
    unlabeled: unlabeled.sort(),
  };
}
