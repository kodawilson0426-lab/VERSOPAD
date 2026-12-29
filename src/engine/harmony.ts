// Harmony depth (wave 5, lane 3; plan M-L4/M-L5/M-L6, detailed §3.8;
// wave 11, lane 6 added twenty catalogue progressions, 38 → 58 rows).
//
// What this module adds on top of music.ts (pitch/chord/roman/PLR
// primitives, the first progression table):
//   - a wider chord-progression catalogue described by genre and era,
//     with shape (loop / cadence / sequence / vamp / form), bass
//     motion, and tradition labels — plus descriptive matching of a
//     chord sequence against the catalogue (with or without a key)
//     and cadence / function readings labeled by the school that
//     hears them that way;
//   - neo-Riemannian depth: PLR transform descriptions, compound
//     transforms, sequences, voice-motion readings, shortest PLR
//     paths between triads (Tonnetz adjacency), and hexatonic cycles;
//   - a voice-leading checker over actual voices (note names with
//     octaves, or MIDI numbers) whose every finding names the lens
//     it comes from. The same parallel fifths are set aside under
//     species counterpoint, idiomatic under rock power-chord and
//     gospel block-chord practice, and simply not this lens's
//     business under neo-Riemannian reading — description against a
//     chosen school, never a grade (§4.0/§4.7);
//   - a species-counterpoint checker (Fux lineage, species 1–5)
//     over a cantus firmus plus a counterpoint line with onsets and
//     durations: vertical consonance/dissonance treatment per
//     species, suspensions and passing/neighbor dissonance, parallel
//     and direct perfect motion, beginning/end shapes, and melodic
//     habits of that school.
//
// Honesty rules, same as the rest of the engine: no score, rank,
// severity, or error field anywhere; a finding names its tradition
// and stance. Missing key/lens/voices yield notes or an unavailable
// status, never guesses. Tables are standard facts in original
// wording; no examples are copied from any treatise or song.

import { LENSES } from "./lenses";
import {
  PROGRESSIONS,
  applyPlr,
  mod12,
  parseChordSymbol,
  parseNote,
  parseRomanNumeral,
  pitchClassName,
  plrRelation,
  realizeRoman,
  romanBase,
  romanForChord,
  triadName,
  triadOfChord,
  triadPitchClasses,
  type Chord,
  type PitchClass,
  type PlrTransform,
  type Triad,
} from "./music";
import {
  ORIGINAL_PROVENANCE,
  PD_FACTS_PROVENANCE,
  type Provenance,
} from "./types";

export const HARMONY_VERSION = "harmony-1";

/* ------------------------------------------------------------------ */
/* Shared finding shape                                                */
/* ------------------------------------------------------------------ */

/**
 * How a named school stands toward the motion a finding describes.
 * "set-aside-in-this-school" is the descriptive form of what older
 * treatises call a prohibition; other traditions may build their
 * whole sound on the same motion, and their lens says so.
 */
export type LensStance =
  | "set-aside-in-this-school"
  | "idiomatic-in-this-tradition"
  | "noticed";

/** One descriptive harmony finding. No grade/severity/error keys. */
export interface HarmonyFinding {
  id: string;
  lensId: string;
  /** Copied from the lens so a finding can never lose its tradition. */
  tradition: string;
  ruleId: string;
  stance: LensStance;
  kind: "observation" | "convention-note" | "variety-note";
  message: string;
  /** What the finding is about, e.g. "voices Soprano/Bass, step 2". */
  subject: string;
  /** Step index (voice leading) or onset in cantus units (species). */
  position: number;
}

function lensTradition(lensId: string): { name: string; tradition: string } | null {
  const lens = LENSES.find((l) => l.id === lensId);
  return lens ? { name: lens.name, tradition: lens.tradition } : null;
}

/* ------------------------------------------------------------------ */
/* 1. Chord progressions by genre / era (descriptive catalogue)        */
/* ------------------------------------------------------------------ */

export type ProgressionShape = "loop" | "cadence" | "sequence" | "vamp" | "form";

export interface HarmonyProgression {
  id: string;
  name: string;
  /** Roman numerals, realized against a tonic by realizeHarmonyProgression. */
  roman: readonly string[];
  /** Scale the numerals are read against (a music.ts scale id). */
  scaleId: string;
  shape: ProgressionShape;
  /** Bass/root motion in plain words, e.g. "descending by fifth". */
  bassMotion: string;
  tradition: string;
  era: string;
  genreTags: readonly string[];
  description: string;
  provenance: Provenance;
}

type ProgressionSeed = Omit<HarmonyProgression, "provenance"> & {
  provenance?: Provenance;
};

function progression(seed: ProgressionSeed): HarmonyProgression {
  return { provenance: ORIGINAL_PROVENANCE, ...seed };
}

/** Shape/bass readings for the first table in music.ts, reused as-is. */
const BASE_READINGS: Readonly<
  Record<string, { shape: ProgressionShape; bassMotion: string; extraGenres?: readonly string[] }>
> = {
  "ii-v-i": { shape: "cadence", bassMotion: "descending by fifth twice" },
  "i-v-vi-iv": { shape: "loop", bassMotion: "down a fourth, up a step, down a third, cycling" },
  "vi-iv-i-v": { shape: "loop", bassMotion: "the four-chord loop heard from its minor chord" },
  andalusian: { shape: "cadence", bassMotion: "descending by step in minor" },
  "doo-wop": { shape: "loop", bassMotion: "down a third, up a step, up a step" },
  "twelve-bar-blues": { shape: "form", bassMotion: "tonic, subdominant, and dominant areas over twelve bars" },
  pachelbel: { shape: "sequence", bassMotion: "descending by step, mostly by fifth in root motion" },
  "country-i-iv-v": { shape: "loop", bassMotion: "tonic to subdominant to dominant" },
  "gospel-vamp": {
    shape: "vamp",
    bassMotion: "two roots rocking a fourth apart",
    extraGenres: ["afrobeat", "funk"],
  },
  "dorian-vamp": {
    shape: "vamp",
    bassMotion: "minor tonic rocking to major IV",
    extraGenres: ["afrobeat"],
  },
  "edm-minor-loop": { shape: "loop", bassMotion: "minor loop descending by third, then rising" },
  "jazz-turnaround": { shape: "loop", bassMotion: "descending by fifth back to the top" },
  "plagal-amen": { shape: "cadence", bassMotion: "subdominant settling to tonic" },
};

const BASE_PROGRESSIONS: readonly HarmonyProgression[] = PROGRESSIONS.map((p) => {
  const reading = BASE_READINGS[p.id] ?? {
    shape: "loop" as ProgressionShape,
    bassMotion: "root motion as written",
  };
  return {
    id: p.id,
    name: p.name,
    roman: p.roman,
    scaleId: p.scaleId,
    shape: reading.shape,
    bassMotion: reading.bassMotion,
    tradition: p.tradition,
    era: p.era,
    genreTags: [...p.genreTags, ...(reading.extraGenres ?? [])],
    description: p.description,
    provenance: p.provenance,
  };
});

/**
 * Extended catalogue. Every row is a pattern many writers share,
 * described by the traditions and eras that use it; a row is a
 * vocabulary entry, not a recommendation. Roman numerals use the
 * music.ts parser, so every row realizes in any tonic.
 */
const EXTENDED_PROGRESSIONS: readonly HarmonyProgression[] = [
  progression({
    id: "classical-cadence",
    name: "ii–V–I (triads)",
    roman: ["ii", "V", "I"],
    scaleId: "major",
    shape: "cadence",
    bassMotion: "descending by fifth twice",
    tradition: "common-practice functional harmony",
    era: "Baroque to Romantic; still taught",
    genreTags: ["classical", "theatre", "pop"],
    description:
      "The triadic form of the central common-practice cadence; seventh chords are optional color here, unlike in jazz practice.",
  }),
  progression({
    id: "deceptive-cadence",
    name: "V–vi (deceptive motion)",
    roman: ["V", "vi"],
    scaleId: "major",
    shape: "cadence",
    bassMotion: "dominant rising by step instead of falling a fifth",
    tradition: "common-practice functional harmony",
    era: "Baroque to present",
    genreTags: ["classical", "pop", "theatre"],
    description:
      "The dominant sidesteps to the submediant; phrases extend past the expected close. A named move in this school, not a failed cadence.",
  }),
  progression({
    id: "descending-fifths-sequence",
    name: "i–iv–VII–III–VI–iidim–V–i (descending fifths)",
    roman: ["i", "iv", "VII", "III", "VI", "iidim", "V", "i"],
    scaleId: "natural-minor",
    shape: "sequence",
    bassMotion: "root descending by fifth at every step",
    tradition: "Baroque sequence practice",
    era: "Baroque; reused ever since",
    genreTags: ["classical", "metal", "film"],
    description:
      "A full descending-fifth chain around the minor key; the engine under a large share of Baroque harmony and its later quotations.",
  }),
  progression({
    id: "neapolitan-cadence",
    name: "bII–V–i (Neapolitan motion)",
    roman: ["bII", "V", "i"],
    scaleId: "natural-minor",
    shape: "cadence",
    bassMotion: "flattened supertonic falling a diminished third to the dominant",
    tradition: "common-practice chromatic harmony",
    era: "Classical and Romantic",
    genreTags: ["classical", "metal", "film"],
    description:
      "A major triad built on the flattened second degree leans into the dominant; a signature darkening move of the Classical/Romantic school.",
  }),
  progression({
    id: "chromatic-mediant-epic",
    name: "I–bVI–bIII–bVII (chromatic-mediant loop)",
    roman: ["I", "bVI", "bIII", "bVII"],
    scaleId: "major",
    shape: "loop",
    bassMotion: "roots moving by third and fourth through borrowed major triads",
    tradition: "Romantic chromatic harmony, reused in film scoring",
    era: "19th century; film era to present",
    genreTags: ["film", "classical", "rock"],
    description:
      "Major triads a third apart with no dominant function; the neo-Riemannian lens describes this motion by common tones instead of key.",
  }),
  progression({
    id: "impressionist-planing",
    name: "I–II–III (parallel triad planing)",
    roman: ["I", "II", "III"],
    scaleId: "major",
    shape: "sequence",
    bassMotion: "whole-step root ascent, chord shape held constant",
    tradition: "impressionist / planing practice",
    era: "late 19th to early 20th century; jazz and film after",
    genreTags: ["classical", "film", "jazz"],
    description:
      "Triads slid in parallel as color blocks; the parallel motion species counterpoint sets aside is the entire point here.",
  }),
  progression({
    id: "modal-final-approach",
    name: "VII–i (modal final approach)",
    roman: ["VII", "i"],
    scaleId: "natural-minor",
    shape: "cadence",
    bassMotion: "whole-step rise into the final",
    tradition: "medieval modal practice and folk revival",
    era: "medieval; folk practice to present",
    genreTags: ["folk", "classical", "metal"],
    description:
      "A close by step from below with no leading tone; modal and folk traditions hear finality here without dominant pull.",
  }),
  progression({
    id: "mixolydian-rock",
    name: "I–bVII–IV (Mixolydian loop)",
    roman: ["I", "bVII", "IV"],
    scaleId: "major",
    shape: "loop",
    bassMotion: "tonic down a step, then up a fourth",
    tradition: "Mixolydian rock / folk / reggae practice",
    era: "1960s to present",
    genreTags: ["rock", "folk", "reggae", "country"],
    description:
      "Major tonic with a flattened seventh degree in chord form; the loop keeps moving without a dominant cadence.",
  }),
  progression({
    id: "lydian-film",
    name: "I–II (Lydian float)",
    roman: ["I", "II"],
    scaleId: "major",
    shape: "vamp",
    bassMotion: "whole-step rock between two major triads",
    tradition: "Lydian film and jazz color practice",
    era: "20th century to present",
    genreTags: ["film", "jazz", "pop"],
    description:
      "Two major triads a step apart; the raised fourth of the Lydian collection heard as harmony, often left unresolved on purpose.",
  }),
  progression({
    id: "phrygian-riff",
    name: "i–bII–i (Phrygian riff)",
    roman: ["i", "bII", "i"],
    scaleId: "natural-minor",
    shape: "vamp",
    bassMotion: "semitone rock above the tonic",
    tradition: "Phrygian metal / flamenco-adjacent practice",
    era: "centuries of practice; metal era to present",
    genreTags: ["metal", "flamenco", "film"],
    description:
      "The flattened second degree pressed against the tonic; a riff cell in metal and a color with much older roots around the Mediterranean.",
  }),
  progression({
    id: "tritone-substitution",
    name: "ii7–bII7–Imaj7 (tritone substitution)",
    roman: ["ii7", "bII7", "Imaj7"],
    scaleId: "major",
    shape: "cadence",
    bassMotion: "chromatic semitone slide into the tonic",
    tradition: "jazz substitution practice",
    era: "bebop to present",
    genreTags: ["jazz", "rnb", "bossa"],
    description:
      "The dominant is replaced by the dominant seventh a tritone away, sharing its guide tones; the bass slides down by semitone instead of falling a fifth.",
  }),
  progression({
    id: "backdoor-cadence",
    name: "iv7–bVII7–I (backdoor motion)",
    roman: ["iv7", "bVII7", "I"],
    scaleId: "major",
    shape: "cadence",
    bassMotion: "borrowed minor subdominant rising a fourth, then a step",
    tradition: "jazz / soul backdoor practice",
    era: "mid 20th century to present",
    genreTags: ["jazz", "soul", "rnb", "gospel"],
    description:
      "Arrival at the tonic from the flattened seventh side; a sidestep close common in standards and soul writing.",
  }),
  progression({
    id: "coltrane-cycle",
    name: "Imaj7–bIII7–bVImaj7–VII7–IIImaj7–V7 (major-third cycle)",
    roman: ["Imaj7", "bIII7", "bVImaj7", "VII7", "IIImaj7", "V7"],
    scaleId: "major",
    shape: "sequence",
    bassMotion: "tonic areas a major third apart, each approached by its dominant",
    tradition: "Coltrane-changes practice",
    era: "late 1950s to present",
    genreTags: ["jazz"],
    description:
      "The octave divided into three major-third tonic areas, cycled with dominant approaches; a named pattern of modern jazz practice.",
  }),
  progression({
    id: "common-tone-diminished",
    name: "I–#idim7–ii–V (common-tone diminished)",
    roman: ["I", "#idim7", "ii", "V"],
    scaleId: "major",
    shape: "sequence",
    bassMotion: "chromatic root ascent by semitone, then by step",
    tradition: "common-practice and jazz diminished practice",
    era: "19th century to present",
    genreTags: ["classical", "jazz", "theatre"],
    description:
      "A diminished seventh sharing the tonic pitch decorates the move toward the supertonic; chromatic bass ascent is the audible thread.",
  }),
  progression({
    id: "tin-pan-bossa-turnaround",
    name: "I–VI7–ii7–V7 (secondary-dominant turnaround)",
    roman: ["I", "VI7", "ii7", "V7"],
    scaleId: "major",
    shape: "loop",
    bassMotion: "descending by fifth through a secondary dominant",
    tradition: "Tin Pan Alley / bossa nova / samba practice",
    era: "early 20th century to present",
    genreTags: ["jazz", "theatre", "bossa", "latin", "pop"],
    description:
      "The turnaround with the submediant turned dominant; a shared loop across standards, bossa, and pop writing.",
  }),
  progression({
    id: "minor-blues",
    name: "i7–iv7–V7 (minor blues cell)",
    roman: ["i7", "iv7", "V7"],
    scaleId: "natural-minor",
    shape: "loop",
    bassMotion: "minor tonic, minor subdominant, major dominant",
    tradition: "minor-blues practice",
    era: "20th century to present",
    genreTags: ["blues", "jazz", "rock"],
    description:
      "The minor-key blues cell; the major dominant against minor tonic is the characteristic tension of this tradition.",
  }),
  progression({
    id: "gospel-minor-plagal",
    name: "IV–iv–I (minor plagal)",
    roman: ["IV", "iv", "I"],
    scaleId: "major",
    shape: "cadence",
    bassMotion: "subdominant darkening in place, then settling",
    tradition: "gospel / soul / hymn practice",
    era: "20th century to present",
    genreTags: ["gospel", "soul", "rnb", "folk"],
    description:
      "The amen motion with the subdominant borrowed from minor; the flattened sixth degree slides down to the fifth of the tonic chord.",
  }),
  progression({
    id: "gospel-climb",
    name: "I–iii–IV–V (gospel climb)",
    roman: ["I", "iii", "IV", "V"],
    scaleId: "major",
    shape: "sequence",
    bassMotion: "stepwise root ascent",
    tradition: "gospel / soul practice",
    era: "20th century to present",
    genreTags: ["gospel", "soul", "pop", "country"],
    description:
      "Roots climbing by step under a building vocal; repetition at higher intensity is the arrangement idea.",
  }),
  progression({
    id: "neo-soul-loop",
    name: "ii7–V7–Imaj7–vi7 (seventh-chord loop)",
    roman: ["ii7", "V7", "Imaj7", "vi7"],
    scaleId: "major",
    shape: "loop",
    bassMotion: "descending fifths that loop instead of closing",
    tradition: "neo-soul / lo-fi / R&B loop practice",
    era: "1990s to present",
    genreTags: ["rnb", "soul", "lofi", "jazz", "rap"],
    description:
      "The jazz cadence opened into a cycle; seventh chords throughout are the home sound, not added tension.",
  }),
  progression({
    id: "royal-road",
    name: "IVmaj7–V7–iii7–vi7 (royal-road loop)",
    roman: ["IVmaj7", "V7", "iii7", "vi7"],
    scaleId: "major",
    shape: "loop",
    bassMotion: "step up, third down, fourth down, cycling",
    tradition: "Japanese pop / city-pop loop practice",
    era: "1980s to present",
    genreTags: ["pop", "rnb", "lofi"],
    description:
      "A four-chord loop named in Japanese pop practice (the royal road progression); seventh color throughout, no final cadence inside the loop.",
  }),
  progression({
    id: "country-climb",
    name: "I–ii–IV–V (Nashville climb)",
    roman: ["I", "ii", "IV", "V"],
    scaleId: "major",
    shape: "sequence",
    bassMotion: "stepwise ascent to the dominant",
    tradition: "country / folk practice (Nashville number reading)",
    era: "20th century to present",
    genreTags: ["country", "folk", "pop"],
    description:
      "A verse-to-chorus lift by climbing roots; session players read it in numbers so it transposes on the spot.",
  }),
  progression({
    id: "punk-loop",
    name: "I–IV–V–IV (punk loop)",
    roman: ["I", "IV", "V", "IV"],
    scaleId: "major",
    shape: "loop",
    bassMotion: "tonic, subdominant, dominant, back to subdominant",
    tradition: "punk / garage rock practice",
    era: "1970s to present",
    genreTags: ["punk", "rock"],
    description:
      "Three power-chord roots cycled fast; parallel root-fifth motion is the idiomatic sound of this tradition.",
  }),
  progression({
    id: "trap-minor-loop",
    name: "i–VI–iv–V (dark minor loop)",
    roman: ["i", "VI", "iv", "V"],
    scaleId: "natural-minor",
    shape: "loop",
    bassMotion: "minor tonic falling a third, then rising to the dominant",
    tradition: "trap / dark pop loop practice",
    era: "2010s to present",
    genreTags: ["rap", "pop", "edm"],
    description:
      "A minor loop with a major dominant at the seam, so each cycle lands with a pull back to the tonic.",
  }),
  progression({
    id: "festival-lift",
    name: "VI–VII–i (festival lift)",
    roman: ["VI", "VII", "i"],
    scaleId: "natural-minor",
    shape: "cadence",
    bassMotion: "stepwise root ascent into the minor tonic",
    tradition: "EDM / festival pop practice",
    era: "2010s to present",
    genreTags: ["edm", "pop"],
    description:
      "Two major triads climbing by step into the minor tonic; a build-section arrival shape in dance-pop writing.",
  }),
  progression({
    id: "minor-tango",
    name: "i–iv–V–i (minor tango cell)",
    roman: ["i", "iv", "V", "i"],
    scaleId: "natural-minor",
    shape: "loop",
    bassMotion: "tonic, subdominant, dominant, tonic in minor",
    tradition: "tango / Latin minor practice",
    era: "early 20th century to present",
    genreTags: ["latin", "tango", "classical"],
    description:
      "The minor-key cadence cell under tango phrasing; the major dominant gives each cycle its snap back home.",
  }),

  /* Wave 11 expansion: twenty more shared patterns, widening the
   * catalogue across dance grounds, jazz forms, and loop traditions
   * the first extension did not name. Same rules: descriptive rows,
   * tradition and era labeled, no ranking. */
  progression({
    id: "rhythm-changes-a-section",
    name: "Imaj7–vi7–ii7–V7–iii7–VI7–ii7–V7 (rhythm-changes A section)",
    roman: ["Imaj7", "vi7", "ii7", "V7", "iii7", "VI7", "ii7", "V7"],
    scaleId: "major",
    shape: "form",
    bassMotion: "descending fifths in two four-chord groups",
    tradition: "jazz standard / contrafact practice",
    era: "1930s to present",
    genreTags: ["jazz", "theatre"],
    description:
      "The A-section harmony of the rhythm-changes family: a turnaround stated, then restated from the mediant through a secondary dominant, ready to cycle or bridge.",
  }),
  progression({
    id: "minor-two-five-one",
    name: "iim7b5–V7–i (minor ii–V–i)",
    roman: ["iim7b5", "V7", "i"],
    scaleId: "natural-minor",
    shape: "cadence",
    bassMotion: "descending by fifth twice, half-diminished color first",
    tradition: "jazz minor-key cadence practice",
    era: "bebop to present",
    genreTags: ["jazz", "rnb"],
    description:
      "The minor-key form of the central jazz cadence; the half-diminished supertonic is the characteristic color before the major dominant.",
  }),
  progression({
    id: "dominant-chain",
    name: "III7–VI7–II7–V7–I (dominant chain)",
    roman: ["III7", "VI7", "II7", "V7", "I"],
    scaleId: "major",
    shape: "sequence",
    bassMotion: "root descending by fifth at every step, dominant quality throughout",
    tradition: "ragtime / early jazz secondary-dominant practice",
    era: "1890s to present",
    genreTags: ["ragtime", "jazz", "theatre"],
    description:
      "A chain of applied dominants, each chord tonicizing the next; the engine of ragtime strains and a lasting turnaround device.",
  }),
  progression({
    id: "picardy-close",
    name: "i–V–I (Picardy close)",
    roman: ["i", "V", "I"],
    scaleId: "natural-minor",
    shape: "cadence",
    bassMotion: "dominant falling a fifth to a major tonic",
    tradition: "Baroque minor-key closing practice",
    era: "Baroque; choral practice after",
    genreTags: ["classical", "hymn"],
    description:
      "A minor-key piece closing on the major tonic, the raised third a convention of the period rather than a change of key.",
  }),
  progression({
    id: "passamezzo-moderno",
    name: "I–IV–I–V–I–IV–V–I (passamezzo moderno)",
    roman: ["I", "IV", "I", "V", "I", "IV", "V", "I"],
    scaleId: "major",
    shape: "form",
    bassMotion: "tonic rocking to subdominant and dominant over a dance ground",
    tradition: "Renaissance dance-ground practice",
    era: "16th century; folk reuse after",
    genreTags: ["classical", "folk"],
    description:
      "A major-key dance ground of the Renaissance, built to carry variations; the same three triads later folk and country practice keeps cycling.",
  }),
  progression({
    id: "folia-ground",
    name: "i–V–i–VII–III–VII–i–V–i (la folia ground)",
    roman: ["i", "V", "i", "VII", "III", "VII", "i", "V", "i"],
    scaleId: "natural-minor",
    shape: "form",
    bassMotion: "minor tonic and dominant framing a stepwise descent to the relative major",
    tradition: "Baroque ground-bass / folia practice",
    era: "17th century to present",
    genreTags: ["classical", "flamenco", "folk"],
    description:
      "The folia chord ground, varied by generations of composers; a fixed harmonic frame under free melodic invention.",
  }),
  progression({
    id: "jazz-blues-form",
    name: "I7–IV7–I7–I7–IV7–IV7–I7–VI7–ii7–V7–I7–V7 (jazz blues)",
    roman: ["I7", "IV7", "I7", "I7", "IV7", "IV7", "I7", "VI7", "ii7", "V7", "I7", "V7"],
    scaleId: "major",
    shape: "form",
    bassMotion: "blues areas with a descending-fifth turnaround in the last bars",
    tradition: "jazz-blues practice",
    era: "1940s to present",
    genreTags: ["blues", "jazz"],
    description:
      "The twelve-bar blues with a quick change to the subdominant and a ii–V turnaround folded into the final phrase.",
  }),
  progression({
    id: "gospel-three-six-two-five",
    name: "iii7–VI7–ii7–V7–Imaj7 (gospel 3–6–2–5–1)",
    roman: ["iii7", "VI7", "ii7", "V7", "Imaj7"],
    scaleId: "major",
    shape: "cadence",
    bassMotion: "descending fifths from the mediant home",
    tradition: "gospel / soul cadence practice",
    era: "20th century to present",
    genreTags: ["gospel", "soul", "rnb"],
    description:
      "A long descending-fifth approach to the tonic, stretched over a vocal arrival; the secondary dominant on VI is the lift in the middle.",
  }),
  progression({
    id: "soul-ballad-loop",
    name: "Imaj7–iii7–vi7–IVmaj7 (soul ballad loop)",
    roman: ["Imaj7", "iii7", "vi7", "IVmaj7"],
    scaleId: "major",
    shape: "loop",
    bassMotion: "root rising by third, then by fourth, settling on the subdominant",
    tradition: "soul / R&B ballad loop practice",
    era: "1970s to present",
    genreTags: ["soul", "rnb", "pop"],
    description:
      "Seventh-chord loop that rests on IVmaj7 at the seam instead of cadencing, so the cycle breathes rather than closes.",
  }),
  progression({
    id: "bossa-lift",
    name: "ii7–V7–Imaj7–IVmaj7 (bossa lift)",
    roman: ["ii7", "V7", "Imaj7", "IVmaj7"],
    scaleId: "major",
    shape: "loop",
    bassMotion: "descending fifths into the tonic, then a step of color to IVmaj7",
    tradition: "bossa nova / samba-jazz practice",
    era: "1950s to present",
    genreTags: ["bossa", "latin", "jazz"],
    description:
      "The bossa cadence opened into a loop by the major-seventh subdominant; gentle harmonic rhythm under syncopated guitar patterns.",
  }),
  progression({
    id: "son-montuno-vamp",
    name: "i7–V7 (son montuno vamp)",
    roman: ["i7", "V7"],
    scaleId: "natural-minor",
    shape: "vamp",
    bassMotion: "minor tonic rocking to its major dominant",
    tradition: "Afro-Cuban son / salsa montuno practice",
    era: "20th century to present",
    genreTags: ["latin", "salsa", "jazz"],
    description:
      "A two-chord minor vamp built for montuno piano figures and call-and-response; repetition and rhythm carry the form.",
  }),
  progression({
    id: "dub-minor-loop",
    name: "i–VII–VI–VII (dub minor loop)",
    roman: ["i", "VII", "VI", "VII"],
    scaleId: "natural-minor",
    shape: "loop",
    bassMotion: "stepwise descent in minor, rising back instead of cadencing",
    tradition: "reggae / dub loop practice",
    era: "1970s to present",
    genreTags: ["reggae", "dub"],
    description:
      "The Andalusian descent with the dominant left out; the loop floats over bass and echo rather than driving to a close.",
  }),
  progression({
    id: "afrobeat-dorian-vamp",
    name: "i7–IV7 (afrobeat Dorian vamp)",
    roman: ["i7", "IV7"],
    scaleId: "dorian",
    shape: "vamp",
    bassMotion: "minor seventh tonic rocking a fourth up to a dominant seventh",
    tradition: "afrobeat / funk vamp practice",
    era: "1970s to present",
    genreTags: ["afrobeat", "funk"],
    description:
      "The Dorian two-chord vamp in seventh-chord dress, held for long stretches while interlocking parts accumulate over it.",
  }),
  progression({
    id: "deep-house-minor-vamp",
    name: "i9–iv9 (deep house minor vamp)",
    roman: ["i9", "iv9"],
    scaleId: "natural-minor",
    shape: "vamp",
    bassMotion: "minor ninth chords a fourth apart, shape held constant",
    tradition: "deep house / garage chord-stab practice",
    era: "1990s to present",
    genreTags: ["house", "edm"],
    description:
      "Two minor-ninth stabs planed a fourth apart; the ninth color is the home sound, looped under a four-on-the-floor grid.",
  }),
  progression({
    id: "drill-semitone-loop",
    name: "i–bII–i–VII (drill semitone loop)",
    roman: ["i", "bII", "i", "VII"],
    scaleId: "natural-minor",
    shape: "loop",
    bassMotion: "semitone press above the tonic, then a step below it",
    tradition: "drill / dark rap loop practice",
    era: "2010s to present",
    genreTags: ["drill", "rap"],
    description:
      "A minor loop leaning on the flattened second degree for its menace, resolving by step from below at the seam.",
  }),
  progression({
    id: "boom-bap-loop",
    name: "i7–iv7–i7–V7 (boom-bap minor loop)",
    roman: ["i7", "iv7", "i7", "V7"],
    scaleId: "natural-minor",
    shape: "loop",
    bassMotion: "minor tonic and subdominant rocking, major dominant at the seam",
    tradition: "boom-bap / sample-loop rap practice",
    era: "1990s to present",
    genreTags: ["rap", "lofi", "jazz"],
    description:
      "A sampled-jazz minor loop shape: seventh chords throughout, the dominant at the end pulling each cycle back to the top.",
  }),
  progression({
    id: "celtic-mixolydian-vamp",
    name: "I–bVII–I–bVII (Celtic Mixolydian vamp)",
    roman: ["I", "bVII", "I", "bVII"],
    scaleId: "major",
    shape: "vamp",
    bassMotion: "whole-step rock below the major tonic",
    tradition: "Celtic folk / folk-rock modal practice",
    era: "traditional; folk revival to present",
    genreTags: ["celtic", "folk", "rock"],
    description:
      "Major tonic against its flattened seventh degree, the Mixolydian color of many dance tunes, vamped under a repeating melody.",
  }),
  progression({
    id: "freygish-cell",
    name: "i–bII–V–i (freygish cell)",
    roman: ["i", "bII", "V", "i"],
    scaleId: "natural-minor",
    shape: "loop",
    bassMotion: "flattened second degree falling to the dominant, then home",
    tradition: "klezmer freygish (ahava raba) practice",
    era: "centuries of practice; revival to present",
    genreTags: ["klezmer", "folk"],
    description:
      "A chord cell under the freygish melodic mode; the mode itself lives in melody and ornament, and this loop is only its harmonic shadow.",
  }),
  progression({
    id: "country-one-four-six-five",
    name: "I–IV–vi–V (country 1–4–6–5)",
    roman: ["I", "IV", "vi", "V"],
    scaleId: "major",
    shape: "loop",
    bassMotion: "tonic to subdominant, down to the submediant, up to the dominant",
    tradition: "country / pop number-system loop practice",
    era: "20th century to present",
    genreTags: ["country", "pop", "folk"],
    description:
      "The four-chord loop read in Nashville numbers as 1–4–6–5; the minor chord arrives third, darkening the second half of the cycle.",
  }),
  progression({
    id: "synthwave-ascent",
    name: "i–iv–VI–VII (synthwave ascent)",
    roman: ["i", "iv", "VI", "VII"],
    scaleId: "natural-minor",
    shape: "loop",
    bassMotion: "minor tonic and subdominant rising through two major triads",
    tradition: "synthwave / retrowave loop practice",
    era: "2010s to present",
    genreTags: ["synthwave", "edm", "pop"],
    description:
      "A minor loop that climbs out through VI and VII at the seam, the rising second half carrying the retro-arcade lift.",
  }),
];

/** The full descriptive catalogue: music.ts rows plus the extension. */
export const HARMONY_PROGRESSIONS: readonly HarmonyProgression[] = [
  ...BASE_PROGRESSIONS,
  ...EXTENDED_PROGRESSIONS,
];

export function getHarmonyProgression(id: string): HarmonyProgression | null {
  return HARMONY_PROGRESSIONS.find((p) => p.id === id) ?? null;
}

/** Catalogue rows tagged with a genre (case-insensitive exact tag). */
export function progressionsByGenre(genre: string): HarmonyProgression[] {
  const tag = genre.trim().toLowerCase();
  if (!tag) return [];
  return HARMONY_PROGRESSIONS.filter((p) =>
    p.genreTags.some((t) => t.toLowerCase() === tag),
  );
}

/** Catalogue rows whose era text mentions the query (substring). */
export function progressionsByEra(eraQuery: string): HarmonyProgression[] {
  const q = eraQuery.trim().toLowerCase();
  if (!q) return [];
  return HARMONY_PROGRESSIONS.filter((p) => p.era.toLowerCase().includes(q));
}

/** Every genre tag in the catalogue, sorted, for pickers. */
export function progressionGenres(): string[] {
  return [...new Set(HARMONY_PROGRESSIONS.flatMap((p) => p.genreTags))].sort();
}

/**
 * Realize a catalogue pattern on a tonic. The tonic is the tonic of
 * the pattern's scale: realizeHarmonyProgression("andalusian", "A")
 * gives Am–G–F–E. Returns null for an unknown id or tonic.
 */
export function realizeHarmonyProgression(
  progressionId: string,
  tonic: string,
): Chord[] | null {
  const def = getHarmonyProgression(progressionId);
  if (!def) return null;
  const chords: Chord[] = [];
  for (const roman of def.roman) {
    const chord = realizeRoman(roman, tonic, def.scaleId);
    if (!chord) return null;
    chords.push(chord);
  }
  return chords;
}

/* ---------------- function and cadence readings -------------------- */

export type RomanFunction =
  | "tonic"
  | "tonic-family"
  | "subdominant"
  | "dominant"
  | "borrowed-color"
  | "unread";

export interface RomanFunctionReading {
  roman: string;
  function: RomanFunction;
  /** The school that hears function this way. Always named. */
  tradition: string;
  note: string;
}

const FUNCTIONAL_TRADITION = "functional harmony (Rameau/Riemann lineage)";

/**
 * Tonic/subdominant/dominant reading of one roman numeral, labeled
 * as the functional school's hearing. Modal, loop, and drone
 * traditions describe the same chords without these functions.
 */
export function functionOfRoman(romanText: string): RomanFunctionReading {
  const parsed = parseRomanNumeral(romanText);
  if (!parsed) {
    return {
      roman: romanText,
      function: "unread",
      tradition: FUNCTIONAL_TRADITION,
      note: `"${romanText}" is not a roman numeral this reader parses; no function is guessed.`,
    };
  }
  if (parsed.alteration !== 0) {
    return {
      roman: romanText,
      function: "borrowed-color",
      tradition: FUNCTIONAL_TRADITION,
      note: `${romanText} sits outside the plain scale degrees; functional reading names this borrowed or chromatic color.`,
    };
  }
  const byDegree: Record<number, { fn: RomanFunction; note: string }> = {
    1: { fn: "tonic", note: "the home chord in functional hearing" },
    2: { fn: "subdominant", note: "pre-dominant area in functional hearing" },
    3: { fn: "tonic-family", note: "shares two tones with the tonic; a tonic prolongation in functional hearing" },
    4: { fn: "subdominant", note: "the subdominant pole in functional hearing" },
    5: { fn: "dominant", note: "the dominant pole; functional hearing expects tonic motion after it" },
    6: { fn: "tonic-family", note: "shares two tones with the tonic; also the deceptive-motion landing" },
    7: { fn: "dominant", note: "dominant family through the leading tone in functional hearing" },
  };
  const reading = byDegree[parsed.degree];
  return {
    roman: romanText,
    function: reading.fn,
    tradition: FUNCTIONAL_TRADITION,
    note: `${romanText}: ${reading.note}.`,
  };
}

export type CadenceKind =
  | "authentic"
  | "plagal"
  | "deceptive"
  | "half"
  | "phrygian-half"
  | "modal-step"
  | "none-read";

export interface CadenceReading {
  kind: CadenceKind;
  /** Last two roman numerals the reading is based on, when readable. */
  pair: readonly [string, string] | null;
  tradition: string;
  note: string;
}

/**
 * Name the closing motion of a chord sequence in a stated key.
 * Without a tonic nothing is guessed: the caller supplies the key,
 * because cadence names are hearings inside a key, not properties
 * of two chords alone.
 */
export function detectCadence(
  chordSymbols: readonly string[],
  tonic: string,
  scaleId = "major",
): CadenceReading {
  const none = (note: string): CadenceReading => ({
    kind: "none-read",
    pair: null,
    tradition: FUNCTIONAL_TRADITION,
    note,
  });
  if (chordSymbols.length < 2) {
    return none("A cadence reading needs at least two chords; none is guessed from one.");
  }
  const lastTwo = chordSymbols.slice(-2);
  const romans = lastTwo.map((s) => romanForChord(s, tonic, scaleId));
  if (romans.some((r) => r === null)) {
    return none(
      `The closing chords (${lastTwo.join(" → ")}) do not read as roman numerals in ${tonic} ${scaleId}; no cadence name is guessed.`,
    );
  }
  const pair = [romans[0] as string, romans[1] as string] as const;
  const bases = pair.map(romanBase);
  const read = (kind: CadenceKind, note: string): CadenceReading => ({
    kind,
    pair,
    tradition: FUNCTIONAL_TRADITION,
    note,
  });
  const [from, to] = bases;
  if (from === "V" && (to === "I" || to === "i")) {
    return read("authentic", `${pair[0]} → ${pair[1]}: dominant to tonic, the authentic close in functional hearing.`);
  }
  if (from === "IV" && to === "I") {
    return read("plagal", `${pair[0]} → ${pair[1]}: subdominant to tonic, the plagal (amen) close.`);
  }
  if (from === "iv" && to === "I") {
    return read("plagal", `${pair[0]} → ${pair[1]}: minor subdominant to tonic, the minor-plagal close of gospel/soul practice.`);
  }
  if (from === "V" && (to === "vi" || to === "VI")) {
    return read("deceptive", `${pair[0]} → ${pair[1]}: the dominant sidesteps to the submediant instead of the tonic; phrases usually continue.`);
  }
  if (to === "V" && from === "iv") {
    return read("phrygian-half", `${pair[0]} → ${pair[1]}: minor subdominant to dominant, the Phrygian half-close shape of Baroque minor practice.`);
  }
  if (to === "V") {
    return read("half", `${pair[0]} → ${pair[1]}: the phrase rests on the dominant; functional hearing calls this a half close.`);
  }
  if (from === "VII" && to === "i") {
    return read("modal-step", `${pair[0]} → ${pair[1]}: a whole-step rise into the minor final, the modal close folk and medieval practice hear as final.`);
  }
  return {
    kind: "none-read",
    pair,
    tradition: FUNCTIONAL_TRADITION,
    note: `${pair[0]} → ${pair[1]} is not one of the named cadence shapes in functional hearing; loop and modal traditions may hear the same motion as home ground.`,
  };
}

/* ---------------- descriptive sequence matching -------------------- */

/** Broad quality class so I7 matches I and ii7 matches ii in patterns. */
export type ChordQualityClass =
  | "major"
  | "minor"
  | "diminished"
  | "half-diminished"
  | "augmented"
  | "suspended"
  | "power"
  | "other";

export function chordQualityClass(chord: Chord): ChordQualityClass {
  const id = chord.quality.id;
  if (["major", "dominant7", "major7", "major6", "add9", "dominant9", "major9", "dominant11", "dominant13", "dominant7flat9", "dominant7sharp5"].includes(id)) return "major";
  if (["minor", "minor7", "minor9", "minor11", "minor6", "minor-major7"].includes(id)) return "minor";
  if (id === "diminished" || id === "diminished7") return "diminished";
  if (id === "half-diminished7") return "half-diminished";
  if (id === "augmented") return "augmented";
  if (id === "sus2" || id === "sus4") return "suspended";
  if (id === "power") return "power";
  return "other";
}

export interface ProgressionMatch {
  progressionId: string;
  name: string;
  tradition: string;
  era: string;
  genreTags: readonly string[];
  shape: ProgressionShape;
  /** Rotation of the pattern the sequence starts on (0 = as written). */
  rotation: number;
  /** "full" = the sequence covers the whole pattern (repeats count);
   *  "partial" = it matches a contiguous stretch of the pattern. */
  coverage: "full" | "partial";
  description: string;
}

export interface ProgressionDescription {
  chords: readonly string[];
  /** Roman numerals when a tonic was supplied and every chord read;
   *  null otherwise — a key is never guessed silently. */
  romans: readonly string[] | null;
  /** Root motion between consecutive chords, in semitones (signed,
   *  smallest direction), e.g. C→G is -5 (down a fourth) or +7. */
  rootMotionSemitones: readonly number[];
  /** Pitch classes shared by each adjacent pair (common tones). */
  commonTones: readonly number[];
  /** Every catalogue pattern the sequence matches, full coverage
   *  first. Several traditions can match the same chords; all are
   *  listed, none is declared the winner. */
  matches: readonly ProgressionMatch[];
  cadence: CadenceReading | null;
  notes: readonly string[];
}

interface PatternStep {
  /** Root interval from the pattern's first root, semitones mod 12. */
  rootFromStart: number;
  qualityClass: ChordQualityClass;
}

function patternSteps(def: HarmonyProgression): PatternStep[] | null {
  const tonic = def.scaleId === "natural-minor" ? "A" : def.scaleId === "dorian" ? "D" : "C";
  const chords = realizeHarmonyProgression(def.id, tonic);
  if (!chords || chords.length === 0) return null;
  const start = chords[0].rootPc;
  return chords.map((chord) => ({
    rootFromStart: mod12(chord.rootPc - start),
    qualityClass: chordQualityClass(chord),
  }));
}

/**
 * Describe a chord sequence against the catalogue. Matching is by
 * transposition-invariant root motion plus broad quality class, so
 * it works with no key supplied; supplying a tonic adds roman
 * numerals and a cadence reading. Loops match from any rotation and
 * across repetitions.
 */
export function describeProgression(
  chordSymbols: readonly string[],
  options: { tonic?: string; scaleId?: string } = {},
): ProgressionDescription {
  const notes: string[] = [];
  const chords: Chord[] = [];
  const symbols: string[] = [];
  for (const symbol of chordSymbols) {
    const chord = parseChordSymbol(symbol);
    if (!chord) {
      notes.push(`"${symbol}" is not a chord symbol this reader parses; it is left out of the description.`);
    } else {
      chords.push(chord);
      symbols.push(symbol);
    }
  }

  const rootMotionSemitones: number[] = [];
  const commonTones: number[] = [];
  for (let i = 0; i + 1 < chords.length; i++) {
    let diff = mod12(chords[i + 1].rootPc - chords[i].rootPc);
    if (diff > 6) diff -= 12;
    rootMotionSemitones.push(diff);
    const next = new Set(chords[i + 1].pitchClasses);
    commonTones.push(
      [...new Set(chords[i].pitchClasses)].filter((pc) => next.has(pc)).length,
    );
  }

  let romans: string[] | null = null;
  let cadence: CadenceReading | null = null;
  if (options.tonic) {
    const scaleId = options.scaleId ?? "major";
    const read = symbols.map((s) => romanForChord(s, options.tonic as string, scaleId));
    if (read.every((r) => r !== null) && read.length > 0) {
      romans = read as string[];
    } else if (symbols.length > 0) {
      notes.push(
        `Some chords do not read as roman numerals in ${options.tonic} ${scaleId}; roman numerals are left blank rather than forced.`,
      );
    }
    cadence = detectCadence(symbols, options.tonic, scaleId);
  } else if (symbols.length > 0) {
    notes.push(
      "No tonic supplied, so no roman numerals or cadence name are guessed; catalogue matching below is by root motion and chord quality, which needs no key.",
    );
  }

  const matches: ProgressionMatch[] = [];
  if (chords.length >= 2) {
    const startPc = chords[0].rootPc;
    const actual: PatternStep[] = chords.map((chord) => ({
      rootFromStart: mod12(chord.rootPc - startPc),
      qualityClass: chordQualityClass(chord),
    }));
    for (const def of HARMONY_PROGRESSIONS) {
      const steps = patternSteps(def);
      if (!steps) continue;
      for (let rotation = 0; rotation < steps.length; rotation++) {
        const base = steps[rotation].rootFromStart;
        let ok = true;
        for (let i = 0; i < actual.length; i++) {
          const step = steps[(rotation + i) % steps.length];
          if (
            mod12(step.rootFromStart - base) !== actual[i].rootFromStart ||
            step.qualityClass !== actual[i].qualityClass
          ) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        const coverage =
          actual.length >= steps.length ? "full" : "partial";
        // A two-chord sequence partially matches half the catalogue;
        // partial readings are only listed from three chords up,
        // where the shape starts to mean something.
        if (coverage === "partial" && actual.length < 3) continue;
        matches.push({
          progressionId: def.id,
          name: def.name,
          tradition: def.tradition,
          era: def.era,
          genreTags: def.genreTags,
          shape: def.shape,
          rotation,
          coverage,
          description: def.description,
        });
        break; // one rotation per pattern is enough to name it
      }
    }
    matches.sort((a, b) =>
      a.coverage === b.coverage ? 0 : a.coverage === "full" ? -1 : 1,
    );
    if (matches.length === 0) {
      notes.push(
        "No catalogue pattern matches this sequence; the catalogue is a vocabulary of shared patterns, not a boundary on what progressions exist.",
      );
    }
  } else if (symbols.length === 1) {
    notes.push("One chord carries no progression shape to describe yet.");
  }

  return {
    chords: symbols,
    romans,
    rootMotionSemitones,
    commonTones,
    matches,
    cadence,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* 2. Neo-Riemannian PLR depth                                         */
/* ------------------------------------------------------------------ */

export interface PlrTransformInfo {
  transform: PlrTransform;
  name: string;
  tradition: string;
  /** Semitones the single moving voice travels. */
  movingVoiceSemitones: number;
  commonTones: number;
  description: string;
  provenance: Provenance;
}

const PLR_TRADITION = "neo-Riemannian transformational theory";

export const PLR_TRANSFORM_INFO: readonly PlrTransformInfo[] = [
  {
    transform: "P",
    name: "Parallel",
    tradition: PLR_TRADITION,
    movingVoiceSemitones: 1,
    commonTones: 2,
    description:
      "Major to parallel minor (or back) on the same root: root and fifth stay, the third moves by semitone. C major and C minor are P neighbors.",
    provenance: ORIGINAL_PROVENANCE,
  },
  {
    transform: "L",
    name: "Leading-tone exchange",
    tradition: PLR_TRADITION,
    movingVoiceSemitones: 1,
    commonTones: 2,
    description:
      "The root of a major triad falls by semitone to become the third of a minor triad a major third up (C major to E minor), and the reverse for minor triads.",
    provenance: ORIGINAL_PROVENANCE,
  },
  {
    transform: "R",
    name: "Relative",
    tradition: PLR_TRADITION,
    movingVoiceSemitones: 2,
    commonTones: 2,
    description:
      "Major to relative minor (or back): two tones stay, one voice moves by whole tone. C major and A minor are R neighbors.",
    provenance: ORIGINAL_PROVENANCE,
  },
];

export function getPlrTransformInfo(transform: PlrTransform): PlrTransformInfo {
  return PLR_TRANSFORM_INFO.find((t) => t.transform === transform) as PlrTransformInfo;
}

/** Parse a PLR sequence like "LPR" or "L-P-R". Null when unreadable. */
export function parsePlrSequence(text: string): PlrTransform[] | null {
  const cleaned = text.replace(/[\s\-·>]/g, "").toUpperCase();
  if (cleaned.length === 0) return null;
  const out: PlrTransform[] = [];
  for (const ch of cleaned) {
    if (ch !== "P" && ch !== "L" && ch !== "R") return null;
    out.push(ch);
  }
  return out;
}

/**
 * Apply a PLR sequence (string or array) to a triad. Each transform
 * is its own inverse, so "PP" returns the starting triad; sequences
 * are read left to right. Null for an unreadable sequence string.
 */
export function applyPlrSequence(
  triad: Triad,
  sequence: string | readonly PlrTransform[],
): Triad | null {
  const steps = typeof sequence === "string" ? parsePlrSequence(sequence) : sequence;
  if (!steps) return null;
  let current: Triad = { rootPc: mod12(triad.rootPc), quality: triad.quality };
  for (const step of steps) current = applyPlr(current, step);
  return current;
}

export interface CompoundPlrTransform {
  id: string;
  name: string;
  /** PLR sequence that realizes it. */
  sequence: string;
  tradition: string;
  description: string;
  provenance: Provenance;
}

/**
 * Named compound transforms, given as the PLR sequences that realize
 * them (verified by the test suite against applyPlrSequence).
 */
export const COMPOUND_PLR_TRANSFORMS: readonly CompoundPlrTransform[] = [
  {
    id: "slide",
    name: "Slide (S)",
    sequence: "LPR",
    tradition: PLR_TRADITION,
    description:
      "C major slides to C# minor: the third stays while root and fifth rise by semitone. A film-scoring color move with no tonic involved.",
    provenance: ORIGINAL_PROVENANCE,
  },
  {
    id: "hexatonic-pole",
    name: "Hexatonic pole (H)",
    sequence: "PLP",
    tradition: PLR_TRADITION,
    description:
      "C major to A-flat minor: no common tones at all, the far pole of its hexatonic cycle. The most distant PLR relation in this school's hearing.",
    provenance: ORIGINAL_PROVENANCE,
  },
];

export interface PlrVoiceMotion {
  relation: PlrTransform | null;
  /** Pitch-class names held in common. */
  commonToneNames: readonly string[];
  /** The voice that moves, when the triads are PLR neighbors. */
  movedFrom: string | null;
  movedTo: string | null;
  /** Signed semitones of the moving voice (smallest direction). */
  movedSemitones: number | null;
  note: string;
}

/** Voice-motion reading of two triads under the PLR lens. */
export function plrVoiceMotion(a: Triad, b: Triad): PlrVoiceMotion {
  const aPcs = triadPitchClasses(a);
  const bPcs = triadPitchClasses(b);
  const common = aPcs.filter((pc) => bPcs.includes(pc));
  const relation = plrRelation(a, b);
  const aOnly = aPcs.filter((pc) => !bPcs.includes(pc));
  const bOnly = bPcs.filter((pc) => !aPcs.includes(pc));
  let movedSemitones: number | null = null;
  if (aOnly.length === 1 && bOnly.length === 1) {
    let diff = mod12(bOnly[0] - aOnly[0]);
    if (diff > 6) diff -= 12;
    movedSemitones = diff;
  }
  const note = relation
    ? `${triadName(a)} → ${triadName(b)} is an ${relation} transform (${getPlrTransformInfo(relation).name}): two common tones, one voice moving ${Math.abs(movedSemitones ?? 0)} semitone${Math.abs(movedSemitones ?? 0) === 1 ? "" : "s"}.`
    : common.length === 3
      ? `${triadName(a)} and ${triadName(b)} are the same triad pitch classes.`
      : `${triadName(a)} → ${triadName(b)} share ${common.length} common tone${common.length === 1 ? "" : "s"} and are not single P, L, or R neighbors; a PLR path between them runs through intermediate triads.`;
  return {
    relation,
    commonToneNames: common.map((pc) => pitchClassName(pc)),
    movedFrom: aOnly.length === 1 ? pitchClassName(aOnly[0]) : null,
    movedTo: bOnly.length === 1 ? pitchClassName(bOnly[0]) : null,
    movedSemitones,
    note,
  };
}

export interface PlrPath {
  /** Transform sequence; empty when the triads are identical. */
  sequence: readonly PlrTransform[];
  /** Triads visited, start and destination included. */
  triads: readonly Triad[];
  /** Triad names along the path, e.g. ["C", "Am", "A", "F#m"]. */
  names: readonly string[];
  tradition: string;
  note: string;
}

function triadKey(triad: Triad): string {
  return `${mod12(triad.rootPc)}-${triad.quality}`;
}

/**
 * Shortest PLR path between two triads (breadth-first over the 24
 * major/minor triads; Tonnetz adjacency). Every pair is reachable.
 * Ties break in P, L, R order so the result is deterministic.
 */
export function plrPath(from: Triad, to: Triad): PlrPath {
  const start: Triad = { rootPc: mod12(from.rootPc), quality: from.quality };
  const goal: Triad = { rootPc: mod12(to.rootPc), quality: to.quality };
  const visited = new Map<string, { triad: Triad; sequence: PlrTransform[] }>();
  visited.set(triadKey(start), { triad: start, sequence: [] });
  let frontier: Triad[] = [start];
  while (!visited.has(triadKey(goal)) && frontier.length > 0) {
    const next: Triad[] = [];
    for (const triad of frontier) {
      const entry = visited.get(triadKey(triad)) as { sequence: PlrTransform[] };
      for (const transform of ["P", "L", "R"] as const) {
        const moved = applyPlr(triad, transform);
        if (!visited.has(triadKey(moved))) {
          visited.set(triadKey(moved), {
            triad: moved,
            sequence: [...entry.sequence, transform],
          });
          next.push(moved);
        }
      }
    }
    frontier = next;
  }
  const found = visited.get(triadKey(goal));
  const sequence = found ? found.sequence : [];
  const triads: Triad[] = [start];
  let current = start;
  for (const step of sequence) {
    current = applyPlr(current, step);
    triads.push(current);
  }
  return {
    sequence,
    triads,
    names: triads.map((t) => triadName(t)),
    tradition: PLR_TRADITION,
    note:
      sequence.length === 0
        ? `${triadName(start)} to itself needs no transform.`
        : `${triadName(start)} → ${triadName(goal)} in ${sequence.length} PLR step${sequence.length === 1 ? "" : "s"} (${sequence.join("")}), each step holding two common tones. Other schools hear this motion by key and function instead.`,
  };
}

/**
 * The hexatonic cycle through a triad: alternating L and P steps
 * visit six triads and return. Returned starting at the given triad,
 * without repeating it at the end.
 */
export function plrHexatonicCycle(triad: Triad): Triad[] {
  const cycle: Triad[] = [{ rootPc: mod12(triad.rootPc), quality: triad.quality }];
  let current = cycle[0];
  const steps: PlrTransform[] = ["L", "P", "L", "P", "L"];
  for (const step of steps) {
    current = applyPlr(current, step);
    cycle.push(current);
  }
  return cycle;
}

export interface PlrChainStep {
  from: string;
  to: string;
  motion: PlrVoiceMotion | null;
  note: string;
}

export interface PlrChainDescription {
  steps: readonly PlrChainStep[];
  tradition: string;
  notes: readonly string[];
}

/**
 * Describe adjacent chord pairs as PLR motion. Chords that are not
 * major/minor triads (sevenths reduce to their triad; diminished,
 * augmented, and suspended chords do not) are named honestly
 * instead of forced into the triad graph.
 */
export function describePlrChain(chordSymbols: readonly string[]): PlrChainDescription {
  const notes: string[] = [];
  const steps: PlrChainStep[] = [];
  for (let i = 0; i + 1 < chordSymbols.length; i++) {
    const fromSymbol = chordSymbols[i];
    const toSymbol = chordSymbols[i + 1];
    const a = triadOfChord(fromSymbol);
    const b = triadOfChord(toSymbol);
    if (!a || !b) {
      const which = !a ? fromSymbol : toSymbol;
      steps.push({
        from: fromSymbol,
        to: toSymbol,
        motion: null,
        note: `"${which}" is not a major/minor triad, so the PLR lens has nothing to say about this step; that is a limit of the lens, not of the music.`,
      });
      continue;
    }
    const motion = plrVoiceMotion(a, b);
    steps.push({ from: fromSymbol, to: toSymbol, motion, note: motion.note });
  }
  if (chordSymbols.length < 2) {
    notes.push("A PLR chain reading needs at least two chords.");
  }
  return { steps, tradition: PLR_TRADITION, notes };
}

/* ------------------------------------------------------------------ */
/* Pitch inputs and intervals (shared by both checkers)                */
/* ------------------------------------------------------------------ */

/** A pitch as a note name with octave ("C4", "F#3", "Bb2") or MIDI. */
export type PitchInput = string | number;

export interface ParsedPitch {
  midi: number;
  pitchClass: PitchClass;
  /** Display name; MIDI inputs are spelled with sharps. */
  name: string;
  /** Diatonic index (octave*7 + letter position) when spelled. */
  diatonicIndex: number | null;
  /** True when the caller supplied spelling (note name). */
  spelled: boolean;
}

const LETTER_POSITION: Readonly<Record<string, number>> = {
  C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6,
};

/**
 * Parse a pitch input. Note names must carry an octave — "C" alone
 * has no register, and voice leading is about register, so it is
 * refused rather than placed by guess. MIDI must be an integer
 * 0..127.
 */
export function parsePitchInput(input: PitchInput): ParsedPitch | null {
  if (typeof input === "number") {
    if (!Number.isInteger(input) || input < 0 || input > 127) return null;
    return {
      midi: input,
      pitchClass: mod12(input),
      name: `${pitchClassName(input)}${Math.floor(input / 12) - 1}`,
      diatonicIndex: null,
      spelled: false,
    };
  }
  const parsed = parseNote(input);
  if (!parsed || parsed.midi === null) return null;
  const octave = Math.floor(parsed.midi / 12) - 1;
  // Diatonic index from the letter and the written octave, so B#3
  // and C4 keep their different spellings (and interval numbers).
  const writtenOctave = Number(/(-?\d)$/.exec(input.trim())?.[1] ?? octave);
  return {
    midi: parsed.midi,
    pitchClass: parsed.pitchClass,
    name: parsed.name,
    diatonicIndex: writtenOctave * 7 + LETTER_POSITION[parsed.letter],
    spelled: true,
  };
}

export type IntervalQuality =
  | "perfect"
  | "major"
  | "minor"
  | "diminished"
  | "augmented"
  | "doubly-diminished"
  | "doubly-augmented"
  | "unspelled";

export type ConsonanceClass =
  | "perfect-consonance"
  | "imperfect-consonance"
  | "dissonance";

export interface IntervalReading {
  /** Semitones from lower to upper (signed as given, may be negative
   *  when the "upper" pitch sounds below the "lower"). */
  semitones: number;
  /** Diatonic number (1 = unison, 5 = fifth, 12 = twelfth) when both
   *  pitches are spelled; null for MIDI-only input. */
  number: number | null;
  quality: IntervalQuality;
  /** e.g. "perfect fifth", "minor third", "augmented fourth". */
  name: string;
  /**
   * Two-voice consonance reading of the species tradition: unison,
   * fifth, and octave (and compounds) are perfect consonances;
   * thirds and sixths imperfect; seconds, fourths, sevenths, and
   * augmented/diminished intervals dissonant. The perfect fourth
   * counts as dissonance here because in two voices it asks for
   * resolution — other textures hear it as stable.
   */
  consonance: ConsonanceClass;
  /** Simple (within-octave) interval number 1..7, when spelled. */
  simpleNumber: number | null;
}

const NUMBER_WORDS: readonly string[] = [
  "unison", "second", "third", "fourth", "fifth", "sixth", "seventh",
  "octave", "ninth", "tenth", "eleventh", "twelfth", "thirteenth",
  "fourteenth", "fifteenth",
];

function intervalName(number: number, quality: IntervalQuality): string {
  const word = NUMBER_WORDS[number - 1] ?? `${number}th`;
  return `${quality} ${word}`;
}

/** Read the interval from one pitch to another (order as given). */
export function intervalBetween(lower: ParsedPitch, upper: ParsedPitch): IntervalReading {
  const semitones = upper.midi - lower.midi;
  const absSemis = Math.abs(semitones);
  if (lower.diatonicIndex === null || upper.diatonicIndex === null) {
    const simple = absSemis % 12;
    const bySimple: Record<number, { name: string; consonance: ConsonanceClass }> = {
      0: { name: absSemis === 0 ? "unison" : "octave (compound)", consonance: "perfect-consonance" },
      1: { name: "minor second/ninth class", consonance: "dissonance" },
      2: { name: "major second/ninth class", consonance: "dissonance" },
      3: { name: "minor third/tenth class", consonance: "imperfect-consonance" },
      4: { name: "major third/tenth class", consonance: "imperfect-consonance" },
      5: { name: "perfect fourth/eleventh class", consonance: "dissonance" },
      6: { name: "tritone class", consonance: "dissonance" },
      7: { name: "perfect fifth/twelfth class", consonance: "perfect-consonance" },
      8: { name: "minor sixth/thirteenth class", consonance: "imperfect-consonance" },
      9: { name: "major sixth/thirteenth class", consonance: "imperfect-consonance" },
      10: { name: "minor seventh class", consonance: "dissonance" },
      11: { name: "major seventh class", consonance: "dissonance" },
    };
    const reading = bySimple[simple];
    return {
      semitones,
      number: null,
      quality: "unspelled",
      name: `${reading.name} (spelling not supplied)`,
      consonance: reading.consonance,
      simpleNumber: null,
    };
  }
  const number = Math.abs(upper.diatonicIndex - lower.diatonicIndex) + 1;
  const simpleNumber = ((number - 1) % 7) + 1;
  const perfectFamily = [1, 4, 5].includes(simpleNumber);
  const baseSemis: Record<number, number> = {
    1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11,
  };
  let diff = (absSemis % 12) - baseSemis[simpleNumber];
  if (diff > 6) diff -= 12;
  if (diff < -6) diff += 12;
  let quality: IntervalQuality;
  if (perfectFamily) {
    quality =
      diff === 0 ? "perfect"
      : diff === 1 ? "augmented"
      : diff === -1 ? "diminished"
      : diff >= 2 ? "doubly-augmented"
      : "doubly-diminished";
  } else {
    quality =
      diff === 0 ? "major"
      : diff === -1 ? "minor"
      : diff === 1 ? "augmented"
      : diff === -2 ? "diminished"
      : diff >= 2 ? "doubly-augmented"
      : "doubly-diminished";
  }
  let consonance: ConsonanceClass;
  if (quality === "perfect" && (simpleNumber === 1 || simpleNumber === 5)) {
    consonance = "perfect-consonance";
  } else if (
    (quality === "major" || quality === "minor") &&
    (simpleNumber === 3 || simpleNumber === 6)
  ) {
    consonance = "imperfect-consonance";
  } else {
    consonance = "dissonance";
  }
  return {
    semitones,
    number,
    quality,
    name: intervalName(number, quality),
    consonance,
    simpleNumber,
  };
}

/** Perfect-interval class of a vertical sonority, spelling or not. */
function perfectClass(reading: IntervalReading): "fifth" | "octave" | null {
  if (reading.consonance !== "perfect-consonance") return null;
  if (reading.simpleNumber !== null) {
    return reading.simpleNumber === 5 ? "fifth" : "octave";
  }
  return Math.abs(reading.semitones) % 12 === 7 ? "fifth" : "octave";
}

function sign(n: number): number {
  return n > 0 ? 1 : n < 0 ? -1 : 0;
}

/* ------------------------------------------------------------------ */
/* 3. Voice-leading checker (lens-labeled)                             */
/* ------------------------------------------------------------------ */

export type VoiceLeadingRuleId =
  | "parallel-perfect-fifth"
  | "parallel-perfect-octave"
  | "direct-perfect"
  | "voice-crossing"
  | "voice-overlap"
  | "spacing"
  | "melodic-leap"
  | "doubled-leading-tone"
  | "unresolved-leading-tone"
  | "unresolved-chord-seventh"
  | "guide-tone-resolution"
  | "parsimonious-motion";

export type RuleApplicability = LensStance | "not-applicable";

export interface VoiceLeadingLensProfile {
  /** A lens id from lenses.ts; tradition/name are read from there. */
  lensId: string;
  description: string;
  assumptions: readonly string[];
  limits: readonly string[];
  /** Stance per rule; "not-applicable" means this lens stays silent. */
  stances: Readonly<Record<VoiceLeadingRuleId, RuleApplicability>>;
  provenance: Provenance;
}

function vlProfile(
  partial: Omit<VoiceLeadingLensProfile, "provenance"> & { provenance?: Provenance },
): VoiceLeadingLensProfile {
  return { provenance: ORIGINAL_PROVENANCE, ...partial };
}

const SET_ASIDE = "set-aside-in-this-school" as const;
const IDIOMATIC = "idiomatic-in-this-tradition" as const;
const NOTICED = "noticed" as const;
const NA = "not-applicable" as const;

/**
 * How each school stands toward the same motions. This table is the
 * §4.7 bias test made data: parallel fifths are set aside in species
 * and chorale writing, idiomatic in rock and gospel block chords,
 * and outside the neo-Riemannian lens's concerns entirely.
 */
export const VOICE_LEADING_LENSES: readonly VoiceLeadingLensProfile[] = [
  vlProfile({
    lensId: "species-counterpoint",
    description:
      "Strict two-voice discipline: perfect consonances are approached by contrary or oblique motion so the voices stay independent.",
    assumptions: ["independent melodic voices", "voices listed highest first"],
    limits: ["riff and block-chord idioms", "percussion-driven genres"],
    stances: {
      "parallel-perfect-fifth": SET_ASIDE,
      "parallel-perfect-octave": SET_ASIDE,
      "direct-perfect": SET_ASIDE,
      "voice-crossing": SET_ASIDE,
      "voice-overlap": SET_ASIDE,
      spacing: NA,
      "melodic-leap": NOTICED,
      "doubled-leading-tone": NA,
      "unresolved-leading-tone": NOTICED,
      "unresolved-chord-seventh": NA,
      "guide-tone-resolution": NA,
      "parsimonious-motion": NOTICED,
    },
    provenance: PD_FACTS_PROVENANCE,
  }),
  vlProfile({
    lensId: "baroque-counterpoint",
    description:
      "Four-part chorale part-writing: spacing, doubling, and tendency-tone resolution are part of the craft this school teaches.",
    assumptions: ["four voices, highest first (soprano, alto, tenor, bass)", "a key is set for leading-tone readings"],
    limits: ["guitar riff voicings", "open jazz voicings"],
    stances: {
      "parallel-perfect-fifth": SET_ASIDE,
      "parallel-perfect-octave": SET_ASIDE,
      "direct-perfect": SET_ASIDE,
      "voice-crossing": SET_ASIDE,
      "voice-overlap": SET_ASIDE,
      spacing: SET_ASIDE,
      "melodic-leap": NOTICED,
      "doubled-leading-tone": SET_ASIDE,
      "unresolved-leading-tone": SET_ASIDE,
      "unresolved-chord-seventh": NOTICED,
      "guide-tone-resolution": NOTICED,
      "parsimonious-motion": NOTICED,
    },
    provenance: PD_FACTS_PROVENANCE,
  }),
  vlProfile({
    lensId: "rock-power-chord",
    description:
      "Root-and-fifth shapes moved in parallel are the idiomatic sound; the checker describes that motion as this tradition's core language.",
    assumptions: ["amplified guitar/bass voicings", "riff repetition as structure"],
    limits: ["four-part choral writing", "jazz seventh-chord practice"],
    stances: {
      "parallel-perfect-fifth": IDIOMATIC,
      "parallel-perfect-octave": IDIOMATIC,
      "direct-perfect": IDIOMATIC,
      "voice-crossing": NOTICED,
      "voice-overlap": NA,
      spacing: NA,
      "melodic-leap": NA,
      "doubled-leading-tone": NA,
      "unresolved-leading-tone": NA,
      "unresolved-chord-seventh": NA,
      "guide-tone-resolution": NA,
      "parsimonious-motion": NA,
    },
  }),
  vlProfile({
    lensId: "gospel-vamp",
    description:
      "Block-chord choir and keyboard writing: parallel motion is how the section moves together, and spacing follows the singers in the room.",
    assumptions: ["voices move as a section", "call-and-response over vamps"],
    limits: ["strict two-voice counterpoint", "solo melodic lines"],
    stances: {
      "parallel-perfect-fifth": IDIOMATIC,
      "parallel-perfect-octave": IDIOMATIC,
      "direct-perfect": IDIOMATIC,
      "voice-crossing": NOTICED,
      "voice-overlap": NOTICED,
      spacing: NOTICED,
      "melodic-leap": NA,
      "doubled-leading-tone": NA,
      "unresolved-leading-tone": NA,
      "unresolved-chord-seventh": NOTICED,
      "guide-tone-resolution": NOTICED,
      "parsimonious-motion": NOTICED,
    },
  }),
  vlProfile({
    lensId: "jazz-chord-scale",
    description:
      "Guide-tone lines: thirds and sevenths resolving by step carry the harmony, and open spacing is a voicing choice.",
    assumptions: ["seventh chords are the norm", "chord symbols supplied per step for guide-tone readings"],
    limits: ["triadic folk/rock harmony", "strict species exercises"],
    stances: {
      "parallel-perfect-fifth": NOTICED,
      "parallel-perfect-octave": NOTICED,
      "direct-perfect": NOTICED,
      "voice-crossing": NOTICED,
      "voice-overlap": NA,
      spacing: NOTICED,
      "melodic-leap": NA,
      "doubled-leading-tone": NOTICED,
      "unresolved-leading-tone": NOTICED,
      "unresolved-chord-seventh": NOTICED,
      "guide-tone-resolution": IDIOMATIC,
      "parsimonious-motion": NOTICED,
    },
  }),
  vlProfile({
    lensId: "neo-riemannian",
    description:
      "Parsimony reading: how little the voices move and how many tones they hold. Parallel-motion rules belong to other schools and are not applied here.",
    assumptions: ["chords can be heard as triads or voice collections"],
    limits: ["rhythm and form", "tendency-tone function"],
    stances: {
      "parallel-perfect-fifth": NA,
      "parallel-perfect-octave": NA,
      "direct-perfect": NA,
      "voice-crossing": NOTICED,
      "voice-overlap": NA,
      spacing: NA,
      "melodic-leap": NOTICED,
      "doubled-leading-tone": NA,
      "unresolved-leading-tone": NA,
      "unresolved-chord-seventh": NA,
      "guide-tone-resolution": NA,
      "parsimonious-motion": IDIOMATIC,
    },
  }),
];

export function getVoiceLeadingLens(lensId: string): VoiceLeadingLensProfile | null {
  return VOICE_LEADING_LENSES.find((p) => p.lensId === lensId) ?? null;
}

export interface VoiceLine {
  name: string;
  /** One entry per step; null is a rest at that step. */
  notes: readonly (PitchInput | null)[];
}

export interface VoiceLeadingInput {
  /** Voices highest first (soprano-to-bass order). */
  voices: readonly VoiceLine[];
  /** Optional key for leading-tone readings; never guessed. */
  key?: { tonic: string; scaleId?: string };
  /** Optional chord symbol per step for chord-seventh readings. */
  chords?: readonly string[];
}

export interface VoiceMotionStep {
  /** Transition from this step to the next. */
  fromStep: number;
  /** Total semitones all sounding voices move. */
  totalMotionSemitones: number;
  /** Voices holding the same pitch across the transition. */
  commonTonesHeld: number;
  /** Voices moving by step (1–2 semitones). */
  stepwiseVoices: number;
  /** Voices leaping (more than 2 semitones). */
  leapingVoices: number;
}

export interface VoiceLeadingReport {
  lensId: string;
  lensName: string;
  tradition: string;
  status: "described" | "unavailable";
  unavailableReason?: string;
  findings: readonly HarmonyFinding[];
  motion: readonly VoiceMotionStep[];
  /** Finding counts by rule id, for summaries. Counts, not grades. */
  countsByRule: Readonly<Record<string, number>>;
  notes: readonly string[];
}

/**
 * Describe voice leading under one named lens. The lens is required
 * and explicit — no school is the silent default. Structural
 * problems (unknown lens, fewer than two voices/steps, ragged voice
 * lengths) return status "unavailable" with the reason; unreadable
 * note names are treated as rests and named in notes.
 */
export function checkVoiceLeading(
  input: VoiceLeadingInput,
  lensId: string,
): VoiceLeadingReport {
  const profile = getVoiceLeadingLens(lensId);
  const lensInfo = lensTradition(lensId);
  const unavailable = (reason: string): VoiceLeadingReport => ({
    lensId,
    lensName: lensInfo?.name ?? lensId,
    tradition: lensInfo?.tradition ?? "unknown lens",
    status: "unavailable",
    unavailableReason: reason,
    findings: [],
    motion: [],
    countsByRule: {},
    notes: [reason],
  });
  if (!profile || !lensInfo) {
    return unavailable(
      `"${lensId}" is not a voice-leading lens this checker knows (known: ${VOICE_LEADING_LENSES.map((p) => p.lensId).join(", ")}); no school is substituted silently.`,
    );
  }
  const voices = input.voices;
  if (!voices || voices.length < 2) {
    return unavailable("Voice leading needs at least two voices to describe.");
  }
  const steps = voices[0].notes.length;
  if (steps < 2) {
    return unavailable("Voice leading needs at least two steps (sonorities) to describe motion.");
  }
  if (voices.some((v) => v.notes.length !== steps)) {
    return unavailable(
      "Voice lengths differ, so steps cannot be aligned; the checker does not guess which notes sound together.",
    );
  }

  const notes: string[] = [];
  const parsed: (ParsedPitch | null)[][] = voices.map((voice) =>
    voice.notes.map((note, step) => {
      if (note === null) return null;
      const pitch = parsePitchInput(note);
      if (!pitch) {
        notes.push(
          `${voice.name} step ${step + 1}: "${String(note)}" is not a pitch with an octave (or MIDI 0–127); treated as a rest.`,
        );
      }
      return pitch;
    }),
  );
  const stanceOf = (ruleId: VoiceLeadingRuleId): RuleApplicability =>
    profile.stances[ruleId];
  const findings: HarmonyFinding[] = [];
  let counter = 0;
  const add = (
    ruleId: VoiceLeadingRuleId,
    message: string,
    subject: string,
    position: number,
    kind: HarmonyFinding["kind"] = "convention-note",
  ): void => {
    const stance = stanceOf(ruleId);
    if (stance === "not-applicable") return;
    counter += 1;
    findings.push({
      id: `${lensId}-${ruleId}-${counter}`,
      lensId,
      tradition: lensInfo.tradition,
      ruleId,
      stance,
      kind,
      message,
      subject,
      position,
    });
  };
  const stancePhrase = (ruleId: VoiceLeadingRuleId): string => {
    const stance = stanceOf(ruleId);
    return stance === "idiomatic-in-this-tradition"
      ? `in ${lensInfo.tradition} that motion is idiomatic language`
      : stance === "set-aside-in-this-school"
        ? `in ${lensInfo.tradition} that motion is set aside so voices stay independent`
        : `${lensInfo.tradition} notices that motion`;
  };

  // Per-step sonority readings: crossing, spacing, doubled leading tone.
  const tonicNote = input.key ? parseNote(input.key.tonic) : null;
  if (input.key && !tonicNote) {
    notes.push(`Key tonic "${input.key.tonic}" is not a note name; leading-tone readings are skipped.`);
  }
  const leadingTonePc = tonicNote ? mod12(tonicNote.pitchClass + 11) : null;
  const tonicPc = tonicNote ? tonicNote.pitchClass : null;

  for (let step = 0; step < steps; step++) {
    for (let v = 0; v + 1 < voices.length; v++) {
      const upper = parsed[v][step];
      const lower = parsed[v + 1][step];
      if (!upper || !lower) continue;
      if (upper.midi < lower.midi) {
        add(
          "voice-crossing",
          `${voices[v].name} (${upper.name}) sounds below ${voices[v + 1].name} (${lower.name}) at step ${step + 1}; ${stancePhrase("voice-crossing")}.`,
          `voices ${voices[v].name}/${voices[v + 1].name}, step ${step + 1}`,
          step,
        );
      } else if (
        upper.midi - lower.midi > 12 &&
        v + 1 < voices.length - 1
      ) {
        // Chorale spacing: upper adjacent pairs within an octave;
        // the lowest pair is exempt in that school.
        add(
          "spacing",
          `${voices[v].name} (${upper.name}) and ${voices[v + 1].name} (${lower.name}) sit more than an octave apart at step ${step + 1}; ${stancePhrase("spacing")}.`,
          `voices ${voices[v].name}/${voices[v + 1].name}, step ${step + 1}`,
          step,
        );
      }
    }
    if (leadingTonePc !== null) {
      const holders = voices.filter(
        (_, v) => parsed[v][step]?.pitchClass === leadingTonePc,
      );
      if (holders.length >= 2) {
        add(
          "doubled-leading-tone",
          `The leading tone (${pitchClassName(leadingTonePc)}) is doubled in ${holders.map((h) => h.name).join(" and ")} at step ${step + 1}; ${stancePhrase("doubled-leading-tone")}.`,
          `step ${step + 1}`,
          step,
        );
      }
    }
  }

  // Transitions: parallels, direct perfects, overlap, leaps,
  // tendency tones, and the motion profile.
  const motion: VoiceMotionStep[] = [];
  const stepChords: (Chord | null)[] = [];
  if (input.chords) {
    if (input.chords.length !== steps) {
      notes.push(
        "Chord symbols do not align with the voice steps, so chord-seventh readings are skipped rather than misaligned.",
      );
    } else {
      for (const symbol of input.chords) {
        const chord = parseChordSymbol(symbol);
        if (!chord) notes.push(`Chord symbol "${symbol}" is not readable; its step gets no chord-seventh reading.`);
        stepChords.push(chord);
      }
    }
  }

  for (let step = 0; step + 1 < steps; step++) {
    let totalMotion = 0;
    let held = 0;
    let stepwise = 0;
    let leaping = 0;
    for (let v = 0; v < voices.length; v++) {
      const from = parsed[v][step];
      const to = parsed[v][step + 1];
      if (!from || !to) continue;
      const move = Math.abs(to.midi - from.midi);
      totalMotion += move;
      if (move === 0) held += 1;
      else if (move <= 2) stepwise += 1;
      else leaping += 1;

      // Melodic leap habits of the strict schools.
      if (move > 12) {
        add(
          "melodic-leap",
          `${voices[v].name} leaps ${from.name} → ${to.name} (more than an octave) between steps ${step + 1} and ${step + 2}; ${stancePhrase("melodic-leap")}.`,
          `voice ${voices[v].name}, steps ${step + 1}–${step + 2}`,
          step,
        );
      } else if (move === 11 || move === 10) {
        add(
          "melodic-leap",
          `${voices[v].name} leaps a seventh (${from.name} → ${to.name}) between steps ${step + 1} and ${step + 2}; ${stancePhrase("melodic-leap")}.`,
          `voice ${voices[v].name}, steps ${step + 1}–${step + 2}`,
          step,
        );
      } else if (move === 6) {
        const melodic = intervalBetween(from, to);
        add(
          "melodic-leap",
          `${voices[v].name} leaps a tritone (${from.name} → ${to.name}, ${melodic.name}) between steps ${step + 1} and ${step + 2}; ${stancePhrase("melodic-leap")}.`,
          `voice ${voices[v].name}, steps ${step + 1}–${step + 2}`,
          step,
        );
      }

      // Leading tone in an outer voice not rising to the tonic
      // when the next chord is the tonic chord.
      const isOuter = v === 0 || v === voices.length - 1;
      const nextChord = stepChords[step + 1];
      if (
        leadingTonePc !== null &&
        tonicPc !== null &&
        isOuter &&
        from.pitchClass === leadingTonePc &&
        nextChord &&
        nextChord.rootPc === tonicPc &&
        to.pitchClass !== tonicPc
      ) {
        add(
          "unresolved-leading-tone",
          `${voices[v].name} has the leading tone (${from.name}) at step ${step + 1} and moves to ${to.name} over the tonic chord; ${stancePhrase("unresolved-leading-tone")}.`,
          `voice ${voices[v].name}, steps ${step + 1}–${step + 2}`,
          step,
        );
      }

      // Chordal seventh resolution (guide-tone reading).
      const chord = stepChords[step];
      if (chord && chord.quality.intervals.length >= 4) {
        const seventhPc = mod12(chord.rootPc + chord.quality.intervals[3]);
        if (from.pitchClass === seventhPc) {
          const resolvesDownByStep =
            to.midi < from.midi && from.midi - to.midi <= 2;
          if (resolvesDownByStep) {
            add(
              "guide-tone-resolution",
              `${voices[v].name} carries the seventh of ${chord.symbol} (${from.name}) down by step to ${to.name}; ${stancePhrase("guide-tone-resolution")}.`,
              `voice ${voices[v].name}, steps ${step + 1}–${step + 2}`,
              step,
              "observation",
            );
          } else if (to.midi !== from.midi) {
            add(
              "unresolved-chord-seventh",
              `${voices[v].name} carries the seventh of ${chord.symbol} (${from.name}) to ${to.name} rather than down by step; ${stancePhrase("unresolved-chord-seventh")}.`,
              `voice ${voices[v].name}, steps ${step + 1}–${step + 2}`,
              step,
            );
          }
        }
      }
    }
    motion.push({
      fromStep: step,
      totalMotionSemitones: totalMotion,
      commonTonesHeld: held,
      stepwiseVoices: stepwise,
      leapingVoices: leaping,
    });

    if (held >= 1 && totalMotion <= 2 && totalMotion > 0) {
      add(
        "parsimonious-motion",
        `Steps ${step + 1} → ${step + 2} move ${totalMotion} semitone${totalMotion === 1 ? "" : "s"} in total with ${held} common tone${held === 1 ? "" : "s"} held; ${stancePhrase("parsimonious-motion")}.`,
        `steps ${step + 1}–${step + 2}`,
        step,
        "observation",
      );
    }

    // Pairwise motion readings.
    for (let a = 0; a < voices.length; a++) {
      for (let b = a + 1; b < voices.length; b++) {
        const aFrom = parsed[a][step];
        const aTo = parsed[a][step + 1];
        const bFrom = parsed[b][step];
        const bTo = parsed[b][step + 1];
        if (!aFrom || !aTo || !bFrom || !bTo) continue;
        const aMove = aTo.midi - aFrom.midi;
        const bMove = bTo.midi - bFrom.midi;
        const before = intervalBetween(bFrom, aFrom);
        const after = intervalBetween(bTo, aTo);
        const beforePerfect = perfectClass(before);
        const afterPerfect = perfectClass(after);
        const bothMove = aMove !== 0 && bMove !== 0;
        const similar = bothMove && sign(aMove) === sign(bMove);
        const subject = `voices ${voices[a].name}/${voices[b].name}, steps ${step + 1}–${step + 2}`;
        if (
          bothMove &&
          beforePerfect !== null &&
          beforePerfect === afterPerfect
        ) {
          const ruleId: VoiceLeadingRuleId =
            afterPerfect === "fifth"
              ? "parallel-perfect-fifth"
              : "parallel-perfect-octave";
          add(
            ruleId,
            `${voices[a].name} and ${voices[b].name} move ${before.name} → ${after.name} (${aFrom.name}/${bFrom.name} → ${aTo.name}/${bTo.name}); ${stancePhrase(ruleId)}.`,
            subject,
            step,
          );
        } else if (
          similar &&
          afterPerfect !== null &&
          beforePerfect === null &&
          a === 0 &&
          b === voices.length - 1 &&
          Math.abs(aMove) > 2
        ) {
          // Direct/hidden perfects: outer voices, similar motion,
          // upper voice leaping into the perfect interval.
          add(
            "direct-perfect",
            `Outer voices ${voices[a].name} and ${voices[b].name} move in similar motion into a ${after.name} (${aFrom.name}/${bFrom.name} → ${aTo.name}/${bTo.name}) with the upper voice leaping; ${stancePhrase("direct-perfect")}.`,
            subject,
            step,
          );
        }
        // Voice overlap between adjacent voices.
        if (b === a + 1) {
          if (aTo.midi < bFrom.midi || bTo.midi > aFrom.midi) {
            add(
              "voice-overlap",
              `${voices[a].name} and ${voices[b].name} overlap between steps ${step + 1} and ${step + 2} (${aFrom.name}/${bFrom.name} → ${aTo.name}/${bTo.name}); ${stancePhrase("voice-overlap")}.`,
              subject,
              step,
            );
          }
        }
      }
    }
  }

  const countsByRule: Record<string, number> = {};
  for (const finding of findings) {
    countsByRule[finding.ruleId] = (countsByRule[finding.ruleId] ?? 0) + 1;
  }
  return {
    lensId,
    lensName: lensInfo.name,
    tradition: lensInfo.tradition,
    status: "described",
    findings,
    motion,
    countsByRule,
    notes,
  };
}

/**
 * The same voices described side by side under several lenses.
 * Order follows the caller's list; no lens is declared the winner.
 */
export function compareVoiceLeadingLenses(
  input: VoiceLeadingInput,
  lensIds: readonly string[],
): VoiceLeadingReport[] {
  return lensIds.map((lensId) => checkVoiceLeading(input, lensId));
}

/* ------------------------------------------------------------------ */
/* 4. Species counterpoint checker (Fux lineage)                       */
/* ------------------------------------------------------------------ */

export type SpeciesNumber = 1 | 2 | 3 | 4 | 5;

export interface SpeciesProfile {
  species: SpeciesNumber;
  name: string;
  tradition: string;
  era: string;
  /** Counterpoint rhythm against one cantus note, in plain words. */
  rhythm: string;
  /** How dissonance is treated in this species. */
  dissonanceTreatment: string;
  description: string;
  provenance: Provenance;
}

const SPECIES_TRADITION = "species counterpoint (Fux lineage)";

export const SPECIES_PROFILES: readonly SpeciesProfile[] = [
  {
    species: 1,
    name: "First species (note against note)",
    tradition: SPECIES_TRADITION,
    era: "1725 to present as pedagogy",
    rhythm: "one counterpoint note per cantus note",
    dissonanceTreatment: "every vertical interval is a consonance; perfect consonances are approached by contrary or oblique motion",
    description:
      "The strictest frame: independence of the two voices is learned before rhythm is allowed to complicate it.",
    provenance: PD_FACTS_PROVENANCE,
  },
  {
    species: 2,
    name: "Second species (two against one)",
    tradition: SPECIES_TRADITION,
    era: "1725 to present as pedagogy",
    rhythm: "two half notes per cantus note",
    dissonanceTreatment: "downbeats are consonant; a weak-beat dissonance passes or neighbors by step between consonances",
    description:
      "Motion doubles; dissonance enters only as stepwise decoration on the weak half of the bar.",
    provenance: PD_FACTS_PROVENANCE,
  },
  {
    species: 3,
    name: "Third species (four against one)",
    tradition: SPECIES_TRADITION,
    era: "1725 to present as pedagogy",
    rhythm: "four quarter notes per cantus note (rhythmic variants exist in the tradition)",
    dissonanceTreatment: "downbeats are consonant; weak dissonances pass, neighbor, or turn through the cambiata figure",
    description:
      "Flowing quarter-note motion against the cantus, with dissonance still accountable to stepwise treatment.",
    provenance: PD_FACTS_PROVENANCE,
  },
  {
    species: 4,
    name: "Fourth species (suspensions)",
    tradition: SPECIES_TRADITION,
    era: "1725 to present as pedagogy",
    rhythm: "syncopated whole notes tied across the barline",
    dissonanceTreatment: "a dissonance on the downbeat is prepared as a consonance, tied over, and resolves down by step",
    description:
      "The suspension species: dissonance is created by holding a consonance into the next harmony and resolving it downward.",
    provenance: PD_FACTS_PROVENANCE,
  },
  {
    species: 5,
    name: "Fifth species (florid)",
    tradition: SPECIES_TRADITION,
    era: "1725 to present as pedagogy",
    rhythm: "a mixture of the earlier species' rhythms",
    dissonanceTreatment: "passing, neighbor, cambiata, and suspension treatments combine; downbeats stay consonant unless suspended",
    description:
      "The florid mixture: the earlier disciplines combined into a singable line. Free counterpoint and chorale writing grow out of this frame.",
    provenance: PD_FACTS_PROVENANCE,
  },
];

export function getSpeciesProfile(species: SpeciesNumber): SpeciesProfile {
  return SPECIES_PROFILES.find((p) => p.species === species) as SpeciesProfile;
}

export interface CounterpointEvent {
  pitch: PitchInput;
  /** Onset in cantus-note units (cantus note i spans [i, i+1)). */
  onset: number;
  /** Duration in the same units. */
  duration: number;
  /** True when tied from the previous event of the same pitch. */
  tiedFromPrevious?: boolean;
}

export interface CounterpointInput {
  species: SpeciesNumber;
  /** Cantus firmus pitches, one unit each. */
  cantus: readonly PitchInput[];
  counterpoint: readonly CounterpointEvent[];
  /** Which side the counterpoint sits on; derived when absent. */
  position?: "above" | "below";
  /** Optional mode for final-note readings; never guessed. */
  mode?: { tonic: string; scaleId?: string };
}

export interface Verticality {
  onset: number;
  cantusIndex: number;
  counterpoint: string;
  cantus: string;
  intervalName: string;
  consonance: ConsonanceClass;
}

export interface CounterpointReport {
  lensId: "species-counterpoint";
  tradition: string;
  species: SpeciesNumber;
  speciesName: string;
  status: "described" | "unavailable";
  unavailableReason?: string;
  position: "above" | "below" | null;
  findings: readonly HarmonyFinding[];
  verticalities: readonly Verticality[];
  countsByRule: Readonly<Record<string, number>>;
  assumptions: readonly string[];
  notes: readonly string[];
}

interface CpEvent extends CounterpointEvent {
  parsed: ParsedPitch;
  end: number;
}

interface Segment {
  start: number;
  end: number;
  cantusIndex: number;
  event: CpEvent;
  cantusPitch: ParsedPitch;
  interval: IntervalReading;
  downbeat: boolean;
  counterpointOnsetHere: boolean;
}

const EPS = 1e-6;

function isIntegerTime(t: number): boolean {
  return Math.abs(t - Math.round(t)) < EPS;
}
function isQuarterGrid(t: number): boolean {
  return Math.abs(t * 4 - Math.round(t * 4)) < EPS;
}
function isStep(from: ParsedPitch, to: ParsedPitch): boolean {
  const semis = Math.abs(to.midi - from.midi);
  if (semis === 0 || semis > 2) return false;
  if (from.diatonicIndex !== null && to.diatonicIndex !== null) {
    return Math.abs(to.diatonicIndex - from.diatonicIndex) === 1;
  }
  return true;
}

/**
 * Describe a counterpoint line against a cantus firmus under the
 * species rules of the Fux lineage. Findings name that tradition
 * and stance; the same line read under a rock or gospel lens would
 * be described differently, which is the point of lens labels.
 * Rhythm variants beyond the strict shapes are reported as shape
 * findings in this school's terms, with the profile text noting
 * that variants exist in the tradition.
 */
export function checkCounterpoint(input: CounterpointInput): CounterpointReport {
  const profile = getSpeciesProfile(input.species);
  const assumptions: string[] = [
    "Cantus notes are equal length; onsets and durations are in cantus-note units.",
    "Interval consonance uses the two-voice species reading (the perfect fourth counts as dissonance).",
  ];
  const unavailable = (reason: string): CounterpointReport => ({
    lensId: "species-counterpoint",
    tradition: SPECIES_TRADITION,
    species: input.species,
    speciesName: profile.name,
    status: "unavailable",
    unavailableReason: reason,
    position: null,
    findings: [],
    verticalities: [],
    countsByRule: {},
    assumptions,
    notes: [reason],
  });

  if (!input.cantus || input.cantus.length < 2) {
    return unavailable("A species reading needs a cantus of at least two notes.");
  }
  const cantus: ParsedPitch[] = [];
  for (let i = 0; i < input.cantus.length; i++) {
    const pitch = parsePitchInput(input.cantus[i]);
    if (!pitch) {
      return unavailable(
        `Cantus note ${i + 1} ("${String(input.cantus[i])}") is not a pitch with an octave (or MIDI 0–127); the checker does not place it by guess.`,
      );
    }
    cantus.push(pitch);
  }
  const notes: string[] = [];
  const events: CpEvent[] = [];
  for (const event of input.counterpoint ?? []) {
    const parsed = parsePitchInput(event.pitch);
    if (!parsed) {
      notes.push(`Counterpoint pitch "${String(event.pitch)}" at onset ${event.onset} is not readable; the event is left out.`);
      continue;
    }
    if (!Number.isFinite(event.onset) || !Number.isFinite(event.duration) || event.duration <= 0 || event.onset < 0) {
      notes.push(`Counterpoint event ${parsed.name} has an unusable onset/duration (${event.onset}/${event.duration}); left out.`);
      continue;
    }
    events.push({ ...event, parsed, end: event.onset + event.duration });
  }
  if (events.length === 0) {
    return unavailable("No readable counterpoint events were supplied.");
  }
  events.sort((a, b) => a.onset - b.onset || a.end - b.end);
  for (let i = 0; i + 1 < events.length; i++) {
    if (events[i + 1].onset < events[i].end - EPS) {
      notes.push(
        `Counterpoint events ${events[i].parsed.name} (onset ${events[i].onset}) and ${events[i + 1].parsed.name} (onset ${events[i + 1].onset}) overlap; the earlier event is read as sounding.`,
      );
    }
  }
  const totalUnits = cantus.length;
  const position: "above" | "below" =
    input.position ??
    (events[0].parsed.midi >= cantus[Math.min(Math.floor(events[0].onset), totalUnits - 1)].midi
      ? "above"
      : "below");
  if (!input.position) {
    assumptions.push(`Counterpoint position read as ${position} the cantus from its first note.`);
  }

  const findings: HarmonyFinding[] = [];
  let counter = 0;
  const add = (
    ruleId: string,
    stance: LensStance,
    message: string,
    subject: string,
    positionAt: number,
    kind: HarmonyFinding["kind"] = "convention-note",
  ): void => {
    counter += 1;
    findings.push({
      id: `species-counterpoint-${ruleId}-${counter}`,
      lensId: "species-counterpoint",
      tradition: SPECIES_TRADITION,
      ruleId,
      stance,
      kind,
      message,
      subject,
      position: positionAt,
    });
  };

  /* ---- rhythm shape per species ---- */
  const shapeProblems: string[] = [];
  const eventsInSpan = (span: number): CpEvent[] =>
    events.filter((e) => e.onset >= span - EPS && e.onset < span + 1 - EPS);
  const finalSpan = totalUnits - 1;
  for (let span = 0; span < totalUnits; span++) {
    const inSpan = eventsInSpan(span);
    const isFinal = span === finalSpan;
    if (input.species === 1) {
      if (inSpan.length !== 1 || !isIntegerTime(inSpan[0]?.onset ?? -1)) {
        shapeProblems.push(`cantus note ${span + 1} carries ${inSpan.length} counterpoint attacks instead of one aligned note`);
      }
    } else if (input.species === 2) {
      const halves =
        inSpan.length === 2 &&
        isIntegerTime(inSpan[0].onset) &&
        Math.abs(inSpan[1].onset - (span + 0.5)) < EPS;
      const finalWhole = isFinal && inSpan.length === 1 && isIntegerTime(inSpan[0].onset);
      if (!halves && !finalWhole) {
        shapeProblems.push(`cantus note ${span + 1} does not carry two half notes${isFinal ? " or a final whole note" : ""}`);
      }
    } else if (input.species === 3) {
      const finalWhole = isFinal && inSpan.length === 1 && isIntegerTime(inSpan[0].onset);
      const flowing =
        inSpan.length >= 3 &&
        inSpan.every((e) => isQuarterGrid(e.onset) && isQuarterGrid(e.duration));
      if (!flowing && !finalWhole) {
        shapeProblems.push(`cantus note ${span + 1} does not carry flowing quarter-note motion${isFinal ? " or a final whole note" : ""}`);
      }
    } else if (input.species === 5) {
      const badDuration = inSpan.some(
        (e) => !isQuarterGrid(e.onset) || ![0.25, 0.5, 1].some((d) => Math.abs(e.duration - d) < EPS),
      );
      if (badDuration) {
        shapeProblems.push(`cantus note ${span + 1} uses durations outside the florid mixture (quarter, half, whole, tied suspensions)`);
      }
    }
  }
  if (input.species === 4) {
    for (let boundary = 1; boundary < totalUnits - 1; boundary++) {
      const sustained = events.some(
        (e) => e.onset < boundary - EPS && e.end > boundary + EPS,
      );
      if (!sustained) {
        shapeProblems.push(`no counterpoint note is tied across the boundary into cantus note ${boundary + 1}`);
      }
    }
    const offGrid = events.some(
      (e) =>
        !isQuarterGrid(e.onset) ||
        (Math.abs(e.duration - 1) >= EPS &&
          Math.abs(e.duration - 0.5) >= EPS &&
          Math.abs(e.duration - 1.5) >= EPS),
    );
    if (offGrid) {
      shapeProblems.push("event onsets/durations sit outside the syncopated whole-note frame");
    }
  }
  if (input.species === 5) {
    const subdivided = Array.from({ length: finalSpan }, (_, span) => span).some(
      (span) => eventsInSpan(span).length >= 2,
    );
    if (!subdivided) {
      shapeProblems.push("no cantus note is subdivided, so the line does not yet mix species rhythms");
    }
  }
  if (shapeProblems.length > 0) {
    add(
      "species-rhythm-shape",
      SET_ASIDE,
      `${profile.name} rhythm in this school is ${profile.rhythm}; here ${shapeProblems.join("; ")}.`,
      `species ${input.species} rhythm`,
      0,
    );
  }

  /* ---- vertical segments ---- */
  const critical = new Set<number>([0, totalUnits]);
  for (let i = 0; i <= totalUnits; i++) critical.add(i);
  for (const event of events) {
    if (event.onset >= 0 && event.onset <= totalUnits) critical.add(event.onset);
    if (event.end >= 0 && event.end <= totalUnits) critical.add(event.end);
  }
  const times = [...critical].sort((a, b) => a - b);
  const segments: Segment[] = [];
  for (let i = 0; i + 1 < times.length; i++) {
    const start = times[i];
    const end = times[i + 1];
    if (end - start < EPS) continue;
    const cantusIndex = Math.min(Math.floor(start + EPS), totalUnits - 1);
    const event = events.find((e) => e.onset <= start + EPS && e.end > start + EPS);
    if (!event) continue; // rest in the counterpoint
    const cantusPitch = cantus[cantusIndex];
    const lower = event.parsed.midi <= cantusPitch.midi ? event.parsed : cantusPitch;
    const upper = lower === event.parsed ? cantusPitch : event.parsed;
    segments.push({
      start,
      end,
      cantusIndex,
      event,
      cantusPitch,
      interval: intervalBetween(lower, upper),
      downbeat: isIntegerTime(start),
      counterpointOnsetHere: Math.abs(event.onset - start) < EPS,
    });
  }
  const verticalities: Verticality[] = segments.map((s) => ({
    onset: s.start,
    cantusIndex: s.cantusIndex,
    counterpoint: s.event.parsed.name,
    cantus: s.cantusPitch.name,
    intervalName: s.interval.name,
    consonance: s.interval.consonance,
  }));

  /* ---- crossing ---- */
  const crossedSpans = new Set<number>();
  for (const segment of segments) {
    const crossed =
      position === "above"
        ? segment.event.parsed.midi < segment.cantusPitch.midi
        : segment.event.parsed.midi > segment.cantusPitch.midi;
    if (crossed && !crossedSpans.has(segment.cantusIndex)) {
      crossedSpans.add(segment.cantusIndex);
      add(
        "voice-crossing",
        SET_ASIDE,
        `The counterpoint (${segment.event.parsed.name}) crosses ${position === "above" ? "below" : "above"} the cantus (${segment.cantusPitch.name}) at cantus note ${segment.cantusIndex + 1}; in this school the voices keep their sides so each line stays traceable.`,
        `cantus note ${segment.cantusIndex + 1}`,
        segment.start,
      );
    }
  }

  /* ---- dissonance treatment ---- */
  const eventIndex = new Map<CpEvent, number>();
  events.forEach((e, i) => eventIndex.set(e, i));
  for (const segment of segments) {
    if (segment.interval.consonance !== "dissonance") continue;
    const where = `onset ${segment.start} against cantus note ${segment.cantusIndex + 1} (${segment.cantusPitch.name})`;
    const subject = `counterpoint ${segment.event.parsed.name}, ${where}`;
    if (input.species === 1) {
      add(
        "dissonant-vertical",
        SET_ASIDE,
        `${segment.event.parsed.name} against ${segment.cantusPitch.name} is a ${segment.interval.name} at ${where}; first species keeps every vertical interval consonant in this school.`,
        subject,
        segment.start,
      );
      continue;
    }
    if (segment.downbeat && !segment.counterpointOnsetHere) {
      // Suspension candidate: prepared, tied over, resolves down.
      const idx = eventIndex.get(segment.event) as number;
      const previousSegment = [...segments]
        .reverse()
        .find((s) => s.event === segment.event && s.end <= segment.start + EPS);
      const prepared =
        previousSegment !== undefined &&
        previousSegment.interval.consonance !== "dissonance";
      const nextEvent = events[idx + 1];
      const resolves =
        nextEvent !== undefined &&
        isStep(segment.event.parsed, nextEvent.parsed) &&
        nextEvent.parsed.midi < segment.event.parsed.midi &&
        Math.abs(nextEvent.onset - segment.end) < EPS;
      if (prepared && resolves) {
        add(
          "suspension-treatment",
          IDIOMATIC,
          `${segment.event.parsed.name} is prepared as a consonance, tied over into a ${segment.interval.name} at ${where}, and resolves down by step to ${nextEvent.parsed.name}; that is the suspension treatment this species teaches.`,
          subject,
          segment.start,
          "observation",
        );
      } else {
        const missing = [
          prepared ? null : "preparation as a consonance",
          resolves ? null : "resolution down by step",
        ].filter(Boolean).join(" and ");
        add(
          "suspension-treatment",
          SET_ASIDE,
          `${segment.event.parsed.name} sounds as a ${segment.interval.name} on the downbeat at ${where} without ${missing}; in this school a downbeat dissonance is a suspension with both.`,
          subject,
          segment.start,
        );
      }
      continue;
    }
    if (segment.downbeat && segment.counterpointOnsetHere) {
      add(
        "downbeat-dissonance",
        SET_ASIDE,
        `${segment.event.parsed.name} begins as a ${segment.interval.name} on the downbeat at ${where}; in this school downbeats are consonant unless the dissonance is a prepared suspension.`,
        subject,
        segment.start,
      );
      continue;
    }
    // Weak-position dissonance: passing, neighbor, or cambiata.
    const idx = eventIndex.get(segment.event) as number;
    const prev = events[idx - 1];
    const next = events[idx + 1];
    const here = segment.event.parsed;
    let treatment: string | null = null;
    if (prev && next && isStep(prev.parsed, here) && isStep(here, next.parsed)) {
      if (prev.parsed.midi === next.parsed.midi) treatment = "neighbor";
      else if (sign(here.midi - prev.parsed.midi) === sign(next.parsed.midi - here.midi)) {
        treatment = "passing";
      }
    }
    if (!treatment && prev && next && events[idx + 2]) {
      const after = events[idx + 2];
      const leapDownThird =
        here.midi - next.parsed.midi >= 3 &&
        here.midi - next.parsed.midi <= 4 &&
        (here.diatonicIndex === null ||
          next.parsed.diatonicIndex === null ||
          here.diatonicIndex - next.parsed.diatonicIndex === 2);
      if (
        isStep(prev.parsed, here) &&
        here.midi < prev.parsed.midi &&
        leapDownThird &&
        isStep(next.parsed, after.parsed) &&
        after.parsed.midi > next.parsed.midi
      ) {
        treatment = "cambiata";
      }
    }
    if (treatment) {
      add(
        "weak-dissonance-treatment",
        IDIOMATIC,
        `${here.name} is a ${segment.interval.name} at ${where}, treated as a ${treatment} dissonance between consonances; that stepwise accountability is what this species teaches.`,
        subject,
        segment.start,
        "observation",
      );
    } else {
      add(
        "weak-dissonance-treatment",
        SET_ASIDE,
        `${here.name} is a ${segment.interval.name} at ${where} without passing, neighbor, or cambiata stepwise treatment; in this school weak dissonances are accountable to step motion.`,
        subject,
        segment.start,
      );
    }
  }

  /* ---- parallel and direct perfect motion ---- */
  for (let i = 0; i + 1 < segments.length; i++) {
    const a = segments[i];
    const b = segments[i + 1];
    if (Math.abs(b.start - a.end) > EPS) continue; // rest between
    const cpMove = b.event.parsed.midi - a.event.parsed.midi;
    const cantusMove = b.cantusPitch.midi - a.cantusPitch.midi;
    if (cpMove === 0 || cantusMove === 0) continue; // oblique motion
    const beforePerfect = perfectClass(a.interval);
    const afterPerfect = perfectClass(b.interval);
    const subject = `onsets ${a.start}–${b.start}`;
    if (
      beforePerfect !== null &&
      beforePerfect === afterPerfect
    ) {
      add(
        afterPerfect === "fifth" ? "parallel-perfect-fifth" : "parallel-perfect-octave",
        SET_ASIDE,
        `Counterpoint and cantus move ${a.interval.name} → ${b.interval.name} (${a.event.parsed.name}/${a.cantusPitch.name} → ${b.event.parsed.name}/${b.cantusPitch.name}); in this school parallel perfect motion is set aside so the voices stay independent. Other traditions build their sound on it.`,
        subject,
        b.start,
      );
    } else if (
      afterPerfect !== null &&
      beforePerfect === null &&
      sign(cpMove) === sign(cantusMove)
    ) {
      add(
        "direct-perfect",
        SET_ASIDE,
        `Counterpoint and cantus move in similar motion into a ${b.interval.name} (${a.event.parsed.name}/${a.cantusPitch.name} → ${b.event.parsed.name}/${b.cantusPitch.name}); strict species approaches perfect consonances by contrary or oblique motion.`,
        subject,
        b.start,
      );
    }
  }

  /* ---- beginning and ending shapes ---- */
  if (segments.length > 0) {
    const first = segments[0];
    if (first.interval.consonance !== "perfect-consonance") {
      add(
        "beginning-shape",
        SET_ASIDE,
        `The counterpoint begins on a ${first.interval.name} (${first.event.parsed.name} against ${first.cantusPitch.name}); this school begins on a perfect consonance.`,
        "opening sonority",
        first.start,
      );
    }
    const last = segments[segments.length - 1];
    const finalIsOctaveClass =
      perfectClass(last.interval) === "octave";
    if (!finalIsOctaveClass) {
      add(
        "ending-shape",
        SET_ASIDE,
        `The counterpoint ends on a ${last.interval.name} (${last.event.parsed.name} against ${last.cantusPitch.name}); this school ends on a unison or octave.`,
        "closing sonority",
        last.start,
      );
    }
    // Final approach: step into the final, contrary to the cantus
    // (a final suspension resolution is exempt from the contrary
    // reading because the cantus has already arrived).
    const distinctEvents = events.filter(
      (e, i) => i === 0 || e.parsed.midi !== events[i - 1].parsed.midi || !e.tiedFromPrevious,
    );
    if (distinctEvents.length >= 2 && totalUnits >= 2) {
      const finalEvent = distinctEvents[distinctEvents.length - 1];
      const penultimate = distinctEvents[distinctEvents.length - 2];
      if (!isStep(penultimate.parsed, finalEvent.parsed)) {
        add(
          "final-approach",
          NOTICED,
          `The counterpoint reaches its final ${finalEvent.parsed.name} from ${penultimate.parsed.name} by leap; this school approaches the final by step.`,
          "closing motion",
          finalEvent.onset,
        );
      } else {
        const finalSuspensionResolution = finalEvent.onset > finalSpan + EPS;
        const cpDirection = sign(finalEvent.parsed.midi - penultimate.parsed.midi);
        const cantusDirection = sign(
          cantus[totalUnits - 1].midi - cantus[totalUnits - 2].midi,
        );
        if (
          !finalSuspensionResolution &&
          cantusDirection !== 0 &&
          cpDirection === cantusDirection
        ) {
          add(
            "final-approach",
            NOTICED,
            `Counterpoint and cantus move in similar motion into the final sonority; this school approaches the final by contrary motion.`,
            "closing motion",
            finalEvent.onset,
          );
        }
      }
    }
  }

  /* ---- melodic habits ---- */
  for (let i = 0; i + 1 < events.length; i++) {
    const from = events[i];
    const to = events[i + 1];
    const move = to.parsed.midi - from.parsed.midi;
    const subject = `counterpoint onsets ${from.onset}–${to.onset}`;
    if (move === 0) {
      if (!to.tiedFromPrevious) {
        add(
          "melodic-repetition",
          input.species === 5 ? NOTICED : SET_ASIDE,
          `The counterpoint repeats ${from.parsed.name} at onsets ${from.onset} and ${to.onset}; this school keeps the line moving rather than restating a pitch.`,
          subject,
          to.onset,
        );
      }
      continue;
    }
    const melodic = intervalBetween(from.parsed, to.parsed);
    if (
      melodic.quality === "augmented" ||
      melodic.quality === "diminished" ||
      melodic.quality.startsWith("doubly")
    ) {
      add(
        "melodic-interval",
        SET_ASIDE,
        `The counterpoint leaps ${from.parsed.name} → ${to.parsed.name}, an ${melodic.name}; augmented and diminished melodic intervals are set aside in this school.`,
        subject,
        to.onset,
      );
    } else if (Math.abs(move) > 12) {
      add(
        "melodic-interval",
        SET_ASIDE,
        `The counterpoint leaps ${from.parsed.name} → ${to.parsed.name}, more than an octave; this school keeps melodic leaps within the octave.`,
        subject,
        to.onset,
      );
    } else if (Math.abs(move) === 10 || Math.abs(move) === 11) {
      add(
        "melodic-interval",
        NOTICED,
        `The counterpoint leaps a seventh (${from.parsed.name} → ${to.parsed.name}); this school notices seventh leaps in a vocal line.`,
        subject,
        to.onset,
      );
    } else if (Math.abs(move) === 6 && melodic.quality === "unspelled") {
      add(
        "melodic-interval",
        NOTICED,
        `The counterpoint leaps a tritone (${from.parsed.name} → ${to.parsed.name}); spelling was not supplied, so augmented-fourth versus diminished-fifth is not guessed.`,
        subject,
        to.onset,
      );
    }
    // Leap recovery: a leap larger than a fourth answered by step
    // in the opposite direction is the school's habit.
    const after = events[i + 2];
    if (after && Math.abs(move) > 5) {
      const nextMove = after.parsed.midi - to.parsed.midi;
      if (nextMove !== 0 && sign(nextMove) === sign(move) && Math.abs(nextMove) > 2) {
        add(
          "leap-recovery",
          NOTICED,
          `After leaping ${from.parsed.name} → ${to.parsed.name}, the counterpoint leaps again in the same direction to ${after.parsed.name}; this school answers a large leap with stepwise motion back.`,
          subject,
          to.onset,
        );
      }
    }
  }
  const cpMidis = events.map((e) => e.parsed.midi);
  const range = Math.max(...cpMidis) - Math.min(...cpMidis);
  if (range > 16) {
    add(
      "melodic-range",
      NOTICED,
      `The counterpoint spans ${range} semitones, wider than a tenth; species exercises assume a singable range.`,
      "counterpoint line",
      0,
    );
  }
  const extreme =
    position === "above" ? Math.max(...cpMidis) : Math.min(...cpMidis);
  const extremeCount = events.filter((e) => e.parsed.midi === extreme).length;
  if (extremeCount > 1 && events.length > 2) {
    add(
      "melodic-climax",
      NOTICED,
      `The counterpoint's ${position === "above" ? "highest" : "lowest"} pitch (${pitchClassName(extreme)}${Math.floor(extreme / 12) - 1}) returns ${extremeCount} times; this school gives a line one climax point.`,
      "counterpoint line",
      0,
    );
  }

  /* ---- modal final ---- */
  if (input.mode) {
    const tonic = parseNote(input.mode.tonic);
    if (!tonic) {
      notes.push(`Mode tonic "${input.mode.tonic}" is not a note name; modal-final reading skipped.`);
    } else {
      const cantusFinal = cantus[totalUnits - 1];
      if (cantusFinal.pitchClass !== tonic.pitchClass) {
        add(
          "modal-final",
          NOTICED,
          `The cantus ends on ${cantusFinal.name} while the stated mode final is ${input.mode.tonic}; in modal practice the cantus final names the mode.`,
          "cantus final",
          finalSpan,
        );
      }
    }
  }

  const countsByRule: Record<string, number> = {};
  for (const finding of findings) {
    countsByRule[finding.ruleId] = (countsByRule[finding.ruleId] ?? 0) + 1;
  }
  return {
    lensId: "species-counterpoint",
    tradition: SPECIES_TRADITION,
    species: input.species,
    speciesName: profile.name,
    status: "described",
    position,
    findings,
    verticalities,
    countsByRule,
    assumptions,
    notes,
  };
}
