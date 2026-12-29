/* ToolsHub binder tab: depth (family: story). The filter shell stays
 * here; its 24 sections live in four lazily loaded groups
 * (depth-a..depth-d) so no chunk exceeds the 250KB gz budget and a
 * screenplay-only reading is never parsed for a song. Sections moved
 * verbatim; honesty contract in ../shared.tsx. */
import { Suspense, lazy, memo, useState } from "react";
import type { ComponentType, JSX } from "react";
import { SectionHeading } from "../shared";
import { plainDocType, workspaceFor } from "../docType";

type SectionProps = { documentText: string; docType?: string };

/* A depth section behind its own Suspense boundary: loading one
 * group never unmounts the filter shell or its sibling sections. */
function lazySection(
  load: () => Promise<{ default: ComponentType<SectionProps> }>,
): ComponentType<SectionProps> {
  const Inner = lazy(load);
  return memo(function LazySection(props: SectionProps): JSX.Element {
    return (
      <Suspense
        fallback={
          <div className="vp-tools-skeleton" role="status" aria-label="Opening section">
            <p className="vp-tools-skeleton__label">Opening section…</p>
            <div className="vp-tools-skeleton__lines" aria-hidden={true}>
              <span /><span /><span />
            </div>
          </div>
        }
      >
        <Inner {...props} />
      </Suspense>
    );
  });
}

const RapDepthSection = lazySection(() =>
  import("./depth-a").then((m) => ({ default: m.RapDepthSection as ComponentType<SectionProps> })),
);
const PoemDepthSection = lazySection(() =>
  import("./depth-a").then((m) => ({ default: m.PoemDepthSection as ComponentType<SectionProps> })),
);
const ProsodyDepthSection = lazySection(() =>
  import("./depth-a").then((m) => ({ default: m.ProsodyDepthSection as ComponentType<SectionProps> })),
);
const NovelDepthSection = lazySection(() =>
  import("./depth-a").then((m) => ({ default: m.NovelDepthSection as ComponentType<SectionProps> })),
);
const ScreenplayDepthSection = lazySection(() =>
  import("./depth-b").then((m) => ({ default: m.ScreenplayDepthSection as ComponentType<SectionProps> })),
);
const CoverageSection = lazySection(() =>
  import("./depth-b").then((m) => ({ default: m.CoverageSection as ComponentType<SectionProps> })),
);
const ProductionSection = lazySection(() =>
  import("./depth-b").then((m) => ({ default: m.ProductionSection as ComponentType<SectionProps> })),
);
const FormatSection = lazySection(() =>
  import("./depth-b").then((m) => ({ default: m.FormatSection as ComponentType<SectionProps> })),
);
const RevisionSection = lazySection(() =>
  import("./depth-b").then((m) => ({ default: m.RevisionSection as ComponentType<SectionProps> })),
);
const SubtextSection = lazySection(() =>
  import("./depth-c").then((m) => ({ default: m.SubtextSection as ComponentType<SectionProps> })),
);
const BeatSection = lazySection(() =>
  import("./depth-c").then((m) => ({ default: m.BeatSection as ComponentType<SectionProps> })),
);
const EnsembleSection = lazySection(() =>
  import("./depth-c").then((m) => ({ default: m.EnsembleSection as ComponentType<SectionProps> })),
);
const ActionSection = lazySection(() =>
  import("./depth-c").then((m) => ({ default: m.ActionSection as ComponentType<SectionProps> })),
);
const LocationSection = lazySection(() =>
  import("./depth-c").then((m) => ({ default: m.LocationSection as ComponentType<SectionProps> })),
);
const OpeningSection = lazySection(() =>
  import("./depth-c").then((m) => ({ default: m.OpeningSection as ComponentType<SectionProps> })),
);
const TransitionSection = lazySection(() =>
  import("./depth-d").then((m) => ({ default: m.TransitionSection as ComponentType<SectionProps> })),
);
const MontageSection = lazySection(() =>
  import("./depth-d").then((m) => ({ default: m.MontageSection as ComponentType<SectionProps> })),
);
const CameraSection = lazySection(() =>
  import("./depth-d").then((m) => ({ default: m.CameraSection as ComponentType<SectionProps> })),
);
const ScreenplaySoundSection = lazySection(() =>
  import("./depth-d").then((m) => ({ default: m.ScreenplaySoundSection as ComponentType<SectionProps> })),
);
const ScreenplayLightingSection = lazySection(() =>
  import("./depth-d").then((m) => ({ default: m.ScreenplayLightingSection as ComponentType<SectionProps> })),
);
const ScreenplayCostumeSection = lazySection(() =>
  import("./depth-d").then((m) => ({ default: m.ScreenplayCostumeSection as ComponentType<SectionProps> })),
);
const ScreenplayPropSection = lazySection(() =>
  import("./depth-d").then((m) => ({ default: m.ScreenplayPropSection as ComponentType<SectionProps> })),
);
const ScreenplayAnimalSection = lazySection(() =>
  import("./depth-d").then((m) => ({ default: m.ScreenplayAnimalSection as ComponentType<SectionProps> })),
);
const ScreenplayVehicleSection = lazySection(() =>
  import("./depth-d").then((m) => ({ default: m.ScreenplayVehicleSection as ComponentType<SectionProps> })),
);

/* ------------------------------------------------------------------ */
/* Depth sections (wave 8 lane 1)                                      */
/* ------------------------------------------------------------------ */

/**
 * Depth: the wave 7 depth engines get a surface here, with plain
 * local labels (the tool registry and its pin labels are the
 * coordinator's, untouched by this lane).
 *
 * - Rap depth (src/engine/rapDepth.ts): multisyllabic rhyme chains,
 *   internal-rhyme density, and hook repetition. This sheet has no
 *   pronunciation dictionary to pass, so rhyme tails are read from
 *   spelling and every number says so. Section labels come from the
 *   writer's own headers ([Hook], Chorus, …); voices are not
 *   guessed, so density is reported for all lines together.
 * - Poem depth (src/journal/poemDepth.ts): estimated meter,
 *   enjambment/caesura, and imagery senses from a small starter
 *   lexicon. Stress is estimated and labeled; an absent sense means
 *   the small lexicon found none of its words, not that the poem
 *   lacks that imagery.
 * - Screenplay depth (src/screenplay/depth.ts over parseFountain):
 *   scene headings, dialogue share, acts, and a page/runtime
 *   estimate. Only read when the document type is screenplay —
 *   running a Fountain parse over a song or novel would invent a
 *   script that is not there, so other types get an explanation.
 * - Novel depth summary: a text-only summary (parts, words,
 *   dialogue share, sentence shape, person/tense estimate). The
 *   structured planning report in src/story/novelDepth.ts needs
 *   chapter/scene records, goals, POV plans, subplots, and timeline
 *   events this sheet does not receive, so it is not faked.
 *
 * Every reading describes; none grades. Long documents are capped
 * per section and the cap is stated where it bites.
 */

type DepthFilter = "all" | "rap" | "poem" | "prosody" | "screenplay"
  | "subtext" | "beats" | "ensemble" | "action" | "location" | "opening"
  | "transition" | "montage" | "camera" | "sound" | "lighting"
  | "costume" | "prop" | "vehicle" | "animal" | "coverage" | "production" | "format"
  | "revision" | "novel";

const DEPTH_CHOICES: readonly {
  id: DepthFilter; name: string; explanation: string;
}[] = [
  { id: "all", name: "All depth sections", explanation: "Rap, poem, prosody, screenplay, opening, transitions, montages, beats, coverage, novel." },
  { id: "rap", name: "Rap depth", explanation: "Multisyllabic rhyme chains, rhymes inside lines, and how the hook returns." },
  { id: "poem", name: "Poem depth", explanation: "Estimated meter, lines that run on, internal pauses, and imagery senses." },
  { id: "prosody", name: "Prosody", explanation: "Stress patterns from real pronunciations, internal pauses, and how line endings meet the next line." },
  { id: "screenplay", name: "Screenplay depth", explanation: "Scenes, locations, dialogue share, acts, and estimated pages. Screenplays only." },
  { id: "subtext", name: "Screenplay subtext", explanation: "Hedges, beats, silences, and echoes on the surface. Screenplays only." },
  { id: "beats", name: "Screenplay beats", explanation: "Declared beats beside detected markers, landmarks, and spacing. Screenplays only." },
  { id: "ensemble", name: "Screenplay ensemble", explanation: "Cast presence, meetings, balance, entrances, and returns. Screenplays only." },
  { id: "action", name: "Screenplay action", explanation: "Action blocks, staging words, capitals, and repeats. Screenplays only." },
  { id: "location", name: "Screenplay locations", explanation: "Places, visits, returns, variants, and mentions. Screenplays only." },
  { id: "opening", name: "Screenplay opening", explanation: "Prelude, first scenes, firsts, markers, introductions. Screenplays only." },
  { id: "transition", name: "Screenplay transitions", explanation: "Stated transitions, plain joints, forms, mentions. Screenplays only." },
  { id: "montage", name: "Screenplay montages", explanation: "Declared sequences, shots, tags, mentions, spread. Screenplays only." },
  { id: "camera", name: "Screenplay camera", explanation: "Moves, shots, framing wording, coverage, gaps. Screenplays only." },
  { id: "sound", name: "Screenplay sound", explanation: "Effects, music, silence, cue wording, coverage. Screenplays only." },
  { id: "lighting", name: "Screenplay lighting", explanation: "Cues, sources, tones, shadow, darkness, coverage. Screenplays only." },
  { id: "costume", name: "Screenplay costume", explanation: "Garments, materials, colours, body places, coverage. Screenplays only." },
  { id: "prop", name: "Screenplay props",
    explanation: "Objects, materials, colours, places, coverage. Screenplays only." },
  { id: "vehicle", name: "Screenplay vehicles",
    explanation: "Vehicle wording, colours, powers, places, coverage. Screenplays only." },
  { id: "animal", name: "Screenplay animals",
    explanation: "Animal wording, species, colours, places, coverage. Screenplays only." },
  { id: "coverage", name: "Coverage sheet", explanation: "Scenes, characters, locations, and observations. Screenplays only, no verdict." },
  { id: "production", name: "Production breakdown", explanation: "Locations and cued cast scene by scene. Screenplays only, no schedule or cost." },
  { id: "format", name: "Screenplay format", explanation: "Columns, casing, markup, and estimated pages. Screenplays only, no grade." },
  { id: "revision", name: "Revision colors", explanation: "Draft colors you tag here, where they fall, and where tags disagree. Screenplays only." },
  { id: "novel", name: "Novel depth summary", explanation: "Parts, word counts, dialogue share, and voice and tense, from the text alone." },
];

function defaultDepthFilter(docType: string): DepthFilter {
  switch (workspaceFor(docType)) {
    case "song": return "rap";
    case "poem": return "poem";
    case "screenplay": return "screenplay";
    case "novel": return "novel";
    default: return "all";
  }
}

function DepthSections(props: { documentText: string; docType: string }): JSX.Element {
  const [filter, setFilter] = useState<DepthFilter>(() => defaultDepthFilter(props.docType));
  const show = (id: Exclude<DepthFilter, "all">): boolean =>
    filter === "all" || filter === id;

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Depth readings"
        explanation={
          `Deeper, slower readings of this ${plainDocType(props.docType)}. ` +
          "Each one describes what is on the page and says what it estimated; " +
          "none of them grades the writing or changes the document."
        }
      />
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-depth-filter-label">
          Which depth section to show
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-depth-filter-label"
        >
          {DEPTH_CHOICES.map((option) => (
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
      </div>

      {show("rap") && <RapDepthSection documentText={props.documentText} />}
      {show("poem") && <PoemDepthSection documentText={props.documentText} />}
      {show("prosody") && <ProsodyDepthSection documentText={props.documentText} />}
      {show("screenplay") && (
        <ScreenplayDepthSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("subtext") || filter === "screenplay") && (
        <SubtextSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("beats") || filter === "screenplay") && (
        <BeatSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("ensemble") || filter === "screenplay") && (
        <EnsembleSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("action") || filter === "screenplay") && (
        <ActionSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("location") || filter === "screenplay") && (
        <LocationSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("opening") || filter === "screenplay") && (
        <OpeningSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("transition") || filter === "screenplay") && (
        <TransitionSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("montage") || filter === "screenplay") && (
        <MontageSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("camera") || filter === "screenplay") && (
        <CameraSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("sound") || filter === "screenplay") && (
        <ScreenplaySoundSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("lighting") || filter === "screenplay") && (
        <ScreenplayLightingSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("costume") || filter === "screenplay") && (
        <ScreenplayCostumeSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("prop") || filter === "screenplay") && (
        <ScreenplayPropSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("vehicle") || filter === "screenplay") && (
        <ScreenplayVehicleSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("animal") || filter === "screenplay") && (
        <ScreenplayAnimalSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("coverage") || filter === "screenplay") && (
        <CoverageSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("production") || filter === "screenplay") && (
        <ProductionSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("format") || filter === "screenplay") && (
        <FormatSection documentText={props.documentText} docType={props.docType} />
      )}
      {(show("revision") || filter === "screenplay") && (
        <RevisionSection documentText={props.documentText} docType={props.docType} />
      )}
      {show("novel") && <NovelDepthSection documentText={props.documentText} />}
    </div>
  );
}

/** Binder panel: the depth tab, mounted only when visited. */
const DepthPanel = memo(function DepthPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--story">
      <DepthSections documentText={props.documentText} docType={props.docType} />
    </div>
  );
});
export default DepthPanel;
