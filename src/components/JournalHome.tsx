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
 *
 * Readability (wave3 lane7, M14 standard src/design/readability.ts):
 * plain words for private/encrypted (what it means, where it lives,
 * what happens if the passphrase is forgotten), cumulative no-guilt
 * streak/prompt copy (totals and the longest run only ever add up;
 * a gap or a skipped prompt takes nothing away), every tap target
 * >= 48dp set inline (the shared --vp-touch-target token still
 * floors at 44px; calendar cells are 48dp tall and as wide as the
 * 7-column grid allows on a narrow phone), body text >= 16px,
 * secondary >= 14px, line-height >= 1.5. Copy/style only — no
 * behavior, data, or callback changes.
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
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
    lineHeight: 1.25,
    margin: 0,
    overflowWrap: "anywhere",
  },
  // Secondary copy: 14-15px floor, never the faint token.
  muted: {
    color: "var(--vp-color-muted, #9ba1b1)",
    fontSize: "var(--vp-text-sm, 0.875rem)",
    lineHeight: 1.5,
  },
  // Running copy (prompt, entry preview, empty states): 16px+.
  body: {
    color: "var(--vp-color-text, #eceef4)",
    fontSize: "var(--vp-text-base, 1rem)",
    lineHeight: 1.55,
  },
  sectionLabel: {
    color: "var(--vp-color-text, #eceef4)",
    fontSize: "var(--vp-text-base, 1rem)",
    fontWeight: 600,
    lineHeight: 1.4,
  },
  card: {
    background: "var(--vp-color-surface, #17181d)",
    border: "1px solid var(--vp-color-border, #2b2e38)",
    borderRadius: "var(--vp-radius-lg, 16px)",
    padding: "var(--vp-space-4, 16px)",
  },
  button: {
    minHeight: "max(48px, 3rem)",
    minWidth: "48px",
    padding: "0 var(--vp-space-4, 16px)",
    borderRadius: "var(--vp-radius-full, 999px)",
    border: "1px solid var(--vp-color-border-strong, #3a3e4c)",
    background: "var(--vp-color-surface-raised, #1f2129)",
    color: "var(--vp-color-text, #eceef4)",
    cursor: "pointer",
    fontSize: "var(--vp-text-base, 1rem)",
    lineHeight: 1.4,
  },
  primaryButton: {
    minHeight: "max(48px, 3rem)",
    minWidth: "48px",
    padding: "0 var(--vp-space-4, 16px)",
    borderRadius: "var(--vp-radius-full, 999px)",
    border: "none",
    background: "var(--vp-color-accent, #e8b34b)",
    color: "var(--vp-color-on-accent, #211806)",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "var(--vp-text-base, 1rem)",
    lineHeight: 1.4,
  },
  input: {
    minHeight: "max(48px, 3rem)",
    padding: "0 var(--vp-space-3, 12px)",
    borderRadius: "var(--vp-radius-md, 12px)",
    border: "1px solid var(--vp-color-border-strong, #3a3e4c)",
    background: "var(--vp-color-surface-raised, #1f2129)",
    color: "var(--vp-color-text, #eceef4)",
    fontSize: "var(--vp-text-base, 1rem)",
    lineHeight: 1.5,
    boxSizing: "border-box",
    width: "100%",
  },
  grid: {
    display: "grid",
    // minmax(0,1fr): cells shrink on 320px instead of forcing overflow;
    // height is 48dp (cellStyle), width is grid-bound (~33px at 320px,
    // full 48dp+ from ~430px up) — a 7-day week cannot be 7x48dp wide
    // on a narrow phone without horizontal scrolling.
    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
    gap: "4px",
  },
  weekday: {
    textAlign: "center",
    color: "var(--vp-color-muted, #9ba1b1)",
    fontSize: "var(--vp-text-sm, 0.875rem)",
    lineHeight: 1.4,
    padding: "4px 0",
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  chipRow: { display: "flex", gap: "8px", flexWrap: "wrap" },
  error: {
    color: "var(--vp-color-danger, #f0716b)",
    fontSize: "var(--vp-text-base, 1rem)",
    lineHeight: 1.5,
  },
};

function cellStyle(
  inMonth: boolean,
  isToday: boolean,
  selected: boolean,
): CSSProperties {
  return {
    minHeight: "max(48px, 3rem)",
    borderRadius: "var(--vp-radius-sm, 8px)",
    border: selected
      ? "1px solid var(--vp-color-accent, #e8b34b)"
      : "1px solid transparent",
    background: selected
      ? "var(--vp-color-accent-soft, rgba(232,179,75,0.14))"
      : "transparent",
    color: inMonth
      ? "var(--vp-color-text, #eceef4)"
      : "var(--vp-color-muted, #9ba1b1)",
    fontWeight: isToday ? 700 : 400,
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "2px",
    fontSize: "var(--vp-text-base, 1rem)",
    lineHeight: 1.3,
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
  if (isLockedEntry(entry))
    return "Encrypted on this phone. Enter your passphrase to read it — until then, not even its title shows.";
  const text = (entry.bodyText ?? "").replace(/\s+/g, " ").trim();
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

/** "2026-12-28" -> "Mon, Dec 28, 2026" (display only, UTC-safe). */
function friendlyDate(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "2026-12-28" -> "Dec 28" (display only, UTC-safe). */
function shortDate(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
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
          {/* Cumulative totals only: they add up and never reset, so a
              quiet stretch takes nothing away. */}
          <div style={styles.muted}>
            {stats.totalEntries} {stats.totalEntries === 1 ? "entry" : "entries"} so
            far · {stats.daysWritten}{" "}
            {stats.daysWritten === 1 ? "day" : "days"} written in total
            {stats.privateEntries > 0
              ? ` · ${stats.privateEntries} private (encrypted${
                  stats.lockedEntries > 0
                    ? `, ${stats.lockedEntries} locked right now`
                    : ""
                })`
              : ""}
          </div>
          {(stats.currentStreak > 0 ||
            stats.daysWritten > 0 ||
            stats.longestStreak > 1) && (
            <div style={styles.muted}>
              {stats.currentStreak > 0
              ? `You've written ${stats.currentStreak} ${
                  stats.currentStreak === 1 ? "day" : "days"
                } in a row. `
              : stats.daysWritten > 0
                ? "No run going right now — that's fine, your past days still count. "
                : ""}
              {stats.longestStreak > 1
                ? `Your longest run so far is ${stats.longestStreak} days, and it stays yours.`
                : ""}
            </div>
          )}
        </div>
        <div style={styles.chipRow}>
          {onLockAll && entries.some((e) => e.private && !isLockedEntry(e)) && (
            <button type="button" style={styles.button} onClick={onLockAll}>
              Lock private entries now
            </button>
          )}
          <button
            type="button"
            style={styles.primaryButton}
            onClick={() => onNewEntry(today)}
          >
            New entry for today
          </button>
        </div>
      </div>

      {stats.privateEntries > 0 && (
        <div style={styles.card}>
          <div style={{ ...styles.sectionLabel, marginBottom: "6px" }}>
            What "private" means here
          </div>
          <p style={{ ...styles.body, margin: 0 }}>
            A private entry is scrambled (encrypted) on this phone and needs
            your passphrase to open — anyone who knows that passphrase can
            open it, so keep it to yourself. While it is locked, it is not
            searched and its real title does not show; once you unlock it
            here, search can find it until it locks again. Its words are
            never counted below, and the list still shows that a private
            entry exists and when it changed. Nothing leaves this phone
            unless you export or sync it yourself.
          </p>
        </div>
      )}

      <div style={styles.card}>
        <div style={{ ...styles.sectionLabel, marginBottom: "6px" }}>
          {promptOffset === 0 ? "Prompt for today" : "Another prompt"} ·{" "}
          {prompt.category.replace("-", " ")}
        </div>
        <p
          style={{
            ...styles.body,
            margin: "0 0 8px",
            fontSize: "var(--vp-text-lg, 1.1875rem)",
            fontFamily: "var(--vp-font-body, Georgia, serif)",
          }}
        >
          {prompt.text}
        </p>
        <p style={{ ...styles.muted, margin: "0 0 12px" }}>
          Optional — use it, swap it, or ignore it. Skipping a prompt never
          breaks anything, and prompts don't pile up.
        </p>
        <div style={styles.chipRow}>
          {onUsePrompt && (
            <button
              type="button"
              style={styles.button}
              onClick={() => onUsePrompt(prompt.text, today)}
            >
              Start an entry with this prompt
            </button>
          )}
          <button
            type="button"
            style={styles.button}
            aria-label="Show a different prompt"
            onClick={() => setPromptOffset((o) => o + 1)}
          >
            Another prompt
          </button>
        </div>
      </div>

      <div style={styles.card} aria-label="Writing over the last 14 days">
        <div style={{ ...styles.sectionLabel, marginBottom: "6px" }}>
          Last 14 days
        </div>
        <div style={{ ...styles.muted, marginBottom: "6px" }}>
          {writing.totalWords.toLocaleString()} words in entries that aren't
          private · written on {writing.activeDays} of the last 14 days
          {writing.averageWordsPerWritingDay > 0
            ? ` · about ${writing.averageWordsPerWritingDay.toLocaleString()} words on a day you write`
            : ""}
          {writing.bestDay
            ? ` · most in one day: ${writing.bestDay.words.toLocaleString()} words on ${shortDate(writing.bestDay.dateKey)}`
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
              title={`${friendlyDate(day.dateKey)}: ${day.words} words counted, ${day.entries} ${
                day.entries === 1 ? "entry" : "entries"
              }${day.privateEntries > 0 ? ` (${day.privateEntries} private — encrypted, so its words are not counted)` : ""}`}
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
          <span>
            {writing.days[0] ? shortDate(writing.days[0].dateKey) : ""}
          </span>
          <span>today</span>
        </div>
        <div style={{ ...styles.muted, marginTop: "6px" }}>{writing.label}</div>
        <div style={{ ...styles.muted, marginTop: "6px" }}>
          Quiet days are fine — this chart only adds up, it never takes
          anything away.
        </div>
      </div>

      <div style={styles.card}>
        <div style={styles.headerRow}>
          <button
            type="button"
            style={styles.button}
            aria-label="Show the previous month"
            onClick={() => shiftMonth(-1)}
          >
            ‹ Previous
          </button>
          <strong style={styles.sectionLabel}>
            {MONTH_NAMES[viewMonth - 1]} {viewYear}
          </strong>
          <button
            type="button"
            style={styles.button}
            aria-label="Show the next month"
            onClick={() => shiftMonth(1)}
          >
            Next ›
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
              Back to today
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
              aria-label={`${friendlyDate(cell.dateKey)}${
                cell.entryCount
                  ? `, ${cell.entryCount} ${cell.entryCount === 1 ? "entry" : "entries"}`
                  : ", no entries"
              }${cell.hasLocked ? ", including a private entry that is locked and encrypted" : ""}`}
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
                  fontSize: "0.75rem",
                  lineHeight: 1,
                  color: "var(--vp-color-accent, #e8b34b)",
                  visibility: cell.entryCount > 0 ? "visible" : "hidden",
                }}
              >
                {cell.hasLocked ? "◆" : "●"}
              </span>
            </button>
          ))}
        </div>
      </div>

      <input
        style={styles.input}
        type="search"
        value={query}
        placeholder="Search entries that aren't locked…"
        aria-label="Search journal entries that aren't locked. Locked private entries are never searched."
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
                minHeight: "max(48px, 3rem)",
                minWidth: "48px",
                overflowWrap: "anywhere",
                ...(activeTag === tag
                  ? {
                      background: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
                      borderColor: "var(--vp-color-accent, #e8b34b)",
                    }
                  : {}),
              }}
              aria-label={`${
                activeTag === tag ? "Stop showing only" : "Show only"
              } entries tagged ${tag} (${count} ${count === 1 ? "entry" : "entries"})`}
              aria-pressed={activeTag === tag}
              onClick={() => setActiveTag(activeTag === tag ? null : tag)}
            >
              #{tag} · {count}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={styles.sectionLabel}>
          {searching
            ? `${visible.length} ${visible.length === 1 ? "match" : "matches"} in entries that aren't locked`
            : `Entries on ${friendlyDate(selectedDate)}${activeTag ? ` tagged #${activeTag}` : ""}`}
        </div>
        {searching && (
          <div style={styles.muted}>
            Locked private entries are never searched — unlock one first if
            what you're looking for might be inside it.
          </div>
        )}
        {visible.length === 0 && (
          <div style={styles.card}>
            <p style={{ ...styles.body, margin: "0 0 12px" }}>
              {searching
                ? "No matches in your open entries. Locked private entries are never searched, so a match could still be hiding in one of those."
                : "Nothing here for this day — that's fine. Add something only if you want to; an empty day costs you nothing."}
            </p>
            {!searching && (
              <button
                type="button"
                style={styles.primaryButton}
                onClick={() => onNewEntry(selectedDate)}
              >
                Write an entry for this day
              </button>
            )}
          </div>
        )}
        {visible.map(({ entry, snippet }) => (
          <article key={entry.id} style={styles.card}>
            <div style={styles.headerRow}>
              <strong
                style={{
                  ...styles.sectionLabel,
                  fontSize: "var(--vp-text-lg, 1.1875rem)",
                  minWidth: 0,
                  overflowWrap: "anywhere",
                }}
              >
                {isLockedEntry(entry)
                  ? "Private entry — locked"
                  : entry.title || "Untitled entry"}
              </strong>
              <span style={styles.muted}>
                {new Date(entry.createdAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <p style={{ ...styles.body, margin: "8px 0", overflowWrap: "anywhere" }}>
              {snippet || preview(entry)}
            </p>
            {entry.private && !isLockedEntry(entry) && (
              <div style={{ ...styles.muted, marginBottom: "8px" }}>
                Private entry, unlocked for now. The saved copy stays
                encrypted on this phone.
              </div>
            )}
            {!isLockedEntry(entry) && entryTags(entry).length > 0 && (
              <div style={{ ...styles.muted, marginBottom: "8px" }}>
                {entryTags(entry).map((t) => `#${t}`).join(" ")}
              </div>
            )}
            {isLockedEntry(entry) ? (
              unlockingId === entry.id ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label style={styles.sectionLabel} htmlFor={`vp-journal-pass-${entry.id}`}>
                    Passphrase for this private entry
                  </label>
                  <input
                    id={`vp-journal-pass-${entry.id}`}
                    style={styles.input}
                    type="password"
                    value={passphrase}
                    placeholder="Type your passphrase"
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
                      {unlockBusy ? "Unlocking…" : "Unlock this entry"}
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
                    It opens in memory on this phone — the saved copy stays
                    encrypted
                    {autoLockMinutes
                      ? `, and it locks itself again after ${autoLockMinutes} minutes without use`
                      : ""}
                    . If you forget the passphrase, VersoPad cannot recover
                    this entry for you.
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
                  Unlock with passphrase
                </button>
              )
            ) : (
              <div style={styles.chipRow}>
                <button
                  type="button"
                  style={styles.button}
                  onClick={() => onSelectEntry(entry.id)}
                >
                  Open entry
                </button>
                {entry.private && onLockEntry && (
                  <button
                    type="button"
                    style={styles.button}
                    aria-label={`Lock ${entry.title || "this private entry"} again`}
                    onClick={() => onLockEntry(entry.id)}
                  >
                    Lock it again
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
