/* ToolsHub binder tab: scene (family: story). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { TONE_DEPTH_FEATURES, TONE_FAMILIES, analyzeToneDepth, getToneFamily } from "../../../engine/toneDepth";
import type { ToneDepthLineInput, ToneFamilyId } from "../../../engine/toneDepth";
import { VOICE_DEPTH_FEATURES, analyzeVoiceDepth } from "../../../engine/voiceDepth";
import type { StanceCategoryId, VoiceDepthLineInput } from "../../../engine/voiceDepth";
import { SUBTEXT_MARKER_DEFS, buildDialogueDepthReport, classifyExchangeKind, exchangeUnitsFromBlocks, splitProseExchange } from "../../../story/dialogueDepth";
import type { BeatPlacement, ExchangeClass, ExchangeUnit, SubtextMarkerCategory } from "../../../story/dialogueDepth";
import { PERFORMANCE_MARK_DEFS, createSceneBlock, deriveBlockMarkers, dialogueTurns, letterReport, parsePerformanceMarks, performanceMarkCounts, sceneSummaries, voiceShare } from "../../../story/sceneVoice";
import type { BlockMarker, LetterFrame, ParsedPerformance, PerspectivePerson, SceneBlock } from "../../../story/sceneVoice";
import { dialogueLinesFromBlocks, fingerprintsByCharacter, groupDialogueByCharacter, linesWithAtypicalLength, splitBaselineComparison } from "../../../story/voiceFingerprint";
import type { DialogueLine, VoiceFingerprint } from "../../../story/voiceFingerprint";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { PercentBar, SectionHeading, StatCard, WAVE18_LINE_CAP, WAVE18_ROW_CAP, Wave17Chips, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, copyText, formatNumber, headerLabel, percentText, snippetOf, voiceSlug, wave15Copy, wave17Share, wave17Words, wave18Num, wave18Toggle } from "../shared";

/* ------------------------------------------------------------------ */
/* Scene & voice (detected markers)                                    */
/* ------------------------------------------------------------------ */

/**
 * Scene & voice (src/story/sceneVoice.ts): markers detected from the
 * document text itself — INT./EXT. headings and [Scene] headers,
 * speaker cues (a name in capitals, or "Name:"), quoted dialogue,
 * letter salutations, pronoun perspective, and performance tokens
 * like [breath] or //. Detected blocks feed the model's own
 * derivations (deriveBlockMarkers, dialogueTurns, voiceShare,
 * sceneSummaries, letterReport, parsePerformanceMarks). Detection
 * is a reading aid: it can misread a shouted line as a speaker, it
 * saves nothing, and it never changes the text.
 */

const SCENE_LINE_CAP = 800;

const SCENE_ROW_CAP = 60;

const MARKER_LABELS: Record<string, { name: string; explanation: string }> = {
  "scene-change": { name: "Scene change", explanation: "A new scene or headed section begins here." },
  "time-shift": { name: "Time shift", explanation: "The stated time of day changes here." },
  dialogue: { name: "Dialogue starts", explanation: "A different voice begins speaking here." },
  letter: { name: "Letter", explanation: "A letter block opens here." },
  "perspective-shift": { name: "Perspective shift", explanation: "The pronoun perspective changes here (estimated from pronouns)." },
  "voice-entry": { name: "Voice enters", explanation: "This voice starts speaking here." },
  "voice-exit": { name: "Voice leaves", explanation: "The previous voice stops speaking here." },
};

const BLOCK_KIND_LABELS: Record<string, string> = {
  scene: "Scene",
  dialogue: "Dialogue",
  monologue: "Monologue",
  narration: "Narration",
  letter: "Letter",
  chorus: "Chorus",
  refrain: "Refrain",
  "stage-direction": "Stage direction",
  aside: "Aside",
  interlude: "Interlude",
  verse: "Verse section",
  hook: "Hook section",
  bridge: "Bridge section",
  intro: "Intro section",
  outro: "Outro section",
  chapter: "Chapter",
  act: "Act",
  stanza: "Stanza",
  custom: "Section",
};

function blockKindLabel(kind: string): string {
  return BLOCK_KIND_LABELS[kind]
    ?? `${kind.charAt(0).toUpperCase()}${kind.slice(1).replace(/-/g, " ")}`;
}

function detectPerspective(text: string): PerspectivePerson {
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  const counts: Record<Exclude<PerspectivePerson, "unspecified">, number> = {
    first: 0, second: 0, third: 0,
  };
  for (const word of words) {
    if (["i", "i'm", "i've", "i'll", "my", "me", "mine", "we", "our", "us"].includes(word)) counts.first += 1;
    else if (["you", "your", "yours", "you're"].includes(word)) counts.second += 1;
    else if (["he", "she", "they", "his", "her", "hers", "their", "him", "them"].includes(word)) counts.third += 1;
  }
  const ranked = (Object.entries(counts) as [PerspectivePerson, number][])
    .sort((a, b) => b[1] - a[1]);
  if (ranked[0][1] === 0) return "unspecified";
  // A tie is not a perspective; leave it unstated.
  if (ranked[1][1] === ranked[0][1]) return "unspecified";
  return ranked[0][0];
}

const PERSPECTIVE_LABELS: Record<PerspectivePerson, string> = {
  first: "first person (I / we)",
  second: "second person (you)",
  third: "third person (he / she / they)",
  unspecified: "perspective not stated",
};

interface DetectedScene {
  blocks: SceneBlock[];
  textByBlockId: Record<string, string>;
  voiceNames: Map<string, string>;
  markers: BlockMarker[];
  performance: ParsedPerformance;
  totalLines: number;
  readLines: number;
}

function detectSceneVoice(text: string): DetectedScene {
  const allLines = text.split(/\r\n|\r|\n/);
  const lines = allLines.slice(0, SCENE_LINE_CAP);
  const voiceNames = new Map<string, string>();
  const registerVoice = (name: string): string => {
    const clean = name.replace(/\s+/g, " ").trim();
    const id = voiceSlug(clean);
    if (!voiceNames.has(id)) voiceNames.set(id, clean);
    return id;
  };

  interface Draft {
    kind: string;
    title: string;
    voiceId: string | null;
    setting: string;
    timeLabel: string;
    letter: LetterFrame | null;
    startLine: number;
    lastLine: number;
    lines: string[];
  }
  const drafts: Draft[] = [];
  let current: Draft | null = null;
  const flush = () => {
    if (current && (current.lines.some((line) => line.trim() !== "")
      || current.kind === "scene" || current.kind === "letter")) {
      drafts.push(current);
    }
    current = null;
  };
  const start = (draft: Omit<Draft, "lastLine" | "lines">, firstLine?: string) => {
    flush();
    current = {
      ...draft,
      lastLine: draft.startLine,
      lines: firstLine === undefined ? [] : [firstLine],
    };
  };
  const append = (line: string, index: number) => {
    if (current === null) {
      start({
        kind: "narration", title: "", voiceId: null, setting: "",
        timeLabel: "", letter: null, startLine: index,
      });
    }
    current!.lines.push(line);
    current!.lastLine = index;
  };

  const sceneHeading = /^(INT\.|EXT\.|INT\.\/EXT\.|EXT\.\/INT\.|EST\.|I\/E\.)\s+(.+)$/i;
  const speakerCue = /^[A-Z][A-Z0-9 .,'’\-()]+$/;
  const namedSpeech = /^([A-Z][A-Za-z'’.-]+(?: [A-Z][A-Za-z'’.-]+){0,2}):\s+(.+)$/;
  const salutation = /^Dear\s+(.+?)[,:]\s*$/i;
  const signOff = /^(sincerely|yours truly|yours|love|regards|best|forever yours),?\s*$/i;
  const notAName: ReadonlySet<string> = new Set([
    "note", "verse", "chorus", "hook", "bridge", "intro", "outro",
    "scene", "chapter", "act", "part", "warning", "example",
  ]);

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (line === "") {
      flush();
      return;
    }

    const heading = sceneHeading.exec(line);
    if (heading) {
      const rest = heading[2].trim();
      const dashParts = rest.split(/\s+-\s+/);
      const timeLabel = dashParts.length > 1
        ? dashParts[dashParts.length - 1].trim()
        : "";
      start({
        kind: "scene",
        title: line,
        voiceId: null,
        setting: dashParts.length > 1
          ? dashParts.slice(0, -1).join(" - ").trim()
          : rest,
        timeLabel,
        letter: null,
        startLine: index,
      }, line);
      return;
    }

    const header = headerLabel(line);
    if (header !== null) {
      const firstWord = header.toLowerCase().split(/[\s\d]/)[0];
      const kind = /letter/.test(header.toLowerCase())
        ? "letter"
        : ["scene", "chapter", "act"].includes(firstWord)
          ? "scene"
          : firstWord === "ad-libs" || firstWord === "adlibs"
            ? "interlude"
            : firstWord;
      start({
        kind,
        title: header,
        voiceId: null,
        setting: kind === "scene" ? header : "",
        timeLabel: "",
        letter: kind === "letter"
          ? {
              addresseeVoiceId: null, addresseeLabel: "", salutation: "",
              signOff: "", state: "unknown", replyBlockId: null,
            }
          : null,
        startLine: index,
      });
      return;
    }

    const dear = salutation.exec(line);
    if (dear) {
      start({
        kind: "letter",
        title: line,
        voiceId: null,
        setting: "",
        timeLabel: "",
        letter: {
          addresseeVoiceId: null,
          addresseeLabel: dear[1].trim(),
          salutation: line,
          signOff: "",
          state: "unknown",
          replyBlockId: null,
        },
        startLine: index,
      }, line);
      return;
    }

    if (signOff.test(line) && current?.kind === "letter") {
      if (current.letter) current.letter.signOff = line;
      append(line, index);
      return;
    }

    const named = namedSpeech.exec(line);
    if (named && !notAName.has(named[1].toLowerCase())) {
      start({
        kind: "dialogue",
        title: "",
        voiceId: registerVoice(named[1]),
        setting: "",
        timeLabel: "",
        letter: null,
        startLine: index,
      }, named[2]);
      return;
    }

    const nextLine = lines.slice(index + 1).find((next) => next.trim() !== "");
    const cueWords = line.replace(/\([^)]*\)/g, "").trim().split(/\s+/);
    if (
      speakerCue.test(line)
      && cueWords.length >= 1 && cueWords.length <= 3
      && /[A-Z]{2,}/.test(line)
      && nextLine !== undefined
      && !speakerCue.test(nextLine.trim())
    ) {
      const displayName = line.replace(/\s*\([^)]*\)\s*$/, "")
        .toLowerCase()
        .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
      start({
        kind: "dialogue",
        title: "",
        voiceId: registerVoice(displayName),
        setting: "",
        timeLabel: "",
        letter: null,
        startLine: index,
      });
      return;
    }

    if (/^\(.*\)$/.test(line) && current === null) {
      start({
        kind: "stage-direction", title: "", voiceId: null, setting: "",
        timeLabel: "", letter: null, startLine: index,
      }, line);
      flush();
      return;
    }

    if (/^[“"]/.test(line) && current?.kind !== "dialogue") {
      start({
        kind: "dialogue", title: "", voiceId: null, setting: "",
        timeLabel: "", letter: null, startLine: index,
      }, line);
      return;
    }

    append(line, index);
  });
  flush();

  const blocks: SceneBlock[] = [];
  const textByBlockId: Record<string, string> = {};
  drafts.slice(0, 160).forEach((draft, index) => {
    const id = `detected-block-${index + 1}`;
    const body = draft.lines.join("\n");
    textByBlockId[id] = body;
    blocks.push(createSceneBlock({
      id,
      kind: draft.kind,
      title: draft.title,
      rank: (index + 1) * 1024,
      voiceId: draft.voiceId,
      setting: draft.setting,
      timeLabel: draft.timeLabel,
      perspective: {
        person: detectPerspective(body),
        tense: null,
        focalVoiceId: draft.voiceId,
        distance: null,
      },
      letter: draft.letter,
      startLine: draft.startLine,
      endLine: draft.lastLine + 1,
      notes: "Detected from document text in the Tools hub; not saved.",
    }));
  });

  return {
    blocks,
    textByBlockId,
    voiceNames,
    markers: deriveBlockMarkers(blocks),
    performance: parsePerformanceMarks(lines),
    totalLines: allLines.length,
    readLines: lines.length,
  };
}

type MarkerFilter = "all" | "scene" | "voices" | "letters" | "perspective";

const MARKER_FILTERS: readonly { id: MarkerFilter; name: string; explanation: string }[] = [
  { id: "all", name: "All markers", explanation: "Every detected scene, voice, letter, and perspective marker." },
  { id: "scene", name: "Scenes and time", explanation: "Scene changes and stated time shifts only." },
  { id: "voices", name: "Voices and dialogue", explanation: "Dialogue starts and voices entering or leaving." },
  { id: "letters", name: "Letters", explanation: "Letter openings only." },
  { id: "perspective", name: "Perspective shifts", explanation: "Pronoun perspective changes only (estimated)." },
];

function markerMatchesFilter(marker: BlockMarker, filter: MarkerFilter): boolean {
  switch (filter) {
    case "all": return true;
    case "scene": return marker.kind === "scene-change" || marker.kind === "time-shift";
    case "voices":
      return marker.kind === "dialogue"
        || marker.kind === "voice-entry" || marker.kind === "voice-exit";
    case "letters": return marker.kind === "letter";
    case "perspective": return marker.kind === "perspective-shift";
  }
}

function SceneVoice(props: { documentText: string }): JSX.Element {
  const [filter, setFilter] = useState<MarkerFilter>("all");
  const [status, setStatus] = useState("");
  const detected = useMemo(
    () => detectSceneVoice(props.documentText),
    [props.documentText],
  );
  const { blocks, markers, voiceNames } = detected;
  const turns = useMemo(
    () => dialogueTurns(blocks, detected.textByBlockId),
    [blocks, detected.textByBlockId],
  );
  const shares = useMemo(
    () => voiceShare(blocks, detected.textByBlockId),
    [blocks, detected.textByBlockId],
  );
  const scenes = useMemo(() => sceneSummaries(blocks), [blocks]);
  const letters = useMemo(() => letterReport(blocks), [blocks]);
  const markCounts = useMemo(
    () => performanceMarkCounts(detected.performance.marks),
    [detected.performance.marks],
  );

  const voiceName = (voiceId: string | null): string =>
    voiceId === null ? "unattributed" : voiceNames.get(voiceId) ?? voiceId;
  const blockById = useMemo(
    () => new Map(blocks.map((block) => [block.id, block])),
    [blocks],
  );
  const shownMarkers = markers.filter((marker) => markerMatchesFilter(marker, filter));
  const namedShares = shares.filter((share) => share.voiceId !== null);

  const copyMarkers = () => {
    const text = markers.map((marker) => {
      const block = blockById.get(marker.blockId);
      const label = MARKER_LABELS[marker.kind]?.name ?? marker.kind;
      return `Line ${(marker.line ?? block?.startLine ?? 0) + 1}: ${label}`
        + (marker.fromVoiceId || marker.toVoiceId
          ? ` (${voiceName(marker.fromVoiceId)} → ${voiceName(marker.toVoiceId)})`
          : "")
        + (block?.title ? ` — ${block.title}` : "");
    }).join("\n");
    void copyText(text).then((ok) =>
      setStatus(ok
        ? "Detected markers copied as a plain list."
        : "Copy did not work on this device. The marker list above is still readable here."));
  };

  if (blocks.length === 0) {
    return (
      <div className="vp-tools-stack">
        <SectionHeading
          title="No scenes or voices detected yet"
          explanation="Write a few lines first. Headings like INT. KITCHEN - NIGHT or [Scene 2], speaker cues, quoted dialogue, and Dear … salutations are what this tool detects."
        />
      </div>
    );
  }

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Scenes, voices, and markers in your text"
        explanation="Detected from headings, speaker cues, quotes, salutations, and pronouns. Detection can misread — a shouted short line can look like a speaker cue — and nothing here is saved or written into your piece."
      />
      {detected.totalLines > detected.readLines && (
        <p className="vp-tools-note" role="status">
          Reading the first {detected.readLines} of {detected.totalLines} lines.
        </p>
      )}

      <div className="vp-tools-stats">
        <StatCard
          name="Blocks detected"
          value={String(blocks.length)}
          explanation="Scenes, dialogue, narration, letters, and sections found in the text."
        />
        <StatCard
          name="Named voices"
          value={String(voiceNames.size)}
          explanation={voiceNames.size === 0
            ? "No speaker cues found. A name in capitals above a line, or “Name:”, names a voice."
            : [...voiceNames.values()].join(", ")}
        />
        <StatCard
          name="Markers"
          value={String(markers.length)}
          explanation="Scene changes, voice entries, letters, and perspective shifts derived from the blocks."
        />
        <StatCard
          name="Dialogue turns"
          value={String(turns.length)}
          explanation="Runs of consecutive blocks by the same voice, unattributed runs included."
        />
        <StatCard
          name="Performance marks"
          value={String(detected.performance.marks.length)}
          explanation="Tokens like [breath], [pause:2], /, //, or > found in the lines."
        />
        <StatCard
          name="Letters"
          value={String(letters.letterBlockIds.length)}
          explanation={letters.letterBlockIds.length === 0
            ? "No salutation or [Letter] section detected."
            : "State (sent, answered…) is not guessed from text, so it reads as unknown."}
        />
      </div>

      <SectionHeading
        title="Detected markers"
        explanation="In reading order, with the line each one lands on. Filter by kind, or copy the whole list."
      />
      <div className="vp-tools-choices" role="group" aria-label="Marker kinds to show">
        {MARKER_FILTERS.map((option) => (
          <button
            key={option.id}
            type="button"
            className="vp-tools-choice"
            aria-pressed={filter === option.id}
            onClick={() => setFilter(option.id)}
          >
            <span className="vp-tools-choice__name">{option.name}</span>
            <span className="vp-tools-choice__text">{option.explanation}</span>
          </button>
        ))}
      </div>
      {shownMarkers.length === 0 ? (
        <p className="vp-tools-note">
          No markers of this kind were detected. Try “All markers”, or add a
          heading, speaker cue, or salutation to the piece.
        </p>
      ) : (
        <ol className="vp-tools-list">
          {shownMarkers.slice(0, SCENE_ROW_CAP).map((marker) => {
            const block = blockById.get(marker.blockId);
            const label = MARKER_LABELS[marker.kind]
              ?? { name: marker.kind, explanation: "Detected marker." };
            const lineNumber = (marker.line ?? block?.startLine ?? 0) + 1;
            return (
              <li key={marker.id} className="vp-tools-row">
                <span className="vp-tools-letter" aria-hidden={true}>
                  {lineNumber}
                </span>
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {label.name} — line {lineNumber}
                    {marker.fromVoiceId || marker.toVoiceId
                      ? ` · ${voiceName(marker.fromVoiceId)} → ${voiceName(marker.toVoiceId)}`
                      : ""}
                  </span>
                  <span className="vp-tools-row__text">{label.explanation}</span>
                  {block && (
                    <span className="vp-tools-row__text">
                      {blockKindLabel(block.kind)}
                      {block.title ? ` “${block.title}”` : ""}
                      {block.setting && block.setting !== block.title
                        ? ` · setting: ${block.setting}`
                        : ""}
                      {block.timeLabel ? ` · time: ${block.timeLabel}` : ""}
                      {" · "}
                      {snippetOf(detected.textByBlockId[block.id] ?? "")}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {shownMarkers.length > SCENE_ROW_CAP && (
        <p className="vp-tools-note">
          Showing the first {SCENE_ROW_CAP} of {shownMarkers.length} markers in this group.
        </p>
      )}
      {markers.length > 0 && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={copyMarkers}
        >
          Copy all detected markers
        </button>
      )}
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}

      {namedShares.length > 0 && (
        <>
          <SectionHeading
            title="Who speaks, and how much"
            explanation="Speaking share is a neutral description for balance checks, never a grade. Unattributed blocks are counted separately below."
          />
          <ul className="vp-tools-list">
            {namedShares.map((share) => (
              <li key={share.voiceId} className="vp-tools-card">
                <div className="vp-tools-card__head">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">{voiceName(share.voiceId)}</span>
                    <span className="vp-tools-row__text">
                      {share.turnCount} {share.turnCount === 1 ? "turn" : "turns"} ·{" "}
                      {share.blockCount} {share.blockCount === 1 ? "block" : "blocks"} ·{" "}
                      {share.lineCount} lines
                      {share.wordCount !== null ? ` · ${share.wordCount} words` : ""}
                    </span>
                  </div>
                  <span className="vp-tools-row__name">
                    {Math.round(share.blockShare * 100)}% of blocks
                  </span>
                </div>
                <PercentBar
                  percent={share.blockShare * 100}
                  label={`${voiceName(share.voiceId)}: ${Math.round(share.blockShare * 100)} percent of blocks`}
                />
              </li>
            ))}
          </ul>
          {shares.some((share) => share.voiceId === null) && (
            <p className="vp-tools-note">
              {shares.find((share) => share.voiceId === null)?.blockCount} blocks
              are unattributed — narration, sections, or dialogue without a
              named speaker.
            </p>
          )}
        </>
      )}

      <SectionHeading
        title="Scenes in order"
        explanation="Blocks grouped under the scene heading that governs them. Blocks before any scene heading form the opening group."
      />
      <ol className="vp-tools-list">
        {scenes.slice(0, SCENE_ROW_CAP).map((scene, index) => (
          <li key={scene.sceneId ?? `opening-${index}`} className="vp-tools-row">
            <span className="vp-tools-letter" aria-hidden={true}>{index + 1}</span>
            <div className="vp-tools-row__main">
              <span className="vp-tools-row__name">
                {scene.title || (index === 0 ? "Opening (before any scene heading)" : "Untitled scene")}
              </span>
              <span className="vp-tools-row__text">
                {scene.setting && scene.setting !== scene.title
                  ? `Setting: ${scene.setting} · `
                  : ""}
                {scene.timeLabel ? `Time: ${scene.timeLabel} · ` : ""}
                {scene.blockIds.length} {scene.blockIds.length === 1 ? "block" : "blocks"} ·{" "}
                {scene.lineCount} lines
                {scene.voiceIds.length > 0
                  ? ` · voices: ${scene.voiceIds.map(voiceName).join(", ")}`
                  : " · no named voices"}
              </span>
            </div>
          </li>
        ))}
      </ol>

      <SectionHeading
        title="Blocks as detected"
        explanation="How the text was split, so a misread is easy to spot. Perspective is estimated from pronouns and left unstated on a tie."
      />
      <ol className="vp-tools-list">
        {blocks.slice(0, SCENE_ROW_CAP).map((block) => (
          <li key={block.id} className="vp-tools-row">
            <div className="vp-tools-row__main">
              <span className="vp-tools-row__name">
                {blockKindLabel(block.kind)}
                {block.title ? ` — ${block.title}` : ""}
                {block.voiceId ? ` · ${voiceName(block.voiceId)}` : ""}
              </span>
              <span className="vp-tools-row__text">
                Lines {(block.startLine ?? 0) + 1}–{block.endLine ?? (block.startLine ?? 0) + 1}
                {" · "}{PERSPECTIVE_LABELS[block.perspective.person]}
                {block.letter?.addresseeLabel
                  ? ` · letter to ${block.letter.addresseeLabel}`
                  : ""}
              </span>
              <span className="vp-tools-row__text">
                {snippetOf(detected.textByBlockId[block.id] ?? "") || "(no body lines yet)"}
              </span>
            </div>
          </li>
        ))}
      </ol>
      {blocks.length > SCENE_ROW_CAP && (
        <p className="vp-tools-note">
          Showing the first {SCENE_ROW_CAP} of {blocks.length} detected blocks.
        </p>
      )}

      <SectionHeading
        title="Performance marks"
        explanation="Delivery tokens written into the lines: [breath], [pause], [pause:2], [emphasis], [flat], [whisper], or the shorthand /, //, ///, >, and _. They are read here, never removed from your text."
      />
      {detected.performance.marks.length === 0 ? (
        <p className="vp-tools-note">
          None found. Add one to a line — for example “hold the light
          [breath] hold the line” — and it will be listed here with its line.
        </p>
      ) : (
        <>
          <div className="vp-tools-actions">
            {PERFORMANCE_MARK_DEFS
              .filter((def) => (markCounts[def.kind] ?? 0) > 0)
              .map((def) => (
                <span key={def.kind} className="vp-tools-tag">
                  {def.label} ×{markCounts[def.kind]} — {def.description}
                </span>
              ))}
          </div>
          <ul className="vp-tools-list">
            {detected.performance.marks.slice(0, SCENE_ROW_CAP).map((mark) => {
              const def = PERFORMANCE_MARK_DEFS.find((item) => item.kind === mark.kind);
              return (
                <li key={mark.id} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {def?.label ?? mark.kind} — line {mark.line + 1}
                      {mark.intensity > 1 ? ` · strength ${mark.intensity} of 3` : ""}
                    </span>
                    <span className="vp-tools-row__text">
                      {def?.description ?? "Performance mark."}{" "}
                      Clean line: {snippetOf(detected.performance.cleanLines[mark.line] ?? "")}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Voice fingerprints (wave 11 lane 1)                                 */
/* ------------------------------------------------------------------ */

/**
 * Voice fingerprints (src/story/voiceFingerprint.ts) over the same
 * detected blocks Scene & voice reads: only dialogue attributed to
 * a named speaker (a "Name:" line or a screenplay cue) is counted.
 * Quoted lines with no named speaker are reported as unattributed
 * and set aside — never guessed into a character. Each character
 * is described on their own numbers and compared only with their
 * own earlier lines (early half vs later half); characters are
 * listed in first-appearance order, never ranked, and there is no
 * consistency score. Computed here from the text on screen and
 * not saved anywhere.
 */

function sharePercentText(share: number | null): string {
  return share === null ? "not counted" : `${Math.round(share * 100)}%`;
}

function rateText(rate: number | null): string {
  return rate === null ? "not counted" : `${rate} per 100 words`;
}

function fingerprintCopyText(
  print: VoiceFingerprint,
  name: string,
): string {
  const lines = [
    `Voice fingerprint — ${name}`,
    `${print.lineCount} attributed lines · ${print.wordCount} words · ${print.sentenceCount} sentences`,
  ];
  if (print.lineLengthWords) {
    lines.push(
      `Words per line: average ${print.lineLengthWords.mean}, ` +
      `middle value ${print.lineLengthWords.median}, ` +
      `range ${print.lineLengthWords.min}–${print.lineLengthWords.max}`,
    );
  }
  if (print.sentenceLengthWords) {
    lines.push(
      `Words per sentence: average ${print.sentenceLengthWords.mean}, ` +
      `middle value ${print.sentenceLengthWords.median}`,
    );
  }
  lines.push(
    `Questions: ${sharePercentText(print.questionSentenceShare)} of sentences · ` +
    `Exclamations: ${sharePercentText(print.exclamationSentenceShare)} · ` +
    `Lines ending without punctuation: ${sharePercentText(print.fragmentLineShare)}`,
    `Contractions: ${rateText(print.contractionRatePer100Words)} · ` +
    `Informal forms: ${rateText(print.informalFormRatePer100Words)} · ` +
    `Filler/discourse words: ${rateText(print.discourseMarkerRatePer100Words)}`,
  );
  if (print.signatureWords.length > 0) {
    lines.push(
      `Words they repeat: ${print.signatureWords.map((w) => `${w.word} (${w.count})`).join(", ")}`,
    );
  }
  if (print.repeatedPhrases.length > 0) {
    lines.push(
      `Phrases they repeat: ${print.repeatedPhrases.map((p) => `“${p.phrase}” (${p.count})`).join(", ")}`,
    );
  }
  lines.push(...print.caveats);
  return lines.join("\n");
}

function VoiceFingerprints(props: { documentText: string }): JSX.Element {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const view = useMemo(() => {
    const detected = detectSceneVoice(props.documentText);
    const lines = dialogueLinesFromBlocks(
      detected.blocks,
      detected.textByBlockId,
      { voiceNames: Object.fromEntries(detected.voiceNames) },
    );
    const unattributed = detected.blocks.filter(
      (block) => block.kind === "dialogue" && block.voiceId === null,
    ).length;
    return {
      lines,
      unattributed,
      fingerprints: fingerprintsByCharacter(lines),
      groups: groupDialogueByCharacter(lines),
      capped: detected.readLines < detected.totalLines,
      readLines: detected.readLines,
      totalLines: detected.totalLines,
    };
  }, [props.documentText]);

  const selected = view.fingerprints.find(
    (print) => print.characterId === selectedId,
  ) ?? view.fingerprints[0] ?? null;
  const selectedLines: DialogueLine[] = selected
    ? view.groups.find(
        (group) => group.characterId === selected.characterId,
      )?.lines ?? []
    : [];
  const baseline = useMemo(
    () => (selectedLines.length > 0
      ? splitBaselineComparison(selectedLines)
      : null),
    [selectedLines],
  );
  const atypical = useMemo(
    () => linesWithAtypicalLength(selectedLines).slice(0, 8),
    [selectedLines],
  );

  const heading = (
    <SectionHeading
      title="Voice fingerprint for each speaker"
      explanation={
        "How each named speaker actually talks in this piece: line and " +
        "sentence length, questions, contractions, repeated words and " +
        "phrases, and how their later lines compare with their own " +
        "earlier ones. It describes each voice; it never ranks " +
        "characters against each other or grades consistency."
      }
    />
  );

  if (!selected) {
    return (
      <div className="vp-tools-stack vp-tools-wave11-section">
        {heading}
        <p className="vp-tools-note">
          No dialogue could be attributed to a named speaker yet, so
          there is no fingerprint to read. Speakers are detected from
          “Name:” lines and screenplay-style name cues above their
          lines.
          {view.unattributed > 0
            ? ` ${view.unattributed} quoted dialogue block${view.unattributed === 1 ? " was" : "s were"} found without a named speaker and set aside rather than guessed.`
            : ""}
        </p>
      </div>
    );
  }

  const name = selected.characterName || "Unnamed speaker";
  const shares = selected.sentenceLengthShares;

  const metricValueText = (value: number | null, unit: string): string => {
    if (value === null) return "not counted";
    if (unit === "share") return `${Math.round(value * 100)}%`;
    if (unit === "per-100-words") return `${value} per 100 words`;
    return `${value}`;
  };

  return (
    <div className="vp-tools-stack vp-tools-wave11-section">
      {heading}
      <p className="vp-tools-note">
        Read from {view.lines.length} attributed dialogue line
        {view.lines.length === 1 ? "" : "s"} across{" "}
        {view.fingerprints.length} speaker
        {view.fingerprints.length === 1 ? "" : "s"}, in the order they
        first speak — appearance order, not a ranking.
        {view.unattributed > 0
          ? ` ${view.unattributed} quoted dialogue block${view.unattributed === 1 ? "" : "s"} without a named speaker ${view.unattributed === 1 ? "was" : "were"} set aside, not guessed.`
          : ""}
        {view.capped
          ? ` Only the first ${view.readLines} of ${view.totalLines} lines were read, so later speakers may be missing.`
          : ""}{" "}
        Computed from the text on screen; nothing is saved.
      </p>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-fingerprint-who-label">
          Speaker to read
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-fingerprint-who-label"
        >
          {view.fingerprints.map((print) => (
            <button
              key={print.characterId ?? print.characterName}
              type="button"
              className="vp-tools-choice"
              aria-pressed={print.characterId === selected.characterId}
              onClick={() => { setSelectedId(print.characterId); setStatus(""); }}
            >
              <span className="vp-tools-choice__name">
                {print.characterName || "Unnamed speaker"}
              </span>
              <span className="vp-tools-choice__text">
                {print.lineCount} lines · {print.wordCount} words
                {print.sampleStatus === "small-sample"
                  ? " · small sample, read as a sketch"
                  : ""}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="vp-tools-card">
        <h4 className="vp-tools-card__title">{name}</h4>
        {selected.caveats.map((caveat) => (
          <p key={caveat} className="vp-tools-card__text">{caveat}</p>
        ))}
        <div className="vp-tools-stats">
          <StatCard
            name="Attributed lines"
            value={`${selected.lineCount}`}
            explanation={`${selected.wordCount} words in ${selected.sentenceCount} sentences.`}
          />
          <StatCard
            name="Words per line"
            value={selected.lineLengthWords
              ? `average ${selected.lineLengthWords.mean}`
              : "not counted"}
            explanation={selected.lineLengthWords
              ? `Middle value ${selected.lineLengthWords.median}; shortest ${selected.lineLengthWords.min}, longest ${selected.lineLengthWords.max}.`
              : "No attributed lines to measure."}
          />
          <StatCard
            name="Words per sentence"
            value={selected.sentenceLengthWords
              ? `average ${selected.sentenceLengthWords.mean}`
              : "not counted"}
            explanation={selected.sentenceLengthWords
              ? `Middle value ${selected.sentenceLengthWords.median}; shortest ${selected.sentenceLengthWords.min}, longest ${selected.sentenceLengthWords.max}. Abbreviations can split a sentence, so treat this as an estimate.`
              : "No sentences to measure."}
          />
          <StatCard
            name="Questions"
            value={sharePercentText(selected.questionSentenceShare)}
            explanation="Share of this speaker's sentences that end as questions."
          />
          <StatCard
            name="Exclamations"
            value={sharePercentText(selected.exclamationSentenceShare)}
            explanation="Share of sentences that end with an exclamation mark."
          />
          <StatCard
            name="Lines trailing off"
            value={sharePercentText(selected.fragmentLineShare)}
            explanation="Lines with no ending punctuation — fragments or trailing off."
          />
          <StatCard
            name="Contractions"
            value={rateText(selected.contractionRatePer100Words)}
            explanation="Forms like “don't” and “we're”. Possessive “'s” is not counted."
          />
          <StatCard
            name="Informal spoken forms"
            value={rateText(selected.informalFormRatePer100Words)}
            explanation="Words like “gonna”, “yeah”, and “ain't”, counted as voice, not error."
          />
          <StatCard
            name="Filler and discourse words"
            value={rateText(selected.discourseMarkerRatePer100Words)}
            explanation="Words like “well”, “look”, “actually”, and “hmm” when this speaker uses them."
          />
          <StatCard
            name="Average word length"
            value={selected.averageWordLength === null
              ? "not counted"
              : `${selected.averageWordLength} letters`}
            explanation={`${sharePercentText(selected.longWordShare)} of their words have 7 or more letters.`}
          />
          <StatCard
            name="Different words used"
            value={`${selected.vocabularySize}`}
            explanation={
              selected.typeTokenRatio === null
                ? "No words to count yet."
                : `${sharePercentText(selected.hapaxShare)} of those words appear exactly once. Vocabulary ratios shrink as samples grow, so only compare like-sized samples.`
            }
          />
          <StatCard
            name="Words in all caps"
            value={sharePercentText(selected.capsWordShare)}
            explanation="Share of words written in capital letters (2 or more letters)."
          />
        </div>

        {shares && (
          <>
            <p className="vp-tools-card__text">
              <strong>Sentence lengths:</strong> short (5 words or
              fewer) {sharePercentText(shares.short)}, medium{" "}
              {sharePercentText(shares.medium)}, long (16 words or
              more) {sharePercentText(shares.long)}.
            </p>
            <PercentBar
              percent={shares.short * 100}
              label={`Short sentences: ${sharePercentText(shares.short)} of ${name}'s sentences`}
            />
            <PercentBar
              percent={shares.medium * 100}
              label={`Medium sentences: ${sharePercentText(shares.medium)} of ${name}'s sentences`}
            />
            <PercentBar
              percent={shares.long * 100}
              label={`Long sentences: ${sharePercentText(shares.long)} of ${name}'s sentences`}
            />
          </>
        )}

        <p className="vp-tools-card__text">
          <strong>Pronouns:</strong> first person (I, we){" "}
          {rateText(selected.pronounRatesPer100Words.first)} · second
          person (you) {rateText(selected.pronounRatesPer100Words.second)}{" "}
          · third person (he, she, they){" "}
          {rateText(selected.pronounRatesPer100Words.third)}.
        </p>
        <p className="vp-tools-card__text">
          <strong>Punctuation:</strong> commas{" "}
          {rateText(selected.punctuationPer100Words.comma)} · semicolons{" "}
          {rateText(selected.punctuationPer100Words.semicolon)} · colons{" "}
          {rateText(selected.punctuationPer100Words.colon)} · dashes{" "}
          {rateText(selected.punctuationPer100Words.dash)} · ellipses{" "}
          {rateText(selected.punctuationPer100Words.ellipsis)}.
        </p>

        <p className="vp-tools-card__text">
          <strong>How {name} opens lines:</strong>{" "}
          {selected.openingWords.length > 0
            ? selected.openingWords
                .map((opening) =>
                  `“${opening.word}” ${opening.count} time${opening.count === 1 ? "" : "s"} (${sharePercentText(opening.share)} of lines)`)
                .join(" · ")
            : "no opening words counted yet."}
        </p>
        <p className="vp-tools-card__text">
          <strong>Words {name} repeats:</strong>{" "}
          {selected.signatureWords.length > 0
            ? selected.signatureWords
                .map((word) => `${word.word} (${word.count})`)
                .join(", ")
            : "no content word repeats yet in these lines."}
        </p>
        <p className="vp-tools-card__text">
          <strong>Phrases {name} repeats:</strong>{" "}
          {selected.repeatedPhrases.length > 0
            ? selected.repeatedPhrases
                .map((phrase) => `“${phrase.phrase}” (${phrase.count})`)
                .join(", ")
            : "no two- or three-word phrase repeats yet."}
        </p>

        <div className="vp-tools-actions">
          <button
            type="button"
            className="vp-tools-button"
            onClick={() => {
              void copyText(fingerprintCopyText(selected, name)).then((ok) =>
                setStatus(ok
                  ? `Fingerprint for ${name} copied.`
                  : "Copy did not work on this device. The fingerprint is on this card to read."));
            }}
          >
            Copy {name}&rsquo;s fingerprint
          </button>
        </div>
        {status !== "" && (
          <p className="vp-tools-status" role="status">{status}</p>
        )}
      </div>

      {baseline && (
        <>
          <SectionHeading
            title={`${name}: later lines vs their own earlier lines`}
            explanation={
              `The first ${baseline.baselineLineCount} attributed lines are ` +
              `the baseline; the later ${baseline.sampleLineCount} are ` +
              "compared with them, measure by measure. A shift can be " +
              "drift, or the character breaking down, performing, or " +
              "growing — the numbers describe, you decide. There is no " +
              "overall consistency score."
            }
          />
          {baseline.caveats.map((caveat) => (
            <p key={caveat} className="vp-tools-note">{caveat}</p>
          ))}
          {baseline.status === "compared" && baseline.shifts.length === 0 && (
            <p className="vp-tools-note">
              Every measure stayed similar to {name}&rsquo;s own
              baseline within the usual wobble.
            </p>
          )}
          <ul className="vp-tools-list">
            {baseline.metrics.map((metric) => (
              <li key={metric.metric} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">{metric.label}</span>
                  <span className="vp-tools-row__text">
                    Earlier {metricValueText(metric.baseline, metric.unit)}{" "}
                    → later {metricValueText(metric.sample, metric.unit)} ·{" "}
                    {metric.direction === "higher"
                      ? "higher than their baseline"
                      : metric.direction === "lower"
                        ? "lower than their baseline"
                        : metric.direction === "similar"
                          ? "similar to their baseline"
                          : "not comparable yet — too few lines on one side"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {baseline.newVocabulary && (
            <p className="vp-tools-note">
              Later lines use {baseline.newVocabulary.newWordCount} word
              {baseline.newVocabulary.newWordCount === 1 ? "" : "s"} the
              earlier lines never used
              {baseline.newVocabulary.examples.length > 0
                ? `, including ${baseline.newVocabulary.examples.join(", ")}`
                : ""}
              . New words are expected as scenes and settings change.
            </p>
          )}
          {(baseline.baselinePhrasesInSample.length > 0
            || baseline.baselinePhrasesAbsentFromSample.length > 0) && (
            <p className="vp-tools-note">
              {baseline.baselinePhrasesInSample.length > 0
                ? `Repeated earlier phrases still present later: ${baseline.baselinePhrasesInSample.map((p) => `“${p}”`).join(", ")}. `
                : ""}
              {baseline.baselinePhrasesAbsentFromSample.length > 0
                ? `Repeated earlier phrases not seen later: ${baseline.baselinePhrasesAbsentFromSample.map((p) => `“${p}”`).join(", ")} — absence in a short sample means little.`
                : ""}
            </p>
          )}
        </>
      )}

      {atypical.length > 0 && (
        <>
          <SectionHeading
            title={`Lines far from ${name}'s usual length`}
            explanation={
              "Lines much longer or shorter than this speaker's middle " +
              "line length. A long speech or a clipped reply may be " +
              "exactly right for the moment — these are prompts to " +
              "re-read, not errors."
            }
          />
          <ul className="vp-tools-list">
            {atypical.map((line) => (
              <li key={line.index} className="vp-tools-row vp-tools-row--stack">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {line.kind === "much-longer" ? "Much longer" : "Much shorter"}{" "}
                    — {line.wordCount} words against a middle value of{" "}
                    {line.medianWordsPerLine}
                  </span>
                  <span className="vp-tools-row__text vp-tools-line-text">
                    “{selectedLines[line.index]?.text ?? ""}”
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/* ---------------- Dialogue depth (Scene & voice tab) --------------- */

/**
 * Dialogue depth (src/story/dialogueDepth.ts): two descriptive
 * readings over the exchange this sheet already detects. Subtext
 * surface markers name what a line does on the page — deflects,
 * denies, hedges, trails off, echoes, or names a feeling outright
 * (reported beside the indirect markers, neither side preferred) —
 * with the exact words that matched. The module never infers what
 * a line really means. Beat/action balance counts how dialogue,
 * action beats, and narration sit around each other; a long
 * unbroken dialogue run is a stretch to look at, not a fault.
 * Units come from the scene detector's blocks; narration blocks
 * are split into quoted dialogue and narration by the engine's
 * prose splitter, which never guesses a speaker, so sequence
 * markers (echo, question returned, brief reply) only fire between
 * two named speakers.
 */

const DIALOGUE_UNIT_CAP = 400;

const DIALOGUE_LINE_PAGE = 12;

const EXCHANGE_CLASS_LABELS: Record<ExchangeClass, {
  name: string; explanation: string;
}> = {
  dialogue: {
    name: "Dialogue",
    explanation: "Spoken lines: named speakers, quoted speech, letters read as speech.",
  },
  action: {
    name: "Action beats",
    explanation: "Stage directions and parenthesised beats between lines.",
  },
  narration: {
    name: "Narration",
    explanation: "Prose around the quotes, including dialogue tags like “she said”.",
  },
  other: {
    name: "Other",
    explanation: "Blocks whose kind is none of the above, kept and counted rather than dropped.",
  },
};

const BEAT_PLACEMENT_LABELS: Record<BeatPlacement, string> = {
  opening: "Before the first line (opening)",
  closing: "After the last line (closing)",
  "within-turn": "Inside one speaker's turn",
  "between-turns": "Between two speakers' turns",
  "beside-other": "Beside narration or other blocks",
  standalone: "Standing alone, no dialogue around it",
};

type DialogueView = "all" | "markers" | "balance";

const DIALOGUE_VIEWS: readonly {
  id: DialogueView; name: string; explanation: string;
}[] = [
  { id: "all", name: "Both readings", explanation: "Surface markers and beat balance, one after the other." },
  { id: "markers", name: "Subtext markers", explanation: "Deflections, hedges, trailing off, stated feeling, and the lines carrying them." },
  { id: "balance", name: "Beat balance", explanation: "How dialogue, action beats, and narration are spaced through the piece." },
];

function DialogueDepth(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<DialogueView>("all");
  const [lineCap, setLineCap] = useState(DIALOGUE_LINE_PAGE);
  const [status, setStatus] = useState("");

  const reading = useMemo(() => {
    const detected = detectSceneVoice(props.documentText);
    const base = exchangeUnitsFromBlocks(
      detected.blocks,
      detected.textByBlockId,
      { voiceNames: Object.fromEntries(detected.voiceNames) },
    );
    const units: ExchangeUnit[] = [];
    for (const unit of base) {
      const kind = classifyExchangeKind(unit.kind);
      if (kind === "narration" || kind === "other") {
        // Quoted speech inside prose becomes dialogue; the rest
        // stays narration. Attribution is never guessed.
        units.push(...splitProseExchange(unit.text));
      } else {
        units.push(unit);
      }
    }
    const capped = units.length > DIALOGUE_UNIT_CAP;
    const read = units.slice(0, DIALOGUE_UNIT_CAP);
    return {
      units: read,
      totalUnits: units.length,
      capped,
      cappedLines: detected.readLines < detected.totalLines,
      readLines: detected.readLines,
      totalLines: detected.totalLines,
      report: buildDialogueDepthReport({ units: read }),
    };
  }, [props.documentText]);

  const { report } = reading;
  const headline = report.headline;
  const showMarkers = view === "all" || view === "markers";
  const showBalance = view === "all" || view === "balance";
  const markerDefs = new Map<SubtextMarkerCategory, string>(
    SUBTEXT_MARKER_DEFS.map((def) => [def.category, def.description]),
  );
  const linesWithMarkers = report.subtext.lines.filter(
    (line) => line.markerCount > 0,
  );
  const shownLines = linesWithMarkers.slice(0, lineCap);

  const copySummary = () => {
    const text = [
      "Dialogue depth — surface markers and beat balance (descriptive, not a grade)",
      `${headline.dialogueLines} dialogue lines, ${headline.dialogueWords} dialogue words (${percentText(headline.dialogueWordShare)} of all words read).`,
      `${headline.markerCount} surface markers on ${headline.linesWithAnyMarker} lines; ${headline.statedFeelingLines} lines name a feeling outright, ${headline.indirectOnlyLines} carry indirect markers only.`,
      ...report.subtext.byCategory
        .filter((total) => total.count > 0)
        .map((total) =>
          `- ${total.label}: ${total.count} on ${total.linesWith} lines (${total.per100DialogueWords} per 100 dialogue words)`),
      headline.dialoguePerActionWord !== null
        ? `Dialogue runs at ${formatNumber(headline.dialoguePerActionWord)} dialogue words per action word.`
        : "No action beats were read, so no dialogue-to-action ratio is stated.",
      `Longest unbroken dialogue run: ${headline.longestDialogueRunLines} lines.`,
    ].join("\n");
    void copyText(text).then((ok) =>
      setStatus(ok
        ? "Dialogue-depth summary copied."
        : "Copy did not work on this device. The reading is on this card to read."));
  };

  return (
    <div className="vp-tools-stack vp-tools-wave13-section">
      <SectionHeading
        title="Dialogue depth: markers and beat balance"
        explanation={
          "What your dialogue lines do on the surface — deflect, " +
          "hedge, trail off, echo, or name a feeling outright — and " +
          "how action beats and narration sit between them. Markers " +
          "are evidence to look at, never a reading of what a line " +
          "really means, and no shape here is graded."
        }
      />
      {reading.totalUnits === 0 ? (
        <p className="vp-tools-note">
          Nothing to read yet. Dialogue is detected from “Name:” lines,
          screenplay-style name cues, and quoted speech in prose;
          action beats from parenthesised directions.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">
            Read {reading.units.length} exchange units (dialogue lines,
            action beats, narration)
            {reading.capped
              ? ` — the first ${DIALOGUE_UNIT_CAP} of ${reading.totalUnits}, so later exchanges are not counted`
              : ""}
            {reading.cappedLines
              ? `; only the first ${reading.readLines} of ${reading.totalLines} document lines were scanned`
              : ""}
            . Quoted lines without a named speaker are counted as
            dialogue but never guessed into a character, so echo,
            question-returned, and brief-reply markers only fire
            between two named speakers. Computed from the text on
            screen; nothing is saved.
          </p>
          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-dialogue-view-label">
              Which dialogue reading to show
            </span>
            <div
              className="vp-tools-choices"
              role="group"
              aria-labelledby="vp-tools-dialogue-view-label"
            >
              {DIALOGUE_VIEWS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={view === option.id}
                  onClick={() => setView(option.id)}
                >
                  <span className="vp-tools-choice__name">{option.name}</span>
                  <span className="vp-tools-choice__text">
                    {option.explanation}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="vp-tools-stats">
            <StatCard
              name="Dialogue lines"
              value={String(headline.dialogueLines)}
              explanation={`${headline.dialogueWords} dialogue words, ${percentText(headline.dialogueWordShare)} of all words read.`}
            />
            <StatCard
              name="Surface markers"
              value={String(headline.markerCount)}
              explanation={`On ${headline.linesWithAnyMarker} of ${headline.dialogueLines} dialogue lines. A line with none is as legitimate as a line dense with them.`}
            />
            <StatCard
              name="Feeling named outright"
              value={`${headline.statedFeelingLines} lines`}
              explanation={`${headline.indirectOnlyLines} lines carry indirect markers only; ${report.subtext.plainLines} carry no markers at all. Neither mix is preferred.`}
            />
            <StatCard
              name="Longest unbroken dialogue run"
              value={`${headline.longestDialogueRunLines} lines`}
              explanation={
                headline.extendedDialogueRuns > 0
                  ? `${headline.extendedDialogueRuns} run${headline.extendedDialogueRuns === 1 ? "" : "s"} of 6+ lines with no beat or narration between — stretches to look at, not faults.`
                  : "No run of 6+ dialogue lines without a beat or narration between them."
              }
            />
          </div>

          {showMarkers && (
            <>
              <SectionHeading
                title="Subtext surface markers"
                explanation="Each kind of marker found, how often, and what it looks like. Phrase lists are closed and English-only, so a marker the lists do not know is simply not counted."
              />
              {headline.dialogueLines === 0 ? (
                <p className="vp-tools-note">
                  No dialogue lines were detected, so there are no
                  markers to read. Quoted speech, “Name:” lines, and
                  screenplay name cues are what this reading sees.
                </p>
              ) : headline.markerCount === 0 ? (
                <p className="vp-tools-note">
                  No surface markers found in {headline.dialogueLines}{" "}
                  dialogue lines. That describes the lines as plainly
                  spoken on the page; it says nothing about what is
                  underneath them.
                </p>
              ) : (
                <>
                  <ul className="vp-tools-list">
                    {report.subtext.byCategory
                      .filter((total) => total.count > 0)
                      .map((total) => (
                        <li key={total.category} className="vp-tools-row">
                          <div className="vp-tools-row__main">
                            <span className="vp-tools-row__name">
                              {total.label} — {total.count} marker
                              {total.count === 1 ? "" : "s"} on{" "}
                              {total.linesWith} line
                              {total.linesWith === 1 ? "" : "s"}
                            </span>
                            <span className="vp-tools-row__text">
                              {total.per100DialogueWords} per 100 dialogue
                              words. {markerDefs.get(total.category) ?? ""}
                            </span>
                          </div>
                        </li>
                      ))}
                  </ul>
                  {report.subtext.coOccurrence.length > 0 && (
                    <p className="vp-tools-note">
                      Markers that share a line:{" "}
                      {report.subtext.coOccurrence
                        .slice(0, 6)
                        .map((pair) => {
                          const labelOf = (category: SubtextMarkerCategory) =>
                            SUBTEXT_MARKER_DEFS.find(
                              (def) => def.category === category,
                            )?.label ?? category;
                          return `${labelOf(pair.a)} with ${labelOf(pair.b)} (${pair.lines} line${pair.lines === 1 ? "" : "s"})`;
                        })
                        .join("; ")}
                      .
                    </p>
                  )}
                  <SectionHeading
                    title="Lines carrying markers"
                    explanation="The line as written, who speaks it when a speaker was named, and the exact words that matched each marker."
                  />
                  <ul className="vp-tools-list">
                    {shownLines.map((line) => {
                      const unit = reading.units[line.unitIndex];
                      const speaker = unit?.characterName
                        ? unit.characterName
                        : "Speaker not named";
                      return (
                        <li
                          key={line.unitIndex}
                          className="vp-tools-card"
                        >
                          <p className="vp-tools-evidence">
                            {speaker}: “{snippetOf(unit?.text ?? "", 160)}”
                          </p>
                          <ul className="vp-tools-list">
                            {line.markers.map((marker, index) => (
                              <li
                                key={`${marker.category}-${marker.start}-${index}`}
                                className="vp-tools-row"
                              >
                                <div className="vp-tools-row__main">
                                  <span className="vp-tools-row__name">
                                    {SUBTEXT_MARKER_DEFS.find(
                                      (def) =>
                                        def.category === marker.category,
                                    )?.label ?? marker.category}
                                    : “{marker.text}”
                                  </span>
                                  <span className="vp-tools-row__text">
                                    {markerDefs.get(marker.category) ?? ""}
                                    {marker.detail
                                      ? ` Evidence: ${marker.detail}.`
                                      : ""}
                                  </span>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </li>
                      );
                    })}
                  </ul>
                  {linesWithMarkers.length > shownLines.length && (
                    <button
                      type="button"
                      className="vp-tools-button vp-tools-button--wide"
                      onClick={() =>
                        setLineCap((cap) => cap + DIALOGUE_LINE_PAGE)}
                    >
                      Show more marked lines (
                      {linesWithMarkers.length - shownLines.length} more)
                    </button>
                  )}
                </>
              )}
            </>
          )}

          {showBalance && (
            <>
              <SectionHeading
                title="Beat and action balance"
                explanation="How much of the piece is dialogue, action, and narration, and where the beats land. Shares are of words read, and every bar travels with its number in words."
              />
              <ul className="vp-tools-list">
                {report.balance.byClass
                  .filter((total) => total.units > 0)
                  .map((total) => (
                    <li
                      key={total.class}
                      className="vp-tools-card"
                    >
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">
                          {EXCHANGE_CLASS_LABELS[total.class].name} —{" "}
                          {total.units} unit{total.units === 1 ? "" : "s"},{" "}
                          {total.words} words ({percentText(total.wordShare)}{" "}
                          of words)
                        </span>
                        <span className="vp-tools-row__text">
                          {EXCHANGE_CLASS_LABELS[total.class].explanation}
                        </span>
                      </div>
                      <PercentBar
                        percent={total.wordShare * 100}
                        label={`${EXCHANGE_CLASS_LABELS[total.class].name} is ${percentText(total.wordShare)} of words read`}
                      />
                    </li>
                  ))}
              </ul>
              <div className="vp-tools-stats">
                <StatCard
                  name="Dialogue per action word"
                  value={
                    report.balance.dialoguePerActionWord === null
                      ? "not stated"
                      : `${formatNumber(report.balance.dialoguePerActionWord)} to 1`
                  }
                  explanation={
                    report.balance.dialoguePerActionWord === null
                      ? "No action beats were read, so no ratio is invented."
                      : "Dialogue words for each action-beat word. A bare-room two-hander runs high; a staged scene runs low."
                  }
                />
                <StatCard
                  name="Turns"
                  value={String(report.balance.turnCount)}
                  explanation={
                    report.balance.averageTurnWords === null
                      ? "No dialogue turns were read."
                      : `Average turn ${formatNumber(report.balance.averageTurnWords)} words${report.balance.longestTurn ? `; longest turn ${report.balance.longestTurn.lines} lines, ${report.balance.longestTurn.words} words` : ""}.`
                  }
                />
                <StatCard
                  name="Dialogue between beats"
                  value={`${report.balance.betweenBeats.maxDialogueLines} lines at most`}
                  explanation={`Across ${report.balance.betweenBeats.segments} stretch${report.balance.betweenBeats.segments === 1 ? "" : "es"} split by action beats; average ${formatNumber(report.balance.betweenBeats.meanDialogueLines)} dialogue lines per stretch.`}
                />
              </div>
              {report.balance.beatPlacement.some(
                (placement) => placement.units > 0,
              ) && (
                <>
                  <SectionHeading
                    title="Where the beats land"
                    explanation="Each action beat placed by what surrounds it."
                  />
                  <ul className="vp-tools-list">
                    {report.balance.beatPlacement
                      .filter((placement) => placement.units > 0)
                      .map((placement) => (
                        <li
                          key={placement.placement}
                          className="vp-tools-row"
                        >
                          <div className="vp-tools-row__main">
                            <span className="vp-tools-row__name">
                              {BEAT_PLACEMENT_LABELS[placement.placement]} —{" "}
                              {placement.units} beat
                              {placement.units === 1 ? "" : "s"}
                            </span>
                            <span className="vp-tools-row__text">
                              {placement.words} action words in this
                              placement.
                            </span>
                          </div>
                        </li>
                      ))}
                  </ul>
                </>
              )}
              {report.balance.extendedDialogueRuns.length > 0 && (
                <>
                  <SectionHeading
                    title="Long unbroken dialogue stretches"
                    explanation="Runs of 6 or more dialogue lines with no beat or narration between them — places to look at the rhythm, not faults to fix."
                  />
                  <ul className="vp-tools-list">
                    {report.balance.extendedDialogueRuns.map((run) => (
                      <li
                        key={`${run.startIndex}-${run.endIndex}`}
                        className="vp-tools-row"
                      >
                        <div className="vp-tools-row__main">
                          <span className="vp-tools-row__name">
                            {run.unitCount} dialogue lines in a row,{" "}
                            {run.wordCount} words
                          </span>
                          <span className="vp-tools-row__text">
                            Starts: “
                            {snippetOf(
                              reading.units[run.startIndex]?.text ?? "",
                              90,
                            )}
                            ”
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {report.balance.byCharacter.length > 0 && (
                <>
                  <SectionHeading
                    title="Balance per named speaker"
                    explanation="Only speakers the detector could name. Each speaker is described on their own terms, never ranked."
                  />
                  <ul className="vp-tools-list">
                    {report.balance.byCharacter.map((character) => (
                      <li
                        key={character.characterId}
                        className="vp-tools-row"
                      >
                        <div className="vp-tools-row__main">
                          <span className="vp-tools-row__name">
                            {character.characterName || "Named speaker"} —{" "}
                            {character.dialogueLines} lines,{" "}
                            {character.dialogueWords} words (
                            {percentText(character.dialogueWordShare)} of
                            dialogue)
                          </span>
                          <span className="vp-tools-row__text">
                            {character.turns} turn
                            {character.turns === 1 ? "" : "s"};{" "}
                            {character.actionUnits} action beat
                            {character.actionUnits === 1 ? "" : "s"}{" "}
                            attributed to them
                            {character.actionPerLine !== null
                              ? ` (${formatNumber(character.actionPerLine, 2)} per dialogue line)`
                              : ""}
                            .
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}

          {report.notes.length > 0 && (
            <ul className="vp-tools-list">
              {report.notes.map((note, index) => (
                <li key={`${note.code}-${index}`} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {note.severity === "warn"
                        ? "Worth knowing"
                        : "How this was read"}
                    </span>
                    <span className="vp-tools-row__text">{note.message}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={copySummary}
          >
            Copy dialogue-depth summary
          </button>
          {status !== "" && (
            <p className="vp-tools-status" role="status">{status}</p>
          )}
        </>
      )}
    </div>
  );
}

/* ---------------- Voice depth (voiceDepth) ---------------- */

type VoiceView = "all" | "distribution" | "diction" | "shape" | "stance" | "address" | "rhythm";

const VOICE_VIEWS: readonly { id: VoiceView; name: string; explanation: string }[] = [
  { id: "all", name: "All readings", explanation: "Distribution, diction, shape, stance, address, and rhythm together." },
  { id: "distribution", name: "Voice distribution", explanation: "Who carries how much, in what runs, and where each voice returns." },
  { id: "diction", name: "Diction signature", explanation: "Distinct words, single-use words, and words concentrated in one voice." },
  { id: "shape", name: "Sentence shape", explanation: "Segment lengths, endings, and words that keep opening segments." },
  { id: "stance", name: "Stance markers", explanation: "Certainty, hedging, negation, and modal words, counted openly." },
  { id: "address", name: "Address & self", explanation: "I, we, and you, commands, questions, and words naming the writing." },
  { id: "rhythm", name: "Voice rhythm", explanation: "Line-length pattern, repeated lines, and recurring openings." },
];

const STANCE_EXTRA_LABELS: readonly { id: StanceCategoryId; label: string }[] = [
  { id: "certainty", label: "Extra certainty words (comma-separated, optional)" },
  { id: "hedging", label: "Extra hedging words (comma-separated, optional)" },
  { id: "negation", label: "Extra negation words (comma-separated, optional)" },
];

function VoiceSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<VoiceView>("all");
  const [useLabels, setUseLabels] = useState(true);
  const [extraCertainty, setExtraCertainty] = useState("");
  const [extraHedging, setExtraHedging] = useState("");
  const [extraNegation, setExtraNegation] = useState("");
  const [extraMeta, setExtraMeta] = useState("");
  const [excluded, setExcluded] = useState("");
  const [featureId, setFeatureId] = useState(VOICE_DEPTH_FEATURES[0].id);
  const show = (id: Exclude<VoiceView, "all">): boolean =>
    view === "all" || view === id;
  const extraByCategory: Record<string, [string, (value: string) => void]> = {
    certainty: [extraCertainty, setExtraCertainty],
    hedging: [extraHedging, setExtraHedging],
    negation: [extraNegation, setExtraNegation],
  };

  const parsed = useMemo(() => {
    const lines: VoiceDepthLineInput[] = [];
    const docLineNumbers: number[] = [];
    let section: string | undefined;
    let stanza = 0;
    let total = 0;
    props.documentText.split(/\r\n|\r|\n/).forEach((raw, index) => {
      const header = headerLabel(raw);
      if (header !== null) {
        section = header;
        stanza += 1;
        return;
      }
      const text = raw.trim();
      if (text === "") {
        stanza += 1;
        return;
      }
      total += 1;
      if (lines.length >= WAVE18_LINE_CAP) return;
      // A voice label is only a short “Name:” start the writer
      // wrote; anything else stays unlabelled, never guessed.
      const labelled = useLabels
        ? /^([A-Za-z][A-Za-z0-9' -]{0,29}):\s+(\S.*)$/.exec(text)
        : null;
      lines.push({
        text: labelled ? labelled[2] : text,
        voice: labelled ? labelled[1].trim() : undefined,
        section,
        stanzaIndex: stanza,
      });
      docLineNumbers.push(index + 1);
    });
    return { lines, docLineNumbers, total };
  }, [props.documentText, useLabels]);

  const analysis = useMemo(
    () => analyzeVoiceDepth({
      lines: parsed.lines,
      additionalStanceWords: {
        certainty: wave17Words(extraCertainty),
        hedging: wave17Words(extraHedging),
        negation: wave17Words(extraNegation),
      },
      additionalMetaWords: wave17Words(extraMeta),
      excludedWords: wave17Words(excluded),
    }),
    [parsed, extraCertainty, extraHedging, extraNegation, extraMeta, excluded],
  );
  const { distribution, diction, sentenceShape, stance, address, rhythm } = analysis;
  const lineNo = (lineIndex: number): number =>
    parsed.docLineNumbers[lineIndex] ?? lineIndex + 1;
  const voiceName = (voice: string | null): string => voice ?? "Unlabelled";
  const feature = VOICE_DEPTH_FEATURES.find((item) => item.id === featureId);

  return (
    <section className="vp-tools-stack vp-tools-wave18-section" aria-label="Voice depth">
      <SectionHeading
        title="Voice depth: the speaking voice of the whole piece"
        explanation="Who carries the lines, diction, sentence shape, stance, and address."
      />
      <p className="vp-tools-note">
        A voice label is taken only from a short “Name:” start you
        wrote at a line's beginning; unlabelled lines stay
        unlabelled and are never assigned a guessed speaker. Stance,
        person, and writing-naming words come from authored starting
        lists — a word the lists do not know stays invisible until
        you add it below. Counts describe the voice; no voice is
        ranked against another.
        {parsed.total > parsed.lines.length
          ? ` Reading the first ${parsed.lines.length} of ${parsed.total} written lines.`
          : ""}
      </p>
      {analysis.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <Wave17Choices
        label="Which voice reading to show"
        options={VOICE_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Use “Name:” line starts as voice labels",
        text: "Off reads every line as one unlabelled voice.",
        pressed: useLabels,
        onToggle: () => setUseLabels((value) => !value),
      })}
      {STANCE_EXTRA_LABELS.map((item) => (
        <Wave17TextField
          key={item.id}
          id={`vp-tools-voice-extra-${item.id}`}
          label={item.label}
          value={extraByCategory[item.id][0]}
          placeholder="Counted for this reading only"
          onChange={extraByCategory[item.id][1]}
        />
      ))}
      <Wave17TextField
        id="vp-tools-voice-extra-meta"
        label="Extra words naming the writing (comma-separated, optional)"
        value={extraMeta}
        placeholder="For example “chorus, notebook”"
        onChange={setExtraMeta}
      />
      <Wave17TextField
        id="vp-tools-voice-excluded"
        label="Words to leave out of every list (comma-separated, optional)"
        value={excluded}
        placeholder="For a word you use in another sense"
        onChange={setExcluded}
      />

      {distribution.writtenLineCount === 0 ? (
        <p className="vp-tools-note">
          No written lines yet. Write some lines — label a speaker
          like “Mara: …” if you want voices told apart — and the
          readings will appear here.
        </p>
      ) : (
        <>
          {show("distribution") && (
            <>
              <SectionHeading
                title="Voice distribution"
                explanation="Lines and words per voice, runs, turns, and returns after absence."
              />
              <div className="vp-tools-stats">
                <StatCard name="Written lines" value={String(distribution.writtenLineCount)} explanation={`${distribution.wordCount} words read.`} />
                <StatCard name="Labelled voices" value={String(distribution.labelledVoiceCount)} explanation={`${distribution.unlabelledLineCount} lines carry no label.`} />
                <StatCard name="Runs" value={String(distribution.runCount)} explanation={`${distribution.turnCount} turns between voices.`} />
                <StatCard name="Returns" value={String(distribution.returns.length)} explanation="Re-entries after at least two lines away." />
              </div>
              <ul className="vp-tools-list">
                {distribution.voices.slice(0, WAVE18_ROW_CAP).map((voice) => (
                  <li key={voiceName(voice.voice)} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">{voiceName(voice.voice)}</span>
                    <span className="vp-tools-row__text">
                      {voice.lineCount} lines ({wave17Share(voice.lineShare)}),{" "}
                      {voice.wordCount} words ({wave17Share(voice.wordShare)}),
                      lines {lineNo(voice.firstLineIndex)}–{lineNo(voice.lastLineIndex)},
                      longest run {voice.longestRunLength}, {voice.returnCount} returns
                      {voice.sections.length > 0
                        ? `, in ${voice.sections.join(", ")}`
                        : ""}.
                    </span>
                    <PercentBar
                      percent={voice.wordShare * 100}
                      label={`${voiceName(voice.voice)} share of words: ${wave17Share(voice.wordShare)}`}
                    />
                  </li>
                ))}
              </ul>
              {distribution.voices.length > WAVE18_ROW_CAP && (
                <p className="vp-tools-note">
                  Showing {WAVE18_ROW_CAP} of {distribution.voices.length} voices,
                  in first-appearance order.
                </p>
              )}
              <Wave17Chips
                label="Thirds of the piece"
                items={distribution.thirds.map((third) =>
                  `${third.third}: ${third.voices.map((v) => `${voiceName(v.voice)} ×${v.lineCount}`).join(", ") || "no lines"}`)}
                emptyText="no lines read yet."
              />
              {distribution.returns.length > 0 && (
                <ul className="vp-tools-list">
                  {distribution.returns.slice(0, WAVE18_ROW_CAP).map((ret, index) => (
                    <li key={index} className="vp-tools-row">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">
                          {voiceName(ret.voice)} returns at line {lineNo(ret.lineIndex)}
                        </span>
                        <span className="vp-tools-row__text">
                          After {ret.absenceLength} lines away.
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {show("diction") && (
            <>
              <SectionHeading
                title="Diction signature"
                explanation="Vocabulary used and reused, and words concentrated in one voice."
              />
              <div className="vp-tools-stats">
                <StatCard name="Distinct words" value={String(diction.distinctWordCount)} explanation={`Across ${diction.wordCount} written words.`} />
                <StatCard name="Used once" value={String(diction.singleUseWordCount)} explanation={`${wave17Share(diction.singleUseShareOfDistinct)} of distinct words.`} />
                <StatCard name="Content words" value={String(diction.contentWordCount)} explanation={`${wave17Share(diction.contentShareOfWords)} of all words.`} />
                <StatCard name="Mean word length" value={`${formatNumber(diction.meanWordLength)} letters`} explanation={`${wave17Share(diction.longWordShare)} run eight letters or more.`} />
              </div>
              <p className="vp-tools-note">
                Distinct-word share falls as any piece lengthens, so
                it describes this piece at this length only. A
                signature word sits mostly in one labelled voice at
                the stated thresholds; in a short piece that can be
                chance.
              </p>
              <Wave17Chips
                label="Most frequent content words"
                items={diction.topContentWords.slice(0, 24).map((word) => `${word.word} ×${word.count}`)}
                emptyText="no content words read yet."
              />
              <Wave17Chips
                label="Word lengths"
                items={diction.wordLengthBuckets.map((bucket) =>
                  `${bucket.bucket} letters ×${bucket.count} (${wave17Share(bucket.share)})`)}
                emptyText="no words read yet."
              />
              {diction.voices
                .filter((voice) => voice.signatureWords.length > 0)
                .slice(0, WAVE18_ROW_CAP)
                .map((voice) => (
                  <Wave17Chips
                    key={voiceName(voice.voice)}
                    label={`Signature words in ${voiceName(voice.voice)}`}
                    items={voice.signatureWords.map((word) =>
                      `${word.word} ×${word.count} of ${word.totalCount}`)}
                    emptyText="none at the stated thresholds."
                  />
                ))}
              {diction.overlaps.length > 0 && (
                <ul className="vp-tools-list">
                  {diction.overlaps.slice(0, WAVE18_ROW_CAP).map((overlap) => (
                    <li key={`${overlap.voiceA}-${overlap.voiceB}`} className="vp-tools-row">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">
                          {overlap.voiceA} and {overlap.voiceB}
                        </span>
                        <span className="vp-tools-row__text">
                          Share {overlap.sharedDistinctWordCount} distinct words
                          ({wave17Share(overlap.jaccard)} of their combined vocabulary).
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {show("shape") && (
            <>
              <SectionHeading
                title="Sentence shape"
                explanation="How lines segment, how segments end, and what opens them."
              />
              <div className="vp-tools-stats">
                <StatCard name="Segments" value={String(sentenceShape.segmentCount)} explanation={`${formatNumber(sentenceShape.segmentsPerLine)} per written line.`} />
                <StatCard name="Mean segment" value={`${formatNumber(sentenceShape.segmentWordStats.mean)} words`} explanation={`Median ${formatNumber(sentenceShape.segmentWordStats.median)} words.`} />
                <StatCard name="Short segments" value={String(sentenceShape.shortSegmentCount)} explanation={`${sentenceShape.longSegmentCount} run long.`} />
                <StatCard name="Multi-segment lines" value={String(sentenceShape.multiSegmentLineCount)} explanation="Lines carrying more than one segment." />
              </div>
              <Wave17Chips
                label="Segment endings"
                items={sentenceShape.kindCounts.map((kind) =>
                  `${kind.kind} ×${kind.count} (${wave17Share(kind.share)})`)}
                emptyText="no segments read yet."
              />
              <Wave17Chips
                label="Recurring opening words"
                items={sentenceShape.recurringOpeningWords.slice(0, 24).map((word) => `${word.word} ×${word.count}`)}
                emptyText="no opening word repeats yet."
              />
              <Wave17Chips
                label="Recurring closing words"
                items={sentenceShape.recurringClosingWords.slice(0, 24).map((word) => `${word.word} ×${word.count}`)}
                emptyText="no closing word repeats yet."
              />
              <p className="vp-tools-note">
                Segments split on punctuation alone: an unpunctuated
                line is one open segment, however many clauses a
                reader hears in it.
              </p>
            </>
          )}

          {show("stance") && (
            <>
              <SectionHeading
                title="Stance markers"
                explanation="Certainty, hedging, emphasis, negation, and modal words."
              />
              <div className="vp-tools-stats">
                <StatCard name="Markers known" value={String(stance.totalMarkerCount)} explanation={`On ${stance.markerBearingLineCount} lines (${wave17Share(stance.markerBearingLineShare)}).`} />
                <StatCard name="Certainty to hedging" value={stance.certaintyToHedgingRatio === null ? "not measured" : formatNumber(stance.certaintyToHedgingRatio)} explanation="Null when no hedging word is known." />
                <StatCard name="Both at once" value={String(stance.certaintyAndHedgingLineIndices.length)} explanation="Lines carrying certainty and hedging together." />
              </div>
              <ul className="vp-tools-list">
                {stance.categories.map((category) => (
                  <li key={category.category} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">{category.name}</span>
                    <span className="vp-tools-row__text">
                      {category.count} markers, {formatNumber(category.per100Words)} per
                      100 words, {category.distinctWordCount} distinct words
                      {category.words.length > 0
                        ? `: ${category.words.slice(0, 12).map((word) => `${word.word} ×${word.count}`).join(", ")}`
                        : ""}.
                    </span>
                    <PercentBar
                      percent={stance.totalMarkerCount > 0
                        ? (category.count / stance.totalMarkerCount) * 100
                        : 0}
                      label={`${category.name} share of known markers`}
                    />
                  </li>
                ))}
              </ul>
              <p className="vp-tools-note">
                A listed word can be quoted, ironic, or spoken by a
                character the piece disagrees with; the counts
                describe words on the page.
              </p>
            </>
          )}

          {show("address") && (
            <>
              <SectionHeading
                title="Address and self-reference"
                explanation="Whom the voice speaks as and to, in observable markers."
              />
              <div className="vp-tools-stats">
                <StatCard name="Direct address lines" value={String(address.directAddressLineIndices.length)} explanation={`${wave17Share(address.directAddressLineShare)} of written lines.`} />
                <StatCard name="Self-reference lines" value={String(address.selfReferenceLineIndices.length)} explanation={`${wave17Share(address.selfReferenceLineShare)} of written lines.`} />
                <StatCard name="Questions" value={String(address.questionCount)} explanation="Question segments read from punctuation." />
                <StatCard name="Writing-naming words" value={String(address.metaCount)} explanation="Words like song, page, or reader, as listed." />
              </div>
              <ul className="vp-tools-list">
                {address.persons.map((person) => (
                  <li key={person.person} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {person.person === "first-singular"
                          ? "First person singular (I)"
                          : person.person === "first-plural"
                            ? "First person plural (we)"
                            : "Second person (you)"}
                      </span>
                      <span className="vp-tools-row__text">
                        {person.count} words, {formatNumber(person.per100Words)} per 100
                        words; {person.inQuotesCount} inside quotes,{" "}
                        {person.outsideQuotesCount} outside
                        {person.words.length > 0
                          ? `: ${person.words.slice(0, 12).map((word) => `${word.word} ×${word.count}`).join(", ")}`
                          : ""}.
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              <Wave17Chips
                label="Imperative candidates"
                items={address.imperativeCandidates.slice(0, 24).map((item) =>
                  `line ${lineNo(item.lineIndex)}: ${item.word}`)}
                emptyText="no segment opens with a listed base verb."
              />
              <Wave17Chips
                label="Vocative candidates"
                items={address.vocativeCandidates.slice(0, 24).map((item) =>
                  `line ${lineNo(item.lineIndex)}: ${item.marker}${item.addressedWord ? ` ${item.addressedWord}` : ""}`)}
                emptyText="no oh, hey, or dear address read."
              />
              <p className="vp-tools-note">
                “You” may be a lover, the listener, the self, or
                people in general; candidates are named as
                candidates.
              </p>
            </>
          )}

          {show("rhythm") && (
            <>
              <SectionHeading
                title="Voice rhythm"
                explanation="Line lengths, repeated lines, and recurring two-word frames."
              />
              <div className="vp-tools-stats">
                <StatCard name="Mean line" value={`${formatNumber(rhythm.lineWordStats.mean)} words`} explanation={`Median ${formatNumber(rhythm.lineWordStats.median)} words.`} />
                <StatCard name="Repeated lines" value={String(rhythm.repeatedLines.length)} explanation={`${wave17Share(rhythm.repeatedLineShare)} of lines repeat exactly.`} />
                <StatCard name="Refrain candidates" value={String(rhythm.refrainCandidates.length)} explanation="Repeats returning after another line intervenes." />
                <StatCard name="Longest same-length run" value={rhythm.longestSameKindRun ? String(rhythm.longestSameKindRun.length) : "0"} explanation={rhythm.longestSameKindRun ? `${rhythm.longestSameKindRun.kind} lines in a row.` : "No lines read yet."} />
              </div>
              <Wave17Chips
                label="Line lengths"
                items={rhythm.kindCounts.map((kind) =>
                  `${kind.kind} ×${kind.count} (${wave17Share(kind.share)})`)}
                emptyText="no lines read yet."
              />
              {rhythm.repeatedLines.length > 0 && (
                <ul className="vp-tools-list">
                  {rhythm.repeatedLines.slice(0, WAVE18_ROW_CAP).map((line) => (
                    <li key={line.text} className="vp-tools-row">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">“{snippetOf(line.text)}”</span>
                        <span className="vp-tools-row__text">
                          ×{line.count} at lines{" "}
                          {line.lineIndices.map(lineNo).join(", ")}
                          {line.refrainCandidate ? " · refrain candidate" : ""}.
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <Wave17Chips
                label="Recurring openings"
                items={rhythm.repeatedOpenings.slice(0, 24).map((phrase) => `${phrase.phrase} ×${phrase.count}`)}
                emptyText="no two-word opening repeats yet."
              />
              <Wave17Chips
                label="Recurring closings"
                items={rhythm.repeatedClosings.slice(0, 24).map((phrase) => `${phrase.phrase} ×${phrase.count}`)}
                emptyText="no two-word closing repeats yet."
              />
            </>
          )}
        </>
      )}

      <SectionHeading
        title="What each voice reading is"
        explanation="Definitions, traditions, detection, and limits, in plain words."
      />
      <Wave17Select
        id="vp-tools-voice-feature"
        label="Voice reading"
        value={featureId}
        options={VOICE_DEPTH_FEATURES.map((item) => ({ value: item.id, label: item.name }))}
        onChange={setFeatureId}
      />
      {feature && (
        <div className="vp-tools-card">
          <h4 className="vp-tools-card__title">{feature.name}</h4>
          <p className="vp-tools-card__text">{feature.definition}</p>
          <p className="vp-tools-card__text">
            <strong>Tradition:</strong> {feature.tradition}
          </p>
          <p className="vp-tools-card__text">
            <strong>How it is read:</strong> {feature.detection}
          </p>
          <p className="vp-tools-card__text">
            <strong>Limits:</strong> {feature.limits}
          </p>
          <p className="vp-tools-card__text">
            <strong>Example:</strong> {feature.example}
          </p>
        </div>
      )}
      {analysis.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
    </section>
  );
}

/* ---------------- Tone depth (toneDepth) ---------------- */

type ToneView = "all" | "palette" | "spread" | "shifts" | "cues" | "targets" | "declared";

const TONE_VIEWS: readonly { id: ToneView; name: string; explanation: string }[] = [
  { id: "all", name: "All tone readings", explanation: "Palette, spread, shifts, cues, targets, and declared tone together." },
  { id: "palette", name: "Tone palette", explanation: "Which tone families the known words carry, and which words return." },
  { id: "spread", name: "Where tone sits", explanation: "Marked lines, unmarked stretches, thirds, sections, and voices." },
  { id: "shifts", name: "Shifts & blends", explanation: "Family changes between marked lines, returns, and contrast meetings." },
  { id: "cues", name: "Surface cues", explanation: "Exclamation, questions, capitals, stretched spellings, and interjections." },
  { id: "targets", name: "Attitude targets", explanation: "Whether tone words stand near I, you, a third person, or a name." },
  { id: "declared", name: "Declared tone", explanation: "Your intended tone beside the families the word list knows." },
];

function ToneSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<ToneView>("all");
  const [useLabels, setUseLabels] = useState(true);
  const [declared, setDeclared] = useState<string>("");
  const [extraFamily, setExtraFamily] = useState<ToneFamilyId>(TONE_FAMILIES[0].id);
  const [extraWords, setExtraWords] = useState("");
  const [excluded, setExcluded] = useState("");
  const [windowWords, setWindowWords] = useState("");
  const [featureId, setFeatureId] = useState<string>(TONE_DEPTH_FEATURES[0].id);
  const [status, setStatus] = useState("");
  const show = (id: Exclude<ToneView, "all">): boolean => view === "all" || view === id;

  const parsed = useMemo(() => {
    const lines: ToneDepthLineInput[] = [];
    const docLineNumbers: number[] = [];
    let section: string | undefined;
    let stanza = 0;
    let total = 0;
    props.documentText.split(/\r\n|\r|\n/).forEach((raw, index) => {
      const header = headerLabel(raw);
      if (header !== null) { section = header; stanza += 1; return; }
      const text = raw.trim();
      if (text === "") { stanza += 1; return; }
      total += 1;
      if (lines.length >= WAVE18_LINE_CAP) return;
      const labelled = useLabels
        ? /^([A-Za-z][A-Za-z0-9' -]{0,29}):\s+(\S.*)$/.exec(text)
        : null;
      lines.push({
        text: labelled ? labelled[2] : text,
        voice: labelled ? labelled[1].trim() : undefined,
        section,
        stanzaIndex: stanza,
      });
      docLineNumbers.push(index + 1);
    });
    return { lines, docLineNumbers, total };
  }, [props.documentText, useLabels]);

  const analysis = useMemo(
    () => analyzeToneDepth({
      lines: parsed.lines,
      additionalToneWords: { [extraFamily]: wave17Words(extraWords) },
      excludedWords: wave17Words(excluded),
      declaredTone: declared === "" ? undefined : declared,
      targetWindowWords: wave18Num(windowWords),
    }),
    [parsed, extraFamily, extraWords, excluded, declared, windowWords],
  );
  const { palette, distribution, shifts, cues, targets } = analysis;
  const lineNo = (lineIndex: number): number =>
    parsed.docLineNumbers[lineIndex] ?? lineIndex + 1;
  const familyName = (id: ToneFamilyId): string => getToneFamily(id)?.name ?? id;
  const feature = TONE_DEPTH_FEATURES.find((item) => item.id === featureId);

  return (
    <section className="vp-tools-stack vp-tools-wave19-section" aria-label="Tone depth">
      <SectionHeading
        title="Tone depth: the attitude of the piece"
        explanation="Tone families, where they sit, how they shift, and whom they address."
      />
      <p className="vp-tools-note">
        A tone word is a word the authored starting list knows, nothing
        more. The same word can be sincere, quoted, or ironic, and a
        line with no listed word is unmarked, never toneless. Words
        the list does not know stay invisible until you add them below.
        {parsed.total > parsed.lines.length
          ? ` Reading the first ${parsed.lines.length} of ${parsed.total} written lines.`
          : ""}
      </p>
      {analysis.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which tone reading to show"
        options={TONE_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Use “Name:” line starts as voice labels",
        text: "Off reads every line as one unlabelled voice.",
        pressed: useLabels,
        onToggle: () => setUseLabels((value) => !value),
      })}
      <Wave17Select
        id="vp-tools-tone-declared"
        label="Tone you intend for the whole piece (optional)"
        value={declared}
        options={[
          { value: "", label: "Not declared" },
          ...TONE_FAMILIES.map((family) => ({ value: family.id, label: family.name })),
        ]}
        onChange={setDeclared}
      />
      <Wave17Select
        id="vp-tools-tone-extra-family"
        label="Family for your extra tone words"
        value={extraFamily}
        options={TONE_FAMILIES.map((family) => ({ value: family.id, label: family.name }))}
        onChange={setExtraFamily}
      />
      <Wave17TextField
        id="vp-tools-tone-extra-words"
        label="Extra tone words for that family (comma-separated, optional)"
        value={extraWords}
        placeholder="Your own words for this attitude"
        onChange={setExtraWords}
      />
      <Wave17TextField
        id="vp-tools-tone-excluded"
        label="Words to leave out of every family (comma-separated, optional)"
        value={excluded}
        placeholder="For a word you use in another sense"
        onChange={setExcluded}
      />
      <Wave17TextField
        id="vp-tools-tone-window"
        label="Target window in words (optional)"
        value={windowWords}
        placeholder="How near a pronoun must stand to count"
        type="number"
        onChange={setWindowWords}
      />

      {palette.writtenLineCount === 0 ? (
        <p className="vp-tools-note">
          No written lines yet. Write some lines and the tone readings
          will appear here.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard name="Tone words" value={String(palette.toneWordCount)} explanation={`${formatNumber(palette.toneWordsPer100Words)} per 100 words, from the starting list.`} />
            <StatCard name="Families present" value={`${palette.familyBreadth} of ${TONE_FAMILIES.length}`} explanation="Families with at least one known word in the piece." />
            <StatCard name="Marked lines" value={`${distribution.markedLineCount} of ${distribution.writtenLineCount}`} explanation={`${wave17Share(distribution.markedLineShare)} carry a known tone word.`} />
            <StatCard name="Blended lines" value={String(distribution.blendedLineCount)} explanation="Lines carrying two or more tone families at once." />
          </div>

          {show("palette") && (
            <Wave19Rows
              title="Tone palette"
              explanation="Each family: assignments, share, distinct words, and lines touched."
              emptyText="No known tone words yet. Add your own words above to read them."
              rows={palette.families
                .filter((family) => family.assignmentCount > 0)
                .map((family) => ({
                  name: family.name,
                  text: `${family.assignmentCount} assignments (${wave17Share(family.assignmentShare)}), ` +
                    `${family.distinctWordCount} distinct words on ${family.lineCount} lines` +
                    (family.words.length > 0 ? `: ${family.words.slice(0, 12).join(", ")}` : "") + ".",
                }))}
            />
          )}
          {show("palette") && (
            <Wave19Rows
              title="Returning tone words"
              explanation="Known tone words used more than once, with the lines they stand on."
              emptyText="No known tone word returns yet; each appears once or not at all."
              rows={palette.returningWords.map((word) => ({
                name: word.base,
                text: `${word.count} times (${word.families.map(familyName).join(", ")}), ` +
                  `lines ${word.lineIndices.map(lineNo).join(", ")}.`,
              }))}
            />
          )}

          {show("spread") && (
            <Wave19Rows
              title="Beginning, middle, and end"
              explanation="How marked lines and families divide across the three thirds."
              emptyText="No written lines to divide yet."
              rows={distribution.thirds.map((third) => ({
                name: third.third[0].toUpperCase() + third.third.slice(1),
                text: `${third.markedLineCount} of ${third.lineCount} lines marked, ` +
                  `${third.toneWordCount} tone words` +
                  (third.families.length > 0
                    ? `; ${third.families.map((f) => `${familyName(f.family)} ×${f.count}`).join(", ")}`
                    : "") + ".",
              }))}
            />
          )}
          {show("spread") && distribution.sections.length > 0 && (
            <Wave19Rows
              title="Tone by section"
              explanation="Marked share and families for each headed section of the piece."
              emptyText="No headed sections read yet."
              rows={distribution.sections.map((group) => ({
                name: group.label ?? "Unheaded",
                text: `${group.markedLineCount} of ${group.lineCount} lines marked ` +
                  `(${wave17Share(group.markedLineShare)}), ${group.toneWordCount} tone words.`,
              }))}
            />
          )}
          {show("spread") && (
            <Wave19Rows
              title="Unmarked stretches"
              explanation="Runs of lines with no known tone word, longest first in reading order."
              emptyText="Every written line carries a known tone word."
              rows={distribution.unmarkedStretches.map((stretch) => ({
                name: `Lines ${lineNo(stretch.startLineIndex)}–${lineNo(stretch.endLineIndex)}`,
                text: `${stretch.length} lines with no listed tone word. ` +
                  "The tone may live in words the list does not know.",
              }))}
            />
          )}

          {show("shifts") && (
            <Wave19Rows
              title="Tone shifts"
              explanation="How the family set changes from one marked line to the next."
              emptyText="Fewer than two marked lines, so no shift to read yet."
              rows={shifts.shifts
                .filter((shift) => shift.kind !== "same")
                .map((shift) => ({
                  name: `Line ${lineNo(shift.fromLineIndex)} to line ${lineNo(shift.toLineIndex)}`,
                  text: `${shift.fromFamilies.map(familyName).join(", ") || "none"} → ` +
                    `${shift.toFamilies.map(familyName).join(", ") || "none"}` +
                    (shift.unmarkedBetween > 0
                      ? `, across ${shift.unmarkedBetween} unmarked lines`
                      : "") + ".",
                }))}
            />
          )}
          {show("shifts") && (
            <Wave19Rows
              title="Returns and contrast meetings"
              explanation="Families back after an absence, and contrasting families meeting."
              emptyText="No family returns after an absence, and no contrasts meet."
              rows={[
                ...shifts.returns.map((item) => ({
                  name: `${familyName(item.family)} returns`,
                  text: `Back on line ${lineNo(item.lineIndex)} after ${item.absenceLength} lines away.`,
                })),
                ...shifts.contrastMeetings
                  .filter((item) => item.sameLineCount + item.adjacentCount > 0)
                  .map((item) => ({
                    name: item.families.map(familyName).join(" meets "),
                    text: `${item.sameLineCount} times on one line, ` +
                      `${item.adjacentCount} times across neighbouring marked lines. ${item.note}`,
                  })),
              ]}
            />
          )}

          {show("cues") && (
            <Wave19Rows
              title="Surface cues"
              explanation="Typographic and interjection signals, counted where they stand."
              emptyText="No surface cues read in these lines."
              rows={cues.cues
                .filter((cue) => cue.count > 0)
                .map((cue) => ({
                  name: cue.name,
                  text: `${cue.count} times on ${cue.lineCount} lines; ` +
                    `${cue.onMarkedLineCount} of those lines also carry a tone word.`,
                }))}
            />
          )}

          {show("targets") && (
            <Wave19Rows
              title="Attitude targets"
              explanation="Nearest pronoun or name within the window; proximity, not syntax."
              emptyText="No tone words stand near a pronoun or name candidate."
              rows={targets.kinds
                .filter((kind) => kind.toneWordCount > 0)
                .map((kind) => ({
                  name: kind.kind,
                  text: `${kind.toneWordCount} tone words on ${kind.candidateLineCount} lines ` +
                    `stand near this kind of candidate.`,
                }))}
            />
          )}

          {show("declared") && (
            <Wave19Rows
              title="Declared tone beside the reading"
              explanation="Your label and the known families, side by side, never graded."
              emptyText="Declare an intended tone above to set it beside the reading."
              rows={analysis.declared.groups.map((group) => ({
                name: familyName(group.declaredTone),
                text: `Declared on ${group.lineCount} lines; the list knows that family on ` +
                  `${group.declaredPresentLineCount} of them, other families only on ` +
                  `${group.otherFamiliesOnlyLineCount}, and no listed word on ` +
                  `${group.unmarkedLineCount}.`,
              }))}
            />
          )}
        </>
      )}

      <Wave17Select
        id="vp-tools-tone-feature"
        label="What each tone reading means"
        value={featureId}
        options={TONE_DEPTH_FEATURES.map((item) => ({ value: item.id, label: item.name }))}
        onChange={setFeatureId}
      />
      {feature && (
        <div className="vp-tools-card">
          <p className="vp-tools-card__text">{feature.definition}</p>
          <p className="vp-tools-card__text"><strong>How it is read:</strong> {feature.detection}</p>
          <p className="vp-tools-card__text"><strong>Where sight runs out:</strong> {feature.limits}</p>
          <p className="vp-tools-card__text"><strong>Example:</strong> {feature.example}</p>
        </div>
      )}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          analysis.summary.join("\n"),
          "Copied the tone summary.",
          setStatus,
        )}
      >
        Copy tone summary
      </button>
    </section>
  );
}

/** Binder panel: the scene tab, mounted only when visited. */
const ScenePanel = memo(function ScenePanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--story">
      <SceneVoice documentText={props.documentText} />
      <VoiceFingerprints documentText={props.documentText} />
      <DialogueDepth documentText={props.documentText} />
      <VoiceSection documentText={props.documentText} />
      <ToneSection documentText={props.documentText} />
    </div>
  );
});
export default ScenePanel;
