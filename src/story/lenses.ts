// VersoPad M12 story engine — structure lenses (docs/detailed/
// B-m12-m13.md §1.10, standing rule §4.0.2 unbiased lenses).
//
// Each lens is one tradition's way of describing story shape, presented
// even-handedly: what it explains well, what it explains poorly, and
// where it does not apply. The engine reports fit descriptively — which
// lens beats the writer has tagged counterparts for, and where those
// tags sit relative to the tradition's usual ranges. There is no score,
// no grade, and no ranking of lenses against each other; a story that
// matches no lens is a valid outcome. All beat names and explanations
// below are original wording for widely taught concepts, credited to
// their traditions; no template text is reproduced from any source.

export interface LensBeat {
  id: string;
  name: string;
  description: string;
  /** Usual position as a fraction of the whole [start, end], 0..1.
   *  A range from the tradition, not a requirement. */
  positionRange: readonly [number, number];
}

export interface StructureLens {
  id: string;
  name: string;
  tradition: string;
  era: string;
  summary: string;
  explainsWell: string[];
  explainsPoorly: string[];
  /** Forms this lens was not built for; applying it there is a choice. */
  notFor: string[];
  beats: LensBeat[];
}

const beat = (
  id: string, name: string, description: string,
  positionRange: readonly [number, number],
): LensBeat => ({ id, name, description, positionRange });

export const STRUCTURE_LENSES: readonly StructureLens[] = [
  {
    id: "aristotle",
    name: "Beginning, middle, end",
    tradition: "Aristotelian poetics",
    era: "4th century BCE",
    summary: "A whole action with a beginning that needs nothing before it, a middle that follows by probability or necessity, and an end that needs nothing after it; reversal and recognition are the strongest turns.",
    explainsWell: ["Unity of a single action", "Why a turn feels earned rather than arbitrary"],
    explainsPoorly: ["Episodic and serial forms", "Stories built on mood or accumulation rather than causal chain"],
    notFor: ["Open-ended serials", "Slice-of-life pieces with no central action"],
    beats: [
      beat("beginning", "Beginning", "The action starts; what came before is not needed to follow it.", [0, 0.2]),
      beat("complication", "Complication", "The middle tightens: events follow from earlier events and options narrow.", [0.2, 0.7]),
      beat("reversal", "Reversal or recognition", "Fortune turns, or a character recognizes what was hidden; often both at once.", [0.6, 0.9]),
      beat("end", "End", "The action completes; nothing further is needed to close it.", [0.85, 1]),
    ],
  },
  {
    id: "three-act",
    name: "Three-act paradigm",
    tradition: "Modern screenwriting manuals",
    era: "20th century",
    summary: "Setup, confrontation, and resolution, divided by two major turning points; the middle act is roughly half the whole.",
    explainsWell: ["Feature-film pacing", "Where a script's energy often sags in the middle"],
    explainsPoorly: ["Non-linear and frame narratives", "Forms without a single protagonist goal"],
    notFor: ["Kishōtenketsu-shaped stories", "Ensemble pieces with no central line"],
    beats: [
      beat("setup", "Setup", "World, protagonist, and the situation before it is disturbed.", [0, 0.25]),
      beat("first-turn", "First turning point", "An event commits the protagonist to the central problem.", [0.2, 0.3]),
      beat("confrontation", "Confrontation", "Obstacles escalate; the protagonist's approach is tested and changed.", [0.25, 0.75]),
      beat("second-turn", "Second turning point", "A crisis or revelation sets up the final push.", [0.7, 0.8]),
      beat("resolution", "Resolution", "The central problem is settled, at a cost or with a gain.", [0.8, 1]),
    ],
  },
  {
    id: "freytag",
    name: "Freytag's pyramid",
    tradition: "Freytag's dramatic structure (Die Technik des Dramas)",
    era: "1863",
    summary: "Five parts rising to a climax and falling away: exposition, rising action, climax, falling action, denouement. Drawn from classical and Shakespearean tragedy.",
    explainsWell: ["Stage tragedy shape", "Stories where the climax sits near the middle and consequences play out after it"],
    explainsPoorly: ["Stories whose climax is the final scene", "Comedy and romance shapes with late peaks"],
    notFor: ["Cliffhanger serials", "Stories built as a single sustained escalation"],
    beats: [
      beat("exposition", "Exposition", "Setting, characters, and the state before conflict.", [0, 0.15]),
      beat("rising", "Rising action", "Conflict builds through complications toward a peak.", [0.1, 0.5]),
      beat("climax", "Climax", "The turning peak; after this, the outcome's direction is set.", [0.45, 0.65]),
      beat("falling", "Falling action", "Consequences unfold; tension releases or darkens.", [0.6, 0.9]),
      beat("denouement", "Denouement", "Loose ends settle into the final state.", [0.85, 1]),
    ],
  },
  {
    id: "kishotenketsu",
    name: "Kishōtenketsu",
    tradition: "East Asian narrative structure (ki, shō, ten, ketsu)",
    era: "Classical, still in wide use",
    summary: "Introduction, development, a turn that reframes what came before, and a conclusion that reconciles the parts. The turn need not be a conflict; contrast and juxtaposition carry the shape.",
    explainsWell: ["Stories without an antagonist", "Slice-of-life, essay, and four-panel comic shapes"],
    explainsPoorly: ["Adversarial plots driven by escalating conflict", "Mystery mechanics built on withheld answers"],
    notFor: ["Whodunits", "Sports and contest narratives"],
    beats: [
      beat("ki", "Ki — introduction", "The subject and setting are presented as they are.", [0, 0.25]),
      beat("sho", "Shō — development", "The subject is explored and deepened without a central conflict.", [0.2, 0.55]),
      beat("ten", "Ten — turn", "A new element or perspective reframes the earlier material.", [0.5, 0.8]),
      beat("ketsu", "Ketsu — conclusion", "The parts are drawn together; the reframe settles into meaning.", [0.75, 1]),
    ],
  },
  {
    id: "story-circle",
    name: "Story circle",
    tradition: "Modern television writing rooms",
    era: "Late 20th century",
    summary: "Eight steps around a circle: a character in a familiar zone wants something, enters an unfamiliar situation, adapts, gets what they wanted, pays a price, returns, and is changed. Scales from a scene to a season.",
    explainsWell: ["Episode structure", "Character change tracked against desire"],
    explainsPoorly: ["Stories where the protagonist does not change", "Plot-first forms with static leads"],
    notFor: ["Trickster tales where the hero stays the same", "Pure procedure stories"],
    beats: [
      beat("comfort", "Comfort zone", "The character in their familiar state.", [0, 0.12]),
      beat("want", "Want", "A desire or need becomes clear.", [0.08, 0.25]),
      beat("unfamiliar", "Unfamiliar situation", "The character crosses into new territory.", [0.2, 0.4]),
      beat("adapt", "Adaptation", "They learn the new territory's rules by trial.", [0.35, 0.55]),
      beat("get", "Getting what was wanted", "The desire is reached, in the form expected or not.", [0.5, 0.68]),
      beat("price", "Price", "The gain costs something real.", [0.62, 0.8]),
      beat("return", "Return", "The character comes back toward the familiar.", [0.75, 0.92]),
      beat("changed", "Changed", "The familiar zone is met by a different person.", [0.88, 1]),
    ],
  },
  {
    id: "heros-journey",
    name: "Hero's journey",
    tradition: "Comparative mythology, adapted by modern writing manuals",
    era: "Mid-20th century formulation",
    summary: "Departure from the ordinary world, initiation through trials, and return with something gained. Drawn from a survey of myths; later manuals turned the survey into a template, which is a different claim.",
    explainsWell: ["Quest and coming-of-age shapes", "Mythic resonance in adventure stories"],
    explainsPoorly: ["Domestic and realist fiction", "Stories centered on community rather than one traveler"],
    notFor: ["Ensemble realism", "Stories that refuse the return"],
    beats: [
      beat("ordinary", "Ordinary world", "Home and its limits are shown.", [0, 0.15]),
      beat("call", "Call and refusal", "An invitation to leave, often resisted first.", [0.1, 0.25]),
      beat("threshold", "Crossing the threshold", "The traveler commits to the unfamiliar world.", [0.2, 0.35]),
      beat("trials", "Trials and allies", "Tests, helpers, and enemies shape the traveler.", [0.3, 0.65]),
      beat("ordeal", "Central ordeal", "The deepest test; something is faced that cannot be unfaced.", [0.6, 0.8]),
      beat("return", "Return with the gain", "The traveler brings back knowledge, an object, or a change.", [0.8, 1]),
    ],
  },
  {
    id: "eight-sequences",
    name: "Eight sequences",
    tradition: "Screenwriting sequence approach",
    era: "20th century",
    summary: "A feature divided into eight roughly equal sequences, each with its own small arc and climax, grouped into three acts. A planning grain finer than acts, coarser than scenes.",
    explainsWell: ["Long second acts", "Checking that each stretch of a script has its own movement"],
    explainsPoorly: ["Short forms", "Stories with deliberately uneven pacing"],
    notFor: ["Short stories and shorts", "Slow-cinema pacing by design"],
    beats: [
      beat("seq1", "Sequence 1 — status quo", "The world before disturbance, ending with an inciting event.", [0, 0.15]),
      beat("seq2", "Sequence 2 — predicament", "The protagonist responds; the central question is posed.", [0.12, 0.28]),
      beat("seq3", "Sequence 3 — first efforts", "Initial attempts meet the problem's real shape.", [0.25, 0.4]),
      beat("seq4", "Sequence 4 — midpoint", "A peak or reversal raises the stakes at the middle.", [0.38, 0.52]),
      beat("seq5", "Sequence 5 — complications", "Subplots and consequences press in.", [0.5, 0.65]),
      beat("seq6", "Sequence 6 — crisis", "The lowest point; the old approach fails.", [0.62, 0.78]),
      beat("seq7", "Sequence 7 — final effort", "A new approach is tried with everything learned.", [0.75, 0.9]),
      beat("seq8", "Sequence 8 — resolution", "The central question is answered; the new state is shown.", [0.88, 1]),
    ],
  },
  {
    id: "tv-acts",
    name: "Television act breaks",
    tradition: "Broadcast and streaming episode structure",
    era: "20th–21st century",
    summary: "A teaser, acts separated by break points written to hold an audience through interruption, and a tag. Break placement follows the slot and platform, so ranges here are wide.",
    explainsWell: ["Episode pacing and cliffhangers", "Where act-outs land in an hour or half hour"],
    explainsPoorly: ["Features and novels", "Streaming episodes written without breaks"],
    notFor: ["Novels", "Stage plays"],
    beats: [
      beat("teaser", "Teaser / cold open", "A hook before the main story settles in.", [0, 0.12]),
      beat("act-one", "Act one", "The episode's problem is set in motion; ends on a turn.", [0.1, 0.35]),
      beat("act-two", "Act two", "Complications deepen; ends on a stronger turn.", [0.3, 0.6]),
      beat("act-three", "Act three", "The problem peaks or inverts.", [0.55, 0.82]),
      beat("act-four", "Act four", "Resolution of the episode problem.", [0.78, 0.96]),
      beat("tag", "Tag", "A short closing beat, often character or comedy.", [0.92, 1]),
    ],
  },
];

export const lensById = (id: string): StructureLens | null =>
  STRUCTURE_LENSES.find((l) => l.id === id) ?? null;

/* ---------------- Writer tags + descriptive fit ---------------- */

export interface LensTag {
  /** Node or beat-card id the writer tagged. */
  unitId: string;
  lensId: string;
  beatId: string;
}

/** Tag a unit with a lens beat. Unknown lens/beat ids are refused so a
 *  stale tag can never render as a marker. Re-tagging the same unit under
 *  the same lens replaces its beat; tags under other lenses are kept,
 *  so switching lenses never loses work (§1.10). */
export function tagLensBeat(
  tags: readonly LensTag[], unitId: string, lensId: string, beatId: string,
): { ok: boolean; tags: LensTag[] } {
  const lens = lensById(lensId);
  if (!lens || !lens.beats.some((b) => b.id === beatId) || !unitId) {
    return { ok: false, tags: [...tags] };
  }
  return {
    ok: true,
    tags: [
      ...tags.filter((t) => !(t.unitId === unitId && t.lensId === lensId)),
      { unitId, lensId, beatId },
    ],
  };
}

export function untagLensBeat(
  tags: readonly LensTag[], unitId: string, lensId: string,
): LensTag[] {
  return tags.filter((t) => !(t.unitId === unitId && t.lensId === lensId));
}

export interface LensBeatFit {
  beatId: string;
  beatName: string;
  positionRange: readonly [number, number];
  /** Writer-tagged units for this beat, in draft order. */
  taggedUnitIds: string[];
  /** Draft position of each tagged unit as a fraction of the whole. */
  taggedPositions: number[];
  /** True when at least one tag sits inside the tradition's usual range.
   *  Descriptive only: outside the range is a different choice, and the
   *  report says so in those words. */
  anyTagInUsualRange: boolean;
}

export interface LensFitReport {
  lensId: string;
  lensName: string;
  tradition: string;
  totalUnits: number;
  beats: LensBeatFit[];
  /** Beat names with no writer-tagged counterpart yet. */
  untaggedBeatNames: string[];
  /** Neutral summary sentence; never a score or verdict. */
  summary: string;
}

/** Fit of one lens against the writer's tags over an ordered unit list
 *  (scene/beat ids in draft order). Positions are index fractions. */
export function lensFitReport(
  lens: StructureLens,
  tags: readonly LensTag[],
  orderedUnitIds: readonly string[],
): LensFitReport {
  const positionOf = new Map(orderedUnitIds.map((id, i) => [id, i]));
  const total = orderedUnitIds.length;
  const fraction = (index: number) => (total <= 1 ? 0 : index / (total - 1));
  const beats: LensBeatFit[] = lens.beats.map((b) => {
    const tagged = tags
      .filter((t) => t.lensId === lens.id && t.beatId === b.id && positionOf.has(t.unitId))
      .sort((x, y) => (positionOf.get(x.unitId) as number) - (positionOf.get(y.unitId) as number));
    const positions = tagged.map((t) => fraction(positionOf.get(t.unitId) as number));
    return {
      beatId: b.id,
      beatName: b.name,
      positionRange: b.positionRange,
      taggedUnitIds: tagged.map((t) => t.unitId),
      taggedPositions: positions,
      anyTagInUsualRange: positions.some(
        (p) => p >= b.positionRange[0] - 1e-9 && p <= b.positionRange[1] + 1e-9),
    };
  });
  const untaggedBeatNames = beats
    .filter((b) => b.taggedUnitIds.length === 0)
    .map((b) => b.beatName);
  const taggedCount = beats.length - untaggedBeatNames.length;
  const summary = total === 0
    ? `No units yet to view through the ${lens.name} lens (${lens.tradition}).`
    : `${taggedCount} of ${beats.length} ${lens.name} beats have a writer-tagged counterpart. ` +
      (untaggedBeatNames.length > 0
        ? `Without a counterpart so far: ${untaggedBeatNames.join(", ")}. ` +
          "That may be a deliberate shape; this lens is one tradition's description, not a requirement."
        : "Every beat in this lens has a counterpart; where each sits relative to the usual range is listed per beat.");
  return {
    lensId: lens.id, lensName: lens.name, tradition: lens.tradition,
    totalUnits: total, beats, untaggedBeatNames, summary,
  };
}

/** Side-by-side reports for several lenses. Order follows the request;
 *  no report is ranked against another. Unknown ids are skipped. */
export function compareLenses(
  lensIds: readonly string[],
  tags: readonly LensTag[],
  orderedUnitIds: readonly string[],
): LensFitReport[] {
  return lensIds
    .map(lensById)
    .filter((l): l is StructureLens => l !== null)
    .map((lens) => lensFitReport(lens, tags, orderedUnitIds));
}

export interface LensOverlayMarker {
  beatId: string;
  beatName: string;
  /** Inclusive unit-index range where this tradition usually places the
   *  beat, for grid/board overlay lanes. Approximate by construction. */
  startUnit: number;
  endUnit: number;
}

export function lensOverlay(lens: StructureLens, totalUnits: number): LensOverlayMarker[] {
  if (totalUnits <= 0) return [];
  const last = totalUnits - 1;
  return lens.beats.map((b) => ({
    beatId: b.id,
    beatName: b.name,
    startUnit: Math.max(0, Math.min(last, Math.round(b.positionRange[0] * last))),
    endUnit: Math.max(0, Math.min(last, Math.round(b.positionRange[1] * last))),
  }));
}
