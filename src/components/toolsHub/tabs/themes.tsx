/* ToolsHub binder tab: themes (family: keep). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { THEME_CATALOG, VARIANT_CATALOG, variantTokens } from "../../../design/themes";
import type { ThemeName, VariantName } from "../../../design/themes";
import { getSharedSettingsStore, readEnvironment, resolveTheme, useVersoSettings } from "../../../settings";
import type { ThemePreference } from "../../../settings";
import { useState } from "react";
import type { JSX } from "react";
import { SectionHeading } from "../shared";

/* ------------------------------------------------------------------ */
/* Themes (wave 9, design themes catalog)                              */
/* ------------------------------------------------------------------ */

/**
 * Theme = palette, from THEME_CATALOG (src/design/themes.ts), whose
 * swatches derive from the contrast-audited tokens. Picking one
 * writes the shared settings store, which the app shell applies to
 * <html> immediately, so the change is real and persists. Variant =
 * surface behavior (stage / studio / paper); no settings field
 * consumes variants yet, so they are previewed inside this section
 * only, using the catalog's own variantTokens(), and labeled as a
 * preview rather than applied app-wide.
 */

const SWATCH_LABELS: readonly {
  key: "bg" | "surface" | "raised" | "accent" | "text";
  name: string;
}[] = [
  { key: "bg", name: "Background" },
  { key: "surface", name: "Surface" },
  { key: "raised", name: "Raised surface" },
  { key: "accent", name: "Accent" },
  { key: "text", name: "Text" },
];

const VARIANT_DETAIL_LABELS = {
  dimming: {
    strong: "Strong focus dimming: one section lit, the rest quiet",
    gentle: "Gentle focus dimming: other sections stay readable",
    off: "No focus dimming: the whole sheet stays even",
  },
  rhyme: {
    strong: "Rhyme marks glow strongly",
    standard: "Rhyme marks at standard strength",
    subtle: "Rhyme marks kept subtle",
  },
} as const;

function ThemesCatalog(): JSX.Element {
  const settings = useVersoSettings();
  const [status, setStatus] = useState("");
  const [variant, setVariant] = useState<VariantName>("studio");
  const resolved: ThemeName = resolveTheme(
    settings.theme,
    readEnvironment().osDark,
  );
  const resolvedIdentity =
    THEME_CATALOG.find((theme) => theme.id === resolved) ?? THEME_CATALOG[0];
  const previewVariant =
    VARIANT_CATALOG.find((entry) => entry.id === variant) ?? VARIANT_CATALOG[1];
  const previewTokens = variantTokens(previewVariant.id, resolved);

  const chooseTheme = (preference: ThemePreference, label: string) => {
    getSharedSettingsStore().update({ theme: preference });
    setStatus(
      preference === "system"
        ? "Theme now follows your device. It changes with the device's light or dark setting."
        : `Theme set to ${label}. It applies across VersoPad right away and is saved on this device.`,
    );
  };

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="App theme"
        explanation={
          `In use now: ${resolvedIdentity.label} (${resolvedIdentity.identityName}). ` +
          "Picking a theme below changes the whole app and is saved; " +
          "following your device lets the device's light or dark setting decide."
        }
      />
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      <ul className="vp-tools-list">
        <li
          className={
            settings.theme === "system"
              ? "vp-tools-card vp-tools-selected"
              : "vp-tools-card"
          }
        >
          <div className="vp-tools-card__head">
            <div className="vp-tools-row__main">
              <span className="vp-tools-row__name">Follow my device</span>
              <span className="vp-tools-row__text">
                {settings.theme === "system"
                  ? `Chosen now · showing ${resolvedIdentity.label} (${resolvedIdentity.identityName})`
                  : `Would show ${resolvedIdentity.label} on this device right now`}
              </span>
            </div>
          </div>
          <p className="vp-tools-card__text">
            Dark device setting gives Graphite; light gives Paper.
            High contrast is always a deliberate pick below.
          </p>
          <button
            type="button"
            className="vp-tools-button"
            aria-pressed={settings.theme === "system"}
            disabled={settings.theme === "system"}
            onClick={() => chooseTheme("system", "Follow my device")}
          >
            {settings.theme === "system"
              ? "Following your device"
              : "Follow my device"}
          </button>
        </li>
        {THEME_CATALOG.map((theme) => {
          const chosen = settings.theme === theme.id;
          const inUse = resolved === theme.id;
          const pairedVariant = VARIANT_CATALOG.find(
            (entry) => entry.id === theme.recommendedVariant,
          );
          return (
            <li
              key={theme.id}
              className={
                chosen ? "vp-tools-card vp-tools-selected" : "vp-tools-card"
              }
            >
              <div className="vp-tools-card__head">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {theme.label} — {theme.identityName}
                  </span>
                  <span className="vp-tools-row__text">
                    {theme.note} · {theme.colorScheme} theme
                    {chosen ? " · chosen by you" : ""}
                    {inUse && !chosen ? " · in use now via your device" : ""}
                    {inUse && chosen ? " · in use now" : ""}
                  </span>
                </div>
              </div>
              <p className="vp-tools-card__text">{theme.explanation}</p>
              <p className="vp-tools-card__text">
                <strong>Best for:</strong> {theme.bestFor}
              </p>
              <div
                className="vp-tools-swatches"
                role="img"
                aria-label={`${theme.identityName} colors: ${SWATCH_LABELS.map(
                  (swatch) => `${swatch.name} ${theme.swatches[swatch.key]}`,
                ).join(", ")}`}
              >
                {SWATCH_LABELS.map((swatch) => (
                  <span key={swatch.key} className="vp-tools-swatch">
                    <span
                      className="vp-tools-swatch__chip"
                      style={{ background: theme.swatches[swatch.key] }}
                      aria-hidden={true}
                    />
                    <span className="vp-tools-swatch__name">{swatch.name}</span>
                  </span>
                ))}
              </div>
              {pairedVariant && (
                <p className="vp-tools-note">
                  Pairs naturally with the {pairedVariant.label} behavior
                  previewed below. A suggestion, not a lock.
                </p>
              )}
              <button
                type="button"
                className="vp-tools-button"
                aria-pressed={chosen}
                disabled={chosen}
                aria-label={`Use the ${theme.label} theme, ${theme.identityName}`}
                onClick={() =>
                  chooseTheme(theme.id, `${theme.label} (${theme.identityName})`)
                }
              >
                {chosen ? `${theme.label} theme in use` : `Use ${theme.label} theme`}
              </button>
            </li>
          );
        })}
      </ul>

      <SectionHeading
        title="Writing-surface behavior (preview)"
        explanation="Stage, Studio, and Paper describe how the surface behaves — dimming, chrome, glow, type size. They are not applied across the app yet, so this is an honest preview inside this section only; your theme choice above is what changes VersoPad today."
      />
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-variant-label">
          Behavior to preview
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-variant-label">
          {VARIANT_CATALOG.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={variant === entry.id}
              onClick={() => setVariant(entry.id)}
            >
              <span className="vp-tools-choice__name">{entry.label}</span>
              <span className="vp-tools-choice__text">{entry.explanation}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="vp-tools-card">
        <h4 className="vp-tools-card__title">
          {previewVariant.label} preview on {resolvedIdentity.identityName}
        </h4>
        <p className="vp-tools-card__text">
          <strong>Best for:</strong> {previewVariant.bestFor}
        </p>
        <ul className="vp-tools-steps">
          <li>{VARIANT_DETAIL_LABELS.dimming[previewVariant.focusDimming]}</li>
          <li>
            {previewVariant.chromeAutoHide
              ? "Toolbars fade away while writing"
              : "Toolbars stay in reach while writing"}
          </li>
          <li>
            {previewVariant.ambientLight
              ? "A warm pool of light behind the writing"
              : "No ambient glow; a flat sheet"}
          </li>
          <li>{VARIANT_DETAIL_LABELS.rhyme[previewVariant.rhymeEmphasis]}</li>
        </ul>
        <div
          className="vp-tools-preview"
          role="img"
          aria-label={`Preview of the ${previewVariant.label} behavior: the middle line is lit and the lines around it are ${
            previewVariant.focusDimming === "off" ? "evenly lit" : "dimmed"
          }.`}
          style={{
            fontSize: previewTokens["--vp-editor-font-size"],
            lineHeight: previewTokens["--vp-editor-line-height"],
            maxWidth: previewTokens["--vp-editor-max-width"],
          }}
        >
          <p
            className="vp-tools-preview__line"
            style={{ opacity: Number(previewTokens["--vp-focus-dim-opacity"]) }}
            aria-hidden={true}
          >
            The line before, resting.
          </p>
          <p className="vp-tools-preview__line" aria-hidden={true}>
            The line you are writing now.
          </p>
          <p
            className="vp-tools-preview__line"
            style={{ opacity: Number(previewTokens["--vp-focus-dim-opacity"]) }}
            aria-hidden={true}
          >
            The line still to come.
          </p>
        </div>
        <p className="vp-tools-note">
          Preview only: nothing outside this box changed. When behavior
          variants are wired into settings, this is the choice that
          will apply.
        </p>
      </div>
    </div>
  );
}

/** Binder panel: the themes tab, mounted only when visited. */
const ThemesPanel = memo(function ThemesPanel(_props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--keep">
      <ThemesCatalog />
    </div>
  );
});
export default ThemesPanel;
