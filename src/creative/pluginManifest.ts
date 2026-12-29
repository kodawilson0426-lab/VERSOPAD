// VersoPad M14 declarative plugin manifest (plan §1.3, docs/detailed/C-m14-m15.md).
//
// HARD SANDBOX FENCE — declarative only, by construction:
//   * A plugin is data interpreted by first-party engines. There is no
//     code-execution surface in this schema: no entry point, no script,
//     no module, no URL, no WebView, no native code, no network, no
//     filesystem access. Fields that would name one are rejected with a
//     dedicated error, not silently ignored.
//   * Capabilities are an allowlist of five least-privilege permissions.
//     Network / filesystem / contacts / audio / other documents / locked
//     private documents / settings writes / background execution do not
//     exist as capabilities and can never be granted by a manifest.
//   * Each plugin kind may request only the capabilities its engine
//     needs (PLUGIN_CAPABILITY_MATRIX); anything else is rejected at
//     validation, before install review.
//   * `license` is required and shown before install. A pack without a
//     license is refused here — never assumed free, never silently
//     relabeled (the install UI may offer the author a "personal use"
//     LicenseRef to declare explicitly; see licenseLabel).
//   * Unknown top-level fields are rejected (forward compatibility goes
//     through apiVersion, not silent ignoring), content files must be
//     listed with sha256, and paths/extensions are fenced so a package
//     cannot smuggle executable or nested-archive payloads.
//
// This module is pure logic: no I/O, no crypto, no eval. Zip-structure
// checks and hash computation live on the Kotlin side (§1.3.4); this
// validator judges the parsed manifest and the declared/actual file
// inventory. Nothing here executes, fetches, or renders plugin content.

/** The only plugin API version this build understands. */
export const PLUGIN_API_VERSION = 1;

/** Package limits (§1.3.2). */
export const MAX_PLUGIN_PACKAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PLUGIN_FILES = 64;
export const MAX_PLUGIN_JSON_BYTES = 1024 * 1024;
export const MAX_PLUGIN_TITLE_CHARS = 80;
export const MAX_PLUGIN_SUMMARY_CHARS = 240;
export const MAX_PLUGIN_AUTHOR_CHARS = 80;
export const MAX_PLUGIN_ID_CHARS = 128;
export const MAX_PLUGIN_GENRES = 16;
/** Exporter output cap, as a multiple of document size (§1.3.2). */
export const MAX_EXPORTER_OUTPUT_MULTIPLE = 10;

/** Plugin kinds (§1.3.1). All six are declarative content. */
export const PLUGIN_KINDS = [
  "genre-pack",
  "prompt-deck",
  "lens-bundle",
  "lexicon",
  "analysis-view",
  "exporter",
] as const;
export type PluginKind = (typeof PLUGIN_KINDS)[number];

/**
 * The complete capability vocabulary (§1.3.3). This list is exhaustive:
 * a capability not named here does not exist and cannot be granted.
 */
export const PLUGIN_CAPABILITIES = [
  "read:metadata",
  "read:text",
  "read:analysis",
  "write:suggestion",
  "export:render",
] as const;
export type PluginCapability = (typeof PLUGIN_CAPABILITIES)[number];

/**
 * Names a hostile or confused manifest might ask for. They are called
 * out explicitly so the install review can say "this can never be
 * granted" instead of a generic schema error.
 */
export const FORBIDDEN_CAPABILITIES: readonly string[] = [
  "network",
  "internet",
  "filesystem",
  "files",
  "contacts",
  "audio",
  "microphone",
  "read:documents",
  "read:other-documents",
  "read:private",
  "write:settings",
  "write:text",
  "background",
  "execute",
  "code",
];

/**
 * Least-privilege matrix: the most each kind may ever request.
 * Data packs (genre/prompt/lexicon) are read by first-party engines and
 * need no document access at all beyond metadata for provenance.
 * Only analysis views may propose edits (writer accepts, undo applies)
 * and only exporters may render export bytes.
 */
export const PLUGIN_CAPABILITY_MATRIX: Readonly<
  Record<PluginKind, readonly PluginCapability[]>
> = Object.freeze({
  "genre-pack": Object.freeze(["read:metadata"] as const),
  "prompt-deck": Object.freeze(["read:metadata"] as const),
  "lens-bundle": Object.freeze(["read:metadata", "read:analysis"] as const),
  lexicon: Object.freeze(["read:metadata"] as const),
  "analysis-view": Object.freeze([
    "read:metadata",
    "read:analysis",
    "read:text",
    "write:suggestion",
  ] as const),
  exporter: Object.freeze([
    "read:metadata",
    "read:analysis",
    "read:text",
    "export:render",
  ] as const),
});

/** Workspaces a plugin may target (M11–M13 document types). */
export const PLUGIN_WORKSPACES = [
  "song",
  "poem",
  "novel",
  "screenplay",
  "journal",
  "general",
] as const;
export type PluginWorkspace = (typeof PLUGIN_WORKSPACES)[number];

/** Declarative content extensions allowed inside a package. */
export const PLUGIN_CONTENT_EXTENSIONS: readonly string[] = [
  ".json",
  ".md",
  ".txt",
];

/** Extensions that would make a package executable or a nested archive. */
export const FORBIDDEN_CONTENT_EXTENSIONS: readonly string[] = [
  ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".html", ".htm",
  ".wasm", ".so", ".dll", ".dylib", ".dex", ".jar", ".apk", ".aab",
  ".zip", ".verso", ".tar", ".gz", ".sh", ".py", ".rb", ".php",
  ".exe", ".bin", ".class", ".node",
];

export interface PluginFileEntry {
  /** Package-relative path, e.g. "pack.json" or "decks/slam.json". */
  path: string;
  /** Lowercase hex sha256 of the file bytes, computed by the packager. */
  sha256: string;
  /** Declared size in bytes, when the packager records it. */
  bytes?: number;
}

export interface PluginManifest {
  apiVersion: typeof PLUGIN_API_VERSION;
  /** Unique, lowercase, dotted, e.g. "author.blues-pack". */
  id: string;
  /** Semver of the plugin, not the app. */
  version: string;
  title: string;
  summary: string;
  /** Display only, unverified. */
  author: string;
  /** SPDX id or LicenseRef-*, required, shown before install. */
  license: string;
  kind: PluginKind;
  capabilities: PluginCapability[];
  workspaces: PluginWorkspace[];
  genres?: string[];
  files: PluginFileEntry[];
  /** Minimum app version (semver) that can interpret this package. */
  minAppVersion: string;
}

export type PluginIssueSeverity = "error" | "warning";

export interface PluginIssue {
  code: string;
  field: string;
  message: string;
  severity: PluginIssueSeverity;
}

export interface PluginValidation {
  ok: boolean;
  /** Normalized, deeply frozen manifest; present only when ok. */
  manifest?: PluginManifest;
  issues: PluginIssue[];
}

export interface ValidatePluginOptions {
  /** Running app version; minAppVersion above it is incompatible. */
  appVersion?: string;
  /** Actual total package size, when known (zip layer). */
  totalPackageBytes?: number;
}

const MANIFEST_FIELDS: readonly string[] = [
  "apiVersion", "id", "version", "title", "summary", "author",
  "license", "kind", "capabilities", "workspaces", "genres",
  "files", "minAppVersion",
];

/** Field names that would introduce code execution or remote content. */
const CODE_FIELDS: readonly string[] = [
  "script", "scripts", "code", "entry", "entrypoint", "main", "module",
  "url", "urls", "network", "fetch", "webview", "html", "eval",
  "command", "commands", "exec", "binary", "native", "permissions",
  "androidPermissions", "background", "service", "worker",
];

const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Reserved id prefixes: first-party impersonation fence. */
const RESERVED_ID_PREFIXES: readonly string[] = [
  "verso.", "versopad.", "com.coldakoda.",
];

const ID_SEGMENT = /^[a-z0-9][a-z0-9-]*$/;
const GENRE_SLUG = /^[a-z0-9][a-z0-9-]*$/;
const SHA256_HEX = /^[0-9a-f]{64}$/;
// SPDX id or LicenseRef-*, optionally an AND/OR/WITH expression of them.
const LICENSE_EXPR =
  /^[A-Za-z0-9][A-Za-z0-9.+-]*(?:\s+(?:AND|OR|WITH)\s+[A-Za-z0-9][A-Za-z0-9.+-]*)*$/;

const KNOWN_LICENSES: Readonly<Record<string, string>> = Object.freeze({
  "CC0-1.0": "CC0 1.0 (public domain dedication)",
  "CC-BY-4.0": "Creative Commons Attribution 4.0",
  "CC-BY-SA-4.0": "Creative Commons Attribution-ShareAlike 4.0",
  "CC-BY-NC-4.0": "Creative Commons Attribution-NonCommercial 4.0",
  "CC-BY-NC-SA-4.0": "Creative Commons Attribution-NonCommercial-ShareAlike 4.0",
  "CC-BY-ND-4.0": "Creative Commons Attribution-NoDerivatives 4.0",
  "MIT": "MIT License",
  "Apache-2.0": "Apache License 2.0",
  "BSD-2-Clause": "BSD 2-Clause License",
  "BSD-3-Clause": "BSD 3-Clause License",
  "LicenseRef-PersonalUse": "Personal use only (all rights reserved)",
});

/** Human label for a declared license; unknown ids are shown verbatim. */
export function licenseLabel(license: string): string {
  return KNOWN_LICENSES[license] ?? license;
}

export interface SemVer {
  major: number;
  minor: number;
  patch: number;
  prerelease?: string;
}

const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

/** Strict semver parse; null when malformed. Build metadata is dropped. */
export function parseSemver(value: unknown): SemVer | null {
  if (typeof value !== "string") return null;
  const m = SEMVER.exec(value.trim());
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    ...(m[4] ? { prerelease: m[4] } : {}),
  };
}

/** -1 / 0 / 1. A prerelease sorts before its release. */
export function compareSemver(a: SemVer, b: SemVer): number {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1;
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;
  if (a.prerelease === b.prerelease) return 0;
  if (!a.prerelease) return 1;
  if (!b.prerelease) return -1;
  return a.prerelease < b.prerelease ? -1 : 1;
}

function issue(
  issues: PluginIssue[],
  code: string,
  field: string,
  message: string,
  severity: PluginIssueSeverity = "error",
): void {
  issues.push({ code, field, message, severity });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Deep fence over the raw input: only JSON-shaped data may enter.
 * Functions, symbols, bigints, class instances, cycles, dangerous keys,
 * and absurd nesting are rejected before any field is trusted.
 */
function scanJsonShape(
  value: unknown,
  field: string,
  issues: PluginIssue[],
  seen: Set<object>,
  depth: number,
): void {
  if (depth > 8) {
    issue(issues, "too-deep", field, "Manifest is nested too deeply.");
    return;
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      issue(issues, "not-json", field, "Manifest numbers must be finite.");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) {
      issue(issues, "not-json", field, "Manifest contains a cycle.");
      return;
    }
    seen.add(value);
    value.forEach((item, i) =>
      scanJsonShape(item, `${field}[${i}]`, issues, seen, depth + 1),
    );
    seen.delete(value);
    return;
  }
  if (isPlainObject(value)) {
    if (seen.has(value)) {
      issue(issues, "not-json", field, "Manifest contains a cycle.");
      return;
    }
    seen.add(value);
    for (const [key, item] of Object.entries(value)) {
      if (DANGEROUS_KEYS.includes(key)) {
        issue(
          issues,
          "dangerous-key",
          field ? `${field}.${key}` : key,
          `"${key}" is not allowed in a plugin manifest.`,
        );
        continue;
      }
      scanJsonShape(item, field ? `${field}.${key}` : key, issues, seen, depth + 1);
    }
    seen.delete(value);
    return;
  }
  issue(
    issues,
    "not-json",
    field,
    "Manifest must be plain JSON data — no functions or objects with behavior.",
  );
}

/** Control characters and bidi overrides can spoof install-review text. */
function hasSpoofingChars(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 0x20 || cp === 0x7f) return true;
    if (cp >= 0x202a && cp <= 0x202e) return true; // bidi embeddings/overrides
    if (cp >= 0x2066 && cp <= 0x2069) return true; // bidi isolates
    if (cp === 0x200e || cp === 0x200f) return true; // LRM / RLM
  }
  return false;
}

function checkDisplayString(
  issues: PluginIssue[],
  raw: Record<string, unknown>,
  field: string,
  maxChars: number,
): string | undefined {
  const value = raw[field];
  if (typeof value !== "string" || value.trim().length === 0) {
    issue(issues, "required", field, `"${field}" is required and must be text.`);
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length > maxChars) {
    issue(
      issues,
      "too-long",
      field,
      `"${field}" is ${trimmed.length} characters; the limit is ${maxChars}.`,
    );
    return undefined;
  }
  if (hasSpoofingChars(trimmed)) {
    issue(
      issues,
      "spoofing-chars",
      field,
      `"${field}" contains control or text-direction characters that could disguise it.`,
    );
    return undefined;
  }
  return trimmed;
}

function checkFilePath(issues: PluginIssue[], path: unknown, field: string): string | undefined {
  if (typeof path !== "string" || path.length === 0 || path.length > 256) {
    issue(issues, "bad-path", field, "Each file needs a package-relative path.");
    return undefined;
  }
  if (
    path.startsWith("/") ||
    path.startsWith("\\") ||
    path.includes("\\") ||
    /^[a-zA-Z]:/.test(path) ||
    path.split("/").some((seg) => seg === ".." || seg === "." || seg === "")
  ) {
    issue(
      issues,
      "path-traversal",
      field,
      `"${path}" is not a safe package-relative path.`,
    );
    return undefined;
  }
  if (path === "manifest.json") {
    issue(
      issues,
      "bad-path",
      field,
      "manifest.json describes the package; it is not a content file.",
    );
    return undefined;
  }
  const dot = path.lastIndexOf(".");
  const ext = dot >= 0 ? path.slice(dot).toLowerCase() : "";
  if (FORBIDDEN_CONTENT_EXTENSIONS.includes(ext)) {
    issue(
      issues,
      "code-execution-forbidden",
      field,
      `"${path}" is executable or an archive. Plugins are declarative data only — no code, ever.`,
    );
    return undefined;
  }
  if (!PLUGIN_CONTENT_EXTENSIONS.includes(ext)) {
    issue(
      issues,
      "bad-extension",
      field,
      `"${path}" must be declarative content (${PLUGIN_CONTENT_EXTENSIONS.join(", ")}).`,
    );
    return undefined;
  }
  if (hasSpoofingChars(path)) {
    issue(issues, "spoofing-chars", field, `"${path}" contains disguising characters.`);
    return undefined;
  }
  return path;
}

/**
 * Validate an untrusted parsed manifest. Collects every issue (so the
 * install review can show the full report), and returns a normalized,
 * deeply frozen manifest only when there are no errors.
 */
export function validatePluginManifest(
  input: unknown,
  options: ValidatePluginOptions = {},
): PluginValidation {
  const issues: PluginIssue[] = [];
  scanJsonShape(input, "", issues, new Set(), 0);
  if (!isPlainObject(input)) {
    issue(issues, "not-object", "", "A plugin manifest must be a JSON object.");
    return { ok: false, issues };
  }
  const raw = input;

  // Unknown / code-bearing fields: rejected, never ignored.
  for (const key of Object.keys(raw)) {
    if (CODE_FIELDS.includes(key)) {
      issue(
        issues,
        "code-execution-forbidden",
        key,
        `"${key}" would give a plugin code or network access. VersoPad plugins are declarative data only.`,
      );
    } else if (!MANIFEST_FIELDS.includes(key) && !DANGEROUS_KEYS.includes(key)) {
      issue(
        issues,
        "unknown-field",
        key,
        `"${key}" is not part of plugin API v${PLUGIN_API_VERSION}.`,
      );
    }
  }

  // apiVersion
  if (raw.apiVersion !== PLUGIN_API_VERSION) {
    if (typeof raw.apiVersion === "number" && raw.apiVersion > PLUGIN_API_VERSION) {
      issue(
        issues,
        "incompatible-api",
        "apiVersion",
        `This plugin needs plugin API ${raw.apiVersion}; this VersoPad speaks ${PLUGIN_API_VERSION}. Update VersoPad to use it.`,
      );
    } else {
      issue(
        issues,
        "bad-api-version",
        "apiVersion",
        `"apiVersion" must be ${PLUGIN_API_VERSION}.`,
      );
    }
  }

  // id
  let id: string | undefined;
  if (typeof raw.id !== "string" || raw.id.length === 0 || raw.id.length > MAX_PLUGIN_ID_CHARS) {
    issue(issues, "bad-id", "id", `"id" must be a dotted lowercase id, e.g. "author.pack-name".`);
  } else if (
    raw.id.split(".").length < 2 ||
    !raw.id.split(".").every((seg) => ID_SEGMENT.test(seg))
  ) {
    issue(
      issues,
      "bad-id",
      "id",
      `"id" must be lowercase dotted segments (letters, digits, hyphens), e.g. "author.pack-name".`,
    );
  } else if (RESERVED_ID_PREFIXES.some((prefix) => (raw.id as string).startsWith(prefix))) {
    issue(
      issues,
      "reserved-id",
      "id",
      `"${raw.id}" uses a reserved first-party prefix; plugins must use their own author namespace.`,
    );
  } else {
    id = raw.id;
  }

  // version / minAppVersion
  const version = typeof raw.version === "string" ? raw.version.trim() : "";
  if (!parseSemver(version)) {
    issue(issues, "bad-version", "version", `"version" must be semver, e.g. "1.0.0".`);
  }
  const minAppVersion =
    typeof raw.minAppVersion === "string" ? raw.minAppVersion.trim() : "";
  const minApp = parseSemver(minAppVersion);
  if (!minApp) {
    issue(
      issues,
      "bad-version",
      "minAppVersion",
      `"minAppVersion" must be semver, e.g. "1.3.0".`,
    );
  } else if (options.appVersion !== undefined) {
    const app = parseSemver(options.appVersion);
    if (app && compareSemver(app, minApp) < 0) {
      issue(
        issues,
        "incompatible-app",
        "minAppVersion",
        `This plugin needs VersoPad ${minAppVersion} or newer; this is ${options.appVersion}.`,
      );
    }
  }

  const title = checkDisplayString(issues, raw, "title", MAX_PLUGIN_TITLE_CHARS);
  const summary = checkDisplayString(issues, raw, "summary", MAX_PLUGIN_SUMMARY_CHARS);
  const author = checkDisplayString(issues, raw, "author", MAX_PLUGIN_AUTHOR_CHARS);

  // license — required, always (§1.3.2). Never assumed, never defaulted.
  let license: string | undefined;
  if (typeof raw.license !== "string" || raw.license.trim().length === 0) {
    issue(
      issues,
      "license-required",
      "license",
      `A license is required and is shown before install. Declare an SPDX id (e.g. "CC-BY-4.0") or "LicenseRef-PersonalUse" for personal use only.`,
    );
  } else {
    const declared = raw.license.trim();
    if (declared.length > 120 || !LICENSE_EXPR.test(declared) || hasSpoofingChars(declared)) {
      issue(
        issues,
        "bad-license",
        "license",
        `"license" must be an SPDX id or LicenseRef-*, e.g. "CC-BY-4.0".`,
      );
    } else {
      license = declared;
      if (!(declared in KNOWN_LICENSES)) {
        issue(
          issues,
          "unknown-license",
          "license",
          `License "${declared}" is not one VersoPad recognizes; it will be shown exactly as declared.`,
          "warning",
        );
      }
      if (/-NC\b|-ND\b/.test(declared)) {
        issue(
          issues,
          "restrictive-license",
          "license",
          `License "${declared}" restricts commercial use or derivatives; the writer sees this before install.`,
          "warning",
        );
      }
    }
  }

  // kind
  let kind: PluginKind | undefined;
  if (typeof raw.kind === "string" && (PLUGIN_KINDS as readonly string[]).includes(raw.kind)) {
    kind = raw.kind as PluginKind;
  } else {
    issue(
      issues,
      "bad-kind",
      "kind",
      `"kind" must be one of: ${PLUGIN_KINDS.join(", ")}.`,
    );
  }

  // capabilities — allowlist + per-kind least privilege.
  const capabilities: PluginCapability[] = [];
  if (!Array.isArray(raw.capabilities)) {
    issue(
      issues,
      "required",
      "capabilities",
      `"capabilities" must list every permission the plugin asks for (possibly none).`,
    );
  } else {
    const seenCaps = new Set<string>();
    raw.capabilities.forEach((cap, i) => {
      const field = `capabilities[${i}]`;
      if (typeof cap !== "string") {
        issue(issues, "bad-capability", field, "Capabilities must be text.");
        return;
      }
      if (seenCaps.has(cap)) {
        issue(issues, "duplicate-capability", field, `"${cap}" is listed twice.`);
        return;
      }
      seenCaps.add(cap);
      if (FORBIDDEN_CAPABILITIES.includes(cap)) {
        issue(
          issues,
          "capability-never-granted",
          field,
          `"${cap}" can never be granted to a plugin. Plugins have no network, filesystem, or background access.`,
        );
        return;
      }
      if (!(PLUGIN_CAPABILITIES as readonly string[]).includes(cap)) {
        issue(
          issues,
          "unknown-capability",
          field,
          `"${cap}" is not a VersoPad plugin capability. Known: ${PLUGIN_CAPABILITIES.join(", ")}.`,
        );
        return;
      }
      const capability = cap as PluginCapability;
      if (kind && !PLUGIN_CAPABILITY_MATRIX[kind].includes(capability)) {
        issue(
          issues,
          "capability-exceeds-kind",
          field,
          `A ${kind} may not request "${capability}". Allowed for this kind: ${
            PLUGIN_CAPABILITY_MATRIX[kind].join(", ") || "none"
          }.`,
        );
        return;
      }
      capabilities.push(capability);
    });
  }

  // workspaces
  const workspaces: PluginWorkspace[] = [];
  if (!Array.isArray(raw.workspaces) || raw.workspaces.length === 0) {
    issue(
      issues,
      "required",
      "workspaces",
      `"workspaces" must name at least one workspace (${PLUGIN_WORKSPACES.join(", ")}).`,
    );
  } else {
    const seenWs = new Set<string>();
    raw.workspaces.forEach((ws, i) => {
      const field = `workspaces[${i}]`;
      if (typeof ws !== "string" || !(PLUGIN_WORKSPACES as readonly string[]).includes(ws)) {
        issue(
          issues,
          "bad-workspace",
          field,
          `"${String(ws)}" is not a workspace. Known: ${PLUGIN_WORKSPACES.join(", ")}.`,
        );
        return;
      }
      if (seenWs.has(ws)) {
        issue(issues, "duplicate-workspace", field, `"${ws}" is listed twice.`);
        return;
      }
      seenWs.add(ws);
      workspaces.push(ws as PluginWorkspace);
    });
  }

  // genres (optional)
  let genres: string[] | undefined;
  if (raw.genres !== undefined) {
    if (!Array.isArray(raw.genres) || raw.genres.length > MAX_PLUGIN_GENRES) {
      issue(
        issues,
        "bad-genres",
        "genres",
        `"genres" must be a list of at most ${MAX_PLUGIN_GENRES} genre-pack ids.`,
      );
    } else {
      genres = [];
      const seenGenres = new Set<string>();
      raw.genres.forEach((genre, i) => {
        if (typeof genre !== "string" || !GENRE_SLUG.test(genre) || genre.length > 64) {
          issue(
            issues,
            "bad-genre",
            `genres[${i}]`,
            `"${String(genre)}" is not a genre-pack id (lowercase slug).`,
          );
          return;
        }
        if (seenGenres.has(genre)) {
          issue(issues, "duplicate-genre", `genres[${i}]`, `"${genre}" is listed twice.`);
          return;
        }
        seenGenres.add(genre);
        genres?.push(genre);
      });
    }
  }

  // files — every content file listed with sha256; nothing unlisted.
  const files: PluginFileEntry[] = [];
  if (!Array.isArray(raw.files) || raw.files.length === 0) {
    issue(
      issues,
      "required",
      "files",
      `"files" must list every content file in the package with its sha256.`,
    );
  } else if (raw.files.length > MAX_PLUGIN_FILES) {
    issue(
      issues,
      "too-many-files",
      "files",
      `A package may contain at most ${MAX_PLUGIN_FILES} files; this lists ${raw.files.length}.`,
    );
  } else {
    const seenPaths = new Set<string>();
    let declaredBytes = 0;
    raw.files.forEach((entry, i) => {
      const field = `files[${i}]`;
      if (!isPlainObject(entry)) {
        issue(issues, "bad-file-entry", field, "Each file entry must be an object.");
        return;
      }
      for (const key of Object.keys(entry)) {
        if (!["path", "sha256", "bytes"].includes(key)) {
          issue(
            issues,
            CODE_FIELDS.includes(key) ? "code-execution-forbidden" : "unknown-field",
            `${field}.${key}`,
            `"${key}" is not part of a file entry (path, sha256, bytes).`,
          );
        }
      }
      const path = checkFilePath(issues, entry.path, `${field}.path`);
      if (path !== undefined) {
        if (seenPaths.has(path)) {
          issue(issues, "duplicate-file", `${field}.path`, `"${path}" is listed twice.`);
        }
        seenPaths.add(path);
      }
      const sha256 = typeof entry.sha256 === "string" ? entry.sha256 : "";
      if (!SHA256_HEX.test(sha256)) {
        issue(
          issues,
          "bad-sha256",
          `${field}.sha256`,
          "Each file needs its lowercase hex sha256 (64 characters).",
        );
      }
      let bytes: number | undefined;
      if (entry.bytes !== undefined) {
        if (
          typeof entry.bytes !== "number" ||
          !Number.isInteger(entry.bytes) ||
          entry.bytes < 0
        ) {
          issue(issues, "bad-bytes", `${field}.bytes`, `"bytes" must be a whole number ≥ 0.`);
        } else {
          bytes = entry.bytes;
          declaredBytes += bytes;
          if (path?.endsWith(".json") && bytes > MAX_PLUGIN_JSON_BYTES) {
            issue(
              issues,
              "json-too-large",
              `${field}.bytes`,
              `"${path}" is ${bytes} bytes; each JSON file is capped at ${MAX_PLUGIN_JSON_BYTES}.`,
            );
          }
        }
      }
      if (path !== undefined && SHA256_HEX.test(sha256)) {
        files.push({ path, sha256, ...(bytes !== undefined ? { bytes } : {}) });
      }
    });
    if (declaredBytes > MAX_PLUGIN_PACKAGE_BYTES) {
      issue(
        issues,
        "package-too-large",
        "files",
        `Declared content is ${declaredBytes} bytes; packages are capped at ${MAX_PLUGIN_PACKAGE_BYTES}.`,
      );
    }
  }

  if (
    options.totalPackageBytes !== undefined &&
    options.totalPackageBytes > MAX_PLUGIN_PACKAGE_BYTES
  ) {
    issue(
      issues,
      "package-too-large",
      "",
      `Package is ${options.totalPackageBytes} bytes; the cap is ${MAX_PLUGIN_PACKAGE_BYTES}.`,
    );
  }

  const ok = !issues.some((i) => i.severity === "error");
  if (!ok || !id || !title || !summary || !author || !license || !kind) {
    return { ok: false, issues };
  }
  const manifest: PluginManifest = {
    apiVersion: PLUGIN_API_VERSION,
    id,
    version,
    title,
    summary,
    author,
    license,
    kind,
    capabilities,
    workspaces,
    ...(genres !== undefined ? { genres } : {}),
    files,
    minAppVersion,
  };
  return { ok: true, manifest: deepFreeze(manifest), issues };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) {
    for (const item of Object.values(value)) deepFreeze(item);
    Object.freeze(value);
  }
  return value;
}

export interface ActualPluginFile {
  path: string;
  bytes: number;
  /** sha256 computed by the zip layer, when available. */
  sha256?: string;
}

/**
 * Cross-check the manifest's declared inventory against the files the
 * zip layer actually found (§1.3.4): unlisted files, missing files,
 * hash mismatches, and size caps are all hard errors. `manifest.json`
 * itself is expected in the archive and is not a content file.
 */
export function validatePluginPackageFiles(
  manifest: PluginManifest,
  actualFiles: readonly ActualPluginFile[],
): PluginIssue[] {
  const issues: PluginIssue[] = [];
  const declared = new Map(manifest.files.map((f) => [f.path, f]));
  const seen = new Set<string>();
  let totalBytes = 0;

  for (const actual of actualFiles) {
    if (actual.path === "manifest.json") continue;
    totalBytes += actual.bytes;
    if (seen.has(actual.path)) {
      issue(issues, "duplicate-file", actual.path, `"${actual.path}" appears twice in the package.`);
      continue;
    }
    seen.add(actual.path);
    const entry = declared.get(actual.path);
    if (!entry) {
      issue(
        issues,
        "unlisted-file",
        actual.path,
        `"${actual.path}" is in the package but not declared in the manifest; unlisted files are rejected.`,
      );
      continue;
    }
    if (actual.sha256 !== undefined && actual.sha256 !== entry.sha256) {
      issue(
        issues,
        "hash-mismatch",
        actual.path,
        `"${actual.path}" does not match its declared sha256; the package may be corrupted or tampered with.`,
      );
    }
    if (entry.bytes !== undefined && entry.bytes !== actual.bytes) {
      issue(
        issues,
        "size-mismatch",
        actual.path,
        `"${actual.path}" declares ${entry.bytes} bytes but contains ${actual.bytes}.`,
      );
    }
    if (actual.path.endsWith(".json") && actual.bytes > MAX_PLUGIN_JSON_BYTES) {
      issue(
        issues,
        "json-too-large",
        actual.path,
        `"${actual.path}" is ${actual.bytes} bytes; each JSON file is capped at ${MAX_PLUGIN_JSON_BYTES}.`,
      );
    }
  }
  for (const entry of manifest.files) {
    if (!seen.has(entry.path)) {
      issue(
        issues,
        "missing-file",
        entry.path,
        `"${entry.path}" is declared in the manifest but missing from the package.`,
      );
    }
  }
  if (actualFiles.length > MAX_PLUGIN_FILES + 1) {
    issue(
      issues,
      "too-many-files",
      "",
      `Package contains ${actualFiles.length} entries; the cap is ${MAX_PLUGIN_FILES} content files plus manifest.json.`,
    );
  }
  if (totalBytes > MAX_PLUGIN_PACKAGE_BYTES) {
    issue(
      issues,
      "package-too-large",
      "",
      `Package content is ${totalBytes} bytes; the cap is ${MAX_PLUGIN_PACKAGE_BYTES}.`,
    );
  }
  return issues;
}

const CAPABILITY_PLAIN_LANGUAGE: Readonly<Record<PluginCapability, string>> = Object.freeze({
  "read:metadata": "Can see document titles, kinds, and counts.",
  "read:text": "Can read the open document's text.",
  "read:analysis": "Can read analysis results (rhyme, counts, structure) for the open document.",
  "write:suggestion": "Can suggest edits. Nothing changes unless you accept, and undo always applies.",
  "export:render": "Can produce an export file through VersoPad's export engine.",
});

/** What no plugin can ever do, stated on every install review (§1.3.3). */
export const PLUGIN_NEVER_CAN: readonly string[] = [
  "Cannot access the internet.",
  "Cannot read other documents, or locked private documents.",
  "Cannot run code, open files, or work in the background.",
  "Cannot change your settings or your writing on its own.",
];

/** Plain-language permission disclosure for the install review. */
export function capabilityPlainLanguage(
  capabilities: readonly PluginCapability[],
): { can: string[]; cannot: string[] } {
  return {
    can: capabilities.map((cap) => CAPABILITY_PLAIN_LANGUAGE[cap]),
    cannot: [...PLUGIN_NEVER_CAN],
  };
}

/** True when the kind may ever request the capability. */
export function isCapabilityAllowedForKind(
  kind: PluginKind,
  capability: PluginCapability,
): boolean {
  return PLUGIN_CAPABILITY_MATRIX[kind].includes(capability);
}

export type PluginUpdateDecision =
  | "update"
  | "update-requires-review"
  | "refuse-downgrade"
  | "refuse-same-version"
  | "refuse-different-plugin";

export interface PluginUpdateCheck {
  decision: PluginUpdateDecision;
  addedCapabilities: PluginCapability[];
  removedCapabilities: PluginCapability[];
  /** True when capabilities widen — install review must run again. */
  requiresReview: boolean;
}

/**
 * Update rules (§1.3.5): same id, higher version only; downgrades are
 * refused; any capability widening forces a fresh install review —
 * permissions never widen silently.
 */
export function checkPluginUpdate(
  installed: PluginManifest,
  candidate: PluginManifest,
): PluginUpdateCheck {
  const added = candidate.capabilities.filter(
    (cap) => !installed.capabilities.includes(cap),
  );
  const removed = installed.capabilities.filter(
    (cap) => !candidate.capabilities.includes(cap),
  );
  const base = { addedCapabilities: added, removedCapabilities: removed };
  if (candidate.id !== installed.id) {
    return { ...base, decision: "refuse-different-plugin", requiresReview: false };
  }
  const installedV = parseSemver(installed.version);
  const candidateV = parseSemver(candidate.version);
  const cmp =
    installedV && candidateV ? compareSemver(candidateV, installedV) : 0;
  if (cmp < 0) {
    return { ...base, decision: "refuse-downgrade", requiresReview: false };
  }
  if (cmp === 0) {
    return { ...base, decision: "refuse-same-version", requiresReview: false };
  }
  if (added.length > 0) {
    return { ...base, decision: "update-requires-review", requiresReview: true };
  }
  return { ...base, decision: "update", requiresReview: false };
}

/**
 * Exporter template placeholder vocabulary (§1.3.2): fixed names only.
 * No expressions, no property walks, no loops in the template — the
 * engine provides section/line iteration. Anything else inside
 * `{{...}}` (including `{{constructor}}`-class probes) is rejected.
 */
export const EXPORTER_PLACEHOLDERS: readonly string[] = [
  "title",
  "author",
  "section.kind",
  "section.title",
  "section.index",
  "line.text",
  "line.index",
  "line.schemeLetter",
  "line.syllables",
  "document.wordCount",
  "document.lineCount",
  "export.date",
];

export const MAX_EXPORTER_TEMPLATE_CHARS = 64 * 1024;

export interface ExporterTemplateValidation {
  ok: boolean;
  placeholders: string[];
  issues: PluginIssue[];
}

/** Validate an exporter template string against the placeholder fence. */
export function validateExporterTemplate(template: unknown): ExporterTemplateValidation {
  const issues: PluginIssue[] = [];
  const placeholders: string[] = [];
  if (typeof template !== "string") {
    issue(issues, "bad-template", "template", "An exporter template must be text.");
    return { ok: false, placeholders, issues };
  }
  if (template.length > MAX_EXPORTER_TEMPLATE_CHARS) {
    issue(
      issues,
      "template-too-large",
      "template",
      `Template is ${template.length} characters; the cap is ${MAX_EXPORTER_TEMPLATE_CHARS}.`,
    );
  }
  let cursor = 0;
  while (cursor < template.length) {
    const open = template.indexOf("{{", cursor);
    const strayClose = template.indexOf("}}", cursor);
    if (strayClose !== -1 && (open === -1 || strayClose < open)) {
      issue(issues, "bad-template", "template", "Template has a closing }} with no opening {{.");
      break;
    }
    if (open === -1) break;
    const close = template.indexOf("}}", open + 2);
    if (close === -1) {
      issue(issues, "bad-template", "template", "Template has an unclosed {{ placeholder.");
      break;
    }
    const name = template.slice(open + 2, close).trim();
    if (!EXPORTER_PLACEHOLDERS.includes(name)) {
      issue(
        issues,
        "template-injection",
        "template",
        `"{{${name}}}" is not an exporter placeholder. Allowed: ${EXPORTER_PLACEHOLDERS.join(", ")}.`,
      );
    } else if (!placeholders.includes(name)) {
      placeholders.push(name);
    }
    cursor = close + 2;
  }
  return { ok: !issues.some((i) => i.severity === "error"), placeholders, issues };
}
