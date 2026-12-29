// VersoPad genre packs (wave 2, lane 1; expanded wave 11, lane 4:
// +40 packs, 82 -> 122) — pure data + pure helpers.
//
// A genre pack is data + preselected defaults, not a fork and not a
// gate (plan §3): conventions many writers in a tradition use, one or
// more deletable section scaffolds, and a visible lens preselection.
// Packs are mixable across families and workspaces (country + rap,
// horror screenplay + comedy, stage play + musical-theatre song), a
// document may carry zero packs, and no pack locks any tool, section
// kind, or lens away from the writer. Descriptions are original,
// even-handed wording: they describe what a tradition often does,
// alongside other traditions doing it differently, with no ranking of
// genres, eras, or styles.
//
// Coordinator notes:
//  - Pure TypeScript, no UI, no storage, no dependencies beyond the
//    engine's own lens registry and the contract's SectionKind type.
//  - Lens preselects reference ids in ./lenses; validation fails if a
//    preselect names an unknown lens, so data cannot drift silently.
//  - Scaffolds instantiate as fresh, optional, deletable section
//    descriptors; applying one is the caller's explicit act, and
//    editing or deleting scaffold sections never affects the pack.
//  - This module is intentionally not re-exported from ./index yet;
//    the coordinator wires the export when integrating the lane.

import type { SectionKind } from "../contract";
import {
  defaultRegistry,
  disableLens,
  enableLens,
  swapLens,
  type LensSelection,
} from "./lenses";
import {
  ORIGINAL_PROVENANCE,
  type Provenance,
  type WorkspaceId,
} from "./types";

// ------------------------------------------------------------------- types

export type GenrePackFamily =
  | "music"
  | "screen"
  | "poetry"
  | "novel"
  | "journal"
  | "general";

export const GENRE_PACK_FAMILIES: readonly GenrePackFamily[] = [
  "music",
  "screen",
  "poetry",
  "novel",
  "journal",
  "general",
];

/**
 * One convention of a tradition, described as something many writers
 * in it do — a starting point the writer can keep, adapt, or set
 * aside, not a requirement for belonging to the genre.
 */
export interface GenreConvention {
  id: string;
  label: string;
  description: string;
}

/** One step of a section scaffold, mapped onto a contract SectionKind. */
export interface GenreSectionStep {
  kind: SectionKind;
  label: string;
  /** What this section often carries in this tradition. */
  purpose: string;
  /** True when writers commonly add more sections of this step. */
  repeatable: boolean;
}

/**
 * A section scaffold: an ordered starting shape. Always optional and
 * deletable; other shapes for the same genre sit beside it.
 */
export interface GenreSectionStructure {
  id: string;
  label: string;
  description: string;
  sections: readonly GenreSectionStep[];
  optional: true;
  deletable: true;
}

export interface GenrePack {
  id: string;
  label: string;
  family: GenrePackFamily;
  /** Workspaces this pack is offered in; mixing may cross workspaces. */
  workspaces: readonly WorkspaceId[];
  /** Even-handed, original description of the tradition. */
  description: string;
  conventions: readonly GenreConvention[];
  structures: readonly GenreSectionStructure[];
  /**
   * Lens ids preselected when the writer picks this pack. Visible and
   * removable; any other lens can be swapped in at any time.
   */
  lensIds: readonly string[];
  /** Vocabulary the tradition uses for its working unit. */
  vocabulary: { unit: string };
  tags: readonly string[];
  /** Packs combine freely; there is no exclusivity between packs. */
  mixable: true;
  /** A pack preselects defaults; it withholds no tool or lens. */
  locksTools: false;
  provenance: Provenance;
}

// ------------------------------------------------------------ seed helpers

type ConventionSeed = readonly [label: string, description: string];
type SectionSeed = readonly [
  kind: SectionKind,
  label: string,
  purpose: string,
  repeatable?: boolean,
];

interface StructureSeed {
  id: string;
  label: string;
  description: string;
  sections: readonly SectionSeed[];
}

interface PackSeed {
  id: string;
  label: string;
  family: GenrePackFamily;
  workspaces: readonly WorkspaceId[];
  description: string;
  conventions: readonly ConventionSeed[];
  structure: StructureSeed;
  alternateStructure?: StructureSeed;
  lensIds: readonly string[];
  unit: string;
  tags: readonly string[];
}

function slug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildStructure(seed: StructureSeed): GenreSectionStructure {
  return Object.freeze({
    id: seed.id,
    label: seed.label,
    description: seed.description,
    sections: Object.freeze(
      seed.sections.map(([kind, label, purpose, repeatable]) =>
        Object.freeze({ kind, label, purpose, repeatable: repeatable ?? false }),
      ),
    ),
    optional: true as const,
    deletable: true as const,
  });
}

function pack(seed: PackSeed): GenrePack {
  const structures = [buildStructure(seed.structure)];
  if (seed.alternateStructure) structures.push(buildStructure(seed.alternateStructure));
  return Object.freeze({
    id: seed.id,
    label: seed.label,
    family: seed.family,
    workspaces: Object.freeze([...seed.workspaces]),
    description: seed.description,
    conventions: Object.freeze(
      seed.conventions.map(([label, description]) =>
        Object.freeze({ id: slug(label), label, description }),
      ),
    ),
    structures: Object.freeze(structures),
    lensIds: Object.freeze([...seed.lensIds]),
    vocabulary: Object.freeze({ unit: seed.unit }),
    tags: Object.freeze([...seed.tags]),
    mixable: true as const,
    locksTools: false as const,
    provenance: ORIGINAL_PROVENANCE,
  });
}

const SONG: readonly WorkspaceId[] = ["song"];
const SCREEN: readonly WorkspaceId[] = ["screenplay"];
const POEM: readonly WorkspaceId[] = ["poem"];
const NOVEL: readonly WorkspaceId[] = ["novel"];
const JOURNAL: readonly WorkspaceId[] = ["journal"];
const GENERAL: readonly WorkspaceId[] = ["general"];

// ------------------------------------------------------------------- packs

export const GENRE_PACKS: readonly GenrePack[] = [
  // ------------------------------------------------------------ music (26)
  pack({
    id: "rap-hip-hop",
    label: "Rap / hip-hop",
    family: "music",
    workspaces: SONG,
    description:
      "Rhythmic spoken delivery over a beat, where syllable placement, rhyme density, and breath shape the writing. Many substyles sit inside it, from narrative storytelling to chant-led hooks.",
    conventions: [
      ["Bars as the unit", "Lines are often counted against bars of the beat, so density and rests read as placement choices."],
      ["Layered rhyme", "Internal, multisyllabic, and slant rhymes often carry momentum between end rhymes."],
      ["Ad-libs as a layer", "Short responses are often written as a separate layer over verses and hooks."],
    ],
    structure: {
      id: "verse-hook",
      label: "Verse / hook",
      description: "Alternating verses and a repeating hook, a common song shape in this tradition.",
      sections: [
        ["intro", "Intro", "Beat, voice tag, or opening line that sets the scene."],
        ["verse", "Verse 1", "Opening bars; scene, stance, or story setup.", true],
        ["hook", "Hook", "The repeating phrase the song returns to."],
        ["verse", "Verse 2", "Development, new detail, or a shifted angle.", true],
        ["hook", "Hook (return)", "Hook repeated, sometimes with small wording changes."],
        ["bridge", "Breakdown", "A sparser passage that changes density or perspective."],
        ["outro", "Outro", "Closing bars, tag, or fade."],
        ["adlibs", "Ad-libs (layer)", "Short responses layered over verses and hooks."],
      ],
    },
    alternateStructure: {
      id: "through-written",
      label: "Through-written verses",
      description: "Continuous verses with no repeating hook, a shape narrative and battle writing often use.",
      sections: [
        ["verse", "Verse 1", "Opening movement of the piece.", true],
        ["verse", "Verse 2", "Continuation or turn.", true],
        ["verse", "Verse 3", "Closing movement or final turn.", true],
        ["outro", "Outro", "Last line or tag."],
      ],
    },
    lensIds: ["rap-flow", "descriptive-grammar", "classical-rhetoric"],
    unit: "bar",
    tags: ["rap", "hip-hop", "flow", "bars"],
  }),
  pack({
    id: "rnb-soul",
    label: "R&B / soul",
    family: "music",
    workspaces: SONG,
    description:
      "Sung writing built around melodic ornament, groove, and intimate address. Held vowels, runs, and call-and-response backing parts are common tools in this tradition.",
    conventions: [
      ["Melisma-friendly vowels", "Line endings often land on open vowels that carry runs and held notes comfortably."],
      ["Hook repetition", "A short hook phrase often repeats with melodic variation over a steady groove."],
      ["Breath and run marks", "Writers often note where breaths and ornamented runs sit in a section."],
    ],
    structure: {
      id: "verse-pre-chorus",
      label: "Verse / pre-chorus / chorus",
      description: "A lift into each chorus, with room for ornament at section ends.",
      sections: [
        ["intro", "Intro", "Vocal riff, chord figure, or spoken opening."],
        ["verse", "Verse 1", "Scene and address, conversational in tone.", true],
        ["bridge", "Pre-chorus", "Rising passage that leans into the chorus."],
        ["chorus", "Chorus", "Hook phrase with space for runs at line ends."],
        ["verse", "Verse 2", "New detail at the same melodic shape.", true],
        ["chorus", "Chorus (return)", "Hook again, often with added backing answers."],
        ["bridge", "Bridge", "Contrast passage, sometimes a key or texture change."],
        ["chorus", "Final chorus", "Hook with fuller ornament and backing parts."],
      ],
    },
    lensIds: ["rnb-melisma", "gospel-vamp"],
    unit: "line",
    tags: ["rnb", "soul", "melisma", "groove"],
  }),
  pack({
    id: "pop",
    label: "Pop",
    family: "music",
    workspaces: SONG,
    description:
      "Hook-centered songwriting in many regional and era variants. A memorable title phrase, symmetrical phrasing, and a compact structure are common starting points.",
    conventions: [
      ["Title in the hook", "The title phrase often appears inside the hook so the song names itself as it repeats."],
      ["Pre-chorus lift", "A short rising section often separates verse and chorus energy."],
      ["Syllable symmetry", "Matching line lengths across verses help a melody repeat cleanly."],
    ],
    structure: {
      id: "verse-chorus-bridge",
      label: "Verse / chorus / bridge",
      description: "The widely used verse-chorus architecture with a contrasting bridge.",
      sections: [
        ["intro", "Intro", "Hook fragment or instrumental figure."],
        ["verse", "Verse 1", "Situation in concrete detail.", true],
        ["bridge", "Pre-chorus", "Lift toward the hook."],
        ["chorus", "Chorus", "Title phrase and central melody."],
        ["verse", "Verse 2", "Second angle on the situation.", true],
        ["chorus", "Chorus (return)", "Hook repeated."],
        ["bridge", "Bridge", "New melody or perspective."],
        ["chorus", "Final chorus", "Hook, often varied or layered."],
        ["outro", "Outro", "Hook fragment or fade."],
      ],
    },
    alternateStructure: {
      id: "aaba",
      label: "AABA",
      description: "Statement, statement, contrast, return — a shape standards and theatre songs also use.",
      sections: [
        ["verse", "A (first statement)", "Main melody and lyric idea.", true],
        ["verse", "A (second statement)", "Same melody, lyric continues.", true],
        ["bridge", "B (contrast)", "New melodic and harmonic ground."],
        ["verse", "A (return)", "Main idea lands again, often with a closing twist."],
      ],
    },
    lensIds: ["pop-hook", "functional-harmony"],
    unit: "line",
    tags: ["pop", "hook", "chorus"],
  }),
  pack({
    id: "rock-metal-punk",
    label: "Rock / metal / punk",
    family: "music",
    workspaces: SONG,
    description:
      "Guitar-led writing where riffs, dynamics, and shouted-to-sung contrast carry structure. Substyles range from three-chord punk brevity to extended metal arrangements.",
    conventions: [
      ["Riff sections", "A repeating guitar figure often defines a section as much as the lyric does."],
      ["Dynamics arc", "Quiet and loud passages are often planned as an energy curve across the song."],
      ["Breakdown markers", "A stripped, heavy passage often marks the song's turning point."],
    ],
    structure: {
      id: "riff-verse-chorus",
      label: "Riff / verse / chorus",
      description: "Riff-led sections with a breakdown before the final chorus.",
      sections: [
        ["intro", "Intro riff", "The defining guitar figure, alone or with drums."],
        ["verse", "Verse 1", "Lower-energy delivery over the riff.", true],
        ["chorus", "Chorus", "Full-band hook, sung or shouted."],
        ["verse", "Verse 2", "Verse shape returns with new words.", true],
        ["chorus", "Chorus (return)", "Hook repeated."],
        ["bridge", "Breakdown", "Stripped or heavier passage; energy pivots here."],
        ["chorus", "Final chorus", "Hook at full energy."],
        ["outro", "Outro", "Riff tail, feedback, or abrupt stop."],
      ],
    },
    lensIds: ["rock-power-chord", "modal-harmony"],
    unit: "line",
    tags: ["rock", "metal", "punk", "riff"],
  }),
  pack({
    id: "country",
    label: "Country",
    family: "music",
    workspaces: SONG,
    description:
      "Story-led songwriting with conversational diction and scene-based verses. The chorus often states the point the verses have been building toward.",
    conventions: [
      ["Scene verses", "Verses often open in a specific place and moment rather than an abstraction."],
      ["Title payoff", "The title line often lands as the chorus's closing or opening statement."],
      ["Conversational diction", "Everyday speech rhythms and concrete nouns carry much of the writing."],
    ],
    structure: {
      id: "story-song",
      label: "Story song",
      description: "Narrative verses paying off in a title chorus.",
      sections: [
        ["verse", "Verse 1 (scene)", "Who, where, and what is at stake.", true],
        ["chorus", "Chorus (title payoff)", "The point of the story, stated plainly."],
        ["verse", "Verse 2 (development)", "Time passes or the situation turns.", true],
        ["chorus", "Chorus (return)", "Title statement heard with new context."],
        ["bridge", "Bridge (turn)", "A realization or change of heart."],
        ["chorus", "Final chorus", "Title payoff, sometimes reworded."],
      ],
    },
    lensIds: ["country-story", "folk-ballad"],
    unit: "line",
    tags: ["country", "story", "narrative"],
  }),
  pack({
    id: "folk-americana",
    label: "Folk / Americana",
    family: "music",
    workspaces: SONG,
    description:
      "Ballad and refrain traditions carried by voice and acoustic instruments. Narrative timelines, repeating refrains with small changes, and traditional meters are common tools.",
    conventions: [
      ["Ballad stanzas", "Regular stanza shapes, often common meter, carry long narratives."],
      ["Refrain variation", "A refrain often returns with one word changed as the story moves."],
      ["Narrative timeline", "Verses often follow events in order, with the refrain commenting."],
    ],
    structure: {
      id: "ballad-refrain",
      label: "Ballad stanzas with refrain",
      description: "Story stanzas alternating with a returning refrain.",
      sections: [
        ["stanza", "Stanza 1", "Opening scene of the story.", true],
        ["chorus", "Refrain", "The returning comment or chorus line."],
        ["stanza", "Stanza 2", "The story advances.", true],
        ["chorus", "Refrain (varied)", "Refrain with a small change."],
        ["stanza", "Stanza 3", "Climax or consequence.", true],
        ["chorus", "Refrain (closing)", "Final refrain, often softened."],
      ],
    },
    lensIds: ["folk-ballad", "country-story"],
    unit: "stanza",
    tags: ["folk", "americana", "ballad", "refrain"],
  }),
  pack({
    id: "jazz",
    label: "Jazz",
    family: "music",
    workspaces: SONG,
    description:
      "Writing for improvisation over chord changes, from standards with lyrics to scat and vocalese. The head melody, solo sections, and turnaround harmony organize many pieces.",
    conventions: [
      ["Head and solos", "A composed melody often frames improvised sections over the same changes."],
      ["Chord-scale thinking", "Melodic choices are often planned against each chord's scale pool."],
      ["Scat syllables", "Sung improvisation often uses chosen syllables as rhythmic material."],
    ],
    structure: {
      id: "head-solos-head",
      label: "Head / solos / head",
      description: "Composed melody, improvised middle, melody return.",
      sections: [
        ["intro", "Intro", "Vamp or turnaround that sets the key."],
        ["verse", "Head", "The composed melody, with lyric where present."],
        ["part", "Solo section", "Improvisation over the form, scat or instrumental.", true],
        ["verse", "Head (return)", "Melody returns to close the form."],
        ["outro", "Outro (tag)", "Ending figure, sometimes repeated."],
      ],
    },
    lensIds: ["jazz-chord-scale", "tin-pan-alley"],
    unit: "chorus (one pass through the form)",
    tags: ["jazz", "standards", "improvisation", "scat"],
  }),
  pack({
    id: "blues",
    label: "Blues",
    family: "music",
    workspaces: SONG,
    description:
      "A cyclic form built on the twelve-bar harmonic pattern and AAB lyric stanzas, with regional and era variants. Repetition with inflection is central to the writing.",
    conventions: [
      ["Twelve-bar cycle", "Harmony often cycles through three four-bar phrases."],
      ["AAB stanza", "A line, its restatement, then an answering line."],
      ["Call and response", "Voice and instrument often answer each other between lines."],
    ],
    structure: {
      id: "twelve-bar-aab",
      label: "12-bar AAB verses",
      description: "Repeating AAB stanzas over the twelve-bar cycle.",
      sections: [
        ["intro", "Intro", "Instrumental pass through the cycle."],
        ["verse", "Verse 1 (AAB)", "Line, restatement, answer.", true],
        ["verse", "Verse 2 (AAB)", "Next stanza over the same cycle.", true],
        ["part", "Solo chorus", "Instrumental pass, voice rests or answers."],
        ["verse", "Verse 3 (AAB)", "Closing stanza.", true],
        ["outro", "Outro", "Turnaround ending."],
      ],
    },
    alternateStructure: {
      id: "eight-bar",
      label: "8-bar verses",
      description: "A shorter cycle some blues writing uses, with the same AAB lyric shape.",
      sections: [
        ["verse", "Verse 1 (AAB, 8-bar)", "Line, restatement, answer over eight bars.", true],
        ["verse", "Verse 2 (AAB, 8-bar)", "Next stanza.", true],
        ["outro", "Outro", "Closing turnaround."],
      ],
    },
    lensIds: ["blues-form", "modal-harmony"],
    unit: "bar",
    tags: ["blues", "12-bar", "aab"],
  }),
  pack({
    id: "edm-dance",
    label: "EDM / dance",
    family: "music",
    workspaces: SONG,
    description:
      "Loop-based writing organized by energy: builds, drops, and breakdowns. Short chant hooks and repeated phrases are designed for the dance floor as much as the page.",
    conventions: [
      ["Build and drop", "Sections often ramp tension, then release it in a drop."],
      ["Chant hooks", "A short repeated phrase often carries the drop."],
      ["Loop-length sections", "Sections are often planned in loop counts at a set tempo."],
    ],
    structure: {
      id: "build-drop",
      label: "Build / drop / breakdown",
      description: "Energy architecture across two drops.",
      sections: [
        ["intro", "Intro", "Beat and atmosphere establish tempo and key."],
        ["verse", "Verse", "Vocal or melodic material over the loop.", true],
        ["bridge", "Build", "Rising tension toward the drop."],
        ["chorus", "Drop", "Chant hook and full energy."],
        ["bridge", "Breakdown", "Stripped passage; melody or vocal alone."],
        ["bridge", "Build (second)", "Tension rises again."],
        ["chorus", "Drop (second)", "Hook returns, often varied."],
        ["outro", "Outro", "Loop tail for mixing or fade."],
      ],
    },
    lensIds: ["edm-loop"],
    unit: "loop",
    tags: ["edm", "dance", "drop", "loop"],
  }),
  pack({
    id: "gospel",
    label: "Gospel",
    family: "music",
    workspaces: SONG,
    description:
      "Writing for leader, choir, and congregation, where repetition builds intensity. Vamps, call-and-response, and testimony-shaped arcs are common structures.",
    conventions: [
      ["Call and response", "A leader's line is answered by choir or congregation."],
      ["Vamp sections", "A short harmonic loop repeats while intensity and ornament grow."],
      ["Testimony arc", "Verses often move from hardship toward affirmation."],
    ],
    structure: {
      id: "verse-chorus-vamp",
      label: "Verse / chorus / vamp",
      description: "Song form opening into a repeat-until-cue vamp.",
      sections: [
        ["intro", "Intro", "Choir figure or leader's opening line."],
        ["verse", "Verse 1", "Testimony or narrative opening.", true],
        ["chorus", "Chorus", "Shared statement the room can sing."],
        ["verse", "Verse 2", "Story continues.", true],
        ["chorus", "Chorus (return)", "Statement repeated with more voices."],
        ["chorus", "Vamp (repeat until cue)", "Loop section; leader improvises over choir answers.", true],
        ["outro", "Outro", "Closing affirmation or tag."],
      ],
    },
    lensIds: ["gospel-vamp", "rnb-melisma"],
    unit: "line",
    tags: ["gospel", "choir", "vamp", "call-and-response"],
  }),
  pack({
    id: "musical-theatre-song",
    label: "Musical theatre song",
    family: "music",
    workspaces: ["song", "screenplay"],
    description:
      "Songs written to carry character and plot inside a staged story. A character's want, a turn in the scene, and reprises that reframe earlier material are common devices.",
    conventions: [
      ["Character want", "Many songs state what a character wants and what blocks it."],
      ["Reprise tracking", "Earlier songs return with new words as the story changes."],
      ["Dialogue into song", "Spoken lines often lead into sung passages at emotional turns."],
    ],
    structure: {
      id: "character-song",
      label: "Character song",
      description: "Verse-chorus shape tied to a scene's turn.",
      sections: [
        ["scene", "Scene lead-in", "Dialogue or action that tips into song."],
        ["verse", "Verse 1", "Character's situation and want.", true],
        ["chorus", "Chorus", "The want stated as a hook."],
        ["verse", "Verse 2", "Obstacle or new information.", true],
        ["bridge", "Bridge (decision)", "Character chooses or realizes something."],
        ["chorus", "Final chorus", "Hook reframed by the decision."],
        ["scene", "Scene button", "Line or moment that returns to dialogue."],
      ],
    },
    alternateStructure: {
      id: "reprise",
      label: "Reprise",
      description: "A shortened return of an earlier song with changed words.",
      sections: [
        ["verse", "Reprise verse", "Earlier melody, new situation.", true],
        ["chorus", "Reprise chorus", "Hook heard with changed meaning."],
      ],
    },
    lensIds: ["musical-theatre", "functional-harmony"],
    unit: "line",
    tags: ["theatre", "musical", "character-song", "reprise"],
  }),
  pack({
    id: "singer-songwriter-indie",
    label: "Singer-songwriter / indie",
    family: "music",
    workspaces: SONG,
    description:
      "Personal, imagery-led writing often arranged around one voice and instrument. Open tunings, capo positions, and fingerstyle patterns are noted alongside lyrics.",
    conventions: [
      ["Imagery density", "Concrete images often carry feeling in place of direct statement."],
      ["Tuning and capo notes", "Writers often record tuning, capo fret, and picking pattern with the lyric."],
      ["Loose form", "Verse counts and refrain placement often follow the lyric's own shape."],
    ],
    structure: {
      id: "verse-refrain",
      label: "Verses with refrain",
      description: "Imagery-led verses gathering into a refrain line.",
      sections: [
        ["intro", "Intro figure", "Fingerstyle or chord figure that sets the mood."],
        ["verse", "Verse 1", "Opening image or scene.", true],
        ["chorus", "Refrain", "The line the verses gather around."],
        ["verse", "Verse 2", "Image deepens or shifts.", true],
        ["chorus", "Refrain (return)", "Refrain heard again."],
        ["bridge", "Bridge", "A wider view or admission."],
        ["chorus", "Refrain (closing)", "Final refrain, sometimes alone."],
      ],
    },
    lensIds: ["folk-ballad", "descriptive-grammar"],
    unit: "line",
    tags: ["indie", "singer-songwriter", "acoustic"],
  }),
  pack({
    id: "latin-reggaeton",
    label: "Latin / reggaetón",
    family: "music",
    workspaces: SONG,
    description:
      "Dance-led writing across many Latin traditions, including reggaetón's dembow rhythm and salsa's clave organization. Bilingual lines and chant hooks are common, and language switching is part of the craft.",
    conventions: [
      ["Rhythm-section pattern", "A named rhythm pattern, such as dembow or clave, often organizes the writing."],
      ["Bilingual lines", "Lines may move between languages; pronunciation notes help performance."],
      ["Chant hook", "A short, repeatable hook phrase often anchors the chorus."],
    ],
    structure: {
      id: "verse-chorus-dance-break",
      label: "Verse / chorus / dance break",
      description: "Hook-led shape with a dance break section.",
      sections: [
        ["intro", "Intro", "Rhythm pattern and vocal tag."],
        ["verse", "Verse 1", "Rhythmic delivery over the pattern.", true],
        ["bridge", "Pre-chorus", "Lift into the hook."],
        ["chorus", "Chorus", "Chant hook, often bilingual."],
        ["bridge", "Dance break", "Rhythm-led passage for movement."],
        ["verse", "Verse 2", "New verse over the pattern.", true],
        ["chorus", "Chorus (return)", "Hook repeated."],
        ["outro", "Outro", "Tag or rhythm tail."],
      ],
    },
    lensIds: ["latin-clave", "descriptive-grammar"],
    unit: "bar",
    tags: ["latin", "reggaeton", "clave", "dembow", "bilingual"],
  }),
  pack({
    id: "k-pop",
    label: "K-pop",
    family: "music",
    workspaces: SONG,
    description:
      "Group-oriented pop writing with sharp section contrast, chant hooks, and dance-break passages. Lines are often planned per member, with rap and sung sections side by side.",
    conventions: [
      ["Section contrast", "Verses, rap passages, and choruses often differ strongly in texture."],
      ["Per-member lines", "Line distribution across members is often planned in the draft."],
      ["Dance break", "A movement-led section often follows a chorus."],
    ],
    structure: {
      id: "contrast-sections",
      label: "Contrast sections with dance break",
      description: "Alternating textures ending in a final chorus.",
      sections: [
        ["intro", "Intro", "Hook fragment or group chant."],
        ["verse", "Verse 1", "Sung lines, distributed across members.", true],
        ["bridge", "Pre-chorus", "Build toward the hook."],
        ["chorus", "Chorus", "Chant hook with choreography in mind."],
        ["hook", "Post-chorus hook", "Repeated phrase or melodic tag."],
        ["verse", "Rap verse", "Rhythmic passage in contrast to sung sections.", true],
        ["bridge", "Dance break", "Movement-led passage."],
        ["chorus", "Final chorus", "Hook at full arrangement."],
        ["outro", "Outro", "Tag or chant tail."],
      ],
    },
    lensIds: ["pop-hook", "rap-flow"],
    unit: "line",
    tags: ["k-pop", "pop", "group", "dance-break"],
  }),
  pack({
    id: "afrobeat",
    label: "Afrobeat / Afropop",
    family: "music",
    workspaces: SONG,
    description:
      "Groove-led writing built on interlocking rhythms and call-and-response vocals, spanning long-form Afrobeat arrangements and shorter Afropop song shapes.",
    conventions: [
      ["Interlocking rhythm", "Parts fit together in repeating patterns; writing leaves space for them."],
      ["Call and response", "Lead lines are answered by backing voices."],
      ["Extended groove", "Sections often stretch so the groove can develop."],
    ],
    structure: {
      id: "groove-verse-chorus",
      label: "Groove / verse / chorus",
      description: "Groove establishes first, vocals layer over it.",
      sections: [
        ["intro", "Intro groove", "Rhythm parts enter one by one."],
        ["verse", "Verse 1", "Lead line over the groove.", true],
        ["chorus", "Chorus (call and response)", "Lead and backing voices trade phrases."],
        ["bridge", "Dance break", "Groove-led passage."],
        ["verse", "Verse 2", "New lead lines.", true],
        ["chorus", "Chorus (return)", "Call and response returns."],
        ["outro", "Outro groove", "Parts drop away or fade."],
      ],
    },
    lensIds: ["latin-clave", "gospel-vamp"],
    unit: "bar",
    tags: ["afrobeat", "afropop", "groove", "call-and-response"],
  }),
  pack({
    id: "classical-choral",
    label: "Classical / choral",
    family: "music",
    workspaces: SONG,
    description:
      "Writing for voices and instruments in composed forms, from strophic choral pieces to multi-movement works. Text setting, voice leading, and formal return organize much of the writing.",
    conventions: [
      ["Text setting", "Syllable placement against melody is planned word by word."],
      ["Voice parts", "Soprano, alto, tenor, and bass lines are often drafted separately."],
      ["Formal return", "Opening material often returns after contrast, reframed."],
    ],
    structure: {
      id: "three-part-form",
      label: "Opening / contrast / return",
      description: "A ternary shape used across choral and instrumental writing.",
      sections: [
        ["part", "Opening (A)", "Main theme or text statement.", true],
        ["part", "Contrast (B)", "New material, key, or texture.", true],
        ["part", "Return (A)", "Opening material, varied or restated."],
        ["outro", "Coda", "Closing passage."],
      ],
    },
    alternateStructure: {
      id: "strophic-choral",
      label: "Strophic choral",
      description: "The same music for each stanza of text.",
      sections: [
        ["stanza", "Stanza 1", "First text stanza set to the music.", true],
        ["stanza", "Stanza 2", "Second stanza, same setting.", true],
        ["stanza", "Stanza 3", "Closing stanza, sometimes varied.", true],
      ],
    },
    lensIds: ["species-counterpoint", "functional-harmony", "baroque-counterpoint"],
    unit: "measure",
    tags: ["classical", "choral", "counterpoint"],
  }),
  pack({
    id: "ambient-drone",
    label: "Ambient / drone",
    family: "music",
    workspaces: SONG,
    description:
      "Texture-led writing where sustained tones, slow change, and space carry the piece. Lyrics, where present, often arrive as fragments rather than verses.",
    conventions: [
      ["Sustained texture", "Long tones and slow harmonic movement set the pace."],
      ["Layer entrances", "Sections are often marked by a new layer entering."],
      ["Fragment text", "Short phrases may repeat or drift rather than develop."],
    ],
    structure: {
      id: "texture-arc",
      label: "Texture arc",
      description: "Layers gather, peak, and dissolve.",
      sections: [
        ["intro", "Opening texture", "First sustained layer."],
        ["verse", "Layer enters", "New tone, voice fragment, or field sound.", true],
        ["chorus", "Fullest texture", "All layers present."],
        ["bridge", "Thinning", "Layers withdraw one by one."],
        ["outro", "Dissolve", "Last tone decays."],
      ],
    },
    lensIds: ["modal-harmony", "neo-riemannian"],
    unit: "layer",
    tags: ["ambient", "drone", "texture"],
  }),
  pack({
    id: "maqam-informed-song",
    label: "Maqam-informed song",
    family: "music",
    workspaces: SONG,
    description:
      "Songwriting informed by maqam melodic frameworks from Arab, Turkish, and Persian traditions. Pitch sets here are approximations of living practices whose intonation varies by context and performer.",
    conventions: [
      ["Melodic path", "A maqam suggests characteristic phrases and emphases, not only a pitch set."],
      ["Ornament", "Turns and slides between tones are part of the melodic writing."],
      ["Approximation notes", "Neutral tones sit between piano keys; drafts often note intended inflection."],
    ],
    structure: {
      id: "melodic-path",
      label: "Opening / path / variation / close",
      description: "A melodic journey shape rather than verse-chorus alternation.",
      sections: [
        ["intro", "Opening phrase", "Establishes tonic and characteristic tones."],
        ["verse", "Main melodic path", "Phrases explore the framework's emphases.", true],
        ["bridge", "Variation", "Ornamented or modulated passage."],
        ["verse", "Return phrase", "Path settles back toward the tonic."],
        ["outro", "Closing phrase", "Final cadential gesture."],
      ],
    },
    lensIds: ["maqam-framework", "modal-harmony"],
    unit: "phrase",
    tags: ["maqam", "modal", "melodic-framework"],
  }),

  pack({
    id: "reggae-dub",
    label: "Reggae / dub",
    family: "music",
    workspaces: SONG,
    description:
      "Songwriting shaped by offbeat accents, spacious bass lines, and echo-treated fragments in dub versions. Verses, chants, and repeated phrases often ride a steady one-drop or steppers pulse.",
    conventions: [
      ["Offbeat emphasis", "Chord stabs and vocal phrases often land between the main beats."],
      ["Bass-led space", "The bass line often carries melody while other parts leave room around it."],
      ["Echo as arrangement", "In dub writing, delays and dropouts are noted as section events, not afterthoughts."],
    ],
    structure: {
      id: "verse-chant",
      label: "Verse / chant",
      description: "Verses and a repeated chant over a steady pulse.",
      sections: [
        ["intro", "Intro", "Pulse, bass figure, or opening phrase."],
        ["verse", "Verse 1", "Opening lines over the groove.", true],
        ["hook", "Chant / hook", "The repeated phrase the song returns to."],
        ["verse", "Verse 2", "New detail or a shifted angle.", true],
        ["bridge", "Dub passage", "Parts drop out; echo and bass carry the section."],
        ["outro", "Outro", "Pulse winds down or fades."],
      ],
    },
    lensIds: ["modal-harmony", "descriptive-grammar"],
    unit: "bar",
    tags: ["reggae", "dub", "offbeat", "bass"],
  }),
  pack({
    id: "funk-disco",
    label: "Funk / disco",
    family: "music",
    workspaces: SONG,
    description:
      "Groove-led writing where interlocking rhythm parts, chants, and short repeated phrases build momentum. Sections often grow by adding layers over a repeating harmonic loop.",
    conventions: [
      ["Interlocking parts", "Bass, guitar, keys, and voices often fit together like gears in one groove."],
      ["Chant hooks", "Hooks are often short phrases built for group response and repetition."],
      ["Layer builds", "New parts entering, rather than new chords, often mark section changes."],
    ],
    structure: {
      id: "groove-build",
      label: "Groove build",
      description: "A loop that gathers layers toward a chant peak.",
      sections: [
        ["intro", "Groove intro", "Drums and bass establish the loop."],
        ["verse", "Verse 1", "Short lines traded over the groove.", true],
        ["hook", "Chant hook", "Repeated phrase, often with responses."],
        ["bridge", "Breakdown", "Parts thin to drums, bass, and voice."],
        ["chorus", "Full groove return", "Layers return together for the closing stretch."],
        ["outro", "Outro", "Groove fades or stops on a hit."],
      ],
    },
    lensIds: ["edm-loop", "rnb-melisma"],
    unit: "groove",
    tags: ["funk", "disco", "groove", "chant"],
  }),
  pack({
    id: "flamenco",
    label: "Flamenco",
    family: "music",
    workspaces: SONG,
    description:
      "Andalusian song writing organized by palo forms, each with its own rhythmic cycle and mood. Sung verses, handclaps, guitar falsetas, and dance sections answer one another.",
    conventions: [
      ["Palo cycle", "Each form carries a compas cycle that phrases lean into and push against."],
      ["Letra verses", "Short sung verses often state an image or feeling in a few lines."],
      ["Call and answer", "Voice, guitar, palmas, and dance often trade short passages."],
    ],
    structure: {
      id: "palo-structure",
      label: "Palo structure",
      description: "Sung verses and instrumental answers inside one cycle.",
      sections: [
        ["intro", "Salida", "Guitar opening that sets the palo and key."],
        ["verse", "Letra 1", "First sung verse inside the cycle.", true],
        ["bridge", "Falseta", "Guitar passage answering the voice."],
        ["verse", "Letra 2", "Second verse, often with more intensity.", true],
        ["chorus", "Estribillo", "A refrain where the form uses one."],
        ["outro", "Cierre", "Closing figure that lands the cycle."],
      ],
    },
    lensIds: ["modal-harmony", "accentual-syllabic-prosody"],
    unit: "compas",
    tags: ["flamenco", "palo", "compas", "andalusian"],
  }),
  pack({
    id: "bossa-nova-samba",
    label: "Bossa nova / samba",
    family: "music",
    workspaces: SONG,
    description:
      "Brazilian songwriting where syncopated guitar patterns and soft, close singing sit over samba-derived rhythms. Harmony often moves through extended chords while melodies stay conversational.",
    conventions: [
      ["Syncopated pattern", "Guitar and voice phrases often anticipate the beat in repeating patterns."],
      ["Conversational melody", "Melodies often move in small steps, close to speech rhythm."],
      ["Extended harmony", "Chords with added color tones support gentle harmonic drift."],
    ],
    structure: {
      id: "verse-chorus-bossa",
      label: "Verse / chorus",
      description: "Understated verses opening into a wider chorus.",
      sections: [
        ["intro", "Guitar intro", "Syncopated pattern establishes the feel."],
        ["verse", "Verse 1", "Conversational lines over the pattern.", true],
        ["chorus", "Chorus", "Melody widens; harmony turns a corner."],
        ["verse", "Verse 2", "Second verse, sometimes with a new image.", true],
        ["bridge", "Instrumental passage", "Guitar or piano variation on the theme."],
        ["outro", "Outro", "Pattern softens to a close."],
      ],
    },
    lensIds: ["jazz-chord-scale", "modal-harmony"],
    unit: "phrase",
    tags: ["bossa-nova", "samba", "brazilian", "syncopation"],
  }),
  pack({
    id: "qawwali",
    label: "Qawwali",
    family: "music",
    workspaces: SONG,
    description:
      "Sufi devotional singing from South Asia, led by a main vocalist with a responding party, harmonium, and handclaps. Verses in several languages often build through repetition toward a peak.",
    conventions: [
      ["Leader and party", "A lead singer offers lines that the group repeats and answers."],
      ["Repetition build", "A phrase repeated with rising intensity often carries the arc."],
      ["Multilingual verses", "Verses may move between languages and quoted poetry."],
    ],
    structure: {
      id: "qawwali-arc",
      label: "Build through repetition",
      description: "Opening verses gathering toward a repeated peak.",
      sections: [
        ["intro", "Aalap / opening", "Free opening phrases over the drone."],
        ["verse", "Opening verses", "First text verses, group answering.", true],
        ["chorus", "Refrain build", "A central phrase repeats and gathers force."],
        ["bridge", "Peak passage", "Fastest, fullest stretch of singing and clapping."],
        ["outro", "Settling close", "Intensity eases back to the refrain."],
      ],
    },
    lensIds: ["modal-harmony", "gospel-vamp"],
    unit: "refrain",
    tags: ["qawwali", "sufi", "devotional", "call-and-response"],
  }),
  pack({
    id: "bluegrass-old-time",
    label: "Bluegrass / old-time",
    family: "music",
    workspaces: SONG,
    description:
      "String-band songwriting with fast picking, close harmony singing, and traded instrumental breaks. Story verses and choruses often alternate with solos passed around the band.",
    conventions: [
      ["Traded breaks", "Instruments often take turns carrying the melody between verses."],
      ["Stacked harmonies", "Choruses often stack voices above and below the lead."],
      ["Driving rhythm", "A steady boom-chick pulse keeps verses moving forward."],
    ],
    structure: {
      id: "verse-break-chorus",
      label: "Verse / break / chorus",
      description: "Story verses, harmony choruses, and traded breaks.",
      sections: [
        ["intro", "Kickoff", "An instrument states the tune at tempo."],
        ["verse", "Verse 1", "Story lines over the drive.", true],
        ["chorus", "Chorus", "Harmony voices join the lead."],
        ["bridge", "Instrumental break", "A traded solo passage.", true],
        ["verse", "Verse 2", "Story continues or turns.", true],
        ["outro", "Tag ending", "Harmony tag or final run."],
      ],
    },
    lensIds: ["country-story", "folk-ballad"],
    unit: "break",
    tags: ["bluegrass", "old-time", "string-band", "harmony"],
  }),
  pack({
    id: "opera-aria",
    label: "Opera / aria",
    family: "music",
    workspaces: SONG,
    description:
      "Staged sung drama where recitative carries plot and arias pause time for a character's inner state. Ensembles let several viewpoints sound at once over the orchestra.",
    conventions: [
      ["Recitative and aria", "Speech-like passages move events; arias dwell on feeling."],
      ["Motif return", "Musical ideas often return attached to people, places, or choices."],
      ["Ensemble viewpoints", "Several characters may sing different lines in one texture."],
    ],
    structure: {
      id: "scene-aria",
      label: "Scene and aria",
      description: "Plot passage opening into an aria and ensemble.",
      sections: [
        ["scene", "Recitative scene", "Dialogue that moves the plot.", true],
        ["verse", "Aria opening", "The character's central feeling stated."],
        ["bridge", "Aria contrast", "A middle section with a changed angle."],
        ["chorus", "Ensemble", "Voices combine as viewpoints collide."],
        ["outro", "Scene close", "Orchestra and voices land the scene."],
      ],
    },
    alternateStructure: {
      id: "aria-form",
      label: "Aria form",
      description: "A single aria shape for one character moment.",
      sections: [
        ["intro", "Orchestral ritornello", "Opening material the voice will take up."],
        ["verse", "A section", "Main melodic statement.", true],
        ["bridge", "B section", "Contrasting middle passage."],
        ["verse", "A return", "Opening material, ornamented or reframed."],
      ],
    },
    lensIds: ["functional-harmony", "species-counterpoint"],
    unit: "aria",
    tags: ["opera", "aria", "recitative", "ensemble"],
  }),
  pack({
    id: "childrens-family-song",
    label: "Children's / family song",
    family: "music",
    workspaces: SONG,
    description:
      "Songs written for young listeners and the adults singing with them, often with call-and-response, movement cues, and verses that invite joining in. Topics range from counting to feelings to pure silliness.",
    conventions: [
      ["Join-in design", "Repeated lines and gaps often invite listeners to sing or move along."],
      ["Clear imagery", "Concrete pictures and sounds carry verses for young ears."],
      ["Verse games", "Verses may add, swap, or list items as a playful pattern."],
    ],
    structure: {
      id: "call-and-response-song",
      label: "Call and response",
      description: "Leader lines answered by the group.",
      sections: [
        ["intro", "Hello intro", "Greeting or sound that gathers attention."],
        ["verse", "Verse 1", "First picture or step in the game.", true],
        ["hook", "Response hook", "The part everyone sings back."],
        ["verse", "Verse 2", "Next step, item, or silly turn.", true],
        ["outro", "Goodbye outro", "Closing line or final movement cue."],
      ],
    },
    lensIds: ["folk-ballad", "pop-hook"],
    unit: "response",
    tags: ["children", "family", "call-and-response", "singalong"],
  }),
  // ------------------------------------------------------------- screen (21)
  pack({
    id: "screen-drama",
    label: "Screen drama",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Character-led film writing where choices and relationships drive the story. Scene objectives, subtext in dialogue, and turning points organize many drafts.",
    conventions: [
      ["Scene objective", "Each scene often gives a character something they are trying to get."],
      ["Subtext", "Dialogue often carries a meaning under the spoken words."],
      ["Turning points", "Major choices often land at act boundaries."],
    ],
    structure: {
      id: "three-act-drama",
      label: "Three acts",
      description: "Setup, complications, resolution across scene groups.",
      sections: [
        ["act", "Act One (setup)", "World, character, and the inciting change."],
        ["scene", "Act One scenes", "Scenes that establish stakes.", true],
        ["act", "Act Two (complications)", "Attempts, reversals, and rising cost."],
        ["scene", "Act Two scenes", "Scenes that test the character's choices.", true],
        ["act", "Act Three (resolution)", "Climax choice and its aftermath."],
        ["scene", "Closing scenes", "Consequences and final image.", true],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["screenplay", "drama", "film"],
  }),
  pack({
    id: "screen-comedy",
    label: "Screen comedy",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Film writing organized around comic premises, escalating situations, and set pieces. Setup and payoff timing, in dialogue and action alike, is tracked in many drafts.",
    conventions: [
      ["Setup and payoff", "A detail planted early often returns as a joke or reversal."],
      ["Escalation", "Each attempt to fix a problem often makes it larger."],
      ["Set pieces", "Extended comic sequences often anchor act turns."],
    ],
    structure: {
      id: "comedy-escalation",
      label: "Premise / escalation / payoff",
      description: "A comic premise that grows until it resolves.",
      sections: [
        ["scene", "Opening (comic world)", "Character and flaw in action.", true],
        ["act", "Act One (premise)", "The situation that generates the comedy."],
        ["scene", "Escalation scenes", "Attempts that compound the problem.", true],
        ["scene", "Midpoint reversal", "The plan flips or the secret surfaces."],
        ["scene", "Climax set piece", "Largest comic sequence; payoffs land."],
        ["scene", "Resolution", "Relationships settle; final joke or warmth."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["screenplay", "comedy", "film"],
  }),
  pack({
    id: "screen-horror",
    label: "Screen horror",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Film writing built on dread, threat, and revelation. Tension arcs, withheld information, and the rules of the threat are planned alongside scenes.",
    conventions: [
      ["Tension arc", "Quiet and scare beats often alternate so each lands harder."],
      ["Threat rules", "What the threat can and cannot do is often defined in notes."],
      ["Withheld information", "The audience often learns key facts later than, or before, characters."],
    ],
    structure: {
      id: "horror-escalation",
      label: "Disturbance / escalation / confrontation",
      description: "A threat that grows until it is faced.",
      sections: [
        ["scene", "Ordinary world", "Life before the disturbance.", true],
        ["scene", "First disturbance", "Something is wrong; explanations are offered."],
        ["scene", "Escalation scenes", "Threat grows; exits close.", true],
        ["scene", "False safety", "A calm that the story then breaks."],
        ["scene", "Confrontation", "Characters face the threat directly."],
        ["scene", "Aftermath", "Cost, survival, and any lingering sign."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["screenplay", "horror", "film"],
  }),
  pack({
    id: "screen-thriller",
    label: "Screen thriller",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Suspense-led film writing driven by deadlines, secrets, and reversals. Information control — who knows what, and when — is a central drafting tool.",
    conventions: [
      ["Deadline pressure", "A clock, literal or social, often tightens choices."],
      ["Reversals", "Allies, motives, or facts often flip at act turns."],
      ["Information control", "Reveals are timed so the audience recalibrates."],
    ],
    structure: {
      id: "thriller-reversals",
      label: "Hook / pursuit / reversal / climax",
      description: "A pursuit shape with timed reveals.",
      sections: [
        ["scene", "Opening hook", "A crime, secret, or danger shown early."],
        ["act", "Act One (entanglement)", "Protagonist is pulled into the problem."],
        ["scene", "Pursuit scenes", "Investigation or chase; clues and costs.", true],
        ["scene", "Midpoint reversal", "What seemed true changes."],
        ["scene", "Climax", "Confrontation under deadline pressure."],
        ["scene", "Resolution", "Truth settled; consequences shown."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["screenplay", "thriller", "suspense"],
  }),
  pack({
    id: "screen-action",
    label: "Screen action",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Film writing where physical sequences carry story and character. Set pieces are spaced across acts, and action lines are written for clarity of movement.",
    conventions: [
      ["Set piece spacing", "Large sequences often mark act turns and the climax."],
      ["Clear action lines", "Movement is described in short, visual beats."],
      ["Stakes in motion", "Each sequence often changes what the character can do next."],
    ],
    structure: {
      id: "action-set-pieces",
      label: "Set pieces across three acts",
      description: "Escalating sequences tied to a character goal.",
      sections: [
        ["scene", "Opening sequence", "Character skill and world shown in motion."],
        ["act", "Act One (mission)", "Goal and opposition established."],
        ["scene", "Escalation sequences", "Attempts with rising scale and cost.", true],
        ["scene", "Midpoint set piece", "Largest reversal of fortune."],
        ["scene", "Climax sequence", "Final confrontation; goal decided."],
        ["scene", "Cooldown", "Aftermath and character beat."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "scene",
    tags: ["screenplay", "action", "film"],
  }),
  pack({
    id: "screen-sci-fi-fantasy",
    label: "Screen sci-fi / fantasy",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Film writing in imagined worlds, where invented rules and places are introduced through action. World notes, consistent terminology, and wonder beats support the draft.",
    conventions: [
      ["World rules", "Invented systems often get a short rules note kept with the script."],
      ["Shown exposition", "New ideas often arrive through a character using them."],
      ["Consistent terms", "Invented names and terms are spelled one way throughout."],
    ],
    structure: {
      id: "world-journey",
      label: "Ordinary world / new world / return",
      description: "A journey between worlds or states of knowledge.",
      sections: [
        ["scene", "Ordinary world", "Life before the change.", true],
        ["scene", "Threshold", "Entry into the imagined world or problem."],
        ["scene", "New world scenes", "Rules learned through action and cost.", true],
        ["scene", "Ordeal", "The world's central danger faced."],
        ["scene", "Climax", "Choice that uses what was learned."],
        ["scene", "Return", "Home changed by the journey."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["screenplay", "sci-fi", "fantasy", "worldbuilding"],
  }),
  pack({
    id: "screen-romance",
    label: "Screen romance",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Film writing centered on a relationship's arc: meeting, attraction, obstacle, separation or doubt, and a chosen reunion or parting. Both leads usually carry their own want and flaw.",
    conventions: [
      ["Meet scene", "The first meeting often shows both attraction and friction."],
      ["Obstacle with roots", "The barrier often grows from character, not only circumstance."],
      ["Chosen ending", "The resolution often hinges on a character choosing differently."],
    ],
    structure: {
      id: "romance-arc",
      label: "Meet / bond / break / choice",
      description: "A relationship arc across three acts.",
      sections: [
        ["scene", "Meet scene", "First encounter; spark and friction."],
        ["scene", "Bonding scenes", "Shared time; each sees the other clearly.", true],
        ["scene", "Obstacle scenes", "Flaws and circumstances press in.", true],
        ["scene", "Break or doubt", "Separation, secret revealed, or choice refused."],
        ["scene", "Grand choice", "A character acts against their old pattern."],
        ["scene", "Resolution", "Reunion, parting, or new terms shown."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["screenplay", "romance", "film"],
  }),
  pack({
    id: "screen-musical",
    label: "Screen musical",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Film writing where songs carry plot and character turns. Song cues, reprise placement, and the handoff between dialogue and lyric are planned in the script.",
    conventions: [
      ["Song cues", "Scripts often mark where dialogue tips into song."],
      ["Reprise placement", "Earlier songs return as relationships change."],
      ["Number variety", "Solos, duets, and ensemble numbers often alternate."],
    ],
    structure: {
      id: "musical-numbers",
      label: "Scenes and numbers",
      description: "Dialogue scenes alternating with song numbers.",
      sections: [
        ["scene", "Opening scene", "World and want established."],
        ["scene", "Opening number", "Ensemble or lead song sets tone."],
        ["scene", "Story scenes", "Plot advances between numbers.", true],
        ["scene", "Character number", "Solo that states a want or fear."],
        ["scene", "Midpoint number", "Turn expressed in song."],
        ["scene", "Reprise", "Earlier song with changed meaning."],
        ["scene", "Finale number", "Resolution sung by the company."],
      ],
    },
    lensIds: ["musical-theatre", "descriptive-grammar"],
    unit: "scene",
    tags: ["screenplay", "musical", "film"],
  }),
  pack({
    id: "screen-animation",
    label: "Animation script",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Writing for drawn or computer-animated production, where visual description carries more weight because every image is made. Gags, transformations, and visual motifs are described beat by beat.",
    conventions: [
      ["Visual beats", "Action is often broken into drawable moments."],
      ["Visual motifs", "A recurring image or shape often tracks the theme."],
      ["Voice-first dialogue", "Lines are often written to be performed before animation."],
    ],
    structure: {
      id: "animation-sequences",
      label: "Sequences",
      description: "Story told in visual sequences.",
      sections: [
        ["scene", "Opening sequence", "World and character shown visually."],
        ["scene", "Story sequences", "Each sequence advances goal and motif.", true],
        ["scene", "Midpoint sequence", "Visual reversal or transformation."],
        ["scene", "Climax sequence", "Largest visual set piece."],
        ["scene", "Closing sequence", "Motif resolved in a final image."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "sequence",
    tags: ["screenplay", "animation"],
  }),
  pack({
    id: "tv-pilot",
    label: "TV pilot",
    family: "screen",
    workspaces: SCREEN,
    description:
      "A first episode that introduces a series world, its central relationships, and the engine that generates future episodes. Act breaks and a closing hook are common planning points.",
    conventions: [
      ["Series engine", "The repeatable situation that generates episodes is shown in action."],
      ["Act breaks", "Breaks often land on questions or reversals."],
      ["Closing hook", "The final scene often opens the next episode's problem."],
    ],
    structure: {
      id: "pilot-acts",
      label: "Teaser and acts",
      description: "A pilot shape with act breaks and a tag.",
      sections: [
        ["scene", "Teaser", "Opening that states tone and premise."],
        ["act", "Act One", "Characters and central situation introduced."],
        ["act", "Act Two", "Complications; relationships tested."],
        ["act", "Act Three", "Turn that reveals the series engine."],
        ["act", "Act Four", "Resolution of the episode problem."],
        ["scene", "Tag", "Closing hook or character beat."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "act",
    tags: ["tv", "pilot", "series"],
  }),
  pack({
    id: "tv-episode",
    label: "TV episode",
    family: "screen",
    workspaces: SCREEN,
    description:
      "An episode inside an ongoing series, often weaving an A-story with B- and C-stories. Act breaks, story intercutting, and season-arc beats are tracked in outlines.",
    conventions: [
      ["A/B stories", "Parallel storylines often comment on each other thematically."],
      ["Act-out questions", "Breaks often end on a decision or reveal."],
      ["Arc beats", "Small scenes advance the season-long storyline."],
    ],
    structure: {
      id: "episode-acts",
      label: "Teaser, acts, tag",
      description: "Intercut stories across act breaks.",
      sections: [
        ["scene", "Teaser", "Hook into the episode problem."],
        ["act", "Act One", "A-story and B-story launched."],
        ["act", "Act Two", "Stories complicate each other."],
        ["act", "Act Three", "Reversal or lowest point."],
        ["act", "Act Four", "Resolutions intercut."],
        ["scene", "Tag", "Button scene or arc beat."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "act",
    tags: ["tv", "episode", "series"],
  }),
  pack({
    id: "short-film",
    label: "Short film",
    family: "screen",
    workspaces: SCREEN,
    description:
      "A complete film in a short running time, often built on one situation, one turn, and a final image. Economy of locations and characters is a common production consideration.",
    conventions: [
      ["One central turn", "A single reversal or realization often carries the piece."],
      ["Economy", "Few locations and characters keep production manageable."],
      ["Final image", "The closing shot often restates the theme visually."],
    ],
    structure: {
      id: "short-arc",
      label: "Situation / turn / image",
      description: "A compact arc for a short running time.",
      sections: [
        ["scene", "Opening situation", "Character and world in one scene.", true],
        ["scene", "Complication", "Pressure on the situation grows."],
        ["scene", "Turn", "Reversal or realization."],
        ["scene", "Final image", "Closing scene that lands the theme."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "scene",
    tags: ["screenplay", "short-film"],
  }),
  pack({
    id: "documentary-voiceover",
    label: "Documentary / voiceover script",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Writing that pairs narration with interviews and footage. Scripts often run in two columns — picture and sound — and mark where a subject's own words carry the story.",
    conventions: [
      ["Picture and sound columns", "Visuals and narration are planned side by side."],
      ["Interview beats", "Key statements from subjects are marked as story beats."],
      ["Narration economy", "Voiceover often adds context the picture cannot show."],
    ],
    structure: {
      id: "documentary-arc",
      label: "Question / evidence / reflection",
      description: "An inquiry shape for factual storytelling.",
      sections: [
        ["scene", "Opening question", "The inquiry or story hook."],
        ["scene", "Context", "Background the audience needs."],
        ["scene", "Interview and footage blocks", "Subjects and evidence carry the middle.", true],
        ["scene", "Turning point", "A discovery or complication."],
        ["scene", "Closing reflection", "What the inquiry leaves open or settles."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "segment",
    tags: ["documentary", "voiceover", "nonfiction"],
  }),
  pack({
    id: "stage-play",
    label: "Stage play",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Writing for live performance, where entrances, exits, and stage directions shape the action. Acts and scenes, direct address, and what an audience can see from their seats guide the draft.",
    conventions: [
      ["Entrances and exits", "Who is on stage, and when they arrive, drives scene shape."],
      ["Stage directions", "Movement and setting notes sit alongside dialogue."],
      ["Direct address", "Characters may speak to the audience as a chosen device."],
    ],
    structure: {
      id: "acts-and-scenes",
      label: "Acts and scenes",
      description: "A two-act shape with an intermission point.",
      sections: [
        ["act", "Act One", "World, characters, and central tension."],
        ["scene", "Act One scenes", "Scenes that build the tension.", true],
        ["part", "Intermission", "Break point; often lands on a question."],
        ["act", "Act Two", "Consequences and confrontation."],
        ["scene", "Act Two scenes", "Scenes toward resolution.", true],
        ["scene", "Final scene", "Closing image or line."],
      ],
    },
    alternateStructure: {
      id: "one-act",
      label: "One act",
      description: "A single continuous act, common for short plays.",
      sections: [
        ["scene", "Opening scene", "Situation established.", true],
        ["scene", "Middle scenes", "Tension builds without a break.", true],
        ["scene", "Closing scene", "Resolution or final image."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric", "accentual-syllabic-prosody"],
    unit: "scene",
    tags: ["stage", "play", "theatre"],
  }),

  pack({
    id: "screen-western",
    label: "Western (screen)",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Film and TV writing set in frontier worlds, where landscape, codes of conduct, and approaching change press on the characters. Showdowns, journeys, and town politics organize many stories.",
    conventions: [
      ["Landscape as pressure", "Distance, weather, and terrain shape what characters can do."],
      ["Codes in conflict", "Personal, town, and older codes often pull against each other."],
      ["Arrival and departure", "Strangers arriving and riders leaving often frame the story."],
    ],
    structure: {
      id: "western-three-act",
      label: "Arrival / pressure / showdown",
      description: "A frontier story in three movements.",
      sections: [
        ["act", "Act One (arrival)", "World, code, and the disturbance."],
        ["scene", "Town scenes", "Alliances and tensions take shape.", true],
        ["act", "Act Two (pressure)", "Choices narrow; costs rise."],
        ["scene", "Trail scenes", "Journey, pursuit, or standoff building.", true],
        ["act", "Act Three (showdown)", "Confrontation and its aftermath."],
        ["scene", "Departure scene", "Who stays, who rides on."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["western", "frontier", "screenplay"],
  }),
  pack({
    id: "screen-noir-crime",
    label: "Noir / crime (screen)",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Crime writing where investigation, temptation, and compromised choices tangle together. Voiceover, shadows, and double meanings often carry what characters leave unsaid.",
    conventions: [
      ["Compromised lead", "The central figure often wants two things that conflict."],
      ["Investigation spine", "Each answer often opens a larger question."],
      ["Double meaning", "Dialogue often says one thing and signals another."],
    ],
    structure: {
      id: "noir-investigation",
      label: "Case / temptation / reckoning",
      description: "An investigation that closes in on the investigator.",
      sections: [
        ["act", "Act One (the case)", "A job, a body, or a missing person."],
        ["scene", "Interview scenes", "Clues mixed with evasions.", true],
        ["act", "Act Two (the tangle)", "Allies shift; the lead is implicated."],
        ["scene", "Night scenes", "Pursuit, surveillance, or a bad bargain.", true],
        ["act", "Act Three (reckoning)", "Truth surfaces with a price attached."],
        ["scene", "Final image", "What remains after the case closes."],
      ],
    },
    lensIds: ["bebop-era", "descriptive-grammar"],
    unit: "scene",
    tags: ["noir", "crime", "screenplay", "investigation"],
  }),
  pack({
    id: "screen-war",
    label: "War (screen)",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Screen writing about people inside armed conflict, from front-line units to home fronts and aftermaths. Mission structure, unit bonds, and moral weight organize many drafts.",
    conventions: [
      ["Unit as family", "The group often carries the emotional story together."],
      ["Mission and cost", "Objectives are weighed against what they cost people."],
      ["Quiet between actions", "Lulls often reveal character more than battles do."],
    ],
    structure: {
      id: "mission-structure",
      label: "Orders / mission / aftermath",
      description: "A unit story built around one operation.",
      sections: [
        ["act", "Act One (orders)", "Unit, world, and the assignment."],
        ["scene", "Preparation scenes", "Training, waiting, and private stakes.", true],
        ["act", "Act Two (the mission)", "Plan meets reality; losses mount."],
        ["scene", "Combat and lull scenes", "Action alternating with quiet beats.", true],
        ["act", "Act Three (aftermath)", "Outcome, grief, and what carries home."],
        ["scene", "Homecoming scene", "Return, or the space where return would be."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["war", "screenplay", "unit", "mission"],
  }),
  pack({
    id: "screen-historical-biopic",
    label: "Historical / biopic (screen)",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Screen writing drawn from documented lives and events, where research meets dramatic selection. Writers choose which years, witnesses, and turning points carry the story.",
    conventions: [
      ["Selection over summary", "A few chosen periods often stand in for a whole life."],
      ["Documented texture", "Letters, speeches, and records may seed scenes and dialogue."],
      ["Public and private", "The known record and the imagined interior sit side by side."],
    ],
    structure: {
      id: "life-in-periods",
      label: "Periods of a life",
      description: "Chosen eras linked by a through-line.",
      sections: [
        ["act", "Act One (formation)", "Early years and the forming question."],
        ["scene", "Period scenes", "Scenes anchored in documented moments.", true],
        ["act", "Act Two (the work)", "Rise, struggle, and opposition."],
        ["scene", "Turning-point scenes", "Decisions the record remembers.", true],
        ["act", "Act Three (legacy)", "Later years and what the life set in motion."],
        ["scene", "Closing scene", "Final image, date card, or echo."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["biopic", "historical", "screenplay", "true-story"],
  }),
  pack({
    id: "tv-sitcom",
    label: "TV sitcom",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Comedy writing for recurring characters in a shared home, workplace, or hangout, built around setups, escalating misunderstandings, and tag scenes. Jokes often grow out of character habits.",
    conventions: [
      ["Character engines", "Each regular's habits generate story week after week."],
      ["A and B stories", "A main plot and a smaller subplot often cross at the climax."],
      ["Tag scene", "A short final beat often buttons the episode."],
    ],
    structure: {
      id: "sitcom-episode",
      label: "Cold open to tag",
      description: "A half-hour episode shape with two story lines.",
      sections: [
        ["scene", "Cold open", "A quick joke or problem before titles."],
        ["act", "Act One", "A story and B story launch."],
        ["scene", "Escalation scenes", "Plans complicate; jokes stack.", true],
        ["act", "Act Two", "Stories collide at the climax."],
        ["scene", "Resolution scenes", "Apologies, reversals, or resets.", true],
        ["scene", "Tag", "Final button joke."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["sitcom", "tv", "comedy", "episode"],
  }),
  pack({
    id: "tv-reality-format",
    label: "Reality / unscripted format",
    family: "screen",
    workspaces: SCREEN,
    description:
      "Format writing for unscripted shows: casting notes, challenge design, interview prompts, and episode beats that shape real participants' stories without scripting their lines.",
    conventions: [
      ["Format beats", "Repeatable segments give each episode a familiar rhythm."],
      ["Challenge design", "Tasks are written to reveal skill, alliance, or character."],
      ["Interview prompts", "Questions are drafted to draw out reflection, not lines."],
    ],
    structure: {
      id: "format-episode",
      label: "Format episode",
      description: "One episode of a repeatable unscripted format.",
      sections: [
        ["scene", "Opening segment", "Cast, stakes, and today's setup."],
        ["act", "Challenge block", "Rules, attempt, and outcome."],
        ["scene", "Interview beats", "Participants reflect on events.", true],
        ["act", "Decision block", "Elimination, reveal, or prize moment."],
        ["scene", "Closing segment", "Fallout and next-episode hook."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "segment",
    tags: ["reality", "unscripted", "tv", "format"],
  }),
  pack({
    id: "audio-drama-radio",
    label: "Audio drama / radio play",
    family: "screen",
    workspaces: ["screenplay", "general"],
    description:
      "Drama written for listening, where dialogue, sound cues, and silence build the world. Scenes are shaped so a listener can track place, action, and who is speaking by ear.",
    conventions: [
      ["Sound as scenery", "Cues for doors, weather, and crowds paint the setting."],
      ["Named entrances", "Characters often name each other as scenes begin."],
      ["Silence as a beat", "Pauses and cut sound carry tension and transitions."],
    ],
    structure: {
      id: "audio-episode",
      label: "Audio episode",
      description: "Scenes linked by sound transitions.",
      sections: [
        ["scene", "Opening scene", "Place and voices established by sound.", true],
        ["scene", "Development scenes", "Plot moves through dialogue and cues.", true],
        ["bridge", "Sound transition", "A cue that moves time or place."],
        ["scene", "Climax scene", "Confrontation carried by voice and sound."],
        ["outro", "Closing scene", "Final line, sting, or credits cue."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["audio-drama", "radio", "podcast-fiction", "sound"],
  }),
  // -------------------------------------------------------------- poetry (22)
  pack({
    id: "poetry-free-verse",
    label: "Free verse",
    family: "poetry",
    workspaces: POEM,
    description:
      "Poetry without a fixed meter or rhyme scheme, where line breaks, cadence, and image carry the shape. Many free-verse traditions exist, from breath-based lines to prose-like blocks.",
    conventions: [
      ["Line break as choice", "Where a line ends shapes emphasis and pause."],
      ["Cadence over meter", "Speech rhythms organize the poem in place of a counted pattern."],
      ["Image sequence", "Images often accumulate rather than argue."],
    ],
    structure: {
      id: "stanza-groups",
      label: "Stanza groups",
      description: "Loose stanza groupings the writer sizes freely.",
      sections: [
        ["stanza", "Opening stanza", "First image or statement.", true],
        ["stanza", "Middle stanzas", "Development, turn, or accumulation.", true],
        ["stanza", "Closing stanza", "Final image or line."],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "line",
    tags: ["poetry", "free-verse"],
  }),
  pack({
    id: "poetry-sonnet",
    label: "Sonnet",
    family: "poetry",
    workspaces: POEM,
    description:
      "A fourteen-line form with several rhyme architectures — Shakespearean quatrains and couplet, Petrarchan octave and sestet, and modern variants that keep the line count and loosen the rest.",
    conventions: [
      ["Fourteen lines", "The line count is the form's most kept feature."],
      ["Volta", "A turn in argument or feeling often lands late in the poem."],
      ["Rhyme architecture", "Scheme choices differ by sonnet tradition."],
    ],
    structure: {
      id: "quatrains-couplet",
      label: "Quatrains and couplet",
      description: "The Shakespearean grouping of fourteen lines.",
      sections: [
        ["stanza", "Quatrain 1", "Opening statement or image.", true],
        ["stanza", "Quatrain 2", "Development.", true],
        ["stanza", "Quatrain 3", "Turn or complication.", true],
        ["stanza", "Couplet", "Closing pair of lines."],
      ],
    },
    alternateStructure: {
      id: "octave-sestet",
      label: "Octave and sestet",
      description: "The Petrarchan grouping: eight lines, then six.",
      sections: [
        ["stanza", "Octave", "Situation or question posed."],
        ["stanza", "Sestet", "Response or resolution."],
      ],
    },
    lensIds: ["sonnet-form", "accentual-syllabic-prosody"],
    unit: "line",
    tags: ["poetry", "sonnet", "form"],
  }),
  pack({
    id: "poetry-haiku-senryu",
    label: "Haiku / senryū",
    family: "poetry",
    workspaces: ["poem", "journal"],
    description:
      "Very short poems from Japanese traditions, adapted into English in several ways. Haiku often turn on a seasonal image; senryū often turn on human foibles. English 5-7-5 syllables is one adaptation among others.",
    conventions: [
      ["Two-part cut", "A pause between image parts creates the poem's spark."],
      ["Season reference", "Haiku often include a word that places the season."],
      ["Brevity", "The poem is complete in a breath or two."],
    ],
    structure: {
      id: "three-lines",
      label: "Three lines",
      description: "One short stanza; line lengths are the writer's choice.",
      sections: [
        ["stanza", "Poem", "Three lines, or fewer, complete in themselves."],
      ],
    },
    lensIds: ["haiku-form"],
    unit: "line",
    tags: ["poetry", "haiku", "senryu", "short-form"],
  }),
  pack({
    id: "poetry-tanka",
    label: "Tanka",
    family: "poetry",
    workspaces: POEM,
    description:
      "A five-line Japanese form, adapted into English syllable counts or looser shapes. An upper image is answered by a lower turn, often personal in tone.",
    conventions: [
      ["Upper and lower parts", "Three lines of image, two lines of response."],
      ["Personal turn", "The closing lines often shift toward feeling."],
      ["Single stanza", "The poem stands as one block of five lines."],
    ],
    structure: {
      id: "five-lines",
      label: "Five lines",
      description: "Upper image and lower turn in one stanza.",
      sections: [
        ["stanza", "Upper part", "Image in three lines."],
        ["stanza", "Lower part", "Turn or response in two lines."],
      ],
    },
    lensIds: ["haiku-form", "classical-rhetoric"],
    unit: "line",
    tags: ["poetry", "tanka", "short-form"],
  }),
  pack({
    id: "poetry-villanelle",
    label: "Villanelle",
    family: "poetry",
    workspaces: POEM,
    description:
      "A nineteen-line form built on two refrains that alternate through five tercets and meet in a closing quatrain. Repetition with shifting context is the form's engine.",
    conventions: [
      ["Two refrains", "Two lines return in alternation throughout."],
      ["Tercets and quatrain", "Five three-line stanzas, then a four-line close."],
      ["Two rhyme sounds", "The whole poem often uses only two end-rhyme sounds."],
    ],
    structure: {
      id: "tercets-quatrain",
      label: "Tercets and closing quatrain",
      description: "Refrains alternate, then combine at the end.",
      sections: [
        ["stanza", "Tercet 1", "Both refrains introduced.", true],
        ["stanza", "Tercets 2-5", "Refrains alternate as context shifts.", true],
        ["stanza", "Closing quatrain", "Both refrains land together."],
      ],
    },
    lensIds: ["accentual-syllabic-prosody", "classical-rhetoric"],
    unit: "line",
    tags: ["poetry", "villanelle", "refrain", "form"],
  }),
  pack({
    id: "poetry-sestina",
    label: "Sestina",
    family: "poetry",
    workspaces: POEM,
    description:
      "A form built on six end-words rotating through six six-line stanzas and a closing tercet. The rotation pattern, not rhyme, organizes the poem.",
    conventions: [
      ["Six end-words", "Chosen words end every line in rotation."],
      ["Rotation pattern", "Each stanza reorders the end-words by a set pattern."],
      ["Closing tercet", "All six words appear again in three lines."],
    ],
    structure: {
      id: "six-stanzas-tercet",
      label: "Six stanzas and tercet",
      description: "End-words rotate stanza by stanza.",
      sections: [
        ["stanza", "Stanza 1", "Six end-words introduced.", true],
        ["stanza", "Stanzas 2-6", "End-words rotate through each stanza.", true],
        ["stanza", "Tercet", "All six words in three lines."],
      ],
    },
    lensIds: ["classical-rhetoric"],
    unit: "line",
    tags: ["poetry", "sestina", "form"],
  }),
  pack({
    id: "poetry-limerick",
    label: "Limerick",
    family: "poetry",
    workspaces: POEM,
    description:
      "A five-line comic form with an AABBA rhyme scheme and a bouncing anapestic rhythm. The last line often lands the joke or twist.",
    conventions: [
      ["AABBA rhyme", "Lines one, two, and five rhyme; three and four rhyme."],
      ["Anapestic bounce", "A da-da-DUM rhythm carries the lines."],
      ["Closing twist", "The final line often turns the setup."],
    ],
    structure: {
      id: "five-line-limerick",
      label: "Five lines",
      description: "One stanza, setup to punchline.",
      sections: [
        ["stanza", "Limerick", "Five lines complete in one stanza.", true],
      ],
    },
    lensIds: ["accentual-syllabic-prosody"],
    unit: "line",
    tags: ["poetry", "limerick", "comic", "form"],
  }),
  pack({
    id: "poetry-ballad",
    label: "Ballad poem",
    family: "poetry",
    workspaces: ["poem", "song"],
    description:
      "Narrative poetry in regular stanzas, sharing roots with folk song. Common meter, dialogue, and a story told through scenes are frequent features.",
    conventions: [
      ["Common meter", "Alternating longer and shorter lines, often 8 and 6 syllables."],
      ["Scene storytelling", "The story advances through moments and dialogue."],
      ["Refrain lines", "A repeated line may close each stanza."],
    ],
    structure: {
      id: "ballad-stanzas",
      label: "Ballad stanzas",
      description: "Story stanzas in sequence.",
      sections: [
        ["stanza", "Opening stanza", "Scene and characters introduced.", true],
        ["stanza", "Story stanzas", "Events unfold stanza by stanza.", true],
        ["stanza", "Closing stanza", "Consequence or moral image."],
      ],
    },
    lensIds: ["folk-ballad", "accentual-syllabic-prosody"],
    unit: "stanza",
    tags: ["poetry", "ballad", "narrative"],
  }),
  pack({
    id: "poetry-ode-elegy",
    label: "Ode / elegy",
    family: "poetry",
    workspaces: POEM,
    description:
      "Poems of address: the ode praises or contemplates its subject, the elegy mourns and remembers. Direct address and a movement from grief or wonder toward reflection are common shapes.",
    conventions: [
      ["Direct address", "The subject is spoken to, not only described."],
      ["Elevated register", "Diction often rises above everyday speech, by choice."],
      ["Reflective turn", "The poem often moves from feeling toward contemplation."],
    ],
    structure: {
      id: "address-and-turn",
      label: "Address, meditation, close",
      description: "Stanzas that move from address to reflection.",
      sections: [
        ["stanza", "Opening address", "Subject named and greeted or mourned.", true],
        ["stanza", "Meditation stanzas", "Memory, praise, or questioning.", true],
        ["stanza", "Closing stanza", "Farewell, consolation, or final image."],
      ],
    },
    lensIds: ["classical-rhetoric", "accentual-syllabic-prosody"],
    unit: "stanza",
    tags: ["poetry", "ode", "elegy"],
  }),
  pack({
    id: "poetry-prose-poem",
    label: "Prose poem",
    family: "poetry",
    workspaces: ["poem", "general"],
    description:
      "Poetry written in prose paragraphs, where density of image and sentence rhythm do the work line breaks do elsewhere. Length ranges from a sentence to several pages.",
    conventions: [
      ["Paragraph shape", "Blocks of prose replace stanzas."],
      ["Sentence rhythm", "Long and short sentences create cadence."],
      ["Image density", "Figurative language concentrates in small space."],
    ],
    structure: {
      id: "prose-blocks",
      label: "Prose blocks",
      description: "Paragraphs as the poem's units.",
      sections: [
        ["part", "Opening block", "First paragraph; image or premise.", true],
        ["part", "Middle blocks", "Development in prose.", true],
        ["part", "Closing block", "Final paragraph or sentence."],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "paragraph",
    tags: ["poetry", "prose-poem"],
  }),
  pack({
    id: "poetry-spoken-word-slam",
    label: "Spoken word / slam",
    family: "poetry",
    workspaces: ["poem", "song"],
    description:
      "Performance-first poetry written for the voice and the room. Breath-length lines, anaphora, and density shifts for emphasis are central tools, shared with rap and oratory traditions.",
    conventions: [
      ["Breath lines", "Line lengths often follow what one breath can carry."],
      ["Anaphora", "Repeated openings build momentum in performance."],
      ["Performance marks", "Pauses, volume, and pace notes sit in the draft."],
    ],
    structure: {
      id: "performance-arc",
      label: "Opening / build / landing",
      description: "A shape planned for live delivery.",
      sections: [
        ["stanza", "Opening", "First lines that claim the room's attention.", true],
        ["stanza", "Build", "Repetition and density rise.", true],
        ["stanza", "Turn", "Shift in address, pace, or stance."],
        ["stanza", "Landing", "Closing lines delivered to land."],
      ],
    },
    lensIds: ["slam-spoken-word", "classical-rhetoric"],
    unit: "breath line",
    tags: ["poetry", "spoken-word", "slam", "performance"],
  }),
  pack({
    id: "poetry-concrete-visual",
    label: "Concrete / visual poetry",
    family: "poetry",
    workspaces: POEM,
    description:
      "Poetry where the arrangement of words on the page or screen is part of the meaning. Shape, spacing, and typography are drafted alongside the text.",
    conventions: [
      ["Shape as meaning", "The poem's outline echoes or argues with its subject."],
      ["Spacing notes", "Gaps and alignment are recorded as deliberate choices."],
      ["Reading path", "The eye's route through the poem is planned."],
    ],
    structure: {
      id: "visual-field",
      label: "Visual field",
      description: "One field of text, arranged deliberately.",
      sections: [
        ["part", "Text field", "Words placed for shape and reading path."],
        ["notes", "Layout notes", "Spacing, shape, and typography intentions."],
      ],
    },
    lensIds: ["classical-rhetoric"],
    unit: "word placement",
    tags: ["poetry", "concrete", "visual"],
  }),
  pack({
    id: "poetry-found-blackout",
    label: "Found / blackout poetry",
    family: "poetry",
    workspaces: POEM,
    description:
      "Poetry made by selecting and arranging existing text, or by marking out most of a page so chosen words remain. Source choice and what is left visible are the main drafting decisions.",
    conventions: [
      ["Source text", "The original document is kept with the poem for reference."],
      ["Selection", "Kept words are chosen for sound and sense together."],
      ["Erasure marks", "Blackout drafts record which words stay visible."],
    ],
    structure: {
      id: "source-and-selection",
      label: "Source and selection",
      description: "Original text beside the poem drawn from it.",
      sections: [
        ["notes", "Source text", "The document the poem is drawn from."],
        ["stanza", "Selected poem", "Kept words in reading order.", true],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "kept word",
    tags: ["poetry", "found", "blackout", "erasure"],
  }),
  pack({
    id: "poetry-ghazal",
    label: "Ghazal",
    family: "poetry",
    workspaces: POEM,
    description:
      "A form from Persian, Urdu, and Arabic traditions built on couplets that share a rhyme and refrain phrase while each stands on its own. English adaptations keep the couplet independence and refrain.",
    conventions: [
      ["Independent couplets", "Each couplet can stand alone in sense."],
      ["Refrain phrase", "A repeated phrase closes the second line of each couplet."],
      ["Signature couplet", "The closing couplet often names the poet."],
    ],
    structure: {
      id: "couplets",
      label: "Couplets with refrain",
      description: "Self-contained couplets sharing a refrain.",
      sections: [
        ["stanza", "Opening couplet", "Rhyme and refrain established in both lines.", true],
        ["stanza", "Middle couplets", "Each couplet its own turn on the theme.", true],
        ["stanza", "Signature couplet", "Closing couplet, often self-naming."],
      ],
    },
    lensIds: ["classical-rhetoric", "accentual-syllabic-prosody"],
    unit: "couplet",
    tags: ["poetry", "ghazal", "refrain", "form"],
  }),
  pack({
    id: "poetry-pantoum",
    label: "Pantoum",
    family: "poetry",
    workspaces: POEM,
    description:
      "A form from Malay tradition, carried into Western poetry, where lines repeat in a set pattern: the second and fourth lines of each quatrain become the first and third of the next.",
    conventions: [
      ["Line recycling", "Lines return in new positions and contexts."],
      ["Quatrains", "Four-line stanzas carry the pattern."],
      ["Closing echo", "The final stanza often returns opening lines."],
    ],
    structure: {
      id: "recycling-quatrains",
      label: "Recycling quatrains",
      description: "Lines pass from stanza to stanza.",
      sections: [
        ["stanza", "Quatrain 1", "Four lines that will be recycled.", true],
        ["stanza", "Middle quatrains", "Lines repeat in shifted positions.", true],
        ["stanza", "Closing quatrain", "Opening lines return to close the loop."],
      ],
    },
    lensIds: ["classical-rhetoric"],
    unit: "line",
    tags: ["poetry", "pantoum", "refrain", "form"],
  }),

  pack({
    id: "poetry-epic-narrative",
    label: "Epic / narrative poem",
    family: "poetry",
    workspaces: POEM,
    description:
      "Long poems that carry a story across many stanzas or cantos, with journeys, battles, returns, and catalogues of people and places. Oral traditions worldwide shape this form in different ways.",
    conventions: [
      ["Canto divisions", "The story is often portioned into named or numbered movements."],
      ["Catalogues", "Lists of ships, guests, gifts, or names build scale."],
      ["Recurring epithets", "Repeated phrases tag characters and places for listeners."],
    ],
    structure: {
      id: "canto-sequence",
      label: "Canto sequence",
      description: "A story told across linked movements.",
      sections: [
        ["part", "Invocation / opening", "The tale and its teller are introduced."],
        ["stanza", "Canto 1", "First movement of the journey.", true],
        ["stanza", "Canto 2", "Trials, encounters, or detours.", true],
        ["stanza", "Canto 3", "Climax or homecoming movement.", true],
        ["part", "Closing", "The tale lands; the teller steps back."],
      ],
    },
    lensIds: ["accentual-syllabic-prosody", "folk-ballad"],
    unit: "canto",
    tags: ["epic", "narrative", "long-poem", "story"],
  }),
  pack({
    id: "poetry-dramatic-monologue",
    label: "Dramatic monologue",
    family: "poetry",
    workspaces: ["poem", "screenplay"],
    description:
      "A poem in one speaker's voice, addressing a silent listener whose presence shapes what gets revealed. Character emerges through what the speaker argues, boasts, or lets slip.",
    conventions: [
      ["Silent listener", "The addressed listener's reactions are implied, not written."],
      ["Self-revelation", "The speaker often shows more than they mean to show."],
      ["Occasion", "A specific moment prompts the speech and its urgency."],
    ],
    structure: {
      id: "monologue-arc",
      label: "Address / argument / slip",
      description: "One speech that turns on its speaker.",
      sections: [
        ["stanza", "Opening address", "Speaker, listener, and occasion set."],
        ["stanza", "The case made", "Argument, story, or boast unfolds.", true],
        ["stanza", "The turn", "A slip, memory, or contradiction surfaces."],
        ["stanza", "Closing lines", "The speech lands, changed or exposed."],
      ],
    },
    lensIds: ["accentual-syllabic-prosody", "classical-rhetoric"],
    unit: "speech",
    tags: ["dramatic-monologue", "persona", "voice"],
  }),
  pack({
    id: "poetry-ekphrastic",
    label: "Ekphrastic poem",
    family: "poetry",
    workspaces: ["poem", "general"],
    description:
      "Poems written in response to visual art, photographs, buildings, or objects. Description, story, and reflection braid together as the poem looks at the work and past it.",
    conventions: [
      ["Looking closely", "Specific visual details anchor the poem's attention."],
      ["Beyond the frame", "The poem often imagines before, after, or outside the image."],
      ["Viewer present", "The act of looking itself may become part of the subject."],
    ],
    structure: {
      id: "looking-sequence",
      label: "Describe / imagine / reflect",
      description: "Attention moving from surface to meaning.",
      sections: [
        ["stanza", "First look", "The work described as encountered."],
        ["stanza", "Closer detail", "One element examined at length.", true],
        ["stanza", "Imagined story", "Life before or beyond the frame."],
        ["stanza", "Reflection", "What the looking leaves with the viewer."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "stanza",
    tags: ["ekphrastic", "art", "image", "response"],
  }),
  pack({
    id: "poetry-sijo",
    label: "Sijo",
    family: "poetry",
    workspaces: POEM,
    description:
      "A Korean lyric form of three long lines, often sung, moving from presentation through development to a closing twist. Each line holds balanced phrase groups with room for variation.",
    conventions: [
      ["Three-line arc", "Opening, development, and a final turn portion the poem."],
      ["Phrase groups", "Each long line balances smaller rhythmic groups."],
      ["Closing twist", "The last line often pivots in tone, image, or address."],
    ],
    structure: {
      id: "three-line-sijo",
      label: "Presentation / development / twist",
      description: "The classic three-line movement.",
      sections: [
        ["stanza", "Line 1 (presentation)", "Scene or theme introduced."],
        ["stanza", "Line 2 (development)", "The theme deepens or complicates."],
        ["stanza", "Line 3 (twist)", "Closing turn and resolution."],
      ],
    },
    alternateStructure: {
      id: "sijo-sequence",
      label: "Sijo sequence",
      description: "Linked sijo on one theme or occasion.",
      sections: [
        ["stanza", "Sijo 1", "Opening poem of the sequence.", true],
        ["stanza", "Sijo 2", "A answering angle or season.", true],
        ["stanza", "Sijo 3", "Closing poem that gathers the set."],
      ],
    },
    lensIds: ["accentual-syllabic-prosody"],
    unit: "line",
    tags: ["sijo", "korean", "lyric", "three-line"],
  }),
  pack({
    id: "poetry-renga",
    label: "Renga / linked verse",
    family: "poetry",
    workspaces: ["poem", "general"],
    description:
      "Collaborative linked verse from Japan, where poets alternate stanzas that link to the previous one while shifting scene, season, or mood. Rules for pacing and imagery vary by school and occasion.",
    conventions: [
      ["Link and shift", "Each stanza connects to the last while moving somewhere new."],
      ["Alternating voices", "Different poets, or one poet in turns, supply stanzas."],
      ["Seasonal markers", "Season words and moon or flower stanzas pace the sequence."],
    ],
    structure: {
      id: "linked-sequence",
      label: "Linked sequence",
      description: "Alternating stanzas building one chain.",
      sections: [
        ["stanza", "Hokku (opening)", "First stanza sets season and place."],
        ["stanza", "Link 2", "Answering stanza that shifts the scene.", true],
        ["stanza", "Link 3", "Next link, new image or speaker.", true],
        ["stanza", "Ageku (closing)", "Final stanza that gathers the chain."],
      ],
    },
    lensIds: ["haiku-form"],
    unit: "stanza",
    tags: ["renga", "linked-verse", "collaborative", "japanese"],
  }),
  pack({
    id: "poetry-dub",
    label: "Dub poetry",
    family: "poetry",
    workspaces: ["poem", "song"],
    description:
      "Performance poetry rooted in Caribbean sound-system culture, written to ride a reggae or dub rhythm. Voice, timing, and audience response are part of the text's design.",
    conventions: [
      ["Rhythm-first lines", "Line lengths and pauses are scored against the beat."],
      ["Direct address", "The poem often speaks to a crowd, a place, or a power."],
      ["Sound play", "Repetition, rhyme, and wordplay carry argument and energy."],
    ],
    structure: {
      id: "dub-performance",
      label: "Intro / verses / chant",
      description: "A performance score over a rhythm.",
      sections: [
        ["intro", "Rhythm intro", "Beat and opening address."],
        ["verse", "Verse 1", "First movement over the rhythm.", true],
        ["hook", "Chant refrain", "Repeated lines for crowd response."],
        ["verse", "Verse 2", "Argument or story deepens.", true],
        ["outro", "Closing chant", "Final refrain and sign-off."],
      ],
    },
    lensIds: ["slam-spoken-word", "rap-flow"],
    unit: "line",
    tags: ["dub-poetry", "caribbean", "performance", "rhythm"],
  }),
  pack({
    id: "poetry-couplet",
    label: "Couplet poem",
    family: "poetry",
    workspaces: POEM,
    description:
      "Poems built from two-line units, rhymed or unrhymed, closed or running on. Couplets carry epigrams, arguments, narratives, and jokes in many languages and eras.",
    conventions: [
      ["Paired lines", "Meaning often completes, or deliberately spills, every two lines."],
      ["Balance and antithesis", "Paired phrases mirror or oppose each other inside the couplet."],
      ["Snap endings", "Final couplets often land a point with extra polish."],
    ],
    structure: {
      id: "couplet-sequence",
      label: "Couplet sequence",
      description: "Paired lines building one poem.",
      sections: [
        ["stanza", "Opening couplet", "Premise, image, or address set."],
        ["stanza", "Couplet 2", "Development in paired lines.", true],
        ["stanza", "Couplet 3", "Turn, example, or counterpoint.", true],
        ["stanza", "Closing couplet", "Point landed or image sealed."],
      ],
    },
    lensIds: ["augustan-couplet", "accentual-syllabic-prosody"],
    unit: "couplet",
    tags: ["couplet", "rhyme", "paired-lines"],
  }),
  // --------------------------------------------------------------- novel (20)
  pack({
    id: "novel-literary",
    label: "Literary fiction",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing where language, interior life, and theme carry as much weight as plot. Structure varies widely, from chronological to fragmented, by the writer's design.",
    conventions: [
      ["Interiority", "A character's inner weather is rendered in detail."],
      ["Motif tracking", "Recurring images are noted so they develop across chapters."],
      ["Sentence craft", "Rhythm and diction choices are revised at line level."],
    ],
    structure: {
      id: "parts-and-chapters",
      label: "Parts and chapters",
      description: "Chapters grouped into movements.",
      sections: [
        ["part", "Part One", "Opening movement; world and character.", true],
        ["chapter", "Chapters", "Scenes and interior passages in sequence.", true],
        ["part", "Part Two", "Middle movement; pressure and change.", true],
        ["chapter", "Chapters (continued)", "Development toward the turn.", true],
        ["part", "Part Three", "Closing movement and resonance.", true],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "chapter",
    tags: ["novel", "literary", "fiction"],
  }),
  pack({
    id: "novel-thriller-mystery",
    label: "Thriller / mystery novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing organized around a question, clues, and timed revelations. Clue and red-herring tracking, chapter-ending hooks, and fair-play information placement are common drafting tools.",
    conventions: [
      ["Clue tracking", "Planted clues and red herrings are listed so payoffs stay fair."],
      ["Chapter hooks", "Chapters often end on a question or reversal."],
      ["Reveal timing", "Who learns what, and when, is planned across chapters."],
    ],
    structure: {
      id: "investigation-arc",
      label: "Crime / investigation / reveal",
      description: "A mystery shape from disturbance to solution.",
      sections: [
        ["chapter", "Opening chapters", "World, protagonist, and the central question.", true],
        ["chapter", "Investigation chapters", "Clues, suspects, and setbacks.", true],
        ["chapter", "Midpoint reversal", "The case changes shape."],
        ["chapter", "Closing chapters", "Confrontation and solution.", true],
        ["chapter", "Epilogue chapter", "Aftermath and loose threads."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "chapter",
    tags: ["novel", "thriller", "mystery", "clues"],
  }),
  pack({
    id: "novel-romance",
    label: "Romance novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing centered on a relationship arc with an emotionally satisfying resolution, in contemporary, historical, and speculative variants. Beat sheets track meeting, bonding, rupture, and reunion.",
    conventions: [
      ["Relationship beats", "Meeting, attraction, rupture, and reunion are planned as beats."],
      ["Dual interiority", "Both leads' viewpoints often alternate."],
      ["Satisfying resolution", "The ending answers the relationship question the book posed."],
    ],
    structure: {
      id: "romance-beats",
      label: "Meet / bond / rupture / reunion",
      description: "Chapter groups following the relationship arc.",
      sections: [
        ["chapter", "Opening chapters", "Leads introduced; first meeting.", true],
        ["chapter", "Bonding chapters", "Attraction and intimacy grow.", true],
        ["chapter", "Rupture chapters", "Obstacle or flaw breaks them apart.", true],
        ["chapter", "Choice chapters", "A lead acts against their old pattern.", true],
        ["chapter", "Resolution chapter", "Reunion or new terms."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "chapter",
    tags: ["novel", "romance"],
  }),
  pack({
    id: "novel-sci-fi",
    label: "Science fiction novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing that extrapolates science, technology, or society and follows the human consequences. World rules, terminology consistency, and idea-through-character are central concerns.",
    conventions: [
      ["Extrapolation notes", "The changed premise and its knock-on effects are recorded."],
      ["Consistent terms", "Invented technology and terms keep one spelling and logic."],
      ["Idea through character", "Concepts arrive through choices characters face."],
    ],
    structure: {
      id: "premise-and-consequences",
      label: "Premise / exploration / consequence",
      description: "Chapters that widen from premise to implication.",
      sections: [
        ["part", "Part One (premise)", "World and its difference introduced.", true],
        ["chapter", "Exploration chapters", "Characters test the premise's edges.", true],
        ["part", "Part Two (escalation)", "Consequences compound.", true],
        ["chapter", "Climax chapters", "Choice under the premise's pressure.", true],
        ["chapter", "Closing chapter", "New equilibrium shown."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "chapter",
    tags: ["novel", "sci-fi", "worldbuilding"],
  }),
  pack({
    id: "novel-fantasy",
    label: "Fantasy novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing in imagined worlds with invented histories, peoples, and often magic systems. A series bible for names, places, and rules supports long arcs across volumes.",
    conventions: [
      ["World bible", "Names, places, and histories are recorded for consistency."],
      ["Magic rules", "Costs and limits of invented powers are defined in notes."],
      ["Journey structure", "Travel between places often organizes chapter groups."],
    ],
    structure: {
      id: "journey-arc",
      label: "Home / journey / confrontation / return",
      description: "A quest-shaped chapter plan.",
      sections: [
        ["part", "Part One (home)", "Ordinary world and the call to leave.", true],
        ["chapter", "Journey chapters", "Places, allies, and trials in sequence.", true],
        ["part", "Part Two (deepening)", "Stakes and history widen.", true],
        ["chapter", "Confrontation chapters", "Central conflict faced.", true],
        ["chapter", "Return chapter", "Home revisited, changed."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "chapter",
    tags: ["novel", "fantasy", "worldbuilding"],
  }),
  pack({
    id: "novel-horror",
    label: "Horror novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing built on dread and the uncanny, from quiet supernatural tales to extreme horror. Atmosphere, withheld explanation, and escalation pacing are planned across chapters.",
    conventions: [
      ["Atmosphere first", "Setting detail establishes unease before events."],
      ["Withheld explanation", "The threat's nature is revealed in stages, or left open."],
      ["Escalation pacing", "Disturbances grow closer together as the book proceeds."],
    ],
    structure: {
      id: "dread-escalation",
      label: "Unease / disturbance / confrontation",
      description: "Chapters that tighten around a threat.",
      sections: [
        ["chapter", "Opening chapters", "Place and people; first wrong note.", true],
        ["chapter", "Disturbance chapters", "Events that resist explanation.", true],
        ["chapter", "Isolation chapters", "Help fails or distance grows.", true],
        ["chapter", "Confrontation chapters", "The threat faced directly.", true],
        ["chapter", "Aftermath chapter", "Survival, cost, or lingering sign."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "chapter",
    tags: ["novel", "horror"],
  }),
  pack({
    id: "novel-ya",
    label: "Young adult novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing for teen readers, centered on a young protagonist's agency and becoming. Voice immediacy, peer and family relationships, and first experiences are common focal points.",
    conventions: [
      ["Teen protagonist agency", "The young lead drives choices rather than watching adults."],
      ["Immediate voice", "Narration often sits close to the moment of experience."],
      ["First experiences", "First love, loss, or independence often anchor the arc."],
    ],
    structure: {
      id: "ya-arc",
      label: "Ordinary world / disruption / becoming",
      description: "Chapter groups following a young lead's change.",
      sections: [
        ["chapter", "Opening chapters", "School, family, friends; the lead's normal.", true],
        ["chapter", "Disruption chapters", "An event or secret changes the normal.", true],
        ["chapter", "Testing chapters", "Choices, mistakes, and new alliances.", true],
        ["chapter", "Climax chapters", "The lead chooses who to be under pressure.", true],
        ["chapter", "Closing chapter", "New normal, honestly earned."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "chapter",
    tags: ["novel", "ya", "young-adult"],
  }),
  pack({
    id: "novel-middle-grade",
    label: "Middle-grade novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing for readers roughly eight to twelve, with a child protagonist, clear stakes, and chapter lengths planned for young readers. Wonder, friendship, and fairness are frequent themes.",
    conventions: [
      ["Child-led problem", "The young protagonist works on the central problem directly."],
      ["Chapter rhythm", "Shorter chapters with clear scene goals aid momentum."],
      ["Wonder beats", "Moments of discovery are spaced through the book."],
    ],
    structure: {
      id: "middle-grade-arc",
      label: "Problem / attempts / solution",
      description: "A clear problem worked through chapter by chapter.",
      sections: [
        ["chapter", "Opening chapters", "Hero, home, and the problem appears.", true],
        ["chapter", "Attempt chapters", "Plans tried; friends help or hinder.", true],
        ["chapter", "Setback chapters", "The problem grows or changes.", true],
        ["chapter", "Solution chapters", "Hero's idea or courage pays off.", true],
        ["chapter", "Closing chapter", "Home again, a little changed."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "chapter",
    tags: ["novel", "middle-grade", "childrens"],
  }),
  pack({
    id: "novel-historical",
    label: "Historical novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing set in a researched past, balancing documented events with invented lives. Period detail, timeline notes, and an author's note on sources are common companions to the draft.",
    conventions: [
      ["Research notes", "Sources and period details are kept beside chapters."],
      ["Timeline tracking", "Real dates and invented scenes are mapped together."],
      ["Period diction", "Word choices are checked against the era, loosely or strictly by design."],
    ],
    structure: {
      id: "historical-arc",
      label: "Era opening / turning years / aftermath",
      description: "Chapters across a historical span.",
      sections: [
        ["part", "Part One", "Era and characters established.", true],
        ["chapter", "Chapters", "Private lives against public events.", true],
        ["part", "Part Two", "Turning point years.", true],
        ["chapter", "Chapters (continued)", "Consequences unfold.", true],
        ["notes", "Author's note draft", "Sources and liberties recorded for readers."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "chapter",
    tags: ["novel", "historical", "research"],
  }),
  pack({
    id: "novel-crime",
    label: "Crime novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Novel writing around offenses, investigations, and the worlds on both sides of the law. Procedure detail, moral pressure, and consequences that outlast the case are common threads.",
    conventions: [
      ["Procedure detail", "Investigative steps are researched and sequenced."],
      ["Moral pressure", "Characters face choices the case forces on them."],
      ["Consequence threads", "Fallout for victims, suspects, and investigators is tracked."],
    ],
    structure: {
      id: "case-arc",
      label: "Offense / investigation / reckoning",
      description: "A case followed from discovery to fallout.",
      sections: [
        ["chapter", "Opening chapters", "Offense or its discovery.", true],
        ["chapter", "Investigation chapters", "Evidence, interviews, dead ends.", true],
        ["chapter", "Pressure chapters", "Suspects and investigators under strain.", true],
        ["chapter", "Reckoning chapters", "Arrest, trial, or private justice.", true],
        ["chapter", "Aftermath chapter", "What the case leaves behind."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "chapter",
    tags: ["novel", "crime", "investigation"],
  }),
  pack({
    id: "novel-memoir-nonfiction",
    label: "Memoir / narrative nonfiction",
    family: "novel",
    workspaces: ["novel", "journal", "general"],
    description:
      "Book-length writing from lived experience or reported fact, shaped with scene and reflection. Memory's limits, source notes, and the line between reconstruction and record are handled openly.",
    conventions: [
      ["Scene and reflection", "Lived moments alternate with present-day understanding."],
      ["Source notes", "Documents, interviews, and dates are recorded per chapter."],
      ["Memory honesty", "Uncertainty about recall is named rather than smoothed over."],
    ],
    structure: {
      id: "memoir-arc",
      label: "Opening scene / braided chapters / reflection",
      description: "Chapters braiding past scene with present reflection.",
      sections: [
        ["chapter", "Opening chapter", "A scene that poses the book's question.", true],
        ["chapter", "Braided chapters", "Past and present threads alternate.", true],
        ["chapter", "Turning chapters", "The experience that changed understanding.", true],
        ["chapter", "Closing chapter", "Reflection from the present vantage."],
        ["notes", "Sources and notes", "Records behind the narrative."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "chapter",
    tags: ["memoir", "nonfiction", "narrative"],
  }),
  pack({
    id: "novel-short-story",
    label: "Short story",
    family: "novel",
    workspaces: ["novel", "general"],
    description:
      "A complete fiction in miniature, often built on one character, one pressure, and one turn. Compression — what is left out — is as much a drafting decision as what stays.",
    conventions: [
      ["Single pressure", "One desire or problem focuses the story."],
      ["Compression", "Background arrives in glimpses rather than chapters."],
      ["Resonant ending", "The last line often reframes what came before."],
    ],
    structure: {
      id: "story-scenes",
      label: "Scenes to a turn",
      description: "A handful of scenes, one turn.",
      sections: [
        ["scene", "Opening scene", "Character and pressure in motion.", true],
        ["scene", "Middle scenes", "Pressure builds; options narrow.", true],
        ["scene", "Turn scene", "Choice, revelation, or reversal."],
        ["scene", "Closing scene", "Resonance or final image."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "scene",
    tags: ["short-story", "fiction"],
  }),
  pack({
    id: "novel-serial-web",
    label: "Serial / web novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Fiction released in frequent installments for online readers. Short chapters, ending hooks, and a recap-friendly cast keep momentum between updates.",
    conventions: [
      ["Installment hooks", "Chapters often end on a hook that invites the next update."],
      ["Recap-friendly cast", "Names and roles are re-anchored lightly for returning readers."],
      ["Arc planning", "Short arcs nest inside a longer season arc."],
    ],
    structure: {
      id: "serial-arcs",
      label: "Arcs of installments",
      description: "Installments grouped into arcs.",
      sections: [
        ["part", "Arc One", "Opening arc; hook and cast established.", true],
        ["chapter", "Installments", "Short chapters ending on hooks.", true],
        ["part", "Arc Two", "Stakes widen; new cast or place.", true],
        ["chapter", "Installments (continued)", "Arc builds to its payoff.", true],
        ["notes", "Update notes", "Schedule, recaps, and reader-facing notes."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "installment",
    tags: ["novel", "serial", "web-novel"],
  }),

  pack({
    id: "novel-dystopian",
    label: "Dystopian novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Fiction set in societies organized around control, scarcity, or engineered contentment, where a character's awakening tests the system. The world's rules and their cracks drive the plot.",
    conventions: [
      ["System rules", "The controlling order is shown through daily routines."],
      ["Awakening arc", "A character notices, questions, then acts."],
      ["Cost of order", "What the system trades away becomes visible over time."],
    ],
    structure: {
      id: "awakening-arc",
      label: "Order / crack / choice",
      description: "A system tested by one awakening.",
      sections: [
        ["chapter", "Opening chapters", "Daily life inside the system.", true],
        ["chapter", "The crack", "An anomaly the system cannot explain."],
        ["part", "Middle movement", "Questions, allies, and rising danger."],
        ["chapter", "Climax chapters", "Confrontation with the order.", true],
        ["chapter", "Closing chapter", "Aftermath, escape, or a changed order."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "chapter",
    tags: ["dystopian", "speculative", "society"],
  }),
  pack({
    id: "novel-gothic",
    label: "Gothic novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Fiction of old houses, buried secrets, doubles, and dread that may or may not be supernatural. Atmosphere, architecture, and withheld history carry much of the tension.",
    conventions: [
      ["The house as character", "Rooms, wings, and locked spaces hold the story's secrets."],
      ["Withheld history", "The past surfaces in fragments, letters, and rumors."],
      ["Dread pacing", "Unease builds through small wrong details."],
    ],
    structure: {
      id: "gothic-arc",
      label: "Arrival / secrets / revelation",
      description: "A house and its history closing in.",
      sections: [
        ["chapter", "Arrival chapters", "New place, new household, first wrong notes.", true],
        ["chapter", "Exploration chapters", "Locked rooms and partial answers.", true],
        ["part", "Middle movement", "Doubles, dreams, or deepening dread."],
        ["chapter", "Revelation chapters", "The buried history surfaces.", true],
        ["chapter", "Closing chapter", "Escape, inheritance, or a house at rest."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "chapter",
    tags: ["gothic", "house", "secrets", "dread"],
  }),
  pack({
    id: "novel-magical-realism",
    label: "Magical realism",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Fiction where marvelous events sit inside everyday life without ceremony, often braiding family saga, place, and history. The narration treats wonder and routine in the same tone.",
    conventions: [
      ["Matter-of-fact wonder", "Impossible events are narrated plainly, beside daily detail."],
      ["Family and place saga", "Generations and one place carry the long arc."],
      ["Cyclical time", "Events echo across generations rather than marching straight."],
    ],
    structure: {
      id: "saga-arc",
      label: "Generations in one place",
      description: "A family and place across echoing years.",
      sections: [
        ["chapter", "Founding chapters", "Place and first generation established.", true],
        ["chapter", "Echo chapters", "Later generations repeat and vary patterns.", true],
        ["part", "Middle movement", "History, weather, and wonder intertwine."],
        ["chapter", "Convergence chapters", "Echoes gather toward one event.", true],
        ["chapter", "Closing chapter", "The place after the gathering."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "chapter",
    tags: ["magical-realism", "saga", "place", "wonder"],
  }),
  pack({
    id: "novel-western",
    label: "Western novel",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Prose fiction of frontier settings, trail drives, mining towns, and changing territories, told from many viewpoints including Indigenous, settler, and border-crossing lives.",
    conventions: [
      ["Journey structure", "Trails, drives, and pursuits portion the story."],
      ["Town and territory", "Settlements and open land pull characters differently."],
      ["Changing times", "Railroads, fences, and law arrive as pressures."],
    ],
    structure: {
      id: "trail-arc",
      label: "Departure / trail / arrival",
      description: "A journey across contested ground.",
      sections: [
        ["chapter", "Opening chapters", "Home ground and the reason to leave.", true],
        ["chapter", "Trail chapters", "Weather, rivers, and encounters.", true],
        ["part", "Middle movement", "Town politics or a pursuit closing in."],
        ["chapter", "Showdown chapters", "Confrontation and its cost.", true],
        ["chapter", "Closing chapter", "Arrival, return, or a new home ground."],
      ],
    },
    lensIds: ["descriptive-grammar", "country-story"],
    unit: "chapter",
    tags: ["western", "frontier", "trail", "novel"],
  }),
  pack({
    id: "novel-epistolary",
    label: "Epistolary novel",
    family: "novel",
    workspaces: ["novel", "general"],
    description:
      "Novels told through letters, emails, messages, diaries, or documents, where each writer's version of events differs. Gaps between documents are part of the storytelling.",
    conventions: [
      ["Document voices", "Each correspondent writes in a distinct register."],
      ["Gaps and delays", "Missing replies and crossed letters create suspense."],
      ["Found archive", "An editor figure or frame may present the documents."],
    ],
    structure: {
      id: "letter-sequence",
      label: "Letter sequence",
      description: "Documents in dated order, voices alternating.",
      sections: [
        ["part", "Opening documents", "First letters set people and stakes.", true],
        ["part", "Exchange", "Replies complicate the first account.", true],
        ["part", "Crisis documents", "Urgent, partial, or unsent pieces."],
        ["part", "Closing documents", "Last letters and what they settle or leave open."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "letter",
    tags: ["epistolary", "letters", "documents", "voices"],
  }),
  pack({
    id: "novel-graphic-novel",
    label: "Graphic novel script",
    family: "novel",
    workspaces: ["novel", "general"],
    description:
      "Long-form comics writing: page and panel breakdowns, dialogue, captions, and visual motifs planned with an artist or for one's own drawing. Pacing lives in panel size and page turns.",
    conventions: [
      ["Panel breakdowns", "Each page is portioned into panels with described action."],
      ["Page-turn beats", "Reveals are placed where the reader turns the page."],
      ["Visual motifs", "Recurring objects and layouts carry theme silently."],
    ],
    structure: {
      id: "chapter-pages",
      label: "Chapters in pages",
      description: "A chapter planned page by page.",
      sections: [
        ["chapter", "Chapter opening pages", "Establishing images and first dialogue.", true],
        ["scene", "Scene pages", "Panel sequences carrying one scene.", true],
        ["part", "Splash or quiet page", "A full-page image or silent beat."],
        ["scene", "Closing pages", "Chapter hook or resting image.", true],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "page",
    tags: ["graphic-novel", "comics", "panels", "visual"],
  }),
  pack({
    id: "novel-cozy-mystery",
    label: "Cozy mystery",
    family: "novel",
    workspaces: NOVEL,
    description:
      "Mystery fiction with an amateur sleuth, a close-knit community, and violence kept mostly off the page. Clues, suspects, and local color share space with the puzzle.",
    conventions: [
      ["Amateur sleuth", "A baker, librarian, or hobbyist investigates alongside daily life."],
      ["Community cast", "Recurring neighbors double as suspects and support."],
      ["Fair-play clues", "Clues are shown to the reader as the sleuth finds them."],
    ],
    structure: {
      id: "cozy-arc",
      label: "Discovery / sleuthing / reveal",
      description: "A community puzzle solved in the open.",
      sections: [
        ["chapter", "Opening chapters", "Community, sleuth, and the disruption.", true],
        ["chapter", "Sleuthing chapters", "Interviews, clues, and red herrings.", true],
        ["part", "Middle movement", "A second shock or a cleared suspect."],
        ["chapter", "Reveal chapters", "Gathering, explanation, and resolution.", true],
        ["chapter", "Closing chapter", "Community restored, recipe or ritual shared."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "chapter",
    tags: ["cozy-mystery", "amateur-sleuth", "community", "puzzle"],
  }),
  // ------------------------------------------------------------- journal (15)
  pack({
    id: "journal-daily-log",
    label: "Daily log",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "A day-by-day record of events, tasks, and observations. Entries are dated, brief or long as the day allows, and kept private by default.",
    conventions: [
      ["Dated entries", "Each entry carries its date so the record stays findable."],
      ["Facts and feelings", "Many logs note what happened and how it felt, side by side."],
      ["Low ceremony", "A short entry counts; the habit matters more than length."],
    ],
    structure: {
      id: "dated-entries",
      label: "Dated entries",
      description: "One section per day, newest added as days pass.",
      sections: [
        ["notes", "Today's entry", "Events, tasks, and observations from the day.", true],
        ["notes", "Tomorrow's entry", "The next day, added when it arrives.", true],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["journal", "daily", "log"],
  }),
  pack({
    id: "journal-gratitude",
    label: "Gratitude journal",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "Short entries naming things the writer is glad of, from large events to small comforts. Writers vary the count and detail to suit their own practice.",
    conventions: [
      ["Named specifics", "Entries name concrete things rather than general moods."],
      ["Small counts", "A few items per entry keep the practice light."],
      ["Varied sources", "People, places, senses, and luck all appear as sources."],
    ],
    structure: {
      id: "gratitude-entries",
      label: "Gratitude entries",
      description: "Dated lists of noticed good things.",
      sections: [
        ["notes", "Today's list", "Things noticed and appreciated today.", true],
        ["notes", "This week's list", "A weekly look back, if the writer wants one.", true],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["journal", "gratitude"],
  }),
  pack({
    id: "journal-dream",
    label: "Dream journal",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "A record of dreams written soon after waking, while detail is fresh. Recurring places, people, and feelings can be tagged so patterns are easy to revisit.",
    conventions: [
      ["Write on waking", "Detail fades fast; entries start with the strongest image."],
      ["Tags for recurrence", "People, places, and feelings are tagged across entries."],
      ["Fragments welcome", "Partial recall is recorded as it is."],
    ],
    structure: {
      id: "dream-entries",
      label: "Dream entries",
      description: "One section per remembered dream.",
      sections: [
        ["notes", "Dream entry", "Images, events, and feelings as recalled.", true],
        ["notes", "Recurring motifs", "Patterns noticed across entries.", true],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["journal", "dream"],
  }),
  pack({
    id: "journal-prayer-devotional",
    label: "Prayer / devotional journal",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "Reflective writing tied to a faith or contemplative practice, in the writer's own tradition and words. Readings, prayers, and responses are recorded together.",
    conventions: [
      ["Reading and response", "A text or teaching is noted beside the writer's response."],
      ["Own tradition's language", "Forms of address follow the writer's practice."],
      ["Requests and thanks", "Many entries hold both asking and gratitude."],
    ],
    structure: {
      id: "devotional-entries",
      label: "Devotional entries",
      description: "Reading, prayer, and response per sitting.",
      sections: [
        ["notes", "Reading", "Text or teaching for the sitting.", true],
        ["notes", "Prayer / reflection", "Response in the writer's own words.", true],
        ["notes", "Carrying forward", "What the writer takes into the day.", true],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "entry",
    tags: ["journal", "prayer", "devotional", "reflection"],
  }),
  pack({
    id: "journal-travel",
    label: "Travel journal",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "A record of a trip as it happens: places, people, costs, and impressions. Entries pair practical notes with the sensory detail that fades first.",
    conventions: [
      ["Place and date heads", "Entries open with where and when."],
      ["Sensory detail", "Sounds, smells, and small scenes are noted early."],
      ["Practical notes", "Costs, routes, and recommendations sit beside impressions."],
    ],
    structure: {
      id: "trip-entries",
      label: "Trip entries",
      description: "One section per day or place.",
      sections: [
        ["notes", "Day entry", "Places visited and impressions gathered.", true],
        ["notes", "Practical notes", "Costs, routes, and tips for return visits.", true],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["journal", "travel"],
  }),
  pack({
    id: "journal-workout-health",
    label: "Workout / health log",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "A training and wellbeing record: sessions, loads, sleep, and how the body felt. Entries favor numbers the writer can compare across weeks, plus honest notes on energy and pain.",
    conventions: [
      ["Comparable numbers", "Sets, times, and distances are logged the same way each session."],
      ["Body notes", "Sleep, soreness, and energy sit beside the numbers."],
      ["Weekly look back", "A short review compares the week with earlier ones."],
    ],
    structure: {
      id: "session-log",
      label: "Session log",
      description: "One section per session, plus reviews.",
      sections: [
        ["notes", "Session entry", "Work done, numbers, and body notes.", true],
        ["notes", "Weekly review", "Patterns and adjustments for next week.", true],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "session",
    tags: ["journal", "workout", "health", "log"],
  }),
  pack({
    id: "journal-bullet",
    label: "Bullet journal",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "A rapid-logging system of short bulleted entries for tasks, events, and notes, organized by day, month, and collections. Symbols are the writer's own shorthand.",
    conventions: [
      ["Rapid logging", "Entries are short bullets captured as they arise."],
      ["Symbol shorthand", "Marks distinguish tasks, events, and notes at a glance."],
      ["Collections", "Related lists gather into their own sections."],
    ],
    structure: {
      id: "rapid-log",
      label: "Daily log and collections",
      description: "Today's bullets plus standing collections.",
      sections: [
        ["notes", "Today", "Tasks, events, and notes as bullets.", true],
        ["notes", "This month", "Month view and carry-over items.", true],
        ["part", "Collection", "A themed list kept across months.", true],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "bullet",
    tags: ["journal", "bullet", "planning"],
  }),
  pack({
    id: "journal-morning-pages",
    label: "Morning pages",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "Unedited stream-of-consciousness writing done early in the day, traditionally three longhand pages. The point is clearing mental noise, so spelling and sense are left alone.",
    conventions: [
      ["Unedited flow", "Writing continues without rereading or fixing."],
      ["Timed or paged", "A page count or timer bounds the sitting."],
      ["Private by design", "Pages are written for the writer alone."],
    ],
    structure: {
      id: "morning-sittings",
      label: "Morning sittings",
      description: "One section per morning.",
      sections: [
        ["notes", "Today's pages", "Stream of thought, unedited.", true],
        ["notes", "Tomorrow's pages", "Next morning's sitting.", true],
      ],
    },
    lensIds: [],
    unit: "page",
    tags: ["journal", "morning-pages", "freewriting"],
  }),
  pack({
    id: "journal-grief-reflection",
    label: "Grief / reflection journal",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "Private writing around loss and change, at whatever pace the writer chooses. Entries may be letters, memories, or plain accounts of the day; prompts are offered as options the writer can take or leave.",
    conventions: [
      ["Writer's pace", "Entries happen when wanted, in any length."],
      ["Memory keeping", "Stories and details about who or what was lost are recorded."],
      ["Letters unsent", "Some entries are written as letters that stay private."],
    ],
    structure: {
      id: "reflection-entries",
      label: "Reflection entries",
      description: "Entries and memories, added as wanted.",
      sections: [
        ["notes", "Entry", "Today's writing, in any form.", true],
        ["notes", "Memory", "A story or detail worth keeping.", true],
        ["notes", "Letter", "Words addressed to who or what was lost.", true],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["journal", "grief", "reflection", "private"],
  }),
  pack({
    id: "journal-songwriting",
    label: "Songwriting journal",
    family: "journal",
    workspaces: ["journal", "song"],
    description:
      "A capture book for hooks, lines, titles, and melodic ideas as they arrive. Fragments are kept with dates and context so they can grow into songs later.",
    conventions: [
      ["Capture first", "Hooks and lines are written down before they are judged."],
      ["Context notes", "Where an idea came from helps it grow later."],
      ["Title bank", "Possible titles gather in their own list."],
    ],
    structure: {
      id: "capture-book",
      label: "Hooks, lines, titles",
      description: "Capture sections by idea type.",
      sections: [
        ["hook", "Hook ideas", "Phrases that could carry a chorus.", true],
        ["verse", "Line fragments", "Single lines and couplets.", true],
        ["notes", "Title bank", "Titles waiting for songs.", true],
        ["notes", "Melody notes", "Contour, rhythm, or reference notes.", true],
      ],
    },
    lensIds: ["rap-flow", "pop-hook", "descriptive-grammar"],
    unit: "fragment",
    tags: ["journal", "songwriting", "hooks", "capture"],
  }),

  pack({
    id: "journal-food-cooking",
    label: "Food / cooking journal",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "A journal of meals cooked and eaten, recipes adjusted, markets visited, and flavors remembered. Entries mix practical notes with the occasions around the table.",
    conventions: [
      ["Recipe notes", "Adjustments and timings are logged beside the dish."],
      ["Taste memory", "Flavors are described in concrete sensory words."],
      ["Table occasions", "Who shared the meal is part of the entry."],
    ],
    structure: {
      id: "meal-entry",
      label: "Meal entry",
      description: "One dish from shopping to table.",
      sections: [
        ["notes", "Plan / market notes", "Ingredients, sources, and substitutions.", true],
        ["part", "Cooking notes", "Steps, timings, and surprises."],
        ["part", "Tasting notes", "Flavor, texture, and adjustments for next time."],
        ["notes", "Occasion note", "Who ate, what was said, what lingered."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["food", "cooking", "recipes", "taste"],
  }),
  pack({
    id: "journal-nature-observation",
    label: "Nature observation journal",
    family: "journal",
    workspaces: ["journal", "general"],
    description:
      "Field notes on weather, birds, plants, water, and seasonal change in places the writer returns to. Sketches, counts, and dates turn noticing into a record over time.",
    conventions: [
      ["Dated returns", "The same spot revisited across seasons shows change."],
      ["Concrete counts", "Numbers, times, and weather anchor each entry."],
      ["Sketch space", "Drawings sit beside words for shapes words miss."],
    ],
    structure: {
      id: "field-entry",
      label: "Field entry",
      description: "One visit, noted closely.",
      sections: [
        ["notes", "Conditions", "Date, time, weather, and place."],
        ["part", "Observations", "Species, behavior, and change noticed.", true],
        ["notes", "Sketch notes", "Shapes and colors to draw or describe."],
        ["part", "Questions", "What to check on the next visit."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["nature", "field-notes", "observation", "seasons"],
  }),
  pack({
    id: "journal-study-learning",
    label: "Study / learning journal",
    family: "journal",
    workspaces: ["journal", "general"],
    description:
      "A journal for tracking what is being learned: questions, explanations in one's own words, mistakes, and reviews. Entries turn study sessions into a visible trail.",
    conventions: [
      ["Own-words summaries", "Ideas are restated fresh to test understanding."],
      ["Error log", "Mistakes are recorded with their corrections beside them."],
      ["Review prompts", "Entries end with questions for a later session."],
    ],
    structure: {
      id: "study-entry",
      label: "Study entry",
      description: "One session, from question to review.",
      sections: [
        ["notes", "Questions", "What this session aims to answer.", true],
        ["part", "Working notes", "Examples, attempts, and explanations."],
        ["notes", "Error log", "What went wrong and the fix."],
        ["part", "Review prompt", "What to revisit and when."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["study", "learning", "review", "questions"],
  }),
  pack({
    id: "journal-work-career",
    label: "Work / career journal",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "Notes on projects, decisions, meetings, and career direction, kept apart from official records. Entries track energy, skills used, and what to try differently next week.",
    conventions: [
      ["Decision log", "Choices are noted with reasons while they are fresh."],
      ["Energy notes", "Tasks are marked by how they felt, not only output."],
      ["Weekly review", "A short look back gathers wins, drains, and next steps."],
    ],
    structure: {
      id: "work-entry",
      label: "Work entry",
      description: "One day or project, reviewed plainly.",
      sections: [
        ["notes", "Day notes", "Projects, meetings, and decisions.", true],
        ["part", "Energy check", "What gave or drained energy."],
        ["notes", "Skills used", "Abilities exercised or stretched."],
        ["part", "Next steps", "One to three moves for tomorrow."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["work", "career", "decisions", "review"],
  }),
  pack({
    id: "journal-money",
    label: "Money journal",
    family: "journal",
    workspaces: JOURNAL,
    description:
      "A reflective record of spending, saving, and money decisions, kept beside budgets rather than instead of them. Entries note the why behind purchases and plans.",
    conventions: [
      ["Why notes", "Purchases are logged with the reason at the time."],
      ["Goal check-ins", "Savings and debt goals get dated progress notes."],
      ["No-shame review", "Reviews describe patterns plainly, without scolding."],
    ],
    structure: {
      id: "money-entry",
      label: "Money entry",
      description: "One check-in on spending and goals.",
      sections: [
        ["notes", "Spending notes", "Notable purchases and their whys.", true],
        ["part", "Goal progress", "Savings, debt, or plan milestones."],
        ["notes", "Pattern noticed", "A habit the numbers reveal."],
        ["part", "Next adjustment", "One change to try before the next entry."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "entry",
    tags: ["money", "budget", "spending", "goals"],
  }),
  // ------------------------------------------------------------- general (18)
  pack({
    id: "general-essay",
    label: "Essay",
    family: "general",
    workspaces: GENERAL,
    description:
      "Argumentative or reflective prose that develops a claim or explores a question. Personal, academic, and opinion essays share moves: a stake, evidence or experience, and a closing that earns its point.",
    conventions: [
      ["A stake up front", "Opening paragraphs show why the question matters."],
      ["Evidence or experience", "Claims are supported by sources, examples, or lived detail."],
      ["Earned close", "The ending answers the opening rather than repeating it."],
    ],
    structure: {
      id: "essay-arc",
      label: "Opening / development / close",
      description: "A claim developed across body sections.",
      sections: [
        ["part", "Opening", "Question, stake, and claim.", true],
        ["part", "Development", "Evidence, examples, and counterpoints.", true],
        ["part", "Close", "What the argument settles or opens."],
      ],
    },
    lensIds: ["descriptive-grammar", "strunk-1918", "classical-rhetoric"],
    unit: "paragraph",
    tags: ["essay", "argument", "prose"],
  }),
  pack({
    id: "general-letter",
    label: "Letter",
    family: "general",
    workspaces: GENERAL,
    description:
      "Writing addressed to a specific reader, from personal letters to formal correspondence. Greeting, body, and sign-off conventions vary by relationship and occasion.",
    conventions: [
      ["Addressed voice", "Tone follows the relationship with the reader."],
      ["One main purpose", "Thanks, news, request, or apology leads the letter."],
      ["Sign-off match", "Closing warmth matches the greeting's register."],
    ],
    structure: {
      id: "letter-shape",
      label: "Greeting / body / sign-off",
      description: "The classic letter shape.",
      sections: [
        ["part", "Greeting", "Address and opening line."],
        ["part", "Body", "News, request, or reflection in paragraphs.", true],
        ["part", "Sign-off", "Closing and name."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "paragraph",
    tags: ["letter", "correspondence"],
  }),
  pack({
    id: "general-speech-toast",
    label: "Speech / toast",
    family: "general",
    workspaces: GENERAL,
    description:
      "Writing meant to be heard: speeches, toasts, and presentations. Short sentences, repetition for emphasis, and timing notes help the spoken delivery land.",
    conventions: [
      ["Breath-length sentences", "Lines are sized for speaking aloud."],
      ["Repetition for emphasis", "Key phrases return so listeners can hold them."],
      ["Timing notes", "Pauses and audience moments are marked in the draft."],
    ],
    structure: {
      id: "speech-arc",
      label: "Opening / points / landing",
      description: "A spoken arc with a memorable close.",
      sections: [
        ["part", "Opening", "Hook, greeting, or story that earns attention."],
        ["part", "Main points", "Two or three points with examples.", true],
        ["part", "Landing", "Closing line, toast, or call to act."],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "spoken line",
    tags: ["speech", "toast", "presentation"],
  }),
  pack({
    id: "general-sermon",
    label: "Sermon / teaching talk",
    family: "general",
    workspaces: GENERAL,
    description:
      "Spoken teaching within a faith or community tradition, built around a text or theme and its application to listeners' lives. Structure follows the speaker's own tradition.",
    conventions: [
      ["Text and theme", "A passage or theme anchors the talk."],
      ["Illustration", "Stories carry abstract points into lived detail."],
      ["Application", "Closing moves toward practice, not only ideas."],
    ],
    structure: {
      id: "sermon-arc",
      label: "Text / exposition / application",
      description: "From passage to practice.",
      sections: [
        ["part", "Opening and text", "Reading and the question it raises."],
        ["part", "Exposition", "What the text says, with illustration.", true],
        ["part", "Application", "What listeners might do with it."],
        ["part", "Close", "Prayer, blessing, or final charge."],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "spoken line",
    tags: ["sermon", "teaching", "speech"],
  }),
  pack({
    id: "general-lesson-plan",
    label: "Lesson plan",
    family: "general",
    workspaces: GENERAL,
    description:
      "A teaching session planned in writing: goals, sequence, materials, and checks for understanding. Plans range from tight scripts to loose outlines, by teacher preference.",
    conventions: [
      ["Stated goal", "What learners will be able to do is written first."],
      ["Timed sequence", "Activities are ordered with rough timings."],
      ["Check for understanding", "A moment to see what landed is planned in."],
    ],
    structure: {
      id: "lesson-sequence",
      label: "Goal / activities / check",
      description: "One session, start to finish.",
      sections: [
        ["part", "Goal and materials", "Objective, supplies, and setup."],
        ["part", "Opening activity", "Hook or review that starts the session."],
        ["part", "Main activities", "Teaching and practice in sequence.", true],
        ["part", "Check and close", "Understanding checked; next steps named."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "activity",
    tags: ["lesson", "teaching", "plan"],
  }),
  pack({
    id: "general-game-writing",
    label: "Game writing",
    family: "general",
    workspaces: ["general", "screenplay"],
    description:
      "Writing for interactive play: dialogue trees, quest text, item descriptions, and barks. Branching choices and state conditions are drafted beside the lines they gate.",
    conventions: [
      ["Branching choices", "Player options and their consequences are mapped."],
      ["State conditions", "Lines note what is true in the game state when they appear."],
      ["Short barks", "Repeated situational lines are written in sets."],
    ],
    structure: {
      id: "dialogue-tree",
      label: "Dialogue tree",
      description: "Nodes and branches for one conversation.",
      sections: [
        ["scene", "Opening node", "First exchange and the choices offered.", true],
        ["scene", "Branch nodes", "Paths each choice opens.", true],
        ["notes", "State notes", "Flags, items, and conditions referenced.", true],
        ["notes", "Bark set", "Short situational lines.", true],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "node",
    tags: ["game", "dialogue", "interactive"],
  }),
  pack({
    id: "general-comics-script",
    label: "Comics / graphic novel script",
    family: "general",
    workspaces: ["general", "screenplay"],
    description:
      "Writing for sequential art, page by page and panel by panel. Panel descriptions, dialogue, and lettering notes guide the artist and letterer.",
    conventions: [
      ["Page and panel units", "Scripts break into pages, then panels within them."],
      ["Panel description", "What is drawn is described before dialogue."],
      ["Page-turn reveals", "Surprises often land at the top of a new page."],
    ],
    structure: {
      id: "pages-and-panels",
      label: "Pages and panels",
      description: "A sequence of pages, each panel described.",
      sections: [
        ["part", "Page One", "Opening page; panels described in order.", true],
        ["scene", "Panels", "Panel descriptions with dialogue.", true],
        ["part", "Following pages", "Story continues page by page.", true],
        ["notes", "Lettering notes", "Captions, sound effects, and emphasis."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "panel",
    tags: ["comics", "graphic-novel", "script"],
  }),
  pack({
    id: "general-podcast-script",
    label: "Podcast script",
    family: "general",
    workspaces: GENERAL,
    description:
      "Writing for audio episodes: host narration, interview segments, and ad or transition cues. Scripts mark timing, music, and edit points for production.",
    conventions: [
      ["Spoken-word lines", "Narration is written for the ear, in short sentences."],
      ["Segment cues", "Music, transitions, and breaks are marked in the script."],
      ["Timing marks", "Segment lengths are estimated for the episode plan."],
    ],
    structure: {
      id: "episode-segments",
      label: "Cold open / segments / outro",
      description: "An episode in production order.",
      sections: [
        ["part", "Cold open", "Hook before the theme."],
        ["part", "Intro", "Welcome and episode promise."],
        ["part", "Segments", "Narration and interview blocks.", true],
        ["part", "Outro", "Recap, credits, and next-episode tease."],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "segment",
    tags: ["podcast", "audio", "script"],
  }),
  pack({
    id: "general-video-script",
    label: "Video script",
    family: "general",
    workspaces: ["general", "screenplay"],
    description:
      "Writing for online or broadcast video: hook, segments, and calls to action, with visual and on-screen text notes beside spoken lines.",
    conventions: [
      ["Early hook", "The opening seconds state the video's promise."],
      ["Visual column", "B-roll and on-screen text are planned beside lines."],
      ["Retention beats", "Questions or payoffs are spaced to hold attention."],
    ],
    structure: {
      id: "video-segments",
      label: "Hook / segments / close",
      description: "Spoken lines with visual notes.",
      sections: [
        ["part", "Hook", "Opening promise or question."],
        ["part", "Segments", "Points with visual notes.", true],
        ["part", "Close", "Summary and call to action."],
        ["notes", "Visual notes", "B-roll, captions, and on-screen text.", true],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "segment",
    tags: ["video", "script", "youtube"],
  }),
  pack({
    id: "general-resume-cover-letter",
    label: "Resume / cover letter",
    family: "general",
    workspaces: GENERAL,
    description:
      "Application writing that presents experience for a specific role. Accomplishment bullets with measurable results, and a cover letter tying experience to the posting, are common approaches.",
    conventions: [
      ["Accomplishment bullets", "Bullets state action and result, with numbers where honest."],
      ["Tailoring", "Wording mirrors the posting's own terms where they fit."],
      ["One story per letter", "The cover letter connects experience to this role."],
    ],
    structure: {
      id: "application-set",
      label: "Resume and cover letter",
      description: "Both documents drafted together.",
      sections: [
        ["part", "Summary", "Two or three lines aimed at the role."],
        ["part", "Experience", "Roles with accomplishment bullets.", true],
        ["part", "Skills and education", "Tools, credentials, and schooling."],
        ["part", "Cover letter", "Opening, fit, evidence, and close."],
      ],
    },
    lensIds: ["descriptive-grammar", "strunk-1918"],
    unit: "bullet",
    tags: ["resume", "cover-letter", "career"],
  }),
  pack({
    id: "general-notes-research",
    label: "Notes / research",
    family: "general",
    workspaces: GENERAL,
    description:
      "Working notes that gather sources, questions, and half-formed ideas. Capture speed matters more than polish; structure emerges as the material grows.",
    conventions: [
      ["Source beside claim", "Where a fact came from is noted with it."],
      ["Questions list", "Open questions gather in one place."],
      ["Own words first", "Summaries are written fresh, quotes marked as quotes."],
    ],
    structure: {
      id: "research-notes",
      label: "Questions / sources / synthesis",
      description: "Notes that grow toward a synthesis.",
      sections: [
        ["notes", "Questions", "What the research is trying to answer.", true],
        ["notes", "Source notes", "Findings with their sources.", true],
        ["part", "Synthesis", "What the material adds up to so far."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "note",
    tags: ["notes", "research"],
  }),
  pack({
    id: "general-review-criticism",
    label: "Review / criticism",
    family: "general",
    workspaces: GENERAL,
    description:
      "Writing about books, films, music, games, food, or performances for readers deciding how to spend attention. Description, context, and judgment are kept distinguishable.",
    conventions: [
      ["Describe before judging", "What the work does is shown before verdicts land."],
      ["Context for readers", "Comparisons help readers place the work."],
      ["Spoiler care", "Reveals are signposted so readers can choose."],
    ],
    structure: {
      id: "review-structure",
      label: "Hook / description / judgment",
      description: "A review that earns its verdict.",
      sections: [
        ["part", "Opening hook", "The work and the review's angle."],
        ["part", "Description", "What happens, sounds, or plays like.", true],
        ["part", "Analysis", "Craft, context, and standout choices."],
        ["part", "Verdict", "Who it suits and the closing judgment."],
      ],
    },
    lensIds: ["descriptive-grammar", "classical-rhetoric"],
    unit: "paragraph",
    tags: ["review", "criticism", "verdict"],
  }),
  pack({
    id: "general-how-to-tutorial",
    label: "How-to / tutorial",
    family: "general",
    workspaces: GENERAL,
    description:
      "Instructional writing that walks a reader through a task, from materials and setup to troubleshooting. Steps are tested in order and written for the reader's actual tools.",
    conventions: [
      ["Materials first", "Tools and ingredients are listed before step one."],
      ["One action per step", "Each step carries a single clear move."],
      ["Troubleshooting notes", "Common snags get fixes beside the steps."],
    ],
    structure: {
      id: "tutorial-structure",
      label: "Setup / steps / fixes",
      description: "A task taught start to finish.",
      sections: [
        ["notes", "Materials and setup", "What the reader gathers first."],
        ["part", "Step sequence", "Ordered steps with checkpoints.", true],
        ["notes", "Troubleshooting", "Snags and their fixes."],
        ["part", "Finish and variations", "Completion check and next-level options."],
      ],
    },
    lensIds: ["descriptive-grammar", "strunk-1918"],
    unit: "step",
    tags: ["how-to", "tutorial", "instructions", "steps"],
  }),
  pack({
    id: "general-proposal-grant",
    label: "Proposal / grant writing",
    family: "general",
    workspaces: GENERAL,
    description:
      "Writing that asks a funder, client, or committee for support: need, plan, budget, and evidence of capacity. Each section answers a question the reader is scoring.",
    conventions: [
      ["Need with evidence", "The problem is shown with numbers and stories."],
      ["Plan and timeline", "Activities, owners, and dates line up."],
      ["Budget narrative", "Costs are explained, not only listed."],
    ],
    structure: {
      id: "proposal-structure",
      label: "Need / plan / budget",
      description: "A fundable case in sections.",
      sections: [
        ["part", "Summary", "The ask and the outcome in brief."],
        ["part", "Need", "Problem, evidence, and who it affects."],
        ["part", "Plan", "Activities, timeline, and responsibilities.", true],
        ["part", "Budget narrative", "Costs tied to the plan."],
        ["notes", "Capacity notes", "Track record and partners."],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "section",
    tags: ["proposal", "grant", "funding", "budget"],
  }),
  pack({
    id: "general-ad-copy",
    label: "Ad / marketing copy",
    family: "general",
    workspaces: GENERAL,
    description:
      "Short persuasive writing for products, events, and services: headlines, descriptions, and calls to action in the voice of the maker. Claims stay checkable and specific.",
    conventions: [
      ["Specific claims", "Concrete details carry more weight than adjectives."],
      ["One reader, one action", "Each piece aims at a single next step."],
      ["Voice match", "Tone fits the maker and the audience meeting place."],
    ],
    structure: {
      id: "copy-set",
      label: "Headline set",
      description: "Headline, body, and call to action together.",
      sections: [
        ["part", "Headline options", "Several angles on the same offer.", true],
        ["part", "Body copy", "What it is, who it helps, proof points."],
        ["notes", "Proof notes", "Facts behind every claim."],
        ["part", "Call to action", "The single next step, plainly stated."],
      ],
    },
    lensIds: ["classical-rhetoric", "pop-hook"],
    unit: "headline",
    tags: ["advertising", "marketing", "copy", "headline"],
  }),
  pack({
    id: "general-eulogy-tribute",
    label: "Eulogy / tribute",
    family: "general",
    workspaces: ["general", "journal"],
    description:
      "Spoken or written remembrance for funerals, memorials, and milestone tributes. Stories, gratitude, and the person's characteristic details carry the piece.",
    conventions: [
      ["Story over summary", "One or two vivid stories show the person."],
      ["Characteristic details", "Habits, phrases, and objects make them present."],
      ["Room for the room", "Pauses and shared memories invite listeners in."],
    ],
    structure: {
      id: "tribute-structure",
      label: "Opening / stories / farewell",
      description: "A remembrance shaped for listening.",
      sections: [
        ["part", "Opening", "Who we are remembering and why we gathered."],
        ["part", "Story one", "A defining memory, told concretely."],
        ["part", "Story two", "A second angle: humor, work, or kindness.", true],
        ["part", "Gratitude", "What they gave the people present."],
        ["part", "Farewell", "Closing line, blessing, or shared phrase."],
      ],
    },
    lensIds: ["classical-rhetoric", "descriptive-grammar"],
    unit: "story",
    tags: ["eulogy", "tribute", "memorial", "remembrance"],
  }),
  pack({
    id: "general-interview-qa",
    label: "Interview / Q&A",
    family: "general",
    workspaces: ["general", "journal"],
    description:
      "Question-and-answer writing for profiles, podcasts, and publications, from research and question drafting to editing transcripts while keeping the speaker's voice.",
    conventions: [
      ["Researched questions", "Questions grow from the person's actual work."],
      ["Follow-up space", "Planned questions leave room for surprise answers."],
      ["Voice-preserving edits", "Cuts tighten without flattening how someone speaks."],
    ],
    structure: {
      id: "interview-structure",
      label: "Intro / questions / close",
      description: "A profile built from conversation.",
      sections: [
        ["notes", "Research notes", "Background, prior quotes, open threads.", true],
        ["part", "Opening questions", "Warm-up and scene-setting asks."],
        ["part", "Core questions", "The work, choices, and turning points.", true],
        ["part", "Closing question", "What they want asked, or what comes next."],
        ["notes", "Edit notes", "Cuts, checks, and pull quotes."],
      ],
    },
    lensIds: ["descriptive-grammar"],
    unit: "question",
    tags: ["interview", "qa", "profile", "questions"],
  }),
  pack({
    id: "general-neutral",
    label: "No genre — neutral",
    family: "general",
    workspaces: ["song", "poem", "novel", "screenplay", "journal", "general"],
    description:
      "No pack applied: no conventions suggested, no scaffold offered, no lenses preselected. Every tool, section kind, and lens stays available for the writer to choose directly.",
    conventions: [
      ["Writer-led structure", "Sections are whatever the writer makes them."],
      ["No preselected lenses", "Analysis begins only when the writer picks a lens."],
    ],
    structure: {
      id: "blank-sections",
      label: "Blank sections",
      description: "A single open section to start from.",
      sections: [
        ["part", "Part 1", "Open space; rename, split, or delete freely.", true],
      ],
    },
    lensIds: [],
    unit: "section",
    tags: ["neutral", "none", "blank"],
  }),
];

/** The pack that applies nothing; zero packs selected means the same. */
export const NEUTRAL_GENRE_PACK_ID = "general-neutral";

// --------------------------------------------------------------- validation

export class GenrePackError extends Error {}

const WORKSPACE_IDS: readonly WorkspaceId[] = [
  "song",
  "poem",
  "novel",
  "screenplay",
  "journal",
  "general",
];

const SECTION_KINDS: readonly SectionKind[] = [
  "verse",
  "hook",
  "chorus",
  "bridge",
  "intro",
  "outro",
  "adlibs",
  "notes",
  "chapter",
  "scene",
  "stanza",
  "act",
  "part",
];

const KEBAB_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function knownLensIdSet(
  knownLensIds?: readonly string[] | ReadonlySet<string>,
): ReadonlySet<string> {
  if (knownLensIds === undefined) {
    return new Set(defaultRegistry.list().map((lens) => lens.id));
  }
  return knownLensIds instanceof Set ? knownLensIds : new Set(knownLensIds);
}

/**
 * Validate one pack as data. Throws GenrePackError naming the gap.
 * Lens preselects are checked against the lens registry (or a caller
 * supplied id set) so a pack can never preselect a lens that does not
 * exist, and the mixable / never-locking invariants are enforced here
 * rather than trusted from the data.
 */
export function validateGenrePack(
  candidate: GenrePack,
  knownLensIds?: readonly string[] | ReadonlySet<string>,
): void {
  const fail = (msg: string): never => {
    throw new GenrePackError(`genre pack "${candidate.id || "?"}": ${msg}`);
  };
  if (!KEBAB_ID.test(candidate.id)) fail("id is required and must be kebab-case");
  if (!candidate.label.trim()) fail("label is required");
  if (!GENRE_PACK_FAMILIES.includes(candidate.family)) {
    fail(`unknown family "${candidate.family}"`);
  }
  if (candidate.workspaces.length === 0) fail("at least one workspace is required");
  for (const workspace of candidate.workspaces) {
    if (!WORKSPACE_IDS.includes(workspace)) fail(`unknown workspace "${workspace}"`);
  }
  if (!candidate.description.trim()) fail("description is required");
  if (candidate.mixable !== true) fail("packs are mixable; mixable must be true");
  if (candidate.locksTools !== false) {
    fail("packs preselect defaults and withhold nothing; locksTools must be false");
  }
  if (!candidate.vocabulary?.unit.trim()) fail("vocabulary.unit is required");
  const prov = candidate.provenance;
  if (!prov || !prov.source.trim() || !prov.licenseLane || !prov.version.trim()) {
    fail("provenance {source, licenseLane, version} is required");
  }
  if (candidate.conventions.length === 0) {
    fail("at least one convention is required (no empty packs)");
  }
  const conventionIds = new Set<string>();
  for (const convention of candidate.conventions) {
    if (!convention.id.trim() || !convention.label.trim() || !convention.description.trim()) {
      fail(`convention "${convention.id || "?"}" needs id, label, and description`);
    }
    if (conventionIds.has(convention.id)) {
      fail(`duplicate convention id "${convention.id}"`);
    }
    conventionIds.add(convention.id);
  }
  if (candidate.structures.length === 0) {
    fail("at least one section structure is required");
  }
  const structureIds = new Set<string>();
  for (const structure of candidate.structures) {
    if (!structure.id.trim() || !structure.label.trim() || !structure.description.trim()) {
      fail(`structure "${structure.id || "?"}" needs id, label, and description`);
    }
    if (structureIds.has(structure.id)) fail(`duplicate structure id "${structure.id}"`);
    structureIds.add(structure.id);
    if (structure.optional !== true || structure.deletable !== true) {
      fail(`structure "${structure.id}" must be optional and deletable`);
    }
    if (structure.sections.length === 0) {
      fail(`structure "${structure.id}" needs at least one section`);
    }
    const sectionLabels = new Set<string>();
    for (const section of structure.sections) {
      if (!SECTION_KINDS.includes(section.kind)) {
        fail(`structure "${structure.id}" uses unknown section kind "${section.kind}"`);
      }
      if (!section.label.trim() || !section.purpose.trim()) {
        fail(`structure "${structure.id}" has a section missing label or purpose`);
      }
      const key = section.label.trim().toLowerCase();
      if (sectionLabels.has(key)) {
        fail(`structure "${structure.id}" repeats section label "${section.label}"`);
      }
      sectionLabels.add(key);
    }
  }
  const known = knownLensIdSet(knownLensIds);
  const lensIds = new Set<string>();
  for (const lensId of candidate.lensIds) {
    if (lensIds.has(lensId)) fail(`duplicate lens preselect "${lensId}"`);
    lensIds.add(lensId);
    if (!known.has(lensId)) fail(`lens preselect "${lensId}" is not a known lens`);
  }
}

// ----------------------------------------------------------------- registry

export interface GenrePackRegistry {
  list(): readonly GenrePack[];
  get(id: string): GenrePack | null;
  has(id: string): boolean;
  byFamily(family: GenrePackFamily): GenrePack[];
  byWorkspace(workspace: WorkspaceId): GenrePack[];
  byTag(tag: string): GenrePack[];
  /** Case-insensitive match over id, label, description, and tags. */
  search(query: string): GenrePack[];
  /** Return a NEW registry with the pack added/replaced; original unchanged. */
  register(candidate: GenrePack): GenrePackRegistry;
}

export function createGenrePackRegistry(
  packs: readonly GenrePack[] = GENRE_PACKS,
  knownLensIds?: readonly string[] | ReadonlySet<string>,
): GenrePackRegistry {
  const known = knownLensIdSet(knownLensIds);
  const byId = new Map<string, GenrePack>();
  for (const candidate of packs) {
    validateGenrePack(candidate, known);
    if (byId.has(candidate.id)) {
      throw new GenrePackError(`duplicate genre pack id "${candidate.id}"`);
    }
    byId.set(candidate.id, candidate);
  }
  const all = [...byId.values()];
  return {
    list: () => all,
    get: (id) => byId.get(id) ?? null,
    has: (id) => byId.has(id),
    byFamily: (family) => all.filter((pack) => pack.family === family),
    byWorkspace: (workspace) =>
      all.filter((pack) => pack.workspaces.includes(workspace)),
    byTag: (tag) => all.filter((pack) => pack.tags.includes(tag)),
    search: (query) => {
      const needle = query.trim().toLowerCase();
      if (!needle) return [...all];
      return all.filter((pack) =>
        [pack.id, pack.label, pack.description, ...pack.tags]
          .join(" ")
          .toLowerCase()
          .includes(needle),
      );
    },
    register: (candidate) => {
      validateGenrePack(candidate, known);
      const next = all.filter((pack) => pack.id !== candidate.id);
      next.push(candidate);
      return createGenrePackRegistry(next, known);
    },
  };
}

export const defaultGenrePackRegistry: GenrePackRegistry =
  createGenrePackRegistry();

// ------------------------------------------------------------------- mixing

export interface MixedConvention extends GenreConvention {
  packId: string;
}

export interface MixedStructure extends GenreSectionStructure {
  packId: string;
}

/**
 * The union of several packs, with provenance kept on every borrowed
 * convention and structure so the writer can see which tradition each
 * suggestion came from — and remove that pack to remove its defaults.
 */
export interface MixedGenrePacks {
  packIds: readonly string[];
  packs: readonly GenrePack[];
  families: readonly GenrePackFamily[];
  workspaces: readonly WorkspaceId[];
  tags: readonly string[];
  conventions: readonly MixedConvention[];
  structures: readonly MixedStructure[];
  /** Every section kind the mixed scaffolds use, in first-seen order. */
  sectionKinds: readonly SectionKind[];
  /** Union of lens preselects, in first-seen order. */
  lensIds: readonly string[];
  vocabularyUnits: readonly string[];
  mixable: true;
  locksTools: false;
}

function dedupe<T>(values: Iterable<T>): T[] {
  return [...new Set(values)];
}

function resolvePacks(
  packIds: readonly string[],
  registry: GenrePackRegistry,
): GenrePack[] {
  return dedupe(packIds).map((id) => {
    const found = registry.get(id);
    if (!found) throw new GenrePackError(`unknown genre pack "${id}"`);
    return found;
  });
}

/**
 * Mix packs freely, across families and workspaces. Duplicate ids
 * collapse, order is preserved, and an empty selection is a valid
 * mix: no conventions, no scaffolds, no preselected lenses, and
 * nothing withheld. Unknown ids throw GenrePackError.
 */
export function mixGenrePacks(
  packIds: readonly string[],
  registry: GenrePackRegistry = defaultGenrePackRegistry,
): MixedGenrePacks {
  const packs = resolvePacks(packIds, registry);
  return {
    packIds: packs.map((pack) => pack.id),
    packs,
    families: dedupe(packs.map((pack) => pack.family)),
    workspaces: dedupe(packs.flatMap((pack) => pack.workspaces)),
    tags: dedupe(packs.flatMap((pack) => pack.tags)),
    conventions: packs.flatMap((pack) =>
      pack.conventions.map((convention) => ({ ...convention, packId: pack.id })),
    ),
    structures: packs.flatMap((pack) =>
      pack.structures.map((structure) => ({ ...structure, packId: pack.id })),
    ),
    sectionKinds: dedupe(
      packs.flatMap((pack) =>
        pack.structures.flatMap((structure) =>
          structure.sections.map((section) => section.kind),
        ),
      ),
    ),
    lensIds: dedupe(packs.flatMap((pack) => pack.lensIds)),
    vocabularyUnits: dedupe(packs.map((pack) => pack.vocabulary.unit)),
    mixable: true,
    locksTools: false,
  };
}

/**
 * Resolve the lens preselection for a mix of packs, with writer
 * overrides. Preselects are only a starting set: enable adds any
 * lens, disable removes any preselected lens, swap exchanges one for
 * another. Override lens ids are checked against the lens registry so
 * a typo fails loudly instead of silently preselecting nothing.
 */
export function resolveGenreLensPreselect(
  packIds: readonly string[],
  overrides: {
    enable?: readonly string[];
    disable?: readonly string[];
    swap?: readonly (readonly [string, string])[];
  } = {},
  registry: GenrePackRegistry = defaultGenrePackRegistry,
): LensSelection {
  const known = knownLensIdSet();
  const requireKnown = (lensId: string): void => {
    if (!known.has(lensId)) {
      throw new GenrePackError(`lens override "${lensId}" is not a known lens`);
    }
  };
  let selection: LensSelection = [...mixGenrePacks(packIds, registry).lensIds];
  for (const [from, to] of overrides.swap ?? []) {
    requireKnown(to);
    selection = swapLens(selection, from, to);
  }
  for (const lensId of overrides.enable ?? []) {
    requireKnown(lensId);
    selection = enableLens(selection, lensId);
  }
  for (const lensId of overrides.disable ?? []) {
    selection = disableLens(selection, lensId);
  }
  return selection;
}

// --------------------------------------------------------------- scaffolding

export interface InstantiatedSection {
  kind: SectionKind;
  label: string;
  purpose: string;
  repeatable: boolean;
  optional: true;
  deletable: true;
  sourcePackId: string;
  sourceStructureId: string;
}

/**
 * Instantiate a pack's scaffold as fresh, mutable section descriptors
 * the caller can turn into document sections. Editing, renaming, or
 * deleting the result never touches the pack. Defaults to the pack's
 * first structure; pass structureId for an alternate shape.
 */
export function instantiateStructure(
  packId: string,
  structureId?: string,
  registry: GenrePackRegistry = defaultGenrePackRegistry,
): InstantiatedSection[] {
  const found = registry.get(packId);
  if (!found) throw new GenrePackError(`unknown genre pack "${packId}"`);
  const structure =
    structureId === undefined
      ? found.structures[0]
      : found.structures.find((candidate) => candidate.id === structureId);
  if (!structure) {
    throw new GenrePackError(
      `genre pack "${packId}" has no structure "${structureId}"`,
    );
  }
  return structure.sections.map((section) => ({
    kind: section.kind,
    label: section.label,
    purpose: section.purpose,
    repeatable: section.repeatable,
    optional: true as const,
    deletable: true as const,
    sourcePackId: found.id,
    sourceStructureId: structure.id,
  }));
}
