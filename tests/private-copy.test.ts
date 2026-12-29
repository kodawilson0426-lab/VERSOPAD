// Wave 5 lane 6: journal/private encryption UX copy audit.
//
// Static scan of the shipped UI strings (components + screens + the
// two wiring modules that carry command titles / user-facing notices
// + import/export labels) against two rules, grounded in how the
// encryption actually behaves (src/journal/crypto.ts,
// src/journal/session.ts, src/journal/journal.ts):
//
//  1. Plain-language explanations exist where a writer meets
//     "private": what encryption means, that the passphrase (not the
//     person) is what opens an entry, what stays visible, what
//     search/counts do while locked vs unlocked, that unlocking is
//     in memory, and that there is no recovery.
//  2. No misleading absolutes. A passphrase is a secret, not an
//     identity: anyone who knows or guesses it can open the entry,
//     a sync destination still sees an encrypted file (size, dates,
//     account), and an unlocked private journal entry IS searchable
//     in JournalHome until it locks again. Copy must say "needs your
//     passphrase", never "only you can open it".
//
// Extraction is a heuristic, stated plainly: comments are stripped,
// then string/template literals and JSX text nodes are collected;
// id/class-like literals (no spaces, [a-z0-9._:/-]) and CSS-ish
// fragments are skipped, so command ids like "cleanup-plaintext"
// are not mistaken for copy. It is a ratchet for wording, not a
// renderer: it cannot prove a string is reachable on screen.
//
// Known screen/wiring jargon this lane does not own is pinned in
// KNOWN_JARGON with exact counts (same pattern as a11y-audit): a
// new occurrence fails, and a fixed one fails until its entry is
// removed, so the list can only shrink honestly.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = new URL("../src/", import.meta.url).pathname;

function uiFiles(): string[] {
  const tsx = (dir: string): string[] =>
    readdirSync(join(SRC, dir))
      .filter((name) => name.endsWith(".tsx"))
      .sort()
      .map((name) => `src/${dir}/${name}`);
  return [
    ...tsx("components"),
    ...tsx("screens"),
    "src/components/importExport.ts",
    "src/screens/canvasWiring.ts",
    "src/screens/libraryWiring.ts",
  ];
}

const FILES = uiFiles();

function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => "\n".repeat(m.split("\n").length - 1))
    .replace(/(^|[^:])\/\/[^\n]*/g, (_m, prefix: string) => prefix);
}

/** User-facing string fragments from one source file, normalized. */
function uiFragments(rel: string): string[] {
  const source = stripComments(
    readFileSync(new URL(`../${rel}`, import.meta.url), "utf8"),
  );
  const raw: string[] = [];
  for (const match of source.matchAll(
    /"([^"\\\n]*(?:\\.[^"\\\n]*)*)"|'([^'\\\n]*(?:\\.[^'\\\n]*)*)'|`([^`]*)`/gs,
  )) {
    const literal = match[1] ?? match[2] ?? match[3] ?? "";
    raw.push(literal.replace(/\$\{[^}]*\}/g, " "));
  }
  for (const match of source.matchAll(/>([^<>{}]+)</g)) {
    raw.push(match[1] ?? "");
  }
  // JSX text next to an {expression}: "…stored as {"Private entry"}"
  // and "{assessment} There is no recovery…". The }…< form is
  // filtered harder below because code also sits between } and <.
  for (const match of source.matchAll(/>([^<>{}]+)\{/g)) {
    raw.push(match[1] ?? "");
  }
  for (const match of source.matchAll(/\}([^<>{}]+)</g)) {
    const text = match[1] ?? "";
    if (!/[=;]|=>|&&|\|\||\b(return|const|let|function)\b/.test(text)) {
      raw.push(text);
    }
  }
  return raw
    .map((fragment) =>
      fragment
        .replace(/\s+/g, " ")
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .trim(),
    )
    .filter(
      (fragment) =>
        fragment.length >= 3 &&
        /[A-Za-z]/.test(fragment) &&
        !/^[a-z0-9._:/-]+$/.test(fragment) && // ids, classes, keys
        !/[{}]/.test(fragment) &&
        !fragment.includes("--vp-") &&
        !/[a-z-]+:\s*[^;]+;/.test(fragment), // CSS declarations
    );
}

/** All UI copy of a file as one normalized, lowercased string. */
const COPY = new Map<string, string>(
  FILES.map((rel) => [rel, uiFragments(rel).join(" ").toLowerCase()]),
);

function copyOf(rel: string): string {
  const copy = COPY.get(rel);
  expect(copy, `${rel} is scanned`).toBeDefined();
  return copy ?? "";
}

/* ------------------------------------------------------------------ */
/* 1. Plain-language explanations are present                          */
/* ------------------------------------------------------------------ */

// Each entry: file -> phrases (lowercase, normalized) that must all
// appear in that surface's copy. These pin the explanation, not the
// exact sentence: rewording is fine as long as the facts survive.
const REQUIRED: Record<string, string[]> = {
  // The journal home explainer + unlock form.
  "src/components/JournalHome.tsx": [
    'what "private" means here',
    "scrambled (encrypted) on this phone",
    "needs your passphrase to open",
    "anyone who knows that passphrase can open it",
    "while it is locked, it is not searched",
    "its real title does not show",
    "once you unlock it here, search can find it until it locks again",
    "its words are never counted",
    "still shows that a private entry exists and when it changed",
    "nothing leaves this phone unless you export or sync it yourself",
    "opens in memory on this phone",
    "the saved copy stays encrypted",
    "locks itself again after",
    "minutes without use",
    "versopad cannot recover this entry for you",
    "locked private entries are never searched",
  ],
  // The canonical Help explanation.
  "src/components/HelpPanel.tsx": [
    "scrambled (encrypted) on this phone",
    "anyone who knows that passphrase can open it",
    'shows it as "private entry" instead of its real title',
    "still shows that the entry exists and when it changed",
    "unlocking happens in memory on this phone",
    "a wrong passphrase does not open it",
    "no recovery and no back door",
    "if the passphrase is lost, so is the entry",
    "nothing leaves this phone unless you send it",
    "gets the encrypted file, not your readable words",
    "opening it needs your passphrase",
    "no versopad server and no versopad account",
  ],
  // Command explanations: passphrase necessity, on-phone analysis,
  // and what removing privacy means.
  "src/components/CommandPalette.tsx": [
    "that passphrase is needed to open it again",
    "locked with a passphrase, needed to open it again",
    "checks rhyme and flow on this phone",
    "stores this entry as plain, readable text again",
    "you will be asked to confirm first",
    "locks every private entry that is open right now",
  ],
  // Plaintext-storage warnings around private documents.
  "src/components/HistoryPanel.tsx": [
    "snapshots are stored as plain text on this device",
    "outside the document's protection",
  ],
  "src/components/ClipboardPanel.tsx": [
    "clips are stored as plain text on this device",
    "outside that document's protection",
  ],
  "src/components/InboxPanel.tsx": [
    "ideas are stored as plain text on this device",
    "outside that document's protection",
  ],
  "src/components/EntityPanel.tsx": [
    "stored separately as plain, readable text, outside its encryption",
    "do not add names or notes here that need to stay locked",
  ],
  // Reader Mode never unlocks on its own.
  "src/components/ReaderMode.tsx": [
    "reader mode never unlocks a private document on its own",
    "opening it from the library always shows this locked screen",
  ],
  // Backup/sync: private entries stay locked inside the backup,
  // each with its own passphrase; no recovery for the backup either.
  "src/components/SyncPanel.tsx": [
    "that passphrase is needed to open it",
    "anyone who knows it can",
    "private entries still locked with their own passphrases",
    "there is no recovery and no reset",
    "without it, this backup file cannot be opened",
    "private entries inside still need their own passphrases",
    "your backup passphrase is never sent to the server",
    "gets the encrypted file, not your readable words",
  ],
  // Export labels say plainly when a file is readable by anyone.
  "src/components/importExport.ts": [
    "not encrypted, anyone can read it",
    "private entries export from the document screen",
    "nothing was exported",
  ],
  // Voice takes: encrypted with the document passphrase, and the
  // unencrypted-export confirm.
  "src/components/PerformanceStrip.tsx": [
    "takes are encrypted with its passphrase",
    "exporting a private take creates an unencrypted audio file anyone can play",
    "tap export again to confirm",
  ],
  // Screens (presence only; this lane does not edit them).
  "src/screens/LibraryScreen.tsx": [
    "make private — encrypted with a passphrase",
    "there is no recovery: if you forget this passphrase",
    "the entry can't be opened again",
    "it locks when the app is backgrounded",
    "private entries are searched by title only",
  ],
  "src/screens/CanvasScreen.tsx": [
    "is encrypted on this device",
    "unlocking is in-memory only",
    "it locks again when the app backgrounds",
    "there is no passphrase recovery",
    "forget it and the document is gone",
    "snapshots, clips and people/places made before privatizing stay plain text",
  ],
};

describe("plain-language private/encrypted explanations", () => {
  for (const [rel, phrases] of Object.entries(REQUIRED)) {
    it(`${rel} explains private/encrypted in plain words`, () => {
      const copy = copyOf(rel);
      const missing = phrases.filter((phrase) => !copy.includes(phrase));
      expect(missing, `${rel} is missing explanation phrases`).toEqual([]);
    });
  }

  it("scans every component and screen surface", () => {
    // Guard the guard: if a surface moves, this list must be updated
    // deliberately instead of the scan silently shrinking.
    for (const rel of [
      "src/components/JournalHome.tsx",
      "src/components/HelpPanel.tsx",
      "src/components/SyncPanel.tsx",
      "src/screens/LibraryScreen.tsx",
      "src/screens/CanvasScreen.tsx",
    ]) {
      expect(FILES).toContain(rel);
      expect(copyOf(rel).length).toBeGreaterThan(500);
    }
  });
});

/* ------------------------------------------------------------------ */
/* 2. No misleading absolutes                                          */
/* ------------------------------------------------------------------ */

// label -> pattern + why it misleads. Applied to every scanned file.
const BANNED: Array<{ label: string; pattern: RegExp; why: string }> = [
  {
    label: "only-you-can-open",
    pattern: /only you can (open|read|access)/,
    why: "anyone who knows or guesses the passphrase can open it",
  },
  {
    label: "nobody-else-can-read",
    pattern: /(nobody|no one) else can (read|open|access)/,
    why: "anyone who knows or guesses the passphrase can read it",
  },
  {
    label: "nobody-can-recover",
    pattern: /nobody can recover/,
    why: "say VersoPad cannot recover it; do not claim about everybody",
  },
  {
    label: "only-passphrase-opens",
    pattern: /only (that|the|your) passphrase (can )?opens/,
    why: "say the passphrase is needed to open it, not that it alone opens it",
  },
  {
    label: "only-ever-sees",
    pattern: /only ever (sees|stores|gets)/,
    why: "a destination still sees the encrypted file, its size and dates",
  },
  {
    label: "server-cannot-read",
    pattern: /(server|provider|cloud account) (can't|cannot) read/,
    why: "say reading it needs the passphrase; a weak one can be guessed",
  },
  {
    label: "reveals-nothing",
    pattern: /reveals nothing/,
    why: "a wrong passphrase simply does not open the entry",
  },
  {
    label: "shows-only-private-entry",
    pattern: /shows only "private entry"/,
    why: "existence, kind and change date still show in the library",
  },
  {
    label: "never-searched-unqualified",
    // "Locked private entries are never searched" is true and
    // required above; the unqualified claim is not, because an
    // unlocked private journal entry is searchable until it locks.
    pattern: /(?<!locked private entries are )never searched/,
    why: "qualify with locked; unlocked private entries are searchable",
  },
  {
    label: "only-on-this-screen",
    pattern: /only on this screen/,
    why: "unlocking is session-wide in memory, not confined to one screen",
  },
  {
    label: "can-never-be-opened",
    pattern: /can never be opened/,
    why: "say it cannot be opened without the passphrase",
  },
  {
    label: "hype-claims",
    pattern:
      /military[- ]grade|bank[- ]level|unbreakable|zero[- ]knowledge|end[- ]to[- ]end encrypt|guaranteed (safe|private|secure)|completely (safe|secure|private)/,
    why: "no such claim is made or audited for this encryption",
  },
];

describe("no misleading private/encrypted claims", () => {
  for (const { label, pattern, why } of BANNED) {
    it(`no "${label}" copy (${why})`, () => {
      const hits = FILES.filter((rel) => pattern.test(copyOf(rel)));
      expect(hits, `"${label}" found; ${why}`).toEqual([]);
    });
  }
});

/* ------------------------------------------------------------------ */
/* 3. Jargon ratchet                                                   */
/* ------------------------------------------------------------------ */

// Developer words a writer should not need: say "plain, readable
// text", "encrypted file", "encrypted on this phone", and that
// analysis runs on this phone instead of "sending" text anywhere.
const JARGON: Array<{ label: string; pattern: RegExp }> = [
  { label: "plaintext", pattern: /\bplaintext\b/g },
  { label: "ciphertext", pattern: /\bciphertext\b/g },
  { label: "encrypted-at-rest", pattern: /encrypted at rest/g },
  { label: "on-device", pattern: /\bon-device\b/g },
  {
    label: "sends-text-to-analyzer",
    pattern: /sends (this entry's |the )?text to the analyzer/g,
  },
];

// Pre-existing occurrences in screens/wiring, which this lane does
// not edit. Exact counts: fixing one fails here until its entry is
// removed or lowered, so the list can only shrink.
const KNOWN_JARGON: Record<string, Record<string, number>> = {
  // Export menu/toast wording ("Export plaintext", "ciphertext
  // backup"), the lock badge/details line ("encrypted at rest"),
  // and the flow-analysis opt-in line.
  "src/screens/CanvasScreen.tsx": {
    plaintext: 3,
    ciphertext: 2,
    "encrypted-at-rest": 2,
    "sends-text-to-analyzer": 1,
  },
  // Compile-skip notices naming private plaintext.
  "src/screens/libraryWiring.ts": { plaintext: 2 },
  // Cleanup command search keywords + analyze command title.
  "src/screens/canvasWiring.ts": {
    plaintext: 1,
    "sends-text-to-analyzer": 1,
  },
};

describe("plain words, not developer jargon", () => {
  it("jargon occurrences match the known, shrinking allowlist", () => {
    const found: Record<string, Record<string, number>> = {};
    for (const rel of FILES) {
      const copy = copyOf(rel);
      for (const { label, pattern } of JARGON) {
        const count = [...copy.matchAll(pattern)].length;
        if (count > 0) (found[rel] ??= {})[label] = count;
      }
    }
    expect(found).toEqual(KNOWN_JARGON);
  });
});
