/* ToolsHub depth tab, section group c: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { buildScreenplayActionDepthReport, renderScreenplayActionDepthReport } from "../../../screenplay/actionDepth";
import { buildScreenplayBeatReport, renderScreenplayBeatReport } from "../../../screenplay/beatDepth";
import { ENSEMBLE_PRESENCE_BAND_DEFS, buildScreenplayEnsembleReport, renderScreenplayEnsembleReport } from "../../../screenplay/ensembleDepth";
import { buildScreenplayLocationDepthReport, renderScreenplayLocationDepthReport } from "../../../screenplay/locationDepth";
import { buildScreenplayOpeningDepthReport, renderScreenplayOpeningDepthReport } from "../../../screenplay/openingDepth";
import { buildScreenplaySubtextReport, renderScreenplaySubtextReport } from "../../../screenplay/subtextDepth";
import { cachedParseFountain } from "../analysisCache";
import { plainDocType, workspaceFor } from "../docType";
import { SectionHeading, StatCard, Wave17Choices, Wave17TextField, Wave19Rows, formatNumber, snippetOf, wave15Copy, wave17Share, wave18Num, wave18Toggle, wave19NumText } from "../shared";
import { useMemo, useState } from "react";
import type { JSX } from "react";

/* ---------------- Screenplay subtext (subtextDepth) ---------------- */

type SubtextView = "all" | "signals" | "speakers" | "scenes" | "pairs" | "questions";

const SUBTEXT_VIEWS: readonly { id: SubtextView; name: string; explanation: string }[] = [
  { id: "all", name: "All subtext readings", explanation: "Signals, speakers, scenes, pairs, and hanging questions together." },
  { id: "signals", name: "Signal kinds", explanation: "Surface shapes in dialogue, parentheticals, and action beats." },
  { id: "speakers", name: "By speaker", explanation: "Each speaker's speeches, questions, brief replies, and signals." },
  { id: "scenes", name: "By scene", explanation: "Dialogue share, signals, silence beats, and counterpoints per scene." },
  { id: "pairs", name: "Speaker pairs", explanation: "Exchanges, echoes, interruptions, and silences between two speakers." },
  { id: "questions", name: "Hanging questions", explanation: "Questions the next speech does not plainly answer, with evidence." },
];

export function SubtextSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<SubtextView>("all");
  const [briefMax, setBriefMax] = useState("");
  const [longMin, setLongMin] = useState("");
  const [echoMin, setEchoMin] = useState("");
  const [includeLyrics, setIncludeLyrics] = useState(true);
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<SubtextView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplaySubtextReport(cachedParseFountain(props.documentText), {
          briefReplyMaxWords: wave18Num(briefMax),
          longSpeechMinWords: wave18Num(longMin),
          echoMinSharedWords: wave18Num(echoMin),
          includeLyrics,
        })
      : null),
    [isScreenplay, props.documentText, briefMax, longMin, echoMin, includeLyrics],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave19-section" aria-label="Screenplay subtext">
        <SectionHeading
          title="Screenplay subtext"
          explanation="Surface signals in dialogue, parentheticals, and action beats."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed
          as script elements — that would invent a script that is
          not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave19-section" aria-label="Screenplay subtext">
      <SectionHeading
        title="Screenplay subtext: signals on the surface"
        explanation="Hedges, beats, silences, echoes, and stated feeling, counted openly."
      />
      <p className="vp-tools-note">
        A signal is a surface shape — a hedge phrase, an ellipsis, a
        gaze written into action — never a reading of what a line
        really means. Feeling and motive named outright are counted
        beside the indirect signals, so the mix stays visible.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which subtext reading to show"
        options={SUBTEXT_VIEWS}
        value={view}
        onPick={setView}
      />
      <Wave17TextField id="vp-tools-subtext-brief" label="Brief reply: at most this many words (optional)" value={briefMax} placeholder="Default 2 words" type="number" onChange={setBriefMax} />
      <Wave17TextField id="vp-tools-subtext-long" label="Long speech: at least this many words (optional)" value={longMin} placeholder="Default 15 words" type="number" onChange={setLongMin} />
      <Wave17TextField id="vp-tools-subtext-echo" label="Echo: shared content words needed (optional)" value={echoMin} placeholder="Default 2 shared words" type="number" onChange={setEchoMin} />
      {wave18Toggle({
        label: "Count lyrics as spoken lines",
        text: "Off leaves a lyrics-only cue with no counted dialogue.",
        pressed: includeLyrics,
        onToggle: () => setIncludeLyrics((value) => !value),
      })}

      <div className="vp-tools-stats">
        <StatCard name="Speeches" value={String(summary.speeches)} explanation={`${summary.speakers} speakers, ${summary.dialogueWords} dialogue words.`} />
        <StatCard name="Signals" value={String(summary.signalsTotal)} explanation={`${formatNumber(summary.signalsPer100DialogueWords)} per 100 dialogue words.`} />
        <StatCard name="Speeches with signals" value={`${summary.speechesWithSignals} of ${summary.speeches}`} explanation={`${wave17Share(summary.speechSignalShare)} carry at least one signal.`} />
        <StatCard name="Silence beats" value={String(summary.silenceBeatsBetweenSpeeches)} explanation={`Of ${summary.actionBeatsBetweenSpeeches} action beats between speeches.`} />
      </div>
      <p className="vp-tools-note">
        Questions {summary.questions} ({summary.hangingQuestions} hanging),
        interruptions {summary.interruptions}, trailing off{" "}
        {summary.trailingOff}, brief replies {summary.briefReplies},
        counterpoints {summary.counterpoints}. Voice-over speeches{" "}
        {summary.voiceOverSpeeches}, off-screen {summary.offScreenSpeeches},
        continued {summary.continuedSpeeches}, dual {summary.dualSpeeches}.
      </p>

      {show("signals") && (
        <Wave19Rows
          title="Signal kinds"
          explanation="Each surface shape, its channel, and how much carries it."
          emptyText="No signals read yet. Dialogue and action beats feed this list."
          rows={report.signalsByCategory
            .filter((total) => total.count > 0)
            .map((total) => ({
              name: total.label,
              text: `${total.count} in ${total.channel}, across ${total.carriers} carriers ` +
                `(${wave17Share(total.shareOfSignals)} of all signals).`,
            }))}
        />
      )}
      {show("speakers") && (
        <Wave19Rows
          title="By speaker"
          explanation="Speeches, word share, questions, and signal share per speaker."
          emptyText="No speeches read yet. Cues with dialogue feed this list."
          rows={report.speakers.map((speaker) => ({
            name: speaker.speaker,
            text: `${speaker.speeches} speeches, ${speaker.words} words ` +
              `(${wave17Share(speaker.wordShare)}), ${speaker.questions} questions, ` +
              `${speaker.briefReplies} brief replies, signals on ` +
              `${speaker.speechesWithSignals} speeches.`,
          }))}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="By scene"
          explanation="Dialogue share, signals, and silence beats scene by scene."
          emptyText="No scenes read yet. Scene headings feed this list."
          rows={report.scenes.map((scene) => ({
            name: scene.heading ?? `Scene ${scene.sceneIndex ?? "?"}`,
            text: `${scene.speeches} speeches by ${scene.speakers.length} speakers, ` +
              `dialogue ${wave17Share(scene.dialogueWordShare)} of words, ` +
              `${scene.silenceBeatsBetweenSpeeches} silence beats, ` +
              `${scene.counterpoints} counterpoints.`,
          }))}
        />
      )}
      {show("pairs") && (
        <Wave19Rows
          title="Speaker pairs"
          explanation="Exchanges between two speakers, with echoes and silences."
          emptyText="No speaker pair exchanges lines yet."
          rows={report.dyads.map((dyad) => ({
            name: dyad.speakers.join(" + "),
            text: `${dyad.exchanges} exchanges, ${dyad.echoes} echoes, ` +
              `${dyad.questionForQuestion} questions met by questions, ` +
              `${dyad.silenceBeatsBetween} silence beats between them.`,
          }))}
        />
      )}
      {show("questions") && (
        <Wave19Rows
          title="Hanging questions"
          explanation="Questions left hanging, with the words as written."
          emptyText="No hanging questions read; each question meets an answer shape."
          rows={report.hangingQuestions.map((item) => ({
            name: item.speaker,
            text: `“${snippetOf(item.text, 120)}” (${item.resolution.replace(/-/g, " ")}).`,
          }))}
        />
      )}
      {report.counterpoints.length > 0 && (
        <Wave19Rows
          title="Counterpoints"
          explanation="Dialogue set against a direction that pulls another way."
          emptyText="No counterpoints read."
          rows={report.counterpoints.map((item) => ({
            name: item.speaker,
            text: `“${snippetOf(item.dialogueEvidence, 90)}” against ` +
              `“${snippetOf(item.directionEvidence, 90)}”.`,
          }))}
        />
      )}
      {report.observations.map((item, index) => (
        <p key={index} className="vp-tools-note">{item.message}</p>
      ))}
      {report.method.map((line, index) => (
        <p key={`method-${index}`} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderScreenplaySubtextReport(report),
          "Copied the subtext reading as a plain sheet.",
          setStatus,
        )}
      >
        Copy subtext reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay beats (beatDepth) ---------------- */

type BeatView =
  | "all" | "beats" | "categories" | "landmarks" | "scenes" | "spacing" | "setup";

const BEAT_VIEWS: readonly { id: BeatView; name: string; explanation: string }[] = [
  { id: "all", name: "All beat readings", explanation: "Beats, categories, landmarks, scenes, spacing, and setup pairs." },
  { id: "beats", name: "Beats in order", explanation: "Declared beats and detected markers, kept apart and labelled." },
  { id: "categories", name: "Categories", explanation: "Entrances, discoveries, refusals, and the rest, counted openly." },
  { id: "landmarks", name: "Landmarks", explanation: "Named landmarks against reference windows, never targets." },
  { id: "scenes", name: "Scenes, acts, people", explanation: "Where beats fall by scene, act, and character named." },
  { id: "spacing", name: "Spacing", explanation: "Gaps, clusters, and quiet scene runs between beats." },
  { id: "setup", name: "Setup & payoff", explanation: "Declared pairs sharing a word, and unpaired declarations." },
];

export function BeatSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<BeatView>("all");
  const [includeDetected, setIncludeDetected] = useState(true);
  const [sectionsAsBeats, setSectionsAsBeats] = useState(true);
  const [synopsesAsBeats, setSynopsesAsBeats] = useState(true);
  const [includeLyrics, setIncludeLyrics] = useState(true);
  const [longGapPages, setLongGapPages] = useState("");
  const [clusterWindow, setClusterWindow] = useState("");
  const [quietRun, setQuietRun] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<BeatView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayBeatReport(cachedParseFountain(props.documentText), {
          includeDetected,
          sectionsAsBeats,
          synopsesAsBeats,
          includeLyrics,
          longGapPages: wave18Num(longGapPages),
          clusterWindowElements: wave18Num(clusterWindow),
          quietRunMinScenes: wave18Num(quietRun),
        })
      : null),
    [isScreenplay, props.documentText, includeDetected, sectionsAsBeats,
      synopsesAsBeats, includeLyrics, longGapPages, clusterWindow, quietRun],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave20-section" aria-label="Screenplay beats">
        <SectionHeading
          title="Screenplay beats"
          explanation="Declared beats and detected markers, where they sit and space."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed
          as script elements — that would invent a script that is
          not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const beatById = new Map(report.beats.map((beat) => [beat.id, beat]));
  const beatName = (id: string): string => {
    const beat = beatById.get(id);
    if (!beat) return id;
    return beat.label ?? `${beat.category} marker`;
  };
  const categoryLabel = (category: string): string =>
    report.byCategory.find((row) => row.category === category)?.label ?? category;

  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave20-section" aria-label="Screenplay beats">
      <SectionHeading
        title="Screenplay beats: declared and detected"
        explanation="Your outline beats beside surface markers, never merged."
      />
      <p className="vp-tools-note">
        Declared beats are your own outline material: sections,
        synopses, [[beat: …]] notes, and centered landmark lines.
        Detected beats are surface shapes in the printed script —
        an entrance, a refusal, a phone ringing — never a claim
        that the moment turns the story. Landmark windows are
        reference positions, not targets, and page positions are
        the pagination estimate.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which beat reading to show"
        options={BEAT_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Read detected surface markers",
        text: "Off reads only beats you declared in the script.",
        pressed: includeDetected,
        onToggle: () => setIncludeDetected((value) => !value),
      })}
      {wave18Toggle({
        label: "Count section headings as declared beats",
        text: "Act sections stay acts either way, never beats.",
        pressed: sectionsAsBeats,
        onToggle: () => setSectionsAsBeats((value) => !value),
      })}
      {wave18Toggle({
        label: "Count synopses as declared beats",
        text: "Off when synopses describe scenes rather than outline beats.",
        pressed: synopsesAsBeats,
        onToggle: () => setSynopsesAsBeats((value) => !value),
      })}
      {wave18Toggle({
        label: "Scan lyrics for detected markers",
        text: "Off leaves lyrics elements out of marker matching.",
        pressed: includeLyrics,
        onToggle: () => setIncludeLyrics((value) => !value),
      })}
      <Wave17TextField id="vp-tools-beat-long-gap" label="Long gap: at least this many estimated pages (optional)" value={longGapPages} placeholder="Default 10 pages" type="number" onChange={setLongGapPages} />
      <Wave17TextField id="vp-tools-beat-cluster-window" label="Cluster window in elements (optional)" value={clusterWindow} placeholder="Default 6 elements apart" type="number" onChange={setClusterWindow} />
      <Wave17TextField id="vp-tools-beat-quiet-run" label="Quiet run: at least this many beat-free scenes (optional)" value={quietRun} placeholder="Default 3 scenes" type="number" onChange={setQuietRun} />

      <div className="vp-tools-stats">
        <StatCard name="Beats" value={String(summary.beats)} explanation={`${summary.declaredBeats} declared, ${summary.detectedBeats} detected markers.`} />
        <StatCard name="Scenes with beats" value={`${summary.scenesWithBeats} of ${summary.scenes}`} explanation={`${summary.quietScenes} quiet scenes; ${formatNumber(summary.estimatedPages)} estimated pages.`} />
        <StatCard name="Landmarks declared" value={String(summary.landmarksDeclared)} explanation="Distinct landmarks your declared beats name." />
        <StatCard name="Longest gap" value={summary.longestGapPages === null ? "not stated" : `${formatNumber(summary.longestGapPages)} pages`} explanation="Widest estimated-page gap between consecutive beats." />
      </div>

      {show("beats") && (
        <Wave19Rows
          title="Beats in script order"
          explanation="Source, category, scene, and estimated page for each beat."
          emptyText="No beats read yet. Declare one with a section or [[beat: …]] note."
          rows={report.beats.map((beat) => ({
            name: beat.label ?? `${categoryLabel(beat.category)} marker`,
            text: `${beat.source}${beat.declaredKind ? ` (${beat.declaredKind})` : ""}, ` +
              `${beat.categories.map(categoryLabel).join(", ").toLowerCase()}` +
              (beat.landmark ? `, landmark ${beat.landmark.replace(/-/g, " ")}` : "") +
              `, ${beat.sceneIndex === null ? "prelude" : `scene ${beat.sceneIndex}`}, ` +
              `about page ${formatNumber(beat.pageEstimate)} ` +
              `(${wave17Share(beat.pageShare)} through). ` +
              `“${snippetOf(beat.evidence, 90)}”`,
          }))}
        />
      )}
      {show("categories") && (
        <Wave19Rows
          title="Beat categories"
          explanation="Each surface shape, split declared against detected."
          emptyText="No beat categories read yet."
          rows={report.byCategory
            .filter((row) => row.count > 0)
            .map((row) => ({
              name: row.label,
              text: `${row.count} beats (${wave17Share(row.shareOfBeats)}): ` +
                `${row.declared} declared, ${row.detected} detected, ` +
                `across ${row.places} places.`,
            }))}
        />
      )}
      {show("landmarks") && (
        <Wave19Rows
          title="Landmarks against reference windows"
          explanation="Where declared landmarks sit; windows are references only."
          emptyText="No landmarks in the catalog to read."
          rows={report.landmarks.map((row) => ({
            name: row.label,
            text: row.declaredBeatIds.length > 0
              ? `Declared ${row.declaredBeatIds.length} times, first at ` +
                `${row.firstDeclaredPageShare === null ? "an unstated position" : wave17Share(row.firstDeclaredPageShare)} through; ` +
                `reference window ${wave17Share(row.windowStart)}–${wave17Share(row.windowEnd)}.`
              : `Not declared. Reference window ${wave17Share(row.windowStart)}–` +
                `${wave17Share(row.windowEnd)}; ${row.beatsInWindow} beats of any kind fall there.`,
          }))}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="Beats by scene"
          explanation="Declared and detected counts scene by scene."
          emptyText="No scenes read yet. Scene headings feed this list."
          rows={report.scenes.map((scene) => ({
            name: scene.heading ?? (scene.sceneIndex === null ? "Prelude" : `Scene ${scene.sceneIndex}`),
            text: `${scene.beats} beats (${scene.declared} declared, ${scene.detected} detected), ` +
              `about ${formatNumber(scene.lengthPages)} pages` +
              (scene.landmarks.length > 0
                ? `; landmarks: ${scene.landmarks.map((landmark) => landmark.replace(/-/g, " ")).join(", ")}`
                : "") + ".",
          }))}
        />
      )}
      {show("scenes") && report.acts.length > 1 && (
        <Wave19Rows
          title="Beats by act"
          explanation="Beat share and density across the acts as labelled."
          emptyText="No act sections read yet."
          rows={report.acts.map((act) => ({
            name: act.label,
            text: `${act.beats} beats (${wave17Share(act.shareOfBeats)}) across ` +
              `${act.scenes} scenes and about ${formatNumber(act.estimatedPages)} pages.`,
          }))}
        />
      )}
      {show("scenes") && report.characters.length > 0 && (
        <Wave19Rows
          title="Characters in beats"
          explanation="Speakers and known names standing in beat text."
          emptyText="No character stands in a beat yet."
          rows={report.characters.map((character) => ({
            name: character.name,
            text: `${character.beats} beats (${character.declared} declared, ` +
              `${character.detected} detected), first at ${wave17Share(character.firstPageShare)} ` +
              `through, last at ${wave17Share(character.lastPageShare)}.`,
          }))}
        />
      )}
      {show("spacing") && (
        <Wave19Rows
          title="Spacing, clusters, and quiet runs"
          explanation="Gaps between beats and where they bunch or rest."
          emptyText="Fewer than two beats, so no spacing to read yet."
          rows={[
            ...(report.spacing.longestGap
              ? [{
                  name: "Longest gap",
                  text: `${formatNumber(report.spacing.longestGap.pages)} estimated pages ` +
                    `from “${snippetOf(beatName(report.spacing.longestGap.fromBeatId), 60)}” ` +
                    `to “${snippetOf(beatName(report.spacing.longestGap.toBeatId), 60)}”.`,
                }]
              : []),
            ...report.spacing.clusters.map((cluster) => ({
              name: `Cluster of ${cluster.count} beats`,
              text: `About pages ${formatNumber(cluster.pageStart)}–${formatNumber(cluster.pageEnd)}: ` +
                `${cluster.categories.map(categoryLabel).join(", ").toLowerCase()}.`,
            })),
            ...report.spacing.quietRuns.map((run) => ({
              name: `Quiet run of ${run.sceneCount} scenes`,
              text: `Scenes ${run.sceneIndexes.join(", ")}, about ` +
                `${formatNumber(run.lengthPages)} pages with no beat read.`,
            })),
            ...(report.transitions.length > 0
              ? [{
                  name: "Commonest category moves",
                  text: report.transitions.slice(0, 6)
                    .map((move) =>
                      `${categoryLabel(move.from).toLowerCase()} → ${categoryLabel(move.to).toLowerCase()} ×${move.count}`)
                    .join("; ") + ".",
                }]
              : []),
          ]}
        />
      )}
      {show("setup") && (
        <Wave19Rows
          title="Setup and payoff declarations"
          explanation="Pairs sharing a content word; no shared word, no pair."
          emptyText="No declared setup or payoff beats read yet."
          rows={[
            ...report.setupPayoff.pairs.map((pair) => ({
              name: `${snippetOf(beatName(pair.setupBeatId), 50)} → ${snippetOf(beatName(pair.payoffBeatId), 50)}`,
              text: `Share ${pair.sharedTerms.join(", ")}; ` +
                `${formatNumber(pair.gapPages)} estimated pages and ${pair.gapScenes} scenes apart.`,
            })),
            ...report.setupPayoff.unpairedSetupBeatIds.map((id) => ({
              name: `Unpaired setup: ${snippetOf(beatName(id), 60)}`,
              text: "No later declared payoff shares a content word with it.",
            })),
            ...report.setupPayoff.unpairedPayoffBeatIds.map((id) => ({
              name: `Unpaired payoff: ${snippetOf(beatName(id), 60)}`,
              text: "No earlier declared setup shares a content word with it.",
            })),
          ]}
        />
      )}
      {report.observations.map((item, index) => (
        <p key={index} className="vp-tools-note">{item.message}</p>
      ))}
      {report.method.map((line, index) => (
        <p key={`method-${index}`} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderScreenplayBeatReport(report),
          "Copied the beat reading as a plain sheet.",
          setStatus,
        )}
      >
        Copy beat reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay ensemble (ensembleDepth) ---------------- */

type EnsembleView = "all" | "members" | "scenes" | "pairs" | "network" | "mentions";

const ENSEMBLE_VIEWS: readonly { id: EnsembleView; name: string; explanation: string }[] = [
  { id: "all", name: "All ensemble readings", explanation: "Members, scenes, pairs, network, and mentions together." },
  { id: "members", name: "Cast members", explanation: "Presence, share, entrances, absences, and returns per member." },
  { id: "scenes", name: "Scene by scene", explanation: "Cast size, turnover, and who is new or returning per scene." },
  { id: "pairs", name: "Who meets whom", explanation: "Shared scenes, exchanges, and pairs who never share one." },
  { id: "network", name: "Company shape", explanation: "Groups, bridges, and members holding the company together." },
  { id: "mentions", name: "Mentioned, not present", explanation: "Named in action or dialogue while absent from the scene." },
];

export function EnsembleSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<EnsembleView>("all");
  const [includeLyrics, setIncludeLyrics] = useState(true);
  const [includeCollective, setIncludeCollective] = useState(false);
  const [longAbsence, setLongAbsence] = useState("");
  const [coreShare, setCoreShare] = useState("");
  const [groupMin, setGroupMin] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<EnsembleView, "all">): boolean =>
    view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayEnsembleReport(cachedParseFountain(props.documentText), {
          includeLyrics,
          includeCollectiveInNetwork: includeCollective,
          longAbsenceScenes: wave18Num(longAbsence),
          coreSceneShare: wave18Num(coreShare) === undefined
            ? undefined
            : (wave18Num(coreShare) as number) / 100,
          recurringGroupMinScenes: wave18Num(groupMin),
        })
      : null),
    [isScreenplay, props.documentText, includeLyrics, includeCollective,
      longAbsence, coreShare, groupMin],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave21-section" aria-label="Screenplay ensemble">
        <SectionHeading
          title="Screenplay ensemble"
          explanation="Cast presence, meetings, balance, entrances, and returns."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document is a{" "}
          {plainDocType(props.docType)}, so its lines are not parsed
          as script elements — that would invent a script that is
          not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const bandLabel = (band: string): string =>
    ENSEMBLE_PRESENCE_BAND_DEFS.find((def) => def.band === band)?.label ?? band;

  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave21-section" aria-label="Screenplay ensemble">
      <SectionHeading
        title="Screenplay ensemble: the cast as a company"
        explanation="Presence, meetings, balance, entrances, absences, returns."
      />
      <p className="vp-tools-note">
        Presence means speaking in a scene; being named in action
        or dialogue is reported apart and never promoted to
        presence. Collective cues like ALL are a group speaking,
        not a person, and stay out of the person network unless
        you ask otherwise. A concentrated cast, a pair who never
        meet, and a long absence are shapes, never faults.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which ensemble reading to show"
        options={ENSEMBLE_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Count lyrics as spoken lines",
        text: "Off leaves a lyrics-only cue counted as an empty cue.",
        pressed: includeLyrics,
        onToggle: () => setIncludeLyrics((value) => !value),
      })}
      {wave18Toggle({
        label: "Include collective cues in the network",
        text: "Off keeps ALL and joint cues out of the person network.",
        pressed: includeCollective,
        onToggle: () => setIncludeCollective((value) => !value),
      })}
      <Wave17TextField id="vp-tools-ensemble-long-absence" label="Long absence: at least this many scenes (optional)" value={longAbsence} placeholder="Default 3 scenes away" type="number" onChange={setLongAbsence} />
      <Wave17TextField id="vp-tools-ensemble-core-share" label="Core member: speaks in this percent of scenes (optional)" value={coreShare} placeholder="Default 50 percent of scenes" type="number" onChange={setCoreShare} />
      <Wave17TextField id="vp-tools-ensemble-group-min" label="Recurring group: at least this many scenes (optional)" value={groupMin} placeholder="Default 2 shared scenes" type="number" onChange={setGroupMin} />

      <div className="vp-tools-stats">
        <StatCard name="Scenes" value={String(summary.scenes)} explanation={`${summary.speeches} speeches, ${summary.words} spoken words.`} />
        <StatCard name="Cast" value={String(summary.personSpeakers)} explanation={`${summary.collectiveSpeakers} collective or joint cues apart.`} />
        <StatCard name="Mean cast size" value={summary.meanCastSize === null ? "not stated" : formatNumber(summary.meanCastSize)} explanation={`Solo ${summary.soloScenes}, duo ${summary.duoScenes}, large ${summary.largeScenes} scenes.`} />
        <StatCard name="Pairs meeting" value={String(summary.pairsMeeting)} explanation={`${summary.neverMeetPairs} speaking pairs never share a scene.`} />
      </div>
      {report.observations.map((observation, index) => (
        <p key={index} className="vp-tools-note">{observation.message}</p>
      ))}

      {show("members") && (
        <Wave19Rows
          title="Cast members"
          explanation="Most spoken words first; presence is speaking, not mentions."
          emptyText="No cue names read yet. Cues introduce the cast here."
          rows={report.members.map((member) => ({
            name: member.name,
            text: `${bandLabel(member.band)}; ${member.speeches} speeches, ` +
              `${member.words} words (${wave17Share(member.wordShare)}), ` +
              `speaks in ${member.sceneCount} scenes` +
              (member.firstScene === null
                ? ""
                : `, first scene ${member.firstScene}, last ${member.lastScene ?? member.firstScene}`) +
              (member.longestAbsenceScenes > 0
                ? `; longest absence ${member.longestAbsenceScenes} scenes, ` +
                  `${member.longAbsenceReturns} long-absence returns`
                : "") +
              (member.voiceOnly ? "; voice-only" : "") +
              (member.partners > 0
                ? `; shares scenes with ${member.partners} partners`
                : "") + ".",
          }))}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="Scene by scene"
          explanation="Cast, turnover from the scene before, and top speaker."
          emptyText="No scenes read yet. Scene headings split the script here."
          rows={report.scenes.map((scene) => ({
            name: scene.heading ?? (scene.sceneIndex === null
              ? "Prelude"
              : `Scene ${scene.sceneIndex}`),
            text: `${scene.castSize} speaking (${scene.sizeClass.replace(/-/g, " ")}), ` +
              `${scene.speeches} speeches, ${scene.words} words` +
              (scene.personCast.length > 0
                ? `; cast: ${scene.personCast.join(", ")}` : "") +
              (scene.newSpeakers.length > 0
                ? `; new: ${scene.newSpeakers.join(", ")}` : "") +
              (scene.returningSpeakers.length > 0
                ? `; returning: ${scene.returningSpeakers.join(", ")}` : "") +
              (scene.topSpeaker
                ? `; most words: ${scene.topSpeaker.name} (${wave17Share(scene.topSpeaker.share)})`
                : "") + ".",
          }))}
        />
      )}
      {show("pairs") && (
        <Wave19Rows
          title="Who meets whom"
          explanation="Shared scenes and direct exchanges, most shared first."
          emptyText="No pair shares a speaking scene yet."
          rows={[
            ...report.pairs.map((pair) => ({
              name: `${pair.speakers[0]} + ${pair.speakers[1]}`,
              text: `${pair.count} scenes together` +
                (pair.firstTogetherScene === null
                  ? ""
                  : `, first scene ${pair.firstTogetherScene}, last ${pair.lastTogetherScene ?? pair.firstTogetherScene}`) +
                `; ${pair.exchanges} direct exchanges ` +
                `(${pair.firstToSecond} one way, ${pair.secondToFirst} back).`,
            })),
            ...report.neverMeetPairs.map((pair) => ({
              name: `Never meet: ${pair.speakers[0]} + ${pair.speakers[1]}`,
              text: `Speak in ${pair.sceneCounts[0]} and ${pair.sceneCounts[1]} scenes ` +
                "without sharing one. A shape, not a fault.",
            })),
          ]}
        />
      )}
      {show("network") && (
        <Wave19Rows
          title="Company shape"
          explanation="Groups, bridges, and balance across the speaking cast."
          emptyText="No speaking company to map yet."
          rows={[
            {
              name: "Word balance",
              text: `Top speaker holds ${wave17Share(summary.wordBalance.topShare)} ` +
                `of spoken words; effective cast size ` +
                `${formatNumber(summary.wordBalance.effectiveCount)} of ` +
                `${summary.wordBalance.count} speaking members.`,
            },
            {
              name: "Network",
              text: `${report.network.nodes} members, ${report.network.edges} meeting ` +
                `pairs, density ${wave17Share(report.network.density)}` +
                (report.network.isolates.length > 0
                  ? `; never share a scene: ${report.network.isolates.join(", ")}`
                  : "") + ".",
            },
            ...report.network.components.map((component) => ({
              name: `Group of ${component.size}`,
              text: `${component.members.join(", ")} — ${component.edges} meeting pairs.`,
            })),
            ...report.network.bridges.map((bridge) => ({
              name: `Bridge: ${bridge.speakers[0]} + ${bridge.speakers[1]}`,
              text: `Their ${bridge.scenesTogether} shared scenes are the only link ` +
                "between their sides of the company.",
            })),
            ...(report.network.articulationPoints.length > 0 ? [{
              name: "Holding the company together",
              text: `${report.network.articulationPoints.join(", ")} — remove one ` +
                "and the company splits into separate groups.",
            }] : []),
            ...report.constellations.map((group) => ({
              name: group.kind === "trio" ? "Recurring trio" : "Recurring exact cast",
              text: `${group.members.join(", ")} together in ${group.count} scenes.`,
            })),
            ...summary.thirds.map((third) => ({
              name: `Third ${third.third} of the script`,
              text: `${third.speakers.length} speakers, ${third.speeches} speeches` +
                (third.introductions.length > 0
                  ? `; introduced: ${third.introductions.join(", ")}` : "") + ".",
            })),
          ]}
        />
      )}
      {show("mentions") && (
        <Wave19Rows
          title="Mentioned, not present"
          explanation="Named while absent; mentions never count as presence."
          emptyText="No absent mentions or action-only names read yet."
          rows={[
            ...report.members
              .filter((member) => member.absentMentionScenes.length > 0)
              .map((member) => ({
                name: member.name,
                text: `Named in ${member.absentMentionScenes.length} scenes ` +
                  `without speaking there; ${member.actionMentions} action mentions, ` +
                  `${member.dialogueMentionsReceived} dialogue mentions received.`,
              })),
            ...report.actionOnlyCandidates.map((candidate) => ({
              name: `Action only: ${candidate.name}`,
              text: `${candidate.mentions} mentions in action, never cued with a line ` +
                `(${candidate.basis.replace(/-/g, " ")}). A candidate, not a cast claim.`,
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
          renderScreenplayEnsembleReport(report),
          "Copied the ensemble reading.",
          setStatus,
        )}
      >
        Copy ensemble reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay action (actionDepth) ---------------- */

type ActionView = "all" | "categories" | "bands" | "scenes" | "speakers" | "caps" | "repeats";

const ACTION_VIEWS: readonly { id: ActionView; name: string; explanation: string }[] = [
  { id: "all", name: "All action readings", explanation: "Categories, bands, scenes, speakers, capitals, and repeats." },
  { id: "categories", name: "Staging words", explanation: "Entrances, movement, gaze, sound, camera words, and kin." },
  { id: "bands", name: "Block shape", explanation: "Length bands, openings, grammar markers, runs, and thirds." },
  { id: "scenes", name: "Scene by scene", explanation: "Action beside dialogue in each scene, opening and closing." },
  { id: "speakers", name: "Speakers named in action", explanation: "Who action names, and whether before they first speak." },
  { id: "caps", name: "Capitals in action", explanation: "ALL-CAPS tokens and introduction forms, as written." },
  { id: "repeats", name: "Repeated wording", explanation: "Phrases, sentences, and openings that return in action." },
];

export function ActionSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<ActionView>("all");
  const [includeLyrics, setIncludeLyrics] = useState(true);
  const [microMax, setMicroMax] = useState("");
  const [longMin, setLongMin] = useState("");
  const [wallMin, setWallMin] = useState("");
  const [repeatMin, setRepeatMin] = useState("");
  const [capsMin, setCapsMin] = useState("");
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<ActionView, "all">): boolean =>
    view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayActionDepthReport(cachedParseFountain(props.documentText), {
          includeLyrics,
          microMaxWords: wave18Num(microMax),
          longMinWords: wave18Num(longMin),
          wallMinWords: wave18Num(wallMin),
          repeatedPhraseMinCount: wave18Num(repeatMin),
          capsMinLetters: wave18Num(capsMin),
        })
      : null),
    [isScreenplay, props.documentText, includeLyrics, microMax,
      longMin, wallMin, repeatMin, capsMin],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave22-section" aria-label="Screenplay action">
        <SectionHeading
          title="Screenplay action"
          explanation="Action blocks, staging words, capitals, and repeats."
        />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as script elements — that would invent a
          script that is not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave22-section" aria-label="Screenplay action">
      <SectionHeading
        title="Screenplay action: the lines between dialogue"
        explanation="Block shape, staging words, scenes, speakers, and repeats."
      />
      <p className="vp-tools-note">
        Only action elements are read, in full, as prose. A
        staging category is a surface shape — a word on the
        page — never a claim about what can be filmed or what
        a line accomplishes. Camera-direction and inner-state
        words are counted beside movement and sound so the
        mix is visible, in the same neutral terms either way.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which action reading to show"
        options={ACTION_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Count lyrics as spoken words",
        text: "Off leaves lyric words out of the spoken side of the balance.",
        pressed: includeLyrics,
        onToggle: () => setIncludeLyrics((value) => !value),
      })}
      <Wave17TextField id="vp-tools-action-micro" label="Micro block: at most this many words (optional)" value={microMax} placeholder="Default 4 words" type="number" onChange={setMicroMax} />
      <Wave17TextField id="vp-tools-action-long" label="Long block: at least this many words (optional)" value={longMin} placeholder="Default 35 words" type="number" onChange={setLongMin} />
      <Wave17TextField id="vp-tools-action-wall" label="Wall block: at least this many words (optional)" value={wallMin} placeholder="Default 75 words" type="number" onChange={setWallMin} />
      <Wave17TextField id="vp-tools-action-repeat" label="Repeated phrase: at least this many writings (optional)" value={repeatMin} placeholder="Default stated in the method below" type="number" onChange={setRepeatMin} />
      <Wave17TextField id="vp-tools-action-caps" label="Capitals token: at least this many letters (optional)" value={capsMin} placeholder="Default stated in the method below" type="number" onChange={setCapsMin} />

      <div className="vp-tools-stats">
        <StatCard name="Action blocks" value={String(summary.actionBlocks)} explanation={`${summary.actionWords} action words across ${summary.scenes} scenes.`} />
        <StatCard name="Action share" value={wave17Share(summary.actionWordShare)} explanation={`${summary.spokenWords} spoken words beside the action.`} />
        <StatCard name="Mean block" value={summary.meanBlockWords === null ? "not stated" : `${formatNumber(summary.meanBlockWords)} words`} explanation={`Median ${summary.medianBlockWords ?? "not stated"}, longest ${summary.longestBlockWords} words.`} />
        <StatCard name="Staging matches" value={String(summary.matchesTotal)} explanation={`${formatNumber(summary.matchesPer100ActionWords, 2)} per hundred action words.`} />
      </div>
      {report.observations.map((observation, index) => (
        <p key={index} className="vp-tools-note">{observation.message}</p>
      ))}

      {show("categories") && (
        <Wave19Rows
          title="Staging words by kind"
          explanation="Surface matches per kind, with blocks carrying them."
          emptyText="No staging words matched yet."
          rows={report.categories
            .filter((row) => row.matches > 0)
            .map((row) => ({
              name: row.label,
              text: `${row.matches} matches in ${row.blocks} blocks ` +
                `(${wave17Share(row.shareOfMatches)} of matches, ` +
                `${formatNumber(row.matchesPer100ActionWords, 2)} per hundred action words).`,
            }))}
        />
      )}
      {show("bands") && (
        <Wave19Rows
          title="Block shape and grammar"
          explanation="Length bands, openings, markers, runs, and thirds."
          emptyText="No action blocks read yet."
          rows={[
            ...report.bands.map((row) => ({
              name: `${row.band} blocks`,
              text: `${row.blocks} blocks, ${row.words} words ` +
                `(${wave17Share(row.shareOfActionWords)} of action words).`,
            })),
            ...report.openings
              .filter((row) => row.blocks > 0)
              .map((row) => ({
                name: `Opens with: ${row.kind.replace(/-/g, " ")}`,
                text: `${row.blocks} blocks (${wave17Share(row.shareOfBlocks)}).`,
              })),
            {
              name: "Grammar markers",
              text: `Present ${summary.presentMarkers}, past ${summary.pastMarkers}, ` +
                `continuous ${summary.continuousMarkers}, passive ${summary.passiveMarkers}; ` +
                `${summary.adverbLy} adverbs ending in -ly; ` +
                `dominant tense reading: ${summary.dominantTense}.`,
            },
            {
              name: "Action runs",
              text: `${summary.actionRuns} runs; longest ${summary.longestRunBlocks} blocks, ` +
                `${summary.longestRunWords} words; longest dialogue-free stretch ` +
                `${summary.longestDialogueFreeActionWords} action words.`,
            },
            ...report.thirds.map((row) => ({
              name: `${row.third} third`,
              text: `${row.actionBlocks} blocks, ${row.actionWords} action words ` +
                `(${wave17Share(row.shareOfActionWords)}).`,
            })),
          ]}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="Scene by scene"
          explanation="Action beside dialogue, and how each scene opens."
          emptyText="No scenes read yet. Scene headings split the script here."
          rows={report.scenes.map((scene) => ({
            name: scene.heading ?? (scene.sceneIndex === null
              ? "Prelude"
              : `Scene ${scene.sceneIndex}`),
            text: `${scene.actionBlocks} action blocks, ${scene.actionWords} action words ` +
              `(${wave17Share(scene.actionWordShare)}), ${scene.spokenWords} spoken words, ` +
              `${scene.speeches} speeches` +
              (scene.opensWithAction ? "; opens with action" : "") +
              (scene.closesWithAction ? "; closes with action" : "") +
              (scene.actionOnly ? "; action only" : "") +
              (scene.noAction ? "; no action" : "") + ".",
          }))}
        />
      )}
      {show("speakers") && (
        <Wave19Rows
          title="Speakers named in action"
          explanation="Mentions in action beside cues and first speech."
          emptyText="No speakers named in action yet."
          rows={report.speakers.map((speaker) => ({
            name: speaker.speaker,
            text: `${speaker.actionMentions} action mentions in ` +
              `${speaker.actionBlocksNaming} blocks; ${speaker.cues} cues, ` +
              `${speaker.spokenWords} spoken words; ` +
              `introduction reading: ${speaker.introductionOrder.replace(/-/g, " ")}` +
              (speaker.coMentionedWith.length > 0
                ? `; named beside ${speaker.coMentionedWith.join(", ")}`
                : "") + ".",
          }))}
        />
      )}
      {show("caps") && (
        <Wave19Rows
          title="Capitals in action"
          explanation="ALL-CAPS tokens and introduction forms, as written."
          emptyText="No capitals tokens read in action yet."
          rows={[
            {
              name: "Capitals overall",
              text: `${summary.capsOccurrences} occurrences, ` +
                `${summary.capsDistinctTokens} distinct tokens, ` +
                `${summary.introductionForms} introduction forms.`,
            },
            ...report.capsCandidates.map((candidate) => ({
              name: candidate.token,
              text: `${candidate.occurrences} occurrences in ${candidate.blocks} blocks, ` +
                `${candidate.scenes} scenes.`,
            })),
          ]}
        />
      )}
      {show("repeats") && (
        <Wave19Rows
          title="Repeated wording in action"
          explanation="Phrases, whole sentences, and opening words returning."
          emptyText="No repeated wording at the stated minimum yet."
          rows={[
            ...report.repeatedPhrases.map((row) => ({
              name: `“${snippetOf(row.phrase, 80)}”`,
              text: `${row.occurrences} writings across ${row.blockIndexes.length} blocks.`,
            })),
            ...report.duplicateSentences.map((row) => ({
              name: `Sentence: “${snippetOf(row.example, 80)}”`,
              text: `${row.occurrences} writings across ${row.blockIndexes.length} blocks.`,
            })),
            ...report.repeatedOpeningWords.map((row) => ({
              name: `Opening word: ${row.word}`,
              text: `${row.blocks} blocks open with it.`,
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
          renderScreenplayActionDepthReport(report),
          "Copied the action reading.",
          setStatus,
        )}
      >
        Copy action reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay locations (locationDepth) ---------------- */

type LocationView = "all" | "places" | "kinds" | "sensory" | "similar" | "thirds";

const LOCATION_VIEWS: readonly { id: LocationView; name: string; explanation: string }[] = [
  { id: "all", name: "All location readings", explanation: "Places, kinds, sensory words, similar names, and thirds." },
  { id: "places", name: "Place by place", explanation: "Visits, returns, gaps, sublocations, speakers, and mentions." },
  { id: "kinds", name: "Kinds of place", explanation: "Place types and name specificity across the headings." },
  { id: "sensory", name: "Sensory signature", explanation: "Sensory words in action, by sense and by place." },
  { id: "similar", name: "Similar names", explanation: "Names close enough to read as variants, listed to check." },
  { id: "thirds", name: "Thirds of the script", explanation: "New places and visits in each third of the scenes." },
];

export function LocationSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<LocationView>("all");
  const [similarDistance, setSimilarDistance] = useState("");
  const [mentionGeneric, setMentionGeneric] = useState(false);
  const [includeLyrics, setIncludeLyrics] = useState(true);
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<LocationView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayLocationDepthReport(cachedParseFountain(props.documentText), {
          similarNameMaxEditDistance: wave18Num(similarDistance),
          mentionGenericNames: mentionGeneric,
          includeLyrics,
        })
      : null),
    [isScreenplay, props.documentText, similarDistance, mentionGeneric, includeLyrics],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave23-section" aria-label="Screenplay locations">
        <SectionHeading title="Screenplay locations" explanation="Place names, visits, returns, and sensory words." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as scene headings — that would invent
          places that are not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave23-section" aria-label="Screenplay locations">
      <SectionHeading
        title="Locations: places as the headings name them"
        explanation="Visits, returns, variants, mentions, and sensory words."
      />
      <p className="vp-tools-note">
        Place names are read as written in scene headings.
        Similar names are listed side by side to check, never
        merged for you, and mentions in dialogue or action
        stay apart from visits.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which location reading to show" options={LOCATION_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Track mentions of generic place names",
        text: "Off tracks only names specific enough to point at one place.",
        pressed: mentionGeneric,
        onToggle: () => setMentionGeneric((value) => !value),
      })}
      {wave18Toggle({
        label: "Count lyrics as spoken words",
        text: "Off leaves lyric words out of the spoken side.",
        pressed: includeLyrics,
        onToggle: () => setIncludeLyrics((value) => !value),
      })}
      <Wave17TextField id="vp-tools-location-similar" label="Similar names within this many letter changes (optional)" value={similarDistance} placeholder="Default stated in the method below" type="number" onChange={setSimilarDistance} />

      <div className="vp-tools-stats">
        <StatCard name="Places" value={String(summary.distinctLocations)} explanation={`${summary.namedScenes} named scenes of ${summary.scenes}.`} />
        <StatCard name="Returning places" value={String(summary.returningLocations)} explanation={`${summary.totalReturns} returns in all.`} />
        <StatCard name="Single-visit places" value={String(summary.singleUseLocations)} explanation={`${summary.distinctSublocations} sublocations named.`} />
        <StatCard name="Mentions" value={String(summary.totalMentions)} explanation={`${summary.mentionsBeforeFirstVisit} before a first visit.`} />
      </div>
      {report.observations.map((row, index) => (
        <p key={index} className="vp-tools-note">{row.message}</p>
      ))}

      {show("places") && (
        <Wave19Rows
          title="Place by place"
          explanation="Scenes, returns, gaps, speakers, and mentions per place."
          emptyText="No named places in scene headings yet."
          rows={report.locations.map((place) => ({
            name: place.location,
            text: `${place.sceneCount} scenes (${wave17Share(place.sceneShare)}), ` +
              `first scene ${place.firstScene}, last scene ${place.lastScene}, ` +
              `${place.returns} returns` +
              (place.sublocations.length > 0
                ? `; sublocations: ${place.sublocations.map((item) => item.sublocation).join(", ")}`
                : "") +
              (place.speakers.length > 0 ? `; speakers: ${place.speakers.join(", ")}` : "") +
              `; ${place.mentions.total} mentions, ${place.mentions.beforeFirstVisit} before the first visit.`,
          }))}
        />
      )}
      {show("kinds") && (
        <Wave19Rows
          title="Kinds and specificity"
          explanation="Place types and how specifically names point."
          emptyText="No place kinds read yet."
          rows={[
            ...report.placeTypes.filter((row) => row.locations > 0).map((row) => ({
              name: row.label,
              text: `${row.locations} places across ${row.scenes} scenes (${wave17Share(row.shareOfScenes)}).`,
            })),
            ...report.specificities.filter((row) => row.locations > 0).map((row) => ({
              name: `Specificity: ${row.specificity.replace(/-/g, " ")}`,
              text: `${row.locations} places across ${row.scenes} scenes (${wave17Share(row.shareOfScenes)}).`,
            })),
            {
              name: "Name shapes",
              text: `${summary.possessiveLocations} possessive names, ${summary.numberedLocations} numbered, ` +
                `${summary.variantGroups} variant groups; mean name length ` +
                `${wave19NumText(summary.meanNameWords)} words.`,
            },
          ]}
        />
      )}
      {show("sensory") && (
        <Wave19Rows
          title="Sensory words by sense and place"
          explanation="Action words for each sense, counted where they stand."
          emptyText="No sensory words counted in action yet."
          rows={[
            ...report.sensory.filter((row) => row.count > 0).map((row) => ({
              name: row.label,
              text: `${row.count} words across ${row.places} places (${wave17Share(row.shareOfSensory)}).`,
            })),
            ...report.locations.filter((place) => place.sensoryTotal > 0).map((place) => ({
              name: `${place.location} signature`,
              text: place.sensorySignature
                .map((item) => `${item.label.toLowerCase()} ${item.count}`)
                .join(", ") + ".",
            })),
          ]}
        />
      )}
      {show("similar") && (
        <Wave19Rows
          title="Similar names to check"
          explanation="Close names listed together; merging stays your call."
          emptyText="No similar place names at the stated distance."
          rows={report.similarNames.map((pair) => ({
            name: `${pair.locations[0]} beside ${pair.locations[1]}`,
            text: `${pair.sceneCounts[0]} and ${pair.sceneCounts[1]} scenes; ` +
              `${pair.editDistance} letter changes apart.`,
          }))}
        />
      )}
      {show("thirds") && (
        <Wave19Rows
          title="Thirds of the script"
          explanation="Where new places arrive and visits gather."
          emptyText="No scenes to split into thirds yet."
          rows={[
            ...report.thirds.map((row) => ({
              name: `Third ${row.third}`,
              text: `${row.scenes} scenes, ${row.newLocations} new places, ` +
                `${row.locationsVisited} places visited, ${row.actionWords} action words.`,
            })),
            {
              name: "Last new place",
              text: summary.lastNewLocationScene === null
                ? "No named place arrives yet."
                : `Scene ${summary.lastNewLocationScene}; ` +
                  `${summary.scenesSinceLastNewLocation ?? 0} scenes since.`,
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
          renderScreenplayLocationDepthReport(report),
          "Copied the location reading.",
          setStatus,
        )}
      >
        Copy location reading
      </button>
    </section>
  );
}

/* ---------------- Screenplay opening (openingDepth) ---------------- */

type OpeningView = "all" | "firsts" | "scenes" | "markers" | "voices" | "windows";

const OPENING_VIEWS: readonly { id: OpeningView; name: string; explanation: string }[] = [
  { id: "all", name: "All opening readings", explanation: "Firsts, scenes, markers, voices, and windows together." },
  { id: "firsts", name: "Order of firsts", explanation: "First element, action, cue, speech, and question in order." },
  { id: "scenes", name: "Opening scenes", explanation: "Each opening scene with its balance and new speakers." },
  { id: "markers", name: "Surface markers", explanation: "Fade-ins, cards, voice-over, flashbacks, and the like." },
  { id: "voices", name: "Introductions", explanation: "Who is introduced inside the opening, and how." },
  { id: "windows", name: "Windows beside the rest", explanation: "Opening scenes and pages against the remaining script." },
];

export function OpeningSection(props: { documentText: string; docType: string }): JSX.Element {
  const [view, setView] = useState<OpeningView>("all");
  const [openingScenes, setOpeningScenes] = useState("");
  const [openingPages, setOpeningPages] = useState("");
  const [includeLyrics, setIncludeLyrics] = useState(true);
  const [status, setStatus] = useState("");
  const isScreenplay = workspaceFor(props.docType) === "screenplay";
  const show = (id: Exclude<OpeningView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => (isScreenplay
      ? buildScreenplayOpeningDepthReport(cachedParseFountain(props.documentText), {
          openingScenes: wave18Num(openingScenes),
          openingPages: wave18Num(openingPages),
          includeLyrics,
        })
      : null),
    [isScreenplay, props.documentText, openingScenes, openingPages, includeLyrics],
  );

  if (!isScreenplay || report === null) {
    return (
      <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave24-section" aria-label="Screenplay opening">
        <SectionHeading title="Screenplay opening" explanation="Title page, prelude, first scenes, and first speech." />
        <p className="vp-tools-note">
          This reading only runs on a screenplay. This document
          is a {plainDocType(props.docType)}, so its lines are
          not parsed as script elements — that would invent an
          opening that is not there.
        </p>
      </section>
    );
  }

  const { summary } = report;
  const windowRow = (name: string, stats: typeof report.windows.openingSequence) => ({
    name,
    text: `${stats.scenes} scenes, ${stats.printingElements} printed elements, ` +
      `${stats.actionWords} action words and ${stats.spokenWords} spoken words ` +
      `(${wave17Share(stats.actionWordShare)} action); ${stats.speeches} speeches ` +
      `from ${stats.speakers} speakers; ${stats.markerMatches} marker matches.`,
  });
  return (
    <section className="vp-tools-stack vp-tools-depth-section vp-tools-wave24-section" aria-label="Screenplay opening">
      <SectionHeading
        title="Opening: how the script begins"
        explanation="Prelude, first scenes, firsts, markers, and introductions."
      />
      <p className="vp-tools-note">
        A marker is a surface shape on the page — the words
        “FADE IN”, a “(V.O.)” extension — never a claim about
        what an opening accomplishes. The scene and page
        windows are measuring frames you set, reported with
        their sizes, and page counts are estimates.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which opening reading to show" options={OPENING_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-opening-scenes" label="Scenes in the opening window (optional)" value={openingScenes} placeholder="Default 3 scenes after the prelude" type="number" onChange={setOpeningScenes} />
      <Wave17TextField id="vp-tools-opening-pages" label="Estimated pages in the page window (optional)" value={openingPages} placeholder="Default 10 estimated pages" type="number" onChange={setOpeningPages} />
      {wave18Toggle({
        label: "Count lyrics as spoken words",
        text: "Off leaves lyric words out of the spoken side.",
        pressed: includeLyrics,
        onToggle: () => setIncludeLyrics((value) => !value),
      })}

      <div className="vp-tools-stats">
        <StatCard name="Opening scenes" value={String(summary.openingScenesActual)} explanation={`${summary.scenes} scenes in the script in all.`} />
        <StatCard name="Prelude" value={String(summary.preludePrintingElements)} explanation="Printed elements before the first scene heading." />
        <StatCard name="First speech" value={summary.firstSpeechSpeaker ?? "none yet"} explanation={summary.elementsBeforeFirstSpeech === null ? "No speech read yet." : `${summary.elementsBeforeFirstSpeech} elements stand before it.`} />
        <StatCard name="Introduced here" value={String(summary.speakersIntroducedInOpening)} explanation={`${wave17Share(summary.shareOfSpeakersIntroducedInOpening)} of ${summary.speakers} speakers.`} />
      </div>
      {report.observations.map((row, index) => (
        <p key={index} className="vp-tools-note">{row.message}</p>
      ))}

      {show("firsts") && (
        <Wave19Rows
          title="Order of firsts"
          explanation="When each kind of element first stands on the page."
          emptyText="No printed elements read yet."
          rows={[
            {
              name: "Title page",
              text: report.titlePage.present
                ? `${report.titlePage.words} words; keys: ${report.titlePage.keys.join(", ") || "none named"}.`
                : "No title page read at the front of the script.",
            },
            ...report.firsts.map((row) => ({
              name: `First ${row.kind.replace(/-/g, " ")}`,
              text: row.elementIndex === null
                ? "Not present in this script."
                : `Element ${row.elementIndex + 1}` +
                  (row.sceneIndex === null ? ", before the first scene" : `, scene ${row.sceneIndex + 1}`) +
                  (row.pageEstimate === null ? "" : `, near estimated page ${formatNumber(row.pageEstimate)}`) +
                  (row.speaker ? `; ${row.speaker}` : "") +
                  (row.excerpt ? `; “${snippetOf(row.excerpt, 80)}”` : "") + ".",
            })),
            ...report.sequence.map((row) => ({
              name: `Opening element ${row.position + 1}: ${row.type.replace(/-/g, " ")}`,
              text: `${row.words} words` +
                (row.sceneIndex === null ? ", in the prelude" : `, scene ${row.sceneIndex + 1}`) +
                `; “${snippetOf(row.excerpt, 80)}”`,
            })),
          ]}
        />
      )}
      {show("scenes") && (
        <Wave19Rows
          title="Opening scenes, one by one"
          explanation="Heading, balance, speakers, and markers per scene."
          emptyText="No scene headings read yet."
          rows={report.openingScenes.map((row) => ({
            name: row.heading ?? `Scene ${(row.sceneIndex ?? 0) + 1}`,
            text: `${row.actionWords} action words, ${row.spokenWords} spoken words ` +
              `(${wave17Share(row.actionWordShare)} action); ${row.speeches} speeches` +
              (row.newSpeakers.length > 0 ? `; new speakers: ${row.newSpeakers.join(", ")}` : "") +
              (row.newLocation ? "; a new location" : "") +
              (row.markerCategories.length > 0
                ? `; markers: ${row.markerCategories.map((item) => item.replace(/-/g, " ")).join(", ")}`
                : "") + ".",
          }))}
        />
      )}
      {show("markers") && (
        <Wave19Rows
          title="Surface markers"
          explanation="Opening matches beside the rest of the script."
          emptyText="No opening markers read on the surface yet."
          rows={[
            ...report.markerRows.filter((row) => row.totalMatches > 0).map((row) => ({
              name: row.label,
              text: `${row.openingMatches} in the opening, ${row.restMatches} in the rest; ` +
                `${row.totalMatches} in all.`,
            })),
            ...report.declaredLabels.map((row) => ({
              name: `Declared label: ${snippetOf(row.text, 60)}`,
              text: `${row.type} at element ${row.elementIndex + 1}` +
                (row.markerCategories.length > 0
                  ? `; markers: ${row.markerCategories.map((item) => item.replace(/-/g, " ")).join(", ")}`
                  : "") + ".",
            })),
          ]}
        />
      )}
      {show("voices") && (
        <Wave19Rows
          title="Introductions inside the opening"
          explanation="First cues, and whether action names them first."
          emptyText="No speaker is introduced inside the opening yet."
          rows={[
            ...(report.firstSpeech === null ? [] : [{
              name: `First speech: ${report.firstSpeech.speaker}`,
              text: `${report.firstSpeech.words} words in ${report.firstSpeech.blocks} blocks; ` +
                `${report.firstSpeech.actionWordsBefore} action words stand before it; ` +
                `“${snippetOf(report.firstSpeech.excerpt, 80)}”`,
            }]),
            ...report.introductions.map((row) => ({
              name: row.speaker,
              text: `${row.speechesInOpening} speeches and ${row.spokenWordsInOpening} spoken words ` +
                `in the opening, of ${row.speechesTotal} speeches in all; ` +
                (row.namedInActionBeforeFirstCue
                  ? "named in action before the first cue."
                  : "first met at the cue itself."),
            })),
            {
              name: "Speakers arriving later",
              text: report.laterSpeakers.length === 0
                ? "Every speaker is introduced inside the opening."
                : report.laterSpeakers.join(", ") + ".",
            },
          ]}
        />
      )}
      {show("windows") && (
        <Wave19Rows
          title="Windows beside the rest"
          explanation="The same counts in each measuring frame."
          emptyText="No elements read yet."
          rows={[
            windowRow("Opening scenes window", report.windows.openingSequence),
            windowRow("Opening pages window", report.windows.openingPages),
            windowRow("Rest of the script", report.windows.rest),
            windowRow("Whole script", report.windows.whole),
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
          renderScreenplayOpeningDepthReport(report),
          "Copied the opening reading.",
          setStatus,
        )}
      >
        Copy opening reading
      </button>
    </section>
  );
}
