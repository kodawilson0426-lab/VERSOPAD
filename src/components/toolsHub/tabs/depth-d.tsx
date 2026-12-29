/* ToolsHub depth tab, section group d: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { SCREENPLAY_ANIMAL_CATEGORY_DEFS, buildScreenplayAnimalDepthReport, renderScreenplayAnimalDepthReport } from "../../../screenplay/animalDepth";
import { SCREENPLAY_CAMERA_CATEGORY_DEFS, buildScreenplayCameraDepthReport, renderScreenplayCameraDepthReport } from "../../../screenplay/cameraDepth";
import { SCREENPLAY_COSTUME_CATEGORY_DEFS, buildScreenplayCostumeDepthReport, renderScreenplayCostumeDepthReport } from "../../../screenplay/costumeDepth";
import { SCREENPLAY_LIGHTING_CATEGORY_DEFS, buildScreenplayLightingDepthReport, renderScreenplayLightingDepthReport } from "../../../screenplay/lightingDepth";
import { SCREENPLAY_MONTAGE_KIND_DEFS, SCREENPLAY_MONTAGE_TAG_DEFS, buildScreenplayMontageDepthReport, renderScreenplayMontageDepthReport } from "../../../screenplay/montageDepth";
import { SCREENPLAY_PROP_CATEGORY_DEFS, buildScreenplayPropDepthReport, renderScreenplayPropDepthReport } from "../../../screenplay/propDepth";
import { SCREENPLAY_SOUND_CATEGORY_DEFS, buildScreenplaySoundDepthReport, renderScreenplaySoundDepthReport } from "../../../screenplay/soundDepth";
import { SCREENPLAY_TRANSITION_CATEGORY_DEFS, buildScreenplayTransitionDepthReport, renderScreenplayTransitionDepthReport } from "../../../screenplay/transitionDepth";
import { SCREENPLAY_VEHICLE_CATEGORY_DEFS, buildScreenplayVehicleDepthReport, renderScreenplayVehicleDepthReport } from "../../../screenplay/vehicleDepth";
import { cachedParseFountain } from "../analysisCache";
import { plainDocType, workspaceFor } from "../docType";
import { SectionHeading, StatCard, Wave17Choices, Wave17TextField, Wave19Rows, Wave32Rows, formatNumber, snippetOf, wave15Copy, wave17Share, wave18Num, wave18Toggle } from "../shared";
import { useMemo, useState } from "react";
import type { JSX } from "react";

/* ---------------- Screenplay transitions (transitionDepth) ---------------- */

type TransitionView = "all" | "joints" | "forms" | "placement" | "mentions" | "spread";

const TRANSITION_VIEWS: readonly { id: TransitionView; name: string; explanation: string }[] = [
  { id: "all", name: "All transition readings", explanation: "Joints, forms, placement, mentions, and spread together." },
  { id: "joints", name: "Scene joints", explanation: "Each scene join, stated or plain, and what changes." },
  { id: "forms", name: "Categories and forms", explanation: "Transition kinds, spellings, casing, and punctuation." },
  { id: "placement", name: "Placement", explanation: "Before scenes, between scenes, inside scenes, closing." },
  { id: "mentions", name: "Mentions in action", explanation: "Transition wording inside action, kept apart from elements." },
  { id: "spread", name: "Spread and gaps", explanation: "Clusters, gaps, thirds, and the script boundaries." },
];

export function TransitionSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<TransitionView>("all");
  const [includeMentions, setIncludeMentions] = useState(true);
  const [runThreshold, setRunThreshold] = useState("");
  const [linesPerPage, setLinesPerPage] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<TransitionView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayTransitionDepthReport(cachedParseFountain(props.documentText), {
          includeActionMentions: includeMentions,
          implicitRunThreshold: wave18Num(runThreshold),
          linesPerPage: wave18Num(linesPerPage),
        })
      : null),
    [isScreenplay, props.documentText, includeMentions, runThreshold, linesPerPage],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave25-section" aria-label="Screenplay transitions">
        <SectionHeading title="Screenplay transitions" explanation="How scenes are joined, stated or plain." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as script elements — that would invent
          transitions that are not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const categoryLabel = (category: string): string =>
    SCREENPLAY_TRANSITION_CATEGORY_DEFS.find((def) => def.category === category)?.label
      ?? category.replace(/-/g, " ");
  const countRows = <T extends string>(
    rows: readonly { value: T; count: number }[],
    prefix: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${String(row.value).replace(/-/g, " ")}`,
    text: `${row.count} transitions.`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave25-section" aria-label="Screenplay transitions">
      <SectionHeading
        title="Transitions: how the script joins its scenes"
        explanation="Stated transitions, plain joints, forms, and spread."
      />
      <p className="vp-tools-note">
        A transition here is a surface element on the page, and
        a plain joint is simply one scene following another.
        Neither says how a join plays; page counts are
        estimates, and mentions inside action stay separate
        from transition elements.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which transition reading to show" options={TRANSITION_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read transition wording inside action",
        text: "Off leaves action mentions out of this reading.",
        pressed: includeMentions,
        onToggle: () => setIncludeMentions((value) => !value),
      })}
      <Wave17TextField id="vp-tools-transition-run" label="Plain joints in a row to name a run (optional)" value={runThreshold} placeholder="Default stated in the reading" type="number" onChange={setRunThreshold} />
      <Wave17TextField id="vp-tools-transition-lines" label="Lines per estimated page (optional)" value={linesPerPage} placeholder="Default stated in the reading" type="number" onChange={setLinesPerPage} />

      <div className="vp-tools-stats">
        <StatCard name="Transitions" value={String(summary.transitions)} explanation={`${summary.distinctForms} distinct forms, ${summary.distinctCategories} categories.`} />
        <StatCard name="Scene joints" value={String(summary.joints)} explanation={`${summary.explicitJoints} stated, ${summary.implicitJoints} plain.`} />
        <StatCard name="Between scenes" value={String(summary.betweenScenes)} explanation={`${summary.withinScenes} inside scenes, ${summary.closing} closing.`} />
        <StatCard name="Longest plain run" value={String(summary.longestImplicitRun)} explanation={`${summary.mentions} mentions inside action.`} />
      </div>
      {report.observations.map((row, index) => (
        <p key={index} className="vp-tools-note">{row.message}</p>
      ))}

      {show("joints") && (
        <Wave19Rows
          title="Scene joints, one by one"
          explanation="Headings either side and what changes across."
          emptyText="Two scene headings make a joint to read here."
          rows={report.joints.map((joint) => ({
            name: `Joint ${joint.jointIndex + 1}: ${joint.fromHeading} to ${joint.toHeading}`,
            text: joint.explicit
              ? `Stated by ${joint.explicitCategories.map(categoryLabel).join(", ")}; `
              : "Plain join, no transition element; " +
                `change ${joint.changeKind.replace(/-/g, " ")}` +
                (joint.locationChanged ? "; location changes" : "") +
                (joint.timeChanged ? "; time changes" : "") +
                (joint.newSpeakers.length > 0
                  ? `; new speakers: ${joint.newSpeakers.join(", ")}` : "") + ".",
          }))}
        />
      )}
      {show("forms") && (
        <Wave19Rows
          title="Categories, forms, and spellings"
          explanation="Kinds counted, with variants and surface shape."
          emptyText="No transition elements read yet."
          rows={[
            ...report.categoryRows.filter((row) => row.count > 0).map((row) => ({
              name: row.label,
              text: `${row.count} transitions (${wave17Share(row.shareOfTransitions)}), ` +
                `${row.distinctForms} forms; ${row.betweenScenes} between scenes, ` +
                `${row.withinScenes} inside scenes, ${row.mentions} action mentions.`,
            })),
            ...report.formRows.map((row) => ({
              name: row.canonical,
              text: `${row.count} times (${wave17Share(row.shareOfTransitions)}); ` +
                `${categoryLabel(row.category)}` +
                (row.isStandardForm ? "; standard form" : "; variant form") +
                (row.variants.length > 1
                  ? `; spellings: ${row.variants.map((item) => `${item.form} ×${item.count}`).join(", ")}`
                  : "") + ".",
            })),
            ...countRows(report.punctuationRows, "Punctuation"),
            ...countRows(report.casingRows, "Casing"),
            ...countRows(report.destinationRows, "Destination"),
          ]}
        />
      )}
      {show("placement") && (
        <Wave19Rows
          title="Where transitions stand"
          explanation="Placement counts and each element in context."
          emptyText="No transition elements read yet."
          rows={[
            ...countRows(report.placementRows, "Placement"),
            ...report.transitions.map((row) => ({
              name: `${row.text} (element ${row.elementIndex + 1})`,
              text: `${categoryLabel(row.category)}; ${row.placement.replace(/-/g, " ")}` +
                (row.fromHeading ? `; after ${row.fromHeading}` : "") +
                (row.toHeading ? `; before ${row.toHeading}` : "") +
                (row.destination ? `; destination ${row.destination}` : "") +
                (row.forced ? "; forced element" : "") +
                (row.pageEstimate === null
                  ? "." : `; near estimated page ${formatNumber(row.pageEstimate)}.`),
            })),
          ]}
        />
      )}
      {show("mentions") && (
        <Wave19Rows
          title="Transition wording inside action"
          explanation="Mentions counted apart from transition elements."
          emptyText="No transition wording inside action read yet."
          rows={report.mentions.map((row) => ({
            name: `${categoryLabel(row.category)}, element ${row.elementIndex + 1}`,
            text: `“${snippetOf(row.excerpt, 90)}”`,
          }))}
        />
      )}
      {show("spread") && (
        <Wave19Rows
          title="Clusters, gaps, thirds, boundaries"
          explanation="Where transitions gather and where they thin out."
          emptyText="No transitions or joints to spread out yet."
          rows={[
            ...report.clusters.map((row) => ({
              name: `Cluster of ${row.size}`,
              text: `${row.categories.map(categoryLabel).join(", ")}; ` +
                `${row.placement.replace(/-/g, " ")}.`,
            })),
            ...report.gaps.map((row) => ({
              name: `Gap after element ${row.fromElementIndex + 1}`,
              text: `${row.elementsBetween} elements and ${row.scenesCrossed} scenes ` +
                `before the next transition` +
                (row.estimatedPagesBetween === null
                  ? "." : `, near ${formatNumber(row.estimatedPagesBetween)} estimated pages.`),
            })),
            ...report.thirds.map((row) => ({
              name: `Third ${row.third}`,
              text: `${row.transitions} transitions, ${row.scenesStarting} scenes starting, ` +
                `${row.explicitJoints} stated joints, ${row.implicitJoints} plain joints.`,
            })),
            {
              name: "Script boundaries",
              text: `Entry: ${report.boundaries.entry.categories.map(categoryLabel).join(", ") || "none stated"}; ` +
                `exit: ${report.boundaries.exit.categories.map(categoryLabel).join(", ") || "none stated"}.`,
            },
          ]}
        />
      )}
      {report.method.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderScreenplayTransitionDepthReport(report),
          "Copied the transition reading.",
          setStatus,
        )}
      >
        Copy transition reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay montages (montageDepth) ---------------- */

type MontageView = "all" | "sequences" | "shots" | "kinds" | "mentions" | "spread";

const MONTAGE_VIEWS: readonly { id: MontageView; name: string; explanation: string }[] = [
  { id: "all", name: "All montage readings", explanation: "Sequences, shots, kinds, mentions, and spread together." },
  { id: "sequences", name: "Sequences", explanation: "Each declared sequence, how it closes, and its span." },
  { id: "shots", name: "Shots", explanation: "Beats inside sequences, with speakers and content tags." },
  { id: "kinds", name: "Kinds and content tags", explanation: "Montage kinds, surface tags, closures, and shot labels." },
  { id: "mentions", name: "Mentions in action", explanation: "Montage wording inside action, kept apart from sequences." },
  { id: "spread", name: "Spread and gaps", explanation: "Coverage, gaps between sequences, and script thirds." },
];

export function MontageSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<MontageView>("all");
  const [includeMentions, setIncludeMentions] = useState(true);
  const [excerptChars, setExcerptChars] = useState("");
  const [linesPerPage, setLinesPerPage] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<MontageView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayMontageDepthReport(cachedParseFountain(props.documentText), {
          includeMentions,
          excerptChars: wave18Num(excerptChars),
          linesPerPage: wave18Num(linesPerPage),
        })
      : null),
    [isScreenplay, props.documentText, includeMentions, excerptChars, linesPerPage],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave26-section" aria-label="Screenplay montages">
        <SectionHeading title="Screenplay montages" explanation="Compressed sequences and the shots inside them." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as script elements — that would invent
          sequences that are not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const kindLabel = (kind: string): string =>
    SCREENPLAY_MONTAGE_KIND_DEFS.find((def) => def.kind === kind)?.label
      ?? kind.replace(/-/g, " ");
  const tagLabel = (tag: string): string =>
    SCREENPLAY_MONTAGE_TAG_DEFS.find((def) => def.tag === tag)?.label
      ?? tag.replace(/-/g, " ");
  const countRows = <T extends string>(
    rows: readonly { value: T; count: number; share: number }[],
    prefix: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${String(row.value).replace(/-/g, " ")}`,
    text: `${row.count} counted (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave26-section" aria-label="Screenplay montages">
      <SectionHeading
        title="Montages: compressed sequences and their shots"
        explanation="Declared sequences, shots, tags, mentions, and spread."
      />
      <p className="vp-tools-note">
        A sequence here is one the page declares — a montage,
        series of shots, intercut, or split screen marker.
        Content tags say the words are on the page, never what
        the sequence achieves; page counts are estimates, and
        mentions inside action stay separate from sequences.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which montage reading to show" options={MONTAGE_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read montage wording inside action",
        text: "Off leaves action mentions out of this reading.",
        pressed: includeMentions,
        onToggle: () => setIncludeMentions((value) => !value),
      })}
      <Wave17TextField id="vp-tools-montage-excerpt" label="Characters kept in excerpts (optional)" value={excerptChars} placeholder="Default stated in the reading" type="number" onChange={setExcerptChars} />
      <Wave17TextField id="vp-tools-montage-lines" label="Lines per estimated page (optional)" value={linesPerPage} placeholder="Default stated in the reading" type="number" onChange={setLinesPerPage} />

      <div className="vp-tools-stats">
        <StatCard name="Sequences" value={String(summary.sequences)} explanation={`${summary.distinctKinds} kinds, ${summary.nestedSequences} nested.`} />
        <StatCard name="Shots" value={String(summary.shots)} explanation={summary.shotsPerSequenceMean === null ? "No sequence to average yet." : `${formatNumber(summary.shotsPerSequenceMean, 2)} shots per sequence on average.`} />
        <StatCard name="Markers" value={String(summary.markers)} explanation={`${summary.explicitEnds} explicit ends, ${summary.orphanEndMarkers} orphan ends.`} />
        <StatCard name="Coverage" value={wave17Share(summary.coverageShare)} explanation={`${summary.coveredElements} of ${summary.elements} elements; ${summary.silentSequences} silent sequences.`} />
      </div>
      {report.observations.map((row, index) => (
        <p key={index} className="vp-tools-note">{row.message}</p>
      ))}

      {show("sequences") && (
        <Wave19Rows
          title="Sequences, one by one"
          explanation="Kind, closure, scenes, speech, locations, and tags."
          emptyText="Declare a montage or series of shots to read it here."
          rows={report.sequences.map((row) => ({
            name: `${row.label} (element ${row.startElementIndex + 1})`,
            text: `${kindLabel(row.kind)}; closes by ${row.closure.replace(/-/g, " ")}; ` +
              `${row.shots} shots across ${row.sceneIndexes.length} scenes` +
              (row.isSilent ? "; no spoken lines" : `; speakers: ${row.speakers.join(", ") || "none named"}`) +
              (row.locations.length > 0 ? `; locations: ${row.locations.join(", ")}` : "") +
              (row.tags.length > 0 ? `; tags: ${row.tags.map(tagLabel).join(", ")}` : "") +
              (row.estimatedPagesSpan === null
                ? "."
                : `; near ${formatNumber(row.estimatedPagesSpan, 2)} estimated pages.`),
          }))}
        />
      )}
      {show("shots") && (
        <Wave19Rows
          title="Shots inside sequences"
          explanation="Label, words, speakers, place, time, and tags."
          emptyText="No shots read inside a declared sequence yet."
          rows={report.shots.map((row) => ({
            name: `Shot ${row.indexInSequence + 1} of sequence ${row.sequenceId + 1}${row.label ? `: ${row.label}` : ""}`,
            text: `${row.actionWords} action words` +
              (row.speakers.length > 0 ? `; speakers: ${row.speakers.join(", ")}` : "") +
              (row.location ? `; ${row.location}` : "") +
              (row.timeOfDay ? `, ${row.timeOfDay}` : "") +
              (row.tags.length > 0 ? `; tags: ${row.tags.map(tagLabel).join(", ")}` : "") +
              `; “${snippetOf(row.excerpt, 90)}”`,
          }))}
        />
      )}
      {show("kinds") && (
        <Wave19Rows
          title="Kinds, content tags, and forms"
          explanation="Kinds and surface tags counted, with closures."
          emptyText="No declared sequences read yet."
          rows={[
            ...report.kindRows.filter((row) => row.sequences > 0 || row.mentions > 0).map((row) => ({
              name: row.label,
              text: `${row.sequences} sequences (${wave17Share(row.shareOfSequences)}), ` +
                `${row.shots} shots, ${row.markers} markers, ${row.mentions} mentions, ` +
                `${row.silentSequences} silent.`,
            })),
            ...report.tagRows.filter((row) => row.sequences > 0).map((row) => ({
              name: `Tag: ${row.label}`,
              text: `${row.sequences} sequences, ${row.shots} shots; phrases: ${row.phrases.join(", ")}.`,
            })),
            ...countRows(report.closureRows, "Closure"),
            ...countRows(report.startFormRows, "Start form"),
            ...countRows(report.shotLabelRows, "Shot label"),
          ]}
        />
      )}
      {show("mentions") && (
        <Wave19Rows
          title="Montage wording inside action"
          explanation="Mentions counted apart from declared sequences."
          emptyText="No montage wording inside action read yet."
          rows={report.mentions.map((row) => ({
            name: `${kindLabel(row.kind)}, element ${row.elementIndex + 1}`,
            text: `“${snippetOf(row.excerpt, 90)}”`,
          }))}
        />
      )}
      {show("spread") && (
        <Wave19Rows
          title="Coverage, gaps, and thirds"
          explanation="Where sequences gather and where they thin out."
          emptyText="No sequences to spread out yet."
          rows={[
            {
              name: "Coverage",
              text: `${summary.coveredElements} of ${summary.elements} elements ` +
                `(${wave17Share(summary.coverageShare)}); ${summary.multiSceneSequences} ` +
                `sequences run across scenes, ${summary.timePassageSequences} carry time-passage wording.`,
            },
            ...report.gaps.map((row) => ({
              name: `Gap before sequence ${row.toSequenceId + 1}`,
              text: `${row.elementsBetween} elements and ${row.scenesBetween} scenes ` +
                `since the sequence before` +
                (row.estimatedPagesBetween === null
                  ? "."
                  : `, near ${formatNumber(row.estimatedPagesBetween, 2)} estimated pages.`),
            })),
            ...report.thirds.map((row) => ({
              name: `Third ${row.third}`,
              text: `${row.sequencesStarting} sequences starting, ${row.shotsStarting} shots, ` +
                `${row.markers} markers, ${row.mentions} mentions.`,
            })),
          ]}
        />
      )}
      {report.method.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderScreenplayMontageDepthReport(report),
          "Copied the montage reading.",
          setStatus,
        )}
      >
        Copy montage reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay camera (cameraDepth) ---------------- */

type CameraView = "all" | "mentions" | "categories" | "framing" | "scenes" | "spread";

const CAMERA_VIEWS: readonly { id: CameraView; name: string; explanation: string }[] = [
  { id: "all", name: "All camera readings", explanation: "Mentions, categories, framing, scenes, and spread together." },
  { id: "mentions", name: "Mentions", explanation: "Each written camera direction, exactly as it stands." },
  { id: "categories", name: "Categories", explanation: "Moves, shots, and viewpoints counted, declared or prose." },
  { id: "framing", name: "Framing wording", explanation: "Scale, angle, verb, direction, modifiers, and subjects." },
  { id: "scenes", name: "Scene coverage", explanation: "Which scenes carry written camera direction, and which not." },
  { id: "spread", name: "Spread and gaps", explanation: "Density, gaps between mentions, and script thirds." },
];

export function CameraSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<CameraView>("all");
  const [includeGeneric, setIncludeGeneric] = useState(true);
  const [excerptChars, setExcerptChars] = useState("");
  const [uncoveredRun, setUncoveredRun] = useState("");
  const [linesPerPage, setLinesPerPage] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<CameraView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayCameraDepthReport(cachedParseFountain(props.documentText), {
          includeGenericCameraMentions: includeGeneric,
          excerptChars: wave18Num(excerptChars),
          uncoveredRunThreshold: wave18Num(uncoveredRun),
          linesPerPage: wave18Num(linesPerPage),
        })
      : null),
    [isScreenplay, props.documentText, includeGeneric, excerptChars, uncoveredRun, linesPerPage],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave27-section" aria-label="Screenplay camera">
        <SectionHeading title="Screenplay camera" explanation="Moves, shots, framing wording, and scene coverage." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as script elements — that would invent
          camera directions that are not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const categoryLabel = (category: string): string =>
    SCREENPLAY_CAMERA_CATEGORY_DEFS.find((def) => def.category === category)?.label
      ?? category.replace(/-/g, " ");
  const countRows = <T extends string>(
    rows: readonly { value: T; count: number; share: number }[],
    prefix: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${String(row.value).replace(/-/g, " ")}`,
    text: `${row.count} counted (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave27-section" aria-label="Screenplay camera">
      <SectionHeading
        title="Camera: directions the page declares"
        explanation="Moves, shots, framing wording, coverage, and gaps."
      />
      <p className="vp-tools-note">
        Only action, transition, and centred elements are
        scanned; camera words in dialogue are something a
        character says. A category is a surface shape of the
        words, never a claim about what a shot does, and page
        counts are estimates. No density here is a target.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which camera reading to show" options={CAMERA_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Count bare camera references",
        text: "Off reports only named moves, shots, scales, and angles.",
        pressed: includeGeneric,
        onToggle: () => setIncludeGeneric((value) => !value),
      })}
      <Wave17TextField id="vp-tools-camera-excerpt" label="Characters kept in excerpts (optional)" value={excerptChars} placeholder="Default 120, kept between 20 and 400" type="number" onChange={setExcerptChars} />
      <Wave17TextField id="vp-tools-camera-uncovered" label="Scenes in a row with none before a note (optional)" value={uncoveredRun} placeholder="Default 4 scenes; a description, not a target" type="number" onChange={setUncoveredRun} />
      <Wave17TextField id="vp-tools-camera-lines" label="Lines per estimated page (optional)" value={linesPerPage} placeholder="Default stated in the reading" type="number" onChange={setLinesPerPage} />

      <div className="vp-tools-stats">
        <StatCard name="Mentions" value={String(summary.mentions)} explanation={`${summary.declared} declared, ${summary.prose} in prose.`} />
        <StatCard name="Categories" value={String(summary.distinctCategories)} explanation={`${summary.distinctScales} scales, ${summary.distinctAngles} angles named.`} />
        <StatCard name="Scene coverage" value={wave17Share(summary.sceneCoverage)} explanation={`${summary.scenesWithCamera} of ${summary.scenes} scenes carry one.`} />
        <StatCard name="Longest uncovered run" value={String(summary.longestUncoveredRun)} explanation="Scenes in a row with no written camera direction." />
      </div>
      {report.observations.map((row, index) => (
        <p key={index} className="vp-tools-note">{row.message}</p>
      ))}

      {show("mentions") && (
        <Wave19Rows
          title="Mentions, one by one"
          explanation="Category, form, framing wording, and placement."
          emptyText="Write a camera direction in action to read it here."
          rows={report.mentions.map((row) => ({
            name: `${categoryLabel(row.category)}, element ${row.elementIndex + 1}`,
            text: `“${row.evidence}” (${row.form}, in ${row.elementType})` +
              (row.scale ? `; scale ${row.scale.replace(/-/g, " ")}` : "") +
              (row.angle ? `; angle ${row.angle.replace(/-/g, " ")}` : "") +
              (row.verb ? `; verb ${row.verb}` : "") +
              (row.direction ? ` ${row.direction}` : "") +
              (row.subject ? `; subject ${row.subject}` : "") +
              `; ${row.placement.replace(/-/g, " ")}` +
              (row.sceneHeading ? ` in ${row.sceneHeading}` : "") +
              `; “${snippetOf(row.excerpt, 90)}”`,
          }))}
        />
      )}
      {show("categories") && (
        <Wave19Rows
          title="Categories counted"
          explanation="Moves, support, viewpoints, and framing kinds."
          emptyText="No camera category counted yet."
          rows={report.categoryRows.filter((row) => row.count > 0).map((row) => ({
            name: row.label,
            text: `${row.count} mentions (${wave17Share(row.shareOfMentions)}), ` +
              `${row.declared} declared, ${row.prose} prose, across ${row.scenes} scenes.`,
          }))}
        />
      )}
      {show("framing") && (
        <Wave19Rows
          title="Scale, angle, verb, and subject"
          explanation="The framing wording each mention carries."
          emptyText="Name a scale, angle, or subject to count it here."
          rows={[
            ...countRows(report.scaleRows, "Scale"),
            ...countRows(report.angleRows, "Angle"),
            ...countRows(report.verbRows, "Verb"),
            ...countRows(report.directionRows, "Direction"),
            ...countRows(report.modifierRows, "Modifier"),
            ...countRows(report.elementTypeRows, "Element"),
            ...countRows(report.formRows, "Form"),
            ...countRows(report.placementRows, "Placement"),
            ...report.subjectRows.map((row) => ({
              name: `Subject: ${row.subject}`,
              text: `${row.count} mentions (${wave17Share(row.shareOfSubjects)} of subjects); ` +
                `categories: ${row.categories.map(categoryLabel).join(", ")}.`,
            })),
          ]}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="Scene by scene"
          explanation="Mentions, kinds, and whether camera opens or closes."
          emptyText="No scenes read in this script yet."
          rows={report.sceneCoverage.map((row) => ({
            name: `${row.sceneNumber ? `${row.sceneNumber} · ` : ""}${row.heading}`,
            text: row.hasCameraDirection
              ? `${row.mentions} mentions (${row.declared} declared, ${row.prose} prose); ` +
                `categories: ${row.categories.map(categoryLabel).join(", ")}` +
                (row.opensWithCamera ? "; opens with camera" : "") +
                (row.closesWithCamera ? "; closes with camera" : "") + "."
              : "No written camera direction in this scene.",
          }))}
        />
      )}
      {show("spread") && (
        <Wave19Rows
          title="Density, gaps, and thirds"
          explanation="Where mentions gather and where they thin out."
          emptyText="No mentions to spread out yet."
          rows={[
            {
              name: "Density",
              text: summary.mentionsPer100ActionWords === null
                ? "No action words to measure against yet."
                : `${formatNumber(summary.mentionsPer100ActionWords, 2)} mentions per ` +
                  `100 action words; ${summary.multiMentionElements} elements carry ` +
                  "more than one mention.",
            },
            ...report.gaps.map((row) => ({
              name: `Gap before element ${row.toElementIndex + 1}`,
              text: `${row.elementsBetween} elements and ${row.scenesCrossed} scenes ` +
                "since the mention before" +
                (row.estimatedPagesBetween === null
                  ? "."
                  : `, near ${formatNumber(row.estimatedPagesBetween, 2)} estimated pages.`),
            })),
            ...report.thirds.map((row) => ({
              name: `Third ${row.third}`,
              text: `${row.mentions} mentions (${row.declared} declared, ${row.prose} prose), ` +
                `${row.distinctCategories} categories, ` +
                `${row.scenesWithCamera} of ${row.scenesStarting} scenes covered.`,
            })),
          ]}
        />
      )}
      {report.method.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderScreenplayCameraDepthReport(report),
          "Copied the camera reading.",
          setStatus,
        )}
      >
        Copy camera reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay sound (screenplay/soundDepth) ---------------- */

type ScreenplaySoundView = "all" | "mentions" | "categories" | "wording" | "scenes" | "spread";

const SCREENPLAY_SOUND_VIEWS: readonly { id: ScreenplaySoundView; name: string; explanation: string }[] = [
  { id: "all", name: "All sound readings", explanation: "Mentions, categories, cue wording, scenes, and spread together." },
  { id: "mentions", name: "Mentions", explanation: "Each written sound cue, exactly as it stands." },
  { id: "categories", name: "Categories", explanation: "Effects, music, silence, and kin counted, declared or prose." },
  { id: "wording", name: "Cue wording", explanation: "Label, source, place, verb, modifiers, and named detail." },
  { id: "scenes", name: "Scene coverage", explanation: "Which scenes carry written sound cues, and which not." },
  { id: "spread", name: "Spread and gaps", explanation: "Density, gaps between mentions, and script thirds." },
];

export function ScreenplaySoundSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<ScreenplaySoundView>("all");
  const [includeGeneric, setIncludeGeneric] = useState(true);
  const [excerptChars, setExcerptChars] = useState("");
  const [uncoveredRun, setUncoveredRun] = useState("");
  const [linesPerPage, setLinesPerPage] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<ScreenplaySoundView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplaySoundDepthReport(cachedParseFountain(props.documentText), {
          includeGenericSoundMentions: includeGeneric,
          excerptChars: wave18Num(excerptChars),
          uncoveredRunThreshold: wave18Num(uncoveredRun),
          linesPerPage: wave18Num(linesPerPage),
        })
      : null),
    [isScreenplay, props.documentText, includeGeneric, excerptChars, uncoveredRun, linesPerPage],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave28-section" aria-label="Screenplay sound">
        <SectionHeading title="Screenplay sound" explanation="Effects, music, silence, cue wording, and scene coverage." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as script elements — that would invent
          sound cues that are not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const categoryLabel = (category: string): string =>
    SCREENPLAY_SOUND_CATEGORY_DEFS.find((def) => def.category === category)?.label
      ?? category.replace(/-/g, " ");
  const countRows = <T extends string>(
    rows: readonly { value: T; count: number; share: number }[],
    prefix: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${String(row.value).replace(/-/g, " ")}`,
    text: `${row.count} counted (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave28-section" aria-label="Screenplay sound">
      <SectionHeading
        title="Sound: cues the page declares"
        explanation="Effects, music, silence, cue wording, coverage, and gaps."
      />
      <p className="vp-tools-note">
        Only action and centred elements are scanned; sound
        words in dialogue are something a character says, and
        transitions belong to the transitions reading. A
        category is a surface shape of the words, never a claim
        about what a cue does, and page counts are estimates.
        No density here is a target.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which sound reading to show" options={SCREENPLAY_SOUND_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Count bare sound references",
        text: "Off reports only named cues, silence, and written sounds.",
        pressed: includeGeneric,
        onToggle: () => setIncludeGeneric((value) => !value),
      })}
      <Wave17TextField id="vp-tools-screenplay-sound-excerpt" label="Characters kept in excerpts (optional)" value={excerptChars} placeholder="Default 120, kept between 20 and 400" type="number" onChange={setExcerptChars} />
      <Wave17TextField id="vp-tools-screenplay-sound-uncovered" label="Scenes in a row with none before a note (optional)" value={uncoveredRun} placeholder="Default 4 scenes; a description, not a target" type="number" onChange={setUncoveredRun} />
      <Wave17TextField id="vp-tools-screenplay-sound-lines" label="Lines per estimated page (optional)" value={linesPerPage} placeholder="Default stated in the reading" type="number" onChange={setLinesPerPage} />

      <div className="vp-tools-stats">
        <StatCard name="Mentions" value={String(summary.mentions)} explanation={`${summary.declared} declared, ${summary.prose} in prose.`} />
        <StatCard name="Categories" value={String(summary.distinctCategories)} explanation={`${summary.distinctLabels} labels, ${summary.distinctDetails} details named.`} />
        <StatCard name="Scene coverage" value={wave17Share(summary.sceneCoverage)} explanation={`${summary.scenesWithSound} of ${summary.scenes} scenes carry one.`} />
        <StatCard name="Longest uncovered run" value={String(summary.longestUncoveredRun)} explanation="Scenes in a row with no written sound cue." />
      </div>
      {report.observations.map((row, index) => (
        <p key={index} className="vp-tools-note">{row.message}</p>
      ))}

      {show("mentions") && (
        <Wave19Rows
          title="Mentions, one by one"
          explanation="Category, form, cue wording, and placement."
          emptyText="Write a sound cue in action to read it here."
          rows={report.mentions.map((row) => ({
            name: `${categoryLabel(row.category)}, element ${row.elementIndex + 1}`,
            text: `“${row.evidence}” (${row.form}, in ${row.elementType})` +
              (row.label ? `; label ${row.label}` : "") +
              (row.source ? `; source ${row.source.replace(/-/g, " ")}` : "") +
              (row.spatial ? `; ${row.spatial.replace(/-/g, " ")}` : "") +
              (row.verb ? `; verb ${row.verb}` : "") +
              (row.modifiers.length > 0 ? `; ${row.modifiers.join(", ")}` : "") +
              (row.detail ? `; detail “${row.detail}”` : "") +
              `; ${row.placement.replace(/-/g, " ")}` +
              (row.sceneHeading ? ` in ${row.sceneHeading}` : "") +
              `; “${snippetOf(row.excerpt, 90)}”`,
          }))}
        />
      )}
      {show("categories") && (
        <Wave19Rows
          title="Categories counted"
          explanation="Effects, music, ambience, silence, and kin."
          emptyText="No sound category counted yet."
          rows={report.categoryRows.filter((row) => row.count > 0).map((row) => ({
            name: row.label,
            text: `${row.count} mentions (${wave17Share(row.shareOfMentions)}), ` +
              `${row.declared} declared, ${row.prose} prose, across ${row.scenes} scenes.`,
          }))}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Label, source, place, and detail"
          explanation="The cue wording each mention carries."
          emptyText="Name a label, source, or detail to count it here."
          rows={[
            ...countRows(report.labelRows, "Label"),
            ...countRows(report.sourceRows, "Source"),
            ...countRows(report.spatialRows, "Place"),
            ...countRows(report.verbRows, "Verb"),
            ...countRows(report.modifierRows, "Modifier"),
            ...countRows(report.elementTypeRows, "Element"),
            ...countRows(report.formRows, "Form"),
            ...countRows(report.casingRows, "Casing"),
            ...countRows(report.placementRows, "Placement"),
            ...report.detailRows.map((row) => ({
              name: `Detail: ${row.detail}`,
              text: `${row.count} mentions (${wave17Share(row.shareOfDetails)} of details); ` +
                `categories: ${row.categories.map(categoryLabel).join(", ")}.`,
            })),
          ]}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="Scene by scene"
          explanation="Mentions, kinds, and whether sound opens or closes."
          emptyText="No scenes read in this script yet."
          rows={report.sceneCoverage.map((row) => ({
            name: `${row.sceneNumber ? `${row.sceneNumber} · ` : ""}${row.heading}`,
            text: row.hasSoundCue
              ? `${row.mentions} mentions (${row.declared} declared, ${row.prose} prose); ` +
                `categories: ${row.categories.map(categoryLabel).join(", ")}` +
                (row.labels.length > 0 ? `; labels: ${row.labels.join(", ")}` : "") +
                (row.opensWithSound ? "; opens with sound" : "") +
                (row.closesWithSound ? "; closes with sound" : "") + "."
              : "No written sound cue in this scene.",
          }))}
        />
      )}
      {show("spread") && (
        <Wave19Rows
          title="Density, gaps, and thirds"
          explanation="Where mentions gather and where they thin out."
          emptyText="No mentions to spread out yet."
          rows={[
            {
              name: "Density",
              text: summary.mentionsPer100ActionWords === null
                ? "No action words to measure against yet."
                : `${formatNumber(summary.mentionsPer100ActionWords, 2)} mentions per ` +
                  `100 action words; ${summary.multiMentionElements} elements carry ` +
                  "more than one mention.",
            },
            ...report.gaps.map((row) => ({
              name: `Gap before element ${row.toElementIndex + 1}`,
              text: `${row.elementsBetween} elements and ${row.scenesCrossed} scenes ` +
                "since the mention before" +
                (row.estimatedPagesBetween === null
                  ? "."
                  : `, near ${formatNumber(row.estimatedPagesBetween, 2)} estimated pages.`),
            })),
            ...report.thirds.map((row) => ({
              name: `Third ${row.third}`,
              text: `${row.mentions} mentions (${row.declared} declared, ${row.prose} prose), ` +
                `${row.distinctCategories} categories, ${row.distinctLabels} labels, ` +
                `${row.scenesWithSound} of ${row.scenesStarting} scenes covered.`,
            })),
          ]}
        />
      )}
      {report.method.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderScreenplaySoundDepthReport(report),
          "Copied the sound reading.",
          setStatus,
        )}
      >
        Copy sound reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay lighting (screenplay/lightingDepth) ---------------- */

type ScreenplayLightingView = "all" | "mentions" | "categories" | "wording" | "scenes" | "spread";

const SCREENPLAY_LIGHTING_VIEWS: readonly { id: ScreenplayLightingView; name: string; explanation: string }[] = [
  { id: "all", name: "All lighting readings", explanation: "Mentions, categories, cue wording, scenes, and spread together." },
  { id: "mentions", name: "Mentions", explanation: "Each written lighting cue, exactly as it stands." },
  { id: "categories", name: "Categories", explanation: "Daylight, shadow, darkness, and kin counted, declared or prose." },
  { id: "wording", name: "Cue wording", explanation: "Label, source, tone, place, verb, modifiers, named detail." },
  { id: "scenes", name: "Scene coverage", explanation: "Which scenes carry written lighting cues, and which not." },
  { id: "spread", name: "Spread and gaps", explanation: "Density, gaps between mentions, and script thirds." },
];

export function ScreenplayLightingSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<ScreenplayLightingView>("all");
  const [includeGeneric, setIncludeGeneric] = useState(true);
  const [excerptChars, setExcerptChars] = useState("");
  const [uncoveredRun, setUncoveredRun] = useState("");
  const [linesPerPage, setLinesPerPage] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<ScreenplayLightingView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayLightingDepthReport(cachedParseFountain(props.documentText), {
          includeGenericLightMentions: includeGeneric,
          excerptChars: wave18Num(excerptChars),
          uncoveredRunThreshold: wave18Num(uncoveredRun),
          linesPerPage: wave18Num(linesPerPage),
        })
      : null),
    [isScreenplay, props.documentText, includeGeneric, excerptChars, uncoveredRun, linesPerPage],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave29-section" aria-label="Screenplay lighting">
        <SectionHeading title="Screenplay lighting" explanation="Cues, sources, tones, shadow, darkness, and scene coverage." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as script elements — that would invent
          lighting cues that are not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const categoryLabel = (category: string): string =>
    SCREENPLAY_LIGHTING_CATEGORY_DEFS.find((def) => def.category === category)?.label
      ?? category.replace(/-/g, " ");
  const countRows = <T extends string>(
    rows: readonly { value: T; count: number; share: number }[],
    prefix: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${String(row.value).replace(/-/g, " ")}`,
    text: `${row.count} counted (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave29-section" aria-label="Screenplay lighting">
      <SectionHeading
        title="Lighting: cues the page declares"
        explanation="Sources, tones, shadow, darkness, coverage, and gaps."
      />
      <p className="vp-tools-note">
        Only action and centred elements are scanned; lighting
        words in dialogue are something a character says, a
        slugline&apos;s night or dawn belongs to other readings,
        and transitions are not scanned. A category is a
        surface shape of the words, never a claim about what
        a cue does, and page counts are estimates. No density
        here is a target.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which lighting reading to show" options={SCREENPLAY_LIGHTING_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Count bare light references",
        text: "Off reports only named sources, shadow, darkness, and cues.",
        pressed: includeGeneric,
        onToggle: () => setIncludeGeneric((value) => !value),
      })}
      <Wave17TextField id="vp-tools-screenplay-lighting-excerpt" label="Characters kept in excerpts (optional)" value={excerptChars} placeholder="Default 120, kept between 20 and 400" type="number" onChange={setExcerptChars} />
      <Wave17TextField id="vp-tools-screenplay-lighting-uncovered" label="Scenes in a row with none before a note (optional)" value={uncoveredRun} placeholder="Default 4 scenes; a description, not a target" type="number" onChange={setUncoveredRun} />
      <Wave17TextField id="vp-tools-screenplay-lighting-lines" label="Lines per estimated page (optional)" value={linesPerPage} placeholder="Default stated in the reading" type="number" onChange={setLinesPerPage} />

      <div className="vp-tools-stats">
        <StatCard name="Mentions" value={String(summary.mentions)} explanation={`${summary.declared} declared, ${summary.prose} in prose.`} />
        <StatCard name="Categories" value={String(summary.distinctCategories)} explanation={`${summary.distinctSources} sources, ${summary.distinctTones} tones.`} />
        <StatCard name="Scene coverage" value={wave17Share(summary.sceneCoverage)} explanation={`${summary.scenesWithLighting} of ${summary.scenes} scenes carry one.`} />
        <StatCard name="Longest uncovered run" value={String(summary.longestUncoveredRun)} explanation="Scenes in a row with no written lighting cue." />
      </div>
      {report.observations.map((row, index) => (
        <p key={index} className="vp-tools-note">{row.message}</p>
      ))}

      {show("mentions") && (
        <Wave19Rows
          title="Mentions, one by one"
          explanation="Category, form, cue wording, and placement."
          emptyText="Write a lighting cue in action to read it here."
          rows={report.mentions.map((row) => ({
            name: `${categoryLabel(row.category)}, element ${row.elementIndex + 1}`,
            text: `“${row.evidence}” (${row.form}, in ${row.elementType})` +
              (row.label ? `; label ${row.label}` : "") +
              (row.source ? `; source ${row.source.replace(/-/g, " ")}` : "") +
              (row.tone ? `; tone ${row.tone}` : "") +
              (row.spatial ? `; ${row.spatial.replace(/-/g, " ")}` : "") +
              (row.verb ? `; verb ${row.verb}` : "") +
              (row.modifiers.length > 0 ? `; ${row.modifiers.join(", ")}` : "") +
              (row.detail ? `; detail “${row.detail}”` : "") +
              `; ${row.placement.replace(/-/g, " ")}` +
              (row.sceneHeading ? ` in ${row.sceneHeading}` : "") +
              `; “${snippetOf(row.excerpt, 90)}”`,
          }))}
        />
      )}
      {show("categories") && (
        <Wave19Rows
          title="Categories counted"
          explanation="Daylight, candlelight, shadow, darkness, and kin."
          emptyText="No lighting category counted yet."
          rows={report.categoryRows.filter((row) => row.count > 0).map((row) => ({
            name: row.label,
            text: `${row.count} mentions (${wave17Share(row.shareOfMentions)}), ` +
              `${row.declared} declared, ${row.prose} prose, across ${row.scenes} scenes.`,
          }))}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Label, source, tone, place, and detail"
          explanation="The cue wording each mention carries."
          emptyText="Name a label, source, or detail to count it here."
          rows={[
            ...countRows(report.labelRows, "Label"),
            ...countRows(report.sourceRows, "Source"),
            ...countRows(report.toneRows, "Tone"),
            ...countRows(report.spatialRows, "Place"),
            ...countRows(report.verbRows, "Verb"),
            ...countRows(report.modifierRows, "Modifier"),
            ...countRows(report.elementTypeRows, "Element"),
            ...countRows(report.formRows, "Form"),
            ...countRows(report.casingRows, "Casing"),
            ...countRows(report.placementRows, "Placement"),
            ...report.detailRows.map((row) => ({
              name: `Detail: ${row.detail}`,
              text: `${row.count} mentions (${wave17Share(row.shareOfDetails)} of details); ` +
                `categories: ${row.categories.map(categoryLabel).join(", ")}.`,
            })),
          ]}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="Scene by scene"
          explanation="Mentions, kinds, and whether lighting opens or closes."
          emptyText="No scenes read in this script yet."
          rows={report.sceneCoverage.map((row) => ({
            name: `${row.sceneNumber ? `${row.sceneNumber} · ` : ""}${row.heading}`,
            text: row.hasLighting
              ? `${row.mentions} mentions (${row.declared} declared, ${row.prose} prose); ` +
                `categories: ${row.categories.map(categoryLabel).join(", ")}` +
                (row.sources.length > 0 ? `; sources: ${row.sources.join(", ")}` : "") +
                (row.tones.length > 0 ? `; tones: ${row.tones.join(", ")}` : "") +
                (row.opensWithLighting ? "; opens with lighting" : "") +
                (row.closesWithLighting ? "; closes with lighting" : "") + "."
              : "No written lighting cue in this scene.",
          }))}
        />
      )}
      {show("spread") && (
        <Wave19Rows
          title="Density, gaps, and thirds"
          explanation="Where mentions gather and where they thin out."
          emptyText="No mentions to spread out yet."
          rows={[
            {
              name: "Density",
              text: summary.mentionsPer100ActionWords === null
                ? "No action words to measure against yet."
                : `${formatNumber(summary.mentionsPer100ActionWords, 2)} mentions per ` +
                  `100 action words; ${summary.multiMentionElements} elements carry ` +
                  "more than one mention.",
            },
            ...report.gaps.map((row) => ({
              name: `Gap before element ${row.toElementIndex + 1}`,
              text: `${row.elementsBetween} elements and ${row.scenesCrossed} scenes ` +
                "since the mention before" +
                (row.estimatedPagesBetween === null
                  ? "."
                  : `, near ${formatNumber(row.estimatedPagesBetween, 2)} estimated pages.`),
            })),
            ...report.thirds.map((row) => ({
              name: `Third ${row.third}`,
              text: `${row.mentions} mentions (${row.declared} declared, ${row.prose} prose), ` +
                `${row.distinctCategories} categories, ${row.distinctSources} sources, ` +
                `${row.scenesWithLighting} of ${row.scenesStarting} scenes covered.`,
            })),
          ]}
        />
      )}
      {report.method.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderScreenplayLightingDepthReport(report),
          "Copied the lighting reading.",
          setStatus,
        )}
      >
        Copy lighting reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay costume (screenplay/costumeDepth) ---------------- */

type ScreenplayCostumeView = "all" | "mentions" | "categories" | "wording" | "scenes" | "spread";

const SCREENPLAY_COSTUME_VIEWS: readonly { id: ScreenplayCostumeView; name: string; explanation: string }[] = [
  { id: "all", name: "All costume readings", explanation: "Mentions, categories, cue wording, scenes, and spread together." },
  { id: "mentions", name: "Mentions", explanation: "Each written costume cue, exactly as it stands." },
  { id: "categories", name: "Categories", explanation: "Outfits, uniforms, dresses, and kin counted, declared or prose." },
  { id: "wording", name: "Cue wording", explanation: "Label, material, colour, body place, verb, modifiers, detail." },
  { id: "scenes", name: "Scene coverage", explanation: "Which scenes carry written costume cues, and which not." },
  { id: "spread", name: "Spread and gaps", explanation: "Density, gaps between mentions, and script thirds." },
];

export function ScreenplayCostumeSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<ScreenplayCostumeView>("all");
  const [includeGeneric, setIncludeGeneric] = useState(true);
  const [excerptChars, setExcerptChars] = useState("");
  const [uncoveredRun, setUncoveredRun] = useState("");
  const [linesPerPage, setLinesPerPage] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<ScreenplayCostumeView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayCostumeDepthReport(cachedParseFountain(props.documentText), {
          includeGenericGarmentMentions: includeGeneric,
          excerptChars: wave18Num(excerptChars),
          uncoveredRunThreshold: wave18Num(uncoveredRun),
          linesPerPage: wave18Num(linesPerPage),
        })
      : null),
    [isScreenplay, props.documentText, includeGeneric, excerptChars, uncoveredRun, linesPerPage],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave30-section" aria-label="Screenplay costume">
        <SectionHeading title="Screenplay costume" explanation="Garments, materials, colours, body places, and scene coverage." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as script elements — that would invent
          costume cues that are not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const categoryLabel = (category: string): string =>
    SCREENPLAY_COSTUME_CATEGORY_DEFS.find((def) => def.category === category)?.label
      ?? category.replace(/-/g, " ");
  const countRows = <T extends string>(
    rows: readonly { value: T; count: number; share: number }[],
    prefix: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${String(row.value).replace(/-/g, " ")}`,
    text: `${row.count} counted (${wave17Share(row.share)}).`,
  }));

  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave30-section" aria-label="Screenplay costume">
      <SectionHeading
        title="Costume: garments the page declares"
        explanation="Materials, colours, body places, coverage, and gaps."
      />
      <p className="vp-tools-note">
        Only action and centred elements are scanned; costume
        words in dialogue are something a character says, a
        character cue is an introduction, and transitions are
        not scanned. A category is a surface shape of the
        words, never a claim about what a cue does, and page
        counts are estimates. No density here is a target.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which costume reading to show" options={SCREENPLAY_COSTUME_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Count bare garment references",
        text: "Off reports only named garments, outfits, changes, and cues.",
        pressed: includeGeneric,
        onToggle: () => setIncludeGeneric((value) => !value),
      })}
      <Wave17TextField id="vp-tools-screenplay-costume-excerpt" label="Characters kept in excerpts (optional)" value={excerptChars} placeholder="Default 120, kept between 20 and 400" type="number" onChange={setExcerptChars} />
      <Wave17TextField id="vp-tools-screenplay-costume-uncovered" label="Scenes in a row with none before a note (optional)" value={uncoveredRun} placeholder="Default 4 scenes; a description, not a target" type="number" onChange={setUncoveredRun} />
      <Wave17TextField id="vp-tools-screenplay-costume-lines" label="Lines per estimated page (optional)" value={linesPerPage} placeholder="Default stated in the reading" type="number" onChange={setLinesPerPage} />

      <div className="vp-tools-stats">
        <StatCard name="Mentions" value={String(summary.mentions)} explanation={`${summary.declared} declared, ${summary.prose} in prose.`} />
        <StatCard name="Categories" value={String(summary.distinctCategories)} explanation={`${summary.distinctMaterials} materials, ${summary.distinctColours} colours.`} />
        <StatCard name="Scene coverage" value={wave17Share(summary.sceneCoverage)} explanation={`${summary.scenesWithCostume} of ${summary.scenes} scenes carry one.`} />
        <StatCard name="Longest uncovered run" value={String(summary.longestUncoveredRun)} explanation="Scenes in a row with no written costume cue." />
      </div>
      {report.observations.map((row, index) => (
        <p key={index} className="vp-tools-note">{row.message}</p>
      ))}

      {show("mentions") && (
        <Wave19Rows
          title="Mentions, one by one"
          explanation="Category, form, cue wording, and placement."
          emptyText="Write a costume cue in action to read it here."
          rows={report.mentions.map((row) => ({
            name: `${categoryLabel(row.category)}, element ${row.elementIndex + 1}`,
            text: `“${row.evidence}” (${row.form}, in ${row.elementType})` +
              (row.label ? `; label ${row.label}` : "") +
              (row.material ? `; material ${row.material.replace(/-/g, " ")}` : "") +
              (row.colour ? `; colour ${row.colour}` : "") +
              (row.bodyPlace ? `; ${row.bodyPlace.replace(/-/g, " ")}` : "") +
              (row.verb ? `; verb ${row.verb}` : "") +
              (row.modifiers.length > 0 ? `; ${row.modifiers.join(", ")}` : "") +
              (row.detail ? `; detail “${row.detail}”` : "") +
              `; ${row.placement.replace(/-/g, " ")}` +
              (row.sceneHeading ? ` in ${row.sceneHeading}` : "") +
              `; “${snippetOf(row.excerpt, 90)}”`,
          }))}
        />
      )}
      {show("categories") && (
        <Wave19Rows
          title="Categories counted"
          explanation="Outfits, uniforms, footwear, accessories, and kin."
          emptyText="No costume category counted yet."
          rows={report.categoryRows.filter((row) => row.count > 0).map((row) => ({
            name: row.label,
            text: `${row.count} mentions (${wave17Share(row.shareOfMentions)}), ` +
              `${row.declared} declared, ${row.prose} prose, across ${row.scenes} scenes.`,
          }))}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Label, material, colour, place, and detail"
          explanation="The cue wording each mention carries."
          emptyText="Name a label, material, or detail to count it here."
          rows={[
            ...countRows(report.labelRows, "Label"),
            ...countRows(report.materialRows, "Material"),
            ...countRows(report.colourRows, "Colour"),
            ...countRows(report.bodyPlaceRows, "Body place"),
            ...countRows(report.verbRows, "Verb"),
            ...countRows(report.modifierRows, "Modifier"),
            ...countRows(report.elementTypeRows, "Element"),
            ...countRows(report.formRows, "Form"),
            ...countRows(report.casingRows, "Casing"),
            ...countRows(report.placementRows, "Placement"),
            ...report.detailRows.map((row) => ({
              name: `Detail: ${row.detail}`,
              text: `${row.count} mentions (${wave17Share(row.shareOfDetails)} of details); ` +
                `categories: ${row.categories.map(categoryLabel).join(", ")}.`,
            })),
          ]}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="Scene by scene"
          explanation="Mentions, kinds, and whether costume opens or closes."
          emptyText="No scenes read in this script yet."
          rows={report.sceneCoverage.map((row) => ({
            name: `${row.sceneNumber ? `${row.sceneNumber} · ` : ""}${row.heading}`,
            text: row.hasCostume
              ? `${row.mentions} mentions (${row.declared} declared, ${row.prose} prose); ` +
                `categories: ${row.categories.map(categoryLabel).join(", ")}` +
                (row.materials.length > 0 ? `; materials: ${row.materials.join(", ")}` : "") +
                (row.colours.length > 0 ? `; colours: ${row.colours.join(", ")}` : "") +
                (row.verbs.length > 0 ? `; verbs: ${row.verbs.join(", ")}` : "") +
                (row.opensWithCostume ? "; opens with costume" : "") +
                (row.closesWithCostume ? "; closes with costume" : "") + "."
              : "No written costume cue in this scene.",
          }))}
        />
      )}
      {show("spread") && (
        <Wave19Rows
          title="Density, gaps, and thirds"
          explanation="Where mentions gather and where they thin out."
          emptyText="No mentions to spread out yet."
          rows={[
            {
              name: "Density",
              text: summary.mentionsPer100ActionWords === null
                ? "No action words to measure against yet."
                : `${formatNumber(summary.mentionsPer100ActionWords, 2)} mentions per ` +
                  `100 action words; ${summary.multiMentionElements} elements carry ` +
                  "more than one mention.",
            },
            ...report.gaps.map((row) => ({
              name: `Gap before element ${row.toElementIndex + 1}`,
              text: `${row.elementsBetween} elements and ${row.scenesCrossed} scenes ` +
                "since the mention before" +
                (row.estimatedPagesBetween === null
                  ? "."
                  : `, near ${formatNumber(row.estimatedPagesBetween, 2)} estimated pages.`),
            })),
            ...report.thirds.map((row) => ({
              name: `Third ${row.third}`,
              text: `${row.mentions} mentions (${row.declared} declared, ${row.prose} prose), ` +
                `${row.distinctCategories} categories, ${row.distinctMaterials} materials, ` +
                `${row.scenesWithCostume} of ${row.scenesStarting} scenes covered.`,
            })),
          ]}
        />
      )}
      {report.method.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderScreenplayCostumeDepthReport(report),
          "Copied the costume reading.",
          setStatus,
        )}
      >
        Copy costume reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay prop (screenplay/propDepth) ---------------- */

type ScreenplayPropView = "all" | "mentions" | "categories"
  | "wording" | "scenes" | "spread";

const SCREENPLAY_PROP_VIEWS: readonly {
  id: ScreenplayPropView; name: string; explanation: string;
}[] = [
  { id: "all", name: "All prop readings",
    explanation: "Mentions, categories, cue wording, scenes, and spread together." },
  { id: "mentions", name: "Mentions",
    explanation: "Each written prop cue, exactly as it stands." },
  { id: "categories", name: "Categories",
    explanation: "Documents, containers, tools, and kin counted, declared or prose." },
  { id: "wording", name: "Cue wording",
    explanation: "Label, material, colour, place, verb, modifiers, detail." },
  { id: "scenes", name: "Scene coverage",
    explanation: "Which scenes carry written prop cues, and which not." },
  { id: "spread", name: "Spread and gaps",
    explanation: "Density, gaps between mentions, and script thirds." },
];

export function ScreenplayPropSection(
  props: { documentText: string; docType: string },
): JSX.Element {
  const [view, setView] = useState<ScreenplayPropView>("all");
  const [includeGeneric, setIncludeGeneric] = useState(true);
  const [excerptChars, setExcerptChars] = useState("");
  const [uncoveredRun, setUncoveredRun] = useState("");
  const [linesPerPage, setLinesPerPage] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<ScreenplayPropView, "all">): boolean =>
    view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayPropDepthReport(
          cachedParseFountain(props.documentText), {
            includeGenericObjectMentions: includeGeneric,
            excerptChars: wave18Num(excerptChars),
            uncoveredRunThreshold: wave18Num(uncoveredRun),
            linesPerPage: wave18Num(linesPerPage),
          })
      : null),
    [isScreenplay, props.documentText, includeGeneric,
      excerptChars, uncoveredRun, linesPerPage],
  );

  if (!isScreenplay || report === null) {
    return (
      <section
        className="vp-tools-stack vp-tools-depth-section vp-tools-wave31-section"
        aria-label="Screenplay props"
      >
        <SectionHeading
          title="Screenplay props"
          explanation="Objects, materials, colours, places, and scene coverage."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as script elements — that would invent
          prop cues that are not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const categoryLabel = (category: string): string =>
    SCREENPLAY_PROP_CATEGORY_DEFS
      .find((def) => def.category === category)?.label
      ?? category.replace(/-/g, " ");
  const countRows = <T extends string>(
    rows: readonly { value: T; count: number; share: number }[],
    prefix: string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: `${prefix}: ${String(row.value).replace(/-/g, " ")}`,
    text: `${row.count} counted (${wave17Share(row.share)}).`,
  }));

  return (
    <section
      className="vp-tools-stack vp-tools-depth-section vp-tools-wave31-section"
      aria-label="Screenplay props"
    >
      <SectionHeading
        title="Props: objects the page declares"
        explanation="Materials, colours, places, coverage, and gaps."
      />
      <p className="vp-tools-note">
        Only action and centred elements are scanned; prop
        words in dialogue are something a character says, a
        character cue is an introduction, and transitions are
        not scanned. A category is a surface shape of the
        words, never a claim about what a cue does, and page
        counts are estimates. No density here is a measure
        to meet.
      </p>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      <Wave17Choices
        label="Which prop reading to show"
        options={SCREENPLAY_PROP_VIEWS} value={view} onPick={setView}
      />
      {wave18Toggle({
        label: "Count bare object references",
        text: "Off reports only named objects, handling wording, and cues.",
        pressed: includeGeneric,
        onToggle: () => setIncludeGeneric((value) => !value),
      })}
      <Wave17TextField
        id="vp-tools-screenplay-prop-excerpt"
        label="Characters kept in excerpts (optional)"
        value={excerptChars}
        placeholder="Default 120, kept between 20 and 400"
        type="number" onChange={setExcerptChars}
      />
      <Wave17TextField
        id="vp-tools-screenplay-prop-uncovered"
        label="Scenes in a row with none before a note (optional)"
        value={uncoveredRun}
        placeholder="Default 4 scenes; a description only"
        type="number" onChange={setUncoveredRun}
      />
      <Wave17TextField
        id="vp-tools-screenplay-prop-lines"
        label="Lines per estimated page (optional)"
        value={linesPerPage}
        placeholder="Default stated in the reading"
        type="number" onChange={setLinesPerPage}
      />

      <div className="vp-tools-stats">
        <StatCard
          name="Mentions" value={String(summary.mentions)}
          explanation={
            `${summary.declared} declared, ${summary.prose} in prose.`}
        />
        <StatCard
          name="Categories"
          value={String(summary.distinctCategories)}
          explanation={
            `${summary.distinctMaterials} materials, ` +
            `${summary.distinctColours} colours.`}
        />
        <StatCard
          name="Scene coverage"
          value={wave17Share(summary.sceneCoverage)}
          explanation={
            `${summary.scenesWithProp} of ${summary.scenes} ` +
            "scenes carry one."}
        />
        <StatCard
          name="Longest uncovered run"
          value={String(summary.longestUncoveredRun)}
          explanation="Scenes in a row with no written prop cue."
        />
      </div>
      {report.observations.map((row, index) => (
        <p key={index} className="vp-tools-note">{row.message}</p>
      ))}

      {show("mentions") && (
        <Wave19Rows
          title="Mentions, one by one"
          explanation="Category, form, cue wording, and placement."
          emptyText="Write a prop cue in action to read it here."
          rows={report.mentions.map((row) => ({
            name: `${categoryLabel(row.category)}, ` +
              `element ${row.elementIndex + 1}`,
            text: `“${row.evidence}” (${row.form}, in ` +
              `${row.elementType})` +
              (row.label ? `; label ${row.label}` : "") +
              (row.material
                ? `; material ${row.material.replace(/-/g, " ")}`
                : "") +
              (row.colour ? `; colour ${row.colour}` : "") +
              (row.place
                ? `; place ${row.place.replace(/-/g, " ")}` : "") +
              (row.verb ? `; verb ${row.verb}` : "") +
              (row.modifiers.length > 0
                ? `; ${row.modifiers.join(", ")}` : "") +
              (row.detail ? `; detail “${row.detail}”` : "") +
              `; ${row.placement.replace(/-/g, " ")}` +
              (row.sceneHeading ? ` in ${row.sceneHeading}` : "") +
              `; “${snippetOf(row.excerpt, 90)}”`,
          }))}
        />
      )}
      {show("categories") && (
        <Wave19Rows
          title="Categories counted"
          explanation="Documents, containers, tools, valuables, and kin."
          emptyText="No prop category counted yet."
          rows={report.categoryRows
            .filter((row) => row.count > 0).map((row) => ({
              name: row.label,
              text: `${row.count} mentions ` +
                `(${wave17Share(row.shareOfMentions)}), ` +
                `${row.declared} declared, ${row.prose} prose, ` +
                `across ${row.scenes} scenes.`,
            }))}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Label, material, colour, place, and detail"
          explanation="The cue wording each mention carries."
          emptyText="Name a label, material, or detail to count it here."
          rows={[
            ...countRows(report.labelRows, "Label"),
            ...countRows(report.materialRows, "Material"),
            ...countRows(report.colourRows, "Colour"),
            ...countRows(report.placeRows, "Place"),
            ...countRows(report.verbRows, "Verb"),
            ...countRows(report.modifierRows, "Modifier"),
            ...countRows(report.elementTypeRows, "Element"),
            ...countRows(report.formRows, "Form"),
            ...countRows(report.casingRows, "Casing"),
            ...countRows(report.placementRows, "Placement"),
            ...report.detailRows.map((row) => ({
              name: `Detail: ${row.detail}`,
              text: `${row.count} mentions ` +
                `(${wave17Share(row.shareOfDetails)} of details); ` +
                `categories: ${row.categories
                  .map(categoryLabel).join(", ")}.`,
            })),
          ]}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="Scene by scene"
          explanation="Mentions, kinds, and whether a prop opens or closes."
          emptyText="No scenes read in this script yet."
          rows={report.sceneCoverage.map((row) => ({
            name: `${row.sceneNumber ? `${row.sceneNumber} · ` : ""}` +
              `${row.heading}`,
            text: row.hasProp
              ? `${row.mentions} mentions (${row.declared} ` +
                `declared, ${row.prose} prose); categories: ` +
                `${row.categories.map(categoryLabel).join(", ")}` +
                (row.materials.length > 0
                  ? `; materials: ${row.materials.join(", ")}` : "") +
                (row.colours.length > 0
                  ? `; colours: ${row.colours.join(", ")}` : "") +
                (row.verbs.length > 0
                  ? `; verbs: ${row.verbs.join(", ")}` : "") +
                (row.details.length > 0
                  ? `; details: ${row.details.join(", ")}` : "") +
                (row.opensWithProp ? "; opens with a prop" : "") +
                (row.closesWithProp ? "; closes with a prop" : "") +
                "."
              : "No written prop cue in this scene.",
          }))}
        />
      )}
      {show("spread") && (
        <Wave19Rows
          title="Density, gaps, and thirds"
          explanation="Where mentions gather and where they thin out."
          emptyText="No mentions to spread out yet."
          rows={[
            {
              name: "Density",
              text: summary.mentionsPer100ActionWords === null
                ? "No action words to measure against yet."
                : `${formatNumber(
                    summary.mentionsPer100ActionWords, 2)} ` +
                  `mentions per 100 action words; ` +
                  `${summary.multiMentionElements} elements carry ` +
                  "more than one mention.",
            },
            ...report.gaps.map((row) => ({
              name: `Gap before element ${row.toElementIndex + 1}`,
              text: `${row.elementsBetween} elements and ` +
                `${row.scenesCrossed} scenes since the mention ` +
                "before" +
                (row.estimatedPagesBetween === null
                  ? "."
                  : `, near ${formatNumber(
                      row.estimatedPagesBetween, 2)} ` +
                    "estimated pages."),
            })),
            ...report.thirds.map((row) => ({
              name: `Third ${row.third}`,
              text: `${row.mentions} mentions (${row.declared} ` +
                `declared, ${row.prose} prose), ` +
                `${row.distinctCategories} categories, ` +
                `${row.distinctMaterials} materials, ` +
                `${row.scenesWithProp} of ${row.scenesStarting} ` +
                "scenes covered.",
            })),
          ]}
        />
      )}
      {report.method.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderScreenplayPropDepthReport(report),
          "Copied the prop reading.",
          setStatus,
        )}
      >
        Copy prop reading
      </button>
    </section>
  );
}

export function ScreenplayVehicleSection(
  props: { documentText: string; docType: string },
): JSX.Element {
  const [includeGeneric, setIncludeGeneric] = useState(true);
  const [includeParts, setIncludeParts] = useState(true);
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayVehicleDepthReport(cachedParseFountain(props.documentText), {
          includeGenericVehicleMentions: includeGeneric,
          includeVehicleParts: includeParts,
        })
      : null),
    [isScreenplay, props.documentText, includeGeneric, includeParts]);
  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave32-section"
        aria-label="Screenplay vehicles">
        <SectionHeading title="Screenplay vehicles"
          explanation="Vehicle wording, colours, powers, places, and scene coverage." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed as
          script elements — that would invent vehicle cues that are not there.
        </p>
      </section>
    );
  }
  const { summary } = report;
  const categoryLabel = (category: string): string =>
    SCREENPLAY_VEHICLE_CATEGORY_DEFS.find((def) => def.category === category)?.label
    ?? category.replace(/-/g, " ");
  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave32-section"
      aria-label="Screenplay vehicles">
      <SectionHeading title="Vehicles: vehicle wording the page declares"
        explanation="Categories, colours, powers, places, coverage, and gaps." />
      <p className="vp-tools-note">
        Only action and centred elements are scanned; vehicle words in
        dialogue are something a character says, a slugline naming a car
        is a place, and transitions are not scanned. A category is a
        surface shape of the words, never a claim about what a cue does,
        and page counts are estimates.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {wave18Toggle({
        label: "Count bare vehicle references",
        text: "Off reports only named vehicles, parts, driving wording, and cues.",
        pressed: includeGeneric, onToggle: () => setIncludeGeneric((v) => !v),
      })}
      {wave18Toggle({
        label: "Count vehicle parts",
        text: "Steering wheels and headlights, counted as parts, not whole vehicles.",
        pressed: includeParts, onToggle: () => setIncludeParts((v) => !v),
      })}
      <div className="vp-tools-stats">
        <StatCard name="Vehicle mentions" value={String(summary.mentions)}
          explanation={`${summary.declared} declared cues, ${summary.prose} in prose.`} />
        <StatCard name="Scenes with a vehicle cue" value={String(summary.scenesWithVehicle)}
          explanation={`Of ${summary.scenes} scenes (${wave17Share(summary.sceneCoverage)}).`} />
        <StatCard name="Longest run without one" value={String(summary.longestUncoveredRun)}
          explanation="Scenes in a row carrying no written vehicle cue." />
      </div>
      <Wave32Rows label="Categories" empty="No vehicle wording in action or centred elements."
        rows={report.byCategory.filter((row) => row.count > 0).map((row) => ({
          name: categoryLabel(row.category),
          text: `${row.count} counted (${wave17Share(row.share)}) in ${row.scenes} scenes.`,
        }))} />
      <Wave32Rows label="Mentions" empty="No mentions to list."
        rows={report.mentions.map((item) => ({
          name: `“${item.evidence}” — ${categoryLabel(item.category)}`,
          text: `${item.form} wording` +
            (item.sceneIndex === null ? ", before the first scene" : `, scene ${item.sceneIndex}`) +
            (item.colour ? `; colour ${item.colour}` : "") +
            (item.power ? `; power ${item.power}` : "") +
            (item.place ? `; place ${item.place.replace(/-/g, " ")}` : "") + ".",
        }))} />
      <Wave32Rows label="Observations" empty="Nothing to note."
        rows={report.observations.map((item) => ({ name: "Observation", text: item.message }))} />
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(renderScreenplayVehicleDepthReport(report),
          "Copied the vehicle reading.", setStatus)}>
        Copy vehicle reading
      </button>
    </section>
  );
}

export function ScreenplayAnimalSection(
  props: { documentText: string; docType: string },
): JSX.Element {
  const [includeGeneric, setIncludeGeneric] = useState(true);
  const [includeParts, setIncludeParts] = useState(true);
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayAnimalDepthReport(cachedParseFountain(props.documentText), {
          includeGenericAnimalMentions: includeGeneric,
          includeAnimalParts: includeParts,
        })
      : null),
    [isScreenplay, props.documentText, includeGeneric, includeParts]);
  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave33-section"
        aria-label="Screenplay animals">
        <SectionHeading title="Screenplay animals"
          explanation="Animal wording, species, colours, places, and scene coverage." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed as
          script elements — that would invent animal cues that are not there.
        </p>
      </section>
    );
  }
  const { summary } = report;
  const categoryLabel = (category: string): string =>
    SCREENPLAY_ANIMAL_CATEGORY_DEFS.find((def) => def.category === category)?.label
    ?? category.replace(/-/g, " ");
  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave33-section"
      aria-label="Screenplay animals">
      <SectionHeading title="Animals: animal wording the page declares"
        explanation="Categories, species, colours, places, coverage, and gaps." />
      <p className="vp-tools-note">
        Only action and centred elements are scanned; animal words in
        dialogue are something a character says, a slugline naming a
        stable is a place, and transitions are not scanned. A category
        is a surface shape of the words, never a claim about what a cue
        does, and page counts are estimates.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {wave18Toggle({
        label: "Count bare animal references",
        text: "Off reports only named animals, parts, signs, actions, and cues.",
        pressed: includeGeneric, onToggle: () => setIncludeGeneric((v) => !v),
      })}
      {wave18Toggle({
        label: "Count animal parts",
        text: "Tails and manes, counted as parts, not whole animals.",
        pressed: includeParts, onToggle: () => setIncludeParts((v) => !v),
      })}
      <div className="vp-tools-stats">
        <StatCard name="Animal mentions" value={String(summary.mentions)}
          explanation={`${summary.declared} declared cues, ${summary.prose} in prose.`} />
        <StatCard name="Scenes with an animal cue" value={String(summary.scenesWithAnimal)}
          explanation={`Of ${summary.scenes} scenes (${wave17Share(summary.sceneCoverage)}).`} />
        <StatCard name="Longest run without one" value={String(summary.longestUncoveredRun)}
          explanation="Scenes in a row carrying no written animal cue." />
      </div>
      <Wave32Rows label="Categories" empty="No animal wording in action or centred elements."
        rows={report.byCategory.filter((row) => row.count > 0).map((row) => ({
          name: categoryLabel(row.category),
          text: `${row.count} counted (${wave17Share(row.share)}) in ${row.scenes} scenes.`,
        }))} />
      <Wave32Rows label="Mentions" empty="No mentions to list."
        rows={report.mentions.map((item) => ({
          name: `“${item.evidence}” — ${categoryLabel(item.category)}`,
          text: `${item.form} wording` +
            (item.sceneIndex === null ? ", before the first scene" : `, scene ${item.sceneIndex}`) +
            (item.species ? `; species ${item.species}` : "") +
            (item.colour ? `; colour ${item.colour}` : "") +
            (item.verb ? `; verb ${item.verb}` : "") +
            (item.place ? `; place ${item.place.replace(/-/g, " ")}` : "") + ".",
        }))} />
      <Wave32Rows label="Observations" empty="Nothing to note."
        rows={report.observations.map((item) => ({ name: "Observation", text: item.message }))} />
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(renderScreenplayAnimalDepthReport(report),
          "Copied the animal reading.", setStatus)}>
        Copy animal reading
      </button>
    </section>
  );
}
