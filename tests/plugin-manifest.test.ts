// M14 declarative plugin manifest (plan §1.3) — schema + sandbox fence.
// The fence is the product: no code execution, allowlisted capabilities,
// per-kind least privilege, license required, declared-file inventory.
import { describe, expect, it } from "vitest";
import {
  FORBIDDEN_CAPABILITIES,
  MAX_PLUGIN_FILES,
  MAX_PLUGIN_JSON_BYTES,
  MAX_PLUGIN_PACKAGE_BYTES,
  PLUGIN_CAPABILITIES,
  PLUGIN_CAPABILITY_MATRIX,
  PLUGIN_KINDS,
  capabilityPlainLanguage,
  checkPluginUpdate,
  compareSemver,
  isCapabilityAllowedForKind,
  licenseLabel,
  parseSemver,
  validateExporterTemplate,
  validatePluginManifest,
  validatePluginPackageFiles,
  type PluginManifest,
} from "../src/creative/pluginManifest";

const SHA = "a".repeat(64);
const SHA2 = "0123456789abcdef".repeat(4);

function validManifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    apiVersion: 1,
    id: "author.blues-pack",
    version: "1.0.0",
    title: "Blues Pack",
    summary: "Twelve-bar scaffolds and turnaround prompts.",
    author: "A. Writer",
    license: "CC-BY-4.0",
    kind: "genre-pack",
    capabilities: ["read:metadata"],
    workspaces: ["song"],
    genres: ["blues"],
    files: [{ path: "pack.json", sha256: SHA, bytes: 2048 }],
    minAppVersion: "1.3.0",
    ...overrides,
  };
}

function mustValidate(overrides: Record<string, unknown> = {}): PluginManifest {
  const result = validatePluginManifest(validManifest(overrides));
  expect(result.issues.filter((i) => i.severity === "error")).toEqual([]);
  expect(result.ok).toBe(true);
  if (!result.manifest) throw new Error("expected manifest");
  return result.manifest;
}

function codes(overrides: Record<string, unknown>): string[] {
  return validatePluginManifest(validManifest(overrides)).issues.map((i) => i.code);
}

describe("valid manifests", () => {
  it("accepts a genre pack and returns a frozen normalized copy", () => {
    const result = validatePluginManifest(
      validManifest({ title: "  Blues Pack  " }),
      { appVersion: "1.3.0" },
    );
    expect(result.ok).toBe(true);
    expect(result.manifest?.title).toBe("Blues Pack");
    expect(result.manifest?.license).toBe("CC-BY-4.0");
    expect(Object.isFrozen(result.manifest)).toBe(true);
    expect(Object.isFrozen(result.manifest?.capabilities)).toBe(true);
    expect(Object.isFrozen(result.manifest?.files[0])).toBe(true);
  });

  it("accepts every kind with its full allowed capability set", () => {
    for (const kind of PLUGIN_KINDS) {
      const manifest = mustValidate({
        kind,
        capabilities: [...PLUGIN_CAPABILITY_MATRIX[kind]],
      });
      expect(manifest.kind).toBe(kind);
    }
  });

  it("accepts zero capabilities (pure data pack)", () => {
    expect(mustValidate({ capabilities: [] }).capabilities).toEqual([]);
  });

  it("accepts LicenseRef-PersonalUse and labels it honestly", () => {
    const manifest = mustValidate({ license: "LicenseRef-PersonalUse" });
    expect(licenseLabel(manifest.license)).toContain("Personal use only");
    expect(licenseLabel("CC-BY-4.0")).toContain("Attribution");
  });

  it("warns, but accepts, on an unrecognized or NC/ND license id", () => {
    const unknown = validatePluginManifest(validManifest({ license: "LicenseRef-Custom-1" }));
    expect(unknown.ok).toBe(true);
    expect(unknown.issues.map((i) => i.code)).toContain("unknown-license");
    const nc = validatePluginManifest(validManifest({ license: "CC-BY-NC-4.0" }));
    expect(nc.ok).toBe(true);
    expect(nc.issues.map((i) => i.code)).toContain("restrictive-license");
  });
});

describe("license is required", () => {
  it("rejects a missing, empty, or malformed license", () => {
    const missing = validManifest();
    delete missing.license;
    const result = validatePluginManifest(missing);
    expect(result.ok).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain("license-required");
    expect(codes({ license: "" })).toContain("license-required");
    expect(codes({ license: "   " })).toContain("license-required");
    expect(codes({ license: "free!! use it however" })).toContain("bad-license");
    expect(codes({ license: 42 })).toContain("license-required");
  });
});

describe("hard sandbox fence: no code execution", () => {
  it.each([
    "script", "code", "entry", "main", "module", "url", "webview",
    "eval", "command", "exec", "binary", "native", "permissions",
    "background", "worker",
  ])("rejects code-bearing field %s", (field) => {
    const result = validatePluginManifest(validManifest({ [field]: "x" }));
    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: "code-execution-forbidden", field }),
    );
  });

  it("rejects unknown top-level fields instead of ignoring them", () => {
    expect(codes({ homepage: "example" })).toContain("unknown-field");
    expect(codes({ marketplace: true })).toContain("unknown-field");
  });

  it("rejects executable and nested-archive content files", () => {
    for (const path of ["run.js", "view.html", "core.wasm", "lib.so", "inner.verso", "a.zip"]) {
      expect(codes({ files: [{ path, sha256: SHA }] })).toContain(
        "code-execution-forbidden",
      );
    }
    expect(codes({ files: [{ path: "image.png", sha256: SHA }] })).toContain(
      "bad-extension",
    );
  });

  it("rejects non-JSON values, cycles, and dangerous keys", () => {
    expect(
      validatePluginManifest(validManifest({ title: () => "x" })).ok,
    ).toBe(false);
    const cyclic = validManifest();
    cyclic.self = cyclic;
    expect(validatePluginManifest(cyclic).issues.map((i) => i.code)).toContain("not-json");
    const proto = JSON.parse(
      JSON.stringify(validManifest()).replace('"apiVersion":1', '"__proto__":{"polluted":true},"apiVersion":1'),
    ) as unknown;
    const result = validatePluginManifest(proto);
    expect(result.ok).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain("dangerous-key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(validatePluginManifest(null).ok).toBe(false);
    expect(validatePluginManifest("manifest").ok).toBe(false);
    expect(validatePluginManifest([validManifest()]).ok).toBe(false);
  });
});

describe("capability fence", () => {
  it("never grants forbidden capabilities, by name", () => {
    for (const cap of FORBIDDEN_CAPABILITIES) {
      expect(codes({ capabilities: [cap] })).toContain("capability-never-granted");
    }
  });

  it("rejects unknown and duplicate capabilities", () => {
    expect(codes({ capabilities: ["read:everything"] })).toContain("unknown-capability");
    expect(
      codes({ capabilities: ["read:metadata", "read:metadata"] }),
    ).toContain("duplicate-capability");
    expect(codes({ capabilities: "read:text" })).toContain("required");
  });

  it("enforces per-kind least privilege across the whole matrix", () => {
    for (const kind of PLUGIN_KINDS) {
      for (const cap of PLUGIN_CAPABILITIES) {
        const allowed = isCapabilityAllowedForKind(kind, cap);
        const result = validatePluginManifest(
          validManifest({ kind, capabilities: [cap] }),
        );
        expect(result.ok, `${kind} + ${cap}`).toBe(allowed);
        if (!allowed) {
          expect(result.issues.map((i) => i.code)).toContain("capability-exceeds-kind");
        }
      }
    }
  });

  it("only exporters render and only analysis views suggest edits", () => {
    expect(codes({ kind: "prompt-deck", capabilities: ["export:render"] })).toContain(
      "capability-exceeds-kind",
    );
    expect(codes({ kind: "exporter", capabilities: ["write:suggestion"] })).toContain(
      "capability-exceeds-kind",
    );
    expect(codes({ kind: "lexicon", capabilities: ["read:text"] })).toContain(
      "capability-exceeds-kind",
    );
  });

  it("plain language always states the never-can list", () => {
    const { can, cannot } = capabilityPlainLanguage(["read:text"]);
    expect(can).toEqual(["Can read the open document's text."]);
    expect(cannot.join(" ")).toContain("internet");
    expect(cannot.join(" ")).toContain("locked private documents");
    expect(capabilityPlainLanguage([]).can).toEqual([]);
  });
});

describe("identity and versioning", () => {
  it("rejects malformed and reserved ids", () => {
    for (const id of ["BluesPack", "blues", "author..pack", "-author.pack", "author.pack!", ""]) {
      expect(codes({ id })).toContain("bad-id");
    }
    for (const id of ["verso.blues", "versopad.blues", "com.coldakoda.blues"]) {
      expect(codes({ id })).toContain("reserved-id");
    }
    expect(mustValidate({ id: "a.b-c.d2" }).id).toBe("a.b-c.d2");
  });

  it("rejects bad semver and incompatible api/app versions", () => {
    expect(codes({ version: "1.0" })).toContain("bad-version");
    expect(codes({ version: "v1.0.0" })).toContain("bad-version");
    expect(codes({ minAppVersion: "latest" })).toContain("bad-version");
    expect(codes({ apiVersion: 2 })).toContain("incompatible-api");
    expect(codes({ apiVersion: 0 })).toContain("bad-api-version");
    expect(codes({ apiVersion: "1" })).toContain("bad-api-version");
    const tooNew = validatePluginManifest(validManifest(), { appVersion: "1.2.1" });
    expect(tooNew.ok).toBe(false);
    expect(tooNew.issues.map((i) => i.code)).toContain("incompatible-app");
    expect(validatePluginManifest(validManifest(), { appVersion: "1.3.0" }).ok).toBe(true);
  });

  it("semver helpers order prereleases before releases", () => {
    const a = parseSemver("1.0.0-beta.1");
    const b = parseSemver("1.0.0");
    if (!a || !b) throw new Error("parse");
    expect(compareSemver(a, b)).toBe(-1);
    expect(compareSemver(b, a)).toBe(1);
    expect(compareSemver(b, b)).toBe(0);
    expect(parseSemver("01.0.0")).toBeNull();
    expect(parseSemver(1)).toBeNull();
  });

  it("rejects unknown kind/workspace/genre and display spoofing", () => {
    expect(codes({ kind: "theme" })).toContain("bad-kind");
    expect(codes({ workspaces: [] })).toContain("required");
    expect(codes({ workspaces: ["spreadsheet"] })).toContain("bad-workspace");
    expect(codes({ workspaces: ["song", "song"] })).toContain("duplicate-workspace");
    expect(codes({ genres: ["Blues!"] })).toContain("bad-genre");
    // U+202E right-to-left override can disguise a title in install review.
    expect(codes({ title: "Blues\u202Epack" })).toContain("spoofing-chars");
    expect(codes({ title: "x".repeat(81) })).toContain("too-long");
    expect(codes({ summary: "" })).toContain("required");
  });
});

describe("declared file inventory", () => {
  it("rejects traversal, absolute, and manifest-as-content paths", () => {
    for (const path of ["../pack.json", "/pack.json", "a/../../pack.json", "a\\pack.json", "C:/pack.json"]) {
      expect(codes({ files: [{ path, sha256: SHA }] })).toContain("path-traversal");
    }
    expect(codes({ files: [{ path: "manifest.json", sha256: SHA }] })).toContain("bad-path");
  });

  it("requires sha256 per file and rejects duplicates/unknown keys", () => {
    expect(codes({ files: [{ path: "pack.json" }] })).toContain("bad-sha256");
    expect(codes({ files: [{ path: "pack.json", sha256: "XYZ" }] })).toContain("bad-sha256");
    expect(
      codes({
        files: [
          { path: "pack.json", sha256: SHA },
          { path: "pack.json", sha256: SHA2 },
        ],
      }),
    ).toContain("duplicate-file");
    expect(
      codes({ files: [{ path: "pack.json", sha256: SHA, script: "x" }] }),
    ).toContain("code-execution-forbidden");
    expect(codes({ files: [] })).toContain("required");
  });

  it("enforces file-count, JSON-size, and package-size caps", () => {
    const many = Array.from({ length: MAX_PLUGIN_FILES + 1 }, (_, i) => ({
      path: `deck-${i}.json`,
      sha256: SHA,
    }));
    expect(codes({ files: many })).toContain("too-many-files");
    expect(
      codes({ files: [{ path: "pack.json", sha256: SHA, bytes: MAX_PLUGIN_JSON_BYTES + 1 }] }),
    ).toContain("json-too-large");
    expect(
      validatePluginManifest(validManifest(), {
        totalPackageBytes: MAX_PLUGIN_PACKAGE_BYTES + 1,
      }).issues.map((i) => i.code),
    ).toContain("package-too-large");
  });
});

describe("package inventory cross-check", () => {
  const manifest = mustValidate({
    files: [
      { path: "pack.json", sha256: SHA, bytes: 100 },
      { path: "notes.md", sha256: SHA2, bytes: 50 },
    ],
  });

  it("passes when actual files match the declaration", () => {
    expect(
      validatePluginPackageFiles(manifest, [
        { path: "manifest.json", bytes: 300 },
        { path: "pack.json", bytes: 100, sha256: SHA },
        { path: "notes.md", bytes: 50, sha256: SHA2 },
      ]),
    ).toEqual([]);
  });

  it("rejects unlisted, missing, hash-mismatched, and oversized files", () => {
    const unlisted = validatePluginPackageFiles(manifest, [
      { path: "pack.json", bytes: 100, sha256: SHA },
      { path: "notes.md", bytes: 50, sha256: SHA2 },
      { path: "sneaky.json", bytes: 10 },
    ]);
    expect(unlisted.map((i) => i.code)).toContain("unlisted-file");

    const missing = validatePluginPackageFiles(manifest, [
      { path: "pack.json", bytes: 100, sha256: SHA },
    ]);
    expect(missing.map((i) => i.code)).toContain("missing-file");

    const tampered = validatePluginPackageFiles(manifest, [
      { path: "pack.json", bytes: 100, sha256: SHA2 },
      { path: "notes.md", bytes: 50, sha256: SHA2 },
    ]);
    expect(tampered.map((i) => i.code)).toContain("hash-mismatch");

    const oversized = validatePluginPackageFiles(manifest, [
      { path: "pack.json", bytes: MAX_PLUGIN_JSON_BYTES + 1, sha256: SHA },
      { path: "notes.md", bytes: 50, sha256: SHA2 },
    ]);
    expect(oversized.map((i) => i.code)).toContain("json-too-large");
    expect(oversized.map((i) => i.code)).toContain("size-mismatch");
  });
});

describe("update rules", () => {
  const installed = mustValidate({ kind: "analysis-view", capabilities: ["read:analysis"] });

  it("allows a higher version with no new capabilities", () => {
    const candidate = mustValidate({
      kind: "analysis-view",
      capabilities: ["read:analysis"],
      version: "1.1.0",
    });
    expect(checkPluginUpdate(installed, candidate)).toMatchObject({
      decision: "update",
      requiresReview: false,
    });
  });

  it("forces re-review when capabilities widen — never silent", () => {
    const candidate = mustValidate({
      kind: "analysis-view",
      capabilities: ["read:analysis", "read:text"],
      version: "2.0.0",
    });
    const check = checkPluginUpdate(installed, candidate);
    expect(check.decision).toBe("update-requires-review");
    expect(check.requiresReview).toBe(true);
    expect(check.addedCapabilities).toEqual(["read:text"]);
  });

  it("refuses downgrades, same version, and different plugins", () => {
    const base = { kind: "analysis-view", capabilities: ["read:analysis"] };
    expect(
      checkPluginUpdate(installed, mustValidate({ ...base, version: "0.9.0" })).decision,
    ).toBe("refuse-downgrade");
    expect(
      checkPluginUpdate(installed, mustValidate({ ...base, version: "1.0.0" })).decision,
    ).toBe("refuse-same-version");
    expect(
      checkPluginUpdate(
        installed,
        mustValidate({ ...base, id: "other.pack", version: "2.0.0" }),
      ).decision,
    ).toBe("refuse-different-plugin");
  });
});

describe("exporter template fence", () => {
  it("accepts allowlisted placeholders only", () => {
    const ok = validateExporterTemplate(
      "# {{title}}\n## {{section.kind}} {{section.index}}\n{{line.schemeLetter}} {{line.text}}",
    );
    expect(ok.ok).toBe(true);
    expect(ok.placeholders).toEqual([
      "title", "section.kind", "section.index", "line.schemeLetter", "line.text",
    ]);
  });

  it("rejects expression and prototype probes", () => {
    for (const template of [
      "{{constructor}}",
      "{{__proto__}}",
      "{{line.text.toUpperCase()}}",
      "{{ title | upper }}",
      "{{#each lines}}{{/each}}",
      "{{process.env}}",
    ]) {
      const result = validateExporterTemplate(template);
      expect(result.ok, template).toBe(false);
      expect(result.issues.map((i) => i.code)).toContain("template-injection");
    }
  });

  it("rejects unclosed, stray, and oversized templates", () => {
    expect(validateExporterTemplate("{{title").ok).toBe(false);
    expect(validateExporterTemplate("title}}").ok).toBe(false);
    expect(validateExporterTemplate(42).ok).toBe(false);
    expect(validateExporterTemplate("x".repeat(64 * 1024 + 1)).ok).toBe(false);
    expect(validateExporterTemplate("plain text, no placeholders").ok).toBe(true);
  });
});
