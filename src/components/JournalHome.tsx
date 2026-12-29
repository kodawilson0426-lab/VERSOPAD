/*
 * JournalHome (stream S5, M6) — props-driven journal home: month
 * calendar, streaks, prompt of the day, tag chips, search over
 * unlocked entries, entry list, and lock/unlock UI.
 *
 * No bridge/screen imports: the coordinator feeds entries (locked
 * private entries with locked:true and no bodyText) and handles
 * onUnlockEntry (decrypt in memory via src/journal/crypto, then pass
 * the entry back unlocked). A rejected onUnlockEntry promise shows
 * its message as the clean unlock error; the passphrase field is
 * cleared after every attempt.
 *
 * Styling: inline styles over the existing --vp-* design tokens
 * (src/design/tokens.css) with fallbacks, so the component works
 * wherever the coordinator mounts it. No external assets/icons.
 */

import { useMemo, useState, type CSSProperties } from "react";
import {
  calendarMonthGrid,
  collectTags,
  entriesOnDate,
  entryTags,
  isLockedEntry,
  journalStats,
  searchEntries,
  todayKey,
  writingStats,
  type JournalEntry,
} from "../journal/journal";
import { promptCycleForDate } from "../journal/prompts";

export interface JournalHomeProps {
  entries: JournalEntry[];
  /** YYYY-MM-DD; defaults to the device's local today. */
  today?: string;
  onSelectEntry: (id: string) => void;
  /** Start a new entry for the given date key (usually today). */
  onNewEntry: (dateKey: string) => void;
  /**
   * Attempt to unlock a locked private entry. Resolve on success
   * (parent re-renders with the entry unlocked); reject with an
   * Error whose message is safe to show (e.g. JournalCryptoError).
   */
  onUnlockEntry?: (id: string, passphrase: string) => Promise<void>;
  /** Drop all unlocked private plaintext from memory. */
  onLockAll?: () => void;
  /** Lock one unlocked private entry (drop its plaintext from memory). */
  onLockEntry?: (id: string) => void;
  /**
   * Minutes of inactivity before unlocked private entries lock
   * themselves (session auto-lock), shown as a hint. Omit/null when
   * auto-lock is disabled.
   */
  autoLockMinutes?: number | null;
  /** Start a new entry seeded with today's prompt. */
  onUsePrompt?: (promptText: string, dateKey: string) => void;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const styles: Record<string, CSSProperties> = {
  root: {
    fontFamily: "var(--vp-font-ui, system-ui, sans-serif)",
    color: "var(--vp-color-text, #eceef4)",
    display: "flex",
    flexDirection: "column",
    gap: "var(--vp-space-4, 16px)",
    padding:
      "var(--vp-space-4, 16px) max(var(--vp-space-4, 16px), env(safe-area-inset-right, 0px)) calc(var(--vp-space-5, 24px) + env(safe-area-inset-bottom, 0px)) max(var(--vp-space-4, 16px), env(safe-area-inset-left, 0px))",
    maxWidth: "var(--vp-content-max-width, 760px)",
    minWidth: 0,
    overflowWrap: "anywhere",
    margin: "0 auto",
    boxSizing: "border-box",
    width: "100%",
  },
  headerRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--vp-space-3, 12px)",
    flexWrap: "wrap",
  },
  title: {
    fontSize: "var(--vp-text-xl, 1.625rem)",
    margin: 0,
    overflowWrap: "anywhere",
  },
  muted: { color: "var(--vp-color-muted, #9ba1b1)", fontSize: "var(--vp-text-sm, 0.875rem)" },
  card: {
    background: "var(--vp-color-surface, #17181d)",
    border: "1px solid var(--vp-color-border, #2b2e38)",
    borderRadius: "var(--vp-radius-lg, 16px)",
    padding: "var(--vp-space-4, 16px)",
  },
  button: {
    minHeight: "var(--vp-touch-target, 44px)",
    padding: "0 var(--vp-space-4, 16px)",
    borderRadius: "var(--vp-radius-full, 999px)",
    border: "1px solid var(--vp-color-border-strong, #3a3e4c)",
    background: "var(--vp-color-surface-raised, #1f2129)",
    color: "var(--vp-color-text, #eceef4)",
    cursor: "pointer",
    fontSize: "var(--vp-text-sm, 0.875rem)",
  },
  primaryButton: {
    minHeight: "var(--vp-touch-target, 44px)",
    padding: "0 var(--vp-space-4, 16px)",
    borderRadius: "var(--vp-radius-full, 999px)",
    border: "none",
    background: "var(--vp-color-accent, #e8b34b)",
    color: "var(--vp-color-on-accent, #211806)",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "var(--vp-text-sm, 0.875rem)",
  },
  input: {
    minHeight: "var(--vp-touch-target, 44px)",
    padding: "0 var(--vp-space-3, 12px)",
    borderRadius: "var(--vp-radius-md, 12px)",
    border: "1px solid var(--vp-color-border-strong, #3a3e4c)",
    background: "var(--vp-color-surface-raised, #1f2129)",
    color: "var(--vp-color-text, #eceef4)",
    fontSize: "var(--vp-text-base, 1rem)",
    boxSizing: "border-box",
    width: "100%",
  },
  grid: {
    display: "grid",
    // minmax(0,1fr): cells shrink on 320px instead of forcing overflow;
    // height stays 44px (cellStyle), width is ~36px at 320 — see lane note.
    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
    gap: "4px",
  },
  weekday: {
    textAlign: "center",
    color: "var(--vp-color-faint, #6d7284)",
    fontSize: "var(--vp-text-xs, 0.75rem)",
    padding: "4px 0",
  },
  chipRow: { display: "flex", gap: "8px", flexWrap: "wrap" },
  error: {
    color: "var(--vp-color-danger, #f0716b)",
    fontSize: "var(--vp-text-sm, 0.875rem)",
  },
};

function cellStyle(
  inMonth: boolean,
  isToday: boolean,
  selected: boolean,
): CSSProperties {
  return {
    minHeight: "44px",
    borderRadius: "var(--vp-radius-sm, 8px)",
    border: selected
      ? "1px solid var(--vp-color-accent, #e8b34b)"
      : "1px solid transparent",
    background: selected
      ? "var(--vp-color-accent-soft, rgba(232,179,75,0.14))"
      : "transparent",
    color: inMonth
      ? "var(--vp-color-text, #eceef4)"
      : "var(--vp-color-faint, #6d7284)",
    fontWeight: isToday ? 700 : 400,
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "2px",
    fontSize: "var(--vp-text-sm, 0.875rem)",
    padding: "2px 0",
    minWidth: 0,
    boxSizing: "border-box",
    transition:
      "background var(--vp-motion-fast, 140ms ease), border-color var(--vp-motion-fast, 140ms ease)",
  };
}

function preview(entry: JournalEntry): string {
  // isLockedEntry, not entry.locked: a private entry whose locked
  // flag is missing/stale must still never show title/body/tags.
  if (isLockedEntry(entry)) return "Locked — unlock to read.";
  const text = (entry.bodyText ?? "").replace(/\s+/g, " ").trim();
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

export function JournalHome({
  entries,
  today: todayProp,
  onSelectEntry,
  onNewEntry,
  onUnlockEntry,
  onLockAll,
  onLockEntry,
  autoLockMinutes,
  onUsePrompt,
}: JournalHomeProps) {
  const today = todayProp ?? todayKey();
  const [viewYear, setViewYear] = useState(() => Number(today.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(today.slice(5, 7)));
  const [selectedDate, setSelectedDate] = useState(today);
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [promptOffset, setPromptOffset] = useState(0);

  const stats = useMemo(() => journalStats(entries, { today }), [entries, today]);
  const grid = useMemo(
    () => calendarMonthGrid(viewYear, viewMonth, entries, { today }),
    [viewYear, viewMonth, entries, today],
  );
  const tags = useMemo(() => collectTags(entries), [entries]);
  // Full rotation cycle: "Another prompt" walks it without repeats
  // until every prompt has been shown once.
  const promptCycle = useMemo(() => promptCycleForDate(today), [today]);
  const prompt = promptCycle[promptOffset % promptCycle.length];
  const writing = useMemo(
    () => writingStats(entries, { days: 14, today }),
    [entries, today],
  );
  const maxDayWords = Math.max(1, ...writing.days.map((d) => d.words));

  const searching = query.trim().length > 0;
  const visible: { entry: JournalEntry; snippet?: string }[] = useMemo(() => {
    if (searching) {
      return searchEntries(entries, query).map((r) => ({
        entry: r.entry,
        snippet: r.snippet,
      }));
    }
    let list = entriesOnDate(entries, selectedDate);
    if (activeTag) {
      list = list.filter((e) => entryTags(e).includes(activeTag));
    }
    return list.map((entry) => ({ entry }));
  }, [entries, query, searching, selectedDate, activeTag]);

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(viewYear, viewMonth - 1 + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth() + 1);
  };

  const attemptUnlock = async (id: string) => {
    if (!onUnlockEntry || unlockBusy) return;
    setUnlockBusy(true);
    setUnlockError(null);
    try {
      await onUnlockEntry(id, passphrase);
      setUnlockingId(null);
    } catch (err) {
      setUnlockError(
        err instanceof Error
          ? err.message
          : "Wrong passphrase, or this entry has been altered. Nothing was unlocked.",
      );
    } finally {
      setPassphrase("");
      setUnlockBusy(false);
    }
  };

  return (
    <section style={styles.root} aria-label="Journal">
      <div style={styles.headerRow}>
        <div>
          <h2 style={styles.title}>Journal</h2>
          <div style={styles.muted}>
            {stats.currentStreak > 0
              ? `${stats.currentStreak}-day streak · `
              : ""}
            {stats.totalEntries} {stats.totalEntries === 1 ? "entry" : "entries"} ·{" "}
            {stats.daysWritten} {stats.daysWritten === 1 ? "day" : "days"} written
            {stats.lockedEntries > 0 ? ` · ${stats.lockedEntries} locked` : ""}
          </div>
        </div>
        <div style={styles.chipRow}>
          {onLockAll && entries.some((e) => e.private && !isLockedEntry(e)) && (
            <button type="button" style={styles.button} onClick={onLockAll}>
              Lock private entries
            </button>
          )}
          <button
            type="button"
            style={styles.primaryButton}
            onClick={() => onNewEntry(today)}
          >
            New entry
          </button>
        </div>
      </div>

      <div style={styles.card}>
        <div style={{ ...styles.muted, marginBottom: "6px" }}>
          {promptOffset === 0 ? "Prompt for today" : "Another prompt"} ·{" "}
          {prompt.category.replace("-", " ")}
        </div>
        <p style={{ margin: "0 0 12px", fontFamily: "var(--vp-font-body, Georgia, serif)" }}>
          {prompt.text}
        </p>
        <div style={styles.chipRow}>
          {onUsePrompt && (
            <button
              type="button"
              style={styles.button}
              onClick={() => onUsePrompt(prompt.text, today)}
            >
              Write from this prompt
            </button>
          )}
          <button
            type="button"
            style={styles.button}
            aria-label="Show another prompt (no repeats until every prompt has shown)"
            onClick={() => setPromptOffset((o) => o + 1)}
          >
            Another prompt
          </button>
        </div>
      </div>

      <div style={styles.card} aria-label="Writing over the last 14 days">
        <div style={{ ...styles.muted, marginBottom: "6px" }}>
          Last 14 days · {writing.totalWords.toLocaleString()} words
          {writing.averageWordsPerWritingDay > 0
            ? ` · ~${writing.averageWordsPerWritingDay.toLocaleString()} per writing day`
            : ""}
          {writing.bestDay
            ? ` · best ${writing.bestDay.words.toLocaleString()} on ${writing.bestDay.dateKey.slice(5)}`
            : ""}
        </div>
        <div
          role="img"
          aria-label={`Words per day, last 14 days. ${writing.label}`}
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: "3px",
            height: "64px",
            minWidth: 0,
          }}
        >
          {writing.days.map((day) => (
            <div
              key={day.dateKey}
              title={`${day.dateKey}: ${day.words} words, ${day.entries} ${
                day.entries === 1 ? "entry" : "entries"
              }${day.privateEntries > 0 ? ` (${day.privateEntries} private, words not counted)` : ""}`}
              style={{
                flex: "1 1 0",
                minWidth: 0,
                height: `${Math.max(day.words > 0 ? 8 : 3, Math.round((day.words / maxDayWords) * 100))}%`,
                borderRadius: "3px 3px 0 0",
                background:
                  day.dateKey === today
                    ? "var(--vp-color-accent, #e8b34b)"
                    : day.entries > 0
                      ? "var(--vp-color-accent-soft, rgba(232,179,75,0.35))"
                      : "var(--vp-color-border, #2b2e38)",
              }}
            />
          ))}
        </div>
        <div
          style={{
            ...styles.muted,
            display: "flex",
            justifyContent: "space-between",
            marginTop: "6px",
          }}
        >
          <span>{writing.days[0]?.dateKey.slice(5)}</span>
          <span>today</span>
        </div>
        <div style={{ ...styles.muted, marginTop: "6px" }}>{writing.label}</div>
      </div>

      <div style={styles.card}>
        <div style={styles.headerRow}>
          <button
            type="button"
            style={styles.button}
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
          >
            ‹
          </button>
          <strong>
            {MONTH_NAMES[viewMonth - 1]} {viewYear}
          </strong>
          <button
            type="button"
            style={styles.button}
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
          >
            ›
          </button>
          {(selectedDate !== today ||
            viewYear !== Number(today.slice(0, 4)) ||
            viewMonth !== Number(today.slice(5, 7))) && (
            <button
              type="button"
              style={styles.button}
              onClick={() => {
                setViewYear(Number(today.slice(0, 4)));
                setViewMonth(Number(today.slice(5, 7)));
                setSelectedDate(today);
                setQuery("");
              }}
            >
              Today
            </button>
          )}
        </div>
        <div style={{ ...styles.grid, marginTop: "12px" }} role="grid" aria-label="Journal calendar">
          {WEEKDAYS.map((d) => (
            <div key={d} style={styles.weekday} aria-hidden="true">
              {d}
            </div>
          ))}
          {grid.weeks.flat().map((cell) => (
            <button
              key={cell.dateKey}
              type="button"
              style={cellStyle(cell.inMonth, cell.isToday, cell.dateKey === selectedDate)}
              aria-label={`${cell.dateKey}${cell.entryCount ? `, ${cell.entryCount} entries` : ""}${cell.hasLocked ? ", has locked entry" : ""}`}
              aria-pressed={cell.dateKey === selectedDate}
              onClick={() => {
                setSelectedDate(cell.dateKey);
                setQuery("");
                if (!cell.inMonth) {
                  // Tapping a leading/trailing day moves the view to
                  // that month so the selection stays visible.
                  setViewYear(Number(cell.dateKey.slice(0, 4)));
                  setViewMonth(Number(cell.dateKey.slice(5, 7)));
                }
              }}
            >
              <span>{cell.day}</span>
              <span
                aria-hidden="true"
                style={{
                  fontSize: "0.6rem",
                  lineHeight: 1,
                  color: "var(--vp-color-accent, #e8b34b)",
                  visibility: cell.entryCount > 0 ? "visible" : "hidden",
                }}
              >
                {cell.hasLocked ? "🔒" : "●"}
              </span>
            </button>
          ))}
        </div>
      </div>

      <input
        style={styles.input}
        type="search"
        value={query}
        placeholder="Search unlocked entries…"
        aria-label="Search unlocked journal entries"
        onChange={(e) => setQuery(e.target.value)}
      />

      {tags.length > 0 && (
        <div style={styles.chipRow} aria-label="Tags">
          {tags.slice(0, 12).map(({ tag, count }) => (
            <button
              key={tag}
              type="button"
              style={{
                ...styles.button,
                minHeight: "44px",
                minWidth: "44px",
                overflowWrap: "anywhere",
                ...(activeTag === tag
                  ? {
                      background: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
                      borderColor: "var(--vp-color-accent, #e8b34b)",
                    }
                  : {}),
              }}
              aria-pressed={activeTag === tag}
              onClick={() => setActiveTag(activeTag === tag ? null : tag)}
            >
              #{tag} {count}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={styles.muted}>
          {searching
            ? `${visible.length} result${visible.length === 1 ? "" : "s"} in unlocked entries`
            : `Entries on ${selectedDate}${activeTag ? ` tagged #${activeTag}` : ""}`}
        </div>
        {visible.length === 0 && (
          <div style={styles.card}>
            <p style={{ margin: "0 0 12px" }}>
              {searching
                ? "No unlocked entries match. Locked entries are never searched."
                : "Nothing written this day yet."}
            </p>
            {!searching && (
              <button
                type="button"
                style={styles.primaryButton}
                onClick={() => onNewEntry(selectedDate)}
              >
                Write for this day
              </button>
            )}
          </div>
        )}
        {visible.map(({ entry, snippet }) => (
          <article key={entry.id} style={styles.card}>
            <div style={styles.headerRow}>
              <strong style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                {isLockedEntry(entry) ? "Private entry" : entry.title || "Untitled"}
              </strong>
              <span style={styles.muted}>
                {new Date(entry.createdAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <p style={{ ...styles.muted, margin: "8px 0", overflowWrap: "anywhere" }}>
              {snippet || preview(entry)}
            </p>
            {!isLockedEntry(entry) && entryTags(entry).length > 0 && (
              <div style={{ ...styles.muted, marginBottom: "8px" }}>
                {entryTags(entry).map((t) => `#${t}`).join(" ")}
              </div>
            )}
            {isLockedEntry(entry) ? (
              unlockingId === entry.id ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <input
                    style={styles.input}
                    type="password"
                    value={passphrase}
                    placeholder="Passphrase"
                    aria-label="Passphrase for this private entry"
                    autoComplete="current-password"
                    disabled={unlockBusy}
                    onChange={(e) => setPassphrase(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void attemptUnlock(entry.id);
                    }}
                  />
                  {unlockError && (
                    <div style={styles.error} role="alert">
                      {unlockError}
                    </div>
                  )}
                  <div style={styles.chipRow}>
                    <button
                      type="button"
                      style={styles.primaryButton}
                      disabled={unlockBusy || passphrase.length === 0}
                      onClick={() => void attemptUnlock(entry.id)}
                    >
                      {unlockBusy ? "Unlocking…" : "Unlock"}
                    </button>
                    <button
                      type="button"
                      style={styles.button}
                      disabled={unlockBusy}
                      onClick={() => {
                        setUnlockingId(null);
                        setPassphrase("");
                        setUnlockError(null);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                  <div style={styles.muted}>
                    Unlocks in memory only
                    {autoLockMinutes
                      ? ` and locks itself after ${autoLockMinutes} min idle`
                      : ""}
                    . There is no passphrase recovery.
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  style={styles.button}
                  disabled={!onUnlockEntry}
                  onClick={() => {
                    setUnlockingId(entry.id);
                    setUnlockError(null);
                  }}
                >
                  🔒 Unlock
                </button>
              )
            ) : (
              <div style={styles.chipRow}>
                <button
                  type="button"
                  style={styles.button}
                  onClick={() => onSelectEntry(entry.id)}
                >
                  Open
                </button>
                {entry.private && onLockEntry && (
                  <button
                    type="button"
                    style={styles.button}
                    aria-label={`Lock ${entry.title || "private entry"}`}
                    onClick={() => onLockEntry(entry.id)}
                  >
                    🔒 Lock
                  </button>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
