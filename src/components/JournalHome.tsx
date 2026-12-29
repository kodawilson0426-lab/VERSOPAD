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
 * Identity (lane 5): a wall calendar with ink tallies (one tick per
 * entry that day, amber ring on today, quiet private marks), prompt
 * as an index card, entries as ruled rows. Classes in
 * src/screens/library.css, imported here; only the root keeps inline
 * safe-area padding so the sheet contract travels with the component.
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
import "../screens/library.css";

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

const journalRootStyle: CSSProperties = {
  fontFamily: "var(--vp-font-ui, system-ui, sans-serif)",
  color: "var(--vp-color-text, #eceef4)",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding:
    "12px max(var(--vp-space-4, 16px), env(safe-area-inset-right, 0px)) calc(var(--vp-space-5, 24px) + env(safe-area-inset-bottom, 0px)) max(var(--vp-space-4, 16px), env(safe-area-inset-left, 0px))",
  maxWidth: "var(--vp-content-max-width, 760px)",
  minWidth: 0,
  overflowWrap: "anywhere",
  margin: "0 auto",
  boxSizing: "border-box",
  width: "100%",
};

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
    <section className="vp-l5-journal" style={journalRootStyle} aria-label="Journal">
      <div className="vp-l5-journal__row">
        <div>
          <h2 className="vp-l5-journal__title">Journal</h2>
          {/* Cumulative totals only: they add up and never reset, so a
              quiet stretch takes nothing away. */}
          <div className="vp-l5-journal__muted">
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
            <div className="vp-l5-journal__muted">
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
        <div className="vp-l5-chip-row">
          {onLockAll && entries.some((e) => e.private && !isLockedEntry(e)) && (
            <button type="button" className="vp-l5-btn" onClick={onLockAll}>
              Lock private entries now
            </button>
          )}
          <button
            type="button"
            className="vp-l5-btn vp-l5-btn--primary"
            onClick={() => onNewEntry(today)}
          >
            New entry for today
          </button>
        </div>
      </div>

      {stats.privateEntries > 0 && (
        <div className="vp-l5-journal__card">
          <div className="vp-l5-journal__label">
            What "private" means here
          </div>
          <p className="vp-l5-journal__body" style={{ margin: 0 }}>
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

      <div className="vp-l5-journal__card">
        <div className="vp-l5-journal__label">
          {promptOffset === 0 ? "Prompt for today" : "Another prompt"} ·{" "}
          {prompt.category.replace("-", " ")}
        </div>
        <p className="vp-l5-journal__prompt">
          {prompt.text}
        </p>
        <p className="vp-l5-journal__muted" style={{ margin: "0 0 12px" }}>
          Optional — use it, swap it, or ignore it. Skipping a prompt never
          breaks anything, and prompts don't pile up.
        </p>
        <div className="vp-l5-chip-row">
          {onUsePrompt && (
            <button
              type="button"
              className="vp-l5-btn"
              onClick={() => onUsePrompt(prompt.text, today)}
            >
              Start an entry with this prompt
            </button>
          )}
          <button
            type="button"
            className="vp-l5-btn"
            aria-label="Show a different prompt"
            onClick={() => setPromptOffset((o) => o + 1)}
          >
            Another prompt
          </button>
        </div>
      </div>

      <div className="vp-l5-journal__card" aria-label="Writing over the last 14 days">
        <div className="vp-l5-journal__label">
          Last 14 days
        </div>
        <div className="vp-l5-journal__muted">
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
          className="vp-l5-chart"
          style={{ height: "64px" }}
        >
          {writing.days.map((day) => (
            <div
              key={day.dateKey}
              title={`${friendlyDate(day.dateKey)}: ${day.words} words counted, ${day.entries} ${
                day.entries === 1 ? "entry" : "entries"
              }${day.privateEntries > 0 ? ` (${day.privateEntries} private — encrypted, so its words are not counted)` : ""}`}
              className={
                day.dateKey === today
                  ? "vp-l5-chart__bar vp-l5-chart__bar--today"
                  : day.entries > 0
                    ? "vp-l5-chart__bar"
                    : "vp-l5-chart__bar vp-l5-chart__bar--empty"
              }
              style={{
                height: `${Math.max(day.words > 0 ? 8 : 3, Math.round((day.words / maxDayWords) * 100))}%`,
              }}
            />
          ))}
        </div>
        <div className="vp-l5-journal__row vp-l5-journal__muted">
          <span>
            {writing.days[0] ? shortDate(writing.days[0].dateKey) : ""}
          </span>
          <span>today</span>
        </div>
        <div className="vp-l5-journal__muted">{writing.label}</div>
        <div className="vp-l5-journal__muted">
          Quiet days are fine — this chart only adds up, it never takes
          anything away.
        </div>
      </div>

      <div className="vp-l5-journal__card">
        <div className="vp-l5-journal__row">
          <button
            type="button"
            className="vp-l5-btn"
            aria-label="Show the previous month"
            onClick={() => shiftMonth(-1)}
          >
            ‹ Previous
          </button>
          <strong className="vp-l5-journal__label">
            {MONTH_NAMES[viewMonth - 1]} {viewYear}
          </strong>
          <button
            type="button"
            className="vp-l5-btn"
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
              className="vp-l5-btn"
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
        <div className="vp-l5-calendar" role="grid" aria-label="Journal calendar">
          {WEEKDAYS.map((d) => (
            <div key={d} className="vp-l5-calendar__weekday" aria-hidden="true">
              {d}
            </div>
          ))}
          {grid.weeks.flat().map((cell) => (
            <button
              key={cell.dateKey}
              type="button"
              className={[
                "vp-l5-calendar__cell",
                cell.inMonth ? "" : "vp-l5-calendar__cell--out",
                cell.isToday ? "vp-l5-calendar__cell--today" : "",
              ].filter(Boolean).join(" ")}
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
              <span className="vp-l5-calendar__tally" aria-hidden="true">
                {cell.entryCount > 0
                  ? cell.hasLocked
                    ? "◆"
                    : "|".repeat(Math.min(4, cell.entryCount))
                  : "\u00a0"}
              </span>
            </button>
          ))}
        </div>
      </div>

      <input
        className="vp-l5-input"
        type="search"
        value={query}
        placeholder="Search entries that aren't locked…"
        aria-label="Search journal entries that aren't locked. Locked private entries are never searched."
        onChange={(e) => setQuery(e.target.value)}
      />

      {tags.length > 0 && (
        <div className="vp-l5-chip-row" aria-label="Tags">
          {tags.slice(0, 12).map(({ tag, count }) => (
            <button
              key={tag}
              type="button"
              className="vp-l5-chip"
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

      <div className="vp-l5-stack">
        <div className="vp-l5-journal__label">
          {searching
            ? `${visible.length} ${visible.length === 1 ? "match" : "matches"} in entries that aren't locked`
            : `Entries on ${friendlyDate(selectedDate)}${activeTag ? ` tagged #${activeTag}` : ""}`}
        </div>
        {searching && (
          <div className="vp-l5-journal__muted">
            Locked private entries are never searched — unlock one first if
            what you're looking for might be inside it.
          </div>
        )}
        {visible.length === 0 && (
          <div className="vp-l5-journal__card">
            <p className="vp-l5-journal__body" style={{ margin: "0 0 12px" }}>
              {searching
                ? "No matches in your open entries. Locked private entries are never searched, so a match could still be hiding in one of those."
                : "Nothing here for this day — that's fine. Add something only if you want to; an empty day costs you nothing."}
            </p>
            {!searching && (
              <button
                type="button"
                className="vp-l5-btn vp-l5-btn--primary"
                onClick={() => onNewEntry(selectedDate)}
              >
                Write an entry for this day
              </button>
            )}
          </div>
        )}
        {visible.map(({ entry, snippet }) => (
          <article key={entry.id} className="vp-l5-entry">
            <div className="vp-l5-journal__row">
              <strong className="vp-l5-entry__title">
                {isLockedEntry(entry)
                  ? "Private entry — locked"
                  : entry.title || "Untitled entry"}
              </strong>
              <span className="vp-l5-journal__muted">
                {new Date(entry.createdAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <p className="vp-l5-journal__body" style={{ margin: "8px 0", overflowWrap: "anywhere" }}>
              {snippet || preview(entry)}
            </p>
            {entry.private && !isLockedEntry(entry) && (
              <div className="vp-l5-journal__muted">
                Private entry, unlocked for now. The saved copy stays
                encrypted on this phone.
              </div>
            )}
            {!isLockedEntry(entry) && entryTags(entry).length > 0 && (
              <div className="vp-l5-journal__muted">
                {entryTags(entry).map((t) => `#${t}`).join(" ")}
              </div>
            )}
            {isLockedEntry(entry) ? (
              unlockingId === entry.id ? (
                <div className="vp-l5-stack">
                  <label className="vp-l5-journal__label" htmlFor={`vp-journal-pass-${entry.id}`}>
                    Passphrase for this private entry
                  </label>
                  <input
                    id={`vp-journal-pass-${entry.id}`}
                    className="vp-l5-input"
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
                    <div className="vp-l5-error" role="alert">
                      {unlockError}
                    </div>
                  )}
                  <div className="vp-l5-chip-row">
                    <button
                      type="button"
                      className="vp-l5-btn vp-l5-btn--primary"
                      disabled={unlockBusy || passphrase.length === 0}
                      onClick={() => void attemptUnlock(entry.id)}
                    >
                      {unlockBusy ? "Unlocking…" : "Unlock this entry"}
                    </button>
                    <button
                      type="button"
                      className="vp-l5-btn"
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
                  <div className="vp-l5-journal__muted">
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
                  className="vp-l5-btn"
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
              <div className="vp-l5-chip-row">
                <button
                  type="button"
                  className="vp-l5-btn"
                  onClick={() => onSelectEntry(entry.id)}
                >
                  Open entry
                </button>
                {entry.private && onLockEntry && (
                  <button
                    type="button"
                    className="vp-l5-btn"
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
