/*
 * S5 journal + encryption tests (M6). WebCrypto is available in Node,
 * so these run the real AES-GCM/PBKDF2 path — no mocks.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  JournalCryptoError,
  PBKDF2_ITERATIONS,
  PRIVATE_TITLE,
  assessPassphrase,
  changePassphrase,
  decryptDocument,
  encryptDocument,
  isPrivateMetadata,
  validateCryptoMetadata,
  type PrivatePlaintext,
} from "../src/journal/crypto";
import {
  addDays,
  calendarMonthGrid,
  collectTags,
  computeStreaks,
  dateExistsInTimeZone,
  dateKey,
  daysBetween,
  entriesOnDate,
  extractHashtags,
  filterByTag,
  groupEntriesByDate,
  isDateKey,
  journalStats,
  normalizeTag,
  searchEntries,
  writingStats,
  type JournalEntry,
} from "../src/journal/journal";
import {
  REFLECTION_PROMPTS,
  PROMPT_REPEAT_FREE_WINDOW,
  promptCycleForDate,
  promptForDate,
  promptRotation,
  promptsByCategory,
  randomPrompt,
} from "../src/journal/prompts";
import {
  DEFAULT_AUTO_LOCK_MS,
  PrivateDocumentSession,
  PrivateSessionError,
  exportGuard,
  importPrivate,
  isPrivateDocument,
  prepareChangePassphrase,
  prepareExport,
  prepareExportMany,
  prepareMakePrivate,
  prepareOpen,
  prepareRemovePrivacy,
  prepareSave,
  type DocumentFields,
  type LockEvent,
} from "../src/journal/session";

const PASS = "correct horse battery staple";

function plaintext(overrides: Partial<PrivatePlaintext> = {}): PrivatePlaintext {
  return {
    title: "Dear diary — the real title",
    bodyJson: JSON.stringify({ type: "doc", content: [] }),
    bodyText: "Today I wrote a secret line about the moon.",
    metadata: { tags: ["secret-tag"], folder: "private-folder", bpm: 92 },
    ...overrides,
  };
}

async function expectCryptoError(
  promise: Promise<unknown>,
  code: string,
): Promise<void> {
  await expect(promise).rejects.toBeInstanceOf(JournalCryptoError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe("encryption round-trip", () => {
  it("decrypts back to the exact plaintext envelope", async () => {
    const stored = await encryptDocument(plaintext(), PASS);
    const unlocked = await decryptDocument(stored, PASS);
    expect(unlocked).toEqual(plaintext());
  });

  it("stores only ciphertext: private title, empty bodyText, bare metadata", async () => {
    const stored = await encryptDocument(plaintext(), PASS);
    expect(stored.title).toBe(PRIVATE_TITLE);
    expect(stored.bodyText).toBe("");
    expect(Object.keys(stored.metadata).sort()).toEqual(["crypto", "private"]);
    expect(stored.metadata.private).toBe(true);
    expect(stored.metadata.crypto.iterations).toBe(PBKDF2_ITERATIONS);
    expect(PBKDF2_ITERATIONS).toBe(210_000);
    // No plaintext leaks anywhere in the stored fields.
    const blob = JSON.stringify(stored);
    for (const leak of ["Dear diary", "secret line", "secret-tag", "private-folder"]) {
      expect(blob).not.toContain(leak);
    }
    expect(isPrivateMetadata(stored.metadata)).toBe(true);
  });

  it("salt is 16 bytes and iv is 12 bytes, base64", async () => {
    const stored = await encryptDocument(plaintext(), PASS);
    const { salt, iv } = validateCryptoMetadata(stored.metadata.crypto);
    expect(salt.length).toBe(16);
    expect(iv.length).toBe(12);
  });

  it("fresh salt and IV on every encrypt (same plaintext, new ciphertext)", async () => {
    const a = await encryptDocument(plaintext(), PASS);
    const b = await encryptDocument(plaintext(), PASS);
    expect(a.metadata.crypto.salt).not.toBe(b.metadata.crypto.salt);
    expect(a.metadata.crypto.iv).not.toBe(b.metadata.crypto.iv);
    expect(a.bodyJson).not.toBe(b.bodyJson);
    // Both still decrypt.
    expect(await decryptDocument(a, PASS)).toEqual(plaintext());
    expect(await decryptDocument(b, PASS)).toEqual(plaintext());
  });

  it("round-trips unicode, emoji, newlines and empty bodies", async () => {
    const doc = plaintext({
      title: "Ünïcödé 🔒 title",
      bodyText: "líne one\nlíne two — “quotes” 🎤\n",
      bodyJson: "{}",
      metadata: {},
    });
    expect(await decryptDocument(await encryptDocument(doc, PASS), PASS)).toEqual(doc);

    const empty = plaintext({ title: "", bodyText: "", bodyJson: "", metadata: {} });
    expect(await decryptDocument(await encryptDocument(empty, PASS), PASS)).toEqual(empty);
  });

  it("round-trips a large body (base64 chunking)", async () => {
    const big = plaintext({ bodyText: "word ".repeat(50_000) });
    const stored = await encryptDocument(big, PASS);
    expect((await decryptDocument(stored, PASS)).bodyText).toBe(big.bodyText);
  });

  it("binds ciphertext to document id when supplied (AAD)", async () => {
    const stored = await encryptDocument(plaintext(), PASS, { documentId: "doc-1" });
    expect(await decryptDocument(stored, PASS, { documentId: "doc-1" })).toEqual(plaintext());
    // Transplanted into another document, or unlocked without the id: fails.
    await expectCryptoError(
      decryptDocument(stored, PASS, { documentId: "doc-2" }),
      "WRONG_PASSPHRASE_OR_TAMPERED",
    );
    await expectCryptoError(
      decryptDocument(stored, PASS),
      "WRONG_PASSPHRASE_OR_TAMPERED",
    );
  });
});

describe("wrong passphrase and tamper detection", () => {
  it("wrong passphrase is a clean error, never plaintext", async () => {
    const stored = await encryptDocument(plaintext(), PASS);
    await expectCryptoError(
      decryptDocument(stored, "wrong passphrase entirely"),
      "WRONG_PASSPHRASE_OR_TAMPERED",
    );
    await expectCryptoError(decryptDocument(stored, PASS + " "), "WRONG_PASSPHRASE_OR_TAMPERED");
    await expectCryptoError(decryptDocument(stored, PASS.toUpperCase()), "WRONG_PASSPHRASE_OR_TAMPERED");
  });

  it("flipping one ciphertext character is detected", async () => {
    const stored = await encryptDocument(plaintext(), PASS);
    const chars = stored.bodyJson.split("");
    const i = Math.floor(chars.length / 2);
    chars[i] = chars[i] === "A" ? "B" : "A";
    await expectCryptoError(
      decryptDocument({ ...stored, bodyJson: chars.join("") }, PASS),
      "WRONG_PASSPHRASE_OR_TAMPERED",
    );
  });

  it("truncated ciphertext is detected", async () => {
    const stored = await encryptDocument(plaintext(), PASS);
    await expectCryptoError(
      decryptDocument({ ...stored, bodyJson: stored.bodyJson.slice(0, -8) }, PASS),
      "WRONG_PASSPHRASE_OR_TAMPERED",
    );
  });

  it("tampered salt, iv, or iterations are detected", async () => {
    const stored = await encryptDocument(plaintext(), PASS);
    const flip = (b64: string) => (b64[0] === "A" ? "B" : "A") + b64.slice(1);
    const withCrypto = (crypto: object) => ({
      bodyJson: stored.bodyJson,
      metadata: { private: true as const, crypto: { ...stored.metadata.crypto, ...crypto } },
    });
    await expectCryptoError(
      decryptDocument(withCrypto({ salt: flip(stored.metadata.crypto.salt) }), PASS),
      "WRONG_PASSPHRASE_OR_TAMPERED",
    );
    await expectCryptoError(
      decryptDocument(withCrypto({ iv: flip(stored.metadata.crypto.iv) }), PASS),
      "WRONG_PASSPHRASE_OR_TAMPERED",
    );
    // Iteration downgrade changes the derived key -> GCM rejects. (Below
    // the floor it is rejected even earlier, as invalid metadata.)
    await expectCryptoError(
      decryptDocument(withCrypto({ iterations: PBKDF2_ITERATIONS + 1 }), PASS),
      "WRONG_PASSPHRASE_OR_TAMPERED",
    );
    await expectCryptoError(
      decryptDocument(withCrypto({ iterations: 1_000 }), PASS),
      "INVALID_METADATA",
    );
  });

  it("malformed metadata is a clean INVALID_METADATA, not a crash", async () => {
    const stored = await encryptDocument(plaintext(), PASS);
    const bad = (metadata: never) => decryptDocument({ bodyJson: stored.bodyJson, metadata }, PASS);
    await expectCryptoError(bad({} as never), "INVALID_METADATA");
    await expectCryptoError(bad({ private: true } as never), "INVALID_METADATA");
    await expectCryptoError(
      bad({ private: true, crypto: { salt: "!!!", iv: stored.metadata.crypto.iv, iterations: PBKDF2_ITERATIONS } } as never),
      "INVALID_METADATA",
    );
    await expectCryptoError(
      bad({ private: true, crypto: { salt: stored.metadata.crypto.salt, iv: "AAAA", iterations: PBKDF2_ITERATIONS } } as never),
      "INVALID_METADATA",
    );
    await expectCryptoError(
      bad({ private: true, crypto: { ...stored.metadata.crypto, iterations: 999_999_999 } } as never),
      "INVALID_METADATA",
    );
    await expectCryptoError(
      decryptDocument({ bodyJson: "not base64!!", metadata: stored.metadata }, PASS),
      "INVALID_METADATA",
    );
    expect(isPrivateMetadata({ private: true })).toBe(false);
    expect(isPrivateMetadata(null)).toBe(false);
    expect(isPrivateMetadata({})).toBe(false);
  });

  it("empty passphrase is rejected on both sides", async () => {
    await expectCryptoError(encryptDocument(plaintext(), ""), "INVALID_INPUT");
    const stored = await encryptDocument(plaintext(), PASS);
    await expectCryptoError(decryptDocument(stored, ""), "INVALID_INPUT");
  });

  it("changePassphrase re-locks under the new passphrase only", async () => {
    const stored = await encryptDocument(plaintext(), PASS);
    const relocked = await changePassphrase(stored, PASS, "a brand new passphrase");
    expect(await decryptDocument(relocked, "a brand new passphrase")).toEqual(plaintext());
    await expectCryptoError(decryptDocument(relocked, PASS), "WRONG_PASSPHRASE_OR_TAMPERED");
    await expectCryptoError(
      changePassphrase(stored, "not the passphrase", "whatever whatever"),
      "WRONG_PASSPHRASE_OR_TAMPERED",
    );
  });

  it("assessPassphrase ranks length and flags common choices", () => {
    expect(assessPassphrase("").score).toBe(0);
    expect(assessPassphrase("password").score).toBe(0);
    expect(assessPassphrase("aaaaaa").score).toBe(0);
    expect(assessPassphrase("short1").score).toBeLessThan(assessPassphrase(PASS).score);
    expect(assessPassphrase(PASS).score).toBeGreaterThanOrEqual(3);
  });
});

// ---------------------------------------------------------------------------
// journal logic
// ---------------------------------------------------------------------------

const entry = (id: string, iso: string, extra: Partial<JournalEntry> = {}): JournalEntry => ({
  id,
  title: `Entry ${id}`,
  bodyText: `body of ${id}`,
  createdAt: Date.parse(iso),
  updatedAt: Date.parse(iso),
  ...extra,
});

describe("date keys", () => {
  it("uses the requested timezone's calendar day", () => {
    const ts = Date.parse("2026-12-28T02:30:00Z");
    expect(dateKey(ts, "UTC")).toBe("2026-12-28");
    expect(dateKey(ts, "America/New_York")).toBe("2026-12-27");
  });

  it("addDays/daysBetween handle month, year and leap boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); // leap year
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-25", "2026-12-28")).toBe(3);
    expect(daysBetween("2026-12-28", "2026-12-25")).toBe(-3);
    expect(isDateKey("2028-02-29")).toBe(true);
    expect(isDateKey("2026-02-29")).toBe(false);
    expect(isDateKey("28-12-2026")).toBe(false);
  });
});

describe("calendar month grid", () => {
  const entries = [
    entry("a", "2026-12-28T15:00:00Z"),
    entry("b", "2026-12-28T18:00:00Z", { locked: true, private: true, bodyText: "" }),
    entry("c", "2026-12-01T12:00:00Z"),
    entry("d", "2027-01-01T12:00:00Z"),
  ];

  it("builds whole weeks with correct in-month days (Dec 2026)", () => {
    const grid = calendarMonthGrid(2026, 12, entries, { today: "2026-12-28", timeZone: "UTC" });
    for (const week of grid.weeks) expect(week).toHaveLength(7);
    const cells = grid.weeks.flat();
    expect(cells.filter((c) => c.inMonth)).toHaveLength(31);
    // Dec 1 2026 is a Tuesday -> 2 leading cells with Sunday start.
    expect(cells[0].dateKey).toBe("2026-11-29");
    expect(cells[2].dateKey).toBe("2026-12-01");
  });

  it("marks today, counts entries, flags locked, includes adjacent months", () => {
    const grid = calendarMonthGrid(2026, 12, entries, { today: "2026-12-28", timeZone: "UTC" });
    const cells = grid.weeks.flat();
    const dec28 = cells.find((c) => c.dateKey === "2026-12-28")!;
    expect(dec28.isToday).toBe(true);
    expect(dec28.entryCount).toBe(2);
    expect(dec28.hasLocked).toBe(true);
    expect(dec28.entryIds.sort()).toEqual(["a", "b"]);
    const jan1 = cells.find((c) => c.dateKey === "2027-01-01")!;
    expect(jan1.inMonth).toBe(false);
    expect(jan1.entryCount).toBe(1);
  });

  it("respects weekStartsOn and leap February", () => {
    const monday = calendarMonthGrid(2026, 12, [], { weekStartsOn: 1, today: "2026-12-28", timeZone: "UTC" });
    expect(monday.weeks[0][0].dateKey).toBe("2026-11-30"); // Monday
    const feb = calendarMonthGrid(2028, 2, [], { today: "2028-02-01", timeZone: "UTC" });
    expect(feb.weeks.flat().filter((c) => c.inMonth)).toHaveLength(29);
  });

  it("groups and lists entries by date, newest first", () => {
    const groups = groupEntriesByDate(entries, "UTC");
    expect(groups.get("2026-12-28")!.map((e) => e.id)).toEqual(["b", "a"]);
    expect(entriesOnDate(entries, "2026-12-01", "UTC").map((e) => e.id)).toEqual(["c"]);
    expect(entriesOnDate(entries, "2026-12-02", "UTC")).toEqual([]);
  });
});

describe("streaks", () => {
  const on = (days: string[]) => days.map((d, i) => entry(`e${i}`, `${d}T12:00:00Z`));
  const opts = { today: "2026-12-28", timeZone: "UTC" };

  it("counts current streak ending today", () => {
    const s = computeStreaks(on(["2026-12-26", "2026-12-27", "2026-12-28"]), opts);
    expect(s).toMatchObject({ current: 3, longest: 3, totalDays: 3 });
  });

  it("streak stays alive when today has no entry yet", () => {
    const s = computeStreaks(on(["2026-12-26", "2026-12-27"]), opts);
    expect(s.current).toBe(2);
  });

  it("a gap breaks current but longest remembers", () => {
    const s = computeStreaks(
      on(["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-28"]),
      opts,
    );
    expect(s.current).toBe(1);
    expect(s.longest).toBe(4);
    expect(s.lastEntryDate).toBe("2026-12-28");
  });

  it("multiple entries one day count once; empty is zero", () => {
    const s = computeStreaks(on(["2026-12-28", "2026-12-28"]), opts);
    expect(s).toMatchObject({ current: 1, totalDays: 1 });
    expect(computeStreaks([], opts)).toEqual({
      current: 0, longest: 0, totalDays: 0, lastEntryDate: null, futureDays: 0,
    });
  });
});

describe("tags and search", () => {
  const entries: JournalEntry[] = [
    entry("a", "2026-12-27T12:00:00Z", {
      title: "Moon notes", bodyText: "the moon over the studio #music #Night",
      tags: ["Studio Life"],
    }),
    entry("b", "2026-12-28T12:00:00Z", {
      title: "Morning pages", bodyText: "coffee and quiet #music",
    }),
    entry("locked", "2026-12-28T13:00:00Z", {
      title: PRIVATE_TITLE, bodyText: "moon secret #music",
      private: true, locked: true, tags: ["music"],
    }),
  ];

  it("normalizes tags and extracts hashtags", () => {
    expect(normalizeTag("  #Studio Life ")).toBe("studio-life");
    expect(extractHashtags("a #One b #two-three c#no d #4ever")).toEqual([
      "one", "two-three", "4ever",
    ]);
    expect(extractHashtags(undefined)).toEqual([]);
  });

  it("collects tag counts from unlocked entries only", () => {
    expect(collectTags(entries)).toEqual([
      { tag: "music", count: 2 },
      { tag: "night", count: 1 },
      { tag: "studio-life", count: 1 },
    ]);
    expect(filterByTag(entries, "#Music").map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("searches title/tags/body with AND terms, never locked entries", () => {
    expect(searchEntries(entries, "moon").map((r) => r.entry.id)).toEqual(["a"]);
    expect(searchEntries(entries, "secret")).toEqual([]); // locked body invisible
    expect(searchEntries(entries, "music quiet").map((r) => r.entry.id)).toEqual(["b"]);
    expect(searchEntries(entries, "")).toEqual([]);
    const [top] = searchEntries(entries, "moon");
    expect(top.snippet).toContain("moon");
    expect(top.score).toBeGreaterThan(1); // title + body
  });

  it("stats count words from unlocked entries only", () => {
    const stats = journalStats(entries, { today: "2026-12-28", timeZone: "UTC" });
    expect(stats.totalEntries).toBe(3);
    expect(stats.lockedEntries).toBe(1);
    expect(stats.daysWritten).toBe(2);
    expect(stats.currentStreak).toBe(2);
    expect(stats.totalWords).toBe(
      "the moon over the studio #music #Night".split(" ").length +
        "coffee and quiet #music".split(" ").length,
    );
    expect(stats.entriesThisWeek).toBe(3);
  });
});

describe("reflection prompts", () => {
  it("has a real original list across categories", () => {
    expect(REFLECTION_PROMPTS.length).toBeGreaterThanOrEqual(30);
    const ids = new Set(REFLECTION_PROMPTS.map((p) => p.id));
    expect(ids.size).toBe(REFLECTION_PROMPTS.length);
    for (const p of REFLECTION_PROMPTS) expect(p.text.length).toBeGreaterThan(20);
    expect(promptsByCategory("craft").length).toBeGreaterThan(0);
  });

  it("promptForDate is deterministic per day and varies across days", () => {
    expect(promptForDate("2026-12-28")).toBe(promptForDate("2026-12-28"));
    const seen = new Set(
      Array.from({ length: 31 }, (_, i) => promptForDate(`2026-12-${String(i + 1).padStart(2, "0")}`).id),
    );
    expect(seen.size).toBeGreaterThan(10);
    expect(randomPrompt(() => 0)).toBe(REFLECTION_PROMPTS[0]);
  });
});

// ---------------------------------------------------------------------------
// Phase 2: private document session (S5)
// ---------------------------------------------------------------------------

async function storedPrivate(
  id = "doc-1",
  overrides: Partial<PrivatePlaintext> = {},
): Promise<DocumentFields> {
  const fields = await encryptDocument(plaintext(overrides), PASS, {
    documentId: id,
  });
  return { id, docType: "journal", ...fields };
}

function plainDoc(id = "plain-1"): DocumentFields {
  return {
    id,
    title: "Open song",
    bodyJson: JSON.stringify({ type: "doc", content: [] }),
    bodyText: "a public line",
    docType: "song",
    metadata: { tags: ["open"] },
  };
}

describe("private session lifecycle", () => {
  it("unlock holds plaintext in memory; lock drops it", async () => {
    const session = new PrivateDocumentSession();
    const stored = await storedPrivate();
    const unlocked = await session.unlock(stored, PASS);
    expect(unlocked).toEqual(plaintext());
    expect(session.isUnlocked("doc-1")).toBe(true);
    expect(session.size).toBe(1);
    expect(session.unlockedIds()).toEqual(["doc-1"]);
    // get() hands out a copy: mutating it cannot corrupt the session.
    const copy = session.get("doc-1")!;
    copy.title = "mutated";
    copy.metadata.tags = ["mutated"];
    expect(session.get("doc-1")!.title).toBe(plaintext().title);
    expect(session.get("doc-1")!.metadata.tags).toEqual(["secret-tag"]);
    // Stringifying the session never leaks plaintext or passphrase.
    const blob = JSON.stringify(session);
    for (const leak of ["Dear diary", "secret line", PASS]) {
      expect(blob).not.toContain(leak);
    }
    expect(session.lock("doc-1")).toBe(true);
    expect(session.isUnlocked("doc-1")).toBe(false);
    expect(session.get("doc-1")).toBeUndefined();
    expect(session.lock("doc-1")).toBe(false);
  });

  it("wrong passphrase unlocks nothing and does not evict an existing entry", async () => {
    const session = new PrivateDocumentSession();
    const stored = await storedPrivate();
    await expect(session.unlock(stored, "wrong passphrase")).rejects.toMatchObject({
      code: "WRONG_PASSPHRASE_OR_TAMPERED",
    });
    expect(session.size).toBe(0);
    await session.unlock(stored, PASS);
    await expect(session.unlock(stored, "wrong again")).rejects.toBeInstanceOf(
      JournalCryptoError,
    );
    expect(session.isUnlocked("doc-1")).toBe(true);
    session.dispose();
  });

  it("update merges edits while unlocked and refuses while locked", async () => {
    const session = new PrivateDocumentSession();
    expect(() => session.update("doc-1", { bodyText: "x" })).toThrowError(
      PrivateSessionError,
    );
    session.adopt("doc-1", plaintext(), PASS);
    const updated = session.update("doc-1", { bodyText: "edited line" });
    expect(updated.bodyText).toBe("edited line");
    expect(updated.title).toBe(plaintext().title);
    expect(session.get("doc-1")!.bodyText).toBe("edited line");
    session.dispose();
  });

  it("lockAll locks everything, fires events, and survives broken listeners", async () => {
    const events: LockEvent[] = [];
    const session = new PrivateDocumentSession({
      onLock: (e) => events.push(e),
    });
    session.subscribe(() => {
      throw new Error("broken listener");
    });
    const unsubscribe = session.subscribe((e) => events.push(e));
    session.adopt("a", plaintext(), PASS);
    session.adopt("b", plaintext(), PASS);
    unsubscribe();
    expect(session.lockAll()).toBe(2);
    expect(session.size).toBe(0);
    expect(events.map((e) => `${e.id}:${e.reason}`)).toEqual(["a:all", "b:all"]);
    expect(session.lockAll()).toBe(0);
  });

  it("lockAll during an in-flight unlock cancels its landing", async () => {
    const session = new PrivateDocumentSession();
    const stored = await storedPrivate();
    const pending = session.unlock(stored, PASS);
    session.lockAll();
    await expect(pending).rejects.toMatchObject({ code: "UNLOCK_CANCELLED" });
    expect(session.isUnlocked("doc-1")).toBe(false);
  });
});

describe("prepareOpen / prepareSave", () => {
  it("opens plain documents as-is and locked private ones redacted", async () => {
    const plain = await prepareOpen(plainDoc());
    expect(plain.status).toBe("open");
    expect(plain.document.title).toBe("Open song");

    const stored = await storedPrivate();
    const locked = await prepareOpen(stored);
    expect(locked.status).toBe("locked");
    expect(locked.document.title).toBe(PRIVATE_TITLE);
    expect(locked.document.bodyText).toBe("");
    expect(JSON.stringify(locked.document)).not.toContain("secret line");
  });

  it("opens private with passphrase into the session; session copy wins after edits", async () => {
    const session = new PrivateDocumentSession();
    const stored = await storedPrivate();
    const opened = await prepareOpen(stored, { passphrase: PASS, session });
    expect(opened.status).toBe("open");
    expect(opened.document.title).toBe(plaintext().title);
    expect(session.isUnlocked("doc-1")).toBe(true);

    session.update("doc-1", { bodyText: "unsaved edit" });
    const reopened = await prepareOpen(stored, { session });
    expect(reopened.status).toBe("open");
    expect(reopened.document.bodyText).toBe("unsaved edit");
    session.dispose();
  });

  it("prepareOpen with a wrong passphrase throws cleanly and adopts nothing", async () => {
    const session = new PrivateDocumentSession();
    const stored = await storedPrivate();
    await expect(
      prepareOpen(stored, { passphrase: "nope", session }),
    ).rejects.toMatchObject({ code: "WRONG_PASSPHRASE_OR_TAMPERED" });
    expect(session.size).toBe(0);
  });

  it("prepareSave encrypts latest fields while unlocked and updates the session", async () => {
    const session = new PrivateDocumentSession();
    const stored = await storedPrivate();
    await session.unlock(stored, PASS);
    const edited: DocumentFields = {
      id: "doc-1",
      docType: "journal",
      title: "Dear diary — edited",
      bodyJson: "{}",
      bodyText: "a brand new secret",
      metadata: { tags: ["edited-tag"] },
    };
    const payload = await prepareSave(edited, session);
    expect(payload.title).toBe(PRIVATE_TITLE);
    expect(payload.bodyText).toBe("");
    const blob = JSON.stringify(payload);
    for (const leak of ["edited", "brand new secret", "edited-tag"]) {
      expect(blob).not.toContain(leak);
    }
    const roundTrip = await decryptDocument(payload, PASS, {
      documentId: "doc-1",
    });
    expect(roundTrip.title).toBe("Dear diary — edited");
    expect(roundTrip.bodyText).toBe("a brand new secret");
    expect(session.get("doc-1")!.bodyText).toBe("a brand new secret");
    session.dispose();
  });

  it("prepareSave refuses a locked private document, with or without a session", async () => {
    const stored = await storedPrivate();
    const session = new PrivateDocumentSession();
    await expect(prepareSave(stored, session)).rejects.toMatchObject({
      code: "PRIVATE_LOCKED_SAVE",
    });
    await expect(prepareSave(stored)).rejects.toMatchObject({
      code: "PRIVATE_LOCKED_SAVE",
    });
    // Even plaintext-shaped fields marked private are refused.
    await expect(
      prepareSave({ ...plainDoc("doc-1"), metadata: { private: true } }, session),
    ).rejects.toMatchObject({ code: "PRIVATE_LOCKED_SAVE" });
  });

  it("prepareSave passes plain documents through, stripping stale crypto keys", async () => {
    const doc = plainDoc();
    doc.metadata = {
      tags: ["open"],
      crypto: { salt: "AAAA", iv: "AAAA", iterations: PBKDF2_ITERATIONS },
    };
    const payload = await prepareSave(doc, new PrivateDocumentSession());
    expect(payload.title).toBe("Open song");
    expect(payload.metadata).toEqual({ tags: ["open"] });
  });
});

describe("make private / remove privacy", () => {
  it("prepareMakePrivate encrypts, adopts into session, reports strength", async () => {
    const session = new PrivateDocumentSession();
    const { payload, assessment } = await prepareMakePrivate(
      plainDoc("doc-9"),
      PASS,
      session,
    );
    expect(payload.title).toBe(PRIVATE_TITLE);
    expect(isPrivateDocument(payload)).toBe(true);
    expect(assessment.score).toBeGreaterThanOrEqual(3);
    expect(session.isUnlocked("doc-9")).toBe(true);
    const roundTrip = await decryptDocument(payload, PASS, {
      documentId: "doc-9",
    });
    expect(roundTrip.title).toBe("Open song");
    await expect(prepareMakePrivate(payload, PASS)).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    session.dispose();
  });

  it("prepareRemovePrivacy needs unlocked + explicit confirmation, then locks", async () => {
    const session = new PrivateDocumentSession();
    const stored = await storedPrivate();
    expect(() =>
      prepareRemovePrivacy(stored, session, { confirmPlaintextStorage: true }),
    ).toThrowError(PrivateSessionError);
    await session.unlock(stored, PASS);
    const held = session.get("doc-1")!;
    const doc: DocumentFields = { id: "doc-1", docType: "journal", ...held };
    expect(() =>
      prepareRemovePrivacy(doc, session, { confirmPlaintextStorage: false }),
    ).toThrowError(PrivateSessionError);
    expect(session.isUnlocked("doc-1")).toBe(true);
    const payload = prepareRemovePrivacy(doc, session, {
      confirmPlaintextStorage: true,
    });
    expect(payload.title).toBe(plaintext().title);
    expect(payload.metadata.private).toBeUndefined();
    expect(payload.metadata.crypto).toBeUndefined();
    expect(session.isUnlocked("doc-1")).toBe(false);
  });
});

describe("export guard", () => {
  it("plain documents export freely; private plaintext needs unlocked + explicit", async () => {
    const session = new PrivateDocumentSession();
    expect(exportGuard(plainDoc(), session).allowed).toBe(true);
    expect(prepareExport(plainDoc(), session).exportMode).toBe("plaintext");

    const stored = await storedPrivate();
    // Locked: refused even with explicit confirmation.
    const lockedDecision = exportGuard(stored, session, {
      explicitPlaintextExport: true,
    });
    expect(lockedDecision.allowed).toBe(false);
    expect(() =>
      prepareExport(stored, session, { explicitPlaintextExport: true }),
    ).toThrowError(PrivateSessionError);

    await session.unlock(stored, PASS);
    // Unlocked but not explicit: still refused.
    expect(exportGuard(stored, session).allowed).toBe(false);
    expect(() => prepareExport(stored, session)).toThrowError(
      expect.objectContaining({ code: "EXPORT_REFUSED", documentIds: ["doc-1"] }),
    );
    // Unlocked + explicit: real plaintext from the session, not ciphertext.
    const exported = prepareExport(stored, session, {
      explicitPlaintextExport: true,
    });
    expect(exported.exportMode).toBe("plaintext");
    expect(exported.title).toBe(plaintext().title);
    expect(exported.bodyText).toBe(plaintext().bodyText);
    session.dispose();
  });

  it("ciphertext backup export is allowed while locked and leaks nothing", async () => {
    const stored = await storedPrivate();
    const exported = prepareExport(stored, undefined, { mode: "ciphertext" });
    expect(exported.exportMode).toBe("ciphertext");
    expect(exported.title).toBe(PRIVATE_TITLE);
    expect(exported.bodyText).toBe("");
    expect(exported.bodyJson).toBe(stored.bodyJson);
    expect(JSON.stringify(exported)).not.toContain("secret line");
  });

  it("a private flag with damaged crypto metadata is still guarded", () => {
    const damaged: DocumentFields = {
      ...plainDoc("doc-x"),
      metadata: { private: true },
    };
    expect(isPrivateDocument(damaged)).toBe(true);
    expect(exportGuard(damaged, undefined, { explicitPlaintextExport: true }).allowed).toBe(false);
    expect(() => prepareExport(damaged)).toThrowError(PrivateSessionError);
  });

  it("batch export is all-or-nothing and names every refused id", async () => {
    const session = new PrivateDocumentSession();
    const a = await storedPrivate("doc-a");
    const b = await storedPrivate("doc-b");
    const docs = [plainDoc(), a, b];
    // Ciphertext backup of the whole library works while locked.
    const backup = prepareExportMany(docs, session, { mode: "ciphertext" });
    expect(backup.map((d) => d.exportMode)).toEqual([
      "plaintext",
      "ciphertext",
      "ciphertext",
    ]);
    // Plaintext batch refuses everything, naming both private ids.
    expect(() =>
      prepareExportMany(docs, session, { explicitPlaintextExport: true }),
    ).toThrowError(
      expect.objectContaining({
        code: "EXPORT_REFUSED",
        documentIds: ["doc-a", "doc-b"],
      }),
    );
  });
});

describe("importPrivate", () => {
  it("decrypts under the source id and re-encrypts under the new id", async () => {
    const stored = await storedPrivate("old-id");
    // A naive ciphertext copy under a new id can never decrypt (AAD).
    await expect(
      decryptDocument(
        { bodyJson: stored.bodyJson, metadata: stored.metadata ?? {} },
        PASS,
        { documentId: "new-id" },
      ),
    ).rejects.toMatchObject({ code: "WRONG_PASSPHRASE_OR_TAMPERED" });

    const session = new PrivateDocumentSession();
    const imported = await importPrivate(stored, PASS, "new-id");
    expect(imported.id).toBe("new-id");
    expect(imported.title).toBe(PRIVATE_TITLE);
    expect(imported.docType).toBe("journal");
    // Not adopted unless a session is explicitly passed.
    expect(session.size).toBe(0);
    const roundTrip = await decryptDocument(imported, PASS, {
      documentId: "new-id",
    });
    expect(roundTrip).toEqual(plaintext());
    await expect(
      decryptDocument(imported, PASS, { documentId: "old-id" }),
    ).rejects.toMatchObject({ code: "WRONG_PASSPHRASE_OR_TAMPERED" });

    const adopted = await importPrivate(stored, PASS, "new-id-2", { session });
    expect(adopted.id).toBe("new-id-2");
    expect(session.isUnlocked("new-id-2")).toBe(true);
    session.dispose();
  });

  it("supports a new passphrase on import and rejects wrong/non-private input", async () => {
    const stored = await storedPrivate("old-id");
    const imported = await importPrivate(stored, PASS, "new-id", {
      newPassphrase: "a different long passphrase",
    });
    await expect(
      decryptDocument(imported, PASS, { documentId: "new-id" }),
    ).rejects.toMatchObject({ code: "WRONG_PASSPHRASE_OR_TAMPERED" });
    expect(
      (
        await decryptDocument(imported, "a different long passphrase", {
          documentId: "new-id",
        })
      ).title,
    ).toBe(plaintext().title);

    await expect(importPrivate(stored, "wrong", "x")).rejects.toMatchObject({
      code: "WRONG_PASSPHRASE_OR_TAMPERED",
    });
    await expect(importPrivate(plainDoc(), PASS, "x")).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    await expect(
      importPrivate({ ...stored, id: "" }, PASS, "x"),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });
});

describe("prepareChangePassphrase", () => {
  it("locked flow verifies the old passphrase and re-encrypts under the new", async () => {
    const stored = await storedPrivate();
    await expect(
      prepareChangePassphrase({ stored, newPassphrase: "new long passphrase" }),
    ).rejects.toMatchObject({ code: "LOCKED" });
    await expect(
      prepareChangePassphrase({
        stored,
        oldPassphrase: "wrong",
        newPassphrase: "new long passphrase",
      }),
    ).rejects.toMatchObject({ code: "WRONG_PASSPHRASE_OR_TAMPERED" });
    await expect(
      prepareChangePassphrase({
        stored,
        oldPassphrase: PASS,
        newPassphrase: "new long passphrase",
        confirmPassphrase: "does not match",
      }),
    ).rejects.toMatchObject({ code: "PASSPHRASE_MISMATCH" });

    const session = new PrivateDocumentSession();
    const { payload, assessment } = await prepareChangePassphrase({
      stored,
      oldPassphrase: PASS,
      newPassphrase: "new long passphrase",
      confirmPassphrase: "new long passphrase",
      session,
      unlockAfterChange: true,
    });
    expect(assessment.score).toBeGreaterThanOrEqual(2);
    await expect(
      decryptDocument(payload, PASS, { documentId: "doc-1" }),
    ).rejects.toMatchObject({ code: "WRONG_PASSPHRASE_OR_TAMPERED" });
    expect(
      (await decryptDocument(payload, "new long passphrase", { documentId: "doc-1" }))
        .title,
    ).toBe(plaintext().title);
    expect(session.isUnlocked("doc-1")).toBe(true);
    session.dispose();
  });

  it("unlocked flow re-encrypts unsaved edits and swaps the session passphrase", async () => {
    const session = new PrivateDocumentSession();
    const stored = await storedPrivate();
    await session.unlock(stored, PASS);
    session.update("doc-1", { bodyText: "unsaved secret edit" });
    const { payload } = await prepareChangePassphrase({
      stored,
      session,
      newPassphrase: "replacement long passphrase",
    });
    const roundTrip = await decryptDocument(
      payload,
      "replacement long passphrase",
      { documentId: "doc-1" },
    );
    expect(roundTrip.bodyText).toBe("unsaved secret edit");
    // Subsequent saves use the new passphrase.
    const saved = await prepareSave(
      { id: "doc-1", docType: "journal", ...session.get("doc-1")! },
      session,
    );
    expect(
      (
        await decryptDocument(saved, "replacement long passphrase", {
          documentId: "doc-1",
        })
      ).bodyText,
    ).toBe("unsaved secret edit");
    session.dispose();
  });
});

describe("auto-lock", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("defaults to 5 minutes and validates configuration", () => {
    expect(new PrivateDocumentSession().autoLockMs).toBe(DEFAULT_AUTO_LOCK_MS);
    expect(DEFAULT_AUTO_LOCK_MS).toBe(5 * 60_000);
    expect(new PrivateDocumentSession({ autoLockMs: null }).autoLockMs).toBeNull();
    expect(new PrivateDocumentSession({ autoLockMs: 0 }).autoLockMs).toBeNull();
    expect(() => new PrivateDocumentSession({ autoLockMs: -1 })).toThrowError(
      PrivateSessionError,
    );
    expect(() => new PrivateDocumentSession({ autoLockMs: NaN })).toThrowError(
      PrivateSessionError,
    );
  });

  it("locks after the idle timeout; passive reads do not extend it", () => {
    vi.useFakeTimers();
    const events: LockEvent[] = [];
    const session = new PrivateDocumentSession({
      autoLockMs: 60_000,
      onLock: (e) => events.push(e),
    });
    session.adopt("doc-1", plaintext(), PASS);
    expect(session.remainingMs("doc-1")).toBe(60_000);
    vi.advanceTimersByTime(59_999);
    expect(session.isUnlocked("doc-1")).toBe(true);
    expect(session.get("doc-1")).toBeDefined(); // passive read
    vi.advanceTimersByTime(1);
    expect(session.isUnlocked("doc-1")).toBe(false);
    expect(session.remainingMs("doc-1")).toBeNull();
    expect(events.map((e) => e.reason)).toEqual(["auto"]);
  });

  it("touch and update reset the deadline; entries lock independently", () => {
    vi.useFakeTimers();
    const session = new PrivateDocumentSession({ autoLockMs: 60_000 });
    session.adopt("a", plaintext(), PASS);
    session.adopt("b", plaintext(), PASS);
    vi.advanceTimersByTime(50_000);
    expect(session.touch("a")).toBe(true);
    session.update("b", { bodyText: "still writing" });
    vi.advanceTimersByTime(50_000);
    expect(session.isUnlocked("a")).toBe(true);
    expect(session.isUnlocked("b")).toBe(true);
    // Only "a" gets activity now; "b" expires on its own schedule.
    session.touch("a");
    vi.advanceTimersByTime(10_000);
    expect(session.isUnlocked("b")).toBe(false);
    expect(session.isUnlocked("a")).toBe(true);
    vi.advanceTimersByTime(50_000);
    expect(session.isUnlocked("a")).toBe(false);
  });

  it("re-adopting replaces the entry and its deadline", () => {
    vi.useFakeTimers();
    const events: LockEvent[] = [];
    const session = new PrivateDocumentSession({
      autoLockMs: 60_000,
      onLock: (e) => events.push(e),
    });
    session.adopt("doc-1", plaintext(), PASS);
    vi.advanceTimersByTime(50_000);
    session.adopt("doc-1", plaintext({ bodyText: "newer" }), PASS);
    vi.advanceTimersByTime(50_000); // past the original deadline
    expect(session.isUnlocked("doc-1")).toBe(true);
    expect(session.get("doc-1")!.bodyText).toBe("newer");
    vi.advanceTimersByTime(10_000);
    expect(session.isUnlocked("doc-1")).toBe(false);
    expect(events.map((e) => e.reason)).toEqual(["replaced", "auto"]);
  });

  it("setAutoLockMs reconfigures live entries; null disables", () => {
    vi.useFakeTimers();
    const session = new PrivateDocumentSession({ autoLockMs: null });
    session.adopt("doc-1", plaintext(), PASS);
    vi.advanceTimersByTime(60 * 60_000);
    expect(session.isUnlocked("doc-1")).toBe(true);
    session.setAutoLockMs(30_000);
    expect(session.remainingMs("doc-1")).toBe(30_000);
    vi.advanceTimersByTime(29_999);
    session.setAutoLockMs(null);
    vi.advanceTimersByTime(60_000);
    expect(session.isUnlocked("doc-1")).toBe(true);
    session.setAutoLockMs(10_000);
    vi.advanceTimersByTime(10_000);
    expect(session.isUnlocked("doc-1")).toBe(false);
  });

  it("a real unlock under fake timers still auto-locks on schedule", async () => {
    const stored = await storedPrivate();
    vi.useFakeTimers();
    const session = new PrivateDocumentSession({ autoLockMs: 120_000 });
    await session.unlock(stored, PASS);
    expect(session.isUnlocked("doc-1")).toBe(true);
    vi.advanceTimersByTime(120_000);
    expect(session.isUnlocked("doc-1")).toBe(false);
  });
});

describe("auto-lock lazy expiry (lane G3: backgrounded timers)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("expires on access when the deadline passed without the timer firing", () => {
    vi.useFakeTimers();
    const events: LockEvent[] = [];
    const session = new PrivateDocumentSession({
      autoLockMs: 60_000,
      onLock: (e) => events.push(e),
    });
    session.adopt("doc-1", plaintext(), PASS);
    // Simulate a backgrounded WebView: wall clock jumps past the
    // deadline but timers never run.
    vi.setSystemTime(Date.now() + 61_000);
    expect(session.get("doc-1")).toBeUndefined();
    expect(session.isUnlocked("doc-1")).toBe(false);
    expect(session.size).toBe(0);
    expect(events.map((e) => e.reason)).toEqual(["auto"]);
  });

  it("touch/update after the deadline do not revive the entry", () => {
    vi.useFakeTimers();
    const session = new PrivateDocumentSession({ autoLockMs: 60_000 });
    session.adopt("doc-1", plaintext(), PASS);
    vi.setSystemTime(Date.now() + 120_000);
    expect(session.touch("doc-1")).toBe(false);
    expect(() => session.update("doc-1", { bodyText: "late edit" })).toThrowError(
      PrivateSessionError,
    );
    expect(session.isUnlocked("doc-1")).toBe(false);
  });

  it("prepareSave refuses after the deadline even if the timer never fired", async () => {
    vi.useFakeTimers();
    const session = new PrivateDocumentSession({ autoLockMs: 60_000 });
    session.adopt("doc-1", plaintext(), PASS);
    vi.setSystemTime(Date.now() + 61_000);
    await expect(
      prepareSave(
        {
          id: "doc-1",
          title: "Dear diary — the real title",
          bodyJson: "{}",
          bodyText: "secret",
          metadata: { private: true },
        },
        session,
      ),
    ).rejects.toMatchObject({ code: "PRIVATE_LOCKED_SAVE" });
    expect(session.isUnlocked("doc-1")).toBe(false);
  });

  it("shortening the timeout locks an already-idle entry immediately", () => {
    vi.useFakeTimers();
    const session = new PrivateDocumentSession({ autoLockMs: 300_000 });
    session.adopt("doc-1", plaintext(), PASS);
    vi.advanceTimersByTime(120_000); // idle 2 minutes
    session.setAutoLockMs(60_000); // now past the new deadline
    expect(session.isUnlocked("doc-1")).toBe(false);
  });

  it("export guard sees an expired entry as locked", () => {
    vi.useFakeTimers();
    const session = new PrivateDocumentSession({ autoLockMs: 60_000 });
    session.adopt("doc-1", plaintext(), PASS);
    vi.setSystemTime(Date.now() + 61_000);
    const decision = exportGuard(
      {
        id: "doc-1",
        title: "Private entry",
        bodyJson: "ciphertext",
        bodyText: "",
        metadata: { private: true },
      },
      session,
      { explicitPlaintextExport: true },
    );
    expect(decision.allowed).toBe(false);
    expect(decision.unlocked).toBe(false);
  });
});

describe("sanctioned passphraseFor (lane I2 encrypted takes)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the live passphrase only while unlocked; lock drops it", () => {
    const session = new PrivateDocumentSession();
    expect(session.passphraseFor("doc-1")).toBeUndefined();
    session.adopt("doc-1", plaintext(), PASS);
    expect(session.passphraseFor("doc-1")).toBe(PASS);
    expect(session.passphraseFor("other-doc")).toBeUndefined();
    // The sanctioned accessor does not weaken redaction.
    expect(JSON.stringify(session)).not.toContain(PASS);
    session.lock("doc-1");
    expect(session.passphraseFor("doc-1")).toBeUndefined();
    session.dispose();
  });

  it("lazy expiry fails closed and passive reads never extend the deadline", () => {
    vi.useFakeTimers();
    const events: LockEvent[] = [];
    const session = new PrivateDocumentSession({
      autoLockMs: 60_000,
      onLock: (e) => events.push(e),
    });
    session.adopt("doc-1", plaintext(), PASS);
    // Half-way through the window a passive passphrase read succeeds…
    vi.setSystemTime(Date.now() + 30_000);
    expect(session.passphraseFor("doc-1")).toBe(PASS);
    // …but does not buy another window: past the original deadline
    // (timer never fired — backgrounded WebView) it locks and
    // returns undefined instead of handing out the passphrase.
    vi.setSystemTime(Date.now() + 31_000);
    expect(session.passphraseFor("doc-1")).toBeUndefined();
    expect(session.isUnlocked("doc-1")).toBe(false);
    expect(events.map((e) => e.reason)).toEqual(["auto"]);
    session.dispose();
  });

  it("tracks a passphrase change and lockAll", async () => {
    const session = new PrivateDocumentSession();
    const stored = await storedPrivate();
    await session.unlock(stored, PASS);
    expect(session.passphraseFor("doc-1")).toBe(PASS);
    await prepareChangePassphrase({
      stored,
      newPassphrase: "a brand new passphrase phrase",
      session,
    });
    expect(session.passphraseFor("doc-1")).toBe(
      "a brand new passphrase phrase",
    );
    session.lockAll();
    expect(session.passphraseFor("doc-1")).toBeUndefined();
    session.dispose();
  });
});

describe("locked-flag hardening (lane G3)", () => {
  const base: JournalEntry = {
    id: "j1",
    title: "Secret moon title",
    bodyText: "secret moon body #secrettag",
    createdAt: Date.UTC(2026, 11, 28, 12),
    updatedAt: Date.UTC(2026, 11, 28, 12),
    tags: ["secrettag"],
    private: true,
    // locked deliberately omitted: stale/missing flag must not leak.
  };

  it("a private entry without an explicit locked:false is invisible", () => {
    expect(searchEntries([base], "moon")).toEqual([]);
    expect(collectTags([base])).toEqual([]);
    expect(filterByTag([base], "secrettag")).toEqual([]);
    const stats = journalStats([base], { today: "2026-12-28", timeZone: "UTC" });
    expect(stats.totalWords).toBe(0);
    expect(stats.lockedEntries).toBe(1);
    const grid = calendarMonthGrid(2026, 12, [base], {
      today: "2026-12-28",
      timeZone: "UTC",
    });
    const cell = grid.weeks.flat().find((c) => c.dateKey === "2026-12-28");
    expect(cell?.hasLocked).toBe(true);
  });

  it("an explicitly unlocked private entry is searchable", () => {
    const unlocked = { ...base, locked: false };
    expect(searchEntries([unlocked], "moon")).toHaveLength(1);
    expect(collectTags([unlocked]).map((t) => t.tag)).toContain("secrettag");
  });
});

// ---------------------------------------------------------------------------
// K3 wave-4: DST/year-boundary streaks+calendar, prompt rotation,
// writing stats with private exclusion
// ---------------------------------------------------------------------------

describe("K3: DST and date-line correctness", () => {
  const ny = "America/New_York";
  const at = (id: string, iso: string): JournalEntry => ({
    id,
    title: id,
    bodyText: "words here",
    createdAt: Date.parse(iso),
    updatedAt: Date.parse(iso),
  });

  it("spring-forward: 23-hour day still counts as one lived day", () => {
    // 2026-03-08 in New York: clocks jump 02:00 -> 03:00.
    expect(dateKey(Date.parse("2026-03-08T06:30:00Z"), ny)).toBe("2026-03-08"); // 01:30 EST
    expect(dateKey(Date.parse("2026-03-08T07:30:00Z"), ny)).toBe("2026-03-08"); // 03:30 EDT
    const entries = [
      at("a", "2026-03-07T17:00:00Z"),
      at("b", "2026-03-08T17:00:00Z"),
      at("c", "2026-03-09T16:00:00Z"),
    ];
    const s = computeStreaks(entries, { today: "2026-03-09", timeZone: ny });
    expect(s).toMatchObject({ current: 3, longest: 3, totalDays: 3 });
  });

  it("fall-back: the repeated hour stays on the same day", () => {
    // 2026-11-01 in New York: 01:30 happens twice (EDT then EST).
    expect(dateKey(Date.parse("2026-11-01T05:30:00Z"), ny)).toBe("2026-11-01");
    expect(dateKey(Date.parse("2026-11-01T06:30:00Z"), ny)).toBe("2026-11-01");
    const entries = [
      at("a", "2026-10-31T16:00:00Z"),
      at("b", "2026-11-01T05:30:00Z"),
      at("c", "2026-11-01T06:30:00Z"), // same lived day as b
      at("d", "2026-11-02T17:00:00Z"),
    ];
    const s = computeStreaks(entries, { today: "2026-11-02", timeZone: ny });
    expect(s).toMatchObject({ current: 3, longest: 3, totalDays: 3 });
  });

  it("streak crosses the year boundary and leap day", () => {
    const yearEntries = [
      at("a", "2026-12-30T17:00:00Z"),
      at("b", "2026-12-31T17:00:00Z"),
      at("c", "2027-01-01T17:00:00Z"),
      at("d", "2027-01-02T17:00:00Z"),
    ];
    expect(
      computeStreaks(yearEntries, { today: "2027-01-02", timeZone: ny }).current,
    ).toBe(4);
    const leap = [
      at("a", "2028-02-28T17:00:00Z"),
      at("b", "2028-02-29T17:00:00Z"),
      at("c", "2028-03-01T17:00:00Z"),
    ];
    expect(computeStreaks(leap, { today: "2028-03-01", timeZone: ny }).current).toBe(3);
    // Non-leap: Feb 28 -> Mar 1 is still consecutive.
    const nonLeap = [at("a", "2026-02-28T17:00:00Z"), at("b", "2026-03-01T17:00:00Z")];
    expect(computeStreaks(nonLeap, { today: "2026-03-01", timeZone: ny }).current).toBe(2);
  });

  it("date-line skip: a day that never existed does not break a streak", () => {
    const apia = "Pacific/Apia";
    // Samoa skipped 2011-12-30 entirely (UTC-10 -> UTC+14).
    expect(dateExistsInTimeZone("2011-12-30", apia)).toBe(false);
    expect(dateExistsInTimeZone("2011-12-29", apia)).toBe(true);
    expect(dateExistsInTimeZone("2011-12-31", apia)).toBe(true);
    expect(dateExistsInTimeZone("2011-12-30", "UTC")).toBe(true);
    const entries = [
      at("a", "2011-12-29T20:00:00Z"), // Dec 29 in Apia
      at("b", "2011-12-30T20:00:00Z"), // Dec 31 in Apia (30th skipped)
      at("c", "2011-12-31T20:00:00Z"), // Jan 1 in Apia
    ];
    expect(entries.map((e) => dateKey(e.createdAt, apia))).toEqual([
      "2011-12-29",
      "2011-12-31",
      "2012-01-01",
    ]);
    const s = computeStreaks(entries, { today: "2012-01-01", timeZone: apia });
    expect(s).toMatchObject({ current: 3, longest: 3, totalDays: 3 });
    // Streak still alive the morning after, anchored across the skip.
    const alive = computeStreaks(entries.slice(0, 2), {
      today: "2012-01-01",
      timeZone: apia,
    });
    expect(alive.current).toBe(2);
  });

  it("future-dated entries do not inflate streaks until their day arrives", () => {
    const entries = [
      at("a", "2026-12-27T17:00:00Z"),
      at("b", "2026-12-28T17:00:00Z"),
      at("future", "2026-12-30T17:00:00Z"),
    ];
    const s = computeStreaks(entries, { today: "2026-12-28", timeZone: ny });
    expect(s).toMatchObject({
      current: 2,
      longest: 2,
      totalDays: 2,
      lastEntryDate: "2026-12-28",
      futureDays: 1,
    });
    const onlyFuture = computeStreaks([entries[2]], {
      today: "2026-12-28",
      timeZone: ny,
    });
    expect(onlyFuture).toMatchObject({ current: 0, totalDays: 0, lastEntryDate: null, futureDays: 1 });
  });

  it("calendar normalizes overflow months and week starts", () => {
    const jan = calendarMonthGrid(2026, 13, [], { today: "2026-12-28", timeZone: "UTC" });
    expect(jan).toMatchObject({ year: 2027, month: 1 });
    expect(jan.weeks.flat().filter((c) => c.inMonth)).toHaveLength(31);
    const dec = calendarMonthGrid(2027, 0, [], { today: "2026-12-28", timeZone: "UTC" });
    expect(dec).toMatchObject({ year: 2026, month: 12 });
    const weird = calendarMonthGrid(2026, 12, [], {
      weekStartsOn: Number.NaN,
      today: "2026-12-28",
      timeZone: "UTC",
    });
    expect(weird.weeks[0][0].dateKey).toBe("2026-11-29"); // Sunday start
    // December grid's trailing cells cross into the next year.
    const cells = dec.weeks.flat();
    expect(cells[cells.length - 1].dateKey >= "2027-01-01").toBe(true);
  });
});

describe("K3: prompt rotation without repeats", () => {
  it("browsing the cycle from any day shows every prompt exactly once", () => {
    const n = REFLECTION_PROMPTS.length;
    for (const start of ["2026-12-28", "2027-01-01", "2028-02-27", "2026-03-08"]) {
      const cycle = promptCycleForDate(start);
      expect(cycle).toHaveLength(n);
      expect(new Set(cycle.map((p) => p.id)).size).toBe(n);
      expect(cycle[0]).toBe(promptForDate(start));
    }
  });

  it("no prompt repeats within any repeat-free window of days", () => {
    const rotation = promptRotation("2025-01-01", 366);
    const w = PROMPT_REPEAT_FREE_WINDOW;
    for (let i = 0; i + w <= rotation.length; i++) {
      const window = rotation.slice(i, i + w).map((p) => p.id);
      expect(new Set(window).size).toBe(w);
    }
  });

  it("never repeats on consecutive days, including across cycle boundaries", () => {
    const rotation = promptRotation("2026-01-01", 366);
    for (let i = 1; i < rotation.length; i++) {
      expect(rotation[i].id).not.toBe(rotation[i - 1].id);
    }
  });

  it("does not clump categories (no same-category run of 3)", () => {
    const rotation = promptRotation("2026-06-15", 200);
    for (let i = 2; i < rotation.length; i++) {
      const run =
        rotation[i].category === rotation[i - 1].category &&
        rotation[i].category === rotation[i - 2].category;
      expect(run).toBe(false);
    }
  });

  it("rotation is deterministic and validates its inputs", () => {
    expect(promptRotation("2026-12-28", 5)).toEqual(promptRotation("2026-12-28", 5));
    expect(promptRotation("2026-12-28", 0)).toEqual([]);
    expect(promptRotation("2026-12-28", -3)).toEqual([]);
    expect(promptRotation("2026-12-28", 10_000)).toHaveLength(366);
    expect(() => promptForDate("2026-02-30")).toThrow(RangeError);
    expect(() => promptForDate("28-12-2026")).toThrow(RangeError);
    // Pre-epoch dates rotate too (negative epoch days).
    expect(promptForDate("1960-05-01").id).toBeTruthy();
    expect(promptForDate("1960-05-01").id).not.toBe(promptForDate("1960-05-02").id);
  });
});

describe("K3: writing stats with honest private exclusion", () => {
  const mk = (
    id: string,
    iso: string,
    bodyText: string,
    extra: Partial<JournalEntry> = {},
  ): JournalEntry => ({
    id,
    title: id,
    bodyText,
    createdAt: Date.parse(iso),
    updatedAt: Date.parse(iso),
    ...extra,
  });
  const entries: JournalEntry[] = [
    mk("a", "2026-12-26T12:00:00Z", "one two three"), // 3
    mk("b", "2026-12-28T12:00:00Z", "four five"), // 2
    // Unlocked private: plaintext present, analytics must not read it.
    mk("priv-open", "2026-12-28T13:00:00Z", "secret words that must not count", {
      private: true,
      locked: false,
    }),
    // Locked private with (incorrectly) present plaintext: same guard.
    mk("priv-locked", "2026-12-27T12:00:00Z", "also secret words here", {
      private: true,
      locked: true,
    }),
    mk("future", "2027-01-05T12:00:00Z", "not yet written words"),
    mk("old", "2026-11-01T12:00:00Z", "outside the range words"),
  ];
  const opts = { days: 7, today: "2026-12-28", timeZone: "UTC" };

  it("builds a zero-filled words/day series ending today", () => {
    const stats = writingStats(entries, opts);
    expect(stats.days).toHaveLength(7);
    expect(stats.days[0].dateKey).toBe("2026-12-22");
    expect(stats.days[6].dateKey).toBe("2026-12-28");
    expect(stats.days.map((d) => d.words)).toEqual([0, 0, 0, 0, 3, 0, 2]);
    expect(stats.totalWords).toBe(5);
    expect(stats.activeDays).toBe(3); // 26th, 27th (private), 28th
    expect(stats.averageWordsPerWritingDay).toBe(3); // round(5/2)
    expect(stats.bestDay).toEqual({ dateKey: "2026-12-26", words: 3 });
    expect(stats.futureEntriesExcluded).toBe(1);
  });

  it("private entries count as written days but their words are never read", () => {
    const stats = writingStats(entries, opts);
    expect(stats.privateEntriesExcluded).toBe(2);
    const dec27 = stats.days.find((d) => d.dateKey === "2026-12-27")!;
    expect(dec27).toMatchObject({ words: 0, entries: 1, privateEntries: 1 });
    const dec28 = stats.days.find((d) => d.dateKey === "2026-12-28")!;
    expect(dec28).toMatchObject({ words: 2, entries: 2, privateEntries: 1 });
    expect(stats.label).toContain("2 private entries");
    expect(stats.label).toContain("never read");
    // No private plaintext anywhere in the serialized stats.
    expect(JSON.stringify(stats)).not.toContain("secret");
  });

  it("labels the no-private case and clamps the range", () => {
    const plain = writingStats([entries[0]], { ...opts, days: 3 });
    expect(plain.privateEntriesExcluded).toBe(0);
    expect(plain.label).toContain("no private entries");
    expect(writingStats(entries, { ...opts, days: 0 }).days).toHaveLength(1);
    expect(writingStats(entries, { ...opts, days: 10_000 }).days).toHaveLength(366);
    expect(writingStats([], opts)).toMatchObject({
      totalWords: 0,
      activeDays: 0,
      averageWordsPerWritingDay: 0,
      bestDay: null,
    });
  });

  it("journalStats excludes unlocked-private words too, and says so", () => {
    const stats = journalStats(entries, { today: "2026-12-28", timeZone: "UTC" });
    // a(3) + b(2) + old(4); future counts in totalWords (it is a
    // non-private entry) but private words never do.
    expect(stats.totalWords).toBe(3 + 2 + 4 + 4);
    expect(stats.privateEntries).toBe(2);
    expect(stats.wordsExcludedEntries).toBe(2);
    expect(stats.lockedEntries).toBe(1);
  });
});

describe("K3: JournalHome private guard + stats chart (SSR)", () => {
  it("never renders a private entry whose locked flag is missing", async () => {
    const { createElement } = await import("react");
    const { renderToString } = await import("react-dom/server");
    const { JournalHome } = await import("../src/components/JournalHome");
    const entries: JournalEntry[] = [
      {
        id: "priv",
        title: "TOP SECRET TITLE",
        bodyText: "top secret body words",
        createdAt: Date.parse("2026-12-28T12:00:00Z"),
        updatedAt: Date.parse("2026-12-28T12:00:00Z"),
        private: true,
        // locked flag deliberately absent (stale/missing)
        tags: ["secret-tag"],
      },
      {
        id: "open",
        title: "Open entry",
        bodyText: "visible words here",
        createdAt: Date.parse("2026-12-28T13:00:00Z"),
        updatedAt: Date.parse("2026-12-28T13:00:00Z"),
      },
    ];
    const html = renderToString(
      createElement(JournalHome, {
        entries,
        today: "2026-12-28",
        onSelectEntry: () => undefined,
        onNewEntry: () => undefined,
        onUnlockEntry: async () => undefined,
        onUsePrompt: () => undefined,
      }),
    );
    expect(html).not.toContain("TOP SECRET TITLE");
    expect(html).not.toContain("top secret body");
    expect(html).not.toContain("secret-tag");
    expect(html).toContain("Private entry");
    expect(html).toContain("Open entry");
    // Writing chart + honest exclusion + prompt rotation affordance.
    expect(html).toContain("Last 14 days");
    expect(html).toContain("1 private entry");
    expect(html).toContain("Another prompt");
    expect(html).toContain("Prompt for today");
  });
});
