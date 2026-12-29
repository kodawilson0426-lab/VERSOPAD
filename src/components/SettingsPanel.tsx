/*
 * Settings sheet (lane G8; readability pass lane W4; plugins group
 * wave9 lane2). Every control here is wired to something real — the
 * settings in src/settings.ts, or the declarative-plugin registry in
 * src/creative/pluginManager.ts — no decorative toggles. The panel
 * is controlled: the coordinator owns the settings store,
 * passes the current value and an onChange patch callback, and applies
 * settings to <html> via applySettings (see
 * docs/lanes/G8-settings-release.md for the contract).
 *
 * Identity (lane 6, BUILD-PAPER-IDENTITY 7.15): Settings is the
 * pad's inside front cover — ruled rows under mono section labels,
 * theme choices shown as mini pages in each theme's own tokens
 * (from THEME_TOKENS, the snapshot pinned to tokens.css; no swatch
 * hex is re-typed here), ink checkboxes, ruled sliders with end
 * labels. Styling lives in settings.css; this file carries no type
 * overrides, so the panel rejoins the shared scale.
 *
 * Readability (M14 standard, src/design/readability.ts): plain-language
 * names with a one-line explanation for every setting, grouped
 * headings, sentence text >= 14px at line-height >= 1.45,
 * full-strength text/muted tokens (both audited >= 4.5:1 on the sheet
 * surface in every theme), state shown in words ("On"/"Off",
 * "Selected") and never by color alone, and every tap target >= 48dp
 * (settings.css floors targets at max(48px, --vp-touch-target)).
 *
 * Accessibility group (wave10 lane2): text size everywhere, contrast,
 * movement amount, vibration feedback, and rhyme colors, from the
 * model in src/design/a11ySettings.ts (its plain-language option
 * catalogs are rendered as-is). VersoSettings does not carry these
 * fields yet, so they persist through the same storage seam and
 * pattern as src/settings.ts (defaultSettingsStorage, per-field
 * normalize on load, unknown stored fields preserved on save) under
 * their own key, and apply live via applyA11ySettings +
 * haptics.setEnabled. Honest gap: applying the saved choices at app
 * start (before Settings is first opened) is still coordinator
 * wiring in App.tsx; opening this sheet applies them. The movement
 * choice and the older "Use less movement" switch are kept in sync
 * both ways so the two controls can never disagree.
 *
 * Resumption: the sheet remembers its scroll position for the session,
 * so closing Settings (or swapping to Help and back) and reopening it
 * lands where the writer left off instead of back at the top.
 *
 * Accessibility: dialog semantics, labelled controls, radio group for
 * theme, switch role for toggles, shared focus trap + restore
 * (panelUi useDialogFocusTrap), Escape consumed by the sheet only,
 * focus lands on the close button when opened.
 */

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useDialogFocusTrap } from "../creative/panelUi";
import {
  PLUGIN_MANAGER_EMPTY_MESSAGE,
  createPluginManager,
} from "../creative/pluginManager";
import type { InstalledPlugin } from "../creative/pluginManager";
import type { PluginKind, PluginWorkspace } from "../creative/pluginManifest";
import { CheckIcon, CloseIcon, MinusIcon, PlusIcon, SettingsIcon } from "../icons";
import {
  CONTRAST_OPTIONS,
  DEFAULT_A11Y_SETTINGS,
  FONT_SCALE_RANGE,
  MOTION_OPTIONS,
  RHYME_COLOR_OPTIONS,
  applyA11ySettings,
  describeA11ySettings,
  fontScalePercent,
  mergeA11ySettings,
  parseA11ySettings,
  serializeA11ySettings,
} from "../design/a11ySettings";
import type {
  A11yEnvironment,
  A11yOption,
  A11ySettings,
} from "../design/a11ySettings";
import { haptics } from "../design/haptics";
import { THEME_TOKENS } from "../design/readability";
import type { ThemeName } from "../design/readability";
import "./settings.css";
import {
  DEFAULT_SETTINGS,
  FONT_SIZE_RANGE,
  LINE_HEIGHT_RANGE,
  defaultSettingsStorage,
  readEnvironment,
  resolveTheme,
} from "../settings";
import type { ThemePreference, VersoSettings } from "../settings";

export interface SettingsPanelProps {
  open: boolean;
  settings: VersoSettings;
  /** Merge a patch into the store (store normalizes + persists). */
  onChange: (patch: Partial<VersoSettings>) => void;
  onClose: () => void;
  /** Optional: open the Help sheet (coordinator swaps panels). */
  onOpenHelp?: () => void;
  /**
   * OS reduced-motion state, for the honest hint under the toggle.
   * Defaults to reading matchMedia when the panel opens.
   */
  osReducedMotion?: boolean;
}

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  note: string;
  /** Mini page shown in this theme; "system" shows both pages. */
  mini: ThemeName | "split";
}> = [
  {
    value: "system",
    label: "Match my phone",
    note: "Light or dark, following your phone",
    mini: "split",
  },
  {
    value: "graphite",
    label: "Dark",
    note: "Graphite, with amber highlights",
    mini: "graphite",
  },
  {
    value: "paper",
    label: "Light",
    note: "Paper, like a printed lyric sheet",
    mini: "paper",
  },
  {
    value: "contrast",
    label: "High contrast",
    note: "Black, white, and bright amber",
    mini: "contrast",
  },
];

/**
 * A mini page in one theme's own tokens: spine tick, margin rule,
 * serif title, verse lines with rhyme endings inked. Decorative —
 * the radio's label + note carry the meaning for assistive tech.
 */
function MiniPage({ theme }: { theme: ThemeName }) {
  const tokens = THEME_TOKENS[theme];
  return (
    <span
      className="vp-settings__mini"
      aria-hidden={true}
      style={
        {
          "--mini-bg": tokens["--vp-color-bg"],
          "--mini-text": tokens["--vp-color-text"],
          "--mini-spine": tokens["--vp-section-verse"],
          "--mini-rhyme": tokens["--vp-rhyme-0"],
          "--mini-rhyme-b": tokens["--vp-rhyme-1"],
        } as CSSProperties
      }
    >
      <span className="vp-settings__mini-title">Night drive</span>
      <span className="vp-settings__mini-line">
        The hook lands in the{" "}
        <span className="vp-settings__mini-rhyme">light</span>
      </span>
      <span className="vp-settings__mini-line">
        and the verse keeps its{" "}
        <span className="vp-settings__mini-rhyme">flight</span>, then{" "}
        <span className="vp-settings__mini-rhyme vp-settings__mini-rhyme--b">
          home
        </span>
      </span>
    </span>
  );
}

/** Session scroll memory so reopening Settings resumes in place. */
let savedScrollTop = 0;

function Group({
  id,
  kicker,
  heading,
  explanation,
  index,
  children,
}: {
  id: string;
  /** Mono contents label (INK / PAGE / MARGIN / …), paper 7.15. */
  kicker: string;
  heading: string;
  explanation: string;
  index: number;
  children: React.ReactNode;
}) {
  return (
    <section
      className="vp-settings__group vp-anim-rise-in"
      style={{ "--vp-i": index } as CSSProperties}
      aria-labelledby={id}
    >
      <div>
        <p className="vp-settings__kicker" aria-hidden={true}>
          {kicker}
        </p>
        <h3 className="vp-settings__legend" id={id}>
          {heading}
        </h3>
        <p className="vp-settings__explanation">{explanation}</p>
      </div>
      {children}
    </section>
  );
}

function SwitchRow({
  label,
  hint,
  checked,
  onToggle,
  disabled = false,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
  disabled?: boolean;
}) {
  const hintId = `vp-settings-hint-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <div className="vp-settings__row">
      <span className="vp-settings__row-text">
        <span className="vp-settings__row-label">{label}</span>
        <span className="vp-settings__row-hint" id={hintId}>
          {hint}
        </span>
      </span>
      {/* State in words, so it never rests on checkbox ink alone. */}
      <span
        className="vp-settings__state"
        data-on={checked}
        aria-hidden={true}
      >
        {checked ? "On" : "Off"}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={hintId}
        disabled={disabled}
        className="vp-settings__switch"
        onClick={() => onToggle(!checked)}
      />
    </div>
  );
}

function SliderRow({
  id,
  label,
  hint,
  value,
  valueText,
  spokenValueText,
  range,
  decreaseLabel,
  increaseLabel,
  minLabel,
  maxLabel,
  onValue,
}: {
  id: string;
  label: string;
  hint: string;
  value: number;
  valueText: string;
  spokenValueText: string;
  range: { min: number; max: number; step: number };
  decreaseLabel: string;
  increaseLabel: string;
  /** Ruled end labels under the slider (e.g. Small / Large). */
  minLabel: string;
  maxLabel: string;
  onValue: (next: number) => void;
}) {
  const hintId = `${id}-hint`;
  const stepBy = (direction: 1 | -1) => {
    const next =
      Math.round((value + direction * range.step) / range.step) * range.step;
    onValue(
      Number(Math.min(range.max, Math.max(range.min, next)).toFixed(4)),
    );
  };
  return (
    <div className="vp-settings__slider-block">
      <label className="vp-settings__row-text" htmlFor={id}>
        <span className="vp-settings__row-label">{label}</span>
        <span className="vp-settings__row-hint" id={hintId}>
          {hint}
        </span>
      </label>
      <div className="vp-settings__slider">
        <button
          type="button"
          className="vp-settings__step"
          aria-label={decreaseLabel}
          disabled={value <= range.min}
          onClick={() => stepBy(-1)}
        >
          <MinusIcon size={16} />
        </button>
        <input
          id={id}
          type="range"
          min={range.min}
          max={range.max}
          step={range.step}
          value={value}
          aria-describedby={hintId}
          aria-valuetext={spokenValueText}
          onChange={(event) => onValue(Number(event.target.value))}
        />
        <button
          type="button"
          className="vp-settings__step"
          aria-label={increaseLabel}
          disabled={value >= range.max}
          onClick={() => stepBy(1)}
        >
          <PlusIcon size={16} />
        </button>
        <span className="vp-settings__value" aria-hidden={true}>
          {valueText}
        </span>
      </div>
      <div className="vp-settings__slider-ends" aria-hidden={true}>
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Accessibility (wave10 lane2): choices from design/a11ySettings.ts, */
/* persisted via the settings.ts storage seam + pattern (normalize    */
/* on load, unknown stored fields preserved verbatim on save), and   */
/* applied live to <html> + the haptics controller.                   */
/* ------------------------------------------------------------------ */

const A11Y_STORAGE_KEY = "versopad.a11y.v1";
const A11Y_KNOWN_KEYS = new Set(Object.keys(DEFAULT_A11Y_SETTINGS));

function loadA11ySettings(): A11ySettings {
  try {
    return parseA11ySettings(
      defaultSettingsStorage().getItem(A11Y_STORAGE_KEY),
    );
  } catch {
    return { ...DEFAULT_A11Y_SETTINGS };
  }
}

function persistA11ySettings(next: A11ySettings): void {
  try {
    const storage = defaultSettingsStorage();
    // Fields a newer build wrote that this build doesn't know are
    // written back on every save, same as createSettingsStore.
    const unknownFields: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(
        storage.getItem(A11Y_STORAGE_KEY) ?? "null",
      );
      if (typeof parsed === "object" && parsed !== null) {
        for (const [name, value] of Object.entries(parsed)) {
          if (!A11Y_KNOWN_KEYS.has(name)) unknownFields[name] = value;
        }
      }
    } catch {
      // Damaged stored value: the normalized save below replaces it.
    }
    storage.setItem(
      A11Y_STORAGE_KEY,
      JSON.stringify({
        ...unknownFields,
        ...(JSON.parse(serializeA11ySettings(next)) as Record<
          string,
          unknown
        >),
      }),
    );
  } catch {
    // Storage full/blocked: choices still apply for this session.
  }
}

function readA11yEnvironment(theme: ThemePreference): A11yEnvironment {
  const env = readEnvironment();
  const matches = (query: string): boolean =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia(query).matches
      : false;
  return {
    theme: resolveTheme(theme, env.osDark),
    osReducedMotion: env.osReducedMotion,
    osPrefersContrastMore: matches("(prefers-contrast: more)"),
    osForcedColors: matches("(forced-colors: active)"),
  };
}

function applyA11y(next: A11ySettings, theme: ThemePreference): void {
  haptics.setEnabled(next.hapticsEnabled);
  if (typeof document !== "undefined") {
    applyA11ySettings(
      next,
      document.documentElement,
      readA11yEnvironment(theme),
    );
  }
}

/**
 * One plain-language choice list (contrast / movement / rhyme
 * colors). Every option is a >= 48dp radio button carrying the
 * model's label + one-line explanation, with the current choice
 * said in words ("Selected"), never by color alone.
 */
function OptionList<T extends string>({
  label,
  hint,
  options,
  value,
  onSelect,
}: {
  label: string;
  hint: string;
  options: readonly A11yOption<T>[];
  value: T;
  onSelect: (next: T) => void;
}) {
  return (
    <div className="vp-settings__options">
      <span className="vp-settings__row-text">
        <span className="vp-settings__row-label">{label}</span>
        <span className="vp-settings__row-hint">{hint}</span>
      </span>
      <div
        className="vp-settings__option-list"
        role="radiogroup"
        aria-label={label}
      >
        {options.map((option) => {
          const selected = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className="vp-settings__option"
              onClick={() => onSelect(option.id)}
            >
              <span className="vp-settings__option-label">
                {option.label}
                {selected ? (
                  <span
                    className="vp-settings__stamp"
                    data-selected={true}
                  >
                    <CheckIcon size={12} /> Selected
                  </span>
                ) : null}
              </span>
              <span className="vp-settings__option-note">
                {option.explanation}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Plugins (wave9 lane2): declarative packs from the pluginManager    */
/* registry. A plugin is information VersoPad reads — plugins can't  */
/* run code yet, and this section never installs, fetches, or runs   */
/* anything. It lists what is already installed, shows each pack's   */
/* plain-language capability disclosure, and saves the writer's      */
/* on/off choice back through the manager (local state mirrors the   */
/* registry so the list re-renders; the manager re-validates every   */
/* record on load, so a tampered pack shows as blocked, never on).   */
/* ------------------------------------------------------------------ */

const PLUGIN_KIND_LABELS: Record<PluginKind, string> = {
  "genre-pack": "Genre pack",
  "prompt-deck": "Prompt deck",
  "lens-bundle": "Writing lenses",
  lexicon: "Word list",
  "analysis-view": "Analysis view",
  exporter: "Exporter",
};

const PLUGIN_WORKSPACE_LABELS: Record<PluginWorkspace, string> = {
  song: "songs",
  poem: "poems",
  novel: "novels",
  screenplay: "screenplays",
  journal: "journals",
  general: "general writing",
};

function PluginCard({
  plugin,
  expanded,
  onToggleExpanded,
  onSetEnabled,
}: {
  plugin: InstalledPlugin;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSetEnabled: (next: boolean) => void;
}) {
  const domId = plugin.id.replace(/[^a-z0-9-]+/gi, "-");
  const summaryId = `vp-plugin-summary-${domId}`;
  const disclosureId = `vp-plugin-disclosure-${domId}`;
  const blocked = plugin.status === "quarantined";
  const manifest = plugin.manifest;
  const disclosure = plugin.disclosure;
  const asksToReadText =
    disclosure?.sensitiveCapabilities.includes("read:text") ?? false;
  const meta = manifest
    ? [
        PLUGIN_KIND_LABELS[manifest.kind],
        `Version ${manifest.version}`,
        `by ${manifest.author}`,
      ].join(" · ")
    : null;

  return (
    <article
      className="vp-settings__plugin"
      aria-labelledby={`vp-plugin-title-${domId}`}
    >
      <div className="vp-settings__row">
        <span className="vp-settings__row-text">
          <span
            className="vp-settings__row-label"
            id={`vp-plugin-title-${domId}`}
          >
            {plugin.title}
          </span>
          <span className="vp-settings__row-hint" id={summaryId}>
            {manifest
              ? manifest.summary
              : "VersoPad could not check this plugin, so it stays off."}
          </span>
        </span>
        {/* State in words, so it never rests on checkbox ink alone. */}
        <span
          className="vp-settings__state"
          data-on={plugin.enabled && !blocked}
          aria-hidden={true}
        >
          {blocked ? "Blocked" : plugin.enabled ? "On" : "Off"}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={plugin.enabled}
          aria-label={`Use the ${plugin.title} plugin`}
          aria-describedby={summaryId}
          disabled={blocked}
          className="vp-settings__switch"
          onClick={() => onSetEnabled(!plugin.enabled)}
        />
      </div>

      {meta ? <p className="vp-settings__explanation">{meta}</p> : null}
      {manifest ? (
        <p className="vp-settings__explanation">
          For{" "}
          {manifest.workspaces
            .map((workspace) => PLUGIN_WORKSPACE_LABELS[workspace])
            .join(", ")}
          . License: {plugin.licenseLabel ?? manifest.license}.
        </p>
      ) : null}

      {asksToReadText ? (
        <p className="vp-settings__plugin-note">
          Please note: this plugin asks to read the text of the document
          you have open.
        </p>
      ) : null}

      {plugin.autoDisabled ? (
        <p className="vp-settings__status">
          VersoPad turned this plugin off after it caused problems{" "}
          {plugin.sessionErrorCount} times. You can turn it back on above.
        </p>
      ) : null}

      {blocked ? (
        <div className="vp-settings__stack">
          <p className="vp-settings__plugin-note">
            Blocked for safety — this plugin cannot be turned on.
          </p>
          {plugin.quarantineIssues.map((issue, issueIndex) => (
            <p key={`${issue.code}-${issueIndex}`} className="vp-settings__explanation">
              {issue.message}
            </p>
          ))}
        </div>
      ) : disclosure ? (
        <>
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={disclosureId}
            className="vp-btn vp-btn--ghost vp-settings__action-ghost"
            onClick={onToggleExpanded}
          >
            {expanded
              ? "Hide what this plugin can and cannot do"
              : "See what this plugin can and cannot do"}
          </button>
          {expanded ? (
            <div id={disclosureId} className="vp-settings__stack">
              <div>
                <p className="vp-settings__label">What it can do</p>
                {disclosure.can.length > 0 ? (
                  <ul className="vp-settings__plugin-list-lines">
                    {disclosure.can.map((line) => (
                      <li key={line} className="vp-settings__explanation">
                        {line}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="vp-settings__explanation">
                    It asks for no access to your writing at all.
                  </p>
                )}
              </div>
              <div>
                <p className="vp-settings__label">What it can never do</p>
                <ul className="vp-settings__plugin-list-lines">
                  {disclosure.cannot.map((line) => (
                    <li key={line} className="vp-settings__explanation">
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="vp-settings__explanation">
                You saw this same list when the plugin was installed.
                Turning the plugin off stops VersoPad using it.
              </p>
            </div>
          ) : null}
        </>
      ) : null}
    </article>
  );
}

function PluginsGroup({ index }: { index: number }) {
  // One manager for the life of this sheet-open; the group only mounts
  // while Settings is open, so the list is re-read from the registry
  // (and re-validated) on every visit.
  const [manager] = useState(() => createPluginManager());
  const [plugins, setPlugins] = useState<InstalledPlugin[]>(() =>
    manager.list(),
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const setEnabled = (plugin: InstalledPlugin, next: boolean) => {
    try {
      const updated = manager.setEnabled(plugin.id, next);
      setPlugins((current) =>
        current.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
      setNotice(
        next
          ? `${updated.title} is on. Your choice is saved on this phone; nothing runs — plugins can't run code yet.`
          : `${updated.title} is off. VersoPad will not use it.`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "That change could not be saved. Try again.",
      );
      // Re-read the registry so the switch never shows a state that
      // was not actually saved.
      setPlugins(manager.list());
    }
  };

  const onCount = plugins.filter((plugin) => plugin.enabled).length;

  return (
    <Group
      id="vp-settings-plugins-heading"
      kicker="Keep"
      heading="Plugins"
      explanation="Extra packs, like word lists, prompt decks, or export styles. Plugins can't run code yet — a plugin is only information that VersoPad itself reads, so it cannot reach the internet, open your files, or work in the background."
      index={index}
    >
      {plugins.length === 0 ? (
        <>
          <p className="vp-settings__explanation">{PLUGIN_MANAGER_EMPTY_MESSAGE}</p>
          <p className="vp-settings__explanation">
            There is no plugin store in VersoPad yet, and you do not need
            one to write. If a plugin is ever installed, it will be listed
            here with exactly what it can and cannot do, and you can turn
            it off here at any time.
          </p>
        </>
      ) : (
        <>
          <p className="vp-settings__explanation">
            {plugins.length === 1
              ? "1 plugin installed"
              : `${plugins.length} plugins installed`}
            {", "}
            {onCount} on. Turning a plugin on or off saves your choice on
            this phone. Nothing runs when you flip the switch — plugins
            can't run code yet.
          </p>
          <div className="vp-settings__plugin-list">
            {plugins.map((plugin) => (
              <PluginCard
                key={plugin.id}
                plugin={plugin}
                expanded={expandedId === plugin.id}
                onToggleExpanded={() =>
                  setExpandedId((current) =>
                    current === plugin.id ? null : plugin.id,
                  )
                }
                onSetEnabled={(next) => setEnabled(plugin, next)}
              />
            ))}
          </div>
        </>
      )}
      {notice ? (
        <p role="status" aria-live="polite" className="vp-settings__status">
          {notice}
        </p>
      ) : null}
    </Group>
  );
}

export function SettingsPanel({
  open,
  settings,
  onChange,
  onClose,
  onOpenHelp,
  osReducedMotion,
}: SettingsPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [resetDone, setResetDone] = useState(false);
  const [a11y, setA11y] = useState<A11ySettings>(loadA11ySettings);
  useDialogFocusTrap({
    active: open,
    containerRef: sheetRef,
    onEscape: onClose,
    initialFocusRef: closeRef,
  });

  // Resume where the writer left off; a stale "reset" note from a
  // previous visit must not greet them on reopen.
  useEffect(() => {
    if (!open) return;
    setResetDone(false);
    if (scrollRef.current) scrollRef.current.scrollTop = savedScrollTop;
  }, [open]);

  // Apply accessibility choices on open, on every change, and when
  // the base theme changes underneath them (contrast/rhyme palettes
  // resolve against it). Applying is idempotent.
  useEffect(() => {
    if (open) applyA11y(a11y, settings.theme);
  }, [open, a11y, settings.theme]);

  if (!open) return null;

  const osMotion = osReducedMotion ?? readEnvironment().osReducedMotion;
  const fontPx = Math.round(settings.editorFontSizeRem * 16);
  const change = (patch: Partial<VersoSettings>) => {
    setResetDone(false);
    onChange(patch);
  };
  // Accessibility patch: normalize + persist here; the effect above
  // applies it. A movement change also updates the older
  // reducedMotion setting so the Movement switch stays in sync.
  const changeA11y = (patch: Partial<A11ySettings>) => {
    setResetDone(false);
    const next = mergeA11ySettings(a11y, patch);
    setA11y(next);
    persistA11ySettings(next);
    if (patch.motion !== undefined) {
      onChange({ reducedMotion: patch.motion === "reduced" });
    }
  };
  const a11ySummary = describeA11ySettings(
    a11y,
    readA11yEnvironment(settings.theme),
  ).join("; ");

  return (
    <div className="vp-sheet-backdrop" onClick={onClose}>
      <section
        ref={sheetRef}
        className="vp-sheet vp-settings-cover"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vp-settings-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="vp-sheet__grab" aria-hidden={true} />
        <header className="vp-sheet__header">
          <h2 className="vp-sheet__title" id="vp-settings-title">
            <SettingsIcon size={20} /> Settings
          </h2>
          <span className="vp-sheet__subtitle">
            Changes save on this phone and apply right away.
          </span>
          <button
            type="button"
            ref={closeRef}
            className="vp-icon-btn vp-settings__close"
            onClick={onClose}
            aria-label="Close settings"
          >
            <CloseIcon />
            Close
          </button>
        </header>

        <div
          className="vp-sheet__scroll"
          ref={scrollRef}
          onScroll={(event) => {
            savedScrollTop = event.currentTarget.scrollTop;
          }}
        >
          <div className="vp-settings__cover-motif" aria-hidden={true}>
            <span />
            <span />
            <span />
          </div>
          <Group
            id="vp-settings-look-heading"
            kicker="Ink"
            heading="How it looks"
            explanation="Pick the colors VersoPad uses. Your writing does not change."
            index={0}
          >
            <p className="vp-settings__label">Color theme</p>
            <div
              className="vp-settings__themes"
              role="radiogroup"
              aria-label="Color theme"
            >
              {THEME_OPTIONS.map((option, optionIndex) => {
                const selected = settings.theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className="vp-settings__theme vp-anim-pop-in"
                    style={{ "--vp-i": optionIndex } as CSSProperties}
                    onClick={() => change({ theme: option.value })}
                  >
                    {option.mini === "split" ? (
                      <span className="vp-settings__mini-split">
                        <MiniPage theme="graphite" />
                        <MiniPage theme="paper" />
                      </span>
                    ) : (
                      <MiniPage theme={option.mini} />
                    )}
                    <span className="vp-settings__theme-foot">
                      <span className="vp-settings__theme-name">
                        {option.label}
                      </span>
                      <span
                        className="vp-settings__stamp"
                        data-selected={selected}
                      >
                        {selected ? (<><CheckIcon size={12} /> Selected</>) : "Tap to use"}
                      </span>
                    </span>
                    {/* The note stays for assistive tech; the mini
                        page does the describing visually. */}
                    <span className="vp-settings__sr-only">
                      {option.note}
                    </span>
                  </button>
                );
              })}
            </div>
          </Group>

          <Group
            id="vp-settings-page-heading"
            kicker="Page"
            heading="Your writing page"
            explanation="How big your words are, and how much room lines get."
            index={1}
          >
            <SliderRow
              id="vp-settings-font-size"
              label="Writing text size"
              hint="How big your words are while you write."
              value={settings.editorFontSizeRem}
              valueText={`${fontPx}px`}
              spokenValueText={`${fontPx} pixels`}
              range={FONT_SIZE_RANGE}
              decreaseLabel="Make writing text smaller"
              increaseLabel="Make writing text bigger"
              minLabel="Small"
              maxLabel="Large"
              onValue={(next) => change({ editorFontSizeRem: next })}
            />
            <SliderRow
              id="vp-settings-line-height"
              label="Line spacing"
              hint="Space between lines. More space is easier to track."
              value={settings.editorLineHeight}
              valueText={`${settings.editorLineHeight.toFixed(2)}×`}
              spokenValueText={`${settings.editorLineHeight.toFixed(2)} times the text size`}
              range={LINE_HEIGHT_RANGE}
              decreaseLabel="Bring lines closer together"
              increaseLabel="Add more space between lines"
              minLabel="Tight"
              maxLabel="Roomy"
              onValue={(next) => change({ editorLineHeight: next })}
            />
            <p className="vp-settings__explanation">
              Preview — this is how your page will look. The faded line
              shows the dimming helper below.
            </p>
            <div
              className="vp-settings__preview vp-verse-texture"
              aria-label="Preview of your writing page"
            >
              <p>
                The hook lands where the{" "}
                <span className="vp-rhyme vp-rhyme--0 vp-rhyme-in">light</span> is, and
                the verse keeps its{" "}
                <span className="vp-rhyme vp-rhyme--0 vp-rhyme-in" style={{ "--vp-i": 1 } as CSSProperties}>flight</span>.
              </p>
              <p className="vp-settings__preview-dimmed">
                Other sections wait in the dim until you reach them.
              </p>
            </div>
          </Group>

          <Group
            id="vp-settings-helpers-heading"
            kicker="Margin"
            heading="Writing helpers"
            explanation="Tools that point things out while you write. Turn either off any time."
            index={2}
          >
            <SwitchRow
              label="Dim other sections"
              hint="Fades sections you are not writing in, so the current one stands out."
              checked={settings.focusDimming}
              onToggle={(next) => change({ focusDimming: next })}
            />
            <SwitchRow
              label="Color rhyming words"
              hint="Gives words that rhyme the same color at the end of lines."
              checked={settings.rhymeHighlights}
              onToggle={(next) => change({ rhymeHighlights: next })}
            />
          </Group>

          <Group
            id="vp-settings-movement-heading"
            kicker="Movement"
            heading="Movement"
            explanation="How much sheets and buttons move around the screen."
            index={3}
          >
            <SwitchRow
              label="Use less movement"
              hint={
                osMotion
                  ? "Your phone already asks for less movement, so this stays on."
                  : "Calms sliding sheets, fades, and pulses across the app."
              }
              checked={settings.reducedMotion || osMotion}
              disabled={osMotion}
              onToggle={(next) => {
                change({ reducedMotion: next });
                // Keep the Accessibility movement choice in sync.
                const synced = mergeA11ySettings(a11y, {
                  motion: next ? "reduced" : "system",
                });
                setA11y(synced);
                persistA11ySettings(synced);
              }}
            />
          </Group>

          <Group
            id="vp-settings-accessibility-heading"
            kicker="Access"
            heading="Accessibility"
            explanation="Make VersoPad easier to see, read, and use. These choices save on this phone and apply right away."
            index={4}
          >
            <SliderRow
              id="vp-settings-text-size"
              label="Text size everywhere"
              hint="Makes the words in menus, buttons, and lists bigger, up to double size. Your writing page size is set above."
              value={a11y.fontScale}
              valueText={`${fontScalePercent(a11y.fontScale)}%`}
              spokenValueText={`${fontScalePercent(a11y.fontScale)} percent`}
              range={FONT_SCALE_RANGE}
              decreaseLabel="Make all text smaller"
              increaseLabel="Make all text bigger"
              minLabel="100%"
              maxLabel="200%"
              onValue={(next) => changeA11y({ fontScale: next })}
            />
            <OptionList
              label="Contrast"
              hint={
                settings.theme === "contrast"
                  ? "How strongly words stand out from the background. The high contrast theme above is already on, so words stay at their strongest either way."
                  : "How strongly words stand out from the background."
              }
              options={CONTRAST_OPTIONS}
              value={a11y.contrast}
              onSelect={(next) => changeA11y({ contrast: next })}
            />
            <OptionList
              label="Movement amount"
              hint={
                osMotion
                  ? "Your phone already asks for less movement, so movement stays reduced whatever you pick here."
                  : "How much sheets and buttons move around the screen. This is the same choice as “Use less movement” above."
              }
              options={MOTION_OPTIONS}
              value={a11y.motion}
              onSelect={(next) => changeA11y({ motion: next })}
            />
            <SwitchRow
              label="Vibration feedback"
              hint="Small buzzes when you tap or finish something. The on-screen signs still show either way."
              checked={a11y.hapticsEnabled}
              onToggle={(next) => changeA11y({ hapticsEnabled: next })}
            />
            <OptionList
              label="Rhyme colors"
              hint="Colors for rhyming words. Patterns and letters always mark rhymes too, so color is never the only clue."
              options={RHYME_COLOR_OPTIONS}
              value={a11y.rhymeColorMode}
              onSelect={(next) => changeA11y({ rhymeColorMode: next })}
            />
            <p role="status" aria-live="polite" className="vp-settings__status">
              Right now: {a11ySummary}.
            </p>
          </Group>

          <PluginsGroup index={5} />

          <Group
            id="vp-settings-help-heading"
            kicker="About"
            heading="Help and starting over"
            explanation="Read the short guide again, or put every setting back how VersoPad started."
            index={6}
          >
            <div className="vp-settings__actions">
              {onOpenHelp ? (
                <button type="button" className="vp-btn" onClick={onOpenHelp}>
                  Open help guide
                </button>
              ) : null}
              <button
                type="button"
                className="vp-btn vp-btn--ghost vp-settings__action-ghost"
                onClick={() => {
                  onChange({
                    theme: DEFAULT_SETTINGS.theme,
                    editorFontSizeRem: DEFAULT_SETTINGS.editorFontSizeRem,
                    editorLineHeight: DEFAULT_SETTINGS.editorLineHeight,
                    focusDimming: DEFAULT_SETTINGS.focusDimming,
                    rhymeHighlights: DEFAULT_SETTINGS.rhymeHighlights,
                    reducedMotion: DEFAULT_SETTINGS.reducedMotion,
                  });
                  const resetA11y = { ...DEFAULT_A11Y_SETTINGS };
                  setA11y(resetA11y);
                  persistA11ySettings(resetA11y);
                  setResetDone(true);
                }}
              >
                Reset all settings
              </button>
            </div>
            <p className="vp-settings__explanation">
              Resetting only changes settings, including the
              accessibility choices above. Your writing is never
              touched, and plugins keep their on/off choice.
            </p>
            {resetDone ? (
              <p
                role="status"
                aria-live="polite"
                className="vp-settings__status"
              >
                Done — every setting is back to how VersoPad started.
              </p>
            ) : null}
          </Group>
        </div>
      </section>
    </div>
  );
}
