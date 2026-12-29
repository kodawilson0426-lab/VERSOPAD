/*
 * VersoPad Reader Mode — plain-name labels (wave 3, lane 6).
 *
 * One home for every word the reader chrome shows or speaks, so the
 * component (src/components/ReaderMode.tsx, coordinator-wired) never
 * invents its own jargon. Wording follows the app's readability rules
 * and matches SettingsPanel where the same control exists there:
 * themes are "Dark / Light / High contrast" (never graphite/paper),
 * text size reads in px, line spacing as "1.75×", and steppers say
 * what they do ("Make reading text bigger") instead of naming the
 * property. The teleprompter is called a teleprompter everywhere —
 * visible label, spoken label, and speed — not "auto-scroll" in one
 * place and "Scroll" in another.
 *
 * Pure and deterministic, like model.ts: value formatters clamp with
 * the model's own ranges so a label can never promise a size or
 * speed the reader will not actually use.
 */

import type { DocumentType } from "../contract";
import {
  clampAutoScrollSpeed,
  DEFAULT_READER_TYPOGRAPHY,
  READER_FONT_SIZE_RANGE,
  READER_LINE_HEIGHT_RANGE,
} from "./model";
import type { ReaderTheme } from "./model";

/* ------------------------- bottom controls -------------------------- */

/** Visible text under each bottom-bar icon. Short, plain, no abbrevs. */
export const READER_CONTROL_LABELS = {
  exit: "Exit",
  sections: "Sections",
  previousSection: "Previous",
  nextSection: "Next",
  teleprompterPlay: "Play",
  teleprompterPause: "Pause",
  readingSettings: "Reading",
} as const;

/** Spoken names where the visible label alone is not the whole story. */
export const READER_CONTROL_SPOKEN_LABELS = {
  controls: "Reader controls",
  previousSection: "Previous section",
  nextSection: "Next section",
  teleprompterPlay: "Start teleprompter scrolling",
  teleprompterPause: "Pause teleprompter scrolling",
  readingSettings: "Reading settings",
  sectionsPanel: "Jump to a section",
  readingPanel: "Reading settings",
  progress: "Reading progress",
} as const;

/* ------------------------ reading settings -------------------------- */

export interface ReaderSettingLabel {
  /** Plain name shown beside the control. */
  label: string;
  /** One-line explanation under the name, or null when none is needed. */
  hint: string | null;
  /** Spoken name for the control itself, when it differs from `label`. */
  spokenLabel: string;
}

export const READER_SETTING_LABELS = {
  pageColor: {
    label: "Page color",
    // The reader theme is a local override; say so, or people will
    // expect the whole app to change with it.
    hint: "Only changes the reader page.",
    spokenLabel: "Page color",
  },
  textSize: {
    label: "Text size",
    hint: "How big the words are while you read.",
    spokenLabel: "Text size",
  },
  lineSpacing: {
    label: "Line spacing",
    hint: "Space between lines. More space is easier to track.",
    spokenLabel: "Line spacing",
  },
  barNumbers: {
    label: "Bar numbers",
    hint: "Number each bar in a section.",
    spokenLabel: "Show bar numbers",
  },
  teleprompterSpeed: {
    label: "Teleprompter speed",
    hint: "How fast the page scrolls on its own. Touch the page to pause.",
    spokenLabel: "Teleprompter speed",
  },
  reset: {
    label: "Reset to app settings",
    hint: null,
    spokenLabel: "Reset reading settings to app settings",
  },
} as const satisfies Record<string, ReaderSettingLabel>;

/** Stepper buttons say what happens, matching SettingsPanel phrasing. */
export const READER_STEPPER_LABELS = {
  smallerText: "Make reading text smaller",
  biggerText: "Make reading text bigger",
  tighterLines: "Bring lines closer together",
  looserLines: "Add more space between lines",
} as const;

/**
 * Page-color choices in plain names. Values stay the model's theme
 * ids; notes match SettingsPanel so the same color is described the
 * same way in both places.
 */
export const READER_THEME_OPTIONS: ReadonlyArray<{
  value: ReaderTheme;
  label: string;
  note: string;
}> = [
  { value: "graphite", label: "Dark", note: "Graphite, with amber highlights" },
  { value: "paper", label: "Light", note: "Paper, like a printed lyric sheet" },
  { value: "contrast", label: "High contrast", note: "Black, white, and bright amber" },
];

/* --------------------------- value labels --------------------------- */

/** A setting's current value: what is printed, and what is spoken. */
export interface ReaderValueLabel {
  visible: string;
  spoken: string;
}

function clampTo(
  value: number,
  range: { min: number; max: number },
  fallback: number,
): number {
  // Same invalid-input rule as clampTypography: use the default,
  // never the range floor.
  if (!Number.isFinite(value)) return fallback;
  return Math.min(range.max, Math.max(range.min, value));
}

/** Text size in px (the unit SettingsPanel uses), never pt or rem. */
export function readerTextSizeValue(fontSizeRem: number): ReaderValueLabel {
  const px = Math.round(
    clampTo(fontSizeRem, READER_FONT_SIZE_RANGE, DEFAULT_READER_TYPOGRAPHY.fontSizeRem) * 16,
  );
  return { visible: `${px}px`, spoken: `${px} pixels` };
}

/** Line spacing as a multiple of the text size, spoken in full. */
export function readerLineSpacingValue(lineHeight: number): ReaderValueLabel {
  const multiple = clampTo(lineHeight, READER_LINE_HEIGHT_RANGE, DEFAULT_READER_TYPOGRAPHY.lineHeight).toFixed(2);
  return {
    visible: `${multiple}×`,
    spoken: `${multiple} times the text size`,
  };
}

/**
 * Teleprompter pace in words first. The exact speed stays available
 * for the spoken value (slider aria-valuetext), but nobody has to
 * decode "36 px/s" to know whether the page will crawl or race.
 */
export function readerTeleprompterSpeedValue(
  speedPxPerSec: number,
): ReaderValueLabel {
  const speed = Math.round(clampAutoScrollSpeed(speedPxPerSec));
  const pace =
    speed <= 20 ? "Slow" : speed <= 48 ? "Steady" : speed <= 84 ? "Fast" : "Very fast";
  return {
    visible: pace,
    spoken: `${pace}, ${speed} pixels per second`,
  };
}

/* --------------------- progress / section labels -------------------- */

/** Spoken progress for the progressbar's aria-valuetext. */
export function readerProgressSpokenLabel(
  percent: number,
  currentSection: number,
  sectionCount: number,
): string {
  const clamped = Number.isFinite(percent)
    ? Math.min(100, Math.max(0, Math.round(percent)))
    : 0;
  const read = `${clamped} percent read`;
  if (sectionCount <= 1) return read;
  const section = Math.min(
    sectionCount,
    Math.max(1, Math.round(currentSection) + 1),
  );
  return `${read}, section ${section} of ${sectionCount}`;
}

/** Jump-list row spoken name, with correct singular/plural counts. */
export function readerSectionJumpLabel(
  sectionLabel: string,
  count: number,
  docType: DocumentType,
): string {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  const unit =
    docType === "song"
      ? safeCount === 1
        ? "bar"
        : "bars"
      : safeCount === 1
        ? "word"
        : "words";
  return `${sectionLabel}, ${safeCount.toLocaleString()} ${unit}`;
}

/**
 * Title-block meta line in plain words: "Song · 128 words · about
 * 3 minutes to read". Zero counts are left out rather than printed.
 */
export function readerMetaLine(options: {
  docTypeLabel: string;
  wordCount: number;
  estimatedMinutes: number;
}): string {
  const parts = [options.docTypeLabel];
  if (options.wordCount > 0) {
    parts.push(
      `${options.wordCount.toLocaleString()} ${
        options.wordCount === 1 ? "word" : "words"
      }`,
    );
  }
  if (options.estimatedMinutes > 0) {
    parts.push(
      `about ${options.estimatedMinutes} ${
        options.estimatedMinutes === 1 ? "minute" : "minutes"
      } to read`,
    );
  }
  return parts.join(" · ");
}
