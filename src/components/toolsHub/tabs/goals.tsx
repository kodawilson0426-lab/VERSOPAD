/* ToolsHub binder tab: goals (family: keep). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { FOCUS_DEPTH_DISCLAIMER, FOCUS_MODES, FOCUS_MODE_LABELS, describeFocusDepth, describeFocusSession, formatFocusDuration } from "../../../foundation/focusDepth";
import type { FocusMode, FocusSessionInput } from "../../../foundation/focusDepth";
import { GOAL_INVITATION_COPY, GoalsStateStore, MAX_GOAL_PARK_NOTE_LENGTH, MAX_INTENTION_LENGTH, MAX_PROCESS_GOALS, PROCESS_GOAL_KINDS, activeSessionFor, addProcessGoal, allGoalProgress, createProcessGoal, cumulativeDaysSummary, dismissGoalInvitation, endWritingSession, latestParkNote, pauseProcessGoal, processUnitLabel, resumeProcessGoal, retireProcessGoal, sessionSummaryLabel, setGoalPreferences, shouldShowGoalInvitation, startWritingSession } from "../../../foundation/goals";
import type { GoalsState, ProcessGoalCadence, ProcessGoalKind, WritingSessionRecord } from "../../../foundation/goals";
import { createMemoryFoundationStore } from "../../../foundation/migrations";
import type { FoundationStore } from "../../../foundation/migrations";
import { MAX_READING_WPM, MIN_READING_WPM, describeReadingTime, describeSessionStats, formatReadingDuration, readingTimeForSections, remainingReadingTime } from "../../../foundation/readingStats";
import type { ReadingMode } from "../../../foundation/readingStats";
import { HABIT_DEPTH_DISCLAIMER, habitDepth, habitDepthText } from "../../../journal/habitDepth";
import type { HabitEntry } from "../../../journal/habitDepth";
import { useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import { PercentBar, SectionHeading, StatCard, copyText, documentParts, formatNumber, localDateKey, percentText, wave15Copy } from "../shared";
import { plainDocType, workspaceFor } from "../docType";

/* ------------------------------------------------------------------ */
/* Goals & sessions (wave 9, foundation goals)                         */
/* ------------------------------------------------------------------ */

/**
 * Writer-chosen process goals (src/foundation/goals.ts): sessions,
 * minutes, scenes, bars explored, or words, per session / per week /
 * overall. Progress is cumulative — writing days only add up, and
 * pausing, retiring, or a passed date subtracts nothing. State is
 * persisted through GoalsStateStore over localStorage (the same
 * plaintext seam other panels use); that store strips
 * private-document sessions on load and refuses them on save, and
 * this sheet receives no document id or privacy flag, so sessions
 * started here are global and non-private, and the section says
 * private sessions are neither stored nor counted here.
 */

const GOAL_KIND_LABELS: Record<
  ProcessGoalKind,
  { name: string; explanation: string }
> = {
  sessions: { name: "Sessions", explanation: "Count each writing session you sit down for, however short." },
  minutes: { name: "Minutes", explanation: "Count minutes spent writing, from session start to end." },
  scenes: { name: "Scenes", explanation: "Count scenes you work on, in your own count at session end." },
  bars: { name: "Bars explored", explanation: "Count bars you try out, in your own count at session end." },
  words: { name: "Words", explanation: "Count net words from sessions. Trimming counts honestly too." },
};

const GOAL_CADENCE_LABELS: Record<
  ProcessGoalCadence,
  { name: string; explanation: string }
> = {
  "per-session": { name: "Each session", explanation: "The target is for one session at a time." },
  "per-week": { name: "Each week", explanation: "The target is for each Monday-to-Sunday week." },
  overall: { name: "Overall", explanation: "The target adds up from the day you choose the goal, with an optional date." },
};

const GOAL_STATE_LABELS: Record<string, string> = {
  active: "Active",
  paused: "Paused",
  retired: "Retired",
};

function wave9Id(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}

/** localStorage when it actually works (probed), else in-memory. */
function goalsFoundationStore(): FoundationStore {
  try {
    const storage = globalThis.localStorage;
    const probe = "versopad.foundation.goals.probe";
    storage.setItem(probe, "1");
    storage.removeItem(probe);
    return storage;
  } catch {
    return createMemoryFoundationStore();
  }
}

function optionalCount(value: string): number | undefined {
  if (value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : undefined;
}

function GoalsSessions(props: { documentText: string; docType: string }): JSX.Element {
  const store = useMemo(() => new GoalsStateStore(goalsFoundationStore()), []);
  const [state, setState] = useState<GoalsState>(() => store.load());
  const [status, setStatus] = useState("");
  const [formErrors, setFormErrors] = useState<readonly string[]>([]);

  const [kind, setKind] = useState<ProcessGoalKind>("sessions");
  const [cadence, setCadence] = useState<ProcessGoalCadence>("per-week");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("");
  const [daysPerWeek, setDaysPerWeek] = useState("unset");
  const [goalIntention, setGoalIntention] = useState("");
  const targetRef = useRef<HTMLInputElement>(null);

  const [sessionIntention, setSessionIntention] = useState("");
  const [parkNote, setParkNote] = useState("");
  const [endScenes, setEndScenes] = useState("");
  const [endBars, setEndBars] = useState("");
  const [endWords, setEndWords] = useState("");

  const summary = useMemo(() => cumulativeDaysSummary(state), [state]);
  const progress = useMemo(() => allGoalProgress(state), [state]);
  const active = activeSessionFor(state, null);
  const lastPark = latestParkNote(state, null);
  const recentSessions = useMemo(
    () =>
      [...state.sessions]
        .sort((a, b) => b.startedAt - a.startedAt || b.id.localeCompare(a.id))
        .slice(0, 10),
    [state.sessions],
  );

  const commit = (next: GoalsState, done: string) => {
    setState(next);
    try {
      store.save(next);
      setStatus(done);
    } catch {
      setStatus(
        `${done} Saving to this device did not work, so this change ` +
          "is kept for this visit only.",
      );
    }
  };

  const createGoal = () => {
    const result = createProcessGoal({
      id: wave9Id("goal"),
      documentId: null,
      kind,
      target: Number(target),
      cadence,
      deadlineDateKey: deadline === "" ? null : deadline,
      writingDaysPerWeek:
        daysPerWeek === "unset" ? null : Number(daysPerWeek),
      intention: goalIntention.trim() === "" ? null : goalIntention.trim(),
    });
    if (!result.ok) {
      setFormErrors(result.errors);
      return;
    }
    const next = addProcessGoal(state, result.goal);
    if (next === state) {
      setFormErrors([
        `Your goal list is full at ${MAX_PROCESS_GOALS} goals. ` +
          "Retiring a goal keeps its history; it does not free a slot.",
      ]);
      return;
    }
    setFormErrors([]);
    setTarget("");
    setDeadline("");
    setGoalIntention("");
    commit(
      next,
      `Goal added: ${processUnitLabel(result.goal.kind, result.goal.target)} ` +
        `${GOAL_CADENCE_LABELS[result.goal.cadence].name.toLowerCase()}. ` +
        "It counts from now; earlier work is not claimed by it.",
    );
  };

  const startSession = () => {
    const result = startWritingSession(state, {
      id: wave9Id("session"),
      documentId: null,
      intention:
        sessionIntention.trim() === "" ? null : sessionIntention.trim(),
    });
    setSessionIntention("");
    commit(
      result.state,
      result.started
        ? "Session started. Today is counted as a writing day, and it stays counted."
        : "A session is already in progress, so that one is still the session being counted.",
    );
  };

  const endSession = () => {
    if (active === null) return;
    const result = endWritingSession(state, active.id, {
      parkNote: parkNote.trim() === "" ? null : parkNote.trim(),
      scenes: optionalCount(endScenes),
      bars: optionalCount(endBars),
      words: optionalCount(endWords),
    });
    setParkNote("");
    setEndScenes("");
    setEndBars("");
    setEndWords("");
    commit(
      result.state,
      result.summary
        ? `Session ended: ${result.summary}.`
        : "Session ended.",
    );
  };

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Writing days add up"
        explanation={
          `${summary.message} Goals here are yours to choose or ignore; ` +
          "nothing is created by default, and a quiet week subtracts nothing."
        }
      />
      <div className="vp-tools-stats">
        <StatCard
          name="Writing days"
          value={String(summary.totalDays)}
          explanation={
            summary.milestoneReached !== null
              ? `${summary.milestoneReached}-day milestone reached and kept.` +
                (summary.nextMilestone !== null
                  ? ` Next milestone at ${summary.nextMilestone} days, whenever it comes.`
                  : "")
              : summary.nextMilestone !== null
                ? `First milestone at ${summary.nextMilestone} writing day.`
                : "Every day written stays counted."
          }
        />
        <StatCard
          name="This week"
          value={`${summary.daysThisWeek} ${summary.daysThisWeek === 1 ? "day" : "days"}`}
          explanation="Writing days since Monday. The week restarts; the total never does."
        />
        <StatCard
          name="Sessions counted"
          value={String(summary.totalSessions)}
          explanation={`${summary.totalMinutes} minutes across those sessions.`}
        />
        <StatCard
          name="This month"
          value={`${summary.daysThisMonth} ${summary.daysThisMonth === 1 ? "day" : "days"}`}
          explanation={
            summary.firstDayKey !== null
              ? `Counting since ${summary.firstDayKey}.`
              : "No writing day counted yet."
          }
        />
      </div>
      <p className="vp-tools-note">
        Sessions started here count across your writing, not for one
        document. Private-document sessions are not stored or counted
        in this sheet; they belong in encrypted storage this sheet
        does not hold.
      </p>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}

      {shouldShowGoalInvitation(state) && (
        <div className="vp-tools-card">
          <h4 className="vp-tools-card__title">{GOAL_INVITATION_COPY.title}</h4>
          <p className="vp-tools-card__text">{GOAL_INVITATION_COPY.body}</p>
          <div className="vp-tools-actions">
            <button
              type="button"
              className="vp-tools-button vp-tools-button--primary"
              onClick={() => targetRef.current?.focus()}
            >
              {GOAL_INVITATION_COPY.acceptLabel}
            </button>
            <button
              type="button"
              className="vp-tools-button"
              onClick={() =>
                commit(
                  dismissGoalInvitation(state),
                  "Invitation dismissed for good. Goals stay available below whenever you want one.",
                )
              }
            >
              {GOAL_INVITATION_COPY.dismissLabel}
            </button>
          </div>
          <p className="vp-tools-note">
            Dismissing is permanent for the invitation only; it never
            removes the goal form below.
          </p>
        </div>
      )}

      <SectionHeading
        title="Your goals"
        explanation={
          progress.length === 0
            ? "No goals yet. Choose one below only if counting something would help."
            : "Progress answers where you are against what you chose. It never grades the writing."
        }
      />
      {progress.length > 0 && (
        <ul className="vp-tools-list">
          {progress.map((item) => (
            <li key={item.goal.id} className="vp-tools-card">
              <div className="vp-tools-card__head">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {processUnitLabel(item.goal.kind, item.goal.target)}{" "}
                    {GOAL_CADENCE_LABELS[item.goal.cadence].name.toLowerCase()}
                  </span>
                  <span className="vp-tools-row__text">
                    {GOAL_STATE_LABELS[item.goal.state] ?? item.goal.state}
                    {item.goal.deadlineDateKey !== null
                      ? ` · date you picked: ${item.goal.deadlineDateKey}`
                      : ""}
                    {item.goal.writingDaysPerWeek !== null
                      ? ` · your rhythm: ${item.goal.writingDaysPerWeek} writing ${item.goal.writingDaysPerWeek === 1 ? "day" : "days"} a week`
                      : ""}
                  </span>
                </div>
              </div>
              <p className="vp-tools-card__text">{item.label}</p>
              <PercentBar
                percent={item.percent}
                label={`${processUnitLabel(item.goal.kind, item.amount)} of ${processUnitLabel(item.goal.kind, item.target)} ${item.windowLabel}, ${Math.round(item.percent)} percent`}
              />
              {item.pace !== null && (
                <p className="vp-tools-card__text">{item.pace.label}</p>
              )}
              {item.goal.intention !== null && (
                <p className="vp-tools-card__text">
                  <strong>Your plan, in your words:</strong> {item.goal.intention}
                </p>
              )}
              <div className="vp-tools-actions">
                {item.goal.state === "active" && (
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Pause the ${processUnitLabel(item.goal.kind, item.goal.target)} goal`}
                    onClick={() =>
                      commit(
                        pauseProcessGoal(state, item.goal.id),
                        "Goal paused. What you have done stays counted; resume whenever it suits.",
                      )
                    }
                  >
                    Pause goal
                  </button>
                )}
                {item.goal.state === "paused" && (
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Resume the ${processUnitLabel(item.goal.kind, item.goal.target)} goal`}
                    onClick={() =>
                      commit(
                        resumeProcessGoal(state, item.goal.id),
                        "Goal resumed, with its counted progress intact.",
                      )
                    }
                  >
                    Resume goal
                  </button>
                )}
                {item.goal.state !== "retired" && (
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Retire the ${processUnitLabel(item.goal.kind, item.goal.target)} goal`}
                    onClick={() =>
                      commit(
                        retireProcessGoal(state, item.goal.id),
                        "Goal retired. The days that went into it stay in your cumulative count.",
                      )
                    }
                  >
                    Retire goal
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Choose a goal"
        explanation="Pick what to count, how often, and a target of at least 1. A date and a weekly rhythm are optional and only shape the pace note."
      />
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-goal-kind-label">
          What to count
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-goal-kind-label">
          {PROCESS_GOAL_KINDS.map((option) => (
            <button
              key={option}
              type="button"
              className="vp-tools-choice"
              aria-pressed={kind === option}
              onClick={() => setKind(option)}
            >
              <span className="vp-tools-choice__name">{GOAL_KIND_LABELS[option].name}</span>
              <span className="vp-tools-choice__text">{GOAL_KIND_LABELS[option].explanation}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-goal-cadence-label">
          How often
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-goal-cadence-label">
          {(Object.keys(GOAL_CADENCE_LABELS) as ProcessGoalCadence[]).map((option) => (
            <button
              key={option}
              type="button"
              className="vp-tools-choice"
              aria-pressed={cadence === option}
              onClick={() => setCadence(option)}
            >
              <span className="vp-tools-choice__name">{GOAL_CADENCE_LABELS[option].name}</span>
              <span className="vp-tools-choice__text">{GOAL_CADENCE_LABELS[option].explanation}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-goal-target">
          Target — how many {GOAL_KIND_LABELS[kind].name.toLowerCase()}
        </label>
        <input
          id="vp-tools-goal-target"
          ref={targetRef}
          className="vp-tools-input"
          type="number"
          inputMode="numeric"
          min={1}
          value={target}
          placeholder="For example, 4"
          onChange={(event) => setTarget(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-goal-deadline">
          Date you pick (optional, overall goals)
        </label>
        <input
          id="vp-tools-goal-deadline"
          className="vp-tools-input"
          type="date"
          value={deadline}
          onChange={(event) => setDeadline(event.target.value)}
        />
        <p className="vp-tools-note">
          A passed date only brings a replan offer. Nothing is lost.
        </p>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-goal-days">
          Your writing rhythm (optional)
        </label>
        <select
          id="vp-tools-goal-days"
          className="vp-tools-input"
          value={daysPerWeek}
          onChange={(event) => setDaysPerWeek(event.target.value)}
        >
          <option value="unset">No set rhythm</option>
          {[1, 2, 3, 4, 5, 6, 7].map((days) => (
            <option key={days} value={days}>
              {days} writing {days === 1 ? "day" : "days"} a week
            </option>
          ))}
        </select>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-goal-intention">
          Your plan, in your words (optional)
        </label>
        <input
          id="vp-tools-goal-intention"
          className="vp-tools-input"
          type="text"
          maxLength={MAX_INTENTION_LENGTH}
          value={goalIntention}
          placeholder="For example, after dinner, four bars"
          autoComplete="off"
          onChange={(event) => setGoalIntention(event.target.value)}
        />
      </div>
      {formErrors.length > 0 && (
        <div className="vp-tools-status" role="alert">
          {formErrors.map((error) => (
            <p key={error} className="vp-tools-card__text">{error}</p>
          ))}
        </div>
      )}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--primary vp-tools-button--wide"
        onClick={createGoal}
      >
        Add this goal
      </button>

      <SectionHeading
        title="Writing session"
        explanation="Start a session to count today and its minutes. Ending it can carry a park note: the next move, in your words, for when you return."
      />
      {lastPark !== null && active === null && (
        <div className="vp-tools-card">
          <h4 className="vp-tools-card__title">Your last park note</h4>
          <p className="vp-tools-card__text">{lastPark.note}</p>
          <p className="vp-tools-note">
            Left at the end of a session on{" "}
            {new Date(lastPark.at).toLocaleDateString()}.
          </p>
        </div>
      )}
      {active === null ? (
        <>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-session-intention">
              Intention for this session (optional)
            </label>
            <input
              id="vp-tools-session-intention"
              className="vp-tools-input"
              type="text"
              maxLength={MAX_INTENTION_LENGTH}
              value={sessionIntention}
              placeholder="For example, finish this hook"
              autoComplete="off"
              onChange={(event) => setSessionIntention(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="vp-tools-button vp-tools-button--primary vp-tools-button--wide"
            onClick={startSession}
          >
            Start a writing session
          </button>
        </>
      ) : (
        <>
          <p className="vp-tools-note">
            Session in progress since{" "}
            {new Date(active.startedAt).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
            {active.intention !== null
              ? ` · intention: ${active.intention}`
              : ""}
            . Minutes are counted from the clock when you end it.
          </p>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-end-scenes">
              Scenes worked on (optional, your count)
            </label>
            <input
              id="vp-tools-end-scenes"
              className="vp-tools-input"
              type="number"
              inputMode="numeric"
              min={0}
              value={endScenes}
              onChange={(event) => setEndScenes(event.target.value)}
            />
          </div>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-end-bars">
              Bars explored (optional, your count)
            </label>
            <input
              id="vp-tools-end-bars"
              className="vp-tools-input"
              type="number"
              inputMode="numeric"
              min={0}
              value={endBars}
              onChange={(event) => setEndBars(event.target.value)}
            />
          </div>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-end-words">
              Net words (optional, can be negative after trimming)
            </label>
            <input
              id="vp-tools-end-words"
              className="vp-tools-input"
              type="number"
              inputMode="numeric"
              value={endWords}
              onChange={(event) => setEndWords(event.target.value)}
            />
          </div>
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-park-note">
              Park note — your next move (optional)
            </label>
            <input
              id="vp-tools-park-note"
              className="vp-tools-input"
              type="text"
              maxLength={MAX_GOAL_PARK_NOTE_LENGTH}
              value={parkNote}
              placeholder="For example, bridge still needs its last line"
              autoComplete="off"
              onChange={(event) => setParkNote(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="vp-tools-button vp-tools-button--primary vp-tools-button--wide"
            onClick={endSession}
          >
            End this session
          </button>
        </>
      )}

      <SectionHeading
        title="Goal preferences"
        explanation="Both start off. Turning one on changes only what it says."
      />
      <div className="vp-tools-choices">
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={state.showIntentionAtSessionStart}
          onClick={() =>
            commit(
              setGoalPreferences(state, {
                showIntentionAtSessionStart: !state.showIntentionAtSessionStart,
              }),
              state.showIntentionAtSessionStart
                ? "Session intentions will no longer be shown at session start."
                : "Session intentions will be shown at session start, when you wrote one.",
            )
          }
        >
          <span className="vp-tools-choice__name">
            Show my session intention at the start:{" "}
            {state.showIntentionAtSessionStart ? "on" : "off"}
          </span>
          <span className="vp-tools-choice__text">
            Only ever your own words, and only when you wrote an intention.
          </span>
        </button>
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={state.countPrivateDocuments}
          onClick={() =>
            commit(
              setGoalPreferences(state, {
                countPrivateDocuments: !state.countPrivateDocuments,
              }),
              state.countPrivateDocuments
                ? "Private-document sessions will stay out of goal counts."
                : "Preference saved. This sheet still cannot read private sessions, so its counts do not change here.",
            )
          }
        >
          <span className="vp-tools-choice__name">
            Count private-document sessions:{" "}
            {state.countPrivateDocuments ? "on" : "off"}
          </span>
          <span className="vp-tools-choice__text">
            Saved as your preference. This sheet holds no private
            sessions, so nothing private is counted here either way.
          </span>
        </button>
      </div>

      {recentSessions.length > 0 && (
        <>
          <SectionHeading
            title="Recent sessions"
            explanation="The latest sessions counted here, newest first. A session with nothing counted still happened."
          />
          <ul className="vp-tools-list">
            {recentSessions.map((session) => (
              <li key={session.id} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {sessionSummaryLabel(session)}
                  </span>
                  <span className="vp-tools-row__text">
                    {session.dateKey} ·{" "}
                    {session.endedAt === null ? "in progress" : "ended"}
                    {session.parkNote !== null
                      ? ` · park note: ${session.parkNote}`
                      : ""}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <ReadingAndSessions
        documentText={props.documentText}
        docType={props.docType}
        sessions={state.sessions}
      />
      <HabitSection sessions={state.sessions} />
    </div>
  );
}

/* ---------------- Reading time & session shape (Goals tab) --------- */

/**
 * Reading time and session shape (src/foundation/readingStats.ts):
 * how long this piece takes to read at a stated pace (silent,
 * aloud, or performance; the writer can set their own words per
 * minute), timing per part, time left from a stated point, and
 * the shape of the sessions already counted above — totals,
 * typical length, weekday and time-of-day patterns, and the last
 * four weeks beside the four before. Descriptive only: no
 * streaks, scores, or behind/failed framing, and private-document
 * sessions are excluded with the excluded count stated. The
 * sessions read here are the same records Goals & sessions counts,
 * so ending a session above updates this reading at once.
 */

const READING_SECTION_ROW_CAP = 20;

const READING_MODE_CHOICES: readonly {
  id: ReadingMode; name: string; explanation: string;
}[] = [
  { id: "silent", name: "Silent reading", explanation: "A calm silent pace; verse is read slower than prose. Matches the Reader header." },
  { id: "aloud", name: "Reading aloud", explanation: "Spoken delivery of the words, slower than silent reading." },
  { id: "performance", name: "Performance pace", explanation: "Delivery pace for stage or recording, the same across document types." },
];

function ReadingAndSessions(props: {
  documentText: string;
  docType: string;
  sessions: readonly WritingSessionRecord[];
}): JSX.Element {
  const [mode, setMode] = useState<ReadingMode>("silent");
  const [paceText, setPaceText] = useState("");
  const [throughText, setThroughText] = useState("");
  const [status, setStatus] = useState("");

  const docType = workspaceFor(props.docType) ?? "general";
  const pace = paceText.trim() === "" ? undefined : Number(paceText);
  const paceValid = pace === undefined
    || (Number.isFinite(pace) && pace > 0);

  const reading = useMemo(
    () => describeReadingTime(props.documentText, {
      docType,
      mode,
      wordsPerMinute: paceValid ? pace : undefined,
    }),
    [props.documentText, docType, mode, pace, paceValid],
  );
  const parts = useMemo(
    () => readingTimeForSections(
      documentParts(props.documentText).map((part) => ({
        label: part.label,
        bodyText: part.text,
      })),
      { docType, mode, wordsPerMinute: paceValid ? pace : undefined },
    ),
    [props.documentText, docType, mode, pace, paceValid],
  );
  const through = throughText.trim() === ""
    ? null
    : Number(throughText);
  const remaining = useMemo(
    () => (through === null || !Number.isFinite(through)
      ? null
      : remainingReadingTime(
          {
            bodyText: props.documentText,
            docType,
            fractionRead: Math.min(100, Math.max(0, through)) / 100,
          },
          { mode, wordsPerMinute: paceValid ? pace : undefined },
        )),
    [through, props.documentText, docType, mode, pace, paceValid],
  );
  const sessionStats = useMemo(
    () => describeSessionStats(props.sessions, { now: Date.now() }),
    [props.sessions],
  );

  const copySummary = () => {
    const text = [
      `Reading time for this ${plainDocType(props.docType)} (estimate at a stated pace, not a measurement)`,
      reading.headline,
      ...reading.detailLines,
      "",
      "Session shape (descriptive; private sessions excluded)",
      sessionStats.headline,
      ...sessionStats.detailLines,
    ].join("\n");
    void copyText(text).then((ok) =>
      setStatus(ok
        ? "Reading and session summary copied."
        : "Copy did not work on this device. The reading is on this card to read."));
  };

  return (
    <div className="vp-tools-stack vp-tools-wave13-section">
      <SectionHeading
        title="Reading time and session shape"
        explanation={
          "How long this piece takes to read at a pace that is " +
          "always stated, and what your counted sessions look like " +
          "as a shape. No streaks, no scores, and a quiet stretch " +
          "is restated as plain counts, never a verdict."
        }
      />

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-reading-mode-label">
          How will it be read?
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-reading-mode-label"
        >
          {READING_MODE_CHOICES.map((option) => (
            <button
              key={option.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={mode === option.id}
              onClick={() => setMode(option.id)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">
                {option.explanation}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-reading-pace">
          Your own pace in words per minute (optional)
        </label>
        <input
          id="vp-tools-reading-pace"
          className="vp-tools-input"
          type="number"
          inputMode="numeric"
          min={MIN_READING_WPM}
          max={MAX_READING_WPM}
          value={paceText}
          placeholder="Leave empty for the usual pace"
          aria-describedby="vp-tools-reading-pace-note"
          onChange={(event) => setPaceText(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-reading-pace-note">
          {paceValid
            ? `Paces are kept between ${MIN_READING_WPM} and ${MAX_READING_WPM} words a minute; slower is pausing, faster is skimming.`
            : "That pace could not be read, so the usual pace is used instead."}
        </p>
      </div>

      <p className="vp-tools-prompt">{reading.headline}</p>
      <ul className="vp-tools-list">
        {reading.detailLines.map((line, index) => (
          <li key={index} className="vp-tools-row">
            <div className="vp-tools-row__main">
              <span className="vp-tools-row__text">{line}</span>
            </div>
          </li>
        ))}
      </ul>
      {!reading.isEmpty && (
        <div className="vp-tools-stats">
          <StatCard
            name="Words"
            value={String(reading.wordCount)}
            explanation={`Counted the same way as the rest of the app, for this ${plainDocType(props.docType)}.`}
          />
          <StatCard
            name="Pace used"
            value={`${reading.wordsPerMinute} words a minute`}
            explanation={`At a brisker ${reading.rangeWordsPerMinute.high} words a minute it is closer to ${formatReadingDuration(reading.rangeSeconds.low)}.`}
          />
          <StatCard
            name="Reader header figure"
            value={`${reading.displayMinutes} minute${reading.displayMinutes === 1 ? "" : "s"}`}
            explanation="The whole-minute figure the Reader shows, so this section never contradicts it."
          />
        </div>
      )}

      {parts.sections.length > 1 && (
        <>
          <SectionHeading
            title="Time per part"
            explanation={`${parts.headline}. Each part shows where it falls in a start-to-finish read at the same pace.`}
          />
          <ul className="vp-tools-list">
            {parts.sections
              .slice(0, READING_SECTION_ROW_CAP)
              .map((section) => (
                <li key={section.index} className="vp-tools-card">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {section.label} — {section.readingLabel.toLowerCase()}
                    </span>
                    <span className="vp-tools-row__text">
                      {section.wordCount} words (
                      {formatNumber(section.sharePercent)}% of the piece);
                      starts at {formatReadingDuration(section.startsAtSeconds)}{" "}
                      in, ends at {formatReadingDuration(section.endsAtSeconds)}.
                    </span>
                  </div>
                  <PercentBar
                    percent={section.sharePercent}
                    label={`${section.label} is ${formatNumber(section.sharePercent)} percent of the piece's words`}
                  />
                </li>
              ))}
          </ul>
          {parts.sections.length > READING_SECTION_ROW_CAP && (
            <p className="vp-tools-note">
              Showing the first {READING_SECTION_ROW_CAP} of{" "}
              {parts.sections.length} parts; the total above counts
              every part.
            </p>
          )}
        </>
      )}

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-reading-through">
          How far through are you, in percent? (optional)
        </label>
        <input
          id="vp-tools-reading-through"
          className="vp-tools-input"
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          value={throughText}
          placeholder="For example 40"
          aria-describedby="vp-tools-reading-through-note"
          onChange={(event) => setThroughText(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-reading-through-note">
          {remaining === null
            ? "Type a percent and the time left from that point appears here, at the same stated pace."
            : `${remaining.label}. ${remaining.wordsRemaining} of ${remaining.totalWords} words remain.`}
        </p>
      </div>

      <SectionHeading
        title="The shape of your sessions"
        explanation="The sessions counted above, described as totals and patterns. Private-document sessions are excluded; ending a session above updates this at once."
      />
      <p className="vp-tools-prompt">{sessionStats.headline}</p>
      {sessionStats.detailLines.length > 0 && (
        <ul className="vp-tools-list">
          {sessionStats.detailLines.map((line, index) => (
            <li key={index} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__text">{line}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {sessionStats.sessionCount > 0 && (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Active days"
              value={String(sessionStats.activeDays)}
              explanation={
                sessionStats.firstDateKey !== null
                  ? `From ${sessionStats.firstDateKey} to ${sessionStats.lastDateKey ?? sessionStats.firstDateKey}, across ${sessionStats.spanDays} calendar days. Days only add up.`
                  : "No dated sessions yet."
              }
            />
            <StatCard
              name="Typical session"
              value={
                sessionStats.duration.medianMinutes === null
                  ? "not timed yet"
                  : `${formatNumber(sessionStats.duration.medianMinutes)} minutes`
              }
              explanation={
                sessionStats.duration.typicalRangeMinutes === null
                  ? "Sessions need recorded minutes before a typical length can be described."
                  : `The middle half of timed sessions land between ${formatNumber(sessionStats.duration.typicalRangeMinutes.low)} and ${formatNumber(sessionStats.duration.typicalRangeMinutes.high)} minutes; longest ${formatNumber(sessionStats.duration.longestMinutes)} minutes.`
              }
            />
            <StatCard
              name="Net writing pace"
              value={
                sessionStats.wordsPerHour === null
                  ? "not measured"
                  : `${formatNumber(sessionStats.wordsPerHour, 0)} words an hour`
              }
              explanation="Net words over timed sessions only, so untimed word counts cannot skew it. Deletions count honestly."
            />
            <StatCard
              name="Totals counted"
              value={`${sessionStats.totalMinutes} minutes`}
              explanation={`${sessionStats.sessionCount} sessions (${sessionStats.completedCount} ended, ${sessionStats.inProgressCount} in progress), ${sessionStats.totalWords} net words, ${sessionStats.totalScenes} scenes, ${sessionStats.totalBars} bars.`}
            />
          </div>
          {sessionStats.excludedPrivateCount > 0 && (
            <p className="vp-tools-note">
              {sessionStats.excludedPrivateCount} private-document
              session{sessionStats.excludedPrivateCount === 1 ? " is" : "s are"}{" "}
              excluded from every figure here, and nothing about{" "}
              {sessionStats.excludedPrivateCount === 1 ? "it" : "them"} is
              shown.
            </p>
          )}

          <SectionHeading
            title="Sessions by weekday"
            explanation="When counted sessions tend to land. A quiet weekday is just a quiet weekday."
          />
          <ul className="vp-tools-list">
            {sessionStats.byWeekday.map((day) => (
              <li key={day.weekday} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {day.label} — {day.sessions} session
                    {day.sessions === 1 ? "" : "s"}
                  </span>
                  <span className="vp-tools-row__text">
                    {day.minutes} minutes, {day.words} net words.
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <SectionHeading
            title="Sessions by time of day"
            explanation="Mornings 5–12, afternoons 12–17, evenings 17–22, nights 22–5, by session start."
          />
          <ul className="vp-tools-list">
            {sessionStats.byTimeOfDay.map((bucket) => (
              <li key={bucket.bucket} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {bucket.label} — {bucket.sessions} session
                    {bucket.sessions === 1 ? "" : "s"}
                  </span>
                  <span className="vp-tools-row__text">
                    {bucket.minutes} minutes counted in this part of
                    the day.
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {sessionStats.unknownTimeCount > 0 && (
            <p className="vp-tools-note">
              {sessionStats.unknownTimeCount} session
              {sessionStats.unknownTimeCount === 1 ? "" : "s"} had no
              usable start time and {sessionStats.unknownTimeCount === 1 ? "is" : "are"}{" "}
              held out of the time-of-day rows only.
            </p>
          )}

          {sessionStats.recent !== null && (
            <>
              <SectionHeading
                title="Recent weeks beside the weeks before"
                explanation="The last four weeks restated next to the equal stretch before them — plain counts side by side, no verdict attached."
              />
              <ul className="vp-tools-list">
                <li className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {sessionStats.recent.fromDateKey} to{" "}
                      {sessionStats.recent.toDateKey} —{" "}
                      {sessionStats.recent.sessions} sessions
                    </span>
                    <span className="vp-tools-row__text">
                      {sessionStats.recent.minutes} minutes,{" "}
                      {sessionStats.recent.words} net words,{" "}
                      {sessionStats.recent.activeDays} active days.
                    </span>
                  </div>
                </li>
                {sessionStats.previous !== null && (
                  <li className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {sessionStats.previous.fromDateKey} to{" "}
                        {sessionStats.previous.toDateKey} —{" "}
                        {sessionStats.previous.sessions} sessions
                      </span>
                      <span className="vp-tools-row__text">
                        {sessionStats.previous.minutes} minutes,{" "}
                        {sessionStats.previous.words} net words,{" "}
                        {sessionStats.previous.activeDays} active days.
                      </span>
                    </div>
                  </li>
                )}
              </ul>
            </>
          )}
        </>
      )}

      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={copySummary}
      >
        Copy reading and session summary
      </button>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
    </div>
  );
}

/* ---------------- Habit days (Goals & sessions tab) ----------------- */

/**
 * Habit depth (src/journal/habitDepth.ts) over the sessions this
 * sheet already counts: cumulative writing days that only ever
 * rise, milestones, quiet stretches, and returns after them. There
 * is no streak and nothing to lose. This sheet receives no journal
 * entries, so the days are session days — labeled as such — and
 * private sessions are excluded and counted as excluded (the
 * plaintext store never holds them). Session days use each
 * session's recorded calendar day, read as written.
 */

const HABIT_RETURN_CHOICES: readonly {
  days: number; name: string; explanation: string;
}[] = [
  { days: 7, name: "Returns after 7 quiet days", explanation: "Coming back after a week or more away counts as a return." },
  { days: 14, name: "Returns after 14 quiet days", explanation: "Only a fortnight or more away counts as a return." },
  { days: 30, name: "Returns after 30 quiet days", explanation: "Only a month or more away counts as a return." },
];

function HabitSection(props: {
  sessions: readonly WritingSessionRecord[];
}): JSX.Element {
  const [returnDays, setReturnDays] = useState(7);
  const [goalText, setGoalText] = useState("");
  const [status, setStatus] = useState("");

  const privateExcluded = props.sessions.filter(
    (session) => session.isPrivate,
  ).length;

  const depth = useMemo(() => {
    const entries: HabitEntry[] = props.sessions
      .filter((session) => !session.isPrivate)
      .map((session) => {
        const [year, month, day] = session.dateKey.split("-").map(Number);
        const createdAt = Date.UTC(year, (month ?? 1) - 1, day ?? 1, 12);
        return {
          id: session.id,
          title: "",
          createdAt: Number.isFinite(createdAt) ? createdAt : session.startedAt,
          updatedAt: session.endedAt ?? session.startedAt,
          tags: [],
        };
      });
    const goalDays = Number.parseInt(goalText, 10);
    return habitDepth(entries, {
      // Session days are read as recorded, in UTC, so the curve
      // shows the days the sessions were counted on in every zone.
      timeZone: "UTC",
      today: localDateKey(new Date()),
      returnAfterQuietDays: returnDays,
      ...(Number.isFinite(goalDays) && goalDays > 0 ? { goalDays } : {}),
    });
  }, [props.sessions, returnDays, goalText]);

  const copyHabit = () => {
    void copyText(habitDepthText(depth)).then((ok) =>
      setStatus(ok
        ? "Habit view copied as plain text, disclaimer first."
        : "Copy did not work on this device. The view is on this card to read."));
  };

  return (
    <section
      className="vp-tools-stack vp-tools-wave14-section"
      aria-label="Writing habit, cumulative days"
    >
      <SectionHeading
        title="Writing habit: days that only add up"
        explanation="The sessions counted above, laid out as cumulative writing days. Quiet stretches flatten the curve; they never lower it, and coming back after one is counted as a return."
      />
      <p className="vp-tools-note">{HABIT_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        These are session days from Goals &amp; sessions — this sheet
        does not receive journal entries, so no entry text is read.
        {privateExcluded > 0
          ? ` ${privateExcluded} private ${privateExcluded === 1 ? "session is" : "sessions are"} excluded from this view.`
          : " Private-document sessions are never stored or counted here."}
      </p>

      {depth.totalDays === 0 ? (
        <p className="vp-tools-note">
          No writing days counted yet. Start and end a session above
          and the first day lands here, permanently.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Cumulative writing days"
              value={String(depth.totalDays)}
              explanation={`${depth.totalEntries} counted ${depth.totalEntries === 1 ? "session" : "sessions"}, ${depth.firstDay} to ${depth.lastDay}. This number only ever grows.`}
            />
            <StatCard
              name="Milestone"
              value={
                depth.milestoneReached === null
                  ? "on the way"
                  : `${depth.milestoneReached} days`
              }
              explanation={
                depth.nextMilestone === null
                  ? "Every cumulative milestone on the ladder is reached."
                  : `Next milestone ${depth.nextMilestone} days — ${depth.daysToNextMilestone} more writing ${depth.daysToNextMilestone === 1 ? "day" : "days"} to add, whenever they come. No date attaches.`
              }
            />
            <StatCard
              name="Returns after quiet"
              value={String(depth.gaps.returns.length)}
              explanation={`Times writing resumed after at least ${depth.gaps.returnAfterQuietDays} quiet days${depth.gaps.longestQuiet ? `; the longest quiet stretch was ${depth.gaps.longestQuiet.quietDays} days, and the day after it still counted` : ""}.`}
            />
            <StatCard
              name="Recent windows"
              value={
                depth.windows.find((window) => window.key === "last-30-days")
                  ? `${depth.windows.find((window) => window.key === "last-30-days")?.days} days in 30`
                  : "not measured"
              }
              explanation={depth.windows
                .map((window) => `${window.label}: ${window.days} writing ${window.days === 1 ? "day" : "days"}`)
                .join(" · ")}
            />
          </div>
          <p className="vp-tools-note">{depth.label}</p>

          {depth.milestones.length > 0 && (
            <div className="vp-tools-chiprow" aria-label="Milestones reached">
              {depth.milestones.map((milestone) => (
                <span key={milestone.milestone} className="vp-tools-tag">
                  {milestone.milestone} days reached {milestone.dateReached}
                </span>
              ))}
            </div>
          )}

          <SectionHeading
            title="Weekdays"
            explanation="Writing days by weekday. A quiet weekday is just a quiet weekday."
          />
          <ul className="vp-tools-list">
            {depth.byWeekday.map((day) => (
              <li key={day.weekday} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {day.label} — {day.days} writing {day.days === 1 ? "day" : "days"} (
                  {percentText(day.share)})
                </span>
                <PercentBar
                  percent={day.share * 100}
                  label={`${day.label} holds ${percentText(day.share)} of writing days`}
                />
              </li>
            ))}
          </ul>

          {depth.months.some((month) => month.days > 0) && (
            <>
              <SectionHeading
                title="Last twelve months"
                explanation="Writing days each month, with the cumulative total at each month's end — it never goes down."
              />
              <ul className="vp-tools-list">
                {depth.months
                  .filter((month) => month.days > 0)
                  .map((month) => (
                    <li key={month.month} className="vp-tools-row">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">{month.month}</span>
                        <span className="vp-tools-row__text">
                          {month.days} writing {month.days === 1 ? "day" : "days"} ·{" "}
                          {month.entries} {month.entries === 1 ? "session" : "sessions"} ·
                          cumulative {month.cumulativeDays} days by month's end
                        </span>
                      </div>
                    </li>
                  ))}
              </ul>
            </>
          )}

          {depth.gaps.returns.length > 0 && (
            <>
              <SectionHeading
                title="Returns"
                explanation={`First writing day after at least ${depth.gaps.returnAfterQuietDays} quiet days, oldest first. A return is counted, never the quiet before it faulted.`}
              />
              <ul className="vp-tools-list">
                {depth.gaps.returns.slice(-12).map((entry) => (
                  <li key={entry.returnedOn} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        Returned {entry.returnedOn}
                      </span>
                      <span className="vp-tools-row__text">
                        After {entry.quietDays} quiet days (last writing
                        day before: {entry.after}). The cumulative total
                        kept every day already earned.
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-habit-return-label">
          What counts as a return
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-habit-return-label"
        >
          {HABIT_RETURN_CHOICES.map((option) => (
            <button
              key={option.days}
              type="button"
              className="vp-tools-choice"
              aria-pressed={returnDays === option.days}
              onClick={() => setReturnDays(option.days)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-habit-goal">
          Cumulative day goal (optional, no deadline)
        </label>
        <input
          id="vp-tools-habit-goal"
          className="vp-tools-input"
          type="number"
          inputMode="numeric"
          min={1}
          value={goalText}
          placeholder="For example 100"
          aria-describedby="vp-tools-habit-goal-note"
          onChange={(event) => setGoalText(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-habit-goal-note">
          {depth.goal
            ? depth.goal.reached
              ? `Goal of ${depth.goal.goalDays} days reached on ${depth.goal.reachedOn}. It stays reached.`
              : `${depth.goal.daysCounted} of ${depth.goal.goalDays} days counted; ${depth.goal.remainingDays} to add, whenever they arrive.`
            : "A plain count to aim at. Remaining days are arithmetic, reached whenever those days arrive — leave empty for none. It is kept for this visit only."}
        </p>
      </div>

      {depth.observations.map((line) => (
        <p key={line} className="vp-tools-note">{line}</p>
      ))}
      <div className="vp-tools-actions">
        <button
          type="button"
          className="vp-tools-button"
          onClick={copyHabit}
        >
          Copy habit view as text
        </button>
      </div>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
    </section>
  );
}

/* ---------------- Focus sessions (focusDepth) ---------------- */

interface LoggedFocusSession {
  id: string;
  dateKey: string;
  mode: FocusMode;
  minutes: number;
  pauseCount: number | null;
  pausedMinutes: number | null;
  wordsDelta: number | null;
  targetMinutes: number | null;
}

function optionalFocusNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function FocusSection(props: { docType: string }): JSX.Element {
  const [sessions, setSessions] = useState<LoggedFocusSession[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [mode, setMode] = useState<FocusMode>("pure");
  const [minutes, setMinutes] = useState("");
  const [pauseCount, setPauseCount] = useState("");
  const [pausedMinutes, setPausedMinutes] = useState("");
  const [wordsDelta, setWordsDelta] = useState("");
  const [targetMinutes, setTargetMinutes] = useState("");
  const [status, setStatus] = useState("");

  const inputs = useMemo<FocusSessionInput[]>(
    () => sessions.map((session) => ({
      id: session.id,
      docType: props.docType,
      mode: session.mode,
      dateKey: session.dateKey,
      durationMinutes: session.minutes,
      ...(session.pauseCount !== null ? { pauseCount: session.pauseCount } : {}),
      ...(session.pausedMinutes !== null
        ? { pausedMinutes: session.pausedMinutes }
        : {}),
      ...(session.wordsDelta !== null ? { wordsDelta: session.wordsDelta } : {}),
      ...(session.targetMinutes !== null
        ? { targetMinutes: session.targetMinutes }
        : {}),
    })),
    [sessions, props.docType],
  );
  const stats = useMemo(
    () => describeFocusDepth(inputs, { todayKey: localDateKey(new Date()) }),
    [inputs],
  );

  const addSession = () => {
    const length = optionalFocusNumber(minutes);
    if (length === null || length <= 0) {
      setStatus("Give the session a length in minutes first. Short sessions count the same as long ones here.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day the session happened, so active days line up honestly.");
      return;
    }
    setSessions((current) => [
      ...current,
      {
        id: `focus-${current.length + 1}-${date}`,
        dateKey: date,
        mode,
        minutes: length,
        pauseCount: optionalFocusNumber(pauseCount),
        pausedMinutes: optionalFocusNumber(pausedMinutes),
        wordsDelta: optionalFocusNumber(wordsDelta),
        targetMinutes: optionalFocusNumber(targetMinutes),
      },
    ]);
    setMinutes("");
    setPauseCount("");
    setPausedMinutes("");
    setWordsDelta("");
    setTargetMinutes("");
    setStatus(`Focus session from ${date} logged for this visit.`);
  };

  return (
    <section
      className="vp-tools-stack vp-tools-wave15-section"
      aria-label="Focus sessions"
    >
      <SectionHeading
        title="Focus sessions"
        explanation="Log a Pure Focus or focus-mode session and see what your sessions look like: lengths, pauses, net word movement, and how they sat against targets you set. Short sessions, pauses, and trimming all count as part of the work; nothing here is a score, and a target is a reference, not a debt. This sheet receives no recorded focus history, so sessions you log live in this visit only and are not saved."
      />
      <p className="vp-tools-note">{FOCUS_DEPTH_DISCLAIMER}</p>

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-focus-date">
          Day of the session
        </label>
        <input
          id="vp-tools-focus-date"
          className="vp-tools-input"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-focus-mode-label">
          Which focus surface
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-focus-mode-label">
          {FOCUS_MODES.map((option) => (
            <button
              key={option}
              type="button"
              className="vp-tools-choice"
              aria-pressed={mode === option}
              onClick={() => setMode(option)}
            >
              <span className="vp-tools-choice__name">{FOCUS_MODE_LABELS[option]}</span>
              <span className="vp-tools-choice__text">
                {option === "pure"
                  ? "Chrome-free writing, paragraph stage-light, timer in view."
                  : option === "stage-light"
                    ? "Non-current sections dimmed, chrome still present."
                    : "The mode was not recorded; the session is never attributed to one it may not have used."}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-focus-minutes">
          Session length in minutes
        </label>
        <input
          id="vp-tools-focus-minutes"
          className="vp-tools-input"
          type="number"
          inputMode="decimal"
          min="0"
          value={minutes}
          placeholder="For example 25"
          onChange={(event) => setMinutes(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-focus-pauses">
          Pauses taken (optional — leave empty if unmeasured)
        </label>
        <input
          id="vp-tools-focus-pauses"
          className="vp-tools-input"
          type="number"
          inputMode="numeric"
          min="0"
          value={pauseCount}
          placeholder="Unknown is not zero, so empty stays unknown"
          onChange={(event) => setPauseCount(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-focus-paused">
          Minutes paused inside the session (optional)
        </label>
        <input
          id="vp-tools-focus-paused"
          className="vp-tools-input"
          type="number"
          inputMode="decimal"
          min="0"
          value={pausedMinutes}
          placeholder="Leave empty if pauses were not timed"
          onChange={(event) => setPausedMinutes(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-focus-words">
          Net words added (optional — negative after trimming)
        </label>
        <input
          id="vp-tools-focus-words"
          className="vp-tools-input"
          type="number"
          inputMode="numeric"
          value={wordsDelta}
          placeholder="For example 300, or -120 after a trim"
          onChange={(event) => setWordsDelta(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-focus-target">
          Length target you set, in minutes (optional)
        </label>
        <input
          id="vp-tools-focus-target"
          className="vp-tools-input"
          type="number"
          inputMode="decimal"
          min="0"
          value={targetMinutes}
          placeholder="Your own reference, never an app default"
          onChange={(event) => setTargetMinutes(event.target.value)}
        />
      </div>
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addSession}
      >
        Log this focus session
      </button>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      {sessions.length === 0 ? (
        <p className="vp-tools-note">
          No sessions logged in this visit yet. Log one above and its shape —
          and, as more arrive, the shape of your focus time — will be
          described here, sample sizes stated.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">{stats.headline}</p>
          {stats.detailLines.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
          <div className="vp-tools-stats">
            <StatCard
              name="Sessions logged"
              value={String(stats.sessionCount)}
              explanation={`${formatFocusDuration(stats.totalActiveMinutes * 60)} of focus across ${stats.activeDays} active ${stats.activeDays === 1 ? "day" : "days"}${stats.firstDateKey && stats.lastDateKey ? `, ${stats.firstDateKey} to ${stats.lastDateKey}` : ""}.`}
            />
            <StatCard
              name="Typical length"
              value={stats.duration.medianMinutes === null
                ? "not measured"
                : formatFocusDuration(stats.duration.medianMinutes * 60)}
              explanation={`Median of ${stats.duration.timedSessions} timed sessions; mean ${stats.duration.meanMinutes === null ? "not measured" : formatFocusDuration(stats.duration.meanMinutes * 60)}, longest ${stats.duration.longestMinutes === null ? "not measured" : formatFocusDuration(stats.duration.longestMinutes * 60)}.`}
            />
            <StatCard
              name="Net words"
              value={stats.words.sessionsWithWordData === 0
                ? "not recorded"
                : `${stats.words.netWords} net`}
              explanation={stats.words.sessionsWithWordData === 0
                ? "No logged session carries word data, so no word figure is claimed."
                : `Across ${stats.words.sessionsWithWordData} sessions with word data: ${stats.words.sessionsNetGain} added net, ${stats.words.sessionsNetTrim} trimmed net, ${stats.words.sessionsUnchanged} ended where they started.`}
            />
            <StatCard
              name="Pauses"
              value={stats.pauses.sessionsWithPauseData === 0
                ? "not recorded"
                : `${stats.pauses.totalPauses} pauses`}
              explanation={stats.pauses.sessionsWithPauseData === 0
                ? "No logged session recorded pauses; unknown stays unknown, never zero."
                : `Across ${stats.pauses.sessionsWithPauseData} sessions that recorded them; ${stats.pauses.sessionsWithoutPauses} recorded none.`}
            />
          </div>

          <SectionHeading
            title="Length bands"
            explanation="Sessions by active length. A short session is restated as a plain count, never as a verdict."
          />
          <ul className="vp-tools-list">
            {stats.bands.map((band) => (
              <li key={band.band} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {band.label} — {band.sessions} {band.sessions === 1 ? "session" : "sessions"} ({formatNumber(band.sharePercent)}%)
                </span>
                <span className="vp-tools-row__text">
                  {formatFocusDuration(band.activeMinutes * 60)} of focus
                  {band.medianWordsPerHour !== null
                    ? ` · median net pace about ${Math.round(band.medianWordsPerHour)} words an hour across ${band.paceSampleSessions} sessions with word data`
                    : " · no pace figure without word data"}
                </span>
                <PercentBar
                  percent={band.sharePercent}
                  label={`${band.label} holds ${formatNumber(band.sharePercent)}% of timed sessions`}
                />
              </li>
            ))}
          </ul>

          <div className="vp-tools-chiprow">
            {stats.byMode.map((entry) => (
              <span key={entry.mode} className="vp-tools-tag">
                {entry.label}: {entry.sessions} {entry.sessions === 1 ? "session" : "sessions"},{" "}
                {formatFocusDuration(entry.activeMinutes * 60)}
              </span>
            ))}
            {stats.targets.sessionsWithTimeTarget > 0 && (
              <span className="vp-tools-tag">
                Length targets reached: {stats.targets.reachedTimeTarget} of{" "}
                {stats.targets.sessionsWithTimeTarget} sessions that set one
              </span>
            )}
            {stats.recent !== null && (
              <span className="vp-tools-tag">
                Last {stats.recent.days} days: {stats.recent.sessions}{" "}
                {stats.recent.sessions === 1 ? "session" : "sessions"},{" "}
                {formatFocusDuration(stats.recent.activeMinutes * 60)} of focus
              </span>
            )}
            {stats.previous !== null && (
              <span className="vp-tools-tag">
                {stats.previous.days} days before: {stats.previous.sessions}{" "}
                {stats.previous.sessions === 1 ? "session" : "sessions"},{" "}
                {formatFocusDuration(stats.previous.activeMinutes * 60)} of focus
              </span>
            )}
          </div>

          <SectionHeading
            title="Logged sessions"
            explanation="Each session as recorded, newest last. Removing one only clears it from this visit."
          />
          <ul className="vp-tools-list">
            {sessions.map((session, index) => {
              const description = describeFocusSession(inputs[index]);
              return (
                <li key={session.id} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    {session.dateKey} · {description?.headline ?? FOCUS_MODE_LABELS[session.mode]}
                    {description?.bandLabel ? ` · ${description.bandLabel}` : ""}
                  </span>
                  {(description?.detailLines ?? []).map((line) => (
                    <span key={line} className="vp-tools-row__text">{line}</span>
                  ))}
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Remove focus session from ${session.dateKey}`}
                    onClick={() => setSessions(sessions.filter((item) => item.id !== session.id))}
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="vp-tools-actions">
            <button
              type="button"
              className="vp-tools-button"
              onClick={() => wave15Copy(
                [stats.headline, ...stats.detailLines, stats.disclaimer].join("\n"),
                "Focus summary copied as plain text.",
                setStatus,
              )}
            >
              Copy focus summary
            </button>
            <button
              type="button"
              className="vp-tools-button"
              onClick={() => { setSessions([]); setStatus("Logged sessions cleared from this visit."); }}
            >
              Clear logged sessions
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/** Binder panel: the goals tab, mounted only when visited. */
const GoalsPanel = memo(function GoalsPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--keep">
      <GoalsSessions documentText={props.documentText} docType={props.docType} />
      <FocusSection docType={props.docType} />
    </div>
  );
});
export default GoalsPanel;
