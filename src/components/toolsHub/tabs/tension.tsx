/* ToolsHub binder tab: tension (family: story). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { analyzeMotifDepth } from "../../../engine/motifDepth";
import { motifTensionContext, removeMotif, setTension, tensionArc, tensionFor, tensionShapeById, trackMotifs, upsertMotif } from "../../../story/tensionMotif";
import type { Motif, TensionTag } from "../../../story/tensionMotif";
import { useEffect, useMemo, useState } from "react";
import type { JSX } from "react";
import { INK_ARC_DRAW_MS, INK_ARC_PAD_LEFT, INK_ARC_PAD_RIGHT, layoutInkArc } from "../inkArc";
import { PercentBar, SectionHeading, StatCard, Wave17Choices, Wave17TextField, Wave19Rows, Wave19TextArea, copyText, documentParts, formatNumber, harvestDocumentWords, snippetOf, voiceSlug, wave15Copy, wave17Share, wave17Words, wave18Num, wave18Toggle } from "../shared";

/* ------------------------------------------------------------------ */
/* Tension & motifs                                                    */
/* ------------------------------------------------------------------ */

/**
 * Tension & motifs (src/story/tensionMotif.ts): tension is tagged by
 * the writer, part by part, on a 0–10 scale — never inferred from
 * the words — and the arc describes only the tagged parts. A motif
 * is a writer-named recurring element tracked by whole-word/phrase
 * matching across parts, with returns after an absence reported as
 * evidence. Tags and motifs live while this sheet is open and never
 * change the text.
 */

const TENSION_PART_CAP = 40;

const MOTIF_PART_CAP = 120;

const MOTIF_OCCURRENCE_CAP = 20;

const MOTIF_STOPWORDS: ReadonlySet<string> = new Set([
  "the", "and", "that", "with", "this", "from", "have", "will", "your",
  "yours", "they", "them", "then", "than", "what", "when", "where",
  "there", "here", "into", "over", "under", "again", "about", "would",
  "could", "should", "been", "were", "wasn", "don", "didn", "isn",
  "aren", "can", "cant", "won", "aint", "like", "just", "know", "yeah",
]);

function tensionWord(value: number): string {
  if (value <= 1) return "still";
  if (value <= 3) return "low";
  if (value <= 5) return "building";
  if (value <= 7) return "high";
  if (value <= 9) return "very high";
  return "maximum";
}

const reducedMotion = (): boolean =>
  typeof window !== "undefined"
  && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
    || document.documentElement.dataset.vpMotion === "reduced");

/**
 * The ink arc (plan §2.1): a ruled strip at the section head. The
 * polyline joins neighbouring tagged parts only — an untagged part
 * breaks the line, never interpolated — and motif returns stamp
 * under the axis. Ink is paper-white (the text token, so the paper
 * theme inks dark); amber marks the selected point and nothing
 * else. The tag rows below remain the text twin of the strip.
 */
function TensionInkArc(props: {
  partIds: readonly string[];
  tensions: readonly (number | null)[];
  returns: readonly { partIndex: number; motifName: string; absentParts: number }[];
  selectedId: string | null;
  onSelect: (partId: string) => void;
}): JSX.Element {
  const layout = useMemo(
    () => layoutInkArc(
      props.partIds.map((id, index) => ({
        id,
        label: String(index + 1),
        tension: props.tensions[index] ?? null,
      })),
      props.returns,
    ),
    [props.partIds, props.tensions, props.returns],
  );
  // Draw-in once on mount; reduced motion starts already drawn.
  const [drawn, setDrawn] = useState(reducedMotion);
  useEffect(() => {
    if (drawn) return;
    const frame = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(frame);
  }, [drawn]);

  const goToRow = (index: number, partId: string) => {
    props.onSelect(partId);
    document.getElementById(`vp-tools-tension-row-${index}`)
      ?.scrollIntoView({
        block: "center",
        behavior: reducedMotion() ? "auto" : "smooth",
      });
    document.getElementById(`vp-tools-tension-${index}`)
      ?.focus({ preventScroll: true });
  };

  // Stamps sharing a slot and row (row cap) fan out side by side.
  const stampTotals = new Map<string, number>();
  for (const stamp of layout.stamps) {
    const key = `${stamp.partIndex}|${stamp.row}`;
    stampTotals.set(key, (stampTotals.get(key) ?? 0) + 1);
  }
  const stampSeen = new Map<string, number>();
  const stampX = layout.stamps.map((stamp) => {
    const key = `${stamp.partIndex}|${stamp.row}`;
    const seen = stampSeen.get(key) ?? 0;
    stampSeen.set(key, seen + 1);
    return stamp.x + (seen - ((stampTotals.get(key) ?? 1) - 1) / 2) * 13;
  });

  const shownReturns = layout.stamps.slice(0, 6);
  const midY = (layout.plotTop + layout.plotBottom) / 2;
  const ink = "var(--vp-color-text)";
  const quiet = "var(--vp-pad-ink-quiet, var(--vp-color-muted))";
  const faint = "var(--vp-pad-ink-faint, var(--vp-color-faint))";
  const seam = "var(--vp-pad-seam, var(--vp-color-border))";
  const seamStrong = "var(--vp-pad-seam-strong, var(--vp-color-border-strong))";
  const mono = "var(--vp-font-mono)";

  return (
    <div className="vp-tools-card">
      <div style={{ overflowX: "auto" }}>
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="group"
          aria-label={`Tension ink arc: ${layout.taggedCount} of ${layout.points.length} parts tagged. Ink joins neighbouring tagged parts only; gaps are untagged parts. The tag rows below say the same in words.`}
          style={{
            display: "block",
            width: layout.width,
            minWidth: "100%",
            maxWidth: "none",
            height: "auto",
          }}
        >
          <g aria-hidden="true">
            {layout.rules.map((rule) => (
              <line
                key={rule.tension}
                x1={INK_ARC_PAD_LEFT - 4}
                x2={layout.width - INK_ARC_PAD_RIGHT + 6}
                y1={rule.y}
                y2={rule.y}
                stroke={rule.tension === 0 ? seamStrong : seam}
                strokeWidth={rule.tension === 0 ? 1.4 : 1}
              />
            ))}
            {[
              { label: "10", y: layout.plotTop },
              { label: "5", y: midY },
              { label: "0", y: layout.plotBottom },
            ].map((scale) => (
              <text
                key={scale.label}
                x={INK_ARC_PAD_LEFT - 8}
                y={scale.y + 3}
                textAnchor="end"
                fontFamily={mono}
                fontSize={9}
                fill={faint}
              >
                {scale.label}
              </text>
            ))}
            {layout.points.map((point) => (
              <g key={point.id}>
                <line
                  x1={point.x}
                  x2={point.x}
                  y1={layout.axisY}
                  y2={layout.axisY + 5}
                  stroke={point.tension === null ? faint : quiet}
                  strokeWidth={1.2}
                />
                <text
                  x={point.x}
                  y={layout.axisY + 15}
                  textAnchor="middle"
                  fontFamily={mono}
                  fontSize={9}
                  fill={point.id === props.selectedId ? ink : faint}
                >
                  {point.label}
                </text>
              </g>
            ))}
            {layout.segments.filter((s) => s.points.length > 1).map((segment) => (
              <polyline
                key={`bleed-${segment.points[0].id}`}
                points={segment.polyline}
                fill="none"
                stroke={ink}
                strokeWidth={3.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                transform="translate(0.6 0.8)"
                style={{
                  opacity: drawn ? 0.16 : 0,
                  transition: `opacity ${INK_ARC_DRAW_MS}ms ease-out`,
                }}
              />
            ))}
            {layout.segments.filter((s) => s.points.length > 1).map((segment) => (
              <polyline
                key={`ink-${segment.points[0].id}`}
                points={segment.polyline}
                fill="none"
                stroke={ink}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={segment.length}
                strokeDashoffset={drawn ? 0 : segment.length}
                style={{
                  transition: `stroke-dashoffset ${INK_ARC_DRAW_MS}ms ease-out`,
                }}
              />
            ))}
            {layout.stamps.map((stamp, index) => (
              <g key={`${stamp.motifName}-${stamp.partIndex}-${index}`}>
                <rect
                  x={stampX[index] - 6}
                  y={stamp.y - 6}
                  width={12}
                  height={12}
                  fill="none"
                  stroke={quiet}
                  strokeWidth={1.1}
                  transform={`rotate(45 ${stampX[index]} ${stamp.y})`}
                />
                <text
                  x={stampX[index]}
                  y={stamp.y + 3}
                  textAnchor="middle"
                  fontFamily={mono}
                  fontSize={8}
                  fill={quiet}
                >
                  {stamp.motifName.trim().charAt(0).toUpperCase()}
                </text>
              </g>
            ))}
          </g>
          {layout.points.map((point) => {
            const selected = point.id === props.selectedId;
            return (
              <g
                key={point.id}
                role="button"
                tabIndex={0}
                aria-label={point.tension === null
                  ? `${point.id}, part ${point.index + 1} of ${layout.points.length}: tension not tagged. Activate to go to its tag row.`
                  : `${point.id}, part ${point.index + 1} of ${layout.points.length}: tension ${formatNumber(point.tension)} of 10, ${tensionWord(point.tension)}. Activate to go to its tag row.`}
                style={{ cursor: "pointer", outline: "none" }}
                onClick={() => goToRow(point.index, point.id)}
                onFocus={() => props.onSelect(point.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    goToRow(point.index, point.id);
                  }
                }}
              >
                <rect
                  x={point.x - layout.slotWidth / 2}
                  y={layout.plotTop - 6}
                  width={layout.slotWidth}
                  height={layout.axisY - layout.plotTop + 20}
                  fill="transparent"
                />
                {point.y !== null && (
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={selected ? 5 : 3.5}
                    fill={selected ? "var(--vp-pad-ink-active, var(--vp-color-accent))" : ink}
                    stroke="var(--vp-pad-surface-page, var(--vp-color-surface))"
                    strokeWidth={1.4}
                  />
                )}
                {point.y === null && selected && (
                  <circle
                    cx={point.x}
                    cy={layout.axisY}
                    r={5}
                    fill="none"
                    stroke="var(--vp-pad-ink-active, var(--vp-color-accent))"
                    strokeWidth={1.8}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="vp-tools-card__text">
        {layout.taggedCount === 0
          ? "No ink yet. Tag a part below and its point appears here; "
            + "neighbouring tagged parts join, and an untagged part "
            + "breaks the line — never a guessed value. "
          : "Ink joins neighbouring tagged parts only; a gap is an "
            + "untagged part, never a guessed value. Tap a point to go "
            + "to its tag row. "}
        Tags and motifs live while this sheet is open.
      </p>
      {layout.stamps.length > 0 && (
        <p className="vp-tools-card__text">
          Stamps under the axis mark motif returns:{" "}
          {shownReturns.map((stamp) =>
            `“${stamp.motifName}” back in ${props.partIds[stamp.partIndex]} `
            + `after ${stamp.absentParts} ${stamp.absentParts === 1 ? "part" : "parts"} away`)
            .join("; ")}
          {layout.stamps.length > shownReturns.length
            ? `; and ${layout.stamps.length - shownReturns.length} more, listed with each motif below`
            : ""}
          .
        </p>
      )}
      {layout.omittedStampCount > 0 && (
        <p className="vp-tools-card__text">
          {layout.omittedStampCount} motif{" "}
          {layout.omittedStampCount === 1 ? "return falls" : "returns fall"}{" "}
          past the first {layout.points.length} parts shown here;{" "}
          {layout.omittedStampCount === 1 ? "it is" : "they are"} listed
          with each motif below.
        </p>
      )}
    </div>
  );
}

function TensionMotifs(props: { documentText: string }): JSX.Element {
  const [tags, setTags] = useState<readonly TensionTag[]>([]);
  const [motifs, setMotifs] = useState<readonly Motif[]>([]);
  const [motifName, setMotifName] = useState("");
  const [motifForms, setMotifForms] = useState("");
  const [status, setStatus] = useState("");
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

  const parts = useMemo(
    () => documentParts(props.documentText),
    [props.documentText],
  );
  const shownParts = parts.slice(0, TENSION_PART_CAP);
  const motifParts = parts.slice(0, MOTIF_PART_CAP);

  const arc = useMemo(
    () => tensionArc(
      shownParts.map((part) => ({ id: part.id, title: part.id })),
      tags,
    ),
    // shownParts is a fresh slice; its content key is the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.documentText, tags],
  );
  const shape = tensionShapeById(arc.shape);
  const arcPartIds = useMemo(
    () => arc.points.map((point) => point.sectionId),
    [arc],
  );
  const arcTensions = useMemo(
    () => arc.points.map((point) => point.tension),
    [arc],
  );

  const report = useMemo(
    () => trackMotifs(
      motifs,
      motifParts.map((part) => ({ sectionId: part.id, text: part.text })),
    ),
    // motifParts is a fresh slice; its content key is the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.documentText, motifs],
  );
  const motifReturns = useMemo(
    () => report.tracks.flatMap((track) =>
      track.returns.map((returnPoint) => ({
        partIndex: returnPoint.sectionIndex,
        motifName: track.name,
        absentParts: returnPoint.absentSections,
      }))),
    [report],
  );
  const contexts = useMemo(
    () => motifTensionContext(
      report,
      motifParts.map((part) => ({ id: part.id, title: part.id })),
      tags,
    ),
    // motifParts is a fresh slice; its content key is the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [report, props.documentText, tags],
  );

  const suggestions = useMemo(() => {
    const tracked = new Set(
      motifs.flatMap((motif) => motif.forms.map((form) => form.toLowerCase())),
    );
    return [...harvestDocumentWords(props.documentText).entries()]
      .filter(([word, count]) =>
        word.length >= 4 && count >= 3
        && !MOTIF_STOPWORDS.has(word) && !tracked.has(word))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8);
  }, [props.documentText, motifs]);

  const addMotif = (name: string, forms: readonly string[]) => {
    const cleanName = name.trim();
    if (cleanName === "") {
      setStatus("Give the motif a name first — the word or phrase as you think of it.");
      return;
    }
    let id = `motif-${voiceSlug(cleanName)}`;
    let suffix = 2;
    while (motifs.some((motif) => motif.id === id)) {
      id = `motif-${voiceSlug(cleanName)}-${suffix}`;
      suffix += 1;
    }
    const result = upsertMotif(motifs, {
      id,
      name: cleanName,
      forms: forms.length > 0 ? [...forms] : [cleanName],
      notes: "",
      colorToken: "",
      caseSensitive: false,
    });
    if (!result.ok) {
      setStatus(`“${cleanName}” could not be added. Check the name and forms, then try again.`);
      return;
    }
    setMotifs(result.motifs);
    setStatus(`Now tracking “${cleanName}” across ${motifParts.length} ${motifParts.length === 1 ? "part" : "parts"}.`);
  };

  const copyReport = () => {
    const lines = [
      `Tension arc: ${arc.shapeName}. ${arc.taggedCount} of ${arc.sectionCount} parts tagged.`,
      ...arc.observations,
      ...report.tracks.map((track) => track.summary),
    ];
    void copyText(lines.join("\n")).then((ok) =>
      setStatus(ok
        ? "Tension and motif report copied."
        : "Copy did not work on this device. The report above is still readable here."));
  };

  if (parts.length === 0) {
    return (
      <div className="vp-tools-stack">
        <SectionHeading
          title="No parts to tag or track yet"
          explanation="Write a few paragraphs or headed sections first. Then you can tag each part's tension and track a recurring word, image, or phrase across the piece."
        />
      </div>
    );
  }

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Tension, tagged by you"
        explanation="Tension is your reading of each part, 0 (still) to 10 (maximum). It is never guessed from the words, and untagged parts stay untagged. Tags live while this sheet is open."
      />
      {parts.length > shownParts.length && (
        <p className="vp-tools-note" role="status">
          Tagging covers the first {shownParts.length} of {parts.length} parts.
        </p>
      )}

      <TensionInkArc
        partIds={arcPartIds}
        tensions={arcTensions}
        returns={motifReturns}
        selectedId={selectedPartId}
        onSelect={setSelectedPartId}
      />

      <div className="vp-tools-card" role="status">
        <h4 className="vp-tools-card__title">Arc so far: {arc.shapeName}</h4>
        {shape && <p className="vp-tools-card__text">{shape.description}</p>}
        {arc.observations.map((observation) => (
          <p key={observation} className="vp-tools-card__text">{observation}</p>
        ))}
        {arc.taggedCount > 0 && (
          <p className="vp-tools-card__text">
            Tagged range {formatNumber(arc.min)}–{formatNumber(arc.max)},
            average {formatNumber(arc.mean, 2)}
            {arc.netChange !== null
              ? `, net change ${arc.netChange > 0 ? "+" : ""}${formatNumber(arc.netChange)} from first to last tagged part`
              : ""}
            . Coverage: {Math.round(arc.coverage * 100)}% of shown parts.
          </p>
        )}
        {tags.length > 0 && (
          <button
            type="button"
            className="vp-tools-button"
            onClick={() => {
              setTags([]);
              setStatus("All tension tags cleared. The arc is untagged again.");
            }}
          >
            Clear all tension tags ({tags.length})
          </button>
        )}
      </div>

      <ol className="vp-tools-list">
        {shownParts.map((part, index) => {
          const value = tensionFor(tags, part.id);
          const point = arc.points[index];
          return (
            <li
              key={part.id}
              id={`vp-tools-tension-row-${index}`}
              className="vp-tools-card"
              style={part.id === selectedPartId
                ? { boxShadow: "inset 3px 0 0 var(--vp-pad-ink-active, var(--vp-color-accent))" }
                : undefined}
            >
              <div className="vp-tools-card__head">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">{part.id}</span>
                  <span className="vp-tools-row__text">{snippetOf(part.text)}</span>
                </div>
                <span className="vp-tools-row__name">
                  {value === null ? "Not tagged" : `${formatNumber(value)} / 10 · ${tensionWord(value)}`}
                </span>
              </div>
              <PercentBar
                percent={value === null ? 0 : value * 10}
                label={value === null
                  ? `${part.id}: tension not tagged`
                  : `${part.id}: tension ${formatNumber(value)} of 10`}
              />
              {point?.deltaFromPrevTagged !== null
                && point?.deltaFromPrevTagged !== undefined && (
                <p className="vp-tools-card__text">
                  {point.deltaFromPrevTagged > 0 ? "+" : ""}
                  {formatNumber(point.deltaFromPrevTagged)} from the previous
                  tagged part.
                </p>
              )}
              <div className="vp-tools-field">
                <label
                  className="vp-tools-label"
                  htmlFor={`vp-tools-tension-${index}`}
                >
                  Tension for {part.id}
                </label>
                <select
                  id={`vp-tools-tension-${index}`}
                  className="vp-tools-input"
                  value={value === null ? "" : String(value)}
                  onFocus={() => setSelectedPartId(part.id)}
                  onChange={(event) => {
                    setSelectedPartId(part.id);
                    const next = event.target.value === ""
                      ? null
                      : Number(event.target.value);
                    setTags((prev) => setTension(prev, part.id, next).tags);
                  }}
                >
                  <option value="">Not tagged</option>
                  {Array.from({ length: 11 }, (_, step) => (
                    <option key={step} value={step}>
                      {step} — {tensionWord(step)}
                    </option>
                  ))}
                </select>
              </div>
            </li>
          );
        })}
      </ol>

      <SectionHeading
        title="Motifs — what keeps coming back"
        explanation="Name a recurring word, image, object, or phrase. Every whole-word appearance is tracked part by part, including returns after the motif has been away for two or more parts."
      />
      {parts.length > motifParts.length && (
        <p className="vp-tools-note" role="status">
          Motif tracking reads the first {motifParts.length} of {parts.length} parts.
        </p>
      )}

      {suggestions.length > 0 && (
        <>
          <span className="vp-tools-label" id="vp-tools-motif-suggestions-label">
            Repeated words in this piece — tap to track one
          </span>
          <div
            className="vp-tools-actions"
            role="group"
            aria-labelledby="vp-tools-motif-suggestions-label"
          >
            {suggestions.map(([word, count]) => (
              <button
                key={word}
                type="button"
                className="vp-tools-button"
                aria-label={`Track the motif ${word}, which appears ${count} times`}
                onClick={() => addMotif(word, [word])}
              >
                Track “{word}” ×{count}
              </button>
            ))}
          </div>
          <p className="vp-tools-note">
            Suggestions are simple repetition counts, not a claim that a word
            is a motif. You decide what means something.
          </p>
        </>
      )}

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-motif-name">
          Motif name
        </label>
        <input
          id="vp-tools-motif-name"
          className="vp-tools-input"
          type="text"
          value={motifName}
          placeholder="For example: brass key"
          autoComplete="off"
          onChange={(event) => setMotifName(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-motif-forms">
          Other forms to match (optional, comma separated)
        </label>
        <input
          id="vp-tools-motif-forms"
          className="vp-tools-input"
          type="text"
          value={motifForms}
          placeholder="For example: the key, keys, brass keys"
          autoComplete="off"
          aria-describedby="vp-tools-motif-forms-note"
          onChange={(event) => setMotifForms(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-motif-forms-note">
          Matching is whole-word and ignores case. Leave this empty to match
          the motif name itself.
        </p>
      </div>
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide vp-tools-button--primary"
        onClick={() => {
          const forms = motifForms.split(",")
            .map((form) => form.trim())
            .filter(Boolean);
          addMotif(motifName, forms);
          setMotifName("");
          setMotifForms("");
        }}
      >
        Add motif and track it
      </button>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}

      {motifs.length === 0 ? (
        <p className="vp-tools-note">
          No motifs tracked yet. Tap a repeated word above, or name your own —
          a refrain line, a color, a place, an object that keeps returning.
        </p>
      ) : (
        <ul className="vp-tools-list">
          {report.tracks.map((track) => {
            const motif = motifs.find((item) => item.id === track.motifId);
            const occurrences = report.occurrences
              .filter((occurrence) => occurrence.motifId === track.motifId);
            const context = contexts.find((item) => item.motifId === track.motifId);
            return (
              <li key={track.motifId} className="vp-tools-card">
                <div className="vp-tools-card__head">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">“{track.name}”</span>
                    <span className="vp-tools-row__text">
                      Matching: {motif?.forms.join(", ") ?? track.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Stop tracking the motif ${track.name}`}
                    onClick={() => {
                      setMotifs((prev) => removeMotif(prev, track.motifId));
                      setStatus(`Stopped tracking “${track.name}”.`);
                    }}
                  >
                    Remove
                  </button>
                </div>
                <p className="vp-tools-card__text">{track.summary}</p>
                <p className="vp-tools-card__text">
                  {track.occurrenceCount} {track.occurrenceCount === 1 ? "appearance" : "appearances"}
                  {" · "}in {track.sectionIds.length} of {report.sectionCount} parts
                  {" "}({Math.round(track.spread * 100)}% spread)
                  {track.longestAbsence !== null
                    ? ` · longest absence ${track.longestAbsence} ${track.longestAbsence === 1 ? "part" : "parts"}`
                    : ""}
                  {track.endsWithReturn
                    ? " · the piece ends on its return"
                    : ""}
                  .
                </p>
                {track.countsBySection.some((count) => count > 0) && (
                  <p className="vp-tools-card__text">
                    <strong>Part by part:</strong>{" "}
                    {track.countsBySection
                      .map((count, sectionIndex) =>
                        count > 0
                          ? `${motifParts[sectionIndex]?.id ?? `Part ${sectionIndex + 1}`} ×${count}`
                          : null)
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {track.returns.length > 0 && (
                  <>
                    <p className="vp-tools-card__text"><strong>Returns:</strong></p>
                    <ul className="vp-tools-list">
                      {track.returns.map((returnPoint) => (
                        <li
                          key={`${returnPoint.sectionId}-${returnPoint.sectionIndex}`}
                          className="vp-tools-row"
                        >
                          <div className="vp-tools-row__main">
                            <span className="vp-tools-row__name">
                              Back in {returnPoint.sectionId}
                            </span>
                            <span className="vp-tools-row__text">
                              Away for {returnPoint.absentSections}{" "}
                              {returnPoint.absentSections === 1 ? "part" : "parts"} after{" "}
                              {returnPoint.previousSectionId} ·{" "}
                              {Math.round(returnPoint.position * 100)}% through the piece.
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {context
                  && context.meanTensionWherePresent !== null
                  && context.meanTensionWhereAbsent !== null && (
                  <p className="vp-tools-card__text">
                    <strong>With your tension tags:</strong> parts containing
                    this motif average {formatNumber(context.meanTensionWherePresent, 2)}
                    {" "}({context.taggedPresentCount} tagged), parts without it
                    average {formatNumber(context.meanTensionWhereAbsent, 2)}
                    {" "}({context.taggedAbsentCount} tagged). That is
                    co-occurrence in your own tags, not a cause.
                  </p>
                )}
                {occurrences.length > 0 && (
                  <>
                    <p className="vp-tools-card__text"><strong>Appearances:</strong></p>
                    <ul className="vp-tools-list">
                      {occurrences.slice(0, MOTIF_OCCURRENCE_CAP).map((occurrence) => (
                        <li
                          key={`${occurrence.sectionId}-${occurrence.start}-${occurrence.end}`}
                          className="vp-tools-row"
                        >
                          <div className="vp-tools-row__main">
                            <span className="vp-tools-row__name">
                              “{occurrence.matchedText}” — {occurrence.sectionId},
                              line {occurrence.line + 1} of that part
                            </span>
                            <span className="vp-tools-row__text">
                              Matched form: {occurrence.form}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                    {occurrences.length > MOTIF_OCCURRENCE_CAP && (
                      <p className="vp-tools-note">
                        Showing the first {MOTIF_OCCURRENCE_CAP} of{" "}
                        {occurrences.length} appearances.
                      </p>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {report.ambiguous.length > 0 && (
        <p className="vp-tools-note" role="status">
          {report.ambiguous.length} {report.ambiguous.length === 1 ? "spot is" : "spots are"}{" "}
          claimed by two motifs at once, so neither counts it:{" "}
          {report.ambiguous.slice(0, 5)
            .map((match) => `“${match.matchedText}” in ${match.sectionId}`)
            .join("; ")}
          .
        </p>
      )}

      {(tags.length > 0 || motifs.length > 0) && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={copyReport}
        >
          Copy tension and motif report
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The hub                                                             */
/* ------------------------------------------------------------------ */

/* ---------------- Motif depth (motifDepth) ---------------- */

type MotifView = "all" | "candidates" | "phrases" | "development" | "placement" | "constellation" | "declared" | "shapes";

const MOTIF_VIEWS: readonly { id: MotifView; name: string; explanation: string }[] = [
  { id: "all", name: "All motif readings", explanation: "Candidates, phrases, development, placement, meetings, declared, shapes." },
  { id: "candidates", name: "Returning elements", explanation: "Word families that return, with forms, lines, and thirds." },
  { id: "phrases", name: "Returning phrases", explanation: "Multi-word wordings that return together inside lines." },
  { id: "development", name: "Changing company", explanation: "Neighbours at each return, steady companions, first beside last." },
  { id: "placement", name: "Placement and carriers", explanation: "Spacing, absences, frame positions, stanza reach, thirds." },
  { id: "constellation", name: "Meetings", explanation: "Motifs sharing lines or stanzas, pairs apart, linked groups." },
  { id: "declared", name: "Declared motifs", explanation: "Motifs you name here, read at their stated wording." },
  { id: "shapes", name: "Named motif shapes", explanation: "Every exact shape match, with none declared the piece's meaning." },
];

function MotifSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<MotifView>("all");
  const [fromDocument, setFromDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [minReturns, setMinReturns] = useState("");
  const [maxPhrase, setMaxPhrase] = useState("");
  const [contextWindow, setContextWindow] = useState("");
  const [returnAbsence, setReturnAbsence] = useState("");
  const [extraStop, setExtraStop] = useState("");
  const [included, setIncluded] = useState("");
  const [excluded, setExcluded] = useState("");
  const [declaredText, setDeclaredText] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<MotifView, "all">): boolean =>
    view === "all" || view === id;

  const reading = useMemo(
    () => analyzeMotifDepth({
      lines: (fromDocument ? props.documentText : typed).split(/\r?\n/),
      minOccurrences: wave18Num(minReturns),
      maxPhraseWords: wave18Num(maxPhrase),
      contextWindowWords: wave18Num(contextWindow),
      returnAbsenceLines: wave18Num(returnAbsence),
      additionalStopWords: wave17Words(extraStop),
      includedWords: wave17Words(included),
      excludedWords: wave17Words(excluded),
      declaredMotifs: declaredText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const colon = line.indexOf(":");
          if (colon < 0) return { name: line };
          return {
            name: line.slice(0, colon).trim(),
            forms: wave17Words(line.slice(colon + 1)),
          };
        })
        .filter((item) => item.name !== ""),
    }),
    [fromDocument, props.documentText, typed, minReturns, maxPhrase,
      contextWindow, returnAbsence, extraStop, included, excluded, declaredText],
  );
  const { candidates, phrases, development, placement, constellation, declared, shapes } = reading;
  const lineList = (indexes: readonly number[]): string =>
    indexes.map((index) => index + 1).join(", ");

  return (
    <section className="vp-tools-stack vp-tools-wave22-section" aria-label="Motif depth">
      <SectionHeading
        title="Motifs: elements that keep returning"
        explanation="Returning words and phrases, their company, placement, and meetings."
      />
      <p className="vp-tools-note">
        A candidate here is a textual return: a content word
        family coming back the stated number of times. It can
        return because it carries meaning, because the subject
        needs the word, or because a draft repeats itself; the
        page alone does not say which. Inflections gather into
        one family with exact forms listed beside it, function
        words on the starting stop list are set aside unless
        you restore them, and a motif carried by synonyms or
        pronouns returns invisibly here.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which motif reading to show"
        options={MOTIF_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Read lines from this piece",
        text: "Off reads the lines you type below instead, blank lines and all.",
        pressed: fromDocument,
        onToggle: () => setFromDocument((value) => !value),
      })}
      {!fromDocument && (
        <Wave19TextArea
          id="vp-tools-motif-typed"
          label="Lines to read, one per line"
          value={typed}
          placeholder={"Blank lines split stanzas.\nthe brass key turned again"}
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-motif-min" label="Returns an element needs (optional)" value={minReturns} placeholder="Default 3 writings of the family" type="number" onChange={setMinReturns} />
      <Wave17TextField id="vp-tools-motif-phrase" label="Longest returning phrase, in words (optional)" value={maxPhrase} placeholder="Default 4 words" type="number" onChange={setMaxPhrase} />
      <Wave17TextField id="vp-tools-motif-context" label="Neighbour words read as company, each side (optional)" value={contextWindow} placeholder="Default 4 words each side" type="number" onChange={setContextWindow} />
      <Wave17TextField id="vp-tools-motif-absence" label="Absence in lines before a return counts (optional)" value={returnAbsence} placeholder="Default 3 lines away" type="number" onChange={setReturnAbsence} />
      <Wave17TextField id="vp-tools-motif-stop" label="Extra words set aside (comma-separated, optional)" value={extraStop} placeholder="Subject words you want left out of candidacy" onChange={setExtraStop} />
      <Wave17TextField id="vp-tools-motif-included" label="Small words restored as candidates (optional)" value={included} placeholder="For a motif carried by ash, ox, or no" onChange={setIncluded} />
      <Wave17TextField id="vp-tools-motif-excluded" label="Words left out entirely (comma-separated, optional)" value={excluded} placeholder="Kept out of this reading only" onChange={setExcluded} />
      <Wave19TextArea
        id="vp-tools-motif-declared"
        label="Motifs you declare, one per line (optional)"
        value={declaredText}
        placeholder={"brass key: brass key, the key\nriver"}
        onChange={setDeclaredText}
      />

      {candidates.writtenLineCount === 0 ? (
        <p className="vp-tools-note">
          No written lines yet. Returning elements will be
          gathered here as the piece grows.
        </p>
      ) : (
        <>
          {reading.summary.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          <div className="vp-tools-stats">
            <StatCard name="Written lines" value={String(candidates.writtenLineCount)} explanation={`${candidates.stanzaCount} stanzas, ${candidates.wordCount} words.`} />
            <StatCard name="Returning elements" value={String(candidates.candidateCount)} explanation={`${candidates.candidateOccurrenceCount} occurrences in ${candidates.linesWithCandidate} lines.`} />
            <StatCard name="Returning phrases" value={String(phrases.phraseCount)} explanation={`Covering ${phrases.coveredLineCount} lines; longest ${phrases.longestPhraseWords} words.`} />
            <StatCard name="Most returns" value={String(candidates.mostReturns)} explanation={candidates.mostReturnedKeys.length > 0 ? candidates.mostReturnedKeys.join(", ") : "No element returns yet."} />
          </div>

          {show("candidates") && (
            <Wave19Rows
              title="Returning elements"
              explanation="Each family with forms, lines, stanza reach, and thirds."
              emptyText="No word family returns at the stated minimum yet."
              rows={candidates.candidates.map((item) => ({
                name: `${item.key} ×${item.count}`,
                text: `Forms: ${item.forms.map((form) => `${form.form} ×${form.count}`).join(", ")}` +
                  (item.omittedFormCount > 0 ? ` and ${item.omittedFormCount} more` : "") +
                  `; lines ${lineList(item.writtenIndexes)}; ` +
                  `${item.stanzaCount} stanzas (${wave17Share(item.stanzaShare)}); ` +
                  `${formatNumber(item.perHundredWords, 2)} per hundred words; ` +
                  `thirds ${item.thirds.map((third) => `${third.third} ${third.count}`).join(", ")}` +
                  (item.lineOpeningCount > 0 ? `; opens ${item.lineOpeningCount} lines` : "") +
                  (item.lineClosingCount > 0 ? `; closes ${item.lineClosingCount} lines` : "") +
                  (item.sharedBaseForms.length === 0 && item.formCount > 1
                    ? "; forms chained with no shared base, shown as gathered"
                    : "") + ".",
              }))}
            />
          )}
          {show("phrases") && (
            <Wave19Rows
              title="Returning phrases"
              explanation="Longest maximal wordings first; wording read exactly."
              emptyText="No multi-word phrase returns at the stated minimum yet."
              rows={phrases.phrases.map((phrase) => ({
                name: `“${snippetOf(phrase.displayText, 80)}” ×${phrase.count}`,
                text: `${phrase.wordLength} words at lines ${lineList(phrase.writtenIndexes)}; ` +
                  `content families: ${phrase.contentFamilyKeys.join(", ") || "none"}.`,
              }))}
            />
          )}
          {show("development") && (
            <Wave19Rows
              title="Changing company"
              explanation="Steady companions, new neighbours, and first beside last."
              emptyText="No returning element to follow yet."
              rows={development.motifs.map((item) => ({
                name: `${item.key} ×${item.count}`,
                text: (item.steadyContextKeys.length > 0
                    ? `Steady company: ${item.steadyContextKeys.join(", ")}. `
                    : "No companion stays through every return. ") +
                  `First with ${item.firstToLast.firstContextKeys.join(", ") || "no neighbours"}, ` +
                  `last with ${item.firstToLast.secondContextKeys.join(", ") || "no neighbours"} ` +
                  `(${wave17Share(item.firstToLast.similarity)} alike); ` +
                  `${item.collocateCount} distinct neighbours, ` +
                  `${item.solitaryOccurrenceCount} solitary returns` +
                  (item.formChangeCount > 0
                    ? `; form sequence ${item.formSequence.join(" → ")}`
                    : "") + ".",
              }))}
            />
          )}
          {show("placement") && (
            <Wave19Rows
              title="Placement and spacing"
              explanation="Spacing per element, absences, frame spots, and thirds."
              emptyText="No returning element to place yet."
              rows={[
                ...placement.motifs.map((item) => ({
                  name: `${item.key} ×${item.count}`,
                  text: `${item.spacing.replace(/-/g, " ")} spacing; ` +
                    `longest absence ${item.longestAbsenceLines} lines; ` +
                    `${item.returnsAfterAbsence} returns after absence; ` +
                    `reaches ${item.stanzaCount} stanzas` +
                    (item.coversEveryStanza ? " (every stanza)" : "") +
                    (item.isFrameMotif ? "; stands in first and last lines" : "") +
                    `; thirds ${item.thirds.map((third) => `${third.third} ${third.count}`).join(", ")}.`,
                })),
                {
                  name: "Longest stretch with no candidate",
                  text: `${placement.longestStretchWithoutCandidate.lineCount} written lines` +
                    (placement.longestStretchWithoutCandidate.lineCount > 0
                      ? `, lines ${(placement.longestStretchWithoutCandidate.startWrittenIndex ?? 0) + 1} to ${(placement.longestStretchWithoutCandidate.endWrittenIndex ?? 0) + 1}.`
                      : "."),
                },
                ...placement.thirds.map((third) => ({
                  name: `${third.third} third`,
                  text: `${third.count} candidate occurrences (${wave17Share(third.shareOfOccurrences)} of them).`,
                })),
              ]}
            />
          )}
          {show("constellation") && (
            <Wave19Rows
              title="Meetings and groups"
              explanation="Shared lines and stanzas; apart pairs counted plainly."
              emptyText="No pair of returning elements meets yet."
              rows={[
                ...constellation.pairs.map((pair) => ({
                  name: `${pair.firstKey} + ${pair.secondKey}`,
                  text: `Share ${pair.sharedLineCount} lines (${lineList(pair.sharedWrittenIndexes)}), ` +
                    `${pair.sharedStanzaCount} stanzas` +
                    (pair.sameLineSet ? "; always on the same lines" : "") + ".",
                })),
                ...constellation.constellations.map((group) => ({
                  name: `Linked group of ${group.size}`,
                  text: `${group.keys.join(", ")} across ${group.lineCount} lines, ` +
                    `${group.meetingPairCount} meeting pairs.`,
                })),
                ...(constellation.isolatedKeys.length > 0 ? [{
                  name: "Meeting no other candidate",
                  text: `${constellation.isolatedKeys.join(", ")}. ` +
                    `${constellation.neverMeetingPairCount} pairs never share a line.`,
                }] : []),
              ]}
            />
          )}
          {show("declared") && (
            <Wave19Rows
              title="Declared motifs beside the page"
              explanation="Your names at their stated wording; absence stated plainly."
              emptyText="Declare a motif above to read it against the page."
              rows={[
                ...declared.declared.map((item) => ({
                  name: item.name,
                  text: item.absent
                    ? `Absent at its stated wording (${item.formTexts.join(", ")}). ` +
                      "A synonym or picture may still carry it, unseen here."
                    : `${item.count} writings at lines ${lineList(item.writtenIndexes)}; ` +
                      `forms: ${item.formCounts.map((form) => `${form.label ?? "unlabelled"} ×${form.count}`).join(", ")}` +
                      (item.matchedCandidateKeys.length > 0
                        ? `; also a discovered candidate (${item.matchedCandidateKeys.join(", ")})`
                        : "") + ".",
                })),
                ...(declared.undeclaredCandidateCount > 0 ? [{
                  name: "Discovered, named by no declaration",
                  text: declared.undeclaredCandidateKeys.join(", ") + ".",
                }] : []),
              ]}
            />
          )}
          {show("shapes") && (
            <Wave19Rows
              title="Named motif shapes matched"
              explanation="Every exact match, with none declared the piece's meaning."
              emptyText="No named motif shape matches exactly."
              rows={shapes.matches.map((match) => ({
                name: match.name,
                text: match.evidence,
              }))}
            />
          )}
          {reading.notes.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          {reading.assumptions.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(
              [...reading.summary, ...reading.assumptions].join("\n"),
              "Copied the motif reading.",
              setStatus,
            )}
          >
            Copy motif reading
          </button>
        </>
      )}
    </section>
  );
}

/** Binder panel: the tension tab, mounted only when visited. */
const TensionPanel = memo(function TensionPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--story">
      <TensionMotifs documentText={props.documentText} />
      <MotifSection documentText={props.documentText} />
    </div>
  );
});
export default TensionPanel;
