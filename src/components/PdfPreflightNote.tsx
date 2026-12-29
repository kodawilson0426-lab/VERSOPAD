// VersoPad PDF preflight margin note (plan §4.4) — presentational.
//
// The coordinator runs pdfPreflight (src/export/pdf.ts) over the text
// that will print and, when it is not ok, shows this note in the
// export sheet: exact unprintable characters with counts and a
// find-it example, plus the writer's acts — export anyway (they
// become "?"), or switch to DOCX / EPUB, which keep every character.
// Renders nothing when the result is ok, so it can sit unconditionally
// in the sheet. Styling is self-contained inline pad material
// (margin rule, warn stamp, mono tallies) on the --vp-* tokens, so
// no stylesheet wiring is needed wherever the sheet mounts it.

import type { CSSProperties } from "react";
import type { PdfPreflightResult, PdfUnsupportedChar } from "../export/pdf";

export interface PdfPreflightNoteProps {
  /** Result of pdfPreflight over the text that will print. */
  result: PdfPreflightResult;
  /** Export the PDF anyway; unprintable characters become "?". */
  onExportAnyway?: () => void;
  /** Switch the export to DOCX, which keeps every character. */
  onUseDocx?: () => void;
  /** Switch the export to EPUB, which keeps every character. */
  onUseEpub?: () => void;
  /** Distinct characters listed before "+N more" (default 8). */
  maxListed?: number;
  className?: string;
}

const noteStyle: CSSProperties = {
  boxSizing: "border-box",
  maxWidth: "100%",
  padding: "12px 14px 12px 16px",
  border: "1px solid var(--vp-pad-seam)",
  borderLeft: "3px solid var(--vp-color-warn)",
  borderRadius: "var(--vp-pad-radius-card, 8px)",
  background: "var(--vp-pad-surface-page, transparent)",
  color: "var(--vp-color-text, inherit)",
  fontFamily: "var(--vp-font-ui, system-ui, sans-serif)",
};

const stampStyle: CSSProperties = {
  display: "inline-block",
  padding: "1px 6px",
  border: "1px solid var(--vp-color-warn)",
  borderRadius: "var(--vp-pad-radius-stamp, 3px)",
  background: "var(--vp-color-warn-soft, rgba(240,163,94,0.14))",
  color: "var(--vp-color-warn)",
  fontFamily: "var(--vp-font-mono, ui-monospace, monospace)",
  fontSize: "var(--vp-text-xs, 0.75rem)",
  fontWeight: 700,
  letterSpacing: "var(--vp-pad-tracking-instrument, 0.08em)",
  textTransform: "uppercase",
  transform: "rotate(-1deg)",
};

const headlineStyle: CSSProperties = {
  margin: "8px 0 0",
  fontSize: "var(--vp-text-base, 1rem)",
  fontWeight: 650,
  lineHeight: 1.35,
};

const bodyStyle: CSSProperties = {
  margin: "4px 0 0",
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.45,
  color: "var(--vp-pad-ink-quiet, inherit)",
};

const listStyle: CSSProperties = {
  margin: "10px 0 0",
  padding: 0,
  listStyle: "none",
  display: "grid",
  gap: "6px",
};

const rowStyle: CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  flexWrap: "wrap",
  gap: "4px 10px",
  minWidth: 0,
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.4,
};

const glyphStyle: CSSProperties = {
  flex: "0 0 auto",
  minWidth: "3rem",
  padding: "1px 6px",
  border: "1px solid var(--vp-pad-seam-strong)",
  borderRadius: "var(--vp-pad-radius-stamp, 3px)",
  background: "var(--vp-pad-surface-raised, transparent)",
  fontSize: "var(--vp-text-base, 1rem)",
  lineHeight: 1.3,
  textAlign: "center",
  overflowWrap: "anywhere",
};

const tallyStyle: CSSProperties = {
  flex: "0 0 auto",
  fontFamily: "var(--vp-font-mono, ui-monospace, monospace)",
  fontSize: "var(--vp-text-xs, 0.75rem)",
  color: "var(--vp-pad-ink-quiet, inherit)",
  whiteSpace: "nowrap",
};

const exampleStyle: CSSProperties = {
  flex: "1 1 10rem",
  minWidth: 0,
  fontFamily: "var(--vp-font-body, Georgia, serif)",
  color: "var(--vp-pad-ink-quiet, inherit)",
  overflowWrap: "anywhere",
};

const actsStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "8px",
  marginTop: "12px",
};

const actStyle: CSSProperties = {
  boxSizing: "border-box",
  minHeight: "var(--vp-pad-target, 48px)",
  padding: "10px 14px",
  border: "1px solid var(--vp-pad-seam-strong)",
  borderRadius: "var(--vp-pad-radius-control, 6px)",
  background: "var(--vp-pad-surface-raised, transparent)",
  color: "var(--vp-color-text, inherit)",
  font: "inherit",
  fontSize: "var(--vp-text-sm, 0.875rem)",
  fontWeight: 600,
  cursor: "pointer",
};

/** Glyph a reader can actually see for this character. */
function visibleGlyph(entry: PdfUnsupportedChar): string {
  // Combining marks need a dotted circle to sit on; invisible format,
  // control, and space characters read by their U+ label instead.
  if (/[\p{Mn}\p{Me}]/u.test(entry.char)) return `◌${entry.char}`;
  if (/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Zs}]/u.test(entry.char)) return entry.label;
  return entry.char;
}

export function PdfPreflightNote({
  result,
  onExportAnyway,
  onUseDocx,
  onUseEpub,
  maxListed = 8,
  className,
}: PdfPreflightNoteProps) {
  if (result.ok) return null;
  const listed = result.unsupported.slice(0, Math.max(0, maxListed));
  const unlisted = result.distinctUnsupported - listed.length;
  const total = result.totalUnsupported;
  const acts = [
    onExportAnyway && { label: "Export PDF anyway", onAct: onExportAnyway },
    onUseDocx && { label: "Use DOCX instead", onAct: onUseDocx },
    onUseEpub && { label: "Use EPUB instead", onAct: onUseEpub },
  ].filter((act): act is { label: string; onAct: () => void } => Boolean(act));

  return (
    <section
      className={className ? `vp-pdf-preflight ${className}` : "vp-pdf-preflight"}
      style={noteStyle}
      aria-label="PDF preflight"
    >
      <span style={stampStyle}>PDF preflight</span>
      <p style={headlineStyle}>
        {total} character{total === 1 ? "" : "s"} can&rsquo;t print in this
        PDF yet
      </p>
      <p style={bodyStyle}>
        {result.distinctUnsupported} distinct character
        {result.distinctUnsupported === 1 ? "" : "s"} below would appear as
        &ldquo;?&rdquo; in the PDF. DOCX and EPUB keep every character.
      </p>
      <ul style={listStyle}>
        {listed.map((entry) => (
          <li key={entry.codePoint} style={rowStyle}>
            <span style={glyphStyle} aria-hidden={true}>
              {visibleGlyph(entry)}
            </span>
            <span style={tallyStyle}>
              {entry.label} &times;{entry.count}
            </span>
            <span style={exampleStyle}>&ldquo;{entry.example}&rdquo;</span>
          </li>
        ))}
      </ul>
      {unlisted > 0 && (
        <p style={bodyStyle}>
          +{unlisted} more distinct character{unlisted === 1 ? "" : "s"} not
          listed.
        </p>
      )}
      {acts.length > 0 && (
        <div style={actsStyle}>
          {acts.map((act) => (
            <button
              key={act.label}
              type="button"
              className="vp-pdf-preflight__act"
              style={actStyle}
              onClick={act.onAct}
            >
              {act.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
