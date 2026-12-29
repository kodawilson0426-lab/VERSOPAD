/*
 * Settings sheet (lane G8). Every control here is wired to a real
 * setting in src/settings.ts — no decorative toggles. The panel is
 * controlled: the coordinator owns the store, passes the current value
 * and an onChange patch callback, and applies settings to <html> via
 * applySettings (see docs/lanes/G8-settings-release.md for the contract).
 *
 * Accessibility: dialog semantics, labelled controls, radio group for
 * theme, switch role for toggles, >=44px targets, shared focus trap +
 * restore (panelUi useDialogFocusTrap), Escape consumed by the sheet
 * only, focus lands on the close button when opened.
 */

import { useRef, useState } from "react";
import { useDialogFocusTrap } from "../creative/panelUi";
import { CloseIcon } from "../icons";
import {
  DEFAULT_SETTINGS,
  FONT_SIZE_RANGE,
  LINE_HEIGHT_RANGE,
  readEnvironment,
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
  swatch: string;
  swatchAccent: string;
}> = [
  {
    value: "system",
    label: "System",
    note: "Follows your phone",
    swatch: "linear-gradient(135deg, #101114 50%, #fbf9f4 50%)",
    swatchAccent: "#e8b34b",
  },
  {
    value: "graphite",
    label: "Graphite",
    note: "Dark, amber stage light",
    swatch: "#101114",
    swatchAccent: "#e8b34b",
  },
  {
    value: "paper",
    label: "Paper",
    note: "Light lyric sheet",
    swatch: "#fbf9f4",
    swatchAccent: "#855c0c",
  },
  {
    value: "contrast",
    label: "High contrast",
    note: "Black, white, bright amber",
    swatch: "#000000",
    swatchAccent: "#ffd23f",
  },
];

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
        <span className="vp-settings__row-label">
          {label}
        </span>
        <span className="vp-settings__row-hint" id={hintId}>{hint}</span>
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
  const [resetDone, setResetDone] = useState(false);
  useDialogFocusTrap({
    active: open,
    containerRef: sheetRef,
    onEscape: onClose,
    initialFocusRef: closeRef,
  });

  if (!open) return null;

  const osMotion = osReducedMotion ?? readEnvironment().osReducedMotion;
  const fontPx = Math.round(settings.editorFontSizeRem * 16);

  return (
    <div className="vp-sheet-backdrop" onClick={onClose}>
      <section
        ref={sheetRef}
        className="vp-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vp-settings-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="vp-sheet__grab" aria-hidden={true} />
        <header className="vp-sheet__header">
          <h2 className="vp-sheet__title" id="vp-settings-title">
            Settings
          </h2>
          <span className="vp-sheet__subtitle">
            Saved on this device, applied right away
          </span>
          <button
            type="button"
            ref={closeRef}
            className="vp-icon-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="vp-sheet__scroll">
          <div className="vp-settings__group vp-anim-rise-in" style={{ "--vp-i": 0 } as React.CSSProperties}>
            <p className="vp-settings__legend" id="vp-settings-theme-legend">
              Theme
            </p>
            <div
              className="vp-settings__themes"
              role="radiogroup"
              aria-labelledby="vp-settings-theme-legend"
            >
              {THEME_OPTIONS.map((option, optionIndex) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={settings.theme === option.value}
                  className="vp-settings__theme vp-anim-pop-in"
                  style={{ "--vp-i": optionIndex } as React.CSSProperties}
                  onClick={() => onChange({ theme: option.value })}
                >
                  <span
                    className="vp-settings__swatch"
                    aria-hidden={true}
                    style={
                      {
                        background: option.swatch,
                        "--vp-swatch-accent": option.swatchAccent,
                      } as React.CSSProperties
                    }
                  />
                  <span>
                    {option.label}
                    <span className="vp-settings__theme-note">
                      {option.note}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="vp-settings__group vp-anim-rise-in" style={{ "--vp-i": 1 } as React.CSSProperties}>
            <p className="vp-settings__legend">Writing surface</p>
            <div className="vp-settings__slider">
              <label
                className="vp-settings__row-text"
                htmlFor="vp-settings-font-size"
              >
                <span className="vp-settings__row-label">Text size</span>
                <span className="vp-settings__row-hint">
                  Size of your writing in the editor
                </span>
              </label>
              <input
                id="vp-settings-font-size"
                type="range"
                min={FONT_SIZE_RANGE.min}
                max={FONT_SIZE_RANGE.max}
                step={FONT_SIZE_RANGE.step}
                value={settings.editorFontSizeRem}
                aria-valuetext={`${fontPx} pixels`}
                onChange={(event) =>
                  onChange({ editorFontSizeRem: Number(event.target.value) })
                }
              />
              <span className="vp-settings__value" aria-hidden={true}>
                {fontPx}px
              </span>
            </div>
            <div className="vp-settings__slider">
              <label
                className="vp-settings__row-text"
                htmlFor="vp-settings-line-height"
              >
                <span className="vp-settings__row-label">Line spacing</span>
                <span className="vp-settings__row-hint">
                  Room between lines on the page
                </span>
              </label>
              <input
                id="vp-settings-line-height"
                type="range"
                min={LINE_HEIGHT_RANGE.min}
                max={LINE_HEIGHT_RANGE.max}
                step={LINE_HEIGHT_RANGE.step}
                value={settings.editorLineHeight}
                aria-valuetext={`${settings.editorLineHeight.toFixed(2)} times text size`}
                onChange={(event) =>
                  onChange({ editorLineHeight: Number(event.target.value) })
                }
              />
              <span className="vp-settings__value" aria-hidden={true}>
                {settings.editorLineHeight.toFixed(2)}×
              </span>
            </div>
            <div className="vp-settings__preview vp-verse-texture">
              <p>
                The hook lands where the{" "}
                <span className="vp-rhyme vp-rhyme--0 vp-rhyme-in">light</span> is, and
                the verse keeps its{" "}
                <span className="vp-rhyme vp-rhyme--0 vp-rhyme-in" style={{ "--vp-i": 1 } as React.CSSProperties}>flight</span>.
              </p>
              <p className="vp-settings__preview-dimmed">
                Other sections wait in the dim until you reach them.
              </p>
            </div>
          </div>

          <div className="vp-settings__group vp-anim-rise-in" style={{ "--vp-i": 2 } as React.CSSProperties}>
            <p className="vp-settings__legend">Focus and highlights</p>
            <SwitchRow
              label="Focus dimming"
              hint="Stage light: sections away from your cursor fade back"
              checked={settings.focusDimming}
              onToggle={(next) => onChange({ focusDimming: next })}
            />
            <SwitchRow
              label="Rhyme highlights"
              hint="Color end words that rhyme, grouped by family"
              checked={settings.rhymeHighlights}
              onToggle={(next) => onChange({ rhymeHighlights: next })}
            />
          </div>

          <div className="vp-settings__group vp-anim-rise-in" style={{ "--vp-i": 3 } as React.CSSProperties}>
            <p className="vp-settings__legend">Motion</p>
            <SwitchRow
              label="Reduce motion"
              hint={
                osMotion
                  ? "Your phone already asks for reduced motion — VersoPad follows it either way"
                  : "Calm sheets, fades, and pulses across the app"
              }
              checked={settings.reducedMotion || osMotion}
              disabled={osMotion}
              onToggle={(next) => onChange({ reducedMotion: next })}
            />
          </div>

          <div className="vp-settings__actions">
            {onOpenHelp ? (
              <button type="button" className="vp-btn" onClick={onOpenHelp}>
                Help and first-run guide
              </button>
            ) : null}
            <button
              type="button"
              className="vp-btn vp-btn--ghost"
              onClick={() => {
                setResetDone(true);
                onChange({
                  theme: DEFAULT_SETTINGS.theme,
                  editorFontSizeRem: DEFAULT_SETTINGS.editorFontSizeRem,
                  editorLineHeight: DEFAULT_SETTINGS.editorLineHeight,
                  focusDimming: DEFAULT_SETTINGS.focusDimming,
                  rhymeHighlights: DEFAULT_SETTINGS.rhymeHighlights,
                  reducedMotion: DEFAULT_SETTINGS.reducedMotion,
                });
              }}
            >
              Reset to defaults
            </button>
          </div>
          {resetDone ? (
            <p role="status" aria-live="polite" className="vp-sheet__subtitle">
              Settings reset to defaults.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
