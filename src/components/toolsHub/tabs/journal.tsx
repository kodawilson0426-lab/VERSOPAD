/* ToolsHub binder tab: journal (family: journal). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { DREAM_DEPTH_DISCLAIMER, dreamDepth, dreamDepthText, profileDreamEntry } from "../../../journal/dreamDepth";
import type { DreamEntry } from "../../../journal/dreamDepth";
import { ENERGY_JOURNAL_DISCLAIMER, energyJournalDepth, energyJournalPromptForDate, energyJournalSparkline, energyJournalText } from "../../../journal/energyJournalDepth";
import type { EnergyJournalEntry } from "../../../journal/energyJournalDepth";
import { FOOD_DEPTH_DISCLAIMER, foodDepth, foodDepthText, foodPromptForDate } from "../../../journal/foodDepth";
import type { FoodEntry } from "../../../journal/foodDepth";
import { GOAL_DEPTH_DISCLAIMER, GOAL_HORIZONS, GOAL_HORIZON_LABELS, GOAL_SHAPE_LABELS, GOAL_STATUSES, GOAL_STATUS_LABELS, goalDepth, goalDepthText, profileGoalEntry } from "../../../journal/goalDepth";
import type { GoalEntry } from "../../../journal/goalDepth";
import { GRATITUDE_DEPTH_DISCLAIMER, GRATITUDE_METHOD_IDS, GRATITUDE_SHAPE_LABELS, gratitudeDepth, gratitudeDepthText, profileGratitudeEntry } from "../../../journal/gratitudeDepth";
import type { GratitudeEntry, GratitudeMarkSource } from "../../../journal/gratitudeDepth";
import { HOME_COMPANIES, HOME_COMPANY_LABELS, HOME_DEPTH_DISCLAIMER, HOME_RELATIONS, HOME_RELATION_LABELS, homeDepth, homeDepthText, homePromptForDate } from "../../../journal/homeDepth";
import type { HomeEntry } from "../../../journal/homeDepth";
import { listJournalMethods, templateTextForMethod } from "../../../journal/journalDepth";
import type { JournalDepth2Entry } from "../../../journal/journalDepth2";
import { LETTER_DEPTH_DISCLAIMER, LETTER_STATUSES, LETTER_STATUS_LABELS, letterDepth, profileLetterEntry } from "../../../journal/letterDepth";
import type { LetterEntry, LetterStatus } from "../../../journal/letterDepth";
import { MEMORY_DEPTH_DISCLAIMER, memoryDepth, profileMemoryEntry } from "../../../journal/memoryDepth";
import type { MemoryEntry } from "../../../journal/memoryDepth";
import { MOOD_ARC_DISCLAIMER, moodArc, moodArcSparkline, moodArcText } from "../../../journal/moodArc";
import { MOVEMENT_DEPTH_DISCLAIMER, movementDepth, movementDepthText, movementPromptForDate } from "../../../journal/movementDepth";
import type { MovementEntry } from "../../../journal/movementDepth";
import { PEOPLE_CONTACTS, PEOPLE_CONTACT_LABELS, PEOPLE_CONTEXTS, PEOPLE_CONTEXT_LABELS, PEOPLE_DEPTH_DISCLAIMER, PEOPLE_PRESENCES, PEOPLE_PRESENCE_LABELS, PEOPLE_RELATIONS, PEOPLE_RELATION_LABELS, peopleDepth, peopleDepthText, peoplePromptForDate } from "../../../journal/peopleDepth";
import type { PeopleDimensionTrace, PeopleEntry } from "../../../journal/peopleDepth";
import { PLACE_COMPANIES, PLACE_COMPANY_LABELS, PLACE_DEPTH_DISCLAIMER, PLACE_KINDS, PLACE_KIND_LABELS, PLACE_RELATIONS, PLACE_RELATION_LABELS, PLACE_SETTINGS, PLACE_SETTING_LABELS, placeDepth, placeDepthText, placePromptForDate } from "../../../journal/placeDepth";
import type { PlaceDimensionTrace, PlaceEntry } from "../../../journal/placeDepth";
import { JOURNAL_PROMPT_MODES, PROMPT_SKIP_COPY, anotherModePrompt, journalPromptModeInfo, modePromptForDate, promptForDate, promptModesWithin, searchModePrompts, suggestPromptMode } from "../../../journal/prompts";
import type { JournalModePrompt, JournalPromptDepth, JournalPromptMode, PromptCategory } from "../../../journal/prompts";
import { REFLECTION_DEPTH_DISCLAIMER, REFLECTION_SHAPE_LABELS, REFLECTION_WORD_CATEGORY_LABELS, REFLECTION_WORD_LISTS, profileReflectionText, reflectionPatterns, reflectionPatternsText, reflectionTagFor } from "../../../journal/reflectionDepth";
import type { ReflectionWordCategory } from "../../../journal/reflectionDepth";
import { RITUAL_ANCHORS, RITUAL_ANCHOR_LABELS, RITUAL_DEPTH_DISCLAIMER, RITUAL_PHASES, RITUAL_PHASE_LABELS, profileRitualEntry, ritualDepth, ritualDepthText } from "../../../journal/ritualDepth";
import type { RitualEntry } from "../../../journal/ritualDepth";
import { SEASON_DEPTH_DISCLAIMER, SEASON_KINDS, SEASON_KIND_LABELS, SEASON_PHASES, SEASON_PHASE_LABELS, seasonDepth, seasonDepthText } from "../../../journal/seasonDepth";
import type { SeasonEntry } from "../../../journal/seasonDepth";
import { SLEEP_DEPTH_DISCLAIMER, SLEEP_DREAMT_STATES, SLEEP_DREAMT_STATE_LABELS, SLEEP_DURATION_BAND_LABELS, sleepDepth, sleepDepthText, sleepPromptForDate } from "../../../journal/sleepDepth";
import type { SleepEntry } from "../../../journal/sleepDepth";
import { SOCIAL_DEPTH_DISCLAIMER, socialDepth, socialDepthText, socialPromptForDate } from "../../../journal/socialDepth";
import type { SocialEntry } from "../../../journal/socialDepth";
import { TIMELINE_DEPTH_DISCLAIMER, TIMELINE_KINDS, TIMELINE_KIND_LABELS, TIMELINE_SHAPE_LABELS, profileTimelineEntry, timelineDepth } from "../../../journal/timelineDepth";
import type { TimelineEntry } from "../../../journal/timelineDepth";
import { WEATHER_DEPTH_DISCLAIMER, WEATHER_SKIES, WEATHER_SKY_LABELS, weatherDepth, weatherDepthText, weatherPromptForDate } from "../../../journal/weatherDepth";
import type { WeatherEntry } from "../../../journal/weatherDepth";
import { WORK_DEPTH_DISCLAIMER, workDepth, workDepthText, workPromptForDate } from "../../../journal/workDepth";
import type { WorkEntry, WorkLabelTrace } from "../../../journal/workDepth";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { PercentBar, SectionHeading, StatCard, WAVE15_ROW_CAP, WAVE16_ROW_CAP, WAVE17_ROW_CAP, WAVE18_ROW_CAP, Wave17Chips, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, Wave19TextArea, Wave32Rows, copyText, formatNumber, localDateKey, percentText, snippetOf, wave15Copy, wave16Copy, wave17Share, wave17Words, wave18Num, wave18Toggle, wave19NumText } from "../shared";

/* ------------------------------------------------------------------ */
/* Journal prompts                                                     */
/* ------------------------------------------------------------------ */

function JournalPrompts(): JSX.Element {
  const methods = useMemo(listJournalMethods, []);
  const [methodId, setMethodId] = useState(methods[0]?.id ?? "");
  const [promptIndex, setPromptIndex] = useState(0);
  const [status, setStatus] = useState("");
  const method = methods.find((item) => item.id === methodId) ?? null;
  const prompt = method && method.prompts.length > 0
    ? method.prompts[promptIndex % method.prompts.length]
    : null;

  const copyWithStatus = (text: string, done: string) => {
    void copyText(text).then((ok) =>
      setStatus(ok ? done : "Copy did not work on this device. You can still read and type it from here."));
  };

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Pick a journaling method"
        explanation="Each method is a different way to sit down and write. Pick the one that fits today."
      />
      <div className="vp-tools-choices" role="group" aria-label="Journaling methods">
        {methods.map((item) => (
          <button
            key={item.id}
            type="button"
            className="vp-tools-choice"
            aria-pressed={methodId === item.id}
            onClick={() => { setMethodId(item.id); setPromptIndex(0); setStatus(""); }}
          >
            <span className="vp-tools-choice__name">{item.name}</span>
            <span className="vp-tools-choice__text">{item.summary}</span>
          </button>
        ))}
      </div>

      {method && (
        <>
          <div className="vp-tools-card">
            <h4 className="vp-tools-card__title">{method.name}</h4>
            <p className="vp-tools-card__text">{method.tradition}</p>
            {method.sessionMinutes && (
              <p className="vp-tools-card__text">
                A sitting is usually {method.sessionMinutes.min}–{method.sessionMinutes.max} minutes.
              </p>
            )}
            <p className="vp-tools-card__text"><strong>How it works:</strong></p>
            <ol className="vp-tools-steps">
              {method.howItWorks.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="vp-tools-card__text">{method.evidenceNote}</p>
          </div>

          <SectionHeading
            title="A prompt to write from"
            explanation="Read it, then write without stopping to fix anything. Copy it to paste at the top of an entry."
          />
          {prompt ? (
            <div className="vp-tools-card">
              <p className="vp-tools-prompt">{prompt.text}</p>
              <p className="vp-tools-card__text">
                Prompt {(promptIndex % method.prompts.length) + 1} of {method.prompts.length} for {method.name}.
              </p>
              <div className="vp-tools-actions">
                <button
                  type="button"
                  className="vp-tools-button"
                  onClick={() => copyWithStatus(prompt.text, "Prompt copied. Paste it into your journal entry.")}
                >
                  Copy this prompt
                </button>
                <button
                  type="button"
                  className="vp-tools-button"
                  onClick={() => setPromptIndex((value) => value + 1)}
                >
                  Next prompt
                </button>
              </div>
            </div>
          ) : (
            <p className="vp-tools-note">This method has no prompts; use its headings below.</p>
          )}

          <SectionHeading
            title="Headings for this method"
            explanation="Copy these headings into a new entry and write under each one."
          />
          <ul className="vp-tools-list">
            {method.template.map((section) => (
              <li key={section.heading} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">{section.heading}</span>
                  <span className="vp-tools-row__text">{section.hint}</span>
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => {
              const template = templateTextForMethod(method.id);
              if (template) {
                copyWithStatus(template, "Headings copied. Paste them into a new journal entry.");
              } else {
                setStatus("Those headings are not available in this build.");
              }
            }}
          >
            Copy all headings
          </button>
          {status !== "" && (
            <p className="vp-tools-status" role="status">{status}</p>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Journal mode prompts (wave 11 lane 1)                               */
/* ------------------------------------------------------------------ */

/**
 * Journal mode prompts (src/journal/prompts.ts): the writer picks
 * the kind of sitting they want — morning set-up, two minutes, a
 * letter — and gets that mode's prompt for today, an optional
 * starter line to copy and continue, and another prompt on request
 * without repeats until the mode's bank is exhausted. Rotation is
 * a pure function of the date: no streak, no backlog, no score,
 * and skipping changes nothing (PROMPT_SKIP_COPY says so on the
 * card). The reflection prompt of the day and a word search over
 * every mode's prompts sit below. Nothing here writes to the
 * document; copying reports back whether it worked.
 */

const PROMPT_DEPTH_LABELS: Record<JournalPromptDepth, string> = {
  light: "Light — easy to start",
  medium: "Medium — a little digging",
  deep: "Deep — take your time",
};

const REFLECTION_CATEGORY_LABELS: Record<PromptCategory, string> = {
  today: "Today",
  gratitude: "Gratitude",
  craft: "Writing craft",
  "hard-days": "Hard days",
  future: "Future",
  memory: "Memory",
};

const PROMPT_TIME_CHOICES: readonly {
  minutes: number | null;
  name: string;
  explanation: string;
}[] = [
  { minutes: null, name: "Any amount of time", explanation: "Show every kind of sitting." },
  { minutes: 2, name: "About 2 minutes", explanation: "Only sittings that can start and finish in about two minutes." },
  { minutes: 5, name: "About 5 minutes", explanation: "Sittings whose shortest comfortable length fits five minutes." },
  { minutes: 10, name: "About 10 minutes", explanation: "Sittings whose shortest comfortable length fits ten minutes." },
  { minutes: 15, name: "15 minutes or more", explanation: "Room for the longer, deeper sittings too." },
];

function JournalModePrompts(): JSX.Element {
  const now = useMemo(() => new Date(), []);
  const dateKey = useMemo(() => localDateKey(now), [now]);
  const suggestedMode = useMemo(
    () => suggestPromptMode(now.getHours()),
    [now],
  );
  const [mode, setMode] = useState<JournalPromptMode>(suggestedMode);
  const [prompt, setPrompt] = useState<JournalModePrompt>(
    () => modePromptForDate(suggestedMode, dateKey),
  );
  const [shownIds, setShownIds] = useState<readonly string[]>(
    () => [modePromptForDate(suggestedMode, dateKey).id],
  );
  const [freshRound, setFreshRound] = useState(false);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const modeInfo = journalPromptModeInfo(mode);
  const visibleModes = minutes === null
    ? JOURNAL_PROMPT_MODES
    : promptModesWithin(minutes);
  const reflection = useMemo(() => promptForDate(dateKey), [dateKey]);
  const searchHits = useMemo(
    () => (search.trim() === "" ? [] : searchModePrompts(search).slice(0, 12)),
    [search],
  );

  const copyWithStatus = (text: string, done: string) => {
    void copyText(text).then((ok) =>
      setStatus(ok
        ? done
        : `Copy did not work on this device. Here it is to type: ${text}`));
  };

  const chooseMode = (next: JournalPromptMode) => {
    const todays = modePromptForDate(next, dateKey);
    setMode(next);
    setPrompt(todays);
    setShownIds([todays.id]);
    setFreshRound(false);
    setStatus("");
  };

  const usePrompt = (next: JournalModePrompt) => {
    setMode(next.mode);
    setPrompt(next);
    setShownIds((shown) =>
      shown.includes(next.id) ? shown : [...shown, next.id]);
    setFreshRound(false);
    setStatus("");
  };

  const another = () => {
    const next = anotherModePrompt(mode, dateKey, shownIds);
    setPrompt(next.prompt);
    setFreshRound(next.freshRound);
    setShownIds(next.freshRound ? [next.prompt.id] : [...shownIds, next.prompt.id]);
    setStatus("");
  };

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="A prompt for the sitting you want"
        explanation={
          "Pick the kind of sitting — morning, two minutes, a letter — " +
          "and get today's prompt for it, with a starter line you can " +
          "copy and continue. Prompts rotate by date, so time away " +
          "creates no backlog and there is no streak to keep."
        }
      />

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-prompt-time-label">
          Time you have
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-prompt-time-label"
        >
          {PROMPT_TIME_CHOICES.map((choice) => (
            <button
              key={choice.name}
              type="button"
              className="vp-tools-choice"
              aria-pressed={minutes === choice.minutes}
              onClick={() => setMinutes(choice.minutes)}
            >
              <span className="vp-tools-choice__name">{choice.name}</span>
              <span className="vp-tools-choice__text">{choice.explanation}</span>
            </button>
          ))}
        </div>
        <p className="vp-tools-note">
          A shorter sitting is never a lesser one. The minutes on each
          kind of sitting are a comfortable range, not a requirement.
        </p>
      </div>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-prompt-mode-label">
          Kind of sitting
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-prompt-mode-label"
        >
          {visibleModes.map((info) => (
            <button
              key={info.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={mode === info.id}
              onClick={() => chooseMode(info.id)}
            >
              <span className="vp-tools-choice__name">
                {info.label}
                {info.id === suggestedMode ? " — suggested for this time of day" : ""}
              </span>
              <span className="vp-tools-choice__text">
                {info.blurb} {PROMPT_DEPTH_LABELS[info.depth]}. Usually{" "}
                {info.minutes.min}–{info.minutes.max} minutes.
              </span>
            </button>
          ))}
        </div>
        {visibleModes.length === 0 && (
          <p className="vp-tools-note">
            No sitting fits that time on paper — pick “Any amount of
            time” and write for as long as you actually have.
          </p>
        )}
      </div>

      <div className="vp-tools-card">
        <h4 className="vp-tools-card__title">
          {modeInfo.label} prompt
          {prompt.id === modePromptForDate(mode, dateKey).id
            ? " for today"
            : ""}
        </h4>
        <p className="vp-tools-prompt">{prompt.text}</p>
        <p className="vp-tools-card__text">
          <strong>Starter line, if the page feels blank:</strong>{" "}
          <span className="vp-tools-starter">{prompt.starter}</span>
        </p>
        <p className="vp-tools-card__text">
          {PROMPT_DEPTH_LABELS[modeInfo.depth]} · usually{" "}
          {modeInfo.minutes.min}–{modeInfo.minutes.max} minutes, and
          stopping sooner is a complete sitting.
        </p>
        {freshRound && (
          <p className="vp-tools-card__text">
            You have seen every {modeInfo.label.toLowerCase()} prompt,
            so this starts a fresh round. Nothing resets and nothing
            is lost.
          </p>
        )}
        <div className="vp-tools-actions">
          <button
            type="button"
            className="vp-tools-button"
            onClick={() => copyWithStatus(
              prompt.text,
              "Prompt copied. Paste it at the top of your entry.",
            )}
          >
            Copy this prompt
          </button>
          <button
            type="button"
            className="vp-tools-button"
            onClick={() => copyWithStatus(
              `${prompt.text}\n\n${prompt.starter}`,
              "Prompt and starter line copied. Paste them into your entry and keep writing.",
            )}
          >
            Copy prompt with starter line
          </button>
          <button
            type="button"
            className="vp-tools-button"
            onClick={another}
          >
            Another {modeInfo.label.toLowerCase()} prompt
          </button>
        </div>
        <p className="vp-tools-note">{PROMPT_SKIP_COPY}</p>
      </div>

      <SectionHeading
        title="Reflection prompt for today"
        explanation={
          "One prompt a day from the reflection bank — today, gratitude, " +
          "craft, hard days, future, and memory taking turns. The same " +
          "prompt all day, on every device, with nothing to catch up on."
        }
      />
      <div className="vp-tools-card">
        <h4 className="vp-tools-card__title">
          {REFLECTION_CATEGORY_LABELS[reflection.category]}
        </h4>
        <p className="vp-tools-prompt">{reflection.text}</p>
        <div className="vp-tools-actions">
          <button
            type="button"
            className="vp-tools-button"
            onClick={() => copyWithStatus(
              reflection.text,
              "Reflection prompt copied. Paste it at the top of your entry.",
            )}
          >
            Copy reflection prompt
          </button>
        </div>
      </div>

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-prompt-search">
          Search all sitting prompts by word
        </label>
        <input
          id="vp-tools-prompt-search"
          className="vp-tools-input"
          type="search"
          value={search}
          placeholder="For example “letter”, “rest”, or “memory”"
          autoComplete="off"
          onChange={(event) => setSearch(event.target.value)}
        />
        <p className="vp-tools-note">
          Every word you type must appear in the prompt, its starter
          line, or its kind of sitting.
        </p>
      </div>
      {search.trim() !== "" && (
        searchHits.length === 0 ? (
          <p className="vp-tools-note">
            No sitting prompt contains all of those words. Try one
            plainer word.
          </p>
        ) : (
          <ul className="vp-tools-list">
            {searchHits.map((hit) => (
              <li key={hit.id} className="vp-tools-card">
                <h4 className="vp-tools-card__title">
                  {journalPromptModeInfo(hit.mode).label}
                </h4>
                <p className="vp-tools-prompt">{hit.text}</p>
                <p className="vp-tools-card__text">
                  Starter line: <span className="vp-tools-starter">{hit.starter}</span>
                </p>
                <div className="vp-tools-actions">
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Use this ${journalPromptModeInfo(hit.mode).label} prompt: ${hit.text}`}
                    onClick={() => usePrompt(hit)}
                  >
                    Use this prompt
                  </button>
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Copy this prompt: ${hit.text}`}
                    onClick={() => copyWithStatus(
                      hit.text,
                      "Prompt copied. Paste it at the top of your entry.",
                    )}
                  >
                    Copy prompt
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      )}
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
    </div>
  );
}

/* ---------------- Mood arc (Journal prompts tab) ------------------- */

/**
 * Mood arc (src/journal/moodArc.ts): the writer's own mood and
 * energy marks laid out in date order — segments split by long
 * tagging gaps, word traces, transitions, and the path of their
 * own 1–5 energy marks. This sheet receives no journal entries,
 * so, like the snapshot diff, the writer types or pastes their
 * tagged marks here; entry text is never read, no feeling is
 * inferred from words, mood words are never turned into numbers,
 * and nothing typed here is saved. Lines that cannot be read are
 * listed back rather than silently dropped.
 */

const MOOD_POINT_PAGE = 30;

const MOOD_EXAMPLE_MARKS = [
  "2026-12-01 mood: calm, focused; energy: 3",
  "2026-12-02 mood: tired; energy: 2",
  "2026-12-03 mood: calm; energy: 4",
  "2026-12-20 mood: restless, hopeful; energy: 4",
  "2026-12-21 mood: hopeful; energy: 5",
].join("\n");

const MOOD_GAP_CHOICES: readonly {
  days: number; name: string; explanation: string;
}[] = [
  { days: 7, name: "Split after 7 quiet days", explanation: "A week with no tagged mark starts a new segment." },
  { days: 14, name: "Split after 14 quiet days", explanation: "Two weeks with no tagged mark starts a new segment. The usual reading." },
  { days: 30, name: "Split after 30 quiet days", explanation: "Only a month or more with no tagged mark starts a new segment." },
];

interface ParsedMoodMarks {
  entries: JournalDepth2Entry[];
  unreadLines: string[];
}

function parseMoodMarks(text: string): ParsedMoodMarks {
  const entries: JournalDepth2Entry[] = [];
  const unreadLines: string[] = [];
  text.split(/\r\n|\r|\n/).forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (line === "") return;
    const dated = /^(\d{4})-(\d{2})-(\d{2})\b(.*)$/.exec(line);
    if (dated === null) {
      unreadLines.push(line);
      return;
    }
    const year = Number(dated[1]);
    const month = Number(dated[2]);
    const day = Number(dated[3]);
    const createdAt = Date.UTC(year, month - 1, day, 12);
    const check = new Date(createdAt);
    if (
      check.getUTCFullYear() !== year
      || check.getUTCMonth() !== month - 1
      || check.getUTCDate() !== day
    ) {
      unreadLines.push(line);
      return;
    }
    const rest = dated[4];
    const tags: string[] = [];
    const moodMatch = /mood\s*[:=]\s*([^;]*?)(?=\benergy\s*[:=]|;|$)/i
      .exec(rest);
    if (moodMatch !== null) {
      for (const word of moodMatch[1].split(",")) {
        const trimmed = word.trim();
        if (trimmed !== "") tags.push(`mood:${trimmed}`);
      }
    }
    const energyMatch = /energy\s*[:=]\s*([^;,]*)/i.exec(rest);
    if (energyMatch !== null && energyMatch[1].trim() !== "") {
      tags.push(`energy:${energyMatch[1].trim()}`);
    }
    if (tags.length === 0) {
      unreadLines.push(line);
      return;
    }
    entries.push({
      id: `typed-mark-${index + 1}`,
      title: "",
      createdAt,
      updatedAt: createdAt,
      tags,
    });
  });
  return { entries, unreadLines };
}

function MoodArcSection(): JSX.Element {
  const [marksText, setMarksText] = useState("");
  const [gapDays, setGapDays] = useState(14);
  const [pointCap, setPointCap] = useState(MOOD_POINT_PAGE);
  const [status, setStatus] = useState("");

  const parsed = useMemo(() => parseMoodMarks(marksText), [marksText]);
  const arc = useMemo(
    () => (parsed.entries.length === 0
      ? null
      : moodArc(parsed.entries, {
          gapDays,
          // Typed dates are read as written, in UTC, so the arc
          // shows the days the writer typed in every time zone.
          timeZone: "UTC",
          today: new Date().toISOString().slice(0, 10),
        })),
    [parsed.entries, gapDays],
  );
  const sparkline = arc !== null ? moodArcSparkline(arc) : "";
  const shownPoints = arc !== null ? arc.points.slice(0, pointCap) : [];

  const pasteMarks = () => {
    if (!navigator.clipboard?.readText) {
      setStatus(
        "Pasting from the clipboard is not available here. Tap the marks box and paste into it instead.",
      );
      return;
    }
    void navigator.clipboard.readText().then(
      (text) => {
        if (text === "") {
          setStatus("The clipboard was empty, so nothing was pasted.");
        } else {
          setMarksText(text);
          setPointCap(MOOD_POINT_PAGE);
          setStatus("Marks pasted. The arc below reads only the dated mood and energy tags in them.");
        }
      },
      () => setStatus(
        "Clipboard paste was not allowed. Tap the marks box and paste into it instead.",
      ),
    );
  };

  const copyArc = () => {
    if (arc === null) return;
    void copyText(moodArcText(arc)).then((ok) =>
      setStatus(ok
        ? "Mood arc copied as plain text, disclaimer first."
        : "Copy did not work on this device. The arc is on this card to read."));
  };

  return (
    <div className="vp-tools-stack vp-tools-wave13-section">
      <SectionHeading
        title="Mood arc: your tagged marks in date order"
        explanation={
          "This sheet does not receive your journal entries, so " +
          "type or paste the mood and energy marks you tagged " +
          "yourself — one dated line each — and they are arranged " +
          "in date order. Nothing here is saved, and no entry text " +
          "is ever read."
        }
      />
      <p className="vp-tools-note">{MOOD_ARC_DISCLAIMER}</p>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-mood-marks">
          Your dated mood and energy marks, one per line
        </label>
        <textarea
          id="vp-tools-mood-marks"
          className="vp-tools-input vp-tools-textarea"
          value={marksText}
          placeholder={
            "2026-12-01 mood: calm, focused; energy: 3\n" +
            "2026-12-02 mood: tired; energy: 2"
          }
          aria-describedby="vp-tools-mood-marks-note"
          onChange={(event) => {
            setMarksText(event.target.value);
            setPointCap(MOOD_POINT_PAGE);
          }}
        />
        <p className="vp-tools-note" id="vp-tools-mood-marks-note">
          Format: a date (year-month-day), then “mood:” with your own
          words separated by commas, and “energy:” with your own word
          or a 1–5 mark, separated by a semicolon. Either tag can
          stand alone. Mood words stay words — they are never turned
          into numbers — and energy words are never converted to
          ratings.
        </p>
      </div>
      <div className="vp-tools-actions">
        <button
          type="button"
          className="vp-tools-button"
          onClick={pasteMarks}
        >
          Paste marks from clipboard
        </button>
        <button
          type="button"
          className="vp-tools-button"
          onClick={() => {
            setMarksText(MOOD_EXAMPLE_MARKS);
            setPointCap(MOOD_POINT_PAGE);
            setStatus(
              "Example marks filled in to show the shape — these are not your marks. Replace them with your own dated tags.",
            );
          }}
        >
          Fill with example marks
        </button>
        {marksText !== "" && (
          <button
            type="button"
            className="vp-tools-button"
            onClick={() => {
              setMarksText("");
              setStatus("Marks cleared. Nothing was saved.");
            }}
          >
            Clear marks
          </button>
        )}
      </div>

      {parsed.unreadLines.length > 0 && (
        <div className="vp-tools-card">
          <p className="vp-tools-card__text">
            <strong>
              {parsed.unreadLines.length} line
              {parsed.unreadLines.length === 1 ? "" : "s"} could not be
              read
            </strong>{" "}
            and {parsed.unreadLines.length === 1 ? "was" : "were"} left
            out of the arc. Each line needs a real date first, then a
            “mood:” or “energy:” tag:
          </p>
          <ul className="vp-tools-list">
            {parsed.unreadLines.slice(0, 8).map((line, index) => (
              <li key={index} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__text">
                    “{snippetOf(line, 100)}”
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {parsed.unreadLines.length > 8 && (
            <p className="vp-tools-note">
              And {parsed.unreadLines.length - 8} more unread lines.
            </p>
          )}
        </div>
      )}

      {arc === null ? (
        <p className="vp-tools-note">
          No dated marks yet, so there is no arc to draw. A gap in an
          arc only ever means no tagged mark falls there — untagged
          days say nothing either way.
        </p>
      ) : (
        <>
          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-mood-gap-label">
              When does a quiet stretch split the arc?
            </span>
            <div
              className="vp-tools-choices"
              role="group"
              aria-labelledby="vp-tools-mood-gap-label"
            >
              {MOOD_GAP_CHOICES.map((option) => (
                <button
                  key={option.days}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={gapDays === option.days}
                  onClick={() => setGapDays(option.days)}
                >
                  <span className="vp-tools-choice__name">{option.name}</span>
                  <span className="vp-tools-choice__text">
                    {option.explanation}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="vp-tools-prompt">{arc.label}</p>
          <div className="vp-tools-stats">
            <StatCard
              name="Tagged marks shown"
              value={String(arc.points.length)}
              explanation={`${arc.moodTaggedPoints} with mood words, ${arc.energyTaggedPoints} with energy, across ${arc.taggedDays} tagged day${arc.taggedDays === 1 ? "" : "s"}${arc.spanDays !== null ? ` spanning ${arc.spanDays} days` : ""}.`}
            />
            <StatCard
              name="Segments"
              value={String(arc.segments.length)}
              explanation={`Stretches of tagging split by more than ${arc.gapThresholdDays} days with no tagged mark.`}
            />
            <StatCard
              name="Mood words used"
              value={String(arc.wordTraces.length)}
              explanation="Your own words, counted as tagged. They are never scored or ranked as better or worse."
            />
            <StatCard
              name="Energy marks"
              value={
                arc.energy === null
                  ? "none rated"
                  : `${arc.energy.first.rating}/5 to ${arc.energy.last.rating}/5`
              }
              explanation={
                arc.energy === null
                  ? "No numeric 1–5 energy marks were typed, so no energy path is drawn."
                  : `${arc.energy.count} rated marks on your own 1–5 scale; higher and lower mean only the number you chose.`
              }
            />
          </div>
          {(arc.futureExcluded > 0 || arc.invalidTagCount > 0
            || arc.truncatedPoints > 0) && (
            <p className="vp-tools-note">
              {arc.futureExcluded > 0
                ? `${arc.futureExcluded} mark${arc.futureExcluded === 1 ? "" : "s"} dated after today ${arc.futureExcluded === 1 ? "was" : "were"} left out. `
                : ""}
              {arc.invalidTagCount > 0
                ? `${arc.invalidTagCount} tag${arc.invalidTagCount === 1 ? "" : "s"} could not be used as typed. `
                : ""}
              {arc.truncatedPoints > 0
                ? `${arc.truncatedPoints} earlier marks were dropped by the safety cap; the most recent are shown.`
                : ""}
            </p>
          )}

          {sparkline !== "" && (
            <div className="vp-tools-card">
              <p className="vp-tools-sparkline" aria-hidden={true}>
                {sparkline}
              </p>
              <p className="vp-tools-card__text">
                One block per rated energy mark, in date order: low
                blocks are low numbers on your 1–5 scale, tall blocks
                are high numbers, and ┆ marks a tagging gap. The
                space between blocks is not data — the dated list
                below says the same thing in words.
              </p>
            </div>
          )}

          <SectionHeading
            title="Your marks, oldest first"
            explanation="Each dated mark as typed, with tagging gaps stated between segments."
          />
          <ul className="vp-tools-list">
            {shownPoints.map((point, index) => (
              <li
                key={point.entryId}
                className="vp-tools-row vp-tools-row--stack"
              >
                {index > 0
                  && point.segmentIndex
                    !== shownPoints[index - 1].segmentIndex && (
                  <span className="vp-tools-row__text">
                    — {point.daysSincePreviousPoint} days with no tagged
                    mark —
                  </span>
                )}
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {point.dateKey}
                    {point.moods.length > 0
                      ? ` — ${point.moods.join(", ")}`
                      : ""}
                  </span>
                  <span className="vp-tools-row__text">
                    {point.energyLabel !== null
                      ? `Energy word: ${point.energyLabel}. `
                      : ""}
                    {point.energyRating !== null
                      ? `Energy mark: ${point.energyRating}/5. `
                      : ""}
                    {point.daysSincePreviousPoint !== null
                      && point.daysSincePreviousPoint > 0
                      ? `${point.daysSincePreviousPoint} day${point.daysSincePreviousPoint === 1 ? "" : "s"} after the previous mark.`
                      : ""}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {arc.points.length > shownPoints.length && (
            <button
              type="button"
              className="vp-tools-button vp-tools-button--wide"
              onClick={() => setPointCap((cap) => cap + MOOD_POINT_PAGE)}
            >
              Show more marks ({arc.points.length - shownPoints.length} more)
            </button>
          )}

          {arc.segments.length > 0 && (
            <>
              <SectionHeading
                title="Segments of tagging"
                explanation="Each stretch between long quiet gaps, with the mood words used inside it."
              />
              <ul className="vp-tools-list">
                {arc.segments.map((segment) => (
                  <li key={segment.index} className="vp-tools-card">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {segment.start}
                        {segment.end !== segment.start
                          ? ` to ${segment.end}`
                          : ""}{" "}
                        — {segment.pointCount} mark
                        {segment.pointCount === 1 ? "" : "s"}
                      </span>
                      <span className="vp-tools-row__text">
                        {segment.moods.length > 0
                          ? `Mood words: ${segment.moods
                              .map((mood) => `${mood.label} (${mood.count})`)
                              .join(", ")}. `
                          : "No mood words in this segment. "}
                        {segment.openingMoods.length > 0
                          ? `Opens with ${segment.openingMoods.join(", ")}, closes with ${segment.closingMoods.join(", ")}. `
                          : ""}
                        {segment.energyRating !== null
                          ? `Energy marks average ${segment.energyRating.mean}/5 (lowest ${segment.energyRating.min}, highest ${segment.energyRating.max}).`
                          : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {arc.wordTraces.length > 0 && (
            <>
              <SectionHeading
                title="Each mood word's trace"
                explanation="Where each of your words appears, runs, and returns. Counts of tagging, nothing more."
              />
              <ul className="vp-tools-list">
                {arc.wordTraces.slice(0, 12).map((trace) => (
                  <li key={trace.label} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        “{trace.label}” — on {trace.pointCount} mark
                        {trace.pointCount === 1 ? "" : "s"} (
                        {percentText(trace.share)} of mood-tagged marks)
                      </span>
                      <span className="vp-tools-row__text">
                        First {trace.firstSeen}, last {trace.lastSeen};
                        longest run {trace.longestRunPoints} mark
                        {trace.longestRunPoints === 1 ? "" : "s"} in a
                        row; returned {trace.returns} time
                        {trace.returns === 1 ? "" : "s"} after a mark
                        without it
                        {trace.longestAbsenceDays !== null
                          ? `; longest absence ${trace.longestAbsenceDays} days`
                          : ""}
                        .
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              {arc.wordTraces.length > 12 && (
                <p className="vp-tools-note">
                  {arc.wordTraces.length - 12} more mood words are not
                  listed; the copied arc carries every mark.
                </p>
              )}
            </>
          )}

          {arc.transitions.length > 0 && (
            <>
              <SectionHeading
                title="How the words change between marks"
                explanation="Added, kept, and no longer tagged, step by step. No judgement is attached to any direction."
              />
              <ul className="vp-tools-list">
                {arc.transitions.slice(0, 12).map((transition) => (
                  <li
                    key={`${transition.fromEntryId}-${transition.toEntryId}`}
                    className="vp-tools-row"
                  >
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {transition.fromDate} to {transition.toDate} (
                        {transition.daysBetween} day
                        {transition.daysBetween === 1 ? "" : "s"}
                        {transition.crossesGap
                          ? ", across a tagging gap"
                          : ""}
                        )
                      </span>
                      <span className="vp-tools-row__text">
                        {transition.added.length > 0
                          ? `Added: ${transition.added.join(", ")}. `
                          : ""}
                        {transition.kept.length > 0
                          ? `Kept: ${transition.kept.join(", ")}. `
                          : ""}
                        {transition.removed.length > 0
                          ? `No longer tagged: ${transition.removed.join(", ")}.`
                          : ""}
                        {transition.added.length === 0
                          && transition.removed.length === 0
                          ? "Same mood words on both marks."
                          : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              {arc.transitions.length > 12 && (
                <p className="vp-tools-note">
                  Showing the first 12 of {arc.transitions.length}{" "}
                  steps; {arc.unchangedTransitions} kept the same words
                  and {arc.changedTransitions} changed.
                </p>
              )}
            </>
          )}

          {arc.energy !== null && (
            <>
              <SectionHeading
                title="Your energy marks' path"
                explanation="Described in your own 1–5 scale only: higher and lower mean the number you chose, never better or worse."
              />
              <div className="vp-tools-stats">
                <StatCard
                  name="First to last"
                  value={`${arc.energy.first.rating}/5 → ${arc.energy.last.rating}/5`}
                  explanation={`${arc.energy.first.dateKey} to ${arc.energy.last.dateKey}; average mark ${arc.energy.mean}/5.`}
                />
                <StatCard
                  name="Rises, falls, steady"
                  value={`${arc.energy.rises} up · ${arc.energy.falls} down · ${arc.energy.flats} steady`}
                  explanation={`${arc.energy.turningPoints} direction change${arc.energy.turningPoints === 1 ? "" : "s"} along the rated marks.`}
                />
                {arc.energy.largestRise !== null && (
                  <StatCard
                    name="Largest rise"
                    value={`${arc.energy.largestRise.fromRating}/5 → ${arc.energy.largestRise.toRating}/5`}
                    explanation={`${arc.energy.largestRise.fromDate} to ${arc.energy.largestRise.toDate}, ${arc.energy.largestRise.daysBetween} days apart.`}
                  />
                )}
                {arc.energy.largestFall !== null && (
                  <StatCard
                    name="Largest fall"
                    value={`${arc.energy.largestFall.fromRating}/5 → ${arc.energy.largestFall.toRating}/5`}
                    explanation={`${arc.energy.largestFall.fromDate} to ${arc.energy.largestFall.toDate}, ${arc.energy.largestFall.daysBetween} days apart.`}
                  />
                )}
              </div>
            </>
          )}

          {arc.observations.length > 0 && (
            <>
              <SectionHeading
                title="Plain observations"
                explanation="Descriptive sentences about the marks as tagged. No causes, no verdicts, and small samples are described as small."
              />
              <ul className="vp-tools-list">
                {arc.observations.map((observation, index) => (
                  <li key={index} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__text">
                        {observation}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={copyArc}
          >
            Copy mood arc as plain text
          </button>
        </>
      )}
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
    </div>
  );
}

/* ---------------- Reflection patterns (reflectionDepth) ---------------- */

interface PastedReflectionEntry {
  id: string;
  dateKey: string;
  text: string;
  focus: string;
}

function ReflectionSection(props: { documentText: string }): JSX.Element {
  const [pasted, setPasted] = useState<PastedReflectionEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [text, setText] = useState("");
  const [focus, setFocus] = useState("");
  const [status, setStatus] = useState("");

  const profile = useMemo(
    () => profileReflectionText(props.documentText),
    [props.documentText],
  );
  const patterns = useMemo(
    () => reflectionPatterns(
      pasted.map((entry) => {
        const at = new Date(`${entry.dateKey}T12:00:00`).getTime();
        const tag = entry.focus.trim() !== ""
          ? reflectionTagFor(entry.focus.trim())
          : null;
        return {
          id: entry.id,
          title: "",
          bodyText: entry.text,
          createdAt: at,
          updatedAt: at,
          tags: tag ? [tag] : [],
        };
      }),
      { today: localDateKey(new Date()) },
    ),
    [pasted],
  );

  const addEntry = () => {
    if (text.trim() === "") {
      setStatus("Paste an entry's text first. It stays in this visit only and is not saved.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so the months line up honestly.");
      return;
    }
    setPasted((entries) => [
      ...entries,
      { id: `pasted-${entries.length + 1}-${date}`, dateKey: date, text, focus },
    ]);
    setText("");
    setStatus(`Entry from ${date} added for this visit. Patterns below now count it.`);
  };

  const categoryRows = (
    Object.keys(REFLECTION_WORD_CATEGORY_LABELS) as ReflectionWordCategory[]
  ).map((category) => ({
    category,
    label: REFLECTION_WORD_CATEGORY_LABELS[category],
    count: profile.categoryCounts[category],
    per100: profile.categoryPer100Words[category],
    words: REFLECTION_WORD_LISTS[category],
  }));

  return (
    <section
      className="vp-tools-stack vp-tools-wave15-section"
      aria-label="Reflection patterns"
    >
      <SectionHeading
        title="Reflection patterns: how entries are shaped"
        explanation="Length, structure, questions you ask on the page, and counts of small listed word families — pronouns, time words, connectives. There is no depth score and no feeling inferred: a longer entry or more questions is a count, not a verdict. This sheet receives no journal entries, so it reads this piece, plus any earlier entries you paste below for this visit only."
      />
      <p className="vp-tools-note">{REFLECTION_DEPTH_DISCLAIMER}</p>

      <SectionHeading
        title="This piece"
        explanation="The current document read as one entry: its shape and listed words."
      />
      {profile.words === 0 ? (
        <p className="vp-tools-note">No words yet. As the entry grows, its shape will be counted here.</p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Words"
              value={String(profile.words)}
              explanation={`${profile.paragraphs} ${profile.paragraphs === 1 ? "paragraph" : "paragraphs"}, ${profile.nonEmptyLines} written lines, ${profile.listLines} list lines, ${profile.headingLines} heading lines.`}
            />
            <StatCard
              name="Sentences"
              value={String(profile.sentences)}
              explanation={`About ${formatNumber(profile.averageSentenceWords)} words a sentence; longest ${profile.longestSentenceWords} words.`}
            />
            <StatCard
              name="Questions on the page"
              value={String(profile.questions)}
              explanation={`${profile.questionMarks} question marks; ${profile.exclamations} exclamation sentences beside them.`}
            />
            <StatCard
              name="Shape"
              value={profile.shapes.length > 0
                ? profile.shapes.map((shape) => REFLECTION_SHAPE_LABELS[shape]).join(" · ")
                : "Plain paragraphs"}
              explanation="Structural shapes that apply; several can apply at once, and none ranks above another."
            />
          </div>
          <ul className="vp-tools-list">
            {categoryRows.map((row) => (
              <li key={row.category} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {row.label} — {row.count} ({formatNumber(row.per100)} per 100 words)
                </span>
                <span className="vp-tools-row__text">
                  Counted words: {row.words.join(", ")}. The list is the whole
                  claim — these counts are never converted into a feeling or a state.
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <SectionHeading
        title="Patterns across entries you paste"
        explanation="Paste earlier entries with their dates to see length, questions, tagged focuses, and recurring questions over time. Pasted entries live in this visit only and are not saved; private entries are never read here."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-reflection-date">
          Day that entry was written
        </label>
        <input
          id="vp-tools-reflection-date"
          className="vp-tools-input"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-reflection-focus">
          Focus you tagged it with (optional, your word)
        </label>
        <input
          id="vp-tools-reflection-focus"
          className="vp-tools-input"
          type="text"
          value={focus}
          placeholder="For example “work”, “family”, “the song”"
          autoComplete="off"
          onChange={(event) => setFocus(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-reflection-text">
          Entry text
        </label>
        <textarea
          id="vp-tools-reflection-text"
          className="vp-tools-input vp-tools-textarea"
          value={text}
          placeholder="Paste one earlier entry here"
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addEntry}
      >
        Add this entry for this visit
      </button>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      {pasted.length === 0 ? (
        <p className="vp-tools-note">
          No pasted entries yet, so there is no over-time pattern to describe.
          A handful of entries will be described as a handful, not dressed up
          as a pattern.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">{patterns.label}</p>
          <div className="vp-tools-stats">
            <StatCard
              name="Counted entries"
              value={String(patterns.countedEntries)}
              explanation={`${patterns.totalWords} words in total; mean ${formatNumber(patterns.meanWords)} words an entry, median ${formatNumber(patterns.medianWords)}.`}
            />
            <StatCard
              name="Questions"
              value={String(patterns.totalQuestions)}
              explanation={`In ${patterns.entriesWithQuestion} of ${patterns.countedEntries} counted entries (${percentText(patterns.questionEntryShare)}).`}
            />
            <StatCard
              name="Focus-tagged entries"
              value={String(patterns.focusTaggedEntries)}
              explanation={`${patterns.focusUntaggedEntries} counted entries carry no focus tag, which says nothing either way.`}
            />
            <StatCard
              name="Months covered"
              value={String(patterns.periods.length)}
              explanation={patterns.from && patterns.to
                ? `From ${patterns.from} to ${patterns.to}, empty months included.`
                : "No dated range yet."}
            />
          </div>
          {patterns.observations.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}

          {patterns.focuses.length > 0 && (
            <>
              <SectionHeading
                title="Tagged focuses"
                explanation="Your own focus words and where they appear. A focus exists here only because you tagged it."
              />
              <ul className="vp-tools-list">
                {patterns.focuses.slice(0, WAVE15_ROW_CAP).map((trace) => (
                  <li key={trace.label} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {trace.label} — {trace.entries} {trace.entries === 1 ? "entry" : "entries"}
                      </span>
                      <span className="vp-tools-row__text">
                        {trace.firstSeen} to {trace.lastSeen}
                        {trace.returns > 0 ? ` · returns ${trace.returns} ${trace.returns === 1 ? "time" : "times"}` : ""}
                        {trace.longestAbsenceDays !== null ? ` · longest gap ${trace.longestAbsenceDays} days` : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {patterns.repeatedQuestions.length > 0 && (
            <>
              <SectionHeading
                title="Questions that recur word-for-word"
                explanation="The same question sentence in more than one pasted entry, quoted back to you."
              />
              <ul className="vp-tools-list">
                {patterns.repeatedQuestions.map((repeated) => (
                  <li key={repeated.normalized} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">“{repeated.question}”</span>
                      <span className="vp-tools-row__text">
                        {repeated.entries} entries, {repeated.firstSeen} to {repeated.lastSeen}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {patterns.periods.length > 0 && (
            <>
              <SectionHeading
                title="Months"
                explanation="Counted entries, words, and questions month by month. Counts only — no month is called better than another."
              />
              <ul className="vp-tools-list">
                {patterns.periods.map((period) => (
                  <li key={period.key} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {period.label} — {period.countedEntries} counted{" "}
                        {period.countedEntries === 1 ? "entry" : "entries"}
                      </span>
                      <span className="vp-tools-row__text">
                        {period.words} words · mean {formatNumber(period.meanWords)} words ·{" "}
                        {period.questions} {period.questions === 1 ? "question" : "questions"} (
                        {formatNumber(period.questionsPer100Words)} per 100 words)
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <ul className="vp-tools-list">
            {pasted.map((entry) => (
              <li key={entry.id} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    Pasted entry · {entry.dateKey}
                    {entry.focus.trim() !== "" ? ` · focus “${entry.focus.trim()}”` : ""}
                  </span>
                  <span className="vp-tools-row__text">{snippetOf(entry.text)}</span>
                </div>
                <button
                  type="button"
                  className="vp-tools-button"
                  aria-label={`Remove pasted entry from ${entry.dateKey}`}
                  onClick={() => setPasted(pasted.filter((item) => item.id !== entry.id))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <div className="vp-tools-actions">
            <button
              type="button"
              className="vp-tools-button"
              onClick={() => wave15Copy(
                reflectionPatternsText(patterns),
                "Reflection patterns copied as plain text.",
                setStatus,
              )}
            >
              Copy reflection patterns
            </button>
            <button
              type="button"
              className="vp-tools-button"
              onClick={() => { setPasted([]); setStatus("Pasted entries cleared from this visit."); }}
            >
              Clear pasted entries
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/* ---------------- Gratitude patterns (gratitudeDepth) ---------------- */

interface PastedGratitudeEntry {
  id: string;
  dateKey: string;
  text: string;
  marked: boolean;
  subjects: string;
  mood: string;
  methodId: string;
}

const GRATITUDE_SOURCE_LABELS: Record<GratitudeMarkSource, string> = {
  field: "Marked directly",
  subject: "Subjects named",
  tag: "Gratitude tag",
  method: "Gratitude method",
  prompt: "Gratitude prompt",
};

function gratitudeMethodName(methodId: string): string {
  const words = methodId.replace(/[-_]+/g, " ").trim();
  return words === "" ? methodId : words[0].toUpperCase() + words.slice(1);
}

function GratitudeSection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisSubjects, setThisSubjects] = useState("");
  const [pasted, setPasted] = useState<PastedGratitudeEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [text, setText] = useState("");
  const [marked, setMarked] = useState(true);
  const [subjects, setSubjects] = useState("");
  const [mood, setMood] = useState("");
  const [methodId, setMethodId] = useState("");
  const [status, setStatus] = useState("");

  const splitWords = (raw: string): string[] =>
    raw.split(",").map((word) => word.trim()).filter(Boolean);

  const thisProfile = useMemo(
    () => profileGratitudeEntry({
      id: "this-piece",
      title: "",
      bodyText: props.documentText,
      createdAt: 0,
      updatedAt: 0,
      gratitude: thisMarked ? true : undefined,
      gratitudeFor: splitWords(thisSubjects),
    }),
    // splitWords is a pure helper over thisSubjects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.documentText, thisMarked, thisSubjects],
  );

  const depth = useMemo(
    () => gratitudeDepth(
      pasted.map((entry): GratitudeEntry => {
        const at = new Date(`${entry.dateKey}T12:00:00`).getTime();
        return {
          id: entry.id,
          title: "",
          bodyText: entry.text,
          createdAt: at,
          updatedAt: at,
          gratitude: entry.marked ? true : undefined,
          gratitudeFor: splitWords(entry.subjects),
          mood: splitWords(entry.mood),
          ...(entry.methodId !== "" ? { methodId: entry.methodId } : {}),
        };
      }),
      { today: localDateKey(new Date()) },
    ),
    // splitWords is a pure helper over each entry's fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pasted],
  );

  const addEntry = () => {
    if (text.trim() === "" && !marked && subjects.trim() === "" && methodId === "") {
      setStatus("Paste an entry's text, or mark it, name subjects, or pick a method — an entry with no mark and no text counts as nothing here.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so the months line up honestly.");
      return;
    }
    setPasted((entries) => [
      ...entries,
      {
        id: `gratitude-${entries.length + 1}-${date}`,
        dateKey: date,
        text,
        marked,
        subjects,
        mood,
        methodId,
      },
    ]);
    setText("");
    setStatus(
      marked || subjects.trim() !== "" || methodId !== ""
        ? `Entry from ${date} added for this visit as a marked gratitude entry. Patterns below now count it.`
        : `Entry from ${date} added for this visit with no gratitude mark. It counts as unmarked — its text is not read for a practice you did not claim.`,
    );
  };

  const profile = thisProfile.profile;

  return (
    <section
      className="vp-tools-stack vp-tools-wave16-section"
      aria-label="Gratitude patterns"
    >
      <SectionHeading
        title="Gratitude patterns: what you marked, counted plainly"
        explanation="How many entries you marked as gratitude, on how many days, how they are shaped, and which subjects, methods, and mood words you tagged on them. An entry counts only when you mark it — body text is never scanned for thank-you words, subjects are your own tag words and are never merged (“mom” and “mother” stay two subjects until you say otherwise), and mood words on the same entries are co-occurrence counts, never a cause or a feeling read back to you. There is no score, streak, or schedule: days add up and stay counted, and quiet stretches subtract nothing. This sheet receives no journal entries, so it reads this piece only if you mark it below, plus entries you paste for this visit only. Nothing is saved."
      />
      <p className="vp-tools-note">{GRATITUDE_DEPTH_DISCLAIMER}</p>

      <SectionHeading
        title="This piece"
        explanation="The current document, read as one gratitude entry only if you mark it. Unmarked, its text is not profiled here at all."
      />
      <div className="vp-tools-choices" role="group" aria-label="Mark this piece as gratitude">
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={thisMarked}
          onClick={() => setThisMarked((value) => !value)}
        >
          <span className="vp-tools-choice__name">
            This piece is a gratitude entry: {thisMarked ? "marked" : "not marked"}
          </span>
          <span className="vp-tools-choice__text">
            Your mark is the whole signal. Naming subjects below also marks
            it, because subjects are a mark you applied.
          </span>
        </button>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-gratitude-this-subjects">
          Subjects you named for this piece (optional, comma-separated, your words)
        </label>
        <input
          id="vp-tools-gratitude-this-subjects"
          className="vp-tools-input"
          type="text"
          value={thisSubjects}
          placeholder="For example “mom, morning light, the song”"
          autoComplete="off"
          onChange={(event) => setThisSubjects(event.target.value)}
        />
      </div>
      {!thisProfile.marks.isGratitude ? (
        <p className="vp-tools-note">
          Not marked, so this piece is not read as gratitude here — however
          it is worded. Mark it above, or name a subject, and its shape
          will be counted.
        </p>
      ) : profile === null ? (
        <p className="vp-tools-note">
          Marked, but no text profile is available for this piece.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Words"
              value={String(profile.words)}
              explanation={`${profile.paragraphs} ${profile.paragraphs === 1 ? "paragraph" : "paragraphs"}, ${profile.nonEmptyLines} written lines, ${profile.sentences} sentences.`}
            />
            <StatCard
              name="List items"
              value={String(profile.listItems)}
              explanation={profile.listItems > 0
                ? `Mean ${formatNumber(profile.meanItemWords)} words an item, longest ${profile.longestItemWords}. A list item is a list line, however it is worded.`
                : "No bullet or numbered list lines. Paragraphs are a shape too."}
            />
            <StatCard
              name="Shape"
              value={profile.shapes.length > 0
                ? profile.shapes.map((shape) => GRATITUDE_SHAPE_LABELS[shape]).join(" · ")
                : "Plain paragraphs"}
              explanation="Structural shapes that apply; several can apply at once, and none ranks above another."
            />
            <StatCard
              name="Marked by"
              value={thisProfile.marks.sources
                .map((source) => GRATITUDE_SOURCE_LABELS[source])
                .join(" · ") || "Your mark"}
              explanation={thisProfile.marks.subjects.length > 0
                ? `Subjects as normalized for counting: ${thisProfile.marks.subjects.join(", ")}.`
                : "No subjects named, which says nothing about the entry either way."}
            />
          </div>
          {thisProfile.marks.invalidTags.length > 0 && (
            <p className="vp-tools-note">
              Subjects that could not be used as tag words:{" "}
              {thisProfile.marks.invalidTags.join(", ")}. They are stated,
              not silently dropped.
            </p>
          )}
        </>
      )}

      <SectionHeading
        title="Patterns across entries you paste"
        explanation="Paste earlier entries with their dates and the marks you applied to them. Pasted entries live in this visit only and are not saved; private entries are never read here, and an entry you leave unmarked counts as unmarked with its text unread."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-gratitude-date">
          Day that entry was written
        </label>
        <input
          id="vp-tools-gratitude-date"
          className="vp-tools-input"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </div>
      <div className="vp-tools-choices" role="group" aria-label="Mark the pasted entry as gratitude">
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={marked}
          onClick={() => setMarked((value) => !value)}
        >
          <span className="vp-tools-choice__name">
            I marked this entry as gratitude: {marked ? "yes" : "no"}
          </span>
          <span className="vp-tools-choice__text">
            Naming subjects or picking a gratitude method below also marks
            it. With no mark at all it counts as unmarked, and its text is
            not profiled.
          </span>
        </button>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-gratitude-subjects">
          Subjects you named (optional, comma-separated, your words)
        </label>
        <input
          id="vp-tools-gratitude-subjects"
          className="vp-tools-input"
          type="text"
          value={subjects}
          placeholder="For example “mom, morning light”"
          autoComplete="off"
          onChange={(event) => setSubjects(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-gratitude-mood">
          Mood words you tagged on it (optional, comma-separated)
        </label>
        <input
          id="vp-tools-gratitude-mood"
          className="vp-tools-input"
          type="text"
          value={mood}
          placeholder="For example “calm, tired”"
          autoComplete="off"
          aria-describedby="vp-tools-gratitude-mood-note"
          onChange={(event) => setMood(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-gratitude-mood-note">
          Mood words are counted beside gratitude entries as
          co-occurrence with sample sizes. Nothing here claims the
          practice changes mood, or reads how you felt.
        </p>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-gratitude-method">
          Gratitude method you used (optional)
        </label>
        <select
          id="vp-tools-gratitude-method"
          className="vp-tools-input"
          value={methodId}
          onChange={(event) => setMethodId(event.target.value)}
        >
          <option value="">No method recorded</option>
          {GRATITUDE_METHOD_IDS.map((id) => (
            <option key={id} value={id}>{gratitudeMethodName(id)}</option>
          ))}
        </select>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-gratitude-text">
          Entry text
        </label>
        <textarea
          id="vp-tools-gratitude-text"
          className="vp-tools-input vp-tools-textarea"
          value={text}
          placeholder="Paste one earlier entry here; list lines count as list items"
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addEntry}
      >
        Add this entry for this visit
      </button>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      {pasted.length === 0 ? (
        <p className="vp-tools-note">
          No pasted entries yet, so there is no over-time pattern to
          describe. A handful of entries will be described as a handful,
          not dressed up as a pattern.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">{depth.label}</p>
          <div className="vp-tools-stats">
            <StatCard
              name="Marked gratitude entries"
              value={String(depth.gratitudeEntries)}
              explanation={`Of ${depth.countedEntries} counted entries (${percentText(depth.gratitudeShare)}); ${depth.unmarkedEntries} unmarked, which say nothing either way.`}
            />
            <StatCard
              name="Gratitude days"
              value={String(depth.gratitudeDays)}
              explanation={depth.firstGratitudeDay && depth.lastGratitudeDay
                ? `From ${depth.firstGratitudeDay} to ${depth.lastGratitudeDay}, a span of ${depth.spanDays} days. Days only add up; quiet stretches subtract nothing.`
                : "No marked gratitude day yet."}
            />
            <StatCard
              name="Words in marked entries"
              value={String(depth.totalWords)}
              explanation={`Mean ${formatNumber(depth.meanWords)} words an entry, median ${formatNumber(depth.medianWords)}, range ${depth.minWords}–${depth.maxWords}. Longer is a count, not a verdict.`}
            />
            <StatCard
              name="Itemized entries"
              value={String(depth.itemizedEntries)}
              explanation={`${percentText(depth.itemizedShare)} of marked entries hold two or more list items; ${depth.totalListItems} list items in total.`}
            />
          </div>
          {depth.privateExcluded > 0 && (
            <p className="vp-tools-note">
              {depth.privateExcluded} private entries were counted as
              written with marks and text unread, so they add nothing to
              the gratitude counts. Every exclusion is stated, never silent.
            </p>
          )}
          {depth.futureExcluded > 0 && (
            <p className="vp-tools-note">
              {depth.futureExcluded} future-dated entries were excluded and
              counted as excluded.
            </p>
          )}
          {depth.sourceCounts.length > 0 && (
            <div className="vp-tools-chiprow">
              {depth.sourceCounts.map((item) => (
                <span key={item.source} className="vp-tools-tag">
                  {GRATITUDE_SOURCE_LABELS[item.source]}: {item.entries}{" "}
                  {item.entries === 1 ? "entry" : "entries"}
                </span>
              ))}
            </div>
          )}
          {depth.observations.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}

          {depth.gratitudeEntries > 0 && (
            <>
              <SectionHeading
                title="Shapes and lengths"
                explanation="How marked entries are built: structural shapes, length bands, and list-item counts. Counts with sample sizes, never a quality ranking."
              />
              <ul className="vp-tools-list">
                {depth.shapes.filter((item) => item.entries > 0).map((item) => (
                  <li key={item.shape} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">
                      {item.label} — {item.entries}{" "}
                      {item.entries === 1 ? "entry" : "entries"} ({percentText(item.share)})
                    </span>
                    <PercentBar
                      percent={item.share * 100}
                      label={`${item.label} is ${percentText(item.share)} of marked entries`}
                    />
                  </li>
                ))}
                {depth.lengthBands.filter((band) => band.entries > 0).map((band) => (
                  <li key={band.key} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {band.label} — {band.entries}{" "}
                        {band.entries === 1 ? "entry" : "entries"} ({percentText(band.share)})
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="vp-tools-chiprow">
                {depth.itemCountDistribution.map((band) => (
                  <span key={band.items} className="vp-tools-tag">
                    {band.items} list {band.items === "1" ? "item" : "items"}: {band.entries}{" "}
                    {band.entries === 1 ? "entry" : "entries"}
                  </span>
                ))}
              </div>
            </>
          )}

          {depth.subjects.length > 0 && (
            <>
              <SectionHeading
                title="Subjects you named"
                explanation={`${depth.subjectTaggedEntries} marked entries name at least one subject; ${depth.distinctSubjects} different subject words in your own wording, ${depth.recurringSubjects} named more than once and ${depth.subjectsNamedOnce} named once. A subject named again after a long gap is a return, never something that lapsed.`}
              />
              <ul className="vp-tools-list">
                {depth.subjects.slice(0, WAVE16_ROW_CAP).map((subject) => (
                  <li key={subject.label} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">
                      {subject.label} — {subject.entries}{" "}
                      {subject.entries === 1 ? "entry" : "entries"} on {subject.days}{" "}
                      {subject.days === 1 ? "day" : "days"} ({percentText(subject.share)} of
                      subject-tagged entries)
                    </span>
                    <span className="vp-tools-row__text">
                      {subject.firstSeen} to {subject.lastSeen}
                      {subject.returnsAfterQuiet > 0
                        ? ` · returns ${subject.returnsAfterQuiet} ${subject.returnsAfterQuiet === 1 ? "time" : "times"} after a quiet stretch`
                        : ""}
                      {subject.longestGapDays !== null
                        ? ` · longest gap ${subject.longestGapDays} days`
                        : ""}
                    </span>
                    <PercentBar
                      percent={subject.share * 100}
                      label={`${subject.label} is named on ${percentText(subject.share)} of subject-tagged entries`}
                    />
                  </li>
                ))}
              </ul>
              {depth.truncatedSubjects > 0 && (
                <p className="vp-tools-note">
                  {depth.truncatedSubjects} less-named subjects are not listed;
                  the counts above cover all of them.
                </p>
              )}
              {depth.subjectCoOccurrence.length > 0 && (
                <p className="vp-tools-note">
                  Subjects named together:{" "}
                  {depth.subjectCoOccurrence
                    .slice(0, 8)
                    .map((pair) => `${pair.first} + ${pair.second} (${pair.count} ${pair.count === 1 ? "entry" : "entries"})`)
                    .join("; ")}
                  .
                </p>
              )}
            </>
          )}

          {(depth.methods.length > 0 || depth.prompts.length > 0) && (
            <>
              <SectionHeading
                title="Methods and prompts you tagged"
                explanation="Your recorded method and prompt ids on marked entries. A letter method counts here only when you also marked the entry; the method alone does not claim it."
              />
              <ul className="vp-tools-list">
                {depth.methods.map((method) => (
                  <li key={method.methodId} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {method.name ?? gratitudeMethodName(method.methodId)} — {method.entries}{" "}
                        {method.entries === 1 ? "entry" : "entries"} ({percentText(method.share)})
                      </span>
                      <span className="vp-tools-row__text">
                        {method.firstSeen} to {method.lastSeen}
                      </span>
                    </div>
                  </li>
                ))}
                {depth.prompts.map((prompt) => (
                  <li key={prompt.promptId} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        Prompt {prompt.promptId} — {prompt.entries}{" "}
                        {prompt.entries === 1 ? "entry" : "entries"}
                        {prompt.isGratitudePrompt ? " (authored gratitude prompt)" : ""}
                      </span>
                      <span className="vp-tools-row__text">
                        {prompt.firstSeen} to {prompt.lastSeen}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {(depth.moodCoTags.length > 0 || depth.energyCoTags.length > 0) && (
            <>
              <SectionHeading
                title="Mood and energy words on the same entries"
                explanation="Your own tag words sitting on marked gratitude entries, with sample sizes. Co-occurrence only — no link between the practice and the word is claimed or implied."
              />
              <div className="vp-tools-chiprow">
                {depth.moodCoTags.slice(0, WAVE16_ROW_CAP).map((item) => (
                  <span key={`mood-${item.label}`} className="vp-tools-tag">
                    Mood “{item.label}”: {item.entries} of {depth.moodTaggedEntries} mood-tagged
                  </span>
                ))}
                {depth.energyCoTags.slice(0, WAVE16_ROW_CAP).map((item) => (
                  <span key={`energy-${item.label}`} className="vp-tools-tag">
                    Energy “{item.label}”: {item.entries} of {depth.energyTaggedEntries} energy-tagged
                  </span>
                ))}
              </div>
            </>
          )}

          {depth.periods.length > 0 && (
            <>
              <SectionHeading
                title="Months"
                explanation="Marked entries and gratitude days month by month, empty months included. Counts only — no month is called better than another."
              />
              <ul className="vp-tools-list">
                {depth.periods.map((period) => (
                  <li key={period.key} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">
                      {period.label} — {period.gratitudeEntries} marked{" "}
                      {period.gratitudeEntries === 1 ? "entry" : "entries"} on{" "}
                      {period.gratitudeDays} {period.gratitudeDays === 1 ? "day" : "days"}
                    </span>
                    <span className="vp-tools-row__text">
                      {period.countedEntries} counted entries
                      {period.privateEntries > 0
                        ? `, ${period.privateEntries} private unread`
                        : ""}
                      {" "}· {period.words} words in marked entries, mean{" "}
                      {formatNumber(period.meanWords)} · {period.itemizedEntries}{" "}
                      itemized · {period.distinctSubjects} subjects named
                    </span>
                    <PercentBar
                      percent={depth.gratitudeEntries > 0
                        ? (period.gratitudeEntries / depth.gratitudeEntries) * 100
                        : 0}
                      label={`${period.label} holds ${period.gratitudeEntries} of ${depth.gratitudeEntries} marked entries`}
                    />
                  </li>
                ))}
              </ul>
              {depth.truncatedPeriods > 0 && (
                <p className="vp-tools-note">
                  {depth.truncatedPeriods} earlier months are not listed; the
                  totals above cover the whole range.
                </p>
              )}
            </>
          )}

          {depth.comparison !== null && (
            <p className="vp-tools-note">
              Earlier and later halves of the marked span, split at{" "}
              {depth.comparison.splitDate}: {depth.comparison.earlierEntries}{" "}
              entries averaging {formatNumber(depth.comparison.earlierMeanWords)}{" "}
              words against {depth.comparison.laterEntries} averaging{" "}
              {formatNumber(depth.comparison.laterMeanWords)}; itemized share{" "}
              {percentText(depth.comparison.earlierItemizedShare)} against{" "}
              {percentText(depth.comparison.laterItemizedShare)}; subject-tagged
              share {percentText(depth.comparison.earlierSubjectTaggedShare)}{" "}
              against {percentText(depth.comparison.laterSubjectTaggedShare)}.
              A difference between halves is a description, not a direction
              of travel.
            </p>
          )}

          <SectionHeading
            title="Pasted entries in this visit"
            explanation="Each entry as you added it, newest last. Removing one only clears it from this visit."
          />
          <ul className="vp-tools-list">
            {pasted.map((entry) => (
              <li key={entry.id} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    Pasted entry · {entry.dateKey} ·{" "}
                    {entry.marked || entry.subjects.trim() !== "" || entry.methodId !== ""
                      ? "marked"
                      : "unmarked"}
                    {entry.subjects.trim() !== "" ? ` · subjects “${entry.subjects.trim()}”` : ""}
                    {entry.methodId !== "" ? ` · ${gratitudeMethodName(entry.methodId)}` : ""}
                  </span>
                  <span className="vp-tools-row__text">
                    {entry.text.trim() !== "" ? snippetOf(entry.text) : "No text pasted."}
                  </span>
                </div>
                <button
                  type="button"
                  className="vp-tools-button"
                  aria-label={`Remove pasted gratitude entry from ${entry.dateKey}`}
                  onClick={() => setPasted(pasted.filter((item) => item.id !== entry.id))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <div className="vp-tools-actions">
            <button
              type="button"
              className="vp-tools-button"
              onClick={() => wave16Copy(
                gratitudeDepthText(depth),
                "Gratitude patterns copied as plain text.",
                setStatus,
              )}
            >
              Copy gratitude patterns
            </button>
            <button
              type="button"
              className="vp-tools-button"
              onClick={() => { setPasted([]); setStatus("Pasted entries cleared from this visit."); }}
            >
              Clear pasted entries
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/* ---------------- Letters (letterDepth) ---------------- */

interface PastedLetter {
  id: string;
  dateKey: string;
  text: string;
  marked: boolean;
  addressee: string;
  kind: string;
  status: LetterStatus | "";
  openOn: string;
  mood: string;
}

function LetterSection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisAddressee, setThisAddressee] = useState("");
  const [thisKind, setThisKind] = useState("");
  const [thisStatus, setThisStatus] = useState<LetterStatus | "">("");
  const [thisOpenOn, setThisOpenOn] = useState("");
  const [pasted, setPasted] = useState<PastedLetter[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [text, setText] = useState("");
  const [marked, setMarked] = useState(true);
  const [addressee, setAddressee] = useState("");
  const [kind, setKind] = useState("");
  const [entryStatus, setEntryStatus] = useState<LetterStatus | "">("");
  const [openOn, setOpenOn] = useState("");
  const [mood, setMood] = useState("");
  const [status, setStatus] = useState("");

  const thisEntry = useMemo((): LetterEntry => {
    const at = new Date(`${localDateKey(new Date())}T12:00:00`).getTime();
    return {
      id: "this-piece",
      title: "",
      bodyText: props.documentText,
      createdAt: at,
      updatedAt: at,
      letter: thisMarked ? true : undefined,
      letterTo: wave17Words(thisAddressee),
      ...(thisKind.trim() !== "" ? { letterKind: thisKind.trim() } : {}),
      ...(thisStatus !== "" ? { letterStatus: thisStatus } : {}),
      ...(thisOpenOn !== "" ? { openOn: thisOpenOn } : {}),
    };
  }, [props.documentText, thisMarked, thisAddressee, thisKind, thisStatus, thisOpenOn]);

  const thisProfile = useMemo(() => profileLetterEntry(thisEntry), [thisEntry]);

  const depth = useMemo(
    () => letterDepth(
      [
        ...(thisProfile.marks.isLetter ? [thisEntry] : []),
        ...pasted.map((entry): LetterEntry => {
          const at = new Date(`${entry.dateKey}T12:00:00`).getTime();
          return {
            id: entry.id,
            title: "",
            bodyText: entry.text,
            createdAt: at,
            updatedAt: at,
            letter: entry.marked ? true : undefined,
            letterTo: wave17Words(entry.addressee),
            ...(entry.kind.trim() !== "" ? { letterKind: entry.kind.trim() } : {}),
            ...(entry.status !== "" ? { letterStatus: entry.status } : {}),
            ...(entry.openOn !== "" ? { openOn: entry.openOn } : {}),
            mood: wave17Words(entry.mood),
          };
        }),
      ],
      { today: localDateKey(new Date()) },
    ),
    [thisEntry, thisProfile.marks.isLetter, pasted],
  );

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so the months line up honestly.");
      return;
    }
    if (text.trim() === "" && !marked && addressee.trim() === "" && kind.trim() === "") {
      setStatus("Paste an entry's text, or mark it, name an addressee, or name a kind first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `letter-${entries.length + 1}-${date}`,
      dateKey: date,
      text,
      marked,
      addressee,
      kind,
      status: entryStatus,
      openOn,
      mood,
    }]);
    setText("");
    setStatus(marked || addressee.trim() !== "" || kind.trim() !== ""
      ? `Entry from ${date} added for this visit as a marked letter. Patterns below now count it.`
      : `Entry from ${date} added with no letter mark. It counts as unmarked, however it is worded.`);
  };

  const statusOptions = [
    { value: "" as const, label: "No status recorded" },
    ...LETTER_STATUSES.map((value) => ({
      value,
      label: LETTER_STATUS_LABELS[value],
    })),
  ];
  const profile = thisProfile.profile;

  return (
    <section className="vp-tools-stack vp-tools-wave17-section" aria-label="Letter patterns">
      <SectionHeading
        title="Letters: what you marked, counted plainly"
        explanation="Letters you marked, who they were to, and how they are shaped."
      />
      <p className="vp-tools-note">{LETTER_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries. It reads this piece
        only if you mark it below (counted with today's date), plus
        entries you paste for this visit only. Nothing is saved, sent,
        sealed, or opened here.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="This piece"
        explanation="Read as a letter only when you mark it; wording alone never counts."
      />
      <div className="vp-tools-choices" role="group" aria-label="Mark this piece as a letter">
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={thisMarked}
          onClick={() => setThisMarked((value) => !value)}
        >
          <span className="vp-tools-choice__name">
            This piece is a letter: {thisMarked ? "marked" : "not marked"}
          </span>
          <span className="vp-tools-choice__text">
            Your mark is the whole signal. Naming an addressee below also marks it.
          </span>
        </button>
      </div>
      <Wave17TextField
        id="vp-tools-letter-this-addressee"
        label="Addressee, your words (optional, comma-separated)"
        value={thisAddressee}
        placeholder="For example “mom” — never merged with “mother”"
        onChange={setThisAddressee}
      />
      <Wave17TextField
        id="vp-tools-letter-this-kind"
        label="Kind of letter, your words (optional)"
        value={thisKind}
        placeholder="For example “unsent”, “thank-you”, “open later”"
        onChange={setThisKind}
      />
      <Wave17Select
        id="vp-tools-letter-this-status"
        label="Status you recorded"
        value={thisStatus}
        options={statusOptions}
        onChange={setThisStatus}
      />
      <Wave17TextField
        id="vp-tools-letter-this-open-on"
        label="Open-on date (optional)"
        value={thisOpenOn}
        placeholder="YYYY-MM-DD"
        type="date"
        onChange={setThisOpenOn}
      />
      {!thisProfile.marks.isLetter ? (
        <p className="vp-tools-note">
          Not marked, so this piece is not read as a letter here —
          even if it opens “Dear …”. Mark it above, or name an
          addressee, kind, status, or open-on date.
        </p>
      ) : profile === null ? (
        <p className="vp-tools-note">Marked, but no text profile is available for this piece.</p>
      ) : (
        <div className="vp-tools-stats">
          <StatCard name="Words" value={String(profile.words)} explanation={`${profile.paragraphs} paragraphs, ${profile.sentences} sentences.`} />
          <StatCard name="Greeting and sign-off" value={`${profile.hasGreeting ? "Greeting" : "No greeting"} · ${profile.hasSignOff ? "sign-off" : "no sign-off"}`} explanation="Shape on the page, not a verdict either way." />
          <StatCard name="Postscripts" value={String(profile.postscripts)} explanation={profile.hasDateLine ? "A date line is present too." : "No date line spotted."} />
          <StatCard name="Questions" value={String(profile.questions)} explanation={`${profile.secondPersonWords} second-person words address the reader.`} />
        </div>
      )}

      <SectionHeading
        title="Add a past entry for this visit"
        explanation="Paste an entry and its marks; unmarked entries count as unmarked."
      />
      <Wave17TextField id="vp-tools-letter-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-letter-text">
          Entry text
        </label>
        <textarea
          id="vp-tools-letter-text"
          className="vp-tools-input vp-tools-textarea"
          value={text}
          placeholder="Paste the entry here. It is read for shape only when marked."
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <div className="vp-tools-choices" role="group" aria-label="Mark pasted entry as a letter">
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={marked}
          onClick={() => setMarked((value) => !value)}
        >
          <span className="vp-tools-choice__name">
            This entry is a letter: {marked ? "marked" : "not marked"}
          </span>
          <span className="vp-tools-choice__text">
            Unmarked, it counts as unmarked however it is worded.
          </span>
        </button>
      </div>
      <Wave17TextField id="vp-tools-letter-addressee" label="Addressee, your words (optional)" value={addressee} placeholder="Who it was written to" onChange={setAddressee} />
      <Wave17TextField id="vp-tools-letter-kind" label="Kind, your words (optional)" value={kind} placeholder="What you called this kind of letter" onChange={setKind} />
      <Wave17Select id="vp-tools-letter-status" label="Status you recorded" value={entryStatus} options={statusOptions} onChange={setEntryStatus} />
      <Wave17TextField id="vp-tools-letter-open-on" label="Open-on date (optional)" value={openOn} placeholder="YYYY-MM-DD" type="date" onChange={setOpenOn} />
      <Wave17TextField id="vp-tools-letter-mood" label="Mood words you tagged (optional, comma-separated)" value={mood} placeholder="Counted beside letters, never read as a feeling" onChange={setMood} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add entry for this visit
      </button>
      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.marked ? "Marked letter" : "Unmarked"}
                  {entry.addressee ? ` to ${entry.addressee}` : ""}
                  {entry.kind ? ` · ${entry.kind}` : ""}
                  {entry.status ? ` · ${LETTER_STATUS_LABELS[entry.status]}` : ""}
                  {entry.openOn ? ` · open on ${entry.openOn}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                aria-label={`Remove entry from ${entry.dateKey}`}
                onClick={() => setPasted((entries) =>
                  entries.filter((item) => item.id !== entry.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Letter patterns"
        explanation="Counts over the marked letters above, with sample sizes stated."
      />
      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Marked letters" value={String(depth.letterEntries)} explanation={`${depth.unmarkedEntries} unmarked entries beside them.`} />
        <StatCard name="Letter days" value={String(depth.letterDays)} explanation={depth.firstLetterDay ? `${depth.firstLetterDay} to ${depth.lastLetterDay}.` : "No letter days yet."} />
        <StatCard name="Words a letter" value={formatNumber(depth.medianWords, 0)} explanation={`Median; mean ${formatNumber(depth.meanWords)}, longest ${depth.maxWords}.`} />
        <StatCard name="Addressees named" value={String(depth.distinctAddressees)} explanation={`${depth.recurringAddressees} written to more than once.`} />
      </div>
      <PercentBar
        percent={depth.letterShare * 100}
        label={`Marked letters share: ${wave17Share(depth.letterShare)}`}
      />
      <ul className="vp-tools-list">
        {depth.shapes.filter((shape) => shape.entries > 0).map((shape) => (
          <li key={shape.shape} className="vp-tools-row vp-tools-row--stack">
            <span className="vp-tools-row__name">{shape.label} — {shape.entries}</span>
            <span className="vp-tools-row__text">
              {wave17Share(shape.share)} of marked letters.
            </span>
            <PercentBar percent={shape.share * 100} label={`${shape.label}: ${wave17Share(shape.share)}`} />
          </li>
        ))}
      </ul>
      {depth.addressees.length > 0 && (
        <ul className="vp-tools-list">
          {depth.addressees.slice(0, WAVE17_ROW_CAP).map((trace) => (
            <li key={trace.label} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">To {trace.label} — {trace.entries}</span>
                <span className="vp-tools-row__text">
                  {trace.days} days, {trace.firstSeen} to {trace.lastSeen}
                  {trace.returnsAfterQuiet > 0
                    ? `; ${trace.returnsAfterQuiet} returns after a quiet stretch` : ""}
                  {trace.kinds.length > 0 ? `; kinds: ${trace.kinds.join(", ")}` : ""}.
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Wave17Chips
        label="Kinds you named"
        items={depth.kinds.slice(0, 12).map((item) => `${item.kind} ×${item.entries}`)}
        emptyText="no kinds named yet."
      />
      <Wave17Chips
        label="Statuses you recorded"
        items={[
          ...depth.statuses.filter((item) => item.entries > 0)
            .map((item) => `${item.label} ×${item.entries}`),
          ...(depth.statusUnmarkedEntries > 0
            ? [`No status recorded ×${depth.statusUnmarkedEntries}`] : []),
        ]}
        emptyText="no letters counted yet."
      />
      {depth.readyToOpen.length > 0 && (
        <p className="vp-tools-note">
          Ready to open in your own time:{" "}
          {depth.readyToOpen.slice(0, 6).map((item) =>
            `${item.openOn}${item.addressees.length > 0 ? ` (to ${item.addressees.join(", ")})` : ""}`)
            .join("; ")}. Arrived is reported, never late.
        </p>
      )}
      {depth.nextOpenOn && (
        <p className="vp-tools-note">Next open-on date ahead: {depth.nextOpenOn}.</p>
      )}
      {depth.periods.length > 0 && (
        <ul className="vp-tools-list">
          {depth.periods.slice(-WAVE17_ROW_CAP).map((period) => (
            <li key={period.key} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{period.label}</span>
                <span className="vp-tools-row__text">
                  {period.letterEntries} marked letters on {period.letterDays}{" "}
                  days, {period.words} words.
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
    </section>
  );
}

/* ---------------- Memory patterns (memoryDepth) ---------------- */

interface PastedMemoryEntry {
  id: string;
  dateKey: string;
  text: string;
  marked: boolean;
  anchors: string;
  eras: string;
  people: string;
  places: string;
  when: string;
  age: string;
  mood: string;
}

function MemorySection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisAnchors, setThisAnchors] = useState("");
  const [thisEras, setThisEras] = useState("");
  const [thisPeople, setThisPeople] = useState("");
  const [thisPlaces, setThisPlaces] = useState("");
  const [thisWhen, setThisWhen] = useState("");
  const [thisAge, setThisAge] = useState("");
  const [pasted, setPasted] = useState<PastedMemoryEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [text, setText] = useState("");
  const [marked, setMarked] = useState(true);
  const [anchors, setAnchors] = useState("");
  const [eras, setEras] = useState("");
  const [people, setPeople] = useState("");
  const [places, setPlaces] = useState("");
  const [when, setWhen] = useState("");
  const [age, setAge] = useState("");
  const [mood, setMood] = useState("");
  const [status, setStatus] = useState("");

  const thisProfile = useMemo(
    () => profileMemoryEntry({
      id: "this-piece",
      title: "",
      bodyText: props.documentText,
      createdAt: 0,
      updatedAt: 0,
      memory: thisMarked ? true : undefined,
      memoryOf: wave17Words(thisAnchors),
      memoryEra: wave17Words(thisEras),
      memoryPeople: wave17Words(thisPeople),
      memoryPlaces: wave17Words(thisPlaces),
      memoryWhen: thisWhen.trim() || undefined,
      memoryAge: wave18Num(thisAge),
    }),
    [props.documentText, thisMarked, thisAnchors, thisEras, thisPeople,
      thisPlaces, thisWhen, thisAge],
  );

  const depth = useMemo(
    () => memoryDepth(
      pasted.map((entry): MemoryEntry => {
        const at = new Date(`${entry.dateKey}T12:00:00`).getTime();
        return {
          id: entry.id,
          title: "",
          bodyText: entry.text,
          createdAt: at,
          updatedAt: at,
          memory: entry.marked ? true : undefined,
          memoryOf: wave17Words(entry.anchors),
          memoryEra: wave17Words(entry.eras),
          memoryPeople: wave17Words(entry.people),
          memoryPlaces: wave17Words(entry.places),
          memoryWhen: entry.when.trim() || undefined,
          memoryAge: wave18Num(entry.age),
          mood: wave17Words(entry.mood),
        };
      }),
      { today: localDateKey(new Date()) },
    ),
    [pasted],
  );

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so the days line up honestly.");
      return;
    }
    if (text.trim() === "" && !marked && anchors.trim() === "") {
      setStatus("Paste an entry's text, or mark it, or name an anchor — an entry with no mark and no text counts as nothing here.");
      return;
    }
    setPasted((entries) => [
      ...entries,
      {
        id: `memory-${entries.length + 1}-${date}`,
        dateKey: date,
        text,
        marked,
        anchors,
        eras,
        people,
        places,
        when,
        age,
        mood,
      },
    ]);
    setText("");
    setStatus(
      marked || anchors.trim() !== ""
        ? `Entry from ${date} added for this visit as marked memory writing. Patterns below now count it.`
        : `Entry from ${date} added with no memory mark. It counts as unmarked — its text is not read for remembering you did not claim.`,
    );
  };

  const profile = thisProfile.profile;
  const labelRows = (
    title: string,
    explanation: string,
    rows: readonly {
      label: string; entries: number; days: number; share: number;
      firstSeen: string; lastSeen: string; returnsAfterQuiet: number;
    }[],
    emptyText: string,
  ): JSX.Element => (
    <>
      <SectionHeading title={title} explanation={explanation} />
      {rows.length === 0 ? (
        <p className="vp-tools-note">{emptyText}</p>
      ) : (
        <ul className="vp-tools-list">
          {rows.slice(0, WAVE18_ROW_CAP).map((row) => (
            <li key={row.label} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{row.label}</span>
                <span className="vp-tools-row__text">
                  {row.entries} entries on {row.days} days ({wave17Share(row.share)}),
                  {" "}{row.firstSeen} to {row.lastSeen}
                  {row.returnsAfterQuiet > 0
                    ? `, returned after a quiet stretch ${row.returnsAfterQuiet} times`
                    : ""}.
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <section className="vp-tools-stack vp-tools-wave18-section" aria-label="Memory patterns">
      <SectionHeading
        title="Memory patterns: what you marked, counted plainly"
        explanation="Marked entries, anchors, eras, people, places, and stated times."
      />
      <p className="vp-tools-note">{MEMORY_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        An entry counts only when you mark it; body text never
        creates a mark, and era, person, or place names alone do
        not mark one either. Anchors are your own words and are
        never merged — “mom” and “mother” stay two names until you
        say otherwise. This sheet receives no journal entries, so
        it reads this piece only if you mark it, plus entries you
        paste for this visit. Nothing is saved, and there is no
        streak: quiet stretches subtract nothing.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="This piece"
        explanation="Read as one memory entry only if you mark it below."
      />
      {wave18Toggle({
        label: "This piece is memory writing",
        text: "Your mark is the whole signal; naming an anchor also marks it.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-memory-this-anchors" label="Anchors — remembered moments, your words (comma-separated)" value={thisAnchors} placeholder="For example “the lake house summer”" onChange={setThisAnchors} />
      <Wave17TextField id="vp-tools-memory-this-eras" label="Eras (comma-separated, optional)" value={thisEras} placeholder="For example “childhood”" onChange={setThisEras} />
      <Wave17TextField id="vp-tools-memory-this-people" label="People named (comma-separated, optional)" value={thisPeople} placeholder="Your words, never merged" onChange={setThisPeople} />
      <Wave17TextField id="vp-tools-memory-this-places" label="Places named (comma-separated, optional)" value={thisPlaces} placeholder="Your words, never inferred" onChange={setThisPlaces} />
      <Wave17TextField id="vp-tools-memory-this-when" label="Remembered time you state: YYYY, YYYY-MM, or YYYY-MM-DD (optional)" value={thisWhen} placeholder="Free text like “that summer” belongs in eras" onChange={setThisWhen} />
      <Wave17TextField id="vp-tools-memory-this-age" label="Your age then, as you state it (optional)" value={thisAge} placeholder="Never combined with the year" type="number" onChange={setThisAge} />
      {profile ? (
        <>
          <div className="vp-tools-stats">
            <StatCard name="Words" value={String(profile.words)} explanation={`${profile.paragraphs} paragraphs, ${profile.sentences} sentences.`} />
            <StatCard name="Senses with word-list hits" value={`${profile.sensesPresent} of 5`} explanation="Small authored lists; metaphor can slip through." />
            <StatCard name="Uncertainty phrases" value={String(profile.uncertaintyPhrases)} explanation="Wording only; hedging can be the honest move." />
            <StatCard name="Certainty phrases" value={String(profile.certaintyPhrases)} explanation="Plain statement proves nothing about accuracy." />
          </div>
          <Wave17Chips
            label="Sensory word-list hits"
            items={profile.senses.map((sense) => `${sense.label} ×${sense.hits}`)}
            emptyText="no sensory list words read."
          />
          <p className="vp-tools-note">
            Then-framing phrases {profile.pastFramePhrases},
            now-framing {profile.presentFramePhrases}, quoted spans{" "}
            {profile.quotedSpans}, questions {profile.questions}.
          </p>
        </>
      ) : (
        <p className="vp-tools-note">
          Not marked, so this piece's text is not profiled here at
          all. Mark it, or name an anchor, to read its wording.
        </p>
      )}

      <SectionHeading
        title="Add a past entry for this visit"
        explanation="Paste an entry with its day and your marks; nothing is saved."
      />
      <Wave17TextField id="vp-tools-memory-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-memory-text">
          Entry text
        </label>
        <textarea
          id="vp-tools-memory-text"
          className="vp-tools-input vp-tools-textarea"
          value={text}
          placeholder="Paste the entry here. It is read only if you mark it."
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      {wave18Toggle({
        label: "This entry is memory writing",
        text: "Off counts it as unmarked; its text stays unread here.",
        pressed: marked,
        onToggle: () => setMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-memory-anchors" label="Anchors (comma-separated, optional)" value={anchors} placeholder="Remembered moments, in your words" onChange={setAnchors} />
      <Wave17TextField id="vp-tools-memory-eras" label="Eras (comma-separated, optional)" value={eras} placeholder="For example “childhood”" onChange={setEras} />
      <Wave17TextField id="vp-tools-memory-people" label="People named (comma-separated, optional)" value={people} placeholder="Your words, never merged" onChange={setPeople} />
      <Wave17TextField id="vp-tools-memory-places" label="Places named (comma-separated, optional)" value={places} placeholder="Your words, never inferred" onChange={setPlaces} />
      <Wave17TextField id="vp-tools-memory-when" label="Remembered time: YYYY, YYYY-MM, or YYYY-MM-DD (optional)" value={when} placeholder="Only what you state is read" onChange={setWhen} />
      <Wave17TextField id="vp-tools-memory-age" label="Age then (optional)" value={age} placeholder="Never combined with the year" type="number" onChange={setAge} />
      <Wave17TextField id="vp-tools-memory-mood" label="Mood words you tagged (comma-separated, optional)" value={mood} placeholder="Counted beside entries, never read as a feeling" onChange={setMood} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this entry for this visit
      </button>
      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.marked || entry.anchors.trim() !== ""
                    ? "Marked memory writing"
                    : "Unmarked — text unread here"}
                  {entry.anchors.trim() !== "" ? ` · anchors: ${entry.anchors}` : ""}
                  {entry.when.trim() !== "" ? ` · remembered ${entry.when}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                aria-label={`Remove entry from ${entry.dateKey}`}
                onClick={() => setPasted((entries) =>
                  entries.filter((item) => item.id !== entry.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Memory reading"
        explanation="Counts over the entries you added, marked ones only."
      />
      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Memory entries" value={String(depth.memoryEntries)} explanation={`${depth.unmarkedEntries} unmarked, ${wave17Share(depth.memoryShare)} marked.`} />
        <StatCard name="Memory days" value={String(depth.memoryDays)} explanation={depth.firstMemoryDay ? `${depth.firstMemoryDay} to ${depth.lastMemoryDay}.` : "No marked day yet."} />
        <StatCard name="Anchors named" value={String(depth.distinctAnchors)} explanation={`${depth.recurringAnchors} recur, ${depth.anchorsNamedOnce} named once.`} />
        <StatCard name="Words in marked entries" value={String(depth.totalWords)} explanation={`Mean ${formatNumber(depth.meanWords)}, median ${formatNumber(depth.medianWords)}.`} />
      </div>
      <PercentBar
        percent={depth.memoryShare * 100}
        label={`Marked share of added entries: ${wave17Share(depth.memoryShare)}`}
      />
      {pasted.length === 0 && (
        <p className="vp-tools-note">
          No past entries added yet. Add a few marked entries above
          and their anchors, eras, and stated times will be counted
          here.
        </p>
      )}
      <Wave17Chips
        label="Entry shapes"
        items={depth.shapes.filter((shape) => shape.entries > 0).map((shape) =>
          `${shape.label} ×${shape.entries}`)}
        emptyText="no marked entries yet."
      />
      <Wave17Chips
        label="Length bands"
        items={depth.lengthBands.filter((band) => band.entries > 0).map((band) =>
          `${band.label} ×${band.entries}`)}
        emptyText="no marked entries yet."
      />
      {labelRows(
        "Anchors you named",
        "Remembered moments in your words, and how they recur.",
        depth.anchors,
        "No anchors named on marked entries yet.",
      )}
      {depth.anchorCoOccurrence.length > 0 && (
        <Wave17Chips
          label="Anchors named together"
          items={depth.anchorCoOccurrence.map((pair) =>
            `${pair.first} + ${pair.second} ×${pair.count}`)}
          emptyText="no anchor pair shares an entry yet."
        />
      )}
      {labelRows(
        "Eras you named",
        "Era labels as you wrote them; they enrich, never mark.",
        depth.eras,
        "No eras named on marked entries yet.",
      )}
      {labelRows(
        "People you named",
        "People labels as you wrote them; never merged or inferred.",
        depth.people,
        "No people named on marked entries yet.",
      )}
      {labelRows(
        "Places you named",
        "Place labels as you wrote them; never merged or inferred.",
        depth.places,
        "No places named on marked entries yet.",
      )}

      <SectionHeading
        title="How far back, as you stated it"
        explanation="Remembered year or age-then, only where you stated them."
      />
      <div className="vp-tools-stats">
        <StatCard name="Dated entries" value={String(depth.datedEntries)} explanation={depth.earliestRememberedYear ? `${depth.earliestRememberedYear} to ${depth.latestRememberedYear}.` : "No remembered year stated yet."} />
        <StatCard name="Median distance" value={depth.medianDistanceYears === null ? "not measured" : `${formatNumber(depth.medianDistanceYears)} years`} explanation="Calendar-year difference, not exact elapsed time." />
        <StatCard name="Age-then entries" value={String(depth.ageTaggedEntries)} explanation={depth.minAgeThen === null ? "No age-then stated yet." : `Ages ${depth.minAgeThen} to ${depth.maxAgeThen} then.`} />
        <StatCard name="Future-dated marks" value={String(depth.futureWhenEntries)} explanation="Counted and set aside, never silently used." />
      </div>
      <Wave17Chips
        label="Distance bands"
        items={depth.distanceBands.filter((band) => band.entries > 0).map((band) =>
          `${band.label} ×${band.entries}`)}
        emptyText="no dated entries yet."
      />
      <Wave17Chips
        label="Age-then bands"
        items={depth.ageBands.filter((band) => band.entries > 0).map((band) =>
          `${band.label} ×${band.entries}`)}
        emptyText="no age-then marks yet."
      />

      <SectionHeading
        title="Wording on marked entries"
        explanation="Sensory lists, uncertainty, certainty, and then/now framing."
      />
      <div className="vp-tools-stats">
        <StatCard name="Sensory entries" value={String(depth.sensoryEntries)} explanation={`${wave17Share(depth.sensoryShare)} carry a sensory list hit.`} />
        <StatCard name="Uncertainty wording" value={String(depth.totalUncertaintyPhrases)} explanation={`Across ${depth.uncertaintyEntries} entries.`} />
        <StatCard name="Certainty wording" value={String(depth.totalCertaintyPhrases)} explanation={`Across ${depth.certaintyEntries} entries.`} />
        <StatCard name="Then-and-now entries" value={String(depth.thenAndNowEntries)} explanation="Both framing phrase sets in one entry." />
      </div>
      <Wave17Chips
        label="Senses across marked entries"
        items={depth.senses.map((sense) =>
          `${sense.label}: ${sense.entries} entries, ${sense.hits} hits`)}
        emptyText="no marked entries yet."
      />
      {depth.moodCoTags.length > 0 && (
        <Wave17Chips
          label="Mood words tagged beside memory entries"
          items={depth.moodCoTags.map((tag) => `${tag.label} ×${tag.entries}`)}
          emptyText="no mood words tagged yet."
        />
      )}
      {depth.periods.length > 0 && (
        <>
          <SectionHeading
            title="Months"
            explanation="Marked entries month by month; quiet months subtract nothing."
          />
          <ul className="vp-tools-list">
            {depth.periods.slice(0, WAVE18_ROW_CAP).map((period) => (
              <li key={period.key} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">{period.label}</span>
                  <span className="vp-tools-row__text">
                    {period.memoryEntries} memory entries on {period.memoryDays} days,{" "}
                    {period.words} words, {period.distinctAnchors} anchors.
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
    </section>
  );
}

/* ---------------- Dream depth (dreamDepth) ---------------- */

interface PastedDreamEntry {
  id: string;
  dateKey: string;
  text: string;
  marked: boolean;
  motifs: string;
  people: string;
  places: string;
  kinds: string;
  waking: string;
  night: string;
  clarity: string;
}

function DreamSection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisMotifs, setThisMotifs] = useState("");
  const [thisPeople, setThisPeople] = useState("");
  const [thisPlaces, setThisPlaces] = useState("");
  const [thisKinds, setThisKinds] = useState("");
  const [thisWaking, setThisWaking] = useState("");
  const [thisNight, setThisNight] = useState("");
  const [thisRecall, setThisRecall] = useState("");
  const [thisClarity, setThisClarity] = useState("");
  const [pasted, setPasted] = useState<PastedDreamEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [text, setText] = useState("");
  const [marked, setMarked] = useState(true);
  const [motifs, setMotifs] = useState("");
  const [people, setPeople] = useState("");
  const [places, setPlaces] = useState("");
  const [kinds, setKinds] = useState("");
  const [waking, setWaking] = useState("");
  const [night, setNight] = useState("");
  const [clarity, setClarity] = useState("");
  const [status, setStatus] = useState("");

  const thisProfile = useMemo(
    () => profileDreamEntry({
      id: "this-piece",
      title: "",
      bodyText: props.documentText,
      createdAt: 0,
      updatedAt: 0,
      dream: thisMarked ? true : undefined,
      dreamMotifs: wave17Words(thisMotifs),
      dreamPeople: wave17Words(thisPeople),
      dreamPlaces: wave17Words(thisPlaces),
      dreamKinds: wave17Words(thisKinds),
      wakingFeelings: wave17Words(thisWaking),
      dreamNight: thisNight.trim() || undefined,
      recall: thisRecall.trim() || undefined,
      clarity: wave18Num(thisClarity),
    }),
    [props.documentText, thisMarked, thisMotifs, thisPeople, thisPlaces,
      thisKinds, thisWaking, thisNight, thisRecall, thisClarity],
  );

  const depth = useMemo(
    () => dreamDepth(
      pasted.map((entry): DreamEntry => {
        const at = new Date(`${entry.dateKey}T12:00:00`).getTime();
        return {
          id: entry.id,
          title: "",
          bodyText: entry.text,
          createdAt: at,
          updatedAt: at,
          dream: entry.marked ? true : undefined,
          dreamMotifs: wave17Words(entry.motifs),
          dreamPeople: wave17Words(entry.people),
          dreamPlaces: wave17Words(entry.places),
          dreamKinds: wave17Words(entry.kinds),
          wakingFeelings: wave17Words(entry.waking),
          dreamNight: entry.night.trim() || undefined,
          clarity: wave18Num(entry.clarity),
        };
      }),
      { today: localDateKey(new Date()) },
    ),
    [pasted],
  );

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so the days line up honestly.");
      return;
    }
    if (text.trim() === "" && !marked && motifs.trim() === "") {
      setStatus("Paste an entry's text, or mark it, or name a motif — otherwise it counts as nothing here.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `dream-${entries.length + 1}-${date}`,
      dateKey: date, text, marked, motifs, people, places, kinds,
      waking, night, clarity,
    }]);
    setText("");
    setStatus(
      marked || motifs.trim() !== ""
        ? `Entry from ${date} added as marked dream writing. Patterns below now count it.`
        : `Entry from ${date} added with no dream mark. It counts as unmarked; its text is not read.`,
    );
  };

  const profile = thisProfile.profile;
  const labelRows = (
    title: string,
    explanation: string,
    rows: readonly {
      label: string; entries: number; days: number; share: number;
      firstSeen: string; lastSeen: string; returnsAfterQuiet: number;
    }[],
    emptyText: string,
  ): JSX.Element => (
    <Wave19Rows
      title={title}
      explanation={explanation}
      emptyText={emptyText}
      rows={rows.map((row) => ({
        name: row.label,
        text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}), ` +
          `${row.firstSeen} to ${row.lastSeen}` +
          (row.returnsAfterQuiet > 0
            ? `, named again after a long quiet gap ${row.returnsAfterQuiet} times`
            : "") + ".",
      }))}
    />
  );

  return (
    <section className="vp-tools-stack vp-tools-wave19-section" aria-label="Dream patterns">
      <SectionHeading
        title="Dream patterns: what you marked, counted plainly"
        explanation="Marked entries, motifs, people, places, kinds, and stated nights."
      />
      <p className="vp-tools-note">{DREAM_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        An entry counts only when you mark it or name a motif; body
        text never creates a mark, and people, places, or kinds alone
        do not mark one either. Names stay in your words and are never
        merged. This sheet receives no journal entries, so it reads
        this piece only if you mark it, plus entries you add below.
        What you add stays in this sheet until you close it.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="This piece"
        explanation="Read as one dream entry only if you mark it below."
      />
      {wave18Toggle({
        label: "This piece is dream writing",
        text: "Your mark is the whole signal; naming a motif also marks it.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-dream-this-motifs" label="Motifs, your words (comma-separated)" value={thisMotifs} placeholder="For example “flying, the flooded house”" onChange={setThisMotifs} />
      <Wave17TextField id="vp-tools-dream-this-people" label="People named (comma-separated, optional)" value={thisPeople} placeholder="Your words, never merged" onChange={setThisPeople} />
      <Wave17TextField id="vp-tools-dream-this-places" label="Places named (comma-separated, optional)" value={thisPlaces} placeholder="Your words, never inferred" onChange={setThisPlaces} />
      <Wave17TextField id="vp-tools-dream-this-kinds" label="Kinds (comma-separated, optional)" value={thisKinds} placeholder="For example “lucid, fragment” — your word decides" onChange={setThisKinds} />
      <Wave17TextField id="vp-tools-dream-this-waking" label="Waking feelings (comma-separated, optional)" value={thisWaking} placeholder="As you name them" onChange={setThisWaking} />
      <Wave17TextField id="vp-tools-dream-this-night" label="Dream night you state (optional)" value={thisNight} placeholder="YYYY-MM-DD" type="date" onChange={setThisNight} />
      <Wave17TextField id="vp-tools-dream-this-recall" label="Recall, your word (optional)" value={thisRecall} placeholder="For example “fragment” or “most of it”" onChange={setThisRecall} />
      <Wave17TextField id="vp-tools-dream-this-clarity" label="Clarity, your 1–5 mark (optional)" value={thisClarity} placeholder="Your scale, counted as stated" type="number" onChange={setThisClarity} />
      {profile ? (
        <>
          <div className="vp-tools-stats">
            <StatCard name="Words" value={String(profile.words)} explanation={`${profile.paragraphs} paragraphs, ${profile.sentences} sentences.`} />
            <StatCard name="Senses with word-list hits" value={`${profile.sensesPresent} of 5`} explanation="Small authored lists; metaphor can slip through." />
            <StatCard name="Recall-gap phrases" value={String(profile.recallGapPhrases)} explanation="Wording counts only, never a recall verdict." />
            <StatCard name="Lucidity phrases" value={String(profile.lucidityPhrases)} explanation="Wording only; only your kind mark names it lucid." />
          </div>
          <Wave17Chips
            label="Sensory word-list hits"
            items={profile.senses.map((sense) => `${sense.label} ×${sense.hits}`)}
            emptyText="no sensory list words read."
          />
          <p className="vp-tools-note">
            Transition phrases {profile.transitionPhrases}, waking
            phrases {profile.wakingPhrases}, quoted spans{" "}
            {profile.quotedSpans}, questions {profile.questions}.
          </p>
        </>
      ) : (
        <p className="vp-tools-note">
          Not marked, so this piece's text is not profiled here at
          all. Mark it, or name a motif, to read its wording.
        </p>
      )}

      <SectionHeading
        title="Add a past entry"
        explanation="Paste an entry with its day and your marks; it stays in this sheet."
      />
      <Wave17TextField id="vp-tools-dream-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave19TextArea
        id="vp-tools-dream-text"
        label="Entry text"
        value={text}
        placeholder="Paste the entry here. It is read only if you mark it."
        onChange={setText}
      />
      {wave18Toggle({
        label: "This entry is dream writing",
        text: "Off counts it as unmarked; its text stays unread here.",
        pressed: marked,
        onToggle: () => setMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-dream-motifs" label="Motifs (comma-separated, optional)" value={motifs} placeholder="Named by you, in your words" onChange={setMotifs} />
      <Wave17TextField id="vp-tools-dream-people" label="People named (comma-separated, optional)" value={people} placeholder="Your words, never merged" onChange={setPeople} />
      <Wave17TextField id="vp-tools-dream-places" label="Places named (comma-separated, optional)" value={places} placeholder="Your words, never inferred" onChange={setPlaces} />
      <Wave17TextField id="vp-tools-dream-kinds" label="Kinds (comma-separated, optional)" value={kinds} placeholder="Your word decides the kind" onChange={setKinds} />
      <Wave17TextField id="vp-tools-dream-waking" label="Waking feelings (comma-separated, optional)" value={waking} placeholder="As you name them" onChange={setWaking} />
      <Wave17TextField id="vp-tools-dream-night" label="Dream night you state (optional)" value={night} placeholder="YYYY-MM-DD" type="date" onChange={setNight} />
      <Wave17TextField id="vp-tools-dream-clarity" label="Clarity, your 1–5 mark (optional)" value={clarity} placeholder="Your scale, counted as stated" type="number" onChange={setClarity} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this entry
      </button>
      {pasted.length > 0 && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={() => { setPasted([]); setStatus("Added entries cleared from this sheet."); }}
        >
          Clear added entries ({pasted.length})
        </button>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Marked dream entries" value={String(depth.dreamEntries)} explanation={`Of ${depth.countedEntries} entries counted here.`} />
        <StatCard name="Days with a marked entry" value={String(depth.dreamDays)} explanation="Days add up; quiet stretches subtract nothing." />
        <StatCard name="Distinct motifs" value={String(depth.distinctMotifs)} explanation={`${depth.recurringMotifs} named more than once, in your words.`} />
        <StatCard name="Words in marked entries" value={String(depth.totalWords)} explanation={`Mean ${formatNumber(depth.meanWords)} words per marked entry.`} />
      </div>
      {labelRows("Motifs you named", "Each motif as you worded it, with the days it was named on.", depth.motifs, "No motifs named yet. Naming one also marks its entry.")}
      {depth.motifCoOccurrence.length > 0 && (
        <Wave19Rows
          title="Motifs named together"
          explanation="Pairs of your motif names appearing in the same marked entry."
          emptyText="No motif pair shares an entry yet."
          rows={depth.motifCoOccurrence.map((pair) => ({
            name: `${pair.first} + ${pair.second}`,
            text: `Named together in ${pair.count} marked entries.`,
          }))}
        />
      )}
      {labelRows("People you named", "People named in marked entries, in your words.", depth.people, "No people named in marked entries yet.")}
      {labelRows("Places you named", "Places named in marked entries, in your words.", depth.places, "No places named in marked entries yet.")}
      {labelRows("Kinds you named", "Kinds come only from your marks, never from wording.", depth.kinds, "No kinds named yet.")}
      {labelRows("Waking feelings you named", "Feelings on waking, as you named them.", depth.wakingFeelings, "No waking feelings named yet.")}
      <p className="vp-tools-note">
        {depth.nightDatedEntries > 0
          ? `Dream nights stated on ${depth.nightDatedEntries} marked entries` +
            (depth.medianLagDays !== null
              ? `; the middle recording lag is ${depth.medianLagDays} calendar days.`
              : ".")
          : "No dream nights stated yet, so no recording lag is read."}
        {depth.futureNightEntries > 0
          ? ` ${depth.futureNightEntries} stated nights fall after their entry day and are set aside.`
          : ""}
      </p>
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(dreamDepthText(depth), "Copied the dream patterns.", setStatus)}
      >
        Copy dream patterns
      </button>
    </section>
  );
}

/* ---------------- Goal patterns (goalDepth) ---------------- */

interface PastedGoalEntry {
  id: string;
  dateKey: string;
  text: string;
  marked: boolean;
  names: string;
  statusKind: string;
  horizon: string;
  areas: string;
  progress: string;
  targetDate: string;
  nextSteps: string;
  milestones: string;
  moods: string;
}

function GoalSection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisNames, setThisNames] = useState("");
  const [thisStatus, setThisStatus] = useState("");
  const [thisHorizon, setThisHorizon] = useState("");
  const [thisAreas, setThisAreas] = useState("");
  const [thisProgress, setThisProgress] = useState("");
  const [thisTarget, setThisTarget] = useState("");
  const [thisSteps, setThisSteps] = useState("");
  const [thisMilestones, setThisMilestones] = useState("");
  const [pasted, setPasted] = useState<PastedGoalEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [text, setText] = useState("");
  const [marked, setMarked] = useState(true);
  const [names, setNames] = useState("");
  const [statusKind, setStatusKind] = useState("");
  const [horizon, setHorizon] = useState("");
  const [areas, setAreas] = useState("");
  const [progress, setProgress] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [nextSteps, setNextSteps] = useState("");
  const [milestones, setMilestones] = useState("");
  const [moods, setMoods] = useState("");
  const [returnQuietDays, setReturnQuietDays] = useState("");
  const [status, setStatus] = useState("");

  const thisProfile = useMemo(
    () => profileGoalEntry({
      id: "this-piece",
      title: "",
      bodyText: props.documentText,
      createdAt: 0,
      updatedAt: 0,
      goal: thisMarked ? true : undefined,
      goalNames: wave17Words(thisNames),
      goalStatus: thisStatus || undefined,
      goalHorizon: thisHorizon || undefined,
      goalArea: wave17Words(thisAreas),
      goalProgress: thisProgress.trim() || undefined,
      goalTargetDate: thisTarget || undefined,
      nextStep: wave17Words(thisSteps),
      goalMilestone: wave17Words(thisMilestones),
    }),
    [props.documentText, thisMarked, thisNames, thisStatus, thisHorizon,
      thisAreas, thisProgress, thisTarget, thisSteps, thisMilestones],
  );

  const depth = useMemo(
    () => goalDepth(
      pasted.map((entry): GoalEntry => {
        const at = new Date(`${entry.dateKey}T12:00:00`).getTime();
        return {
          id: entry.id,
          title: "",
          bodyText: entry.text,
          createdAt: at,
          updatedAt: at,
          goal: entry.marked ? true : undefined,
          goalNames: wave17Words(entry.names),
          goalStatus: entry.statusKind || undefined,
          goalHorizon: entry.horizon || undefined,
          goalArea: wave17Words(entry.areas),
          goalProgress: entry.progress.trim() || undefined,
          goalTargetDate: entry.targetDate || undefined,
          nextStep: wave17Words(entry.nextSteps),
          goalMilestone: wave17Words(entry.milestones),
          mood: wave17Words(entry.moods),
        };
      }),
      {
        today: localDateKey(new Date()),
        returnQuietDays: wave18Num(returnQuietDays),
      },
    ),
    [pasted, returnQuietDays],
  );

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so the days line up honestly.");
      return;
    }
    if (text.trim() === "" && !marked && names.trim() === "") {
      setStatus("Paste an entry's text, or mark it, or name a goal — otherwise it counts as nothing here.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `goal-${entries.length + 1}-${date}`,
      dateKey: date, text, marked, names, statusKind, horizon, areas,
      progress, targetDate, nextSteps, milestones, moods,
    }]);
    setText("");
    setStatus(
      marked || names.trim() !== ""
        ? `Entry from ${date} added as marked goal writing. Patterns below now count it.`
        : `Entry from ${date} added with no goal mark. It counts as unmarked; its text is not read.`,
    );
  };

  const profile = thisProfile.profile;
  const labelRows = (
    title: string,
    explanation: string,
    rows: readonly {
      label: string; entries: number; days: number; share: number;
      firstSeen: string; lastSeen: string;
    }[],
    emptyText: string,
  ): JSX.Element => (
    <Wave19Rows
      title={title}
      explanation={explanation}
      emptyText={emptyText}
      rows={rows.map((row) => ({
        name: row.label,
        text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}), ` +
          `${row.firstSeen} to ${row.lastSeen}.`,
      }))}
    />
  );
  const statusOptions = [
    { value: "", label: "Not recorded" },
    ...GOAL_STATUSES.map((value) => ({ value, label: GOAL_STATUS_LABELS[value] })),
  ];
  const horizonOptions = [
    { value: "", label: "Not recorded" },
    ...GOAL_HORIZONS.map((value) => ({ value, label: GOAL_HORIZON_LABELS[value] })),
  ];

  return (
    <section className="vp-tools-stack vp-tools-wave20-section" aria-label="Goal patterns">
      <SectionHeading
        title="Goal patterns: what you marked, counted plainly"
        explanation="Named goals, statuses, horizons, progress marks, and next steps."
      />
      <p className="vp-tools-note">{GOAL_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        An entry counts only when you mark it or name a goal; body
        text never creates a mark, and a target date that has
        passed is reported beside your latest status, never as a
        verdict. This sheet receives no journal entries, so it
        reads this piece only if you mark it, plus entries you add
        below. What you add stays here until you close it. This is
        separate from Goals &amp; sessions, which counts process
        goals against targets you chose.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="This piece"
        explanation="Read as one goal entry only if you mark it below."
      />
      {wave18Toggle({
        label: "This piece is goal writing",
        text: "Your mark is the whole signal; naming a goal also marks it.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-goal-this-names" label="Goals named here (comma-separated)" value={thisNames} placeholder="Your own names, kept as written" onChange={setThisNames} />
      <Wave17Select id="vp-tools-goal-this-status" label="Status you record" value={thisStatus} options={statusOptions} onChange={setThisStatus} />
      <Wave17Select id="vp-tools-goal-this-horizon" label="Horizon you record" value={thisHorizon} options={horizonOptions} onChange={setThisHorizon} />
      <Wave17TextField id="vp-tools-goal-this-areas" label="Life areas (comma-separated, optional)" value={thisAreas} placeholder="For example health, writing" onChange={setThisAreas} />
      <Wave17TextField id="vp-tools-goal-this-progress" label="Your progress mark, 0–100 (optional)" value={thisProgress} placeholder="Your number; never derived here" type="number" onChange={setThisProgress} />
      <Wave17TextField id="vp-tools-goal-this-target" label="Target date you wrote down (optional)" value={thisTarget} placeholder="A date, not a deadline verdict" type="date" onChange={setThisTarget} />
      <Wave17TextField id="vp-tools-goal-this-steps" label="Next steps named (comma-separated, optional)" value={thisSteps} placeholder="The next small moves, in your words" onChange={setThisSteps} />
      <Wave17TextField id="vp-tools-goal-this-milestones" label="Milestones noted (comma-separated, optional)" value={thisMilestones} placeholder="Marks along the way, in your words" onChange={setThisMilestones} />
      {profile ? (
        <p className="vp-tools-note">
          This piece as marked: {profile.words} words,{" "}
          {profile.listItems} list items ({profile.checkedItems} of{" "}
          {profile.checklistItems} checklist boxes ticked — a count,
          never a progress percent)
          {profile.shapes.length > 0
            ? `; shapes: ${profile.shapes.map((shape) => GOAL_SHAPE_LABELS[shape].toLowerCase()).join(", ")}`
            : ""}.
        </p>
      ) : (
        <p className="vp-tools-note">
          Not marked, so this piece's text is not read as goal
          writing here.
        </p>
      )}

      <SectionHeading
        title="Add a past entry"
        explanation="Paste one entry with its day and the marks you gave it."
      />
      <Wave17TextField id="vp-tools-goal-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave19TextArea
        id="vp-tools-goal-text"
        label="Entry text"
        value={text}
        placeholder="Paste the entry as written; lists and checklists keep their shape"
        onChange={setText}
      />
      {wave18Toggle({
        label: "This entry is goal writing",
        text: "Off counts it as unmarked; its text is then not read.",
        pressed: marked,
        onToggle: () => setMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-goal-names" label="Goals named (comma-separated)" value={names} placeholder="Your own names, kept as written" onChange={setNames} />
      <Wave17Select id="vp-tools-goal-status" label="Status you recorded" value={statusKind} options={statusOptions} onChange={setStatusKind} />
      <Wave17Select id="vp-tools-goal-horizon" label="Horizon you recorded" value={horizon} options={horizonOptions} onChange={setHorizon} />
      <Wave17TextField id="vp-tools-goal-areas" label="Life areas (comma-separated, optional)" value={areas} placeholder="For example health, writing" onChange={setAreas} />
      <Wave17TextField id="vp-tools-goal-progress" label="Your progress mark, 0–100 (optional)" value={progress} placeholder="Your number; never derived here" type="number" onChange={setProgress} />
      <Wave17TextField id="vp-tools-goal-entry-target" label="Target date you wrote down (optional)" value={targetDate} placeholder="A date, not a deadline verdict" type="date" onChange={setTargetDate} />
      <Wave17TextField id="vp-tools-goal-steps" label="Next steps named (comma-separated, optional)" value={nextSteps} placeholder="The next small moves, in your words" onChange={setNextSteps} />
      <Wave17TextField id="vp-tools-goal-milestones" label="Milestones noted (comma-separated, optional)" value={milestones} placeholder="Marks along the way, in your words" onChange={setMilestones} />
      <Wave17TextField id="vp-tools-goal-moods" label="Mood words you tagged (comma-separated, optional)" value={moods} placeholder="Counted beside goals, never as a cause" onChange={setMoods} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this entry
      </button>
      <Wave17TextField id="vp-tools-goal-return-days" label="Quiet days before a re-naming counts as a return (optional)" value={returnQuietDays} placeholder="Default 30 days" type="number" onChange={setReturnQuietDays} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.marked || entry.names.trim() !== ""
                    ? `Marked goal writing${entry.names.trim() ? `: ${entry.names}` : ""}`
                    : "Unmarked; text not read"}
                  {entry.text.trim() ? ` · ${snippetOf(entry.text, 80)}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => setPasted((entries) =>
                  entries.filter((item) => item.id !== entry.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Goal entries" value={String(depth.goalEntries)} explanation={`Of ${depth.countedEntries} counted entries you added.`} />
        <StatCard name="Goal-writing days" value={String(depth.goalDays)} explanation="Distinct days; quiet stretches subtract nothing." />
        <StatCard name="Goals named" value={String(depth.distinctNames)} explanation={`${depth.recurringNames} named more than once.`} />
        <StatCard name="Mean entry length" value={`${formatNumber(depth.meanWords)} words`} explanation={`Median ${formatNumber(depth.medianWords)} words across goal entries.`} />
      </div>
      <p className="vp-tools-note">{depth.label}</p>
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      <Wave19Rows
        title="Named goals over time"
        explanation="Each name's entries, span, latest status, and progress marks."
        emptyText="Name a goal on an added entry to trace it here."
        rows={depth.names.map((trace) => ({
          name: trace.label,
          text: `${trace.entries} entries on ${trace.days} days, ` +
            `${trace.firstSeen} to ${trace.lastSeen}` +
            (trace.latestStatus
              ? `; latest status ${GOAL_STATUS_LABELS[trace.latestStatus].toLowerCase()}`
              : "; no status recorded") +
            (trace.latestProgress !== null
              ? `; progress mark ${trace.latestProgress}`
              : "") +
            (trace.latestTargetDate
              ? `; target date ${trace.latestTargetDate}`
              : "") +
            (trace.returnsAfterQuiet > 0
              ? `; named again after a long quiet gap ${trace.returnsAfterQuiet} times`
              : "") + ".",
        }))}
      />
      <Wave19Rows
        title="Statuses and horizons recorded"
        explanation="Your words as recorded; unrecorded entries are stated too."
        emptyText="No status or horizon recorded on added entries yet."
        rows={[
          ...depth.statusCounts
            .filter((count) => count.entries > 0)
            .map((count) => ({
              name: `Status: ${count.label}`,
              text: `${count.entries} entries (${wave17Share(count.share)} of status-tagged).`,
            })),
          ...depth.horizonCounts
            .filter((count) => count.entries > 0)
            .map((count) => ({
              name: `Horizon: ${count.label}`,
              text: `${count.entries} entries (${wave17Share(count.share)} of horizon-tagged).`,
            })),
          ...(depth.goalEntries > 0
            ? [{
                name: "Not recorded",
                text: `${depth.statusUntaggedEntries} goal entries with no status, ` +
                  `${depth.horizonUntaggedEntries} with no horizon.`,
              }]
            : []),
        ]}
      />
      {labelRows(
        "Life areas named",
        "Areas in your words, with the entries and days carrying them.",
        depth.areas,
        "No life area named on added entries yet.",
      )}
      {labelRows(
        "Next steps named",
        "Next steps in your words; naming one is the whole signal.",
        depth.nextSteps,
        "No next step named on added entries yet.",
      )}
      {labelRows(
        "Milestones noted",
        "Milestones in your words, counted where you noted them.",
        depth.milestones,
        "No milestone noted on added entries yet.",
      )}
      <Wave19Rows
        title="Progress marks and target dates"
        explanation="Your marks as bands, and where your target dates sit."
        emptyText="No progress mark or target date recorded yet."
        rows={[
          ...depth.progressBands
            .filter((band) => band.entries > 0)
            .map((band) => ({
              name: band.label,
              text: `${band.entries} entries (${wave17Share(band.share)} of progress-marked).`,
            })),
          ...(depth.targetDates.entries > 0
            ? [{
                name: "Target dates",
                text: `${depth.targetDates.entries} entries carry one; ` +
                  `${depth.targetDates.namesWithTargetAhead} named goals ahead, ` +
                  `${depth.targetDates.namesWithTargetToday} today, ` +
                  `${depth.targetDates.namesWithTargetBeforeToday} before today, ` +
                  "each beside its latest status above.",
              }]
            : []),
        ]}
      />
      <Wave19Rows
        title="Entry shapes"
        explanation="Lists, checklists, paragraphs, and length bands as written."
        emptyText="Add a marked entry to read its shape here."
        rows={[
          ...depth.shapes
            .filter((shape) => shape.entries > 0)
            .map((shape) => ({
              name: shape.label,
              text: `${shape.entries} goal entries (${wave17Share(shape.share)}).`,
            })),
          ...depth.lengthBands
            .filter((band) => band.entries > 0)
            .map((band) => ({
              name: band.label,
              text: `${band.entries} goal entries (${wave17Share(band.share)}).`,
            })),
        ]}
      />
      {depth.periods.length > 0 && (
        <Wave19Rows
          title="Months"
          explanation="Goal entries month by month, empty months included."
          emptyText="No months read yet."
          rows={depth.periods.map((period) => ({
            name: period.label,
            text: `${period.goalEntries} goal entries on ${period.goalDays} days, ` +
              `${period.words} words, ${period.distinctNames} goals named.`,
          }))}
        />
      )}
      {depth.moodCoTags.length > 0 && (
        <Wave17Chips
          label="Mood words tagged beside goals"
          items={depth.moodCoTags.map((tag) => `${tag.label} ×${tag.entries}`)}
          emptyText="none tagged."
        />
      )}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          goalDepthText(depth),
          "Copied the goal patterns sheet.",
          setStatus,
        )}
      >
        Copy goal patterns
      </button>
    </section>
  );
}

/* ---------------- Timeline patterns (timelineDepth) ---------------- */

interface PastedTimelineEntry {
  id: string;
  dateKey: string;
  text: string;
  marked: boolean;
  milestones: string;
  turningPoints: string;
  eras: string;
  chapters: string;
  anniversaries: string;
  kind: string;
  people: string;
  places: string;
  eventDate: string;
  moods: string;
}

function TimelineSection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisMilestones, setThisMilestones] = useState("");
  const [thisEras, setThisEras] = useState("");
  const [thisKind, setThisKind] = useState("");
  const [thisEventDate, setThisEventDate] = useState("");
  const [pasted, setPasted] = useState<PastedTimelineEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [text, setText] = useState("");
  const [marked, setMarked] = useState(true);
  const [milestones, setMilestones] = useState("");
  const [turningPoints, setTurningPoints] = useState("");
  const [eras, setEras] = useState("");
  const [chapters, setChapters] = useState("");
  const [anniversaries, setAnniversaries] = useState("");
  const [kind, setKind] = useState("");
  const [people, setPeople] = useState("");
  const [places, setPlaces] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [moods, setMoods] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [returnQuietDays, setReturnQuietDays] = useState("");
  const [status, setStatus] = useState("");

  const thisProfile = useMemo(
    () => profileTimelineEntry({
      id: "this-piece",
      title: "",
      bodyText: props.documentText,
      createdAt: 0,
      updatedAt: 0,
      timeline: thisMarked ? true : undefined,
      milestones: wave17Words(thisMilestones),
      eras: wave17Words(thisEras),
      timelineKind: thisKind || undefined,
      eventDate: thisEventDate || undefined,
    }),
    [props.documentText, thisMarked, thisMilestones, thisEras, thisKind, thisEventDate],
  );

  const depth = useMemo(
    () => timelineDepth(
      pasted.map((entry): TimelineEntry => {
        const at = new Date(`${entry.dateKey}T12:00:00`).getTime();
        return {
          id: entry.id,
          title: "",
          bodyText: entry.text,
          createdAt: at,
          updatedAt: at,
          timeline: entry.marked ? true : undefined,
          milestones: wave17Words(entry.milestones),
          turningPoints: wave17Words(entry.turningPoints),
          eras: wave17Words(entry.eras),
          chapters: wave17Words(entry.chapters),
          anniversaries: wave17Words(entry.anniversaries),
          timelineKind: entry.kind || undefined,
          timelinePeople: wave17Words(entry.people),
          timelinePlaces: wave17Words(entry.places),
          eventDate: entry.eventDate || undefined,
          mood: wave17Words(entry.moods),
        };
      }),
      {
        today: localDateKey(new Date()),
        from: from || undefined,
        to: to || undefined,
        returnQuietDays: wave18Num(returnQuietDays),
      },
    ),
    [pasted, from, to, returnQuietDays],
  );

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so the days line up honestly.");
      return;
    }
    if (text.trim() === "" && !marked && milestones.trim() === "" && eras.trim() === "") {
      setStatus("Paste an entry's text, or mark it, or name a milestone or era first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `timeline-${entries.length + 1}-${date}`,
      dateKey: date, text, marked, milestones, turningPoints, eras,
      chapters, anniversaries, kind, people, places, eventDate, moods,
    }]);
    setText("");
    setStatus(
      marked || milestones.trim() !== "" || eras.trim() !== ""
        ? `Entry from ${date} added as a timeline anchor. Patterns below now count it.`
        : `Entry from ${date} added with no anchor mark. It counts as unanchored.`,
    );
  };

  const profile = thisProfile.profile;
  const traceRows = (
    title: string,
    explanation: string,
    rows: readonly {
      label: string; entries: number; days: number; share: number;
      firstSeen: string; lastSeen: string; returnsAfterQuiet: number;
    }[],
    emptyText: string,
  ): JSX.Element => (
    <Wave19Rows
      title={title}
      explanation={explanation}
      emptyText={emptyText}
      rows={rows.map((row) => ({
        name: row.label,
        text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}), ` +
          `${row.firstSeen} to ${row.lastSeen}` +
          (row.returnsAfterQuiet > 0
            ? `; named again after quiet ${row.returnsAfterQuiet} times.`
            : "."),
      }))}
    />
  );
  const kindOptions = [
    { value: "", label: "Not recorded" },
    ...TIMELINE_KINDS.map((value) => ({ value, label: TIMELINE_KIND_LABELS[value] })),
  ];

  return (
    <section className="vp-tools-stack vp-tools-wave21-section" aria-label="Timeline patterns">
      <SectionHeading
        title="Timeline: anchors you marked, counted plainly"
        explanation="Milestones, turning points, eras, chapters, anniversaries."
      />
      <p className="vp-tools-note">{TIMELINE_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        An entry is an anchor only when you mark it or name a
        milestone, era, chapter, or anniversary; its wording
        never creates a mark, and names stay in your own words.
        This sheet receives no journal entries, so it reads this
        piece only if you mark it, plus entries you add below.
        What you add stays here until you close it.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="This piece"
        explanation="Read as one timeline entry only if you mark it below."
      />
      {wave18Toggle({
        label: "This piece is a timeline anchor",
        text: "Your mark is the whole signal; naming a milestone also marks it.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-timeline-this-milestones" label="Milestones named here (comma-separated)" value={thisMilestones} placeholder="Your own names, kept as written" onChange={setThisMilestones} />
      <Wave17TextField id="vp-tools-timeline-this-eras" label="Eras named here (comma-separated, optional)" value={thisEras} placeholder="For example city-years" onChange={setThisEras} />
      <Wave17Select id="vp-tools-timeline-this-kind" label="Kind you record" value={thisKind} options={kindOptions} onChange={setThisKind} />
      <Wave17TextField id="vp-tools-timeline-this-event" label="Date this entry is about (optional)" value={thisEventDate} placeholder="The stated event date, as written" type="date" onChange={setThisEventDate} />
      {profile ? (
        <p className="vp-tools-note">
          This piece as marked: {profile.words} words,{" "}
          {profile.sentences} sentences
          {profile.shapes.length > 0
            ? `; shapes: ${profile.shapes.map((shape) => TIMELINE_SHAPE_LABELS[shape].toLowerCase()).join(", ")}`
            : ""}
          {`; past-frame phrases ${profile.pastFramePhrases}, ` +
            `present-frame ${profile.presentFramePhrases}, ` +
            `forward-looking ${profile.forwardPhrases} — wording counts only.`}
        </p>
      ) : (
        <p className="vp-tools-note">
          Not marked, so this piece's text is not read as a
          timeline anchor here.
        </p>
      )}

      <SectionHeading
        title="Add a past entry"
        explanation="Paste one entry with its day and the marks you gave it."
      />
      <Wave17TextField id="vp-tools-timeline-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave19TextArea
        id="vp-tools-timeline-text"
        label="Entry text"
        value={text}
        placeholder="Paste the entry as written"
        onChange={setText}
      />
      {wave18Toggle({
        label: "This entry is a timeline anchor",
        text: "Off counts it as unanchored; its text is then not read.",
        pressed: marked,
        onToggle: () => setMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-timeline-milestones" label="Milestones named (comma-separated)" value={milestones} placeholder="Your own names, kept as written" onChange={setMilestones} />
      <Wave17TextField id="vp-tools-timeline-turning" label="Turning points named (comma-separated, optional)" value={turningPoints} placeholder="Named by you, never detected here" onChange={setTurningPoints} />
      <Wave17TextField id="vp-tools-timeline-eras" label="Eras named (comma-separated, optional)" value={eras} placeholder="For example city-years" onChange={setEras} />
      <Wave17TextField id="vp-tools-timeline-chapters" label="Chapters named (comma-separated, optional)" value={chapters} placeholder="Your chapter names, in order" onChange={setChapters} />
      <Wave17TextField id="vp-tools-timeline-anniversaries" label="Anniversaries named (comma-separated, optional)" value={anniversaries} placeholder="Dates you mark as returning" onChange={setAnniversaries} />
      <Wave17Select id="vp-tools-timeline-kind" label="Kind you recorded" value={kind} options={kindOptions} onChange={setKind} />
      <Wave17TextField id="vp-tools-timeline-people" label="People named (comma-separated, optional)" value={people} placeholder="Counted beside anchors, in your words" onChange={setPeople} />
      <Wave17TextField id="vp-tools-timeline-places" label="Places named (comma-separated, optional)" value={places} placeholder="Counted beside anchors, in your words" onChange={setPlaces} />
      <Wave17TextField id="vp-tools-timeline-event" label="Date this entry is about (optional)" value={eventDate} placeholder="The stated event date, as written" type="date" onChange={setEventDate} />
      <Wave17TextField id="vp-tools-timeline-moods" label="Mood words you tagged (comma-separated, optional)" value={moods} placeholder="Counted beside anchors, never as a cause" onChange={setMoods} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this entry
      </button>
      <Wave17TextField id="vp-tools-timeline-from" label="Read from this day (optional)" value={from} placeholder="Blank reads every added entry" type="date" onChange={setFrom} />
      <Wave17TextField id="vp-tools-timeline-to" label="Read to this day (optional)" value={to} placeholder="Blank reads up to today" type="date" onChange={setTo} />
      <Wave17TextField id="vp-tools-timeline-return-days" label="Quiet days before a re-naming counts as a return (optional)" value={returnQuietDays} placeholder="Default 90 days" type="number" onChange={setReturnQuietDays} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.marked || entry.milestones.trim() !== "" || entry.eras.trim() !== ""
                    ? `Anchor${entry.milestones.trim() ? `: ${entry.milestones}` : ""}${entry.eras.trim() ? ` · era ${entry.eras}` : ""}`
                    : "Unanchored; text not read"}
                  {entry.text.trim() ? ` · ${snippetOf(entry.text, 80)}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => setPasted((entries) =>
                  entries.filter((item) => item.id !== entry.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Anchor entries" value={String(depth.anchorEntries)} explanation={`Of ${depth.countedEntries} counted entries you added.`} />
        <StatCard name="Writing days" value={String(depth.writingDays)} explanation={`${depth.anchorDays} carry an anchor; quiet days subtract nothing.`} />
        <StatCard name="Eras named" value={String(depth.distinctEras)} explanation={`${depth.recurringEras} named more than once.`} />
        <StatCard name="Mean anchor length" value={`${formatNumber(depth.meanWords)} words`} explanation={`Median ${formatNumber(depth.medianWords)} words across anchors.`} />
      </div>
      <p className="vp-tools-note">{depth.label}</p>
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {traceRows("Milestones over time", "Each name's entries, span, and quiet returns.", depth.milestones, "Name a milestone on an added entry to trace it here.")}
      {traceRows("Turning points over time", "Named by you; nothing here detects one from wording.", depth.turningPoints, "Name a turning point on an added entry to trace it here.")}
      {traceRows("Eras over time", "Era names recur and return exactly as you wrote them.", depth.eras, "Name an era on an added entry to trace it here.")}
      {traceRows("Chapters over time", "Chapter names in the order you first used them.", depth.chapters, "Name a chapter on an added entry to trace it here.")}
      {traceRows("Anniversaries over time", "Returning dates you named, counted plainly.", depth.anniversaries, "Name an anniversary on an added entry to trace it here.")}
      {depth.chapterSequence.length > 0 && (
        <Wave17Chips
          label="Chapters in first-named order"
          items={depth.chapterSequence}
          emptyText="none named yet."
        />
      )}
      <Wave19Rows
        title="Spread over days"
        explanation="Weekdays, quiet stretches, and stated event dates."
        emptyText="Add entries to read their spread here."
        rows={[
          ...depth.weekdays
            .filter((day) => day.entries > 0)
            .map((day) => ({
              name: day.label,
              text: `${day.entries} entries (${wave17Share(day.share)}), ` +
                `${day.anchorEntries} anchors, on ${day.days} days.`,
            })),
          {
            name: "Quiet stretches",
            text: depth.longestQuietDays === null
              ? "No gap between writing days yet."
              : `Longest ${depth.longestQuietDays} quiet days` +
                (depth.longestQuietFrom && depth.longestQuietTo
                  ? `, ${depth.longestQuietFrom} to ${depth.longestQuietTo}` : "") +
                `; median gap ${wave19NumText(depth.medianGapDays)} days; ` +
                `${depth.returnsAfterQuiet} writing days after a quiet stretch. ` +
                "A count, never a verdict on the quiet.",
          },
          {
            name: "Stated event dates",
            text: depth.eventDatedEntries === 0
              ? "No entry states the date it is about."
              : `${depth.eventDatedEntries} entries state one, ` +
                `${depth.earliestEventDate ?? ""} to ${depth.latestEventDate ?? ""}; ` +
                `median offset ${wave19NumText(depth.medianOffsetDays)} calendar days ` +
                "from the writing day.",
          },
          ...depth.sameCalendarDays.map((day) => ({
            name: `Same calendar day: ${day.monthDay}`,
            text: `${day.entries} entries across ${day.years.join(", ")}.`,
          })),
        ]}
      />
      <Wave19Rows
        title="Months and years"
        explanation="Entries, anchors, and writing days per period."
        emptyText="Add entries to read their periods here."
        rows={[
          ...depth.periods.map((period) => ({
            name: period.label,
            text: `${period.entries} entries, ${period.anchorEntries} anchors, ` +
              `${period.writingDays} writing days, ${period.totalWords} anchor words.`,
          })),
          ...depth.years.map((year) => ({
            name: String(year.year),
            text: `${year.entries} entries, ${year.anchorEntries} anchors, ` +
              `${year.writingDays} writing days.`,
          })),
        ]}
      />
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [depth.label, ...depth.observations].join("\n"),
          "Copied the timeline patterns.",
          setStatus,
        )}
      >
        Copy timeline patterns
      </button>
    </section>
  );
}

/* ---------------- Ritual patterns (ritualDepth) ---------------- */

interface PastedRitualEntry {
  id: string;
  dateKey: string;
  text: string;
  marked: boolean;
  name: string;
  phases: string;
  anchor: string;
  place: string;
  cue: string;
  steps: string;
  minutes: string;
  moods: string;
}

function RitualSection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisName, setThisName] = useState("");
  const [thisPhases, setThisPhases] = useState("");
  const [thisAnchor, setThisAnchor] = useState("");
  const [thisPlace, setThisPlace] = useState("");
  const [thisCue, setThisCue] = useState("");
  const [thisSteps, setThisSteps] = useState("");
  const [thisMinutes, setThisMinutes] = useState("");
  const [pasted, setPasted] = useState<PastedRitualEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [text, setText] = useState("");
  const [marked, setMarked] = useState(true);
  const [name, setName] = useState("");
  const [phases, setPhases] = useState("");
  const [anchor, setAnchor] = useState("");
  const [place, setPlace] = useState("");
  const [cue, setCue] = useState("");
  const [steps, setSteps] = useState("");
  const [minutes, setMinutes] = useState("");
  const [moods, setMoods] = useState("");
  const [returnQuietDays, setReturnQuietDays] = useState("");
  const [status, setStatus] = useState("");

  const anchorOptions = [
    { value: "", label: "Not recorded" },
    ...RITUAL_ANCHORS.map((value) => ({ value, label: RITUAL_ANCHOR_LABELS[value] })),
  ];
  const phaseHint = RITUAL_PHASES.map((phase) => RITUAL_PHASE_LABELS[phase].toLowerCase()).join(", ");

  const thisProfile = useMemo(
    () => profileRitualEntry({
      id: "this-piece",
      title: "",
      bodyText: props.documentText,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ritual: thisMarked ? true : undefined,
      ritualNames: wave17Words(thisName),
      ritualPhases: wave17Words(thisPhases),
      ritualAnchor: thisAnchor || undefined,
      ritualPlaces: wave17Words(thisPlace),
      ritualCues: wave17Words(thisCue),
      ritualSteps: wave17Words(thisSteps),
      ritualMinutes: thisMinutes || undefined,
    }),
    [props.documentText, thisMarked, thisName, thisPhases, thisAnchor,
      thisPlace, thisCue, thisSteps, thisMinutes],
  );

  const depth = useMemo(
    () => ritualDepth(
      pasted.map((entry): RitualEntry => {
        const at = new Date(`${entry.dateKey}T12:00:00`).getTime();
        return {
          id: entry.id,
          title: "",
          bodyText: entry.text,
          createdAt: at,
          updatedAt: at,
          ritual: entry.marked ? true : undefined,
          ritualNames: wave17Words(entry.name),
          ritualPhases: wave17Words(entry.phases),
          ritualAnchor: entry.anchor || undefined,
          ritualPlaces: wave17Words(entry.place),
          ritualCues: wave17Words(entry.cue),
          ritualSteps: wave17Words(entry.steps),
          ritualMinutes: entry.minutes || undefined,
          mood: wave17Words(entry.moods),
        };
      }),
      {
        today: localDateKey(new Date()),
        returnAfterQuietDays: wave18Num(returnQuietDays),
      },
    ),
    [pasted, returnQuietDays],
  );

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so the days line up honestly.");
      return;
    }
    if (text.trim() === "" && !marked && name.trim() === "" && steps.trim() === "") {
      setStatus("Paste an entry's text, or mark it, or name a ritual or step first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `ritual-${entries.length + 1}-${date}`,
      dateKey: date, text, marked, name, phases, anchor,
      place, cue, steps, minutes, moods,
    }]);
    setText("");
    setStatus(
      marked || name.trim() !== "" || steps.trim() !== ""
        ? `Entry from ${date} added as a ritual entry. Patterns below now count it.`
        : `Entry from ${date} added with no ritual mark. It counts as unmarked.`,
    );
  };

  const traceRows = (
    title: string,
    explanation: string,
    rows: readonly {
      label: string; entries: number; days: number; share: number;
      firstDay: string; lastDay: string;
    }[],
    emptyText: string,
  ): JSX.Element => (
    <Wave19Rows
      title={title}
      explanation={explanation}
      emptyText={emptyText}
      rows={rows.map((row) => ({
        name: row.label,
        text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}), ` +
          `${row.firstDay} to ${row.lastDay}.`,
      }))}
    />
  );

  return (
    <section className="vp-tools-stack vp-tools-wave22-section" aria-label="Ritual patterns">
      <SectionHeading
        title="Rituals: marked entries, counted plainly"
        explanation="Names, phases, steps, anchors, places, cues, and minutes."
      />
      <p className="vp-tools-note">{RITUAL_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        An entry is a ritual entry only when you mark it; its
        wording never creates a mark, step order stays as
        recorded, and minutes are read only as written down.
        Ritual days only add up, and a name recorded again
        after a quiet stretch counts as a return to it. This
        sheet receives no journal entries, so it reads this
        piece only if you mark it, plus entries you add below.
        What you add stays here until you close it.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      <SectionHeading
        title="This piece"
        explanation="Read as one ritual entry only if you mark it below."
      />
      {wave18Toggle({
        label: "This piece is a ritual entry",
        text: "Your mark is the whole signal; naming a ritual also marks it.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-ritual-this-name" label="Ritual names here (comma-separated)" value={thisName} placeholder="Your own names, kept as written" onChange={setThisName} />
      <Wave17TextField id="vp-tools-ritual-this-phases" label="Phases in recorded order (comma-separated, optional)" value={thisPhases} placeholder={phaseHint} onChange={setThisPhases} />
      <Wave17Select id="vp-tools-ritual-this-anchor" label="Anchor you record" value={thisAnchor} options={anchorOptions} onChange={setThisAnchor} />
      <Wave17TextField id="vp-tools-ritual-this-place" label="Places (comma-separated, optional)" value={thisPlace} placeholder="Where it belongs, in your words" onChange={setThisPlace} />
      <Wave17TextField id="vp-tools-ritual-this-cue" label="Cues (comma-separated, optional)" value={thisCue} placeholder="What starts it, in your words" onChange={setThisCue} />
      <Wave17TextField id="vp-tools-ritual-this-steps" label="Steps in recorded order (comma-separated, optional)" value={thisSteps} placeholder="Kept in order, repeats and all" onChange={setThisSteps} />
      <Wave17TextField id="vp-tools-ritual-this-minutes" label="Minutes as recorded (optional)" value={thisMinutes} placeholder="Never worked out from timestamps" type="number" onChange={setThisMinutes} />
      {thisProfile ? (
        <p className="vp-tools-note">
          This piece as marked: {thisProfile.text.words} words
          {thisProfile.names.length > 0 ? `; named ${thisProfile.names.join(", ")}` : ""}
          {thisProfile.phases.length > 0
            ? `; phases ${thisProfile.phases.map((phase) => RITUAL_PHASE_LABELS[phase].toLowerCase()).join(" → ")}`
            : ""}
          {thisProfile.steps.length > 0 ? `; steps ${thisProfile.steps.join(" → ")}` : ""}
          {thisProfile.minutes === null ? "" : `; ${thisProfile.minutes} minutes recorded`}.
        </p>
      ) : (
        <p className="vp-tools-note">
          Not marked, so this piece's text is not read as a
          ritual entry here.
        </p>
      )}

      <SectionHeading
        title="Add a past entry"
        explanation="Paste one entry with its day and the marks you gave it."
      />
      <Wave17TextField id="vp-tools-ritual-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave19TextArea id="vp-tools-ritual-text" label="Entry text (optional)" value={text} placeholder="Paste the entry as written" onChange={setText} />
      {wave18Toggle({
        label: "This entry is a ritual entry",
        text: "Off adds it unmarked; naming a ritual or step still marks it.",
        pressed: marked,
        onToggle: () => setMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-ritual-name" label="Ritual names (comma-separated)" value={name} placeholder="Your own names, kept as written" onChange={setName} />
      <Wave17TextField id="vp-tools-ritual-phases" label="Phases in recorded order (comma-separated, optional)" value={phases} placeholder={phaseHint} onChange={setPhases} />
      <Wave17Select id="vp-tools-ritual-anchor" label="Anchor you recorded" value={anchor} options={anchorOptions} onChange={setAnchor} />
      <Wave17TextField id="vp-tools-ritual-place" label="Places (comma-separated, optional)" value={place} placeholder="Where it belonged, in your words" onChange={setPlace} />
      <Wave17TextField id="vp-tools-ritual-cue" label="Cues (comma-separated, optional)" value={cue} placeholder="What started it, in your words" onChange={setCue} />
      <Wave17TextField id="vp-tools-ritual-steps" label="Steps in recorded order (comma-separated, optional)" value={steps} placeholder="Kept in order, repeats and all" onChange={setSteps} />
      <Wave17TextField id="vp-tools-ritual-minutes" label="Minutes as recorded (optional)" value={minutes} placeholder="Never worked out from timestamps" type="number" onChange={setMinutes} />
      <Wave17TextField id="vp-tools-ritual-moods" label="Mood words tagged on it (comma-separated, optional)" value={moods} placeholder="Counted beside the ritual, never as a cause" onChange={setMoods} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this entry
      </button>
      <Wave17TextField id="vp-tools-ritual-return" label="Quiet days before a return counts (optional)" value={returnQuietDays} placeholder="Default 30 quiet days" type="number" onChange={setReturnQuietDays} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.marked || entry.name.trim() !== "" || entry.steps.trim() !== ""
                    ? "Ritual entry as marked"
                    : "Unmarked entry"}
                  {entry.name.trim() !== "" ? ` · ${entry.name}` : ""}
                  {entry.steps.trim() !== "" ? ` · steps: ${entry.steps}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => setPasted((current) =>
                  current.filter((item) => item.id !== entry.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Ritual entries" value={String(depth.ritualEntries)} explanation={`${wave17Share(depth.shareOfEntries)} of ${depth.validEntries} entries added.`} />
        <StatCard name="Ritual days" value={String(depth.ritualDays)} explanation={depth.firstDay ? `${depth.firstDay} to ${depth.lastDay}.` : "No ritual day yet."} />
        <StatCard name="Distinct names" value={String(depth.distinctNames)} explanation={`${depth.namedEntries} named, ${depth.unnamedEntries} unnamed entries.`} />
        <StatCard name="Minutes recorded" value={String(depth.minutes.totalMinutes)} explanation={depth.minutes.entries > 0 ? `Across ${depth.minutes.entries} entries, median ${depth.minutes.medianMinutes ?? "not stated"}.` : "No minutes recorded yet."} />
      </div>

      <Wave19Rows
        title="Ritual names"
        explanation="Each name with its days, returns, and usual company."
        emptyText="Add marked entries with names to see them here."
        rows={depth.names.map((row) => ({
          name: row.label,
          text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}), ` +
            `${row.firstDay} to ${row.lastDay}` +
            (row.returnsAfterQuiet > 0
              ? `; named again after quiet ${row.returnsAfterQuiet} times`
              : "") +
            (row.topPhases.length > 0 ? `; phases: ${row.topPhases.map((item) => item.label).join(", ")}` : "") +
            (row.topPlaces.length > 0 ? `; places: ${row.topPlaces.map((item) => item.label).join(", ")}` : "") +
            (row.topSteps.length > 0 ? `; steps: ${row.topSteps.map((item) => item.label).join(", ")}` : "") + ".",
        }))}
      />
      <Wave19Rows
        title="Phases and anchors"
        explanation="Recorded phases and anchors, beside the hour written."
        emptyText="Record phases or anchors on marked entries to see them here."
        rows={[
          ...depth.phases
            .filter((row) => row.entries > 0)
            .map((row) => ({
              name: `Phase: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}).`,
            })),
          ...depth.customPhases.map((row) => ({
            name: `Your phase word: ${row.label}`,
            text: `${row.entries} entries on ${row.days} days, kept as written.`,
          })),
          ...depth.anchors
            .filter((row) => row.entries > 0)
            .map((row) => ({
              name: `Anchor: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}).`,
            })),
          {
            name: "Phase order",
            text: depth.phaseSequence.entriesWithPhases === 0
              ? "No phases recorded yet."
              : `${depth.phaseSequence.startsWithOpening} entries open with an opening phase, ` +
                `${depth.phaseSequence.endsWithClosing} end with a closing phase, ` +
                `of ${depth.phaseSequence.entriesWithPhases} with phases.`,
          },
        ]}
      />
      {traceRows("Places", "Places as you recorded them, beside their days.", depth.places,
        "Record places on marked entries to see them here.")}
      {traceRows("Cues", "Cues as you recorded them, beside their days.", depth.cues,
        "Record cues on marked entries to see them here.")}
      <Wave19Rows
        title="Steps in order"
        explanation="Recorded sequences, repeated pairs, and step counts."
        emptyText="Record steps on marked entries to see sequences here."
        rows={[
          {
            name: "Step sequences",
            text: depth.stepSequence.entriesWithSteps === 0
              ? "No steps recorded yet."
              : `${depth.stepSequence.entriesWithSteps} entries with steps, ` +
                `${depth.stepSequence.distinctSteps} distinct steps, ` +
                `median ${depth.stepSequence.medianStepsPerEntryWithSteps ?? "not stated"} steps an entry.`,
          },
          ...depth.stepSequence.adjacentPairs.map((pair) => ({
            name: `${pair.from} → ${pair.to}`,
            text: `${pair.occurrences} times across ${pair.entries} entries.`,
          })),
          ...depth.stepSequence.repeatedSequences.map((sequence) => ({
            name: sequence.steps.join(" → "),
            text: `Recorded in ${sequence.entries} entries, ${sequence.firstDay} to ${sequence.lastDay}.`,
          })),
          ...depth.steps.map((row) => ({
            name: `Step: ${row.label}`,
            text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}).`,
          })),
        ]}
      />
      <Wave19Rows
        title="Days, hours, and months"
        explanation="When marked entries were written, as recorded."
        emptyText="Add marked entries to see their days and hours here."
        rows={[
          ...depth.weekdays
            .filter((row) => row.entries > 0)
            .map((row) => ({
              name: row.label,
              text: `${row.entries} ritual entries on ${row.days} days (${wave17Share(row.share)}).`,
            })),
          ...depth.hourBands
            .filter((row) => row.entries > 0)
            .map((row) => ({
              name: `Written ${row.label.toLowerCase()}`,
              text: `${row.entries} ritual entries on ${row.days} days (${wave17Share(row.share)}).`,
            })),
          ...depth.periods.map((row) => ({
            name: row.month,
            text: `${row.entries} ritual entries on ${row.days} days, ` +
              `${row.distinctNames} names, ${row.minutes} minutes recorded.`,
          })),
          {
            name: "Quiet stretches",
            text: depth.ritualDays === 0
              ? "No ritual days yet."
              : `Longest quiet stretch ${depth.gaps.longestQuiet?.quietDays ?? 0} days; ` +
                `${depth.gaps.returnAfterQuietDays} returns after the stated quiet span; ` +
                "quiet stretches subtract nothing.",
          },
        ]}
      />
      <Wave19Rows
        title="Entry shapes and company"
        explanation="Text shape, length, and mood words tagged beside rituals."
        emptyText="Add marked entries to read their shapes here."
        rows={[
          ...depth.shapes
            .filter((row) => row.entries > 0)
            .map((row) => ({
              name: row.label,
              text: `${row.entries} ritual entries (${wave17Share(row.share)}).`,
            })),
          ...depth.moodCoTags.map((row) => ({
            name: `Mood tagged beside: ${row.mood}`,
            text: `${row.entries} ritual entries (${wave17Share(row.share)}); ` +
              "counted together, never as a cause.",
          })),
        ]}
      />
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          ritualDepthText(depth),
          "Copied the ritual patterns.",
          setStatus,
        )}
      >
        Copy ritual patterns
      </button>
    </section>
  );
}

/* ---------------- Season patterns (seasonDepth) ---------------- */

interface PastedSeasonEntry {
  id: string; dateKey: string; text: string; kind: string;
  name: string; phase: string; markers: string; moods: string;
}

function SeasonSection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisKind, setThisKind] = useState("");
  const [thisName, setThisName] = useState("");
  const [thisPhase, setThisPhase] = useState("");
  const [thisMarkers, setThisMarkers] = useState("");
  const [pasted, setPasted] = useState<PastedSeasonEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [text, setText] = useState("");
  const [kind, setKind] = useState("");
  const [name, setName] = useState("");
  const [phase, setPhase] = useState("");
  const [markers, setMarkers] = useState("");
  const [moods, setMoods] = useState("");
  const [hemisphere, setHemisphere] = useState<"northern" | "southern">("northern");
  const [system, setSystem] = useState<"meteorological" | "astronomical">("meteorological");
  const [returnQuiet, setReturnQuiet] = useState("");
  const [boundaryWindow, setBoundaryWindow] = useState("");
  const [status, setStatus] = useState("");

  const kindOptions = [
    { value: "", label: "No declared season" },
    ...SEASON_KINDS.map((value) => ({ value, label: SEASON_KIND_LABELS[value] })),
  ];
  const phaseOptions = [
    { value: "", label: "No declared phase" },
    ...SEASON_PHASES.map((value) => ({ value, label: SEASON_PHASE_LABELS[value] })),
  ];

  const depth = useMemo(() => {
    const entries: SeasonEntry[] = pasted.map((entry) => {
      const at = new Date(`${entry.dateKey}T12:00:00`).getTime();
      return {
        id: entry.id, title: "", bodyText: entry.text,
        createdAt: at, updatedAt: at,
        seasonKind: entry.kind || undefined,
        seasonNames: wave17Words(entry.name),
        seasonPhase: entry.phase || undefined,
        seasonMarkers: wave17Words(entry.markers),
        mood: wave17Words(entry.moods),
      };
    });
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now, season: true,
        seasonKind: thisKind || undefined,
        seasonNames: wave17Words(thisName),
        seasonPhase: thisPhase || undefined,
        seasonMarkers: wave17Words(thisMarkers),
      });
    }
    return seasonDepth(entries, {
      today: localDateKey(new Date()),
      hemisphere, system,
      returnAfterQuietDays: wave18Num(returnQuiet),
      boundaryWindowDays: wave18Num(boundaryWindow),
    });
  }, [pasted, thisMarked, thisKind, thisName, thisPhase, thisMarkers,
    props.documentText, hemisphere, system, returnQuiet, boundaryWindow]);

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so seasons line up plainly.");
      return;
    }
    if (text.trim() === "" && kind === "" && name.trim() === "" && markers.trim() === "") {
      setStatus("Paste an entry's text, or declare a season, name, or marker first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `season-${entries.length + 1}-${date}`,
      dateKey: date, text, kind, name, phase, markers, moods,
    }]);
    setText("");
    setStatus(`Entry from ${date} added. Season patterns below now count it.`);
  };

  return (
    <section className="vp-tools-stack vp-tools-wave23-section" aria-label="Season patterns">
      <SectionHeading
        title="Seasons: entries placed in the calendar year"
        explanation="Calendar seasons beside the season marks you declare."
      />
      <p className="vp-tools-note">{SEASON_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        Body text is never scanned for season words. A declared
        season sits beside the calendar season, with neither
        treated as the reading to keep. This sheet receives no
        journal entries, so it reads this piece only if you
        mark it, plus entries you add below, for this visit.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Select id="vp-tools-season-hemisphere" label="Hemisphere for calendar seasons" value={hemisphere} options={[{ value: "northern", label: "Northern" }, { value: "southern", label: "Southern" }]} onChange={setHemisphere} />
      <Wave17Select id="vp-tools-season-system" label="Season calendar" value={system} options={[{ value: "meteorological", label: "Meteorological (whole months)" }, { value: "astronomical", label: "Astronomical (fixed approximations)" }]} onChange={setSystem} />

      <SectionHeading title="This piece" explanation="Counted today only if you mark it below." />
      {wave18Toggle({
        label: "This piece is a season entry",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17Select id="vp-tools-season-this-kind" label="Season you declare here" value={thisKind} options={kindOptions} onChange={setThisKind} />
      <Wave17TextField id="vp-tools-season-this-name" label="Your season names (comma-separated, optional)" value={thisName} placeholder="Custom season words stay as written" onChange={setThisName} />
      <Wave17Select id="vp-tools-season-this-phase" label="Phase you declare here" value={thisPhase} options={phaseOptions} onChange={setThisPhase} />
      <Wave17TextField id="vp-tools-season-this-markers" label="Markers (comma-separated, optional)" value={thisMarkers} placeholder="First frost, thaw, harvest — your words" onChange={setThisMarkers} />

      <SectionHeading title="Add a past entry" explanation="Paste one entry with its day and your season marks." />
      <Wave17TextField id="vp-tools-season-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave19TextArea id="vp-tools-season-text" label="Entry text (optional)" value={text} placeholder="Paste the entry as written" onChange={setText} />
      <Wave17Select id="vp-tools-season-kind" label="Season you declared" value={kind} options={kindOptions} onChange={setKind} />
      <Wave17TextField id="vp-tools-season-name" label="Your season names (comma-separated, optional)" value={name} placeholder="Kept as written" onChange={setName} />
      <Wave17Select id="vp-tools-season-phase" label="Phase you declared" value={phase} options={phaseOptions} onChange={setPhase} />
      <Wave17TextField id="vp-tools-season-markers" label="Markers (comma-separated, optional)" value={markers} placeholder="In your words" onChange={setMarkers} />
      <Wave17TextField id="vp-tools-season-moods" label="Mood words tagged on it (comma-separated, optional)" value={moods} placeholder="Counted beside the season, never as a cause" onChange={setMoods} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this entry
      </button>
      <Wave17TextField id="vp-tools-season-return" label="Quiet days before a return counts (optional)" value={returnQuiet} placeholder="Default 30 quiet days" type="number" onChange={setReturnQuiet} />
      <Wave17TextField id="vp-tools-season-boundary" label="Boundary window, days each side (optional)" value={boundaryWindow} placeholder="Default 14 days" type="number" onChange={setBoundaryWindow} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.kind !== "" ? `Declared ${entry.kind}` : "No declared season"}
                  {entry.name.trim() !== "" ? ` · ${entry.name}` : ""}
                  {entry.markers.trim() !== "" ? ` · markers: ${entry.markers}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setPasted((items) => items.filter((item) => item.id !== entry.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Entries counted" value={String(depth.readableEntries)} explanation={`${depth.writingDays} writing days in all.`} />
        <StatCard name="Current season" value={depth.current.window.label} explanation={`${depth.current.entries} entries, ${depth.current.days} days so far.`} />
        <StatCard name="Declared marks" value={String(depth.declared.markedEntries)} explanation={`${depth.declared.matchesCalendar} beside the same calendar season.`} />
        <StatCard name="Words" value={String(depth.totalWords)} explanation={depth.medianWords === null ? "No entry text counted yet." : `Median ${depth.medianWords} words an entry.`} />
      </div>

      <Wave19Rows
        title="Season by season"
        explanation="Each calendar season instance with its writing."
        emptyText="Add entries to place them in calendar seasons here."
        rows={depth.seasons.map((row) => ({
          name: row.label,
          text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}), ` +
            `${row.words} words, ${row.startDay} to ${row.endDay}` +
            (row.topMarkers.length > 0 ? `; markers: ${row.topMarkers.map((item) => item.label).join(", ")}` : "") + ".",
        }))}
      />
      <Wave19Rows
        title="Seasons across years"
        explanation="Each kind added up, with months and weekdays beside it."
        emptyText="Add entries across seasons to see the kinds here."
        rows={[
          ...depth.kinds.filter((row) => row.entries > 0).map((row) => ({
            name: row.label,
            text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}), ` +
              `${row.words} words across ${row.instancesWithWriting} season instances.`,
          })),
          ...depth.months.filter((row) => row.entries > 0).map((row) => ({
            name: `Month: ${row.label}`,
            text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}).`,
          })),
          ...depth.weekdays.filter((row) => row.entries > 0).map((row) => ({
            name: row.label,
            text: `${row.entries} entries on ${row.days} days (${wave17Share(row.share)}).`,
          })),
        ]}
      />
      <Wave19Rows
        title="Declared marks, boundaries, and quiet stretches"
        explanation="Your marks beside the calendar, and gaps as they stand."
        emptyText="Declare season marks on entries to see them here."
        rows={[
          ...depth.declared.names.map((row) => ({
            name: `Your season name: ${row.label}`,
            text: `${row.entries} entries on ${row.days} days.`,
          })),
          ...depth.declared.markers.map((row) => ({
            name: `Marker: ${row.label}`,
            text: `${row.entries} entries on ${row.days} days.`,
          })),
          {
            name: "Declared beside calendar",
            text: `${depth.declared.matchesCalendar} entries declare the calendar season; ` +
              `${depth.declared.differsFromCalendar} declare another; ` +
              `${depth.declared.customWord} use a custom season word.`,
          },
          {
            name: "Season boundaries",
            text: `${depth.boundaries.boundariesWithWritingBothSides} boundaries carry writing ` +
              `on both sides, inside ${depth.boundaries.windowDays} days each way.`,
          },
          {
            name: "Quiet stretches",
            text: depth.writingDays === 0
              ? "No writing days yet."
              : `Longest quiet stretch ${depth.gaps.longestQuiet?.quietDays ?? 0} days; ` +
                "quiet stretches subtract nothing, and writing again counts as a return.",
          },
          ...depth.moodCoTags.map((row) => ({
            name: `Mood tagged beside: ${row.mood}`,
            text: `${row.entries} entries (${wave17Share(row.share)}); counted together, never as a cause.`,
          })),
        ]}
      />
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(seasonDepthText(depth), "Copied the season patterns.", setStatus)}
      >
        Copy season patterns
      </button>
    </section>
  );
}

/* ---------------- Energy journal depth (energyJournalDepth) ---------------- */

interface PastedEnergyEntry {
  id: string; dateKey: string; hour: string; rating: string;
  word: string; moods: string; method: string;
}

const ENERGY_RATING_OPTIONS = [
  { value: "", label: "No number mark" },
  { value: "1", label: "1 on your scale" },
  { value: "2", label: "2 on your scale" },
  { value: "3", label: "3 on your scale" },
  { value: "4", label: "4 on your scale" },
  { value: "5", label: "5 on your scale" },
];

function JournalEnergySection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisRating, setThisRating] = useState("");
  const [thisWord, setThisWord] = useState("");
  const [thisMoods, setThisMoods] = useState("");
  const [thisMethod, setThisMethod] = useState("");
  const [pasted, setPasted] = useState<PastedEnergyEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [hour, setHour] = useState("");
  const [rating, setRating] = useState("");
  const [word, setWord] = useState("");
  const [moods, setMoods] = useState("");
  const [method, setMethod] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");

  const depth = useMemo(() => {
    const entries: EnergyJournalEntry[] = pasted.map((entry) => {
      const at = new Date(
        `${entry.dateKey}T${String(Math.min(23, Math.max(0, wave18Num(entry.hour) ?? 12))).padStart(2, "0")}:00:00`,
      ).getTime();
      return {
        id: entry.id, title: "", bodyText: "",
        createdAt: at, updatedAt: at,
        energy: entry.rating !== "" ? Number(entry.rating) : (entry.word.trim() || undefined),
        mood: wave17Words(entry.moods),
        methodId: entry.method.trim() || undefined,
      };
    });
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now,
        energy: thisRating !== "" ? Number(thisRating) : (thisWord.trim() || undefined),
        mood: wave17Words(thisMoods),
        methodId: thisMethod.trim() || undefined,
      });
    }
    return energyJournalDepth(entries, {
      today: localDateKey(new Date()),
      from: /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : undefined,
      to: /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : undefined,
    });
  }, [pasted, thisMarked, thisRating, thisWord, thisMoods, thisMethod,
    props.documentText, from, to]);
  const prompt = energyJournalPromptForDate(localDateKey(new Date()));
  const sparkline = energyJournalSparkline(depth);

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so marks line up plainly.");
      return;
    }
    if (rating === "" && word.trim() === "") {
      setStatus("Give the entry your number mark or your energy word first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `energy-${entries.length + 1}-${date}`,
      dateKey: date, hour, rating, word, moods, method,
    }]);
    setStatus(`Mark from ${date} added. Energy patterns below now count it.`);
  };

  return (
    <section className="vp-tools-stack vp-tools-wave24-section" aria-label="Energy journal patterns">
      <SectionHeading
        title="Energy marks: your words and numbers over time"
        explanation="Distribution, clock, windows, and words beside your marks."
      />
      <p className="vp-tools-note">{ENERGY_JOURNAL_DISCLAIMER}</p>
      <p className="vp-tools-note">
        Entry text is never read for energy: a mark exists
        here only where you state one. Energy words stay
        words and are never turned into numbers. This sheet
        receives no journal entries, so it reads this piece
        only if you mark it, plus marks you add below, for
        this visit. Nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {prompt !== null && (
        <p className="vp-tools-prompt">Today&apos;s energy prompt: {prompt.text}</p>
      )}

      <SectionHeading title="This piece" explanation="Counted today only if you mark it below." />
      {wave18Toggle({
        label: "This piece carries an energy mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17Select id="vp-tools-energy-this-rating" label="Your number mark here" value={thisRating} options={ENERGY_RATING_OPTIONS} onChange={setThisRating} />
      <Wave17TextField id="vp-tools-energy-this-word" label="Or your energy word (used when no number)" value={thisWord} placeholder="For example “steady” or “wired up”" onChange={setThisWord} />
      <Wave17TextField id="vp-tools-energy-this-moods" label="Mood words tagged on it (comma-separated, optional)" value={thisMoods} placeholder="Counted beside the mark, never as a cause" onChange={setThisMoods} />
      <Wave17TextField id="vp-tools-energy-this-method" label="Method you used (optional)" value={thisMethod} placeholder="For example “morning pages”" onChange={setThisMethod} />

      <SectionHeading title="Add a past mark" explanation="One entry's day, hour, and the mark you gave it." />
      <Wave17TextField id="vp-tools-energy-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave17TextField id="vp-tools-energy-hour" label="Hour written, 0 to 23 (optional)" value={hour} placeholder="Blank reads as midday" type="number" onChange={setHour} />
      <Wave17Select id="vp-tools-energy-rating" label="Your number mark" value={rating} options={ENERGY_RATING_OPTIONS} onChange={setRating} />
      <Wave17TextField id="vp-tools-energy-word" label="Or your energy word (used when no number)" value={word} placeholder="Kept as your word, never numbered" onChange={setWord} />
      <Wave17TextField id="vp-tools-energy-moods" label="Mood words tagged on it (comma-separated, optional)" value={moods} placeholder="Counted beside the mark, never as a cause" onChange={setMoods} />
      <Wave17TextField id="vp-tools-energy-method" label="Method you used (optional)" value={method} placeholder="In your own words" onChange={setMethod} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this mark
      </button>
      <Wave17TextField id="vp-tools-energy-from" label="Read from this day (optional)" value={from} placeholder="YYYY-MM-DD" type="date" onChange={setFrom} />
      <Wave17TextField id="vp-tools-energy-to" label="Read to this day (optional)" value={to} placeholder="YYYY-MM-DD" type="date" onChange={setTo} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.rating !== "" ? `Mark ${entry.rating}` : `Word “${entry.word}”`}
                  {entry.moods.trim() !== "" ? ` · moods: ${entry.moods}` : ""}
                  {entry.method.trim() !== "" ? ` · ${entry.method}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setPasted((items) => items.filter((item) => item.id !== entry.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Tagged entries" value={String(depth.energyTaggedEntries)} explanation={`${depth.taggedDays} tagged days in all.`} />
        <StatCard name="Number marks" value={String(depth.ratingTaggedEntries)} explanation={depth.ratingStats === null ? "No number marks yet." : `Median ${formatNumber(depth.ratingStats.median)} on your scale.`} />
        <StatCard name="Energy words" value={String(depth.labelTaggedEntries)} explanation={`${depth.vocabularySize} distinct words in your vocabulary.`} />
        <StatCard name="Untagged" value={String(depth.energyUntaggedEntries)} explanation="Counted entries carrying no energy mark." />
      </div>
      {sparkline !== "" && (
        <>
          <p className="vp-tools-sparkline" aria-hidden={true}>{sparkline}</p>
          <p className="vp-tools-note">
            One block per rated day, height from that day&apos;s
            mean mark; the day list below says the same in words.
          </p>
        </>
      )}

      <Wave19Rows
        title="Number marks, spread out"
        explanation="Exact values, bands, and the shape of your scale."
        emptyText="Add number marks to see their spread here."
        rows={[
          ...depth.ratingValues.filter((row) => row.count > 0).map((row) => ({
            name: `Mark ${row.rating}`,
            text: `${row.count} entries (${wave17Share(row.share)} of number marks).`,
          })),
          ...depth.ratingBands.filter((row) => row.count > 0).map((row) => ({
            name: row.label,
            text: `${row.count} entries (${wave17Share(row.share)} of number marks).`,
          })),
          ...(depth.ratingStats === null ? [] : [{
            name: "Spread of the marks",
            text: `Mean ${formatNumber(depth.ratingStats.mean, 2)}, median ${formatNumber(depth.ratingStats.median)}, ` +
              `middle half ${formatNumber(depth.ratingStats.q1)} to ${formatNumber(depth.ratingStats.q3)}, ` +
              `range ${depth.ratingStats.min} to ${depth.ratingStats.max}.`,
          }]),
          {
            name: "Steps between marks",
            text: depth.steps.steps === 0
              ? "Two dated number marks make a step."
              : `${depth.steps.steps} steps: ${depth.steps.rises} to a higher number, ` +
                `${depth.steps.falls} to a lower number, ${depth.steps.flats} the same.`,
          },
        ]}
      />
      <Wave19Rows
        title="Your energy words"
        explanation="Each word's days, runs, returns, and company."
        emptyText="Add energy words to trace them here."
        rows={depth.wordTraces.map((row) => ({
          name: row.label,
          text: `${row.count} entries (${wave17Share(row.share)}) on ${row.days} days, ` +
            `${row.firstSeen} to ${row.lastSeen}; longest run ${row.longestRunEntries} entries` +
            (row.returns > 0 ? `; returned ${row.returns} times` : "") +
            (row.moods.length > 0 ? `; moods beside it: ${row.moods.map((item) => item.label).join(", ")}` : "") + ".",
        }))}
      />
      <Wave19Rows
        title="Days and clock"
        explanation="Day summaries, dayparts, weekdays, and windows."
        emptyText="Add marks to place them on days and hours here."
        rows={[
          ...depth.days.map((row) => ({
            name: row.dateKey,
            text: `${row.taggedEntries} tagged entries` +
              (row.meanRating === null
                ? ""
                : `; mean mark ${formatNumber(row.meanRating, 2)}` +
                  (row.ratingRange === null ? "" : `, range ${row.ratingRange}`)) +
              (row.labels.length > 0 ? `; words: ${row.labels.map((item) => item.label).join(", ")}` : "") + ".",
          })),
          ...depth.byDaypart.filter((row) => row.taggedEntries > 0).map((row) => ({
            name: row.label,
            text: `${row.taggedEntries} tagged entries (${wave17Share(row.share)})` +
              (row.meanRating === null ? "." : `; mean mark ${formatNumber(row.meanRating, 2)}.`),
          })),
          ...depth.byWeekday.filter((row) => row.taggedEntries > 0).map((row) => ({
            name: row.label,
            text: `${row.taggedEntries} tagged entries (${wave17Share(row.share)})` +
              (row.meanRating === null ? "." : `; mean mark ${formatNumber(row.meanRating, 2)}.`),
          })),
          ...depth.windows.map((row) => ({
            name: row.label,
            text: `${row.taggedEntries} tagged entries` +
              (row.meanRating === null
                ? "; no number marks in this window."
                : `; mean mark ${formatNumber(row.meanRating, 2)}` +
                  (row.meanDelta === null
                    ? "."
                    : `, ${row.meanDelta > 0 ? "+" : ""}${formatNumber(row.meanDelta, 2)} beside the window before.`)),
          })),
        ]}
      />
      <Wave19Rows
        title="Words and methods beside the marks"
        explanation="Co-tags counted together, never as a cause."
        emptyText="Tag mood words or methods beside marks to see them here."
        rows={[
          ...depth.moodAssociations.map((row) => ({
            name: `Mood beside: ${row.mood}`,
            text: `${row.ratedEntries} rated entries` +
              (row.meanRating === null ? "" : `, mean mark ${formatNumber(row.meanRating, 2)}`) +
              `; ${row.labelEntries} word-marked entries.`,
          })),
          ...depth.methodAssociations.map((row) => ({
            name: `Method: ${row.methodId}`,
            text: `${row.taggedEntries} tagged entries, ${row.firstDay} to ${row.lastDay}` +
              (row.meanRating === null ? "." : `; mean mark ${formatNumber(row.meanRating, 2)}.`),
          })),
        ]}
      />
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(energyJournalText(depth), "Copied the energy patterns.", setStatus)}
      >
        Copy energy patterns
      </button>
    </section>
  );
}

/* ---------------- Place journal depth (placeDepth) ---------------- */

interface PastedPlaceEntry {
  id: string; dateKey: string; hour: string; name: string;
  kind: string; setting: string; company: string; relation: string;
  companions: string; markers: string; moods: string;
}

const PLACE_KIND_OPTIONS = [
  { value: "", label: "Kind not stated" },
  ...PLACE_KINDS.map((kind) => ({ value: kind, label: PLACE_KIND_LABELS[kind] })),
];

const PLACE_SETTING_OPTIONS = [
  { value: "", label: "Setting not stated" },
  ...PLACE_SETTINGS.map((setting) => ({ value: setting, label: PLACE_SETTING_LABELS[setting] })),
];

const PLACE_COMPANY_OPTIONS = [
  { value: "", label: "Company not stated" },
  ...PLACE_COMPANIES.map((company) => ({ value: company, label: PLACE_COMPANY_LABELS[company] })),
];

const PLACE_RELATION_OPTIONS = [
  { value: "", label: "Relation not stated" },
  ...PLACE_RELATIONS.map((relation) => ({ value: relation, label: PLACE_RELATION_LABELS[relation] })),
];

function JournalPlaceSection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [thisName, setThisName] = useState("");
  const [thisKind, setThisKind] = useState("");
  const [thisSetting, setThisSetting] = useState("");
  const [thisCompany, setThisCompany] = useState("");
  const [thisRelation, setThisRelation] = useState("");
  const [thisCompanions, setThisCompanions] = useState("");
  const [thisMarkers, setThisMarkers] = useState("");
  const [thisMoods, setThisMoods] = useState("");
  const [pasted, setPasted] = useState<PastedPlaceEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [hour, setHour] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("");
  const [setting, setSetting] = useState("");
  const [company, setCompany] = useState("");
  const [relation, setRelation] = useState("");
  const [companions, setCompanions] = useState("");
  const [markers, setMarkers] = useState("");
  const [moods, setMoods] = useState("");
  const [windowDays, setWindowDays] = useState("");
  const [quietDays, setQuietDays] = useState("");
  const [status, setStatus] = useState("");

  const depth = useMemo(() => {
    const entries: PlaceEntry[] = pasted.map((entry) => {
      const at = new Date(
        `${entry.dateKey}T${String(Math.min(23, Math.max(0, wave18Num(entry.hour) ?? 12))).padStart(2, "0")}:00:00`,
      ).getTime();
      return {
        id: entry.id, title: "", bodyText: "",
        createdAt: at, updatedAt: at,
        placeNames: wave17Words(entry.name),
        placeKind: entry.kind || undefined,
        placeSetting: entry.setting || undefined,
        placeCompany: entry.company || undefined,
        placeRelation: entry.relation || undefined,
        placeCompanions: wave17Words(entry.companions),
        placeMarkers: wave17Words(entry.markers),
        mood: wave17Words(entry.moods),
      };
    });
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now,
        placeNames: wave17Words(thisName),
        placeKind: thisKind || undefined,
        placeSetting: thisSetting || undefined,
        placeCompany: thisCompany || undefined,
        placeRelation: thisRelation || undefined,
        placeCompanions: wave17Words(thisCompanions),
        placeMarkers: wave17Words(thisMarkers),
        mood: wave17Words(thisMoods),
      });
    }
    return placeDepth(entries, {
      today: localDateKey(new Date()),
      windowDays: wave18Num(windowDays),
      returnAfterQuietDays: wave18Num(quietDays),
    });
  }, [pasted, thisMarked, thisName, thisKind, thisSetting, thisCompany,
    thisRelation, thisCompanions, thisMarkers, thisMoods,
    props.documentText, windowDays, quietDays]);
  const prompt = placePromptForDate(localDateKey(new Date()));

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so marks line up plainly.");
      return;
    }
    if (name.trim() === "" && kind === "" && setting === "") {
      setStatus("Give the entry a place name, kind, or setting first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `place-${entries.length + 1}-${date}`,
      dateKey: date, hour, name, kind, setting, company, relation,
      companions, markers, moods,
    }]);
    setStatus(`Place mark from ${date} added. Place patterns below now count it.`);
  };
  const dimensionRows = (
    rows: readonly PlaceDimensionTrace[],
    prefix: string,
  ) => rows.filter((row) => row.entries > 0).map((row) => ({
    name: `${prefix}: ${row.label}`,
    text: `${row.entries} entries (${wave17Share(row.share)}) on ${row.days} days, ` +
      `${row.distinctPlaces} distinct places.`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave25-section" aria-label="Place journal patterns">
      <SectionHeading
        title="Place marks: where entries say they were"
        explanation="Named places, kinds, movement, returns, and windows."
      />
      <p className="vp-tools-note">{PLACE_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries, so it reads this
        piece only if you mark it, plus marks you add below, for
        this visit. Nothing is saved, and no location is used.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {prompt !== null && (
        <p className="vp-tools-prompt">Today&apos;s place prompt: {prompt.text}</p>
      )}

      <SectionHeading title="This piece" explanation="Counted today only if you mark it below." />
      {wave18Toggle({
        label: "This piece carries a place mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-place-this-name" label="Place names here (comma-separated, optional)" value={thisName} placeholder="For example “kitchen table, porch”" onChange={setThisName} />
      <Wave17Select id="vp-tools-place-this-kind" label="Kind here" value={thisKind} options={PLACE_KIND_OPTIONS} onChange={setThisKind} />
      <Wave17Select id="vp-tools-place-this-setting" label="Setting here" value={thisSetting} options={PLACE_SETTING_OPTIONS} onChange={setThisSetting} />
      <Wave17Select id="vp-tools-place-this-company" label="Company here" value={thisCompany} options={PLACE_COMPANY_OPTIONS} onChange={setThisCompany} />
      <Wave17Select id="vp-tools-place-this-relation" label="Relation here" value={thisRelation} options={PLACE_RELATION_OPTIONS} onChange={setThisRelation} />
      <Wave17TextField id="vp-tools-place-this-companions" label="Companions named (comma-separated, optional)" value={thisCompanions} placeholder="Counted beside the place, never as a cause" onChange={setThisCompanions} />
      <Wave17TextField id="vp-tools-place-this-markers" label="Markers tagged (comma-separated, optional)" value={thisMarkers} placeholder="In your own words" onChange={setThisMarkers} />
      <Wave17TextField id="vp-tools-place-this-moods" label="Mood words tagged (comma-separated, optional)" value={thisMoods} placeholder="Counted beside the mark, never as a cause" onChange={setThisMoods} />

      <SectionHeading title="Add a past place mark" explanation="One entry's day, hour, and declared place." />
      <Wave17TextField id="vp-tools-place-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave17TextField id="vp-tools-place-hour" label="Hour written, 0 to 23 (optional)" value={hour} placeholder="Blank reads as midday" type="number" onChange={setHour} />
      <Wave17TextField id="vp-tools-place-name" label="Place names (comma-separated, optional)" value={name} placeholder="As you named them then" onChange={setName} />
      <Wave17Select id="vp-tools-place-kind" label="Kind" value={kind} options={PLACE_KIND_OPTIONS} onChange={setKind} />
      <Wave17Select id="vp-tools-place-setting" label="Setting" value={setting} options={PLACE_SETTING_OPTIONS} onChange={setSetting} />
      <Wave17Select id="vp-tools-place-company" label="Company" value={company} options={PLACE_COMPANY_OPTIONS} onChange={setCompany} />
      <Wave17Select id="vp-tools-place-relation" label="Relation" value={relation} options={PLACE_RELATION_OPTIONS} onChange={setRelation} />
      <Wave17TextField id="vp-tools-place-companions" label="Companions named (comma-separated, optional)" value={companions} placeholder="Counted beside the place" onChange={setCompanions} />
      <Wave17TextField id="vp-tools-place-markers" label="Markers tagged (comma-separated, optional)" value={markers} placeholder="In your own words" onChange={setMarkers} />
      <Wave17TextField id="vp-tools-place-moods" label="Mood words tagged (comma-separated, optional)" value={moods} placeholder="Counted beside the mark" onChange={setMoods} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this place mark
      </button>
      <Wave17TextField id="vp-tools-place-window" label="Recent window in days (optional)" value={windowDays} placeholder="Default 30 days" type="number" onChange={setWindowDays} />
      <Wave17TextField id="vp-tools-place-quiet" label="Quiet days before a return counts (optional)" value={quietDays} placeholder="Default 30 days" type="number" onChange={setQuietDays} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.name.trim() !== "" ? entry.name : "No place named"}
                  {entry.kind !== "" ? ` · ${entry.kind}` : ""}
                  {entry.setting !== "" ? ` · ${entry.setting}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setPasted((items) => items.filter((item) => item.id !== entry.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Marked entries" value={String(depth.markedEntries)} explanation={`${depth.markedDays} marked days in all.`} />
        <StatCard name="Named entries" value={String(depth.namedEntries)} explanation={`${depth.distinctPlaces} distinct places named.`} />
        <StatCard name="Returns" value={String(depth.returnCount)} explanation={`After ${depth.returnAfterQuietDays} quiet days or more.`} />
        <StatCard name="Moves" value={String(depth.movement.moves)} explanation={`${depth.movement.stays} stays in the same primary place.`} />
      </div>

      <Wave19Rows
        title="Places, one by one"
        explanation="Entries, days, span, returns, and company per place."
        emptyText="Name a place above to trace it here."
        rows={depth.places.map((row) => ({
          name: row.displayLabel,
          text: `${row.entries} entries (${wave17Share(row.shareOfNamed)} of named) ` +
            `on ${row.days} days, ${row.firstDay} to ${row.lastDay}; ` +
            `${row.returns} returns` +
            (row.longestQuietDays === null ? "" : `, longest quiet ${row.longestQuietDays} days`) +
            (row.companions.length > 0
              ? `; companions: ${row.companions.map((item) => item.label).join(", ")}` : "") + ".",
        }))}
      />
      <Wave19Rows
        title="Kinds, settings, company, relation"
        explanation="Declared dimensions counted across marked entries."
        emptyText="State a kind, setting, company, or relation to count it here."
        rows={[
          ...dimensionRows(depth.kinds, "Kind"),
          ...dimensionRows(depth.settings, "Setting"),
          ...dimensionRows(depth.companies, "Company"),
          ...dimensionRows(depth.relations, "Relation"),
          ...depth.companions.map((row) => ({
            name: `Companion: ${row.label}`,
            text: `${row.entries} entries on ${row.days} days, ${row.firstDay} to ${row.lastDay}.`,
          })),
          ...depth.markers.map((row) => ({
            name: `Marker: ${row.label}`,
            text: `${row.entries} entries on ${row.days} days, ${row.firstDay} to ${row.lastDay}.`,
          })),
        ]}
      />
      <Wave19Rows
        title="Movement, routes, and returns"
        explanation="Primary-place steps, shared entries, quiet returns."
        emptyText="Name places on dated entries to read movement here."
        rows={[
          {
            name: "Steps between entries",
            text: depth.movement.steps === 0
              ? "Two dated named entries make a step."
              : `${depth.movement.steps} steps: ${depth.movement.stays} stays, ` +
                `${depth.movement.moves} moves (${depth.movement.sameDayMoves} same day), ` +
                `${depth.movement.returnsAfterElsewhere} returns after elsewhere.`,
          },
          ...depth.movement.routes.map((row) => ({
            name: `${row.from} to ${row.to}`,
            text: `${row.steps} steps (${row.sameDaySteps} same day), ${row.firstDay} to ${row.lastDay}.`,
          })),
          ...depth.movement.pairs.map((row) => ({
            name: `${row.places[0]} with ${row.places[1]}`,
            text: `Named together on ${row.entries} entries across ${row.days} days.`,
          })),
          ...depth.returns.map((row) => ({
            name: `Return: ${row.place}`,
            text: `Named again ${row.returnedOn} after ${row.quietDays} quiet days since ${row.previousDay}.`,
          })),
          ...(depth.movement.longestRun === null ? [] : [{
            name: "Longest run in one place",
            text: `${depth.movement.longestRun.place}: ${depth.movement.longestRun.entries} entries, ` +
              `${depth.movement.longestRun.firstDay} to ${depth.movement.longestRun.lastDay}.`,
          }]),
        ]}
      />
      <Wave19Rows
        title="Windows, weekdays, and hours"
        explanation="Recent window beside the one before, and clock shape."
        emptyText="Add dated marks to place them in windows here."
        rows={[
          {
            name: `Recent ${depth.windowDays} days`,
            text: `${depth.recentWindow.markedEntries} marked entries, ` +
              `${depth.recentWindow.distinctPlaces} distinct places` +
              (depth.recentWindow.newPlaces.length > 0
                ? `; new here: ${depth.recentWindow.newPlaces.join(", ")}` : "") + ".",
          },
          {
            name: "Window before",
            text: `${depth.priorWindow.markedEntries} marked entries, ` +
              `${depth.priorWindow.distinctPlaces} distinct places.`,
          },
          ...depth.weekdays.filter((row) => row.markedEntries > 0).map((row) => ({
            name: row.label,
            text: `${row.markedEntries} marked entries (${wave17Share(row.share)}).`,
          })),
          ...depth.hourBands.filter((row) => row.markedEntries > 0).map((row) => ({
            name: row.label,
            text: `${row.markedEntries} marked entries (${wave17Share(row.share)}).`,
          })),
          ...depth.months.map((row) => ({
            name: row.monthKey,
            text: `${row.markedEntries} marked entries, ${row.distinctPlaces} distinct places.`,
          })),
        ]}
      />
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(placeDepthText(depth), "Copied the place patterns.", setStatus)}
      >
        Copy place patterns
      </button>
    </section>
  );
}

/* ---------------- People journal depth (peopleDepth) ---------------- */

type PeopleView = "all" | "people" | "dimensions" | "focus" | "windows";

const PEOPLE_VIEWS: readonly { id: PeopleView; name: string; explanation: string }[] = [
  { id: "all", name: "All people readings", explanation: "People, dimensions, focus steps, and windows together." },
  { id: "people", name: "People, one by one", explanation: "Entries, days, span, returns, and company per name." },
  { id: "dimensions", name: "Relation and presence", explanation: "Declared relation, presence, contact, context, groups." },
  { id: "focus", name: "Focus, pairs, and returns", explanation: "Primary-name steps, shared entries, quiet returns." },
  { id: "windows", name: "Windows, weekdays, hours", explanation: "Recent window beside the one before, and clock shape." },
];

interface PastedPeopleEntry {
  id: string; dateKey: string; hour: string; names: string;
  relation: string; presence: string; contact: string; context: string;
  groups: string; markers: string; moods: string;
}

const PEOPLE_RELATION_OPTIONS = [
  { value: "", label: "Relation not stated" },
  ...PEOPLE_RELATIONS.map((relation) => ({ value: relation, label: PEOPLE_RELATION_LABELS[relation] })),
];

const PEOPLE_PRESENCE_OPTIONS = [
  { value: "", label: "Presence not stated" },
  ...PEOPLE_PRESENCES.map((presence) => ({ value: presence, label: PEOPLE_PRESENCE_LABELS[presence] })),
];

const PEOPLE_CONTACT_OPTIONS = [
  { value: "", label: "Contact not stated" },
  ...PEOPLE_CONTACTS.map((contact) => ({ value: contact, label: PEOPLE_CONTACT_LABELS[contact] })),
];

const PEOPLE_CONTEXT_OPTIONS = [
  { value: "", label: "Context not stated" },
  ...PEOPLE_CONTEXTS.map((context) => ({ value: context, label: PEOPLE_CONTEXT_LABELS[context] })),
];

function JournalPeopleSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<PeopleView>("all");
  const [thisMarked, setThisMarked] = useState(false);
  const [thisNames, setThisNames] = useState("");
  const [thisRelation, setThisRelation] = useState("");
  const [thisPresence, setThisPresence] = useState("");
  const [thisContact, setThisContact] = useState("");
  const [thisContext, setThisContext] = useState("");
  const [thisGroups, setThisGroups] = useState("");
  const [thisMarkers, setThisMarkers] = useState("");
  const [thisMoods, setThisMoods] = useState("");
  const [pasted, setPasted] = useState<PastedPeopleEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [hour, setHour] = useState("");
  const [names, setNames] = useState("");
  const [relation, setRelation] = useState("");
  const [presence, setPresence] = useState("");
  const [contact, setContact] = useState("");
  const [context, setContext] = useState("");
  const [groups, setGroups] = useState("");
  const [markers, setMarkers] = useState("");
  const [moods, setMoods] = useState("");
  const [windowDays, setWindowDays] = useState("");
  const [quietDays, setQuietDays] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<PeopleView, "all">): boolean => view === "all" || view === id;

  const depth = useMemo(() => {
    const entries: PeopleEntry[] = pasted.map((entry) => {
      const at = new Date(
        `${entry.dateKey}T${String(Math.min(23, Math.max(0, wave18Num(entry.hour) ?? 12))).padStart(2, "0")}:00:00`,
      ).getTime();
      return {
        id: entry.id, title: "", bodyText: "",
        createdAt: at, updatedAt: at,
        declaredPeople: wave17Words(entry.names),
        peopleRelation: entry.relation || undefined,
        peoplePresence: entry.presence || undefined,
        peopleContact: entry.contact || undefined,
        peopleContext: entry.context || undefined,
        peopleGroups: wave17Words(entry.groups),
        peopleMarkers: wave17Words(entry.markers),
        mood: wave17Words(entry.moods),
      };
    });
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now,
        declaredPeople: wave17Words(thisNames),
        peopleRelation: thisRelation || undefined,
        peoplePresence: thisPresence || undefined,
        peopleContact: thisContact || undefined,
        peopleContext: thisContext || undefined,
        peopleGroups: wave17Words(thisGroups),
        peopleMarkers: wave17Words(thisMarkers),
        mood: wave17Words(thisMoods),
      });
    }
    return peopleDepth(entries, {
      today: localDateKey(new Date()),
      windowDays: wave18Num(windowDays),
      returnAfterQuietDays: wave18Num(quietDays),
    });
  }, [pasted, thisMarked, thisNames, thisRelation, thisPresence,
    thisContact, thisContext, thisGroups, thisMarkers, thisMoods,
    props.documentText, windowDays, quietDays]);
  const prompt = peoplePromptForDate(localDateKey(new Date()));

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so marks line up plainly.");
      return;
    }
    if (names.trim() === "" && relation === "" && presence === "") {
      setStatus("Name who the entry is about, or state a relation or presence first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `people-${entries.length + 1}-${date}`,
      dateKey: date, hour, names, relation, presence, contact,
      context, groups, markers, moods,
    }]);
    setStatus(`People mark from ${date} added. People patterns below now count it.`);
  };
  const dimensionRows = (
    rows: readonly PeopleDimensionTrace[],
    prefix: string,
  ) => rows.filter((row) => row.entries > 0).map((row) => ({
    name: `${prefix}: ${row.label}${row.isCustom ? " (your word)" : ""}`,
    text: `${row.entries} entries (${wave17Share(row.share)}) on ${row.days} days, ` +
      `${row.distinctPeople} distinct people named beside it.`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave26-section" aria-label="People journal patterns">
      <SectionHeading
        title="People marks: who entries say they are about"
        explanation="Named people, relation, presence, focus, and returns."
      />
      <p className="vp-tools-note">{PEOPLE_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries, so it reads this
        piece only if you mark it, plus marks you add below, for
        this visit. Names stay in your words and are never
        merged on a guess. Nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {prompt !== null && (
        <p className="vp-tools-prompt">Today&apos;s people prompt: {prompt.text}</p>
      )}
      <Wave17Choices label="Which people reading to show" options={PEOPLE_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="This piece" explanation="Counted today only if you mark it below." />
      {wave18Toggle({
        label: "This piece carries a people mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-people-this-names" label="People named here (comma-separated, optional)" value={thisNames} placeholder="Your own word for each person" onChange={setThisNames} />
      <Wave17Select id="vp-tools-people-this-relation" label="Relation here" value={thisRelation} options={PEOPLE_RELATION_OPTIONS} onChange={setThisRelation} />
      <Wave17Select id="vp-tools-people-this-presence" label="Presence here" value={thisPresence} options={PEOPLE_PRESENCE_OPTIONS} onChange={setThisPresence} />
      <Wave17Select id="vp-tools-people-this-contact" label="Contact here" value={thisContact} options={PEOPLE_CONTACT_OPTIONS} onChange={setThisContact} />
      <Wave17Select id="vp-tools-people-this-context" label="Context here" value={thisContext} options={PEOPLE_CONTEXT_OPTIONS} onChange={setThisContext} />
      <Wave17TextField id="vp-tools-people-this-groups" label="Circles named (comma-separated, optional)" value={thisGroups} placeholder="For example “book-club”" onChange={setThisGroups} />
      <Wave17TextField id="vp-tools-people-this-markers" label="Markers noted (comma-separated, optional)" value={thisMarkers} placeholder="A small detail, in your own words" onChange={setThisMarkers} />
      <Wave17TextField id="vp-tools-people-this-moods" label="Mood words tagged (comma-separated, optional)" value={thisMoods} placeholder="Counted beside the mark, never as a cause" onChange={setThisMoods} />

      <SectionHeading title="Add a past people mark" explanation="One entry's day, hour, and declared people." />
      <Wave17TextField id="vp-tools-people-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave17TextField id="vp-tools-people-hour" label="Hour written, 0 to 23 (optional)" value={hour} placeholder="Blank reads as midday" type="number" onChange={setHour} />
      <Wave17TextField id="vp-tools-people-names" label="People named (comma-separated, optional)" value={names} placeholder="As you named them then" onChange={setNames} />
      <Wave17Select id="vp-tools-people-relation" label="Relation" value={relation} options={PEOPLE_RELATION_OPTIONS} onChange={setRelation} />
      <Wave17Select id="vp-tools-people-presence" label="Presence" value={presence} options={PEOPLE_PRESENCE_OPTIONS} onChange={setPresence} />
      <Wave17Select id="vp-tools-people-contact" label="Contact" value={contact} options={PEOPLE_CONTACT_OPTIONS} onChange={setContact} />
      <Wave17Select id="vp-tools-people-context" label="Context" value={context} options={PEOPLE_CONTEXT_OPTIONS} onChange={setContext} />
      <Wave17TextField id="vp-tools-people-groups" label="Circles named (comma-separated, optional)" value={groups} placeholder="Counted beside the names" onChange={setGroups} />
      <Wave17TextField id="vp-tools-people-markers" label="Markers noted (comma-separated, optional)" value={markers} placeholder="In your own words" onChange={setMarkers} />
      <Wave17TextField id="vp-tools-people-moods" label="Mood words tagged (comma-separated, optional)" value={moods} placeholder="Counted beside the mark" onChange={setMoods} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this people mark
      </button>
      <Wave17TextField id="vp-tools-people-window" label="Recent window in days (optional)" value={windowDays} placeholder="Default 30 days" type="number" onChange={setWindowDays} />
      <Wave17TextField id="vp-tools-people-quiet" label="Quiet days before a return counts (optional)" value={quietDays} placeholder="Default 30 days" type="number" onChange={setQuietDays} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.names.trim() !== "" ? entry.names : "No person named"}
                  {entry.relation !== "" ? ` · ${entry.relation}` : ""}
                  {entry.presence !== "" ? ` · ${entry.presence}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setPasted((items) => items.filter((item) => item.id !== entry.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Marked entries" value={String(depth.markedEntries)} explanation={`${depth.markedDays} marked days in all.`} />
        <StatCard name="Named entries" value={String(depth.namedEntries)} explanation={`${depth.distinctPeople} distinct people named.`} />
        <StatCard name="Returns" value={String(depth.returnCount)} explanation={`After ${depth.returnAfterQuietDays} quiet days or more.`} />
        <StatCard name="Focus turns" value={String(depth.focus.turns)} explanation={`${depth.focus.stays} stays with the same primary name.`} />
      </div>

      {show("people") && (
        <Wave19Rows
          title="People, one by one"
          explanation="Entries, days, span, returns, and company per name."
          emptyText="Name a person above to trace them here."
          rows={depth.people.map((row) => ({
            name: row.displayLabel,
            text: `${row.entries} entries (${wave17Share(row.shareOfNamed)} of named) ` +
              `on ${row.days} days, ${row.firstDay} to ${row.lastDay}; ` +
              `${row.primaryEntries} as the primary name; ${row.returns} returns` +
              (row.longestQuietDays === null ? "" : `, longest quiet ${row.longestQuietDays} days`) +
              (row.coNamed.length > 0
                ? `; named beside: ${row.coNamed.map((item) => item.label).join(", ")}` : "") + ".",
          }))}
        />
      )}
      {show("dimensions") && (
        <Wave19Rows
          title="Relation, presence, contact, context"
          explanation="Declared dimensions counted across marked entries."
          emptyText="State a relation, presence, contact, or context to count it here."
          rows={[
            ...dimensionRows(depth.relations, "Relation"),
            ...dimensionRows(depth.presences, "Presence"),
            ...dimensionRows(depth.contacts, "Contact"),
            ...dimensionRows(depth.contexts, "Context"),
            ...depth.groups.map((row) => ({
              name: `Circle: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days, ${row.firstDay} to ${row.lastDay}.`,
            })),
            ...depth.markers.map((row) => ({
              name: `Marker: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days, ${row.firstDay} to ${row.lastDay}.`,
            })),
          ]}
        />
      )}
      {show("focus") && (
        <Wave19Rows
          title="Focus steps, pairs, and returns"
          explanation="Primary-name steps, shared entries, quiet returns."
          emptyText="Name people on dated entries to read focus here."
          rows={[
            {
              name: "Steps between entries",
              text: depth.focus.steps === 0
                ? "Two dated named entries make a step."
                : `${depth.focus.steps} steps: ${depth.focus.stays} stays, ` +
                  `${depth.focus.turns} turns (${depth.focus.sameDayTurns} same day), ` +
                  `${depth.focus.returnsAfterElsewhere} returns after elsewhere.`,
            },
            ...depth.focus.turnsTaken.map((row) => ({
              name: `${row.from} to ${row.to}`,
              text: `${row.steps} steps (${row.sameDaySteps} same day), ${row.firstDay} to ${row.lastDay}.`,
            })),
            ...depth.focus.pairs.map((row) => ({
              name: `${row.people[0]} with ${row.people[1]}`,
              text: `Named together on ${row.entries} entries across ${row.days} days.`,
            })),
            ...depth.returns.map((row) => ({
              name: `Return: ${row.person}`,
              text: `Named again ${row.returnedOn} after ${row.quietDays} quiet days since ${row.previousDay}.`,
            })),
            ...(depth.focus.longestRun === null ? [] : [{
              name: "Longest run with one primary name",
              text: `${depth.focus.longestRun.person}: ${depth.focus.longestRun.entries} entries, ` +
                `${depth.focus.longestRun.firstDay} to ${depth.focus.longestRun.lastDay}.`,
            }]),
          ]}
        />
      )}
      {show("windows") && (
        <Wave19Rows
          title="Windows, weekdays, and hours"
          explanation="Recent window beside the one before, and clock shape."
          emptyText="Add dated marks to place them in windows here."
          rows={[
            {
              name: `Recent ${depth.windowDays} days`,
              text: `${depth.recentWindow.markedEntries} marked entries, ` +
                `${depth.recentWindow.distinctPeople} distinct people` +
                (depth.recentWindow.newPeople.length > 0
                  ? `; new here: ${depth.recentWindow.newPeople.join(", ")}` : "") + ".",
            },
            {
              name: "Window before",
              text: `${depth.priorWindow.markedEntries} marked entries, ` +
                `${depth.priorWindow.distinctPeople} distinct people.`,
            },
            ...depth.weekdays.filter((row) => row.markedEntries > 0).map((row) => ({
              name: row.label,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}).`,
            })),
            ...depth.hourBands.filter((row) => row.markedEntries > 0).map((row) => ({
              name: row.label,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}).`,
            })),
            ...depth.months.map((row) => ({
              name: row.monthKey,
              text: `${row.markedEntries} marked entries, ${row.distinctPeople} distinct people.`,
            })),
          ]}
        />
      )}
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(peopleDepthText(depth), "Copied the people patterns.", setStatus)}
      >
        Copy people patterns
      </button>
    </section>
  );
}

/* ---------------- Weather journal depth (weatherDepth) ---------------- */

type WeatherView = "all" | "conditions" | "skytemp" | "sequence" | "windows";

const WEATHER_VIEWS: readonly { id: WeatherView; name: string; explanation: string }[] = [
  { id: "all", name: "All weather readings", explanation: "Conditions, sky and temperature, sequence, and windows." },
  { id: "conditions", name: "Conditions, one by one", explanation: "Entries, days, span, returns, and company per condition." },
  { id: "skytemp", name: "Sky and temperature", explanation: "Declared sky, stated temperatures, bands, and markers." },
  { id: "sequence", name: "Order and declared days", explanation: "Condition steps, pairs, runs, gaps, and quiet returns." },
  { id: "windows", name: "Windows and cross-reads", explanation: "Recent window, months, stated season, mood, and energy." },
];

interface PastedWeatherEntry {
  id: string; dateKey: string; hour: string; conditions: string;
  sky: string; temp: string; feelsLike: string; markers: string;
  season: string; moods: string; energy: string;
}

const WEATHER_SKY_OPTIONS = [
  { value: "", label: "Sky not stated" },
  ...WEATHER_SKIES.map((sky) => ({ value: sky, label: WEATHER_SKY_LABELS[sky] })),
];

function JournalWeatherSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<WeatherView>("all");
  const [thisMarked, setThisMarked] = useState(false);
  const [thisConditions, setThisConditions] = useState("");
  const [thisSky, setThisSky] = useState("");
  const [thisTemp, setThisTemp] = useState("");
  const [thisFeelsLike, setThisFeelsLike] = useState("");
  const [thisMarkers, setThisMarkers] = useState("");
  const [thisSeason, setThisSeason] = useState("");
  const [thisMoods, setThisMoods] = useState("");
  const [thisEnergy, setThisEnergy] = useState("");
  const [pasted, setPasted] = useState<PastedWeatherEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [hour, setHour] = useState("");
  const [conditions, setConditions] = useState("");
  const [sky, setSky] = useState("");
  const [temp, setTemp] = useState("");
  const [feelsLike, setFeelsLike] = useState("");
  const [markers, setMarkers] = useState("");
  const [season, setSeason] = useState("");
  const [moods, setMoods] = useState("");
  const [energy, setEnergy] = useState("");
  const [windowDays, setWindowDays] = useState("");
  const [quietDays, setQuietDays] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<WeatherView, "all">): boolean => view === "all" || view === id;

  const depth = useMemo(() => {
    const entries: WeatherEntry[] = pasted.map((entry) => {
      const at = new Date(
        `${entry.dateKey}T${String(Math.min(23, Math.max(0, wave18Num(entry.hour) ?? 12))).padStart(2, "0")}:00:00`,
      ).getTime();
      return {
        id: entry.id, title: "", bodyText: "",
        createdAt: at, updatedAt: at,
        declaredWeather: wave17Words(entry.conditions),
        sky: entry.sky || undefined,
        temp: entry.temp.trim() || undefined,
        feelsLike: entry.feelsLike.trim() || undefined,
        weatherMarkers: wave17Words(entry.markers),
        declaredSeason: entry.season.trim() || undefined,
        mood: wave17Words(entry.moods),
        energy: entry.energy.trim() || undefined,
      };
    });
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now,
        declaredWeather: wave17Words(thisConditions),
        sky: thisSky || undefined,
        temp: thisTemp.trim() || undefined,
        feelsLike: thisFeelsLike.trim() || undefined,
        weatherMarkers: wave17Words(thisMarkers),
        declaredSeason: thisSeason.trim() || undefined,
        mood: wave17Words(thisMoods),
        energy: thisEnergy.trim() || undefined,
      });
    }
    return weatherDepth(entries, {
      today: localDateKey(new Date()),
      windowDays: wave18Num(windowDays),
      returnAfterQuietDays: wave18Num(quietDays),
    });
  }, [pasted, thisMarked, thisConditions, thisSky, thisTemp,
    thisFeelsLike, thisMarkers, thisSeason, thisMoods, thisEnergy,
    props.documentText, windowDays, quietDays]);
  const prompt = weatherPromptForDate(localDateKey(new Date()));

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so marks line up plainly.");
      return;
    }
    if (conditions.trim() === "" && sky === "" && temp.trim() === "") {
      setStatus("State a condition, a sky, or a temperature first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `weather-${entries.length + 1}-${date}`,
      dateKey: date, hour, conditions, sky, temp, feelsLike,
      markers, season, moods, energy,
    }]);
    setStatus(`Weather mark from ${date} added. Weather patterns below now count it.`);
  };

  return (
    <section className="vp-tools-stack vp-tools-wave27-section" aria-label="Weather journal patterns">
      <SectionHeading
        title="Weather marks: weather entries say they carry"
        explanation="Declared conditions, sky, temperature, order, and returns."
      />
      <p className="vp-tools-note">{WEATHER_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries, so it reads this
        piece only if you mark it, plus marks you add below, for
        this visit. Entry wording is never scanned for weather,
        no location is used, and a stated temperature keeps its
        stated unit. Nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {prompt !== null && (
        <p className="vp-tools-prompt">Today&apos;s weather prompt: {prompt.text}</p>
      )}
      <Wave17Choices label="Which weather reading to show" options={WEATHER_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="This piece" explanation="Counted today only if you mark it below." />
      {wave18Toggle({
        label: "This piece carries a weather mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-weather-this-conditions" label="Conditions declared here (comma-separated, optional)" value={thisConditions} placeholder="For example “rain, wind” — your own words count" onChange={setThisConditions} />
      <Wave17Select id="vp-tools-weather-this-sky" label="Sky here" value={thisSky} options={WEATHER_SKY_OPTIONS} onChange={setThisSky} />
      <Wave17TextField id="vp-tools-weather-this-temp" label="Temperature as stated here (optional)" value={thisTemp} placeholder="For example “72f”, “18c”, or “cool”" onChange={setThisTemp} />
      <Wave17TextField id="vp-tools-weather-this-feels" label="Feels-like as stated here (optional)" value={thisFeelsLike} placeholder="Kept exactly as stated" onChange={setThisFeelsLike} />
      <Wave17TextField id="vp-tools-weather-this-markers" label="Markers noted (comma-separated, optional)" value={thisMarkers} placeholder="For example “first-frost”, “puddles”" onChange={setThisMarkers} />
      <Wave17TextField id="vp-tools-weather-this-season" label="Season stated here (optional)" value={thisSeason} placeholder="Only a stated season joins the cross-read" onChange={setThisSeason} />
      <Wave17TextField id="vp-tools-weather-this-moods" label="Mood words tagged (comma-separated, optional)" value={thisMoods} placeholder="Counted beside the mark, never as a cause" onChange={setThisMoods} />
      <Wave17TextField id="vp-tools-weather-this-energy" label="Energy mark here (optional)" value={thisEnergy} placeholder="Your word, or your own 1 to 5" onChange={setThisEnergy} />

      <SectionHeading title="Add a past weather mark" explanation="One entry's day, hour, and declared weather." />
      <Wave17TextField id="vp-tools-weather-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave17TextField id="vp-tools-weather-hour" label="Hour written, 0 to 23 (optional)" value={hour} placeholder="Blank reads as midday" type="number" onChange={setHour} />
      <Wave17TextField id="vp-tools-weather-conditions" label="Conditions declared (comma-separated, optional)" value={conditions} placeholder="As you marked them then" onChange={setConditions} />
      <Wave17Select id="vp-tools-weather-sky" label="Sky" value={sky} options={WEATHER_SKY_OPTIONS} onChange={setSky} />
      <Wave17TextField id="vp-tools-weather-temp" label="Temperature as stated (optional)" value={temp} placeholder="A figure keeps its stated unit" onChange={setTemp} />
      <Wave17TextField id="vp-tools-weather-feels" label="Feels-like as stated (optional)" value={feelsLike} placeholder="Kept exactly as stated" onChange={setFeelsLike} />
      <Wave17TextField id="vp-tools-weather-markers" label="Markers noted (comma-separated, optional)" value={markers} placeholder="In your own words" onChange={setMarkers} />
      <Wave17TextField id="vp-tools-weather-season" label="Season stated then (optional)" value={season} placeholder="Never read from the calendar" onChange={setSeason} />
      <Wave17TextField id="vp-tools-weather-moods" label="Mood words tagged (comma-separated, optional)" value={moods} placeholder="Counted beside the mark" onChange={setMoods} />
      <Wave17TextField id="vp-tools-weather-energy" label="Energy mark then (optional)" value={energy} placeholder="Your word, or your own 1 to 5" onChange={setEnergy} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this weather mark
      </button>
      <Wave17TextField id="vp-tools-weather-window" label="Recent window in days (optional)" value={windowDays} placeholder="Default 30 days" type="number" onChange={setWindowDays} />
      <Wave17TextField id="vp-tools-weather-quiet" label="Quiet days before a return counts (optional)" value={quietDays} placeholder="Default 30 days" type="number" onChange={setQuietDays} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.conditions.trim() !== "" ? entry.conditions : "No condition stated"}
                  {entry.sky !== "" ? ` · ${entry.sky}` : ""}
                  {entry.temp.trim() !== "" ? ` · ${entry.temp}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setPasted((items) => items.filter((item) => item.id !== entry.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Marked entries" value={String(depth.markedEntries)} explanation={`${depth.markedDays} marked days in all.`} />
        <StatCard name="Conditions" value={String(depth.distinctConditions)} explanation={`${depth.conditionEntries} entries declare at least one.`} />
        <StatCard name="Returns" value={String(depth.returnCount)} explanation={`After ${depth.returnAfterQuietDays} quiet days or more.`} />
        <StatCard name="Condition steps" value={String(depth.sequence.steps)} explanation={`${depth.sequence.stays} stays, ${depth.sequence.changes} changes.`} />
      </div>

      {show("conditions") && (
        <Wave19Rows
          title="Conditions, one by one"
          explanation="Entries, days, span, returns, and company per condition."
          emptyText="Declare a condition above to trace it here."
          rows={depth.conditions.filter((row) => row.entries > 0).map((row) => ({
            name: `${row.label}${row.isCustom ? " (your word)" : ""}`,
            text: `${row.entries} entries (${wave17Share(row.shareOfMarked)} of marked) ` +
              `on ${row.days} days, ${row.firstDay} to ${row.lastDay}; ` +
              `${row.primaryEntries} as the primary condition; ${row.returns} returns` +
              (row.longestQuietDays === null ? "" : `, longest quiet ${row.longestQuietDays} days`) +
              (row.skies.length > 0
                ? `; skies beside it: ${row.skies.map((item) => item.label).join(", ")}` : "") + ".",
          }))}
        />
      )}
      {show("skytemp") && (
        <Wave19Rows
          title="Sky, temperature, and markers"
          explanation="Declared sky and stated figures, each unit kept apart."
          emptyText="State a sky, temperature, or marker to count it here."
          rows={[
            ...depth.skies.filter((row) => row.entries > 0).map((row) => ({
              name: `Sky: ${row.label}${row.isCustom ? " (your word)" : ""}`,
              text: `${row.entries} entries (${wave17Share(row.share)}) on ${row.days} days, ` +
                `${row.distinctConditions} distinct conditions beside it.`,
            })),
            ...depth.temperature.bands.filter((row) => row.entries > 0).map((row) => ({
              name: `Temperature band: ${row.label}`,
              text: `${row.entries} entries (${wave17Share(row.share)}) on ${row.days} days.`,
            })),
            ...depth.temperature.byUnit.filter((row) => row.figures > 0).map((row) => ({
              name: `Stated figures: ${row.label}`,
              text: `${row.figures} figures` +
                (row.min === null || row.max === null
                  ? "."
                  : `, from ${formatNumber(row.min)} to ${formatNumber(row.max)} as stated.`),
            })),
            ...depth.feelsLike.bands.filter((row) => row.entries > 0).map((row) => ({
              name: `Feels-like band: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days.`,
            })),
            ...depth.markers.map((row) => ({
              name: `Marker: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days, ${row.firstDay} to ${row.lastDay}.`,
            })),
          ]}
        />
      )}
      {show("sequence") && (
        <Wave19Rows
          title="Order, pairs, runs, and returns"
          explanation="Primary-condition steps and declared days in order."
          emptyText="Declare conditions on dated entries to read order here."
          rows={[
            {
              name: "Steps between entries",
              text: depth.sequence.steps === 0
                ? "Two dated condition entries make a step."
                : `${depth.sequence.steps} steps: ${depth.sequence.stays} stays, ` +
                  `${depth.sequence.changes} changes (${depth.sequence.sameDayChanges} same day), ` +
                  `${depth.sequence.returnsAfterElsewhere} returns after elsewhere.`,
            },
            ...depth.sequence.routes.map((row) => ({
              name: `${row.from} to ${row.to}`,
              text: `${row.steps} steps (${row.sameDaySteps} same day), ${row.firstDay} to ${row.lastDay}.`,
            })),
            ...depth.sequence.pairs.map((row) => ({
              name: `${row.conditions[0]} with ${row.conditions[1]}`,
              text: `Declared together on ${row.entries} entries across ${row.days} days.`,
            })),
            ...(depth.declaredDays.longestRun === null ? [] : [{
              name: "Longest run of declared days",
              text: `${depth.declaredDays.longestRun.days} days, ` +
                `${depth.declaredDays.longestRun.firstDay} to ${depth.declaredDays.longestRun.lastDay}; ` +
                "a description of the marks, not a target.",
            }]),
            ...depth.returns.map((row) => ({
              name: `Return: ${row.condition}`,
              text: `Declared again ${row.returnedOn} after ${row.quietDays} quiet days since ${row.previousDay}.`,
            })),
          ]}
        />
      )}
      {show("windows") && (
        <Wave19Rows
          title="Windows, months, and cross-reads"
          explanation="Recent window beside the one before, both sides declared."
          emptyText="Add dated marks to place them in windows here."
          rows={[
            {
              name: `Recent ${depth.windowDays} days`,
              text: `${depth.recentWindow.markedEntries} marked entries, ` +
                `${depth.recentWindow.distinctConditions} distinct conditions` +
                (depth.recentWindow.newConditions.length > 0
                  ? `; new here: ${depth.recentWindow.newConditions.join(", ")}` : "") + ".",
            },
            {
              name: "Window before",
              text: `${depth.priorWindow.markedEntries} marked entries, ` +
                `${depth.priorWindow.distinctConditions} distinct conditions.`,
            },
            ...depth.weekdays.filter((row) => row.markedEntries > 0).map((row) => ({
              name: row.label,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}).`,
            })),
            ...depth.hourBands.filter((row) => row.markedEntries > 0).map((row) => ({
              name: row.label,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}).`,
            })),
            ...depth.months.map((row) => ({
              name: row.monthKey,
              text: `${row.markedEntries} marked entries, ${row.distinctConditions} distinct conditions.`,
            })),
            ...depth.seasonCrossRead.bySeason.filter((row) => row.entries > 0).map((row) => ({
              name: `Stated season: ${row.label}`,
              text: `${row.entries} entries declaring weather beside it, ` +
                `${row.distinctConditions} distinct conditions.`,
            })),
            {
              name: "Mood and energy beside weather",
              text: `${depth.moodEnergyCrossRead.weatherAndMoodEntries} entries declare ` +
                `both weather and mood; ${depth.moodEnergyCrossRead.weatherAndEnergyEntries} ` +
                "declare both weather and energy. Counts beside each other, never a cause.",
            },
          ]}
        />
      )}
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(weatherDepthText(depth), "Copied the weather patterns.", setStatus)}
      >
        Copy weather patterns
      </button>
    </section>
  );
}

/* ---------------- Sleep journal depth (sleepDepth) ---------------- */

type SleepView = "all" | "duration" | "timing" | "words" | "sequence" | "windows";

const SLEEP_VIEWS: readonly { id: SleepView; name: string; explanation: string }[] = [
  { id: "all", name: "All sleep readings", explanation: "Duration, clock times, your words, order, and windows." },
  { id: "duration", name: "Stated duration", explanation: "Figures, ranges, and words exactly as stated, banded plainly." },
  { id: "timing", name: "Bedtime and wake", explanation: "Stated clock times in their windows, never subtracted." },
  { id: "words", name: "Descriptors and dreamt", explanation: "Your own sleep words, markers, and dreamt marks counted." },
  { id: "sequence", name: "Order and declared days", explanation: "Duration-band steps, runs, gaps, and quiet returns." },
  { id: "windows", name: "Windows and cross-reads", explanation: "Recent window, months, weekdays, mood, and energy." },
];

interface PastedSleepEntry {
  id: string; dateKey: string; hour: string; duration: string;
  bedtime: string; wake: string; dreamt: string; descriptors: string;
  markers: string; moods: string; energy: string;
}

const SLEEP_DREAMT_OPTIONS = [
  { value: "", label: "Dreamt not stated" },
  ...SLEEP_DREAMT_STATES.map((state) => ({
    value: state, label: SLEEP_DREAMT_STATE_LABELS[state],
  })),
];

function JournalSleepSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<SleepView>("all");
  const [thisMarked, setThisMarked] = useState(false);
  const [thisDuration, setThisDuration] = useState("");
  const [thisBedtime, setThisBedtime] = useState("");
  const [thisWake, setThisWake] = useState("");
  const [thisDreamt, setThisDreamt] = useState("");
  const [thisDescriptors, setThisDescriptors] = useState("");
  const [thisMarkers, setThisMarkers] = useState("");
  const [thisMoods, setThisMoods] = useState("");
  const [thisEnergy, setThisEnergy] = useState("");
  const [pasted, setPasted] = useState<PastedSleepEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [hour, setHour] = useState("");
  const [duration, setDuration] = useState("");
  const [bedtime, setBedtime] = useState("");
  const [wake, setWake] = useState("");
  const [dreamt, setDreamt] = useState("");
  const [descriptors, setDescriptors] = useState("");
  const [markers, setMarkers] = useState("");
  const [moods, setMoods] = useState("");
  const [energy, setEnergy] = useState("");
  const [windowDays, setWindowDays] = useState("");
  const [quietDays, setQuietDays] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<SleepView, "all">): boolean => view === "all" || view === id;

  const depth = useMemo(() => {
    const entries: SleepEntry[] = pasted.map((entry) => {
      const at = new Date(
        `${entry.dateKey}T${String(Math.min(23, Math.max(0, wave18Num(entry.hour) ?? 12))).padStart(2, "0")}:00:00`,
      ).getTime();
      return {
        id: entry.id, title: "", bodyText: "",
        createdAt: at, updatedAt: at,
        sleepDuration: entry.duration.trim() || undefined,
        bedtime: entry.bedtime.trim() || undefined,
        wake: entry.wake.trim() || undefined,
        dreamt: entry.dreamt || undefined,
        sleepDescriptors: wave17Words(entry.descriptors),
        sleepMarkers: wave17Words(entry.markers),
        mood: wave17Words(entry.moods),
        energy: entry.energy.trim() || undefined,
      };
    });
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now, sleep: true,
        sleepDuration: thisDuration.trim() || undefined,
        bedtime: thisBedtime.trim() || undefined,
        wake: thisWake.trim() || undefined,
        dreamt: thisDreamt || undefined,
        sleepDescriptors: wave17Words(thisDescriptors),
        sleepMarkers: wave17Words(thisMarkers),
        mood: wave17Words(thisMoods),
        energy: thisEnergy.trim() || undefined,
      });
    }
    return sleepDepth(entries, {
      today: localDateKey(new Date()),
      windowDays: wave18Num(windowDays),
      returnAfterQuietDays: wave18Num(quietDays),
    });
  }, [pasted, thisMarked, thisDuration, thisBedtime, thisWake, thisDreamt,
    thisDescriptors, thisMarkers, thisMoods, thisEnergy,
    props.documentText, windowDays, quietDays]);
  const prompt = sleepPromptForDate(localDateKey(new Date()));

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so marks line up plainly.");
      return;
    }
    if (duration.trim() === "" && bedtime.trim() === "" && wake.trim() === "" &&
        dreamt === "" && descriptors.trim() === "") {
      setStatus("State a duration, a clock time, a dreamt mark, or a descriptor first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `sleep-${entries.length + 1}-${date}`,
      dateKey: date, hour, duration, bedtime, wake, dreamt,
      descriptors, markers, moods, energy,
    }]);
    setStatus(`Sleep mark from ${date} added. Sleep patterns below now count it.`);
  };

  return (
    <section className="vp-tools-stack vp-tools-wave28-section" aria-label="Sleep journal patterns">
      <SectionHeading
        title="Sleep marks: sleep entries say they carry"
        explanation="Declared duration, bedtime, wake, descriptors, and dreamt."
      />
      <p className="vp-tools-note">{SLEEP_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries, so it reads this
        piece only if you mark it, plus marks you add below, for
        this visit. Entry wording is never scanned for sleep, a
        duration is never worked out from clock times, and no
        band here says enough or too little. Nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {prompt !== null && (
        <p className="vp-tools-prompt">Today&apos;s sleep prompt: {prompt.text}</p>
      )}
      <Wave17Choices label="Which sleep reading to show" options={SLEEP_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="This piece" explanation="Counted today only if you mark it below." />
      {wave18Toggle({
        label: "This piece carries a sleep mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-sleep-this-duration" label="Duration as stated here (optional)" value={thisDuration} placeholder="For example “7h30m”, “about 7h”, “6-8h”, or “short”" onChange={setThisDuration} />
      <Wave17TextField id="vp-tools-sleep-this-bedtime" label="Bedtime as stated here (optional)" value={thisBedtime} placeholder="For example “11:30pm”, “23:30”, or “late”" onChange={setThisBedtime} />
      <Wave17TextField id="vp-tools-sleep-this-wake" label="Wake time as stated here (optional)" value={thisWake} placeholder="For example “7:00am” or “early”" onChange={setThisWake} />
      <Wave17Select id="vp-tools-sleep-this-dreamt" label="Dreamt, as you declare it" value={thisDreamt} options={SLEEP_DREAMT_OPTIONS} onChange={setThisDreamt} />
      <Wave17TextField id="vp-tools-sleep-this-descriptors" label="Your words for the sleep (comma-separated, optional)" value={thisDescriptors} placeholder="For example “restless, settled” — counted as written" onChange={setThisDescriptors} />
      <Wave17TextField id="vp-tools-sleep-this-markers" label="Markers noted (comma-separated, optional)" value={thisMarkers} placeholder="For example “nap”, “alarm”, “woke-once”" onChange={setThisMarkers} />
      <Wave17TextField id="vp-tools-sleep-this-moods" label="Mood words tagged (comma-separated, optional)" value={thisMoods} placeholder="Counted beside the mark, never as a cause" onChange={setThisMoods} />
      <Wave17TextField id="vp-tools-sleep-this-energy" label="Energy mark here (optional)" value={thisEnergy} placeholder="Your word, or your own 1 to 5" onChange={setThisEnergy} />

      <SectionHeading title="Add a past sleep mark" explanation="One entry's day, hour, and declared sleep." />
      <Wave17TextField id="vp-tools-sleep-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave17TextField id="vp-tools-sleep-hour" label="Hour written, 0 to 23 (optional)" value={hour} placeholder="Blank reads as midday; never a bedtime" type="number" onChange={setHour} />
      <Wave17TextField id="vp-tools-sleep-duration" label="Duration as stated (optional)" value={duration} placeholder="A figure keeps its stated unit; a word stays a word" onChange={setDuration} />
      <Wave17TextField id="vp-tools-sleep-bedtime" label="Bedtime as stated (optional)" value={bedtime} placeholder="Kept exactly as stated" onChange={setBedtime} />
      <Wave17TextField id="vp-tools-sleep-wake" label="Wake time as stated (optional)" value={wake} placeholder="Kept exactly as stated" onChange={setWake} />
      <Wave17Select id="vp-tools-sleep-dreamt" label="Dreamt, as declared then" value={dreamt} options={SLEEP_DREAMT_OPTIONS} onChange={setDreamt} />
      <Wave17TextField id="vp-tools-sleep-descriptors" label="Your words then (comma-separated, optional)" value={descriptors} placeholder="Never merged or reworded" onChange={setDescriptors} />
      <Wave17TextField id="vp-tools-sleep-markers" label="Markers noted then (comma-separated, optional)" value={markers} placeholder="In your own words" onChange={setMarkers} />
      <Wave17TextField id="vp-tools-sleep-moods" label="Mood words tagged then (comma-separated, optional)" value={moods} placeholder="Counted beside the mark" onChange={setMoods} />
      <Wave17TextField id="vp-tools-sleep-energy" label="Energy mark then (optional)" value={energy} placeholder="Your word, or your own 1 to 5" onChange={setEnergy} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this sleep mark
      </button>
      <Wave17TextField id="vp-tools-sleep-window" label="Recent window in days (optional)" value={windowDays} placeholder="Default 30 days" type="number" onChange={setWindowDays} />
      <Wave17TextField id="vp-tools-sleep-quiet" label="Quiet days before a return counts (optional)" value={quietDays} placeholder="Default 30 days" type="number" onChange={setQuietDays} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.duration.trim() !== "" ? entry.duration : "No duration stated"}
                  {entry.bedtime.trim() !== "" ? ` · bed ${entry.bedtime}` : ""}
                  {entry.wake.trim() !== "" ? ` · wake ${entry.wake}` : ""}
                  {entry.descriptors.trim() !== "" ? ` · ${entry.descriptors}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setPasted((items) => items.filter((item) => item.id !== entry.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Marked entries" value={String(depth.markedEntries)} explanation={`${depth.markedDays} marked days in all.`} />
        <StatCard name="Durations stated" value={String(depth.durationEntries)} explanation={`${depth.duration.approximateEntries} stated approximately.`} />
        <StatCard name="Bedtime / wake stated" value={`${depth.bedtimeEntries} / ${depth.wakeEntries}`} explanation={`${depth.bothTimingEntries} entries state both, kept apart.`} />
        <StatCard name="Descriptor returns" value={String(depth.returnCount)} explanation={`After ${depth.returnAfterQuietDays} quiet days or more.`} />
      </div>

      {show("duration") && (
        <Wave19Rows
          title="Stated duration, band by band"
          explanation="Plain arithmetic bands; no band is a target."
          emptyText="State a duration above to band it here."
          rows={[
            ...depth.duration.bands.filter((row) => row.entries > 0).map((row) => ({
              name: row.label,
              text: `${row.entries} entries (${wave17Share(row.share)} of duration entries) ` +
                `on ${row.days} days` +
                (row.approximateEntries > 0
                  ? `, ${row.approximateEntries} stated approximately` : "") +
                (row.firstDay && row.lastDay ? `, ${row.firstDay} to ${row.lastDay}` : "") + ".",
            })),
            {
              name: "How durations were stated",
              text: `${depth.duration.figureEntries} single figures with a unit, ` +
                `${depth.duration.rangeEntries} ranges, ${depth.duration.wordEntries} ` +
                `in your own word, ${depth.duration.unitUndeclaredEntries} bare figures ` +
                "with no unit guessed.",
            },
            {
              name: "Stated figures in minutes",
              text: depth.duration.minutes.entries === 0
                ? "No single stated figure yet."
                : `${depth.duration.minutes.entries} figures, from ` +
                  `${formatNumber(depth.duration.minutes.min)} to ` +
                  `${formatNumber(depth.duration.minutes.max)} stated minutes; ` +
                  `median ${formatNumber(depth.duration.minutes.median)}.`,
            },
          ]}
        />
      )}
      {show("timing") && (
        <Wave19Rows
          title="Bedtime and wake, as stated"
          explanation="Clock windows and timing words, never subtracted."
          emptyText="State a bedtime or wake time to count it here."
          rows={[
            ...depth.bedtime.windows.filter((row) => row.entries > 0).map((row) => ({
              name: row.label,
              text: `${row.entries} entries (${wave17Share(row.share)}) on ${row.days} days.`,
            })),
            ...depth.wake.windows.filter((row) => row.entries > 0).map((row) => ({
              name: row.label,
              text: `${row.entries} entries (${wave17Share(row.share)}) on ${row.days} days.`,
            })),
            ...depth.bedtime.topClockTimes.map((row) => ({
              name: `Bedtime stated ${row.label}`,
              text: `${row.entries} entries.`,
            })),
            ...depth.wake.topClockTimes.map((row) => ({
              name: `Wake stated ${row.label}`,
              text: `${row.entries} entries.`,
            })),
            ...depth.bedtime.words.map((row) => ({
              name: `Bedtime word: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days; no clock time invented.`,
            })),
            ...depth.wake.words.map((row) => ({
              name: `Wake word: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days; no clock time invented.`,
            })),
            {
              name: "Both clock times stated",
              text: `${depth.timingCrossRead.bothClockEntries} entries state both as clock ` +
                `times, ${depth.timingCrossRead.bedtimeOnlyEntries} bedtime only, ` +
                `${depth.timingCrossRead.wakeOnlyEntries} wake only. The time between ` +
                "them is never calculated.",
            },
            ...depth.timingCrossRead.matrix.map((row) => ({
              name: `Bed window ${row.bedtimeWindow} with wake window ${row.wakeWindow}`,
              text: `${row.entries} entries on ${row.days} days, counted beside each other.`,
            })),
          ]}
        />
      )}
      {show("words") && (
        <Wave19Rows
          title="Your words, markers, and dreamt marks"
          explanation="Counted as written; nothing is interpreted."
          emptyText="Declare a descriptor, marker, or dreamt mark above."
          rows={[
            ...depth.descriptors.map((row) => ({
              name: `Descriptor: ${row.label}`,
              text: `${row.entries} entries (${wave17Share(row.share)} of marked) ` +
                `on ${row.days} days, ${row.firstDay} to ${row.lastDay}.`,
            })),
            {
              name: "Descriptor breadth",
              text: `${depth.distinctDescriptors} distinct descriptors across ` +
                `${depth.descriptorEntries} entries; ` +
                `${depth.breadth.singleEntryDescriptors} declared once, ` +
                `${depth.breadth.multiDayDescriptors} on more than one day.`,
            },
            ...depth.markers.map((row) => ({
              name: `Marker: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days, ${row.firstDay} to ${row.lastDay}.`,
            })),
            ...depth.dreamt.filter((row) => row.entries > 0).map((row) => ({
              name: row.label,
              text: `${row.entries} entries (${wave17Share(row.share)}) on ${row.days} days; ` +
                "a declaration only, naming no dream and interpreting nothing.",
            })),
          ]}
        />
      )}
      {show("sequence") && (
        <Wave19Rows
          title="Order, runs, gaps, and returns"
          explanation="Duration-band steps and declared days in order."
          emptyText="Declare durations on dated entries to read order here."
          rows={[
            {
              name: "Steps between entries",
              text: depth.sequence.steps === 0
                ? "Two dated banded entries make a step."
                : `${depth.sequence.steps} steps: ${depth.sequence.stays} stays, ` +
                  `${depth.sequence.changes} changes (${depth.sequence.sameDayChanges} same day), ` +
                  `${depth.sequence.returnsAfterElsewhere} returns after elsewhere.`,
            },
            ...depth.sequence.routes.map((row) => ({
              name: `${SLEEP_DURATION_BAND_LABELS[row.from]} to ${SLEEP_DURATION_BAND_LABELS[row.to]}`,
              text: `${row.steps} steps (${row.sameDaySteps} same day), ${row.firstDay} to ${row.lastDay}.`,
            })),
            ...(depth.sequence.longestRun === null ? [] : [{
              name: `Longest run in one band: ${SLEEP_DURATION_BAND_LABELS[depth.sequence.longestRun.band]}`,
              text: `${depth.sequence.longestRun.entries} entries, ` +
                `${depth.sequence.longestRun.firstDay} to ${depth.sequence.longestRun.lastDay}.`,
            }]),
            ...(depth.declaredDays.longestRun === null ? [] : [{
              name: "Longest run of declared days",
              text: `${depth.declaredDays.longestRun.days} days, ` +
                `${depth.declaredDays.longestRun.firstDay} to ${depth.declaredDays.longestRun.lastDay}; ` +
                "a description of the marks, not a target.",
            }]),
            {
              name: "Gaps between declared days",
              text: depth.declaredDays.gaps === 0
                ? "Two declared days make a gap."
                : `${depth.declaredDays.nextDay} next-day, ` +
                  `${depth.declaredDays.quiet1To6} with 1–6 quiet days, ` +
                  `${depth.declaredDays.quiet7To29} with 7–29, ` +
                  `${depth.declaredDays.quiet30Plus} with 30 or more; ` +
                  "a quiet stretch subtracts nothing.",
            },
            ...depth.returns.map((row) => ({
              name: `Return: ${row.descriptor}`,
              text: `Declared again ${row.returnedOn} after ${row.quietDays} quiet days since ${row.previousDay}.`,
            })),
          ]}
        />
      )}
      {show("windows") && (
        <Wave19Rows
          title="Windows, months, and cross-reads"
          explanation="Recent window beside the one before, both sides declared."
          emptyText="Add dated marks to place them in windows here."
          rows={[
            {
              name: `Recent ${depth.windowDays} days`,
              text: `${depth.recentWindow.markedEntries} marked entries, ` +
                `${depth.recentWindow.durationEntries} durations, ` +
                `${depth.recentWindow.distinctDescriptors} distinct descriptors` +
                (depth.recentWindow.newDescriptors.length > 0
                  ? `; new here: ${depth.recentWindow.newDescriptors.join(", ")}` : "") + ".",
            },
            {
              name: "Window before",
              text: `${depth.priorWindow.markedEntries} marked entries, ` +
                `${depth.priorWindow.durationEntries} durations, ` +
                `${depth.priorWindow.distinctDescriptors} distinct descriptors.`,
            },
            ...depth.weekdays.filter((row) => row.markedEntries > 0).map((row) => ({
              name: row.label,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}).`,
            })),
            ...depth.hourBands.filter((row) => row.markedEntries > 0).map((row) => ({
              name: `Written ${row.label.toLowerCase()}`,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}); ` +
                "writing time only, never sleep timing.",
            })),
            ...depth.months.map((row) => ({
              name: row.monthKey,
              text: `${row.markedEntries} marked entries, ${row.durationEntries} durations, ` +
                `${row.distinctDescriptors} distinct descriptors.`,
            })),
            {
              name: "Mood and energy beside sleep",
              text: `${depth.moodEnergyCrossRead.sleepAndMoodEntries} entries declare ` +
                `both sleep and mood; ${depth.moodEnergyCrossRead.sleepAndEnergyEntries} ` +
                "declare both sleep and energy. Counts beside each other, never a cause.",
            },
            ...depth.moodEnergyCrossRead.moods.map((row) => ({
              name: `Mood beside sleep: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days.`,
            })),
          ]}
        />
      )}
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(sleepDepthText(depth), "Copied the sleep patterns.", setStatus)}
      >
        Copy sleep patterns
      </button>
    </section>
  );
}

/* ---------------- Food journal depth (foodDepth) ---------------- */

type FoodView = "all" | "foods" | "meals" | "order" | "days" | "writing";

const FOOD_VIEWS: readonly { id: FoodView; name: string; explanation: string }[] = [
  { id: "all", name: "All food readings", explanation: "Foods, meals, order, declared days, windows, and writing." },
  { id: "foods", name: "Declared foods", explanation: "Each food label you marked, and where it returns." },
  { id: "meals", name: "Meals and occasions", explanation: "Meal names and occasions, each kept as stated." },
  { id: "order", name: "Order and pairs", explanation: "Primary food steps, foods declared together, runs." },
  { id: "days", name: "Days and windows", explanation: "Declared days, gaps, returns, months, and windows." },
  { id: "writing", name: "Writing beside marks", explanation: "Weekdays, writing hours, shapes, and entry lengths." },
];

interface PastedFoodEntry {
  id: string; dateKey: string; hour: string; foods: string;
  mealLabels: string; occasion: string; bare: boolean;
}

function JournalFoodSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<FoodView>("all");
  const [thisMarked, setThisMarked] = useState(false);
  const [thisFoods, setThisFoods] = useState("");
  const [thisMealLabels, setThisMealLabels] = useState("");
  const [thisOccasion, setThisOccasion] = useState("");
  const [pasted, setPasted] = useState<PastedFoodEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [hour, setHour] = useState("");
  const [foods, setFoods] = useState("");
  const [mealLabels, setMealLabels] = useState("");
  const [occasion, setOccasion] = useState("");
  const [bare, setBare] = useState(false);
  const [windowDays, setWindowDays] = useState("");
  const [quietDays, setQuietDays] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<FoodView, "all">): boolean => view === "all" || view === id;

  const depth = useMemo(() => {
    const entries: FoodEntry[] = pasted.map((entry) => {
      const at = new Date(
        `${entry.dateKey}T${String(Math.min(23, Math.max(0, wave18Num(entry.hour) ?? 12))).padStart(2, "0")}:00:00`,
      ).getTime();
      return {
        id: entry.id, title: "", bodyText: "",
        createdAt: at, updatedAt: at,
        food: entry.bare ? true : undefined,
        foods: wave17Words(entry.foods),
        declaredMeals: wave17Words(entry.mealLabels),
        mealOccasion: entry.occasion.trim() || undefined,
      };
    });
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now, food: true,
        foods: wave17Words(thisFoods),
        declaredMeals: wave17Words(thisMealLabels),
        mealOccasion: thisOccasion.trim() || undefined,
      });
    }
    return foodDepth(entries, {
      today: localDateKey(new Date()),
      windowDays: wave18Num(windowDays),
      returnAfterQuietDays: wave18Num(quietDays),
    });
  }, [pasted, thisMarked, thisFoods, thisMealLabels, thisOccasion,
    props.documentText, windowDays, quietDays]);
  const prompt = foodPromptForDate(localDateKey(new Date()));

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so marks line up plainly.");
      return;
    }
    if (!bare && foods.trim() === "" && mealLabels.trim() === "" &&
        occasion.trim() === "") {
      setStatus("Declare a food, a meal name, an occasion, or a bare mark first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `food-${entries.length + 1}-${date}`,
      dateKey: date, hour, foods, mealLabels, occasion, bare,
    }]);
    setStatus(`Food mark from ${date} added. Food patterns below now count it.`);
  };

  return (
    <section className="vp-tools-stack vp-tools-wave29-section" aria-label="Food journal patterns">
      <SectionHeading
        title="Food marks: meals entries say they carry"
        explanation="Declared foods, meal names, occasions, order, and returns."
      />
      <p className="vp-tools-note">{FOOD_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries, so it reads
        this piece only if you mark it, plus marks you add
        below, for this visit. Entry wording is never scanned
        for food, a food label never implies an occasion, and
        the hour written never implies when anything was
        eaten. Nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {prompt !== null && (
        <p className="vp-tools-prompt">Today&apos;s food prompt: {prompt.text}</p>
      )}
      <Wave17Choices label="Which food reading to show" options={FOOD_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="This piece" explanation="Counted today only if you mark it below." />
      {wave18Toggle({
        label: "This piece carries a food mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-food-this-foods" label="Foods declared here (comma-separated, optional)" value={thisFoods} placeholder="For example “tomato soup, toast” — kept as written" onChange={setThisFoods} />
      <Wave17TextField id="vp-tools-food-this-meals" label="Meal names here (comma-separated, optional)" value={thisMealLabels} placeholder="A name for the meal; occasion words count as occasions" onChange={setThisMealLabels} />
      <Wave17TextField id="vp-tools-food-this-occasion" label="Meal occasion here, in your words (optional)" value={thisOccasion} placeholder="For example “breakfast”, “supper”, or your own word" onChange={setThisOccasion} />

      <SectionHeading title="Add a past food mark" explanation="One entry's day, hour, and declared food or meal." />
      <Wave17TextField id="vp-tools-food-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave17TextField id="vp-tools-food-hour" label="Hour written, 0 to 23 (optional)" value={hour} placeholder="Blank reads as midday; never a mealtime" type="number" onChange={setHour} />
      <Wave17TextField id="vp-tools-food-foods" label="Foods declared then (comma-separated, optional)" value={foods} placeholder="Labels counted as written; near spellings stay apart" onChange={setFoods} />
      <Wave17TextField id="vp-tools-food-meals" label="Meal names then (comma-separated, optional)" value={mealLabels} placeholder="A meal name does not also declare its foods" onChange={setMealLabels} />
      <Wave17TextField id="vp-tools-food-occasion" label="Meal occasion then, in your words (optional)" value={occasion} placeholder="Kept as stated; no occasion is inferred" onChange={setOccasion} />
      {wave18Toggle({
        label: "Bare mark, no detail",
        text: "A food or meal mark with no label attached.",
        pressed: bare,
        onToggle: () => setBare((value) => !value),
      })}
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this food mark
      </button>
      <Wave17TextField id="vp-tools-food-window" label="Recent window in days (optional)" value={windowDays} placeholder="Default 30 days" type="number" onChange={setWindowDays} />
      <Wave17TextField id="vp-tools-food-quiet" label="Quiet days before a return counts (optional)" value={quietDays} placeholder="Default 30 days" type="number" onChange={setQuietDays} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.foods.trim() !== "" ? entry.foods : "No food label stated"}
                  {entry.mealLabels.trim() !== "" ? ` · meal ${entry.mealLabels}` : ""}
                  {entry.occasion.trim() !== "" ? ` · ${entry.occasion}` : ""}
                  {entry.bare ? " · bare mark" : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setPasted((items) => items.filter((item) => item.id !== entry.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Marked entries" value={String(depth.markedEntries)} explanation={`${depth.markedDays} marked days in all.`} />
        <StatCard name="Distinct foods" value={String(depth.distinctFoods)} explanation={`${depth.foodEntries} entries declare a food.`} />
        <StatCard name="Meal occasions" value={String(depth.distinctOccasions)} explanation={`${depth.occasionEntries} entries declare one.`} />
        <StatCard name="Food returns" value={String(depth.returnCount)} explanation={`After ${depth.returnAfterQuietDays} quiet days or more.`} />
      </div>

      {show("foods") && (
        <Wave19Rows
          title="Declared foods, label by label"
          explanation="Entries, days, occasions beside, and returns."
          emptyText="Declare a food label above to read it here."
          rows={[
            ...depth.foods.filter((row) => row.entries > 0).map((row) => ({
              name: row.label,
              text: `${row.entries} entries (${wave17Share(row.shareOfMarked)} of marked) ` +
                `on ${row.days} days` +
                (row.firstDay && row.lastDay ? `, ${row.firstDay} to ${row.lastDay}` : "") +
                (row.occasions.length > 0
                  ? `; occasions beside it: ${row.occasions.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                (row.pairedFoods.length > 0
                  ? `; declared with: ${row.pairedFoods.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                `; ${row.returns} returns after a quiet stretch. ` +
                "Frequency describes marks only, never a preference.",
            })),
            {
              name: "Breadth of declared foods",
              text: `${depth.breadth.distinctFoods} distinct foods across ` +
                `${depth.breadth.mentions} declarations; ` +
                `${depth.breadth.singleEntryFoods} declared once, ` +
                `${depth.breadth.multiDayFoods} on more than one day.`,
            },
          ]}
        />
      )}
      {show("meals") && (
        <Wave19Rows
          title="Meal names and occasions"
          explanation="Each namespace kept apart, none derived from another."
          emptyText="Declare a meal name or occasion above."
          rows={[
            ...depth.mealLabels.filter((row) => row.entries > 0).map((row) => ({
              name: `Meal: ${row.label}`,
              text: `${row.entries} entries (${wave17Share(row.shareOfMarked)} of marked) ` +
                `on ${row.days} days` +
                (row.foods.length > 0
                  ? `; foods beside it: ${row.foods.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                (row.occasions.length > 0
                  ? `; occasions beside it: ${row.occasions.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") + ".",
            })),
            ...depth.occasions.filter((row) => row.entries > 0).map((row) => ({
              name: `Occasion: ${row.label}${row.isCustom ? " (your word)" : ""}`,
              text: `${row.entries} entries (${wave17Share(row.shareOfMarked)} of marked) ` +
                `on ${row.days} days; ${row.distinctFoods} distinct foods and ` +
                `${row.distinctMealLabels} meal names beside it.`,
            })),
            {
              name: "Bare marks",
              text: `${depth.bareOnlyEntries} marked entries carry a bare mark ` +
                "with no food, meal name, or occasion detail.",
            },
          ]}
        />
      )}
      {show("order") && (
        <Wave19Rows
          title="Order, pairs, and runs"
          explanation="Primary food marks in entry order, as declared."
          emptyText="Declare foods on dated entries to read order here."
          rows={[
            {
              name: "Steps between entries",
              text: depth.sequence.steps === 0
                ? "Two dated entries with a primary food make a step."
                : `${depth.sequence.steps} steps: ${depth.sequence.stays} stays, ` +
                  `${depth.sequence.changes} changes (${depth.sequence.sameDayChanges} same day), ` +
                  `${depth.sequence.returnsAfterElsewhere} returns after elsewhere. ` +
                  "Order of marks only, not everything eaten between entries.",
            },
            ...depth.sequence.routes.map((row) => ({
              name: `${row.from} to ${row.to}`,
              text: `${row.steps} steps (${row.sameDaySteps} same day), ${row.firstDay} to ${row.lastDay}.`,
            })),
            ...depth.sequence.pairs.map((row) => ({
              name: `Declared together: ${row.foods[0]} with ${row.foods[1]}`,
              text: `${row.entries} entries on ${row.days} days, ${row.firstDay} to ${row.lastDay}.`,
            })),
            ...(depth.sequence.longestRun === null ? [] : [{
              name: `Longest run of one primary food: ${depth.sequence.longestRun.food}`,
              text: `${depth.sequence.longestRun.entries} entries, ` +
                `${depth.sequence.longestRun.firstDay} to ${depth.sequence.longestRun.lastDay}.`,
            }]),
          ]}
        />
      )}
      {show("days") && (
        <Wave19Rows
          title="Declared days, windows, and returns"
          explanation="Recent window beside the one before, both as declared."
          emptyText="Add dated marks to place them in windows here."
          rows={[
            {
              name: `Recent ${depth.windowDays} days`,
              text: `${depth.recentWindow.markedEntries} marked entries, ` +
                `${depth.recentWindow.foodEntries} declaring a food, ` +
                `${depth.recentWindow.distinctFoods} distinct foods` +
                (depth.recentWindow.newFoods.length > 0
                  ? `; first declared here: ${depth.recentWindow.newFoods.join(", ")}` : "") + ".",
            },
            {
              name: "Window before",
              text: `${depth.priorWindow.markedEntries} marked entries, ` +
                `${depth.priorWindow.foodEntries} declaring a food, ` +
                `${depth.priorWindow.distinctFoods} distinct foods.`,
            },
            ...(depth.declaredDays.longestRun === null ? [] : [{
              name: "Longest run of declared days",
              text: `${depth.declaredDays.longestRun.days} days, ` +
                `${depth.declaredDays.longestRun.firstDay} to ${depth.declaredDays.longestRun.lastDay}; ` +
                "a description of the marks, not a target.",
            }]),
            {
              name: "Gaps between declared days",
              text: depth.declaredDays.gaps === 0
                ? "Two declared days make a gap."
                : `${depth.declaredDays.nextDay} next-day, ` +
                  `${depth.declaredDays.quiet1To6} with 1–6 quiet days, ` +
                  `${depth.declaredDays.quiet7To29} with 7–29, ` +
                  `${depth.declaredDays.quiet30Plus} with 30 or more; ` +
                  "a quiet stretch subtracts nothing.",
            },
            ...depth.returns.map((row) => ({
              name: `Return: ${row.food}`,
              text: `Declared again ${row.returnedOn} after ${row.quietDays} quiet days since ${row.previousDay}.`,
            })),
            ...depth.months.map((row) => ({
              name: row.monthKey,
              text: `${row.markedEntries} marked entries, ${row.foodEntries} declaring a food, ` +
                `${row.distinctFoods} distinct foods` +
                (row.newFoods.length > 0
                  ? `; first declared: ${row.newFoods.join(", ")}` : "") + ".",
            })),
            ...depth.years.map((row) => ({
              name: String(row.year),
              text: `${row.markedEntries} marked entries, ${row.distinctFoods} distinct foods, ` +
                `${row.distinctOccasions} occasions.`,
            })),
          ]}
        />
      )}
      {show("writing") && (
        <Wave19Rows
          title="When marked entries were written"
          explanation="Writing time and entry shape, never mealtime."
          emptyText="Add dated marks to read writing patterns here."
          rows={[
            ...depth.weekdays.filter((row) => row.markedEntries > 0).map((row) => ({
              name: row.label,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}).`,
            })),
            ...depth.writingHourBands.filter((row) => row.markedEntries > 0).map((row) => ({
              name: row.label,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}); ` +
                "writing time only, never when anything was eaten.",
            })),
            ...depth.shapes.filter((row) => row.entries > 0).map((row) => ({
              name: `Entry shape: ${row.label}`,
              text: `${row.entries} marked entries (${wave17Share(row.share)}).`,
            })),
            ...depth.lengthBands.filter((row) => row.entries > 0).map((row) => ({
              name: `Entry length: ${row.label}`,
              text: `${row.entries} marked entries (${wave17Share(row.share)}).`,
            })),
            {
              name: "Marked entry words",
              text: depth.medianMarkedWords === null
                ? "No marked entry wording counted yet."
                : `Median ${formatNumber(depth.medianMarkedWords)} words across ` +
                  `${depth.markedEntries} marked entries.`,
            },
          ]}
        />
      )}
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(foodDepthText(depth), "Copied the food patterns.", setStatus)}
      >
        Copy food patterns
      </button>
    </section>
  );
}

/* ---------------- Movement journal depth (movementDepth) ---------------- */

type MovementView = "all" | "movements" | "labels" | "order" | "days" | "writing";

const MOVEMENT_VIEWS: readonly { id: MovementView; name: string; explanation: string }[] = [
  { id: "all", name: "All movement readings", explanation: "Movements, exercises, walks, order, days, and writing." },
  { id: "movements", name: "Declared movements", explanation: "Each movement label you marked, and where it returns." },
  { id: "labels", name: "Exercises and walks", explanation: "Exercise and walk labels, each kept as stated." },
  { id: "order", name: "Order and pairs", explanation: "Primary movement steps, movements declared together, runs." },
  { id: "days", name: "Days and windows", explanation: "Declared days, gaps, returns, months, and windows." },
  { id: "writing", name: "Writing beside marks", explanation: "Weekdays, writing hours, shapes, and entry lengths." },
];

interface PastedMovementEntry {
  id: string; dateKey: string; hour: string;
  movements: string; exercises: string; walks: string;
  bare: boolean;
}

function JournalMovementSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<MovementView>("all");
  const [thisMarked, setThisMarked] = useState(false);
  const [thisMovements, setThisMovements] = useState("");
  const [thisExercises, setThisExercises] = useState("");
  const [thisWalks, setThisWalks] = useState("");
  const [pasted, setPasted] = useState<PastedMovementEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [hour, setHour] = useState("");
  const [movements, setMovements] = useState("");
  const [exercises, setExercises] = useState("");
  const [walks, setWalks] = useState("");
  const [bare, setBare] = useState(false);
  const [windowDays, setWindowDays] = useState("");
  const [quietDays, setQuietDays] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<MovementView, "all">): boolean => view === "all" || view === id;

  const depth = useMemo(() => {
    const entries: MovementEntry[] = pasted.map((entry) => {
      const at = new Date(
        `${entry.dateKey}T${String(Math.min(23, Math.max(0, wave18Num(entry.hour) ?? 12))).padStart(2, "0")}:00:00`,
      ).getTime();
      return {
        id: entry.id, title: "", bodyText: "",
        createdAt: at, updatedAt: at,
        movement: entry.bare ? true : undefined,
        movements: wave17Words(entry.movements),
        exercises: wave17Words(entry.exercises),
        walks: wave17Words(entry.walks),
      };
    });
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now, movement: true,
        movements: wave17Words(thisMovements),
        exercises: wave17Words(thisExercises),
        walks: wave17Words(thisWalks),
      });
    }
    return movementDepth(entries, {
      today: localDateKey(new Date()),
      windowDays: wave18Num(windowDays),
      returnAfterQuietDays: wave18Num(quietDays),
    });
  }, [pasted, thisMarked, thisMovements, thisExercises, thisWalks,
    props.documentText, windowDays, quietDays]);
  const prompt = movementPromptForDate(localDateKey(new Date()));

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so marks line up plainly.");
      return;
    }
    if (!bare && movements.trim() === "" && exercises.trim() === "" &&
        walks.trim() === "") {
      setStatus("Declare a movement, an exercise, a walk, or a bare mark first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `movement-${entries.length + 1}-${date}`,
      dateKey: date, hour, movements, exercises, walks, bare,
    }]);
    setStatus(`Movement mark from ${date} added. Movement patterns below now count it.`);
  };

  return (
    <section className="vp-tools-stack vp-tools-wave30-section" aria-label="Movement journal patterns">
      <SectionHeading
        title="Movement marks: movement entries say they carry"
        explanation="Declared movements, exercises, walks, order, and returns."
      />
      <p className="vp-tools-note">{MOVEMENT_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries, so it reads
        this piece only if you mark it, plus marks you add
        below, for this visit. Entry wording is never scanned
        for movement, a walk label never also declares an
        exercise, and the hour written never implies when
        anything happened. Nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {prompt !== null && (
        <p className="vp-tools-prompt">Today&apos;s movement prompt: {prompt.text}</p>
      )}
      <Wave17Choices label="Which movement reading to show" options={MOVEMENT_VIEWS} value={view} onPick={setView} />

      <SectionHeading title="This piece" explanation="Counted today only if you mark it below." />
      {wave18Toggle({
        label: "This piece carries a movement mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField id="vp-tools-movement-this-movements" label="Movements declared here (comma-separated, optional)" value={thisMovements} placeholder="For example “morning stretch, dancing” — kept as written" onChange={setThisMovements} />
      <Wave17TextField id="vp-tools-movement-this-exercises" label="Exercises declared here (comma-separated, optional)" value={thisExercises} placeholder="An exercise label declares no movement beside it" onChange={setThisExercises} />
      <Wave17TextField id="vp-tools-movement-this-walks" label="Walks declared here (comma-separated, optional)" value={thisWalks} placeholder="A route or place name, in your words" onChange={setThisWalks} />

      <SectionHeading title="Add a past movement mark" explanation="One entry's day, hour, and declared movement." />
      <Wave17TextField id="vp-tools-movement-date" label="Day written" value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave17TextField id="vp-tools-movement-hour" label="Hour written, 0 to 23 (optional)" value={hour} placeholder="Blank reads as midday; never an activity time" type="number" onChange={setHour} />
      <Wave17TextField id="vp-tools-movement-movements" label="Movements declared then (comma-separated, optional)" value={movements} placeholder="Labels counted as written; near spellings stay apart" onChange={setMovements} />
      <Wave17TextField id="vp-tools-movement-exercises" label="Exercises declared then (comma-separated, optional)" value={exercises} placeholder="Kept in their own namespace, as stated" onChange={setExercises} />
      <Wave17TextField id="vp-tools-movement-walks" label="Walks declared then (comma-separated, optional)" value={walks} placeholder="A walk name does not also declare its movement" onChange={setWalks} />
      {wave18Toggle({
        label: "Bare mark, no detail",
        text: "A movement mark with no label attached.",
        pressed: bare,
        onToggle: () => setBare((value) => !value),
      })}
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addEntry}>
        Add this movement mark
      </button>
      <Wave17TextField id="vp-tools-movement-window" label="Recent window in days (optional)" value={windowDays} placeholder="Default 30 days" type="number" onChange={setWindowDays} />
      <Wave17TextField id="vp-tools-movement-quiet" label="Quiet days before a return counts (optional)" value={quietDays} placeholder="Default 30 days" type="number" onChange={setQuietDays} />

      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.dateKey}</span>
                <span className="vp-tools-row__text">
                  {entry.movements.trim() !== "" ? entry.movements : "No movement label stated"}
                  {entry.exercises.trim() !== "" ? ` · exercise ${entry.exercises}` : ""}
                  {entry.walks.trim() !== "" ? ` · walk ${entry.walks}` : ""}
                  {entry.bare ? " · bare mark" : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setPasted((items) => items.filter((item) => item.id !== entry.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Marked entries" value={String(depth.markedEntries)} explanation={`${depth.markedDays} marked days in all.`} />
        <StatCard name="Distinct movements" value={String(depth.distinctMovements)} explanation={`${depth.movementEntries} entries declare a movement.`} />
        <StatCard name="Exercises and walks" value={`${depth.distinctExercises} / ${depth.distinctWalks}`} explanation={`${depth.exerciseEntries} exercise, ${depth.walkEntries} walk entries.`} />
        <StatCard name="Movement returns" value={String(depth.returnCount)} explanation={`After ${depth.returnAfterQuietDays} quiet days or more.`} />
      </div>

      {show("movements") && (
        <Wave19Rows
          title="Declared movements, label by label"
          explanation="Entries, days, labels beside, and returns."
          emptyText="Declare a movement label above to read it here."
          rows={[
            ...depth.movements.filter((row) => row.entries > 0).map((row) => ({
              name: row.label,
              text: `${row.entries} entries (${wave17Share(row.shareOfMarked)} of marked) ` +
                `on ${row.days} days` +
                (row.firstDay && row.lastDay ? `, ${row.firstDay} to ${row.lastDay}` : "") +
                (row.exercises.length > 0
                  ? `; exercises beside it: ${row.exercises.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                (row.walks.length > 0
                  ? `; walks beside it: ${row.walks.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                (row.pairedMovements.length > 0
                  ? `; declared with: ${row.pairedMovements.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                `; ${row.returns} returns after a quiet stretch. ` +
                "Frequency describes marks only.",
            })),
            {
              name: "Breadth of declared movements",
              text: `${depth.breadth.distinctMovements} distinct movements across ` +
                `${depth.breadth.mentions} declarations; ` +
                `${depth.breadth.singleEntryMovements} declared once, ` +
                `${depth.breadth.multiDayMovements} on more than one day.`,
            },
          ]}
        />
      )}
      {show("labels") && (
        <Wave19Rows
          title="Exercise and walk labels"
          explanation="Each namespace kept apart, none derived from another."
          emptyText="Declare an exercise or walk label above."
          rows={[
            ...depth.exercises.filter((row) => row.entries > 0).map((row) => ({
              name: `Exercise: ${row.label}`,
              text: `${row.entries} entries (${wave17Share(row.shareOfMarked)} of marked) ` +
                `on ${row.days} days` +
                (row.movements.length > 0
                  ? `; movements beside it: ${row.movements.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                (row.walks.length > 0
                  ? `; walks beside it: ${row.walks.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                `; ${row.returns} returns after a quiet stretch.`,
            })),
            ...depth.walks.filter((row) => row.entries > 0).map((row) => ({
              name: `Walk: ${row.label}`,
              text: `${row.entries} entries (${wave17Share(row.shareOfMarked)} of marked) ` +
                `on ${row.days} days` +
                (row.movements.length > 0
                  ? `; movements beside it: ${row.movements.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                (row.exercises.length > 0
                  ? `; exercises beside it: ${row.exercises.map((item) => `${item.label} ×${item.entries}`).join(", ")}`
                  : "") +
                `; ${row.returns} returns after a quiet stretch.`,
            })),
            ...depth.kindCombinations.filter((row) => row.entries > 0).map((row) => ({
              name: `Namespaces together: ${row.kinds.join(" and ")}`,
              text: `${row.entries} marked entries (${wave17Share(row.share)}).`,
            })),
            {
              name: "Bare marks",
              text: `${depth.bareOnlyEntries} marked entries carry a bare mark ` +
                "with no movement, exercise, or walk detail.",
            },
          ]}
        />
      )}
      {show("order") && (
        <Wave19Rows
          title="Order, pairs, and runs"
          explanation="Primary movement marks in entry order, as declared."
          emptyText="Declare movements on dated entries to read order here."
          rows={[
            {
              name: "Steps between entries",
              text: depth.sequence.transitions === 0
                ? "Two dated entries with a primary movement make a step."
                : `${depth.sequence.transitions} steps: ${depth.sequence.stays} stays, ` +
                  `${depth.sequence.changes} changes (${depth.sequence.sameDayChanges} same day), ` +
                  `${depth.sequence.returnsAfterElsewhere} returns after elsewhere. ` +
                  "Order of marks only, not everything between entries.",
            },
            ...depth.sequence.routes.map((row) => ({
              name: `${row.from} to ${row.to}`,
              text: `${row.transitions} steps (${row.sameDayTransitions} same day), ${row.firstDay} to ${row.lastDay}.`,
            })),
            ...depth.sequence.pairs.map((row) => ({
              name: `Declared together: ${row.movements[0]} with ${row.movements[1]}`,
              text: `${row.entries} entries on ${row.days} days, ${row.firstDay} to ${row.lastDay}.`,
            })),
            ...(depth.sequence.longestRun === null ? [] : [{
              name: `Longest run of one primary movement: ${depth.sequence.longestRun.movement}`,
              text: `${depth.sequence.longestRun.entries} entries, ` +
                `${depth.sequence.longestRun.firstDay} to ${depth.sequence.longestRun.lastDay}.`,
            }]),
          ]}
        />
      )}
      {show("days") && (
        <Wave19Rows
          title="Declared days, windows, and returns"
          explanation="Recent window beside the one before, both as declared."
          emptyText="Add dated marks to place them in windows here."
          rows={[
            {
              name: `Recent ${depth.windowDays} days`,
              text: `${depth.recentWindow.markedEntries} marked entries, ` +
                `${depth.recentWindow.movementEntries} declaring a movement, ` +
                `${depth.recentWindow.distinctMovements} distinct movements` +
                (depth.recentWindow.newMovements.length > 0
                  ? `; first declared here: ${depth.recentWindow.newMovements.join(", ")}` : "") + ".",
            },
            {
              name: "Window before",
              text: `${depth.priorWindow.markedEntries} marked entries, ` +
                `${depth.priorWindow.movementEntries} declaring a movement, ` +
                `${depth.priorWindow.distinctMovements} distinct movements.`,
            },
            ...(depth.declaredDays.longestRun === null ? [] : [{
              name: "Longest run of declared days",
              text: `${depth.declaredDays.longestRun.days} days, ` +
                `${depth.declaredDays.longestRun.firstDay} to ${depth.declaredDays.longestRun.lastDay}; ` +
                "a description of the marks, not a target.",
            }]),
            {
              name: "Gaps between declared days",
              text: depth.declaredDays.gaps === 0
                ? "Two declared days make a gap."
                : `${depth.declaredDays.nextDay} next-day, ` +
                  `${depth.declaredDays.quiet1To6} with 1–6 quiet days, ` +
                  `${depth.declaredDays.quiet7To29} with 7–29, ` +
                  `${depth.declaredDays.quiet30Plus} with 30 or more; ` +
                  "a quiet stretch subtracts nothing.",
            },
            ...depth.returns.map((row) => ({
              name: `Return: ${row.movement}`,
              text: `Declared again ${row.returnedOn} after ${row.quietDays} quiet days since ${row.previousDay}.`,
            })),
            ...depth.months.map((row) => ({
              name: row.monthKey,
              text: `${row.markedEntries} marked entries, ${row.movementEntries} declaring a movement, ` +
                `${row.distinctMovements} distinct movements` +
                (row.newMovements.length > 0
                  ? `; first declared: ${row.newMovements.join(", ")}` : "") + ".",
            })),
            ...depth.years.map((row) => ({
              name: String(row.year),
              text: `${row.markedEntries} marked entries, ${row.distinctMovements} distinct movements, ` +
                `${row.distinctExercises} exercises, ${row.distinctWalks} walks.`,
            })),
          ]}
        />
      )}
      {show("writing") && (
        <Wave19Rows
          title="When marked entries were written"
          explanation="Writing time and entry shape, never activity time."
          emptyText="Add dated marks to read writing patterns here."
          rows={[
            ...depth.weekdays.filter((row) => row.markedEntries > 0).map((row) => ({
              name: row.label,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}).`,
            })),
            ...depth.writingHourBands.filter((row) => row.markedEntries > 0).map((row) => ({
              name: row.label,
              text: `${row.markedEntries} marked entries (${wave17Share(row.share)}); ` +
                "writing time only, never when anything happened.",
            })),
            ...depth.shapes.filter((row) => row.entries > 0).map((row) => ({
              name: `Entry shape: ${row.label}`,
              text: `${row.entries} marked entries (${wave17Share(row.share)}).`,
            })),
            ...depth.lengthBands.filter((row) => row.entries > 0).map((row) => ({
              name: `Entry length: ${row.label}`,
              text: `${row.entries} marked entries (${wave17Share(row.share)}).`,
            })),
            {
              name: "Marked entry words",
              text: depth.medianMarkedWords === null
                ? "No marked entry wording counted yet."
                : `Median ${formatNumber(depth.medianMarkedWords)} words across ` +
                  `${depth.markedEntries} marked entries.`,
            },
          ]}
        />
      )}
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(movementDepthText(depth), "Copied the movement patterns.", setStatus)}
      >
        Copy movement patterns
      </button>
    </section>
  );
}

/* ---------------- Work journal depth (workDepth) ---------------- */

type WorkView = "all" | "kinds" | "labels" | "timing" | "order"
  | "days" | "cross";

const WORK_VIEWS: readonly {
  id: WorkView; name: string; explanation: string;
}[] = [
  { id: "all", name: "All work readings",
    explanation: "Kinds, labels, stated times, order, days, cross-reads." },
  { id: "kinds", name: "Declared kinds",
    explanation: "Each kind word you marked, and where it returns." },
  { id: "labels", name: "Descriptors, markers, projects",
    explanation: "Your own words beside the mark, kept as stated." },
  { id: "timing", name: "Durations and clock times",
    explanation: "Each exactly as stated, none worked out from another." },
  { id: "order", name: "Order of kind marks",
    explanation: "Primary kind steps and runs, in entry order." },
  { id: "days", name: "Days and windows",
    explanation: "Declared days, gaps, returns, months, and windows." },
  { id: "cross", name: "Mood and energy beside work",
    explanation: "Marks on the same entry, counted with sample sizes." },
];

interface PastedWorkEntry {
  id: string; dateKey: string; hour: string;
  kinds: string; descriptors: string; markers: string;
  projects: string; duration: string; start: string;
  end: string; bare: boolean;
}

function JournalWorkSection(
  props: { documentText: string },
): JSX.Element {
  const [view, setView] = useState<WorkView>("all");
  const [thisMarked, setThisMarked] = useState(false);
  const [thisKinds, setThisKinds] = useState("");
  const [thisDescriptors, setThisDescriptors] = useState("");
  const [thisMarkers, setThisMarkers] = useState("");
  const [thisProjects, setThisProjects] = useState("");
  const [thisDuration, setThisDuration] = useState("");
  const [thisStart, setThisStart] = useState("");
  const [thisEnd, setThisEnd] = useState("");
  const [pasted, setPasted] = useState<PastedWorkEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [hour, setHour] = useState("");
  const [kinds, setKinds] = useState("");
  const [descriptors, setDescriptors] = useState("");
  const [markers, setMarkers] = useState("");
  const [projects, setProjects] = useState("");
  const [duration, setDuration] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [bare, setBare] = useState(false);
  const [windowDays, setWindowDays] = useState("");
  const [quietDays, setQuietDays] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<WorkView, "all">): boolean =>
    view === "all" || view === id;

  const depth = useMemo(() => {
    const entries: WorkEntry[] = pasted.map((entry) => {
      const at = new Date(
        `${entry.dateKey}T${String(Math.min(23,
          Math.max(0, wave18Num(entry.hour) ?? 12)))
          .padStart(2, "0")}:00:00`,
      ).getTime();
      return {
        id: entry.id, title: "", bodyText: "",
        createdAt: at, updatedAt: at,
        work: entry.bare ? true : undefined,
        workKinds: wave17Words(entry.kinds),
        workDescriptors: wave17Words(entry.descriptors),
        workMarkers: wave17Words(entry.markers),
        workProjects: wave17Words(entry.projects),
        workDuration: entry.duration.trim() || undefined,
        workStart: entry.start.trim() || undefined,
        workEnd: entry.end.trim() || undefined,
      };
    });
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now, work: true,
        workKinds: wave17Words(thisKinds),
        workDescriptors: wave17Words(thisDescriptors),
        workMarkers: wave17Words(thisMarkers),
        workProjects: wave17Words(thisProjects),
        workDuration: thisDuration.trim() || undefined,
        workStart: thisStart.trim() || undefined,
        workEnd: thisEnd.trim() || undefined,
      });
    }
    return workDepth(entries, {
      today: localDateKey(new Date()),
      windowDays: wave18Num(windowDays),
      returnAfterQuietDays: wave18Num(quietDays),
    });
  }, [pasted, thisMarked, thisKinds, thisDescriptors, thisMarkers,
    thisProjects, thisDuration, thisStart, thisEnd,
    props.documentText, windowDays, quietDays]);
  const prompt = workPromptForDate(localDateKey(new Date()));

  const addEntry = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus("Pick the day that entry was written, so marks line up plainly.");
      return;
    }
    if (!bare && kinds.trim() === "" && descriptors.trim() === "" &&
        markers.trim() === "" && projects.trim() === "" &&
        duration.trim() === "" && start.trim() === "" &&
        end.trim() === "") {
      setStatus("Declare a kind, a label, a stated time, or a bare mark first.");
      return;
    }
    setPasted((entries) => [...entries, {
      id: `work-${entries.length + 1}-${date}`,
      dateKey: date, hour, kinds, descriptors, markers,
      projects, duration, start, end, bare,
    }]);
    setStatus(
      `Work mark from ${date} added. ` +
      "Work patterns below now count it.");
  };
  const labelRows = (
    rows: readonly WorkLabelTrace[], prefix: string,
  ) => rows.filter((row) => row.entries > 0).map((row) => ({
    name: `${prefix}: ${row.label}`,
    text: `${row.entries} entries (${wave17Share(row.share)} ` +
      `of marked) on ${row.days} days` +
      (row.firstDay && row.lastDay
        ? `, ${row.firstDay} to ${row.lastDay}` : "") +
      `, across ${row.months} months and ${row.years} years. ` +
      "Frequency describes marks only.",
  }));

  return (
    <section
      className="vp-tools-stack vp-tools-wave31-section"
      aria-label="Work journal patterns"
    >
      <SectionHeading
        title="Work marks: work entries say they carry"
        explanation="Declared kinds, labels, stated times, and returns."
      />
      <p className="vp-tools-note">{WORK_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries, so it reads
        this piece only if you mark it, plus marks you add
        below, for this visit. Entry wording is never scanned
        for work, a stated start beside a stated end is two
        stated clock times and never a worked-out length, and
        the hour written never implies when anything happened.
        Nothing is saved.
      </p>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      {prompt !== null && (
        <p className="vp-tools-prompt">
          Today&apos;s work prompt: {prompt.text}
        </p>
      )}
      <Wave17Choices
        label="Which work reading to show"
        options={WORK_VIEWS} value={view} onPick={setView}
      />

      <SectionHeading
        title="This piece"
        explanation="Counted today only if you mark it below."
      />
      {wave18Toggle({
        label: "This piece carries a work mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked,
        onToggle: () => setThisMarked((value) => !value),
      })}
      <Wave17TextField
        id="vp-tools-work-this-kinds"
        label="Kinds declared here (comma-separated, optional)"
        value={thisKinds}
        placeholder="For example “drafting, admin” — kept as written"
        onChange={setThisKinds}
      />
      <Wave17TextField
        id="vp-tools-work-this-descriptors"
        label="Descriptors declared here (comma-separated, optional)"
        value={thisDescriptors}
        placeholder="Your own word for how it went, as stated"
        onChange={setThisDescriptors}
      />
      <Wave17TextField
        id="vp-tools-work-this-markers"
        label="Markers declared here (comma-separated, optional)"
        value={thisMarkers}
        placeholder="A small detail you noted beside the mark"
        onChange={setThisMarkers}
      />
      <Wave17TextField
        id="vp-tools-work-this-projects"
        label="Projects declared here (comma-separated, optional)"
        value={thisProjects}
        placeholder="A project name, in your words"
        onChange={setThisProjects}
      />
      <Wave17TextField
        id="vp-tools-work-this-duration"
        label="Duration exactly as stated (optional)"
        value={thisDuration}
        placeholder="For example “2h30m”, “about 2h”, or “all-day”"
        onChange={setThisDuration}
      />
      <Wave17TextField
        id="vp-tools-work-this-start"
        label="Start clock time as stated (optional)"
        value={thisStart}
        placeholder="For example “09:30”, “9:30pm”, or “early”"
        onChange={setThisStart}
      />
      <Wave17TextField
        id="vp-tools-work-this-end"
        label="End clock time as stated (optional)"
        value={thisEnd}
        placeholder="Kept apart from the start; no length is worked out"
        onChange={setThisEnd}
      />

      <SectionHeading
        title="Add a past work mark"
        explanation="One entry's day, hour, and declared work."
      />
      <Wave17TextField
        id="vp-tools-work-date" label="Day written" value={date}
        placeholder="YYYY-MM-DD" type="date" onChange={setDate}
      />
      <Wave17TextField
        id="vp-tools-work-hour"
        label="Hour written, 0 to 23 (optional)" value={hour}
        placeholder="Blank reads as midday; never a work time"
        type="number" onChange={setHour}
      />
      <Wave17TextField
        id="vp-tools-work-kinds"
        label="Kinds declared then (comma-separated, optional)"
        value={kinds}
        placeholder="Labels counted as written; near spellings stay apart"
        onChange={setKinds}
      />
      <Wave17TextField
        id="vp-tools-work-descriptors"
        label="Descriptors declared then (comma-separated, optional)"
        value={descriptors} placeholder="Kept as stated"
        onChange={setDescriptors}
      />
      <Wave17TextField
        id="vp-tools-work-markers"
        label="Markers declared then (comma-separated, optional)"
        value={markers} placeholder="Small details, as noted"
        onChange={setMarkers}
      />
      <Wave17TextField
        id="vp-tools-work-projects"
        label="Projects declared then (comma-separated, optional)"
        value={projects} placeholder="Project names, as written"
        onChange={setProjects}
      />
      <Wave17TextField
        id="vp-tools-work-duration"
        label="Duration exactly as stated then (optional)"
        value={duration}
        placeholder="A figure keeps its stated unit; a word stays a word"
        onChange={setDuration}
      />
      <Wave17TextField
        id="vp-tools-work-start"
        label="Start clock time as stated then (optional)"
        value={start} placeholder="For example “09:30” or “early”"
        onChange={setStart}
      />
      <Wave17TextField
        id="vp-tools-work-end"
        label="End clock time as stated then (optional)"
        value={end} placeholder="For example “17:05” or “late”"
        onChange={setEnd}
      />
      {wave18Toggle({
        label: "Bare mark, no detail",
        text: "A work mark with no label attached.",
        pressed: bare,
        onToggle: () => setBare((value) => !value),
      })}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addEntry}
      >
        Add this work mark
      </button>
      <Wave17TextField
        id="vp-tools-work-window"
        label="Recent window in days (optional)"
        value={windowDays} placeholder="Default 30 days"
        type="number" onChange={setWindowDays}
      />
      <Wave17TextField
        id="vp-tools-work-quiet"
        label="Quiet days before a return counts (optional)"
        value={quietDays} placeholder="Default 30 days"
        type="number" onChange={setQuietDays}
      />
      {pasted.length > 0 && (
        <ul className="vp-tools-list">
          {pasted.map((entry) => (
            <li key={entry.id} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {entry.dateKey}
                </span>
                <span className="vp-tools-row__text">
                  {entry.kinds.trim() !== ""
                    ? entry.kinds : "No kind stated"}
                  {entry.duration.trim() !== ""
                    ? ` · stated ${entry.duration}` : ""}
                  {entry.start.trim() !== ""
                    ? ` · start ${entry.start}` : ""}
                  {entry.end.trim() !== ""
                    ? ` · end ${entry.end}` : ""}
                  {entry.bare ? " · bare mark" : ""}
                </span>
              </div>
              <button
                type="button" className="vp-tools-button"
                onClick={() => setPasted(
                  (items) => items.filter(
                    (item) => item.id !== entry.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="vp-tools-note">{depth.label}</p>
      <div className="vp-tools-stats">
        <StatCard
          name="Marked entries"
          value={String(depth.markedEntries)}
          explanation={`${depth.markedDays} marked days in all.`}
        />
        <StatCard
          name="Distinct kinds"
          value={String(depth.distinctKinds)}
          explanation={`${depth.kindEntries} entries declare a kind.`}
        />
        <StatCard
          name="Stated durations"
          value={String(depth.durationEntries)}
          explanation={
            `${depth.startEntries} starts, ` +
            `${depth.endEntries} ends stated.`}
        />
        <StatCard
          name="Kind returns"
          value={String(depth.returnCount)}
          explanation={
            `After ${depth.returnAfterQuietDays} quiet days or more.`}
        />
      </div>

      {show("kinds") && (
        <Wave19Rows
          title="Declared kinds, label by label"
          explanation="Entries, days, months, and years per kind."
          emptyText="Declare a kind label above to read it here."
          rows={[
            ...labelRows(depth.kinds, "Kind"),
            {
              name: "Breadth of declared kinds",
              text: `${depth.breadth.distinctKinds} distinct kinds ` +
                `across ${depth.breadth.mentions} declarations; ` +
                `${depth.breadth.multiDayKinds} on more than one day` +
                (depth.breadth.topKind
                  ? `; largest share ${depth.breadth.topKind.kind} ` +
                    `(${wave17Share(
                      depth.breadth.topKind.shareOfMentions)})`
                  : "") + ".",
            },
            ...(depth.kindsOmitted > 0 ? [{
              name: "Kinds not listed",
              text: `${depth.kindsOmitted} further kind labels ` +
                "are counted above but not listed here.",
            }] : []),
          ]}
        />
      )}
      {show("labels") && (
        <Wave19Rows
          title="Descriptors, markers, and projects"
          explanation="Each namespace kept apart, none derived."
          emptyText="Declare a descriptor, marker, or project above."
          rows={[
            ...labelRows(depth.descriptors, "Descriptor"),
            ...labelRows(depth.markers, "Marker"),
            ...labelRows(depth.projects, "Project"),
            {
              name: "Label entries counted",
              text: `${depth.descriptorEntries} entries declare a ` +
                `descriptor, ${depth.markerEntries} a marker, ` +
                `${depth.projectEntries} a project; ` +
                `${depth.distinctDescriptors} distinct descriptors, ` +
                `${depth.distinctMarkers} markers, ` +
                `${depth.distinctProjects} projects.`,
            },
          ]}
        />
      )}
      {show("timing") && (
        <Wave19Rows
          title="Durations and clock times, as stated"
          explanation="Bands and windows group only what was stated."
          emptyText="State a duration, start, or end above."
          rows={[
            {
              name: "Durations stated",
              text: `${depth.duration.entries} entries state one: ` +
                `${depth.duration.figureEntries} figures, ` +
                `${depth.duration.rangeEntries} ranges, ` +
                `${depth.duration.wordEntries} in the writer's ` +
                `own word, ${depth.duration.unitUndeclaredEntries} ` +
                `with no unit stated, ` +
                `${depth.duration.approximateEntries} approximate; ` +
                `${depth.duration.extraDeclarations} extra ` +
                "declarations kept apart, never summed.",
            },
            {
              name: "Stated minutes, where a unit was stated",
              text: depth.duration.minutes.entries === 0
                ? "No duration states a unit yet, so no minutes stand here."
                : `${depth.duration.minutes.entries} entries; ` +
                  `median ${formatNumber(
                    depth.duration.minutes.median)} minutes, ` +
                  `mean ${formatNumber(
                    depth.duration.minutes.mean)}, ` +
                  `from ${formatNumber(depth.duration.minutes.min)} ` +
                  `to ${formatNumber(depth.duration.minutes.max)}. ` +
                  "Plain unit arithmetic on stated figures only.",
            },
            ...depth.duration.bands
              .filter((row) => row.entries > 0).map((row) => ({
                name: `Stated-duration band: ${row.label}`,
                text: `${row.entries} entries ` +
                  `(${wave17Share(row.share)}) on ${row.days} days` +
                  (row.approximateEntries > 0
                    ? `; ${row.approximateEntries} approximate`
                    : "") + ".",
              })),
            {
              name: "Starts stated",
              text: `${depth.start.entries} entries: ` +
                `${depth.start.clockEntries} clock times, ` +
                `${depth.start.wordEntries} timing words, ` +
                `${depth.start.extraDeclarations} extras kept apart.`,
            },
            ...depth.start.windows
              .filter((row) => row.entries > 0).map((row) => ({
                name: `Start window: ${row.label}`,
                text: `${row.entries} entries ` +
                  `(${wave17Share(row.share)}) on ${row.days} days.`,
              })),
            ...depth.start.words.map((row) => ({
              name: `Start word: ${row.label}`,
              text: `${row.entries} entries; no clock time ` +
                "is invented for a timing word.",
            })),
            {
              name: "Ends stated",
              text: `${depth.end.entries} entries: ` +
                `${depth.end.clockEntries} clock times, ` +
                `${depth.end.wordEntries} timing words, ` +
                `${depth.end.extraDeclarations} extras kept apart.`,
            },
            ...depth.end.windows
              .filter((row) => row.entries > 0).map((row) => ({
                name: `End window: ${row.label}`,
                text: `${row.entries} entries ` +
                  `(${wave17Share(row.share)}) on ${row.days} days.`,
              })),
            ...depth.end.words.map((row) => ({
              name: `End word: ${row.label}`,
              text: `${row.entries} entries; no clock time ` +
                "is invented for a timing word.",
            })),
            {
              name: "Starts beside ends",
              text: `${depth.timingCrossRead.bothClockEntries} ` +
                `entries state both clock times, ` +
                `${depth.timingCrossRead.startOnlyClockEntries} ` +
                `start only, ` +
                `${depth.timingCrossRead.endOnlyClockEntries} ` +
                `end only, ` +
                `${depth.timingCrossRead.neitherClockEntries} ` +
                "neither. The time between a start and an end " +
                "is never worked out here.",
            },
            ...depth.timingCrossRead.matrix.map((row) => ({
              name: `Start ${row.startWindow.replace(/-/g, " ")} ` +
                `beside end ${row.endWindow.replace(/-/g, " ")}`,
              text: `${row.entries} entries on ${row.days} days.`,
            })),
          ]}
        />
      )}
      {show("order") && (
        <Wave19Rows
          title="Order of kind marks"
          explanation="Primary kind marks in entry order, as declared."
          emptyText="Declare kinds on dated entries to read order here."
          rows={[
            {
              name: "Steps between entries",
              text: depth.sequence.steps === 0
                ? "Two dated entries with a primary kind make a step."
                : `${depth.sequence.steps} steps: ` +
                  `${depth.sequence.stays} stays, ` +
                  `${depth.sequence.changes} changes, ` +
                  `${depth.sequence.returnsAfterElsewhere} returns ` +
                  "after elsewhere. Order of marks only.",
            },
            ...depth.sequence.routes.map((row) => ({
              name: `${row.from} to ${row.to}`,
              text: `${row.entries} steps counted.`,
            })),
            ...(depth.sequence.currentRun === null ? [] : [{
              name: `Latest run: ${depth.sequence.currentRun.kind}`,
              text: `${depth.sequence.currentRun.entries} entries ` +
                "in a row carry it as the primary kind.",
            }]),
          ]}
        />
      )}
      {show("days") && (
        <Wave19Rows
          title="Declared days, windows, and returns"
          explanation="Recent window beside the one before, as declared."
          emptyText="Add dated marks to place them in windows here."
          rows={[
            {
              name: `Recent ${depth.windowDays} days`,
              text: `${depth.recentWindow.markedEntries} marked ` +
                `entries on ${depth.recentWindow.markedDays} days, ` +
                `${depth.recentWindow.kindEntries} declaring a kind, ` +
                `${depth.recentWindow.durationEntries} stating ` +
                "a duration.",
            },
            {
              name: "Window before",
              text: `${depth.priorWindow.markedEntries} marked ` +
                `entries on ${depth.priorWindow.markedDays} days, ` +
                `${depth.priorWindow.kindEntries} declaring a kind, ` +
                `${depth.priorWindow.durationEntries} stating ` +
                "a duration.",
            },
            ...(depth.declaredDays.longestRun === null ? [] : [{
              name: "Longest run of declared days",
              text: `${depth.declaredDays.longestRun.days} days, ` +
                `${depth.declaredDays.longestRun.firstDay} to ` +
                `${depth.declaredDays.longestRun.lastDay}; ` +
                "a description of the marks only.",
            }]),
            {
              name: "Gaps between declared days",
              text: depth.declaredDays.gaps === 0
                ? "Two declared days make a gap."
                : `${depth.declaredDays.nextDay} next-day, ` +
                  `${depth.declaredDays.quiet1To6} with 1–6 quiet ` +
                  `days, ${depth.declaredDays.quiet7To29} with ` +
                  `7–29, ${depth.declaredDays.quiet30Plus} with ` +
                  "30 or more; a quiet stretch subtracts nothing.",
            },
            ...depth.returns.map((row) => ({
              name: `Return: ${row.kind}`,
              text: `Declared again ${row.returnedOn} after ` +
                `${row.quietDays} quiet days since ${row.previousDay}.`,
            })),
            ...depth.months.map((row) => ({
              name: row.monthKey,
              text: `${row.markedEntries} marked entries on ` +
                `${row.markedDays} days, ${row.kindEntries} ` +
                `declaring a kind, ${row.durationEntries} stating ` +
                `a duration, ${row.startEntries} starts, ` +
                `${row.endEntries} ends` +
                (row.newKinds.length > 0
                  ? `; first declared: ${row.newKinds.join(", ")}`
                  : "") + ".",
            })),
            ...depth.years.map((row) => ({
              name: String(row.year),
              text: `${row.markedEntries} marked entries on ` +
                `${row.markedDays} days, ${row.kindEntries} ` +
                `declaring a kind, ${row.durationEntries} stating ` +
                "a duration.",
            })),
          ]}
        />
      )}
      {show("cross") && (
        <Wave19Rows
          title="Mood and energy beside work marks"
          explanation="Same-entry marks counted; no cause is claimed."
          emptyText="Mood or energy marks on marked entries read here."
          rows={[
            {
              name: "Work beside mood",
              text: `${depth.moodEnergyCrossRead
                .workAndMoodEntries} entries carry both, ` +
                `${depth.moodEnergyCrossRead
                  .workWithoutMoodEntries} work with no mood mark, ` +
                `${depth.moodEnergyCrossRead
                  .moodWithoutWorkEntries} mood with no work mark.`,
            },
            ...depth.moodEnergyCrossRead.moods.map((row) => ({
              name: `Mood beside work: ${row.label}`,
              text: `${row.entries} entries on ${row.days} days.`,
            })),
            {
              name: "Work beside energy",
              text: `${depth.moodEnergyCrossRead
                .workAndEnergyEntries} entries carry both, ` +
                `${depth.moodEnergyCrossRead
                  .energyWithoutWorkEntries} energy with no ` +
                "work mark.",
            },
            ...depth.moodEnergyCrossRead.energyLabels.map((row) => ({
              name: `Energy beside work: ${row.label}`,
              text: `${row.entries} entries counted.`,
            })),
            ...depth.moodEnergyCrossRead.kindMoodMatrix
              .map((row) => ({
                name: `${row.kind} beside ${row.mood}`,
                text: `${row.entries} entries on ${row.days} days.`,
              })),
          ]}
        />
      )}
      {depth.observations.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          workDepthText(depth),
          "Copied the work patterns.",
          setStatus,
        )}
      >
        Copy work patterns
      </button>
    </section>
  );
}

function JournalSocialSection(props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [form, setForm] = useState("");
  const [role, setRole] = useState("");
  const [occasion, setOccasion] = useState("");
  const [circles, setCircles] = useState("");
  const [markers, setMarkers] = useState("");
  const [past, setPast] = useState<SocialEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [pastForm, setPastForm] = useState("");
  const [pastCircles, setPastCircles] = useState("");
  const [status, setStatus] = useState("");
  const depth = useMemo(() => {
    const entries = [...past];
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: props.documentText,
        createdAt: now, updatedAt: now, social: true,
        socialForm: form.trim() || undefined,
        socialRole: role.trim() || undefined,
        socialOccasion: occasion.trim() || undefined,
        socialCircles: wave17Words(circles),
        socialMarkers: wave17Words(markers),
      });
    }
    return socialDepth(entries, { today: localDateKey(new Date()) });
  }, [past, thisMarked, form, role, occasion, circles, markers, props.documentText]);
  const prompt = socialPromptForDate(localDateKey(new Date()));
  const addPast = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        (pastForm.trim() === "" && pastCircles.trim() === "")) {
      setStatus("Pick the day, and declare a form or a circle first."); return;
    }
    const at = new Date(`${date}T12:00:00`).getTime();
    setPast((items) => [...items, {
      id: `social-${items.length + 1}-${date}`, title: "", bodyText: "",
      createdAt: at, updatedAt: at, social: true,
      socialForm: pastForm.trim() || undefined,
      socialCircles: wave17Words(pastCircles),
    }]);
    setStatus(`Social mark from ${date} added for this visit.`);
  };
  const dimRows = (rows: typeof depth.forms, prefix: string) =>
    rows.filter((row) => row.entries > 0).map((row) => ({
      name: `${prefix}: ${row.label}`,
      text: `${row.entries} marked entries (${wave17Share(row.share)} of marked) on ${row.days} days. Frequency describes marks only.`,
    }));
  return (
    <section className="vp-tools-stack vp-tools-wave32-section" aria-label="Social journal patterns">
      <SectionHeading title="Social marks: company entries say they carry"
        explanation="Declared form, role, occasion, circles, and returns." />
      <p className="vp-tools-note">{SOCIAL_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries, so it reads this piece only
        if you mark it, plus marks you add below, for this visit. Entry
        wording is never scanned for company, solo counts like any form,
        circles stay in your words and are never merged, and nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {prompt !== null && <p className="vp-tools-prompt">Today&apos;s social prompt: {prompt.text}</p>}
      {wave18Toggle({
        label: "This piece carries a social mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked, onToggle: () => setThisMarked((v) => !v),
      })}
      <Wave17TextField id="vp-tools-social-form" label="Form declared here (optional)"
        value={form} placeholder="Solo, one to one, small group — or your own word" onChange={setForm} />
      <Wave17TextField id="vp-tools-social-role" label="Role declared here (optional)"
        value={role} placeholder="Host, guest, watching — or your own word" onChange={setRole} />
      <Wave17TextField id="vp-tools-social-occasion" label="Occasion declared here (optional)"
        value={occasion} placeholder="Meal, errand, class — or your own word" onChange={setOccasion} />
      <Wave17TextField id="vp-tools-social-circles" label="Circles named here (comma-separated, optional)"
        value={circles} placeholder="Your labels; they name nobody" onChange={setCircles} />
      <Wave17TextField id="vp-tools-social-markers" label="Markers noted here (comma-separated, optional)"
        value={markers} placeholder="Small details, as you note them" onChange={setMarkers} />
      <Wave17TextField id="vp-tools-social-date" label="Past mark: day written"
        value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave17TextField id="vp-tools-social-past-form" label="Past mark: form declared (optional)"
        value={pastForm} placeholder="As you declared it then" onChange={setPastForm} />
      <Wave17TextField id="vp-tools-social-past-circles" label="Past mark: circles (comma-separated, optional)"
        value={pastCircles} placeholder="Your labels, kept as written" onChange={setPastCircles} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addPast}>Add this past mark</button>
      <div className="vp-tools-stats">
        <StatCard name="Marked entries" value={String(depth.markedEntries)}
          explanation={`${depth.analyzedEntries} entries counted in this visit.`} />
        <StatCard name="Marked days" value={String(depth.markedDays)}
          explanation="Days only add up; quiet stretches subtract nothing." />
        <StatCard name="Circles named" value={String(depth.distinctCircles)} explanation="Your labels, never merged on suspicion." />
      </div>
      <Wave32Rows label="Forms" empty="No form declared yet." rows={dimRows(depth.forms, "Form")} />
      <Wave32Rows label="Roles and occasions" empty="No role or occasion declared yet."
        rows={[...dimRows(depth.roles, "Role"), ...dimRows(depth.occasions, "Occasion")]} />
      <Wave32Rows label="Circles" empty="No circle named yet."
        rows={depth.circles.map((row) => ({
          name: row.displayLabel,
          text: `${row.entries} entries on ${row.days} days, ${row.returns} returns after a quiet stretch.`,
        }))} />
      <Wave32Rows label="Observations" empty="Too few marks to describe a pattern yet." rows={depth.observations.map((text) => ({ name: "Observation", text }))} />
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(socialDepthText(depth),
          "Copied the social reading.", setStatus)}>
        Copy social reading
      </button>
    </section>
  );
}

function JournalHomeSection(_props: { documentText: string }): JSX.Element {
  const [thisMarked, setThisMarked] = useState(false);
  const [homeName, setHomeName] = useState("");
  const [relation, setRelation] = useState("");
  const [company, setCompany] = useState("");
  const [space, setSpace] = useState("");
  const [activity, setActivity] = useState("");
  const [past, setPast] = useState<HomeEntry[]>([]);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [pastName, setPastName] = useState("");
  const [pastRelation, setPastRelation] = useState("");
  const [status, setStatus] = useState("");
  const depth = useMemo(() => {
    const entries = [...past];
    if (thisMarked) {
      const now = Date.now();
      entries.push({
        id: "this-piece", title: "", bodyText: "", createdAt: now, updatedAt: now,
        home: true, declaredHome: homeName.trim() || undefined,
        homeRelation: relation || undefined, homeCompany: company || undefined,
        homeSpaces: wave17Words(space), homeActivities: wave17Words(activity),
      });
    }
    return homeDepth(entries, { today: localDateKey(new Date()) });
  }, [past, thisMarked, homeName, relation, company, space, activity]);
  const prompt = homePromptForDate(localDateKey(new Date()));
  const addPast = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (pastName.trim() === "" && pastRelation === "")) {
      setStatus("Pick the day, and name the home or declare a relation first."); return;
    }
    const at = new Date(`${date}T12:00:00`).getTime();
    setPast((items) => [...items, {
      id: `home-${items.length + 1}-${date}`, title: "", bodyText: "",
      createdAt: at, updatedAt: at, home: true,
      declaredHome: pastName.trim() || undefined, homeRelation: pastRelation || undefined,
    }]);
    setStatus(`Home mark from ${date} added for this visit.`);
  };
  const dimRows = (rows: typeof depth.relations, prefix: string) =>
    rows.filter((row) => row.entries > 0).map((row) => ({
      name: `${prefix}: ${row.label}`,
      text: `${row.entries} marked entries (${wave17Share(row.share)} of marked) on ${row.days} days. Frequency describes marks only.`,
    }));
  const labelRows = (rows: typeof depth.spaces, prefix: string) => rows.map((row) => ({
    name: `${prefix}: ${row.label}`,
    text: `${row.entries} marked entries on ${row.days} days, as declared.`,
  }));
  const relationOptions = [{ value: "", label: "Not declared" }, ...HOME_RELATIONS.map((r) => ({ value: r, label: HOME_RELATION_LABELS[r] }))];
  return (
    <section className="vp-tools-stack vp-tools-wave33-section" aria-label="Home journal patterns">
      <SectionHeading title="Home marks: homes entries say they carry"
        explanation="Declared relation, company, spaces, activities, and returns." />
      <p className="vp-tools-note">{HOME_DEPTH_DISCLAIMER}</p>
      <p className="vp-tools-note">
        This sheet receives no journal entries, so it counts this piece
        only if you mark it, plus marks you add below, for this visit.
        Entry text is never scanned for a home, private entries count by
        existence only, no location or address is ever asked for — a name here is your own word — and nothing is saved.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {prompt !== null && <p className="vp-tools-prompt">Today&apos;s home prompt: {prompt.text}</p>}
      {wave18Toggle({
        label: "This piece carries a home mark",
        text: "Your mark is the whole signal; its wording adds none.",
        pressed: thisMarked, onToggle: () => setThisMarked((v) => !v),
      })}
      <Wave17TextField id="vp-tools-home-name" label="Your word for this home (optional)"
        value={homeName} placeholder="A label of yours, never an address" onChange={setHomeName} />
      <Wave17Select id="vp-tools-home-relation" label="Relation declared here" value={relation}
        options={relationOptions} onChange={setRelation} />
      <Wave17Select id="vp-tools-home-company" label="Company declared here" value={company}
        options={[{ value: "", label: "Not declared" },
          ...HOME_COMPANIES.map((c) => ({ value: c, label: HOME_COMPANY_LABELS[c] }))]}
        onChange={setCompany} />
      <Wave17TextField id="vp-tools-home-space" label="Spaces named here (comma-separated, optional)"
        value={space} placeholder="Kitchen, window seat — or your own words" onChange={setSpace} />
      <Wave17TextField id="vp-tools-home-activity" label="Activities declared here (comma-separated, optional)"
        value={activity} placeholder="Cooking, resting — or your own words" onChange={setActivity} />
      <Wave17TextField id="vp-tools-home-date" label="Past mark: day written"
        value={date} placeholder="YYYY-MM-DD" type="date" onChange={setDate} />
      <Wave17TextField id="vp-tools-home-past-name" label="Past mark: your word for that home (optional)"
        value={pastName} placeholder="As you named it then, never an address" onChange={setPastName} />
      <Wave17Select id="vp-tools-home-past-relation" label="Past mark: relation declared"
        value={pastRelation} options={relationOptions} onChange={setPastRelation} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addPast}>
        Add this past mark
      </button>
      <div className="vp-tools-stats">
        <StatCard name="Marked entries" value={String(depth.markedEntries)}
          explanation={`Of ${depth.readableEntries} readable; ${depth.privateExcluded} private, existence only.`} />
        <StatCard name="Marked days" value={String(depth.markedDays)}
          explanation="Days only add up; quiet stretches subtract nothing." />
        <StatCard name="Homes named" value={String(depth.distinctHomes)} explanation="Your labels, never merged on suspicion." />
      </div>
      <Wave32Rows label="Named homes" empty="No home named yet."
        rows={depth.homes.map((row) => ({ name: row.displayLabel,
          text: `${row.entries} entries on ${row.days} days, ${row.returns} returns after a quiet stretch.` }))} />
      <Wave32Rows label="Relations and company" empty="No relation or company declared yet."
        rows={[...dimRows(depth.relations, "Relation"), ...dimRows(depth.companies, "Company")]} />
      <Wave32Rows label="Spaces and activities" empty="No space or activity declared yet."
        rows={[...labelRows(depth.spaces, "Space"), ...labelRows(depth.activities, "Activity")]} />
      <Wave32Rows label="Observations" empty="Too few marks to describe a pattern yet."
        rows={depth.observations.map((text) => ({ name: "Observation", text }))} />
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(homeDepthText(depth), "Copied the home reading.", setStatus)}>
        Copy home reading
      </button>
    </section>
  );
}

/** Binder panel: the journal tab, mounted only when visited. */
const JournalPanel = memo(function JournalPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--journal">
      <JournalModePrompts />
      <MoodArcSection />
      <ReflectionSection documentText={props.documentText} />
      <GratitudeSection documentText={props.documentText} />
      <LetterSection documentText={props.documentText} />
      <MemorySection documentText={props.documentText} />
      <DreamSection documentText={props.documentText} />
      <GoalSection documentText={props.documentText} />
      <TimelineSection documentText={props.documentText} />
      <RitualSection documentText={props.documentText} />
      <SeasonSection documentText={props.documentText} />
      <JournalEnergySection documentText={props.documentText} />
      <JournalPlaceSection documentText={props.documentText} />
      <JournalPeopleSection documentText={props.documentText} />
      <JournalWeatherSection documentText={props.documentText} />
      <JournalSleepSection documentText={props.documentText} />
      <JournalFoodSection documentText={props.documentText} />
      <JournalMovementSection documentText={props.documentText} />
      <JournalWorkSection documentText={props.documentText} />
      <JournalSocialSection documentText={props.documentText} />
      <JournalHomeSection documentText={props.documentText} />
      <JournalPrompts />
    </div>
  );
});
export default JournalPanel;
