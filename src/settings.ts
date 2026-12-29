/*
 * VersoPad settings (lane G8) — typed settings store, persistence, apply.
 *
 * Original code, no dependencies. Settings are non-secret preferences, so
 * the default persistence is localStorage (same pattern as the strictness
 * control); the storage seam is injectable so a native store can replace
 * it later without changing callers. Nothing here ever holds a password,
 * token, or document content.
 *
 * Additive compatibility rules:
 * - Defaults reproduce the pre-settings app exactly: theme follows the
 *   OS (graphite dark / paper light), editor 1.125rem/1.75, focus
 *   dimming and rhyme highlights on, motion follows the OS.
 * - Parsing merges stored values over defaults field by field; a bad
 *   field falls back to its default without discarding the rest.
 * - Unknown stored fields (written by a newer build) are preserved
 *   verbatim on every save, so downgrading never eats future settings.
 *
 * Applying settings is pure DOM-attribute/CSS-variable work on <html>:
 *   data-vp-theme            resolved: graphite | paper | contrast
 *   data-vp-motion           reduced | full   (effective, OS included)
 *   data-vp-focus-dimming    on | off
 *   data-vp-rhyme-highlights on | off
 *   --vp-editor-font-size / --vp-editor-line-height (inline on <html>)
 * The matching CSS lives in src/design/tokens.css + global.css.
 */

import { useSyncExternalStore } from "react";

/** What the user picked. "system" = graphite in dark OS, paper in light. */
export type ThemePreference = "system" | "graphite" | "paper" | "contrast";
/** What actually renders after resolving "system" against the OS. */
export type ResolvedTheme = "graphite" | "paper" | "contrast";

export interface VersoSettings {
  version: 1;
  theme: ThemePreference;
  /** Writing-surface font size in rem, clamped to FONT_SIZE_RANGE. */
  editorFontSizeRem: number;
  /** Writing-surface line height (unitless), clamped to LINE_HEIGHT_RANGE. */
  editorLineHeight: number;
  /** Stage-light focus dimming of non-current sections. */
  focusDimming: boolean;
  /** Rhyme-family end-word highlights in the editor. */
  rhymeHighlights: boolean;
  /**
   * Force reduced motion in-app. Effective reduction is
   * `osReducedMotion || reducedMotion`: the OS setting is always
   * respected and this toggle can only add reduction, never remove it.
   */
  reducedMotion: boolean;
  /** First-run help has been dismissed; Help can reopen it any time. */
  onboardingDismissed: boolean;
}

export const DEFAULT_SETTINGS: Readonly<VersoSettings> = Object.freeze({
  version: 1,
  theme: "system",
  editorFontSizeRem: 1.125,
  editorLineHeight: 1.75,
  focusDimming: true,
  rhymeHighlights: true,
  reducedMotion: false,
  onboardingDismissed: false,
});

export const FONT_SIZE_RANGE = { min: 0.95, max: 1.5, step: 0.0625 } as const;
export const LINE_HEIGHT_RANGE = { min: 1.4, max: 2.1, step: 0.05 } as const;

export const SETTINGS_STORAGE_KEY = "versopad.settings.v1";

const THEME_PREFERENCES: readonly ThemePreference[] = [
  "system",
  "graphite",
  "paper",
  "contrast",
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : fallback;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/**
 * Normalize any partial/unknown input into a complete, valid settings
 * object. Unknown keys are dropped here (the store preserves them
 * separately); known keys with wrong types fall back per-field.
 */
export function normalizeSettings(input: unknown): VersoSettings {
  const raw: Record<string, unknown> =
    typeof input === "object" && input !== null
      ? (input as Record<string, unknown>)
      : {};
  const theme = THEME_PREFERENCES.includes(raw.theme as ThemePreference)
    ? (raw.theme as ThemePreference)
    : DEFAULT_SETTINGS.theme;
  return {
    version: 1,
    theme,
    editorFontSizeRem: clamp(
      finiteOr(raw.editorFontSizeRem, DEFAULT_SETTINGS.editorFontSizeRem),
      FONT_SIZE_RANGE.min,
      FONT_SIZE_RANGE.max,
    ),
    editorLineHeight: clamp(
      finiteOr(raw.editorLineHeight, DEFAULT_SETTINGS.editorLineHeight),
      LINE_HEIGHT_RANGE.min,
      LINE_HEIGHT_RANGE.max,
    ),
    focusDimming: booleanOr(raw.focusDimming, DEFAULT_SETTINGS.focusDimming),
    rhymeHighlights: booleanOr(
      raw.rhymeHighlights,
      DEFAULT_SETTINGS.rhymeHighlights,
    ),
    reducedMotion: booleanOr(
      raw.reducedMotion,
      DEFAULT_SETTINGS.reducedMotion,
    ),
    onboardingDismissed: booleanOr(
      raw.onboardingDismissed,
      DEFAULT_SETTINGS.onboardingDismissed,
    ),
  };
}

/** Parse a stored JSON string; any damage yields defaults, never a throw. */
export function parseSettings(raw: string | null): VersoSettings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/* ------------------------- environment resolution ------------------------ */

export interface SettingsEnvironment {
  /** OS prefers a dark color scheme. */
  osDark: boolean;
  /** OS asks for reduced motion. */
  osReducedMotion: boolean;
}

export function resolveTheme(
  theme: ThemePreference,
  osDark: boolean,
): ResolvedTheme {
  if (theme !== "system") return theme;
  return osDark ? "graphite" : "paper";
}

/** OS reduction always wins; the in-app toggle only adds to it. */
export function effectiveReducedMotion(
  settings: VersoSettings,
  osReducedMotion: boolean,
): boolean {
  return osReducedMotion || settings.reducedMotion;
}

export function shouldShowOnboarding(settings: VersoSettings): boolean {
  return !settings.onboardingDismissed;
}

/** Read the live OS preferences; safe outside a browser (defaults dark). */
export function readEnvironment(): SettingsEnvironment {
  if (typeof window === "undefined" || !window.matchMedia) {
    return { osDark: true, osReducedMotion: false };
  }
  return {
    osDark: !window.matchMedia("(prefers-color-scheme: light)").matches,
    osReducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches,
  };
}

/* --------------------------------- apply --------------------------------- */

/** Minimal root surface applySettings needs (documentElement satisfies it). */
export interface SettingsRoot {
  setAttribute(name: string, value: string): void;
  style: { setProperty(name: string, value: string): void };
}

/**
 * Push settings onto the root element. Idempotent; safe to call on every
 * change. Returns the resolved theme + effective motion for callers that
 * want to announce or log them.
 */
export function applySettings(
  settings: VersoSettings,
  root?: SettingsRoot,
  env: SettingsEnvironment = readEnvironment(),
): { theme: ResolvedTheme; reducedMotion: boolean } {
  const theme = resolveTheme(settings.theme, env.osDark);
  const reducedMotion = effectiveReducedMotion(settings, env.osReducedMotion);
  const target =
    root ??
    (typeof document !== "undefined"
      ? (document.documentElement as unknown as SettingsRoot)
      : undefined);
  if (target) {
    target.setAttribute("data-vp-theme", theme);
    target.setAttribute("data-vp-motion", reducedMotion ? "reduced" : "full");
    target.setAttribute(
      "data-vp-focus-dimming",
      settings.focusDimming ? "on" : "off",
    );
    target.setAttribute(
      "data-vp-rhyme-highlights",
      settings.rhymeHighlights ? "on" : "off",
    );
    target.style.setProperty(
      "--vp-editor-font-size",
      `${settings.editorFontSizeRem}rem`,
    );
    target.style.setProperty(
      "--vp-editor-line-height",
      String(settings.editorLineHeight),
    );
  }
  return { theme, reducedMotion };
}

/* --------------------------------- store --------------------------------- */

/** Key-value seam: localStorage satisfies it; tests inject a fake. */
export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function memoryStorage(): SettingsStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

/** localStorage when it actually works (probed), else in-memory. */
export function defaultSettingsStorage(): SettingsStorage {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return memoryStorage();
    const probe = `${SETTINGS_STORAGE_KEY}.probe`;
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return ls;
  } catch {
    return memoryStorage();
  }
}

export interface SettingsStore {
  get(): VersoSettings;
  /** Merge a patch, normalize, persist, notify. Returns the new value. */
  update(patch: Partial<VersoSettings>): VersoSettings;
  /** Back to defaults (onboarding dismissal is kept — help stays read). */
  reset(): VersoSettings;
  subscribe(listener: () => void): () => void;
}

const KNOWN_KEYS = new Set(Object.keys(DEFAULT_SETTINGS));

export function createSettingsStore(
  storage: SettingsStorage = defaultSettingsStorage(),
  key: string = SETTINGS_STORAGE_KEY,
): SettingsStore {
  let rawStored: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? "null");
    if (typeof parsed === "object" && parsed !== null) {
      rawStored = parsed as Record<string, unknown>;
    }
  } catch {
    rawStored = {};
  }
  // Fields a newer build wrote that this build doesn't know: kept aside
  // and written back on every save (additive persistence).
  const unknownFields: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(rawStored)) {
    if (!KNOWN_KEYS.has(name)) unknownFields[name] = value;
  }

  let current = normalizeSettings(rawStored);
  const listeners = new Set<() => void>();

  function persist(): void {
    try {
      storage.setItem(
        key,
        JSON.stringify({ ...unknownFields, ...current }),
      );
    } catch {
      // Storage full/blocked: settings still apply for this session.
    }
  }

  function commit(next: VersoSettings): VersoSettings {
    current = next;
    persist();
    for (const listener of listeners) listener();
    return current;
  }

  return {
    get: () => current,
    update: (patch) => commit(normalizeSettings({ ...current, ...patch })),
    reset: () =>
      commit({
        ...DEFAULT_SETTINGS,
        onboardingDismissed: current.onboardingDismissed,
      }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

let sharedStore: SettingsStore | null = null;

/** Process-wide store for the app shell; created lazily on first use. */
export function getSharedSettingsStore(): SettingsStore {
  sharedStore ??= createSettingsStore();
  return sharedStore;
}

/** React binding for the coordinator: re-renders on every settings change. */
export function useVersoSettings(
  store: SettingsStore = getSharedSettingsStore(),
): VersoSettings {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
