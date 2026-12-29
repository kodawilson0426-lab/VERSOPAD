/*
 * Wave 9 lane 7 tests: journal prompts engine (src/journal/prompts.ts).
 * Anchors: an original prompt bank by writing mode (no text shared
 * with the reflection bank or the journal-method banks), rotation
 * that never repeats inside a cycle or across its boundary, and no
 * streak guilt anywhere — rotation depends only on mode + date, so
 * time away creates no backlog, and every exported string is scanned
 * for loss/guilt framing.
 */
import { describe, expect, it } from "vitest";
import {
  JOURNAL_MODE_PROMPTS,
  JOURNAL_PROMPT_MODES,
  MODE_PROMPT_REPEAT_FREE_WINDOW,
  PROMPT_SKIP_COPY,
  REFLECTION_PROMPTS,
  anotherModePrompt,
  isJournalPromptMode,
  journalPromptModeInfo,
  modePromptById,
  modePromptCycle,
  modePromptForDate,
  modePromptRotation,
  promptModesWithin,
  promptReturnCopy,
  promptsByMode,
  randomModePrompt,
  searchModePrompts,
  suggestPromptMode,
  type JournalPromptMode,
} from "../src/journal/prompts";
import { JOURNAL_METHODS } from "../src/journal/journalDepth";
import { GRATITUDE_LETTER_METHODS } from "../src/journal/journalDepth2";

const MODES = JOURNAL_PROMPT_MODES.map((info) => info.id);

const normalize = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

describe("mode bank shape", () => {
  it("has eight modes, each with metadata and a full bank", () => {
    expect(JOURNAL_PROMPT_MODES).toHaveLength(8);
    expect(new Set(MODES).size).toBe(8);
    for (const info of JOURNAL_PROMPT_MODES) {
      expect(info.label.length).toBeGreaterThan(2);
      expect(info.blurb.length).toBeGreaterThan(20);
      expect(info.minutes.min).toBeGreaterThan(0);
      expect(info.minutes.max).toBeGreaterThanOrEqual(info.minutes.min);
      expect(["light", "medium", "deep"]).toContain(info.depth);
      expect(promptsByMode(info.id)).toHaveLength(8);
    }
    expect(JOURNAL_MODE_PROMPTS).toHaveLength(64);
  });

  it("every prompt has a unique id, real text, and a starter line", () => {
    const ids = new Set(JOURNAL_MODE_PROMPTS.map((p) => p.id));
    expect(ids.size).toBe(JOURNAL_MODE_PROMPTS.length);
    for (const prompt of JOURNAL_MODE_PROMPTS) {
      expect(prompt.id).toMatch(new RegExp(`^mode-${prompt.mode}-\\d+$`));
      expect(prompt.text.length).toBeGreaterThan(20);
      expect(prompt.starter.length).toBeGreaterThan(5);
      expect(modePromptById(prompt.id)).toBe(prompt);
    }
    expect(modePromptById("mode-morning-99")).toBeUndefined();
  });

  it("bank text is original: no duplicates within or across banks", () => {
    // Every pre-existing prompt text (reflection + method banks).
    // Those banks predate this lane and may echo each other; the
    // mode bank must not repeat any of them, or itself.
    const existing = new Set<string>();
    for (const p of REFLECTION_PROMPTS) existing.add(normalize(p.text));
    for (const method of JOURNAL_METHODS) {
      for (const p of method.prompts) existing.add(normalize(p.text));
    }
    for (const method of GRATITUDE_LETTER_METHODS) {
      for (const p of method.prompts) existing.add(normalize(p.text));
    }
    const seen = new Set<string>();
    for (const p of JOURNAL_MODE_PROMPTS) {
      const key = normalize(p.text);
      expect(existing.has(key), `${p.id} repeats an existing prompt`).toBe(false);
      expect(seen.has(key), `${p.id} repeats another mode prompt`).toBe(false);
      seen.add(key);
    }
  });

  it("the bank and mode metadata are frozen against mutation", () => {
    expect(Object.isFrozen(JOURNAL_MODE_PROMPTS)).toBe(true);
    expect(Object.isFrozen(JOURNAL_PROMPT_MODES)).toBe(true);
    for (const prompt of JOURNAL_MODE_PROMPTS) {
      expect(Object.isFrozen(prompt)).toBe(true);
    }
    for (const info of JOURNAL_PROMPT_MODES) {
      expect(Object.isFrozen(info)).toBe(true);
      expect(Object.isFrozen(info.minutes)).toBe(true);
    }
    // promptsByMode hands out a fresh array the caller may mutate.
    const bank = promptsByMode("morning");
    bank.pop();
    expect(promptsByMode("morning")).toHaveLength(8);
  });

  it("validates mode values from untrusted input", () => {
    expect(isJournalPromptMode("morning")).toBe(true);
    expect(isJournalPromptMode("two-minute")).toBe(true);
    expect(isJournalPromptMode("daily-log")).toBe(false);
    expect(isJournalPromptMode("")).toBe(false);
    expect(isJournalPromptMode(null)).toBe(false);
    expect(isJournalPromptMode(42)).toBe(false);
    expect(isJournalPromptMode(undefined)).toBe(false);
    expect(journalPromptModeInfo("letter").label).toBe("Letter");
    expect(() =>
      journalPromptModeInfo("nope" as JournalPromptMode),
    ).toThrow(RangeError);
    expect(() => promptsByMode("nope" as JournalPromptMode)).toThrow(
      RangeError,
    );
  });
});

describe("mode rotation", () => {
  it("is deterministic per mode and day, and stays inside the mode", () => {
    for (const mode of MODES) {
      const prompt = modePromptForDate(mode, "2026-12-29");
      expect(prompt).toBe(modePromptForDate(mode, "2026-12-29"));
      expect(prompt.mode).toBe(mode);
    }
  });

  it("modes rotate independently, not in lockstep", () => {
    // Same bank position on the same day for every mode would mean
    // the salt is not separating the rotations.
    const positions = new Set(
      MODES.map((mode) => {
        const prompt = modePromptForDate(mode, "2026-12-29");
        return prompt.id.split("-").pop();
      }),
    );
    expect(positions.size).toBeGreaterThan(1);
  });

  it("browsing a cycle from any day shows every prompt exactly once", () => {
    for (const mode of MODES) {
      for (const start of ["2026-12-29", "2027-01-01", "2028-02-27", "1960-05-01"]) {
        const cycle = modePromptCycle(mode, start);
        expect(cycle).toHaveLength(8);
        expect(new Set(cycle.map((p) => p.id)).size).toBe(8);
        expect(cycle[0]).toBe(modePromptForDate(mode, start));
        expect(cycle.every((p) => p.mode === mode)).toBe(true);
      }
    }
  });

  it("no prompt repeats within the repeat-free window, boundary included", () => {
    const w = MODE_PROMPT_REPEAT_FREE_WINDOW;
    expect(w).toBe(3);
    for (const mode of MODES) {
      // Two years of days crosses ~91 cycle boundaries per mode.
      const rotation = modePromptRotation(mode, "2026-01-01", 365);
      const rotation2 = modePromptRotation(mode, "2027-01-01", 365);
      const all = [...rotation, ...rotation2];
      for (let i = 0; i + w <= all.length; i++) {
        const windowIds = all.slice(i, i + w).map((p) => p.id);
        expect(new Set(windowIds).size).toBe(w);
      }
      // Consecutive days are never the same prompt.
      for (let i = 1; i < all.length; i++) {
        expect(all[i].id).not.toBe(all[i - 1].id);
      }
    }
  });

  it("an aligned cycle in a rotation contains the whole bank once", () => {
    // Find an aligned start by walking to a cycle boundary via the
    // cycle API: a rotation whose first 8 entries are a full bank.
    for (const mode of MODES) {
      const rotation = modePromptRotation(mode, "2026-03-01", 64);
      const bankIds = new Set(promptsByMode(mode).map((p) => p.id));
      let found = false;
      for (let i = 0; i + 8 <= rotation.length && !found; i++) {
        const slice = new Set(rotation.slice(i, i + 8).map((p) => p.id));
        if (slice.size === 8 && [...slice].every((id) => bankIds.has(id))) {
          found = true;
        }
      }
      expect(found).toBe(true);
    }
  });

  it("rotation count is clamped and bad dates throw", () => {
    expect(modePromptRotation("morning", "2026-12-29", 0)).toEqual([]);
    expect(modePromptRotation("morning", "2026-12-29", -4)).toEqual([]);
    expect(modePromptRotation("morning", "2026-12-29", Number.NaN)).toEqual([]);
    expect(modePromptRotation("morning", "2026-12-29", 10_000)).toHaveLength(366);
    expect(modePromptRotation("morning", "2026-12-29", 5.9)).toHaveLength(5);
    expect(() => modePromptForDate("morning", "2026-02-30")).toThrow(RangeError);
    expect(() => modePromptForDate("morning", "29-12-2026")).toThrow(RangeError);
    expect(() => modePromptCycle("morning", "")).toThrow(RangeError);
  });

  it("time away creates no backlog: a date's prompt ignores history", () => {
    // The prompt for a day is the same whether the writer wrote
    // yesterday or has been away for a year — there is no queue of
    // skipped prompts to work through.
    const afterGap = modePromptForDate("evening", "2027-06-15");
    const rotation = modePromptRotation("evening", "2026-06-15", 366);
    expect(rotation[365]).toBe(afterGap);
    expect(modePromptCycle("evening", "2027-06-15")[0]).toBe(afterGap);
  });
});

describe("another prompt browsing", () => {
  it("walks the cycle without repeats, then starts a fresh round", () => {
    const shown: string[] = [];
    const seenOrder: string[] = [];
    for (let i = 0; i < 8; i++) {
      const { prompt, freshRound } = anotherModePrompt(
        "creative-spark",
        "2026-12-29",
        shown,
      );
      expect(freshRound).toBe(false);
      seenOrder.push(prompt.id);
      shown.push(prompt.id);
    }
    expect(new Set(seenOrder).size).toBe(8);
    expect(seenOrder).toEqual(
      modePromptCycle("creative-spark", "2026-12-29").map((p) => p.id),
    );
    const wrapped = anotherModePrompt("creative-spark", "2026-12-29", shown);
    expect(wrapped.freshRound).toBe(true);
    expect(wrapped.prompt.id).toBe(seenOrder[0]);
  });

  it("ignores unknown shown ids and accepts any iterable", () => {
    const today = modePromptForDate("letter", "2026-12-29");
    const { prompt, freshRound } = anotherModePrompt(
      "letter",
      "2026-12-29",
      new Set(["not-a-prompt", today.id]),
    );
    expect(freshRound).toBe(false);
    expect(prompt.id).not.toBe(today.id);
    expect(prompt.mode).toBe("letter");
  });
});

describe("random and search", () => {
  it("randomModePrompt honors the rng and exclusions", () => {
    const bank = promptsByMode("morning");
    expect(randomModePrompt("morning", () => 0)).toBe(bank[0]);
    expect(randomModePrompt("morning", () => 0.999)).toBe(bank[bank.length - 1]);
    // Out-of-range rng values are clamped, never crash.
    expect(randomModePrompt("morning", () => 5)).toBe(bank[bank.length - 1]);
    expect(randomModePrompt("morning", () => -1)).toBe(bank[0]);

    const excluded = bank.slice(1).map((p) => p.id);
    expect(randomModePrompt("morning", () => 0.5, excluded)).toBe(bank[0]);
    // Excluding the whole bank falls back to the full bank.
    const all = bank.map((p) => p.id);
    expect(randomModePrompt("morning", () => 0, all)).toBe(bank[0]);
  });

  it("searchModePrompts is token-AND over text, starter, and label", () => {
    expect(searchModePrompts("")).toEqual([]);
    expect(searchModePrompts("   ")).toEqual([]);
    const letterHits = searchModePrompts("letter");
    expect(letterHits.length).toBeGreaterThan(0);
    expect(letterHits.every((p) => p.mode === "letter")).toBe(true);

    const weather = searchModePrompts("weather report");
    expect(weather.map((p) => p.id)).toEqual(["mode-two-minute-7"]);

    const scoped = searchModePrompts("today", "morning");
    expect(scoped.length).toBeGreaterThan(0);
    expect(scoped.every((p) => p.mode === "morning")).toBe(true);
    expect(searchModePrompts("today zzznotaword")).toEqual([]);
  });
});

describe("mode suggestion and time fit", () => {
  it("suggests by time of day, with short time winning", () => {
    expect(suggestPromptMode(7)).toBe("morning");
    expect(suggestPromptMode(11)).toBe("morning");
    expect(suggestPromptMode(12)).toBe("creative-spark");
    expect(suggestPromptMode(17)).toBe("creative-spark");
    expect(suggestPromptMode(18)).toBe("evening");
    expect(suggestPromptMode(23)).toBe("evening");
    expect(suggestPromptMode(2)).toBe("evening");
    expect(suggestPromptMode(7, 3)).toBe("two-minute");
    expect(suggestPromptMode(20, 5)).toBe("two-minute");
    expect(suggestPromptMode(7, 30)).toBe("morning");
  });

  it("validates hour and minutes", () => {
    expect(() => suggestPromptMode(-1)).toThrow(RangeError);
    expect(() => suggestPromptMode(24)).toThrow(RangeError);
    expect(() => suggestPromptMode(7.5)).toThrow(RangeError);
    expect(() => suggestPromptMode(7, -1)).toThrow(RangeError);
    expect(() => suggestPromptMode(7, Number.NaN)).toThrow(RangeError);
  });

  it("promptModesWithin fits the time available", () => {
    expect(promptModesWithin(2).map((i) => i.id)).toEqual(["two-minute"]);
    const ten = promptModesWithin(10).map((i) => i.id);
    expect(ten).toContain("morning");
    expect(ten).toContain("letter");
    expect(ten).not.toContain("deep-dive");
    expect(promptModesWithin(30)).toHaveLength(8);
    expect(promptModesWithin(0)).toEqual([]);
    expect(() => promptModesWithin(-1)).toThrow(RangeError);
    expect(() => promptModesWithin(Number.POSITIVE_INFINITY)).toThrow(
      RangeError,
    );
  });
});

describe("no streak guilt", () => {
  const GUILT_PHRASES = [
    "streak",
    "missed",
    "fell behind",
    "fall behind",
    "catch up",
    "overdue",
    "break the chain",
    "broken chain",
    "lost your",
    "back to zero",
    "reset to zero",
    "you should have",
    "lazy",
    "shame",
    "guilt",
    "don't break",
    "do not break",
    "keep it up or",
    "every single day",
  ];

  function allExportedCopy(): string[] {
    const copy: string[] = [PROMPT_SKIP_COPY];
    for (const info of JOURNAL_PROMPT_MODES) {
      copy.push(info.label, info.blurb);
    }
    for (const prompt of JOURNAL_MODE_PROMPTS) {
      copy.push(prompt.text, prompt.starter);
    }
    for (const days of [null, 0, 1, 2, 6, 7, 29, 30, 365, 3650] as const) {
      const { headline, body } = promptReturnCopy(days);
      copy.push(headline, body);
    }
    return copy;
  }

  it("no exported copy uses loss or guilt framing", () => {
    for (const text of allExportedCopy()) {
      const lower = text.toLowerCase();
      for (const phrase of GUILT_PHRASES) {
        expect(lower, `"${text}" contains guilt phrase "${phrase}"`).not.toContain(
          phrase,
        );
      }
    }
  });

  it("return copy welcomes every gap length the same way", () => {
    expect(promptReturnCopy(null).headline).toContain("first page");
    expect(promptReturnCopy(0).headline).toBe("Back again today");
    expect(promptReturnCopy(1).headline).toBe("Good to see you");
    for (const days of [2, 6, 7, 29, 30, 365, 3650]) {
      expect(promptReturnCopy(days).headline).toBe("Welcome back");
      expect(promptReturnCopy(days).body.length).toBeGreaterThan(20);
    }
    // A long absence is met with the same warmth, stated plainly.
    expect(promptReturnCopy(365).body).toContain("without keeping score");
    expect(promptReturnCopy(14).body).toContain("Nothing piled up");
  });

  it("return copy handles clock skew and rejects nonsense", () => {
    expect(promptReturnCopy(-2)).toEqual(promptReturnCopy(0));
    expect(promptReturnCopy(3.9)).toEqual(promptReturnCopy(3));
    expect(() => promptReturnCopy(Number.NaN)).toThrow(RangeError);
    expect(() => promptReturnCopy(Number.POSITIVE_INFINITY)).toThrow(
      RangeError,
    );
  });

  it("skip copy promises no pile-up", () => {
    expect(PROMPT_SKIP_COPY.toLowerCase()).toContain("skipping is always fine");
    expect(PROMPT_SKIP_COPY.toLowerCase()).toContain("pile up");
  });
});
