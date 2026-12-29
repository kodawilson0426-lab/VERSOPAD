// VersoPad body-word depth — descriptive body wording for the
// Word Lab. Original logic and authored tables; every gloss and
// note below is written for this module, and no dictionary text,
// anatomy atlas, medical reference, or external asset is copied.
//
// What this module reads, descriptively:
//
//   - an authored catalog of body wording in ten kinds — the
//     whole body (body, frame, stature, skeleton), head and face
//     (skull, brow, eye, jaw, throat), torso (chest, waist, rib
//     cage, shoulder blade), limbs (arm, thigh, knee, calf),
//     extremities (hand, thumb, fingertip, sole, heel), surface
//     (skin, scar, freckle, callus, tattoo), internal parts
//     (heart, lung, nerve, artery, spinal cord), substances
//     (blood, sweat, tears, saliva, adrenaline), sensation and
//     function (breath, pulse, ache, hunger, fever, heartbeat),
//     and gesture and posture (stance, gait, shrug, nod, eye
//     contact) — each with a body region, a visibility, a
//     register note, a pairing (paired, single, multiple), and
//     the senses the same spelling can carry;
//   - the forms actually present in a passage: plain words,
//     plurals and possessives (eyes, the heart's rhythm),
//     phrases (rib cage, vocal cords, body language), modifier
//     phrases (trembling left hand, bare feet), side phrases
//     (left eye, right foot), possessive phrases (her hand,
//     mother's shoulder), hyphenated compounds (goose-bumps is
//     catalogued, ember-skin is a candidate), abbreviations
//     (BMI, BP, CPR), derived forms (bodily, heartless,
//     breathless), and measurement phrases (six feet tall,
//     five foot six, 72 bpm, about 37 degrees);
//   - passage texture: visible surface beside internal parts,
//     felt sensation beside seen gesture, paired and sided
//     wording beside whole-body wording, figurative body idioms
//     (cold feet, by heart) beside literal anatomy, and the
//     roles body forms play — bearer-marked (her hand),
//     location (in her chest), source (from his mouth),
//     destination (to her lips), instrument (with his hands),
//     proximity, comparison — read off the words in front of
//     them;
//   - ambiguity: head the body part beside head the leader and
//     head the verb, face beside the clock face and face the
//     music, eye beside the needle's eye and the storm's eye,
//     ear of corn, mouth of the river, neck of the bottle,
//     temple the building, crown, pupil the student, iris the
//     flower, cheek as impudence, shoulder of the road, chest
//     the box, back, hip, rib, spine of a book, heart the core
//     and the card suit, stomach as appetite, gut as courage,
//     nerve as audacity, blood as lineage, skin of the fruit,
//     palm the tree, nail the fastener, foot the unit and the
//     base, sole the fish and the shoe, heel of the shoe, calf
//     the young cow, arm of the chair, hand of the clock, leg
//     of the table, joint, organ, tissue the paper, cell,
//     vessel the ship, frame, figure, build, constitution the
//     document, flesh of the fruit, pulse the legume, tear the
//     rip beside tear the droplet, spit, bile as anger, humor
//     the fluid beside humor the comedy, and capitalized
//     spellings that also serve as surnames (Heart arrived,
//     Cheek smiled). Every candidate stays open; nearby cue
//     words and the shape of the construction are counted as a
//     lean, never a ruling, unless the caller supplies their
//     own knowledge.
//
// Descriptive, never prescriptive: a passage of nothing but
// hands, a passage that stays on the skin, a passage of pulse
// and fever readings, and a passage where every body word is
// figurative are all textures this module can name and count.
// It produces no quality verdict, no health reading, no
// diagnosis, and no suggested replacements; the catalog
// listings name how a body can be worded, not how a passage
// ought to word it, and a measurement phrase is read as a
// shape in the text, never checked against any body.
//
// Honesty rules, mirroring placeWordDepth.ts and colorDepth.ts:
// - A spelling with a body reading is not proof the body
//   reading is the one at work ("foot the bill", "the clock
//   face", "a palm tree"). Such occurrences are labelled
//   ambiguous candidates, counted apart from settled body
//   forms, and can be left out by the caller.
// - A capitalized body word mid-sentence may be a surname
//   (Heart arrived). That possibility is flagged as a
//   candidate reading, never asserted.
// - An unknown hyphenated compound ending in a known body
//   word (ember-skin) is flagged as a candidate compound: the
//   shape suggests body work, the catalog cannot confirm it.
// - Figurative idioms built from body words (cold feet, by
//   heart, skin deep) are catalogued as figurative, so a
//   passage full of them is not counted as anatomy.
// - Profiles state their shares and their small-sample
//   status, so three body words are never dressed up as a
//   portrait.
// - The caller's own body lexicon wins over the built-in
//   catalog form for form: a coined or fictional body word
//   (a tidegill, a starvein) is the writer's to tag, exactly
//   as in placeWordDepth.ts.
//
// Scope: English body wording. Ordinary verbs of motion with
// no body word attached (walked, ran standing alone), emotion
// words with no body reading (sad, glad), and clothing words
// (hat, glove, shoe standing alone) are out of scope; a shoe
// enters only through its body-named parts (sole, heel) when
// those spellings appear. Pure functions only: no storage, no
// DOM, no clock, no randomness. PRIVACY: same limit as
// codex.ts — callers must not compute or store body profiles
// for locked private documents.

import { clampLimit } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const BODY_TABLES_VERSION = "body-depth-1";
export const BODY_TABLES_REVIEW_DUE = "2027-12-29";

/** The ten kinds of body wording this module distinguishes. */
export type BodyWordKind =
  | "whole"
  | "head-face"
  | "torso"
  | "limb"
  | "extremity"
  | "surface"
  | "internal"
  | "substance"
  | "sensation"
  | "gesture";

export const BODY_WORD_KINDS: readonly BodyWordKind[] = [
  "whole", "head-face", "torso", "limb", "extremity",
  "surface", "internal", "substance", "sensation", "gesture",
];

export interface BodyWordKindInfo {
  kind: BodyWordKind;
  label: string;
  description: string;
}

export const BODY_WORD_KIND_INFO: readonly BodyWordKindInfo[] = [
  { kind: "whole", label: "Whole body", description: "The body taken entire or in outline: body, frame, figure, stature, skeleton, bearing. Whole-body wording frames a person before any part is named." },
  { kind: "head-face", label: "Head and face", description: "Head, face, and their features: skull, brow, eye, ear, nose, mouth, jaw, throat. Head-and-face wording is where looking, speaking, and being recognized gather." },
  { kind: "torso", label: "Torso", description: "The trunk and its landmarks: chest, back, waist, hip, rib cage, shoulder blade. Torso wording carries breath, posture, and the center a gesture turns around." },
  { kind: "limb", label: "Limb", description: "Arms and legs and their segments and joints: upper arm, elbow, thigh, knee, shin, calf. Limb wording is reach and stride, the body's levers in motion." },
  { kind: "extremity", label: "Extremity", description: "Hands and feet and their small parts: palm, thumb, fingertip, knuckle, sole, heel, toe. Extremity wording is touch and footing, where the body meets the world." },
  { kind: "surface", label: "Surface", description: "Skin and what shows on it: complexion, pore, scar, freckle, callus, tattoo. Surface wording is the visible record a body carries into every scene." },
  { kind: "internal", label: "Internal", description: "Parts inside the surface: heart, lung, brain, nerve, artery, spinal cord. Internal wording names what a passage cannot see and must infer, hear, or imagine." },
  { kind: "substance", label: "Substance", description: "What the body makes and moves: blood, sweat, tears, saliva, breath's moisture, adrenaline. Substance wording crosses the surface and leaves evidence behind." },
  { kind: "sensation", label: "Sensation and function", description: "What the body does and feels from inside: breath, pulse, ache, hunger, fever, shiver. Sensation wording is the body's own report, felt before it is seen." },
  { kind: "gesture", label: "Gesture and posture", description: "How the body is held and moved for others to read: stance, gait, shrug, nod, bow, eye contact. Gesture wording is the body as signal, deliberate or not." },
];

/** Where on or in the body a word sits. */
export type BodyRegion =
  | "head"
  | "neck"
  | "torso"
  | "arm"
  | "hand"
  | "leg"
  | "foot"
  | "whole"
  | "internal"
  | "unspecified";

export const BODY_REGIONS: readonly BodyRegion[] = [
  "head", "neck", "torso", "arm", "hand", "leg", "foot",
  "whole", "internal", "unspecified",
];

export interface BodyRegionInfo {
  region: BodyRegion;
  label: string;
  description: string;
}

export const BODY_REGION_INFO: readonly BodyRegionInfo[] = [
  { region: "head", label: "Head", description: "Skull, face, and features above the neck: brow, eye, mouth, jaw. Head wording concentrates identity and expression in a small compass." },
  { region: "neck", label: "Neck", description: "The column between head and shoulders: throat, nape, Adam's apple, vocal cords. Neck wording is a narrow passage for breath, voice, and swallowing." },
  { region: "torso", label: "Torso", description: "Chest, back, waist, and hips: rib cage, spine, flank, pelvis. Torso wording holds the organs' housing and the body's center of balance." },
  { region: "arm", label: "Arm", description: "Shoulder to wrist: upper arm, elbow, forearm, bicep. Arm wording is reach, lift, and embrace, ending where the hand begins." },
  { region: "hand", label: "Hand", description: "Wrist to fingertip: palm, thumb, knuckle, fingernail, fist. Hand wording is grip, craft, and touch at the finest scale the body offers." },
  { region: "leg", label: "Leg", description: "Hip to ankle: thigh, knee, shin, calf, hamstring. Leg wording is stance and stride, the columns a scene stands and moves on." },
  { region: "foot", label: "Foot", description: "Ankle to toe: sole, heel, arch, instep, toenail. Foot wording is contact with the ground, bare or shod, and the prints it leaves." },
  { region: "whole", label: "Whole", description: "No single region: body, frame, stature, skin taken entire, posture. Whole wording treats the person as one surface or one outline." },
  { region: "internal", label: "Internal", description: "Inside the surface wherever it sits: heart, lung, artery, gland, marrow. Internal wording is placed by system rather than by outline." },
  { region: "unspecified", label: "Unspecified", description: "The word itself does not settle a region: ache, fatigue, gesture, tissue. The neighbors in the sentence supply the place." },
];

/** How a body word meets an observer: seen, felt, heard, hidden. */
export type BodyVisibility =
  | "visible"
  | "partly-visible"
  | "internal"
  | "felt"
  | "audible"
  | "unspecified";

export const BODY_VISIBILITIES: readonly BodyVisibility[] = [
  "visible", "partly-visible", "internal", "felt", "audible",
  "unspecified",
];

export interface BodyVisibilityInfo {
  visibility: BodyVisibility;
  label: string;
  description: string;
}

export const BODY_VISIBILITY_INFO: readonly BodyVisibilityInfo[] = [
  { visibility: "visible", label: "Visible", description: "Open to an observer's eye: face, hand, scar, stance. Visible wording is what a scene can show without entering the body." },
  { visibility: "partly-visible", label: "Partly visible", description: "Seen at openings or through movement: tongue, teeth, throat, ribs under skin. Partly-visible wording crosses the surface in glimpses." },
  { visibility: "internal", label: "Internal", description: "Hidden inside: liver, marrow, spinal cord, gland. Internal wording is known by inference, instrument, or imagination, not by looking." },
  { visibility: "felt", label: "Felt", description: "Reported from inside: ache, hunger, nausea, numbness, fatigue. Felt wording belongs to the bearer first and reaches others as report or behavior." },
  { visibility: "audible", label: "Audible", description: "Heard as much as seen or felt: breath, heartbeat, cough, sigh, stomach's growl. Audible wording lets a quiet room carry the body." },
  { visibility: "unspecified", label: "Unspecified", description: "The word does not settle how it is met: tissue, cell, strength, form. Neighbors in the sentence do that work." },
];

/**
 * The social weather a body word tends to travel in. A
 * register note describes where readers usually meet a form;
 * using it elsewhere is a choice with an effect.
 */
export type BodyRegister =
  | "neutral"
  | "everyday"
  | "literary"
  | "formal"
  | "technical"
  | "archaic"
  | "colloquial";

export const BODY_REGISTERS: readonly BodyRegister[] = [
  "neutral", "everyday", "literary", "formal", "technical",
  "archaic", "colloquial",
];

export interface BodyRegisterInfo {
  register: BodyRegister;
  label: string;
  description: string;
}

export const BODY_REGISTER_INFO: readonly BodyRegisterInfo[] = [
  { register: "neutral", label: "Neutral", description: "At home in most written registers: hand, eye, back, breath. The wording reads as plain naming rather than voice." },
  { register: "everyday", label: "Everyday", description: "Kitchen, workplace, and diary naming: belly, funny bone, goose bumps, aches. The part named is one the reader has pointed at on a schedule." },
  { register: "literary", label: "Literary", description: "Wording chosen for sound and atmosphere: brow, nape, mortal coil, the flesh. The name does scene-setting work beside its naming work." },
  { register: "formal", label: "Formal", description: "Ceremony, law, and official description: remains, stature, constitution, bearing. The body arrives with occasion or record attached." },
  { register: "technical", label: "Technical", description: "Clinical and anatomical naming: sternum, scapula, trachea, hemoglobin, BMI. These names pin a part for people who study or treat it." },
  { register: "archaic", label: "Archaic", description: "Older body dress: humors, the bowels as pity, carcass, sinew in some rooms. The word marks a period voice or an old-fashioned narrator on sight." },
  { register: "colloquial", label: "Colloquial", description: "Informal naming with a wink in it: abs, pinky, potbelly, spare tire. The wording carries familiarity, teasing, or a speaker's ease." },
];

/** Whether a part comes in a pair, singly, or in a set. */
export type BodyPairing =
  | "paired"
  | "single"
  | "multiple"
  | "unspecified";

export const BODY_PAIRINGS: readonly BodyPairing[] = [
  "paired", "single", "multiple", "unspecified",
];

export interface BodyPairingInfo {
  pairing: BodyPairing;
  label: string;
  description: string;
}

export const BODY_PAIRING_INFO: readonly BodyPairingInfo[] = [
  { pairing: "paired", label: "Paired", description: "One on each side: eyes, ears, hands, knees, lungs, kidneys. Paired wording invites left and right, and the small asymmetries between them." },
  { pairing: "single", label: "Single", description: "One of its kind in the body: nose, mouth, heart, spine, navel. Single wording sits on or near the midline and anchors a description." },
  { pairing: "multiple", label: "Multiple", description: "A set of many: fingers, teeth, ribs, vertebrae, pores. Multiple wording counts, spreads, and patterns across a region." },
  { pairing: "unspecified", label: "Unspecified", description: "The word does not settle a count: skin, blood, ache, posture. The sentence around it supplies whatever number is in view." },
];

/** Finer surface dress of a body form in a passage. */
export type BodyFormStyle =
  | "plain-word"
  | "plural"
  | "possessive"
  | "spaced-phrase"
  | "hyphenated-compound"
  | "modifier-phrase"
  | "side-phrase"
  | "possessive-phrase"
  | "abbreviation"
  | "derived"
  | "measurement-phrase"
  | "candidate-compound";

export const BODY_FORM_STYLES: readonly BodyFormStyle[] = [
  "plain-word", "plural", "possessive", "spaced-phrase",
  "hyphenated-compound", "modifier-phrase", "side-phrase",
  "possessive-phrase", "abbreviation", "derived",
  "measurement-phrase", "candidate-compound",
];

/**
 * The role a body form plays in its clause, read off the
 * words in front of it. A candidate reading of surface
 * shape, not a parse of the whole sentence.
 */
export type BodyRole =
  | "bearer"
  | "location"
  | "source"
  | "destination"
  | "instrument"
  | "proximity"
  | "comparison"
  | "standalone";

export const BODY_ROLES: readonly BodyRole[] = [
  "bearer", "location", "source", "destination", "instrument",
  "proximity", "comparison", "standalone",
];

export interface BodyRoleInfo {
  role: BodyRole;
  label: string;
  description: string;
}

export const BODY_ROLE_INFO: readonly BodyRoleInfo[] = [
  { role: "bearer", label: "Bearer-marked", description: "A possessor names whose part it is: her hand, mother's shoulder, the heart's rhythm. Bearer wording ties the part to a person before anything happens to it." },
  { role: "location", label: "Location", description: "The part as a place something sits in or on: in her chest, on his skin, inside the rib cage. Location wording makes the body a setting." },
  { role: "source", label: "Source", description: "The part something comes from: from his mouth, out of her lungs, off his brow. Source wording carries breath, voice, and sweat outward." },
  { role: "destination", label: "Destination", description: "The part something moves to: to her lips, into his ear, onto her shoulder. Destination wording aims a gesture, a sound, or a touch." },
  { role: "instrument", label: "Instrument", description: "The part doing the work: with his hands, by her own hand, through clenched teeth. Instrument wording credits the part with the act." },
  { role: "proximity", label: "Proximity", description: "The part something sits near or against: beside her cheek, against his ribs, near the heart. Proximity wording places by neighbor on the body's map." },
  { role: "comparison", label: "Comparison", description: "The part as a standard of likeness: like a fist, as cold as bone. Comparison wording borrows the body's familiarity to size something else." },
  { role: "standalone", label: "Standalone", description: "No role-marking word in front: the hand shook, a heartbeat sounded. The part stands as subject, object, or topic in its own right." },
];

/** Grammatical dress a reading of a spelling can wear. */
export type BodyGrammar =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "name"
  | "other";

/** One reading a body spelling can carry. Several = ambiguous. */
export interface BodySense {
  /** Stable id within the entry, e.g. "organ", "card-suit". */
  id: string;
  label: string;
  /** What the reading points at, in this module's own words. */
  gloss: string;
  /**
   * Nearby words that tend to travel with this reading. Counted
   * as a lean in a passage, never as a ruling.
   */
  cues: readonly string[];
  /** True when this reading is itself a body reading. */
  bodily: boolean;
  /** Grammatical dress of this reading, when it matters. */
  grammar: BodyGrammar;
  /**
   * Surface spellings this reading belongs to, when it belongs
   * to one spelling only (the unit reading of ft). Absent
   * means every spelling of the entry.
   */
  surfaces?: readonly string[];
  /**
   * Capitalization this reading travels in, when case carries
   * the distinction (a capitalized surname beside a lower-case
   * body word). Sentence-initial capitals count as either case.
   */
  capitalization?: "capitalized" | "lowercase";
  /**
   * Context that activates this reading. A gated reading stays
   * out of the counts until its context appears, so the verb
   * reading of foot stays out of "her foot" and enters only
   * in "foot the bill".
   */
  gate?: {
    preceding?: readonly string[];
    following?: readonly string[];
    cuesAny?: readonly string[];
  };
}

export interface BodyCatalogEntry {
  /** Stable id, e.g. "rib-cage", "adams-apple", "cold-feet". */
  id: string;
  /** Canonical display form, e.g. "rib cage", "Adam's apple". */
  display: string;
  /** Other surface spellings seen ("moustache", "oesophagus"). */
  variants: readonly string[];
  /** Abbreviated spellings ("BMI", "BP", "CPR"), when any exist. */
  abbreviations: readonly string[];
  kind: BodyWordKind;
  region: BodyRegion;
  visibility: BodyVisibility;
  register: BodyRegister;
  pairing: BodyPairing;
  /** Grammatical dress of the primary body reading. */
  grammar: BodyGrammar;
  /** True for figurative idioms built from body words. */
  figurative: boolean;
  /** Pieces of a phrase ("rib cage" -> ["rib", "cage"]). */
  components: readonly string[];
  /** Head body word of a phrase ("rib cage" -> "cage"), else null. */
  headForm: string | null;
  /** Authored gloss of the body reading, in this module's words. */
  gloss: string;
  /** Every reading this spelling commonly carries, body first. */
  senses: readonly BodySense[];
  /** Register / usage note, in plain terms. Descriptive only. */
  note: string;
  /** Ambiguity note, when one spelling carries several readings. */
  ambiguityNote?: string;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ---------------------------------------------------------------------------
// Authored senses: the other work a body spelling does
// ---------------------------------------------------------------------------

interface SenseExtra {
  bodily?: boolean;
  grammar?: BodyGrammar;
  surfaces?: readonly string[];
  capitalization?: "capitalized" | "lowercase";
  gate?: BodySense["gate"];
}

function sense(
  id: string, label: string, gloss: string,
  cues: readonly string[] = [], extra: SenseExtra = {},
): BodySense {
  return {
    id, label, gloss, cues,
    bodily: extra.bodily ?? false,
    grammar: extra.grammar ?? "noun",
    ...(extra.surfaces ? { surfaces: extra.surfaces } : {}),
    ...(extra.capitalization
      ? { capitalization: extra.capitalization } : {}),
    ...(extra.gate ? { gate: extra.gate } : {}),
  };
}

/** Words that tend to travel with a body reading of any spelling. */
const BODY_CUES: readonly string[] = [
  "her", "his", "their", "my", "your", "our", "its", "left",
  "right", "both", "bare", "aching", "trembling", "shaking",
  "swollen", "broken", "sore", "stiff", "warm", "cold", "wet",
  "dry", "pale", "skin", "bone", "muscle", "blood", "breath",
  "body", "flesh", "pain", "hurt", "touched", "raised",
  "lowered", "clenched", "folded", "crossed",
];

/**
 * Non-body (and second body) readings, by display form. The
 * primary body reading is built from the entry's gloss and
 * always listed first; these are the readings that pull a
 * spelling away from the body, or toward a second body part.
 */
const OTHER_SENSES: Record<string, readonly BodySense[]> = {
  body: [
    sense("main-part", "main part of a thing",
      "the main part of a letter, a vehicle, or a body of water, as in the body of the text",
      ["text", "letter", "water", "evidence", "work", "of"]),
    sense("group", "organized group",
      "an organized group of people, as in a governing body or a student body",
      ["governing", "student", "legislative", "advisory", "members"]),
    sense("corpse", "dead body",
      "a dead person or animal, as in they found a body by the river",
      ["found", "dead", "river", "identified", "buried"],
      { bodily: true }),
  ],
  flesh: [
    sense("fruit-flesh", "fruit flesh",
      "the soft edible part of a fruit, as in the flesh of the peach",
      ["peach", "melon", "fruit", "ripe", "sweet", "mango"]),
    sense("verb-flesh-out", "verb: flesh out",
      "to add detail to a plan or story, as in flesh out the outline",
      ["out", "outline", "plan", "story", "detail", "details"],
      { grammar: "verb", gate: { following: ["out"] } }),
  ],
  frame: [
    sense("picture-frame", "picture or window frame",
      "the border around a picture, window, or door, as in a wooden frame",
      ["picture", "window", "door", "wooden", "photo", "painting"]),
    sense("verb-frame", "verb: frame or accuse",
      "to border a picture, or to accuse falsely, as in frame the photograph or frame an innocent man",
      ["photograph", "picture", "innocent", "question", "debate"],
      { grammar: "verb" }),
  ],
  figure: [
    sense("number", "number or amount",
      "a number or amount, as in a six-figure salary or the figures add up",
      ["salary", "add", "total", "percent", "sales", "round"]),
    sense("diagram", "diagram",
      "a diagram or illustration in a book, as in figure three shows the valve",
      ["shows", "diagram", "illustration", "three", "below", "above"]),
    sense("verb-figure", "verb: work out",
      "to work something out or suppose, as in figure out the cost",
      ["out", "cost", "how", "why", "reckon"],
      { grammar: "verb", gate: { following: ["out"] } }),
  ],
  build: [
    sense("verb-build", "verb: construct",
      "to construct something, as in build a house or build a fire",
      ["house", "fire", "wall", "bridge", "nest", "career"],
      { grammar: "verb" }),
  ],
  constitution: [
    sense("document", "governing document",
      "the written rules that govern a state or group, as in the constitution forbids it",
      ["forbids", "amendment", "rights", "state", "article", "law"]),
  ],
  trunk: [
    sense("tree-trunk", "tree trunk",
      "the main stem of a tree, as in the trunk of the oak",
      ["tree", "oak", "pine", "bark", "roots", "branches"]),
    sense("luggage", "luggage chest",
      "a large chest for clothes, or a car's luggage space, as in pack the trunk",
      ["pack", "car", "clothes", "luggage", "boot", "suitcase"]),
    sense("elephant-trunk", "elephant's trunk",
      "the long nose of an elephant, as in the elephant raised its trunk",
      ["elephant", "raised", "curled", "sprayed"],
      { bodily: true }),
  ],
  shape: [
    sense("geometric-shape", "geometric shape",
      "the outline of a thing, as in the shape of a circle or a strange shape in the fog",
      ["circle", "square", "fog", "strange", "geometric", "triangle"]),
    sense("condition", "condition",
      "the condition something is in, as in the car is in good shape",
      ["good", "bad", "great", "terrible", "in"]),
  ],
  form: [
    sense("document-form", "document to fill in",
      "a printed document with blanks, as in fill in the form",
      ["fill", "sign", "application", "tax", "blank", "office"]),
    sense("kind", "kind or type",
      "a kind or type of something, as in a form of government",
      ["government", "art", "energy", "of", "other"]),
  ],
  outline: [
    sense("plan-outline", "plan outline",
      "a summary plan of a text or talk, as in an outline of the essay",
      ["essay", "talk", "chapter", "summary", "draft", "plan"]),
  ],
  remains: [
    sense("leftover", "what is left",
      "what is left of a meal, a building, or a day, as in the remains of dinner",
      ["dinner", "meal", "building", "day", "castle", "feast"]),
  ],
  head: [
    sense("leader", "leader or chief",
      "the person in charge, as in head of the department or head teacher",
      ["department", "teacher", "school", "state", "office", "of"]),
    sense("top-end", "top or front end",
      "the top or front end of a thing, as in the head of the table or the head of the bed",
      ["table", "bed", "stairs", "page", "line", "queue"]),
    sense("foam", "foam on a drink",
      "the foam on beer or a poured drink, as in a thick head on the ale",
      ["beer", "ale", "foam", "poured", "glass", "thick"]),
    sense("verb-head", "verb: go toward",
      "to go in a direction, as in head home or head north before dark",
      ["home", "north", "south", "east", "west", "toward", "towards", "out", "back"],
      { grammar: "verb",
        gate: { following: ["home", "north", "south", "east",
          "west", "toward", "towards", "out", "back", "to"] } }),
  ],
  face: [
    sense("clock-face", "clock or dial face",
      "the front surface of a clock, watch, or dial, as in the clock face glowed",
      ["clock", "watch", "dial", "hands", "glowed", "numbers"]),
    sense("surface-side", "surface or side",
      "the surface or side of a thing, as in the face of the cliff or the face of the card",
      ["cliff", "card", "rock", "building", "mountain", "coin"]),
    sense("typeface", "typeface",
      "a style of printed letters, as in a bold face for the headline",
      ["bold", "type", "headline", "font", "printed", "letters"]),
    sense("verb-face", "verb: confront",
      "to confront or turn toward, as in face the music or face the crowd",
      ["music", "crowd", "facts", "truth", "consequences", "east", "wall"],
      { grammar: "verb" }),
  ],
  skull: [
    sense("skull-symbol", "skull as symbol",
      "the skull as an emblem of death or danger, as in a skull and crossbones flag",
      ["crossbones", "flag", "pirate", "poison", "emblem", "danger"]),
  ],
  brow: [
    sense("hill-brow", "brow of a hill",
      "the top edge of a hill or slope, as in the brow of the hill above the town",
      ["hill", "slope", "town", "above", "ridge", "cliff"]),
  ],
  eye: [
    sense("needle-eye", "eye of a needle",
      "the hole in a needle thread passes through, as in thread the eye of the needle",
      ["needle", "thread", "sewing", "camel"]),
    sense("storm-eye", "eye of a storm",
      "the calm center of a storm, as in the eye of the hurricane passed over",
      ["storm", "hurricane", "calm", "center", "centre", "passed"]),
    sense("verb-eye", "verb: watch closely",
      "to watch with interest or suspicion, as in eye the door or eye the last slice",
      ["door", "slice", "prize", "suspicion", "cake", "exit"],
      { grammar: "verb" }),
  ],
  pupil: [
    sense("student", "student",
      "a student at a school, as in every pupil in the class raised a hand",
      ["class", "school", "teacher", "lesson", "raised", "former"]),
  ],
  iris: [
    sense("flower", "iris flower",
      "a tall garden flower with sword leaves, as in purple irises by the fence",
      ["flower", "garden", "purple", "fence", "bloomed", "bed"]),
  ],
  ear: [
    sense("corn-ear", "ear of corn",
      "the grain-bearing head of corn or wheat, as in an ear of corn on the stalk",
      ["corn", "wheat", "stalk", "grain", "field", "harvest"]),
    sense("handle-ear", "handle loop",
      "a loop or handle on a vessel, as in the ears of the jug",
      ["jug", "pot", "vessel", "handle", "cup"]),
    sense("musical-ear", "ear for music",
      "a talent for hearing pitch or language, as in an ear for music",
      ["music", "pitch", "language", "tune", "accent", "for"]),
  ],
  nose: [
    sense("aircraft-nose", "nose of a vehicle",
      "the front end of an aircraft or vehicle, as in the nose of the plane dipped",
      ["plane", "aircraft", "car", "dipped", "pointed", "down"]),
    sense("verb-nose", "verb: pry or sniff",
      "to pry or move carefully forward, as in nose around the office or nose into traffic",
      ["around", "into", "office", "traffic", "affairs", "business"],
      { grammar: "verb",
        gate: { following: ["around", "into", "about"] } }),
    sense("scent-talent", "nose for scent or news",
      "a talent for scent or for finding things out, as in a nose for news",
      ["news", "wine", "trouble", "bargain", "for", "scent"]),
  ],
  mouth: [
    sense("river-mouth", "mouth of a river or cave",
      "the opening where a river meets the sea, or a cave opens, as in the mouth of the cave",
      ["river", "cave", "sea", "tunnel", "harbor", "harbour", "bay"]),
    sense("container-mouth", "mouth of a container",
      "the opening of a bottle, jar, or bag, as in the mouth of the bottle",
      ["bottle", "jar", "bag", "vase", "wide", "narrow"]),
    sense("verb-mouth", "verb: shape words silently",
      "to shape words without sound, or speak insincerely, as in mouth the lyrics",
      ["lyrics", "words", "silently", "platitudes", "along"],
      { grammar: "verb" }),
  ],
  lip: [
    sense("edge-lip", "lip as an edge",
      "the edge of a cup, crater, or wound, as in the lip of the crater",
      ["crater", "cup", "wound", "bowl", "edge", "glass"]),
    sense("impudence", "impudent talk",
      "impudent talk in informal dress, as in none of your lip",
      ["none", "your", "gave", "sass", "cheek", "backtalk"]),
  ],
  tooth: [
    sense("gear-tooth", "tooth of a gear or comb",
      "one of the projections on a gear, saw, or comb, as in the teeth of the saw",
      ["gear", "saw", "comb", "zipper", "cog", "blade"]),
    sense("taste-tooth", "taste for something",
      "a taste or appetite in set phrases, as in a sweet tooth",
      ["sweet", "for", "candy", "cake", "chocolate"]),
  ],
  tongue: [
    sense("language", "language",
      "a language, as in her mother tongue or a foreign tongue",
      ["mother", "foreign", "native", "language", "spoke", "ancient"]),
    sense("shoe-tongue", "tongue of a shoe",
      "the flap under a shoe's laces, as in the tongue of the shoe slipped sideways",
      ["shoe", "laces", "boot", "sneaker", "slipped", "sideways"]),
    sense("bell-tongue", "tongue of a bell",
      "the clapper inside a bell, as in the tongue of the bell struck noon",
      ["bell", "clapper", "struck", "noon", "tower"]),
  ],
  cheek: [
    sense("impudence", "impudence",
      "impudent boldness, as in the cheek of it or cheeky remarks in older dress",
      ["cheeky", "nerve", "impudence", "remarks", "boldness", "of"]),
  ],
  jaw: [
    sense("tool-jaws", "jaws of a tool or trap",
      "the gripping parts of a tool, trap, or vise, as in the jaws of the trap snapped shut",
      ["trap", "vise", "vice", "pliers", "snapped", "shut", "death"]),
    sense("verb-jaw", "verb: talk at length",
      "to talk at length in informal dress, as in jawing on the porch all evening",
      ["porch", "evening", "jawing", "talked", "hours"],
      { grammar: "verb" }),
  ],
  temple: [
    sense("building", "temple building",
      "a building for worship, as in the temple on the hill opened at dawn",
      ["hill", "worship", "priests", "columns", "dawn", "ancient", "shrine"]),
  ],
  crown: [
    sense("royal-crown", "royal crown",
      "the circlet a ruler wears, and by extension the monarchy, as in the crown jewels",
      ["jewels", "king", "queen", "royal", "throne", "golden"]),
    sense("tooth-crown", "crown of a tooth",
      "the top part of a tooth, or a cap fitted over it, as in the dentist fitted a crown",
      ["dentist", "tooth", "fitted", "porcelain", "molar"],
      { bodily: true }),
    sense("tree-crown", "crown of a tree",
      "the leafy top of a tree, as in the crown of the oak spread wide",
      ["tree", "oak", "leaves", "branches", "spread", "canopy"]),
  ],
  neck: [
    sense("bottle-neck", "neck of a bottle or instrument",
      "the narrow part of a bottle, guitar, or land strip, as in the neck of the bottle",
      ["bottle", "guitar", "violin", "land", "woods", "narrow"]),
    sense("verb-neck", "verb: kiss and cuddle",
      "to kiss and cuddle in dated informal dress, as in necking in the back seat",
      ["necking", "back", "seat", "car", "kissing"],
      { grammar: "verb" }),
  ],
  throat: [
    sense("throat-of-passage", "throat of a passage",
      "a narrow passage or opening, as in the throat of the valley",
      ["valley", "passage", "gorge", "narrow", "channel"]),
  ],
  hair: [
    sense("hair-breadth", "hair as a tiny amount",
      "a tiny amount in set phrases, as in within a hair of winning",
      ["within", "winning", "breadth", "touch", "split"]),
  ],
  chest: [
    sense("box", "storage box",
      "a large box for storage or treasure, as in a chest of drawers or a treasure chest",
      ["drawers", "treasure", "wooden", "lid", "toys", "blankets"]),
  ],
  back: [
    sense("rear-side", "rear side of a thing",
      "the rear side of a chair, book, or building, as in the back of the chair",
      ["chair", "book", "building", "house", "envelope", "door"]),
    sense("adverb-back", "adverb: back, returned",
      "returned or rearward, as in come back or step back",
      ["come", "step", "went", "go", "bring", "take", "look"],
      { grammar: "adverb",
        gate: { preceding: ["come", "step", "went", "go", "bring",
          "take", "look", "turn", "move", "fall", "sit", "stand"] } }),
    sense("verb-back", "verb: support",
      "to support a person or plan, as in back the candidate or back her decision",
      ["candidate", "decision", "plan", "team", "proposal", "winner"],
      { grammar: "verb" }),
  ],
  shoulder: [
    sense("road-shoulder", "shoulder of a road",
      "the strip beside a road where vehicles stop, as in pull onto the shoulder",
      ["road", "pull", "onto", "highway", "car", "gravel", "parked"]),
    sense("meat-shoulder", "shoulder of meat",
      "a cut of meat from the shoulder, as in a shoulder of lamb",
      ["lamb", "pork", "roast", "butcher", "cut", "cooked"]),
    sense("verb-shoulder", "verb: carry or accept",
      "to carry a burden or accept a duty, as in shoulder the blame",
      ["blame", "burden", "responsibility", "cost", "duty", "pack"],
      { grammar: "verb" }),
  ],
  waist: [
    sense("garment-waist", "waist of a garment",
      "the narrow middle part of a dress or trousers, as in the waist of the dress",
      ["dress", "trousers", "skirt", "belt", "elastic", "jeans"]),
  ],
  hip: [
    sense("roof-hip", "hip of a roof",
      "the sloped end of a roof, as in a hip roof over the porch",
      ["roof", "porch", "sloped", "rafters", "house"]),
    sense("fashionable", "fashionable (adjective)",
      "fashionable or aware in informal dress, as in a hip neighborhood cafe",
      ["neighborhood", "cafe", "club", "scene", "young", "cool"],
      { grammar: "adjective" }),
  ],
  belly: [
    sense("belly-of-thing", "belly of a ship or plane",
      "the underside or inside of a ship, plane, or beast, as in the belly of the ship",
      ["ship", "plane", "beast", "whale", "cargo", "inside"]),
    sense("verb-belly", "verb: swell out",
      "to swell outward, as in sails belly in the wind",
      ["sails", "wind", "curtain", "swell", "out"],
      { grammar: "verb" }),
  ],
  rib: [
    sense("umbrella-rib", "rib of an umbrella or vault",
      "a curved support in an umbrella, boat, or vault, as in the ribs of the umbrella",
      ["umbrella", "boat", "vault", "ceiling", "hull", "arch"]),
    sense("verb-rib", "verb: tease",
      "to tease in informal dress, as in ribbing him about the haircut",
      ["ribbing", "tease", "haircut", "joke", "about"],
      { grammar: "verb" }),
    sense("meat-rib", "rib as food",
      "a cut of meat on the rib bone, as in ribs on the grill",
      ["grill", "barbecue", "sauce", "pork", "beef", "cooked"]),
  ],
  spine: [
    sense("book-spine", "spine of a book",
      "the bound edge of a book, as in the title on the spine",
      ["book", "title", "shelf", "bound", "cover", "library"]),
    sense("courage", "courage",
      "courage or resolve in figurative dress, as in he has no spine",
      ["no", "courage", "resolve", "grow", "show", "lack"]),
  ],
  side: [
    sense("side-of-thing", "side of a thing or argument",
      "one surface, edge, team, or position, as in the side of the road or her side of the story",
      ["road", "story", "argument", "team", "other", "both", "left", "right"]),
  ],
  flank: [
    sense("military-flank", "flank of an army",
      "the side of an army or formation, as in the left flank advanced",
      ["army", "advanced", "troops", "attack", "formation", "guard"]),
    sense("verb-flank", "verb: stand at the side",
      "to stand or be placed at the side of, as in flanked by guards",
      ["flanked", "guards", "trees", "columns", "by"],
      { grammar: "verb" }),
  ],
  arm: [
    sense("chair-arm", "arm of a chair or river",
      "the side support of a chair, or a branch of a river or sea, as in the arm of the chair",
      ["chair", "river", "sea", "sofa", "branch", "inlet"]),
    sense("weapon", "weapon",
      "a weapon, usually in the plural, as in arms control or bear arms",
      ["control", "bear", "weapons", "race", "deal", "nuclear"]),
    sense("verb-arm", "verb: equip with weapons",
      "to equip with weapons or prepare, as in arm the guards or arm yourself with facts",
      ["guards", "yourself", "facts", "soldiers", "alarm", "against"],
      { grammar: "verb" }),
  ],
  leg: [
    sense("table-leg", "leg of a table or journey",
      "a support of furniture, or one stage of a journey or contest, as in the leg of the table",
      ["table", "chair", "journey", "race", "stage", "final", "trousers"]),
    sense("verb-leg", "verb: run (leg it)",
      "to run in informal dress, as in leg it to the station",
      ["it", "station", "run", "ran", "home"],
      { grammar: "verb", gate: { following: ["it"] } }),
  ],
  calf: [
    sense("young-cow", "young cow",
      "a young cow or the young of some large animals, as in the calf followed its mother",
      ["cow", "mother", "field", "born", "barn", "elephant", "whale"]),
  ],
  joint: [
    sense("connection", "connection or junction",
      "a place where parts join, as in a pipe joint or a joint account",
      ["pipe", "account", "venture", "custody", "sealed", "welded"]),
    sense("establishment", "place of business (informal)",
      "a bar or eating place in informal dress, as in a burger joint",
      ["burger", "pizza", "bar", "place", "downtown", "little"]),
  ],
  muscle: [
    sense("power", "power or influence",
      "power or influence in figurative dress, as in political muscle",
      ["political", "financial", "flex", "show", "influence", "power"]),
    sense("verb-muscle", "verb: force a way",
      "to force a way in or out, as in muscle in on the deal",
      ["in", "out", "deal", "way", "through"],
      { grammar: "verb", gate: { following: ["in", "out"] } }),
  ],
  bone: [
    sense("bone-object", "bone as material or object",
      "bone as a material or a dog's prize, as in a bone handle or bury a bone",
      ["handle", "dog", "bury", "carved", "china", "dry"]),
    sense("verb-bone-up", "verb: bone up",
      "to study in informal dress, as in bone up on the rules",
      ["up", "rules", "study", "exam", "facts"],
      { grammar: "verb", gate: { following: ["up"] } }),
  ],
  hand: [
    sense("clock-hand", "hand of a clock",
      "a pointer on a clock or dial, as in the minute hand reached twelve",
      ["clock", "minute", "hour", "dial", "twelve", "second"]),
    sense("help", "help or assistance",
      "help, as in give me a hand or a hand with the bags",
      ["give", "help", "bags", "lend", "needed", "with"]),
    sense("worker", "worker",
      "a worker, as in a farm hand or all hands on deck",
      ["farm", "deck", "all", "hired", "ranch", "stage"]),
    sense("handwriting", "handwriting",
      "a style of handwriting, as in a clear hand or her hand on the envelope",
      ["clear", "writing", "envelope", "note", "legible", "copperplate"]),
    sense("verb-hand", "verb: give or pass",
      "to give or pass, as in hand me the letter or hand over the keys",
      ["me", "over", "letter", "keys", "him", "her", "them", "us"],
      { grammar: "verb",
        gate: { following: ["me", "over", "him", "her", "them",
          "us", "it", "down", "out", "in"] } }),
  ],
  palm: [
    sense("tree", "palm tree",
      "a tropical tree with fronds, as in a palm tree by the pool",
      ["tree", "fronds", "pool", "beach", "coconut", "tropical", "shade"]),
    sense("verb-palm", "verb: conceal in the hand",
      "to conceal something in the hand, as in palm the coin",
      ["coin", "card", "conceal", "trick", "magician", "off"],
      { grammar: "verb" }),
  ],
  finger: [
    sense("pointer-finger", "finger as a pointer or strip",
      "a pointer, a strip of land, or a measure of drink, as in a finger of whisky",
      ["whisky", "whiskey", "land", "pointer", "measure", "glass"]),
    sense("verb-finger", "verb: touch or identify",
      "to touch with the fingers, or identify to police in informal dress, as in finger the fabric",
      ["fabric", "silk", "police", "suspect", "cloth", "coins"],
      { grammar: "verb" }),
  ],
  thumb: [
    sense("verb-thumb", "verb: leaf through or hitchhike",
      "to leaf through pages or signal for a ride, as in thumb through the book",
      ["through", "book", "pages", "ride", "lift", "hitchhike"],
      { grammar: "verb", gate: { following: ["through"] } }),
  ],
  nail: [
    sense("fastener", "metal fastener",
      "a metal pin driven into wood, as in hammer a nail into the board",
      ["hammer", "board", "wood", "wall", "bent", "rusty", "driven"]),
    sense("verb-nail", "verb: catch or succeed",
      "to catch, fasten, or do exactly right, as in nail the exam or nail the board down",
      ["exam", "board", "down", "it", "interview", "landing", "thief"],
      { grammar: "verb" }),
  ],
  foot: [
    sense("unit", "unit of length",
      "a unit of length, as in six feet tall or a foot of snow",
      ["tall", "snow", "long", "wide", "deep", "inches", "high", "six", "five"]),
    sense("base", "base or bottom",
      "the base or bottom of a thing, as in the foot of the stairs or the foot of the mountain",
      ["stairs", "mountain", "bed", "page", "hill", "table", "cliff"]),
    sense("verb-foot", "verb: pay",
      "to pay, as in foot the bill for dinner",
      ["bill", "dinner", "cost", "tab", "expense"],
      { grammar: "verb",
        gate: { following: ["the", "a", "an"] } }),
  ],
  sole: [
    sense("fish", "sole the fish",
      "a flat fish eaten as food, as in grilled sole with lemon",
      ["fish", "grilled", "lemon", "fillet", "dinner", "cooked"]),
    sense("shoe-sole", "sole of a shoe",
      "the underside of a shoe, as in the sole of the shoe wore thin",
      ["shoe", "boot", "wore", "thin", "rubber", "leather", "sneaker"]),
    sense("only", "only (adjective)",
      "the only one, as in the sole survivor or sole purpose",
      ["survivor", "purpose", "reason", "heir", "owner", "responsibility"],
      { grammar: "adjective" }),
  ],
  heel: [
    sense("shoe-heel", "heel of a shoe",
      "the raised back part of a shoe, as in a broken heel or high heels",
      ["shoe", "broken", "high", "heels", "stiletto", "boot", "wore"]),
    sense("bread-heel", "heel of a loaf",
      "the end slice of a loaf, as in the heel of the bread",
      ["bread", "loaf", "slice", "end", "crust"]),
    sense("verb-heel", "verb: follow at heel",
      "to follow closely, said of a dog, as in the dog learned to heel",
      ["dog", "learned", "command", "follow", "obedience"],
      { grammar: "verb" }),
  ],
  toe: [
    sense("verb-toe", "verb: toe the line",
      "to conform in set phrases, as in toe the line at work",
      ["line", "party", "conform", "rules", "work"],
      { grammar: "verb", gate: { following: ["the"] } }),
  ],
  grip: [
    sense("control", "control or hold over",
      "control or a firm hold in figurative dress, as in a grip on power",
      ["power", "on", "lost", "tightened", "reality", "fear"]),
    sense("bag", "travel bag (dated)",
      "a travel bag in dated dress, as in a leather grip on the train",
      ["leather", "train", "bag", "packed", "travel"]),
  ],
  skin: [
    sense("fruit-skin", "skin of a fruit or surface layer",
      "the outer layer of a fruit, a drum, or a craft, as in the skin of the apple",
      ["apple", "peach", "potato", "drum", "sausage", "chicken", "milk"]),
    sense("verb-skin", "verb: scrape or remove skin",
      "to scrape the skin from, or remove it, as in skin a knee or skin the rabbit",
      ["knee", "rabbit", "elbow", "fish", "scraped", "alive"],
      { grammar: "verb" }),
  ],
  heart: [
    sense("core", "core or center",
      "the core or center of a thing, as in the heart of the city or the heart of the matter",
      ["city", "matter", "forest", "problem", "country", "darkness"]),
    sense("courage-feeling", "courage or feeling",
      "courage, feeling, or the seat of emotion, as in take heart or a kind heart",
      ["take", "kind", "brave", "lose", "lost", "heavy", "light", "warm", "cold", "broken"]),
    sense("card-suit", "card suit",
      "the red suit in a deck of cards, as in the ace of hearts",
      ["ace", "cards", "deck", "suit", "queen", "king", "jack", "trump"]),
    sense("verb-heart", "verb: love (informal)",
      "to love in informal dress, as in I heart this song",
      ["song", "love", "this", "city", "music"],
      { grammar: "verb",
        gate: { preceding: ["i", "we", "you", "they"] } }),
  ],
  brain: [
    sense("intellect", "intellect or planner",
      "intellect, or the person who plans, as in the brains of the operation",
      ["operation", "brains", "behind", "clever", "picked", "trust"]),
  ],
  lung: [
    sense("lung-power", "lung power for shouting",
      "breath used for shouting or singing in set phrases, as in at the top of her lungs",
      ["top", "shouted", "screamed", "sang", "full"]),
  ],
  liver: [
    sense("one-who-lives", "one who lives a certain way",
      "a person who lives in a stated way, as in a fast liver or a clean liver",
      ["fast", "clean", "high", "good", "loose"]),
    sense("food-liver", "liver as food",
      "the organ eaten as food, as in liver and onions",
      ["onions", "fried", "dinner", "cooked", "calf"]),
  ],
  stomach: [
    sense("appetite", "appetite or inclination",
      "appetite or inclination, as in no stomach for a fight",
      ["fight", "for", "no", "argument", "violence", "appetite"]),
    sense("verb-stomach", "verb: tolerate",
      "to tolerate or bear, as in stomach the idea or stomach the sight",
      ["idea", "sight", "thought", "insult", "bear", "tolerate"],
      { grammar: "verb" }),
  ],
  gut: [
    sense("courage", "courage or instinct",
      "courage or instinct in informal dress, as in gut feeling or it took guts",
      ["feeling", "guts", "took", "instinct", "trust", "reaction"]),
    sense("string-material", "gut as string material",
      "animal intestine used as string, as in gut strings on the violin",
      ["strings", "violin", "racket", "catgut", "tennis"]),
    sense("verb-gut", "verb: empty out",
      "to empty or destroy the inside of, as in gut the building or gut the fish",
      ["building", "fish", "house", "fire", "renovation"],
      { grammar: "verb" }),
  ],
  nerve: [
    sense("audacity", "audacity",
      "audacity or boldness, as in the nerve of him or lose your nerve",
      ["lose", "lost", "audacity", "cheek", "some", "of", "him", "her"]),
    sense("anxiety", "nerves as anxiety",
      "anxiety or tension in the plural, as in a bundle of nerves before the show",
      ["bundle", "before", "show", "exam", "calm", "steady", "frayed"]),
  ],
  organ: [
    sense("instrument", "pipe organ",
      "a keyboard instrument with pipes, as in the church organ played at dawn",
      ["church", "pipes", "played", "music", "cathedral", "keys"]),
    sense("organization-part", "part of an organization",
      "a part of an organization or a publication, as in an organ of the party",
      ["party", "press", "government", "publication", "official"]),
  ],
  tissue: [
    sense("paper-tissue", "paper tissue",
      "a soft paper handkerchief, as in a box of tissues by the bed",
      ["box", "paper", "bed", "nose", "blew", "handkerchief", "soft"]),
  ],
  cell: [
    sense("prison-cell", "prison or monk's cell",
      "a small bare room for a prisoner or monk, as in a cell with one window",
      ["prisoner", "prison", "window", "monk", "bars", "locked"]),
    sense("phone-cell", "cell phone",
      "a mobile phone in shortened dress, as in her cell rang in the theater",
      ["phone", "rang", "call", "number", "text", "charged"]),
    sense("spreadsheet-cell", "spreadsheet cell",
      "one box in a table or spreadsheet, as in the cell shows a total",
      ["spreadsheet", "table", "total", "row", "column", "value"]),
  ],
  vessel: [
    sense("ship", "ship or boat",
      "a ship or large boat, as in a fishing vessel left the harbor",
      ["ship", "fishing", "harbor", "harbour", "sailed", "crew", "naval"]),
    sense("container", "container",
      "a container for liquid, as in a clay vessel of oil",
      ["clay", "oil", "water", "pour", "jar", "empty"]),
  ],
  duct: [
    sense("building-duct", "building duct",
      "a tube carrying air or cables in a building, as in the heating duct rattled",
      ["heating", "air", "building", "vent", "rattled", "cables"]),
  ],
  tract: [
    sense("land-tract", "tract of land or pamphlet",
      "a stretch of land, or a short pamphlet, as in a tract of forest",
      ["land", "forest", "pamphlet", "acres", "housing", "printed"]),
  ],
  chamber: [
    sense("room-chamber", "chamber as a room",
      "a room or hall, as in the council chamber or a bedchamber",
      ["council", "bedchamber", "hall", "judge", "echoing", "stone"]),
  ],
  valve: [
    sense("machine-valve", "machine valve",
      "a device controlling flow in a pipe or engine, as in turn the valve",
      ["pipe", "engine", "turn", "steam", "pressure", "tap"]),
  ],
  blood: [
    sense("lineage", "lineage or family",
      "family descent, as in royal blood or blood relatives",
      ["royal", "relatives", "family", "descent", "line", "noble", "mixed"]),
    sense("verb-blood", "verb: initiate",
      "to initiate someone into an activity, as in blood the new recruits",
      ["recruits", "new", "hunt", "initiate", "first"],
      { grammar: "verb" }),
  ],
  sweat: [
    sense("verb-sweat", "verb: worry or work",
      "to worry or work hard in informal dress, as in don't sweat the small stuff",
      ["small", "stuff", "details", "worry", "over", "bullets"],
      { grammar: "verb",
        gate: { preceding: ["don't", "dont", "not", "never"] } }),
  ],
  tear: [
    sense("rip", "rip or rent",
      "a rip in cloth or paper, as in a tear in the sleeve",
      ["sleeve", "cloth", "paper", "fabric", "jacket", "mended"]),
    sense("verb-tear", "verb: rip or rush",
      "to rip, or to rush, as in tear the page or tear down the street",
      ["page", "down", "street", "apart", "open", "off", "letter"],
      { grammar: "verb" }),
  ],
  spit: [
    sense("roasting-spit", "roasting spit",
      "a rod for roasting meat, as in a pig on a spit over the fire",
      ["pig", "roast", "fire", "rod", "turning", "lamb"]),
    sense("verb-spit", "verb: eject saliva",
      "to eject saliva, as in spit on the ground",
      ["ground", "out", "sidewalk", "gum", "seed"],
      { grammar: "verb", bodily: true }),
  ],
  bile: [
    sense("anger", "anger or bitterness",
      "anger or bitterness in figurative dress, as in a speech full of bile",
      ["speech", "full", "anger", "bitterness", "criticism", "spite"]),
  ],
  humor: [
    sense("comedy", "comedy or wit",
      "comedy or wit, as in a sense of humor or dry humor",
      ["sense", "dry", "joke", "funny", "laughed", "wit", "dark"]),
    sense("mood", "mood",
      "a mood in older dress, as in in good humor after lunch",
      ["good", "bad", "ill", "mood", "lunch", "foul"]),
  ],
  fat: [
    sense("adjective-fat", "thick or large (adjective)",
      "thick or large, as in a fat book or a fat envelope",
      ["book", "envelope", "wallet", "chance", "cat", "paycheck"],
      { grammar: "adjective" }),
    sense("verb-trim-fat", "fat to trim (figurative)",
      "waste to cut in figurative dress, as in trim the fat from the budget",
      ["trim", "budget", "cut", "waste", "company", "spending"]),
  ],
  breath: [
    sense("breath-of-air", "breath of air or wind",
      "a slight movement of air, as in a breath of wind through the pines",
      ["wind", "air", "pines", "fresh", "spring", "sea"]),
  ],
  pulse: [
    sense("legume", "pulse as legume food",
      "the edible seeds of legumes, as in pulses and grains in the pantry",
      ["grains", "pantry", "lentils", "beans", "seeds", "dried"]),
    sense("rhythm", "rhythm or beat",
      "a rhythm or beat, as in the pulse of the city or a pulse of light",
      ["city", "light", "music", "beat", "rhythm", "electric"]),
  ],
  blink: [
    sense("verb-blink", "verb: blink or yield",
      "to close the eyes briefly, or yield first, as in blink in the bright light",
      ["light", "bright", "first", "standoff", "tears"],
      { grammar: "verb", bodily: true }),
  ],
  swallow: [
    sense("bird", "swallow the bird",
      "a small migratory bird, as in swallows over the barn at dusk",
      ["bird", "barn", "dusk", "flew", "nest", "spring", "wings"]),
  ],
  cough: [
    sense("verb-cough-up", "verb: cough up",
      "to give unwillingly in informal dress, as in cough up the money",
      ["up", "money", "cash", "pay", "truth"],
      { grammar: "verb", gate: { following: ["up"] } }),
  ],
  fever: [
    sense("excitement-fever", "fever of excitement",
      "intense excitement or enthusiasm, as in election fever or gold fever",
      ["election", "gold", "excitement", "pitch", "gripped", "town"]),
  ],
  chill: [
    sense("cold-air", "cold in the air",
      "a coldness in the air, as in a chill in the evening air",
      ["evening", "air", "morning", "winter", "room", "wind"]),
    sense("verb-chill", "verb: relax (informal)",
      "to relax in informal dress, as in chill at home tonight",
      ["home", "tonight", "relax", "friends", "music"],
      { grammar: "verb" }),
  ],
  ache: [
    sense("longing-ache", "ache of longing",
      "a longing felt as pain, as in an ache for home",
      ["home", "longing", "for", "heart", "missing", "love"]),
  ],
  hunger: [
    sense("hunger-for", "hunger for something",
      "a strong desire, as in a hunger for fame or knowledge",
      ["fame", "knowledge", "power", "success", "for", "more"]),
  ],
  thirst: [
    sense("thirst-for", "thirst for something",
      "a strong desire, as in a thirst for adventure",
      ["adventure", "knowledge", "revenge", "for", "power"]),
  ],
  weakness: [
    sense("flaw", "flaw or fondness",
      "a flaw, or a fondness one cannot resist, as in a weakness for chocolate",
      ["chocolate", "argument", "plan", "for", "cake", "fatal"]),
  ],
  stiffness: [
    sense("formal-stiffness", "stiffness of manner",
      "formality or coldness of manner, as in stiffness in her greeting",
      ["greeting", "manner", "formal", "cold", "bow", "smile"]),
  ],
  posture: [
    sense("policy-posture", "posture as a stance on policy",
      "an official stance, as in a defensive posture in the talks",
      ["defensive", "talks", "policy", "military", "adopted", "public"]),
  ],
  stance: [
    sense("opinion-stance", "stance as an opinion",
      "a stated position on an issue, as in her stance on the tax",
      ["tax", "issue", "policy", "public", "firm", "softened"]),
  ],
  bow: [
    sense("weapon-bow", "bow as a weapon or knot",
      "a weapon for arrows, or a knot with loops, as in a bow and arrow or a bow in her hair",
      ["arrow", "ribbon", "hair", "knot", "string", "archer"]),
    sense("ship-bow", "bow of a ship",
      "the front end of a ship, as in waves broke over the bow",
      ["ship", "waves", "boat", "deck", "stern", "broke"]),
  ],
  lean: [
    sense("adjective-lean", "lean as little fat",
      "with little fat, as in lean meat or a lean budget",
      ["meat", "budget", "years", "beef", "times"],
      { grammar: "adjective" }),
  ],
  reach: [
    sense("reach-of-place", "reach as extent",
      "the extent of influence or a stretch of river, as in beyond reach or the upper reaches",
      ["beyond", "upper", "reaches", "influence", "river", "within"]),
  ],
  stride: [
    sense("progress-stride", "stride as progress",
      "progress in set phrases, as in make strides or take it in stride",
      ["make", "progress", "take", "in", "great", "toward"]),
  ],
  step: [
    sense("stair-step", "step as a stair or stage",
      "one stair, or one stage in a process, as in the top step or the next step",
      ["top", "next", "stairs", "process", "first", "final", "doorstep"]),
  ],
  wave: [
    sense("water-wave", "wave of water or feeling",
      "a moving ridge of water, or a surge, as in a wave broke on the shore",
      ["shore", "sea", "broke", "heat", "crime", "hands", "crowd"]),
  ],
  point: [
    sense("point-tip", "point as a tip or idea",
      "a sharp tip, a dot, or an idea, as in the point of the knife or miss the point",
      ["knife", "miss", "idea", "decimal", "needle", "argument"]),
  ],
  kiss: [
    sense("kiss-of-thing", "kiss as a light touch",
      "a light touch of one thing on another, as in the kiss of the sun",
      ["sun", "wind", "death", "light", "dawn"]),
  ],
  "cold feet": [
    sense("cold-feet-literal", "literally cold feet",
      "feet that are physically cold, as in cold feet in wet socks",
      ["socks", "wet", "snow", "boots", "toes", "floor"],
      { bodily: true }),
  ],
  "by heart": [
    sense("by-heart-literal", "by the heart (rare literal)",
      "near the heart in literal dress, a rare reading beside the memorized one",
      ["hand", "pressed", "chest", "near"],
      { bodily: true }),
  ],
  "skin deep": [
    sense("skin-deep-literal", "as deep as the skin",
      "reaching only to the skin, as in a cut that was skin deep",
      ["cut", "wound", "scratch", "blade", "shallow"],
      { bodily: true }),
  ],
  "head over heels": [
    sense("head-over-heels-literal", "tumbling head over heels",
      "tumbling so the head goes over the heels, as in fell head over heels down the slope",
      ["fell", "slope", "tumbled", "stairs", "hill", "cartwheel"],
      { bodily: true }),
  ],
  "at hand": [
    sense("at-hand-literal", "at the hand (rare literal)",
      "beside the hand in literal dress, a rare reading beside the near-at-hand one",
      ["fingers", "palm", "wrist", "near"],
      { bodily: true }),
  ],
  "on foot": [
    sense("on-foot-literal", "on a foot (rare literal)",
      "standing on one foot, a rare reading beside the walking one",
      ["one", "standing", "balanced", "hopped"],
      { bodily: true }),
  ],
  "eye to eye": [
    sense("eye-to-eye-literal", "eyes level with eyes",
      "with eyes at the same level, as in stood eye to eye with the guard",
      ["stood", "guard", "level", "tall", "stared"],
      { bodily: true }),
  ],
  "gut feeling": [
    sense("gut-feeling-literal", "feeling in the gut",
      "a physical feeling in the abdomen, as in a gut feeling after the spoiled milk",
      ["milk", "spoiled", "stomach", "ate", "sick"],
      { bodily: true }),
  ],
  "second skin": [
    sense("second-skin-literal", "a second layer of skin",
      "an actual second layer in speculative dress, beside the close-fitting one",
      ["grew", "shed", "layer", "scales", "molted"],
      { bodily: true }),
  ],
  "body language": [
    sense("body-language-literal", "language about the body",
      "words naming the body, a rare literal reading beside the gesture one",
      ["words", "names", "vocabulary", "list", "terms"],
      { bodily: true }),
  ],
  "heart attack": [
    sense("heart-attack-figurative", "figurative heart attack",
      "a shock described as a heart attack in informal dress, as in nearly had a heart attack at the bill",
      ["nearly", "bill", "shock", "surprise", "price", "gave"],
      { bodily: false }),
  ],
  "blood pressure": [
    sense("blood-pressure-figurative", "figurative blood pressure",
      "anger described as rising blood pressure, as in that raised my blood pressure",
      ["raised", "anger", "traffic", "boss", "news"],
      { bodily: false }),
  ],
};

/** Spellings that also serve as surnames (and a few given names). */
const NAMEABLE: ReadonlySet<string> = new Set([
  "heart", "cheek", "foot", "hand", "head", "bone", "blood",
  "temple", "crown", "palm", "beard", "chin", "skin", "rib",
  "hip", "knee", "eye", "ear", "nose", "lip", "jaw", "neck",
  "arm", "leg", "heel", "sole", "nail", "hair", "face", "back",
]);

const NAME_SENSE = sense(
  "surname", "surname or given name",
  "a person's name spelled like a body word, as in Heart arrived or Cheek smiled",
  ["arrived", "smiled", "said", "laughed", "nodded", "waited",
    "stood", "sat", "walked", "turned"],
  { grammar: "name", capitalization: "capitalized" },
);

// ---------------------------------------------------------------------------
// Authored catalog
// ---------------------------------------------------------------------------

interface EntrySpec {
  display: string;
  kind: BodyWordKind;
  gloss: string;
  region?: BodyRegion;
  visibility?: BodyVisibility;
  register?: BodyRegister;
  pairing?: BodyPairing;
  grammar?: BodyGrammar;
  variants?: readonly string[];
  abbrev?: readonly string[];
  /** Plural form to add as a variant; true builds it regularly. */
  plural?: boolean | string;
  head?: string | null;
  senseId?: string;
  senseLabel?: string;
  cues?: readonly string[];
  figurative?: boolean;
  derived?: boolean;
  note?: string;
}

type SpecTuple =
  | readonly [string, string]
  | readonly [string, string, Partial<EntrySpec>];

const KIND_DEFAULTS: Record<BodyWordKind, {
  region: BodyRegion; visibility: BodyVisibility;
}> = {
  whole: { region: "whole", visibility: "visible" },
  "head-face": { region: "head", visibility: "visible" },
  torso: { region: "torso", visibility: "visible" },
  limb: { region: "unspecified", visibility: "visible" },
  extremity: { region: "unspecified", visibility: "visible" },
  surface: { region: "whole", visibility: "visible" },
  internal: { region: "internal", visibility: "internal" },
  substance: { region: "internal", visibility: "partly-visible" },
  sensation: { region: "unspecified", visibility: "felt" },
  gesture: { region: "whole", visibility: "visible" },
};

function specs(kind: BodyWordKind, rows: readonly SpecTuple[]): EntrySpec[] {
  return rows.map(([display, gloss, extra]) => ({
    display, gloss, kind, ...(extra ?? {}),
  }));
}

const IRREGULAR_PLURALS: Readonly<Record<string, string>> = {
  foot: "feet", tooth: "teeth", calf: "calves", "big toe": "big toes",
  "little toe": "little toes", "cold feet": "cold feet",
  "bare feet": "bare feet", "goose bumps": "goose bumps",
  "vocal cords": "vocal cords", "folded arms": "folded arms",
  "crossed legs": "crossed legs", "open arms": "open arms",
  "slumped shoulders": "slumped shoulders", remains: "remains",
  proportions: "proportions", extremities: "extremities",
  intestines: "intestines", bronchi: "bronchi", alveoli: "alveoli",
  "love handles": "love handles", abs: "abs", biceps: "biceps",
  triceps: "triceps", quadriceps: "quadriceps", hamstrings: "hamstrings",
  buttocks: "buttocks", intestines2: "intestines",
};

function pluralOf(display: string): string {
  const lower = display.toLowerCase();
  if (IRREGULAR_PLURALS[lower]) return IRREGULAR_PLURALS[lower];
  const parts = lower.split(" ");
  const last = parts[parts.length - 1];
  let plural: string;
  if (/(s|x|z|ch|sh)$/.test(last)) plural = `${last}es`;
  else if (/[^aeiou]y$/.test(last)) plural = `${last.slice(0, -1)}ies`;
  else if (/fe$/.test(last)) plural = `${last.slice(0, -2)}ves`;
  else plural = `${last}s`;
  parts[parts.length - 1] = plural;
  return parts.join(" ");
}

/** Derived spellings read back to the body word they grow from. */
export const BODY_DERIVED_FORMS: Readonly<Record<string, string>> = {
  bodily: "body", corporeal: "body", somatic: "body",
  heartless: "heart", breathless: "breath", bloodless: "blood",
  eyeless: "eye", faceless: "face", headless: "head",
  hairless: "hair", earless: "ear", toothless: "tooth",
  tongueless: "tongue", skinless: "skin", boneless: "bone",
  handless: "hand", footless: "foot", armless: "arm",
  legless: "leg", gutless: "gut", spineless: "spine",
  fleshly: "flesh", visceral: "gut", cardiac: "heart",
  pulmonary: "lung", renal: "kidney", hepatic: "liver",
  cerebral: "brain", nasal: "nose", oral: "mouth",
  ocular: "eye", tactile: "skin", manual: "hand",
  digital: "finger", cervical: "neck", handheld: "hand",
  barefoot: "foot", barehanded: "hand", "left-handed": "hand",
  "right-handed": "hand", "heavy-handed": "hand",
  "light-footed": "foot", "flat-footed": "foot",
};

const CATALOG_SPECS: EntrySpec[] = [
  ...specs("whole", [
    ["body", "the whole physical person, from crown to sole, taken as one living surface and weight", { senseId: "whole-person", senseLabel: "whole person", cues: ["whole", "warm", "cold", "shook", "trembled", "weight", "pressed", "leaned"] }],
    ["human body", "the body named as a species whole, in plain descriptive dress for the person entire", { head: "body", register: "formal" }],
    ["whole body", "the body entire, every part counted together rather than one region at a time", { head: "body" }],
    ["flesh", "the soft substance of the body under the skin, muscle and fat taken together", { visibility: "partly-visible", cues: ["soft", "warm", "torn", "pressed", "yielding", "goose"] }],
    ["frame", "the body's build and skeleton as a structure, tall or slight, broad or narrow", { cues: ["tall", "slight", "broad", "narrow", "thin", "large", "small", "lean"] }],
    ["figure", "the outline and proportions of a body as seen, the shape a person cuts in a doorway", { cues: ["tall", "slender", "doorway", "silhouette", "curved", "slight"] }],
    ["physique", "the build and muscular development of a body, in formal descriptive dress", { register: "formal" }],
    ["stature", "a person's height and build taken together, and the standing that size suggests", { register: "formal", cues: ["short", "tall", "small", "imposing", "diminutive"] }],
    ["build", "the proportions of a body, heavy or slight, as a noun naming how someone is made", { cues: ["heavy", "slight", "stocky", "slender", "athletic", "sturdy"] }],
    ["constitution", "the body's general health and strength of makeup, hardy or delicate by nature", { visibility: "felt", register: "formal", cues: ["hardy", "delicate", "strong", "weak", "iron", "frail"] }],
    ["anatomy", "the structure of the body and its parts, and the study that maps them", { visibility: "unspecified", register: "technical" }],
    ["skeleton", "the framework of bones that holds a body up and gives it its lasting shape", { visibility: "internal", cues: ["bones", "ribs", "skull", "rattled", "closet"] }],
    ["musculature", "the system of muscles in a body or a part, named as one working arrangement", { visibility: "partly-visible", register: "technical" }],
    ["silhouette", "the dark outline of a body against light, shape without surface detail", { register: "literary" }],
    ["bearing", "the way a body is carried, upright or stooped, and the manner that carriage announces", { register: "formal" }],
    ["carcass", "the dead body of an animal, or of a person in rough or older dress", { register: "archaic" }],
    ["corpse", "a dead human body, named plainly for burial, discovery, or the morgue", { register: "formal" }],
    ["cadaver", "a dead body kept for study or dissection, in clinical and formal dress", { register: "technical" }],
    ["remains", "what is left of a dead body, in formal dress for burial and record", { register: "formal", plural: false }],
    ["organism", "a living body taken as one organized whole, human, animal, or smaller", { visibility: "unspecified", register: "technical" }],
    ["trunk", "the torso as the body's main stem, from shoulders to hips, limbs apart", { region: "torso", senseId: "torso", senseLabel: "torso", cues: ["shoulders", "hips", "twisted", "bent", "bare"] }],
    ["proportions", "the relative sizes of a body's parts, long-legged or broad-shouldered by measure", { plural: false }],
    ["height", "how tall a body stands, measured from sole to crown in feet or centimeters", { visibility: "visible" }],
    ["weight", "how heavy a body is, felt in arms and floors and read off a scale", { visibility: "felt" }],
    ["girth", "the measure around a body or a part, waist or chest or arm in circumference", { register: "formal" }],
    ["bulk", "the mass and volume of a body, the space it fills in a doorway or a chair", {}],
    ["shape", "the form a body takes, its outline and condition described in one word", { senseId: "body-shape", senseLabel: "body shape", cues: ["good", "bad", "curved", "round", "kept", "lost"] }],
    ["form", "the body's shape and figure in literary dress, as in a slender form in the doorway", { register: "literary", senseId: "body-form", senseLabel: "body form", cues: ["slender", "dark", "doorway", "shadow", "human", "sleeping"] }],
    ["outline", "the traced edge of a body, the line where it meets light and background", { senseId: "body-outline", senseLabel: "body outline", cues: ["dark", "against", "light", "traced", "faint", "sharp"] }],
    ["vitality", "the body's liveliness and energy, the spring and warmth of being alive in it", { visibility: "felt", register: "formal" }],
    ["strength", "the force a body can exert, in grip and lift and endurance under load", { visibility: "felt" }],
    ["stamina", "the body's staying power over distance and time, breath and muscle holding out", { visibility: "felt" }],
    ["endurance", "the capacity to keep going through effort, cold, hunger, or pain without stopping", { visibility: "felt", register: "formal" }],
    ["flexibility", "how far joints and spine will bend and stretch, suppleness of the whole frame", { visibility: "felt" }],
    ["balance", "the body's steadiness upright, weight centered over feet on beam or ice", { visibility: "felt" }],
    ["coordination", "the smooth working together of limbs and senses in a practiced movement", { visibility: "felt", register: "technical" }],
    ["mortal coil", "the body and its earthly life in archaic literary dress, shuffled off at death", { register: "archaic", figurative: true, head: "coil" }],
    ["body mass index", "a number relating weight to height, read off a chart in clinical dress", { register: "technical", abbrev: ["BMI"], head: "index", visibility: "unspecified" }],
    ["extremities", "the hands and feet together, the far ends of the limbs taken as a set", { plural: false, register: "formal" }],
    ["bodily", "of or in the body, as in bodily warmth or bodily harm, an adjective of the flesh", { grammar: "adjective", derived: true, visibility: "unspecified" }],
    ["corporeal", "having a body or relating to the body, in formal dress against the spiritual", { grammar: "adjective", derived: true, register: "formal", visibility: "unspecified" }],
    ["somatic", "relating to the body as distinct from the mind, in clinical and technical dress", { grammar: "adjective", derived: true, register: "technical", visibility: "unspecified" }],
    ["fleshly", "of the flesh and its appetites, in older literary and moral dress", { grammar: "adjective", derived: true, register: "archaic" }],
  ]),
  ...specs("head-face", [
    ["head", "the part above the neck carrying brain, face, and senses, crown to chin", { pairing: "single", senseId: "body-part", senseLabel: "head (body part)", cues: ["bowed", "raised", "turned", "shook", "nodded", "tilted", "ached", "crown", "hair"] }],
    ["face", "the front of the head, brow to chin, where expression is read first", { pairing: "single", senseId: "body-part", senseLabel: "face (body part)", cues: ["smiled", "pale", "flushed", "turned", "buried", "hands", "eyes", "cheeks", "washed"] }],
    ["skull", "the bony case of the head that guards the brain, felt under scalp and hair", { visibility: "partly-visible", pairing: "single", cues: ["bone", "cracked", "thick", "base", "fractured"] }],
    ["scalp", "the skin covering the skull, where hair grows and cuts bleed freely", { pairing: "single" }],
    ["forehead", "the front of the head above the brows, smooth, lined, or beaded with sweat", { pairing: "single", cues: ["sweat", "lined", "smooth", "pressed", "kissed", "wrinkled"] }],
    ["brow", "the ridge above the eye and the eyebrow on it, in literary dress for both", { register: "literary", pairing: "paired", senseId: "forehead-ridge", senseLabel: "brow ridge", cues: ["furrowed", "raised", "knit", "sweat", "wiped", "heavy"] }],
    ["eyebrow", "the strip of hair above the eye, raised, lowered, or arched in expression", { pairing: "paired", cues: ["raised", "arched", "lowered", "plucked", "thick"] }],
    ["raised eyebrow", "an eyebrow lifted in question or doubt, a small gesture with a long reach", { pairing: "paired", head: "eyebrow" }],
    ["eyelid", "the fold of skin that covers and uncovers the eye in blinking and sleep", { pairing: "paired" }],
    ["eyelash", "one of the hairs fringing the eyelid, catching dust before the eye does", { pairing: "multiple" }],
    ["eye", "the organ of sight, iris and pupil and white, that looks and is looked into", { pairing: "paired", senseId: "organ-of-sight", senseLabel: "eye (organ of sight)", cues: ["opened", "closed", "blinked", "tears", "looked", "gaze", "blue", "brown", "dark", "bright"] }],
    ["pupil", "the dark opening at the center of the iris that widens and narrows with light", { pairing: "paired", senseId: "eye-opening", senseLabel: "pupil of the eye", cues: ["dilated", "dark", "light", "widened", "narrowed", "black"] }],
    ["iris", "the colored ring of the eye around the pupil, blue, brown, green, or gray", { pairing: "paired", senseId: "eye-ring", senseLabel: "iris of the eye", cues: ["blue", "brown", "green", "gray", "grey", "colored", "coloured", "ring"] }],
    ["cornea", "the clear front surface of the eye that light passes through first", { pairing: "paired", register: "technical", visibility: "partly-visible" }],
    ["retina", "the light-sensitive layer at the back of the eye where sight begins", { pairing: "paired", register: "technical", visibility: "internal" }],
    ["eye socket", "the bony hollow the eyeball sits in, shadowed when a face is tired or ill", { pairing: "paired", head: "socket" }],
    ["tear duct", "the small channel that drains tears from the eye toward the nose", { pairing: "paired", head: "duct", visibility: "partly-visible" }],
    ["ear", "the organ of hearing and its outer shell, cupped to catch a faint sound", { pairing: "paired", senseId: "organ-of-hearing", senseLabel: "ear (organ of hearing)", cues: ["heard", "listened", "cupped", "ringing", "whisper", "sound", "pierced"] }],
    ["earlobe", "the soft lower part of the outer ear, pierced for earrings or tugged in thought", { pairing: "paired" }],
    ["eardrum", "the thin membrane inside the ear that vibrates with sound and can burst", { pairing: "paired", visibility: "internal" }],
    ["ear canal", "the passage from the outer ear to the eardrum, narrow and wax-lined", { pairing: "paired", head: "canal", visibility: "partly-visible" }],
    ["nose", "the organ of smell projecting from the face, bridge, nostrils, and tip", { pairing: "single", senseId: "organ-of-smell", senseLabel: "nose (organ of smell)", cues: ["smelled", "sniffed", "bleeding", "broken", "wrinkled", "pointed", "cold", "runny"] }],
    ["nose bridge", "the bony ridge between the eyes where glasses rest and blows land", { pairing: "single", head: "bridge" }],
    ["nostril", "one of the two openings of the nose, flaring with breath or anger", { pairing: "paired", cues: ["flared", "flaring", "breath", "smell", "wide"] }],
    ["nasal cavity", "the hollow space inside the nose where air is warmed and smelled", { pairing: "single", head: "cavity", visibility: "internal", register: "technical" }],
    ["cheek", "the fleshy side of the face below the eye, flushed, hollow, or kissed", { pairing: "paired", senseId: "face-side", senseLabel: "cheek (face)", cues: ["flushed", "hollow", "kissed", "pressed", "warm", "pale", "rosy"] }],
    ["cheekbone", "the bone under the cheek that gives a face its width and shadow", { pairing: "paired" }],
    ["mouth", "the opening between the lips where speech, breath, and food pass", { pairing: "single", senseId: "body-opening", senseLabel: "mouth (body)", cues: ["opened", "closed", "spoke", "smiled", "dry", "teeth", "tongue", "lips", "words"] }],
    ["lip", "one of the two fleshy edges of the mouth, upper and lower, that shape speech", { pairing: "paired", senseId: "mouth-edge", senseLabel: "lip (mouth)", cues: ["bit", "pressed", "parted", "dry", "cracked", "trembled", "kissed", "upper", "lower"] }],
    ["tooth", "one of the hard white structures in the mouth for biting and chewing", { pairing: "multiple", senseId: "mouth-tooth", senseLabel: "tooth (mouth)", cues: ["ached", "loose", "white", "sharp", "bit", "grinding", "missing", "front"] }],
    ["gum", "the firm flesh around the teeth that holds them in the jaw", { pairing: "paired", visibility: "partly-visible", variants: ["gums"] }],
    ["tongue", "the muscular organ in the mouth for taste, speech, and swallowing", { pairing: "single", visibility: "partly-visible", senseId: "mouth-organ", senseLabel: "tongue (mouth)", cues: ["tasted", "bit", "stuck", "out", "dry", "swollen", "tied", "sharp"] }],
    ["palate", "the roof of the mouth, hard in front and soft behind, arching over the tongue", { pairing: "single", visibility: "partly-visible" }],
    ["jaw", "the bone and flesh of the lower face that moves for chewing and speech", { pairing: "single", senseId: "face-bone", senseLabel: "jaw (face)", cues: ["clenched", "tight", "dropped", "set", "square", "ached", "broken"] }],
    ["chin", "the front of the lower jaw below the mouth, pointed, cleft, or trembling", { pairing: "single", cues: ["trembled", "lifted", "cleft", "pointed", "rested", "hand"] }],
    ["beard", "the hair growing on a man's chin and cheeks, trimmed, graying, or wild", { pairing: "single", cues: ["gray", "grey", "trimmed", "stroked", "thick", "white", "grew"] }],
    ["mustache", "the hair growing above the upper lip, waxed, trimmed, or hiding a smile", { pairing: "single", variants: ["moustache"] }],
    ["hair", "the strands growing from the scalp, and by extension hair anywhere on the body", { pairing: "multiple", senseId: "body-hair", senseLabel: "hair (body)", cues: ["long", "dark", "gray", "grey", "brushed", "tied", "wet", "curly", "straight", "fell"] }],
    ["hairline", "the edge where hair begins on the forehead, straight, receding, or low", { pairing: "single" }],
    ["sideburn", "the strip of hair growing down the cheek in front of the ear", { pairing: "paired" }],
    ["temple", "the flat side of the head beside the forehead, where a pulse can be felt", { pairing: "paired", senseId: "head-side", senseLabel: "temple (head)", cues: ["pulse", "throbbing", "gray", "grey", "pressed", "fingers", "rubbed", "vein"] }],
    ["crown", "the top of the head where hair whorls and hats rest, highest point of the body", { pairing: "single", senseId: "head-top", senseLabel: "crown of the head", cues: ["head", "hair", "hat", "top", "bald", "touched"] }],
    ["neck", "the column between head and shoulders carrying throat, spine, and vessels", { region: "neck", pairing: "single", senseId: "body-column", senseLabel: "neck (body)", cues: ["long", "stiff", "sore", "turned", "craned", "kissed", "scarf", "muscles"] }],
    ["nape", "the back of the neck below the hairline, exposed when hair is lifted", { region: "neck", pairing: "single", register: "literary" }],
    ["throat", "the front of the neck and the passage inside it for breath and swallowing", { region: "neck", pairing: "single", visibility: "partly-visible", senseId: "neck-passage", senseLabel: "throat (body)", cues: ["sore", "dry", "cleared", "swallowed", "tight", "voice", "lump", "grabbed"] }],
    ["Adam's apple", "the lump of cartilage at the front of the throat that moves in swallowing", { region: "neck", pairing: "single", head: "apple", variants: ["adams apple"] }],
    ["vocal cords", "the folds in the throat whose vibration makes the voice, strained by shouting", { region: "neck", pairing: "paired", head: "cords", visibility: "internal", plural: false }],
    ["eyeless", "without eyes, or with eyes that do not show, in descriptive and eerie dress", { grammar: "adjective", derived: true }],
    ["faceless", "without a visible or recognizable face, a figure in a crowd or a mask", { grammar: "adjective", derived: true }],
    ["headless", "without a head, in horror, heraldry, or a statue broken at the neck", { grammar: "adjective", derived: true }],
    ["hairless", "without hair on scalp or body, smooth where hair would grow", { grammar: "adjective", derived: true }],
    ["earless", "without ears or ear openings, smooth-headed in description or sculpture", { grammar: "adjective", derived: true }],
    ["toothless", "without teeth, gumming food, or powerless in figurative dress", { grammar: "adjective", derived: true }],
    ["tongueless", "without a tongue, or silent as if the tongue were gone", { grammar: "adjective", derived: true, register: "literary" }],
    ["nasal", "relating to the nose, or sounding through it, as in a nasal voice", { grammar: "adjective", derived: true, register: "technical" }],
    ["oral", "relating to the mouth, spoken or taken by mouth, as in oral history", { grammar: "adjective", derived: true, register: "technical", visibility: "partly-visible" }],
    ["ocular", "relating to the eye or sight, in clinical and technical dress", { grammar: "adjective", derived: true, register: "technical" }],
    ["cervical", "relating to the neck, as in cervical vertebrae under the skull", { grammar: "adjective", derived: true, register: "technical", region: "neck" }],
  ]),
  ...specs("torso", [
    ["torso", "the trunk of the body from shoulders to hips, chest, waist, and back together", { pairing: "single" }],
    ["chest", "the front of the torso over the ribs, rising and falling with breath", { pairing: "single", senseId: "torso-front", senseLabel: "chest (torso)", cues: ["rose", "fell", "breath", "bare", "broad", "tight", "heart", "pressed", "heaved"] }],
    ["breastbone", "the flat bone at the center of the chest where the ribs meet in front", { pairing: "single", visibility: "partly-visible" }],
    ["sternum", "the breastbone in anatomical dress, the flat bone anchoring the rib cage", { pairing: "single", register: "technical", visibility: "partly-visible" }],
    ["rib", "one of the curved bones forming the cage around heart and lungs", { pairing: "multiple", senseId: "chest-bone", senseLabel: "rib (chest)", cues: ["broken", "bruised", "cage", "counted", "sore", "cracked", "breath"] }],
    ["rib cage", "the curved framework of ribs around the chest, expanding with every breath", { pairing: "single", head: "cage", visibility: "partly-visible" }],
    ["collarbone", "the slender bone across the top of the chest from breastbone to shoulder", { pairing: "paired", visibility: "partly-visible" }],
    ["clavicle", "the collarbone in anatomical dress, slender and easily broken in a fall", { pairing: "paired", register: "technical", visibility: "partly-visible" }],
    ["shoulder", "the joint and flesh where arm meets torso, carrying straps, burdens, and shrugs", { pairing: "paired", senseId: "body-joint", senseLabel: "shoulder (body)", cues: ["shrugged", "broad", "narrow", "sore", "strap", "burden", "slumped", "squared", "touched"] }],
    ["shoulder blade", "the flat triangular bone of the upper back that moves with the arm", { pairing: "paired", head: "blade", visibility: "partly-visible" }],
    ["scapula", "the shoulder blade in anatomical dress, the flat bone of the upper back", { pairing: "paired", register: "technical", visibility: "partly-visible" }],
    ["armpit", "the hollow under the shoulder where the arm joins the torso, warm and damp", { pairing: "paired", visibility: "partly-visible" }],
    ["back", "the rear of the torso from neck to hips, spine, shoulder blades, and waist", { pairing: "single", senseId: "torso-rear", senseLabel: "back (torso)", cues: ["ached", "straight", "bent", "bare", "turned", "spine", "muscles", "sore", "broad"] }],
    ["upper back", "the part of the back between shoulder blades and neck, tight from desk work", { pairing: "single", head: "back" }],
    ["lower back", "the part of the back above the hips that aches from lifting and sitting", { pairing: "single", head: "back" }],
    ["spine", "the column of vertebrae down the back, the body's central rod and cord's guard", { pairing: "single", visibility: "partly-visible", senseId: "backbone", senseLabel: "spine (back)", cues: ["straight", "curved", "shiver", "chill", "vertebrae", "arched", "tingled", "down"] }],
    ["backbone", "the spine named plainly, the column a body stands and bends around", { pairing: "single", visibility: "partly-visible" }],
    ["vertebra", "one of the small bones stacked to make the spine, neck to tailbone", { pairing: "multiple", register: "technical", visibility: "internal", variants: ["vertebrae"] }],
    ["waist", "the narrow middle of the torso between ribs and hips, belted or bare", { pairing: "single", senseId: "torso-middle", senseLabel: "waist (torso)", cues: ["narrow", "belt", "arms", "around", "slim", "bent", "hands"] }],
    ["abdomen", "the part of the torso below the ribs containing stomach and intestines", { pairing: "single", register: "formal", visibility: "partly-visible" }],
    ["belly", "the front of the abdomen, soft, round, hungry, or full, in everyday dress", { pairing: "single", register: "everyday", senseId: "abdomen-front", senseLabel: "belly (body)", cues: ["round", "hungry", "full", "soft", "growled", "ached", "bare", "button"] }],
    ["navel", "the small hollow at the center of the belly where the cord once joined", { pairing: "single" }],
    ["midriff", "the middle of the torso between chest and waist, bare in some dress", { pairing: "single", register: "literary" }],
    ["flank", "the side of the torso between ribs and hip, where a hand rests or a stitch bites", { pairing: "paired", senseId: "torso-side", senseLabel: "flank (torso)", cues: ["hand", "stitch", "side", "ribs", "hip", "pressed", "horse"] }],
    ["side", "one lateral half of the torso, left or right, where ribs curve and arms hang", { pairing: "paired", senseId: "torso-side", senseLabel: "side (torso)", cues: ["left", "right", "ribs", "stitch", "lay", "turned", "ached", "arm"] }],
    ["hip", "the joint and flesh where leg meets pelvis, swaying in a walk or aching in age", { pairing: "paired", senseId: "body-joint", senseLabel: "hip (body)", cues: ["swayed", "ached", "hands", "on", "bone", "replaced", "wide", "narrow", "bumped"] }],
    ["pelvis", "the bony basin at the base of the torso that legs and spine attach to", { pairing: "single", register: "technical", visibility: "partly-visible" }],
    ["groin", "the crease where thigh meets torso, strained in a lunge or a kick", { pairing: "paired", visibility: "partly-visible" }],
    ["buttock", "one of the two fleshy masses at the back of the hips that bear sitting weight", { pairing: "paired", variants: ["buttocks"] }],
    ["tailbone", "the small bone at the base of the spine, bruised in a hard fall backward", { pairing: "single", visibility: "partly-visible" }],
    ["sacrum", "the triangular bone at the base of the spine between the hip bones", { pairing: "single", register: "technical", visibility: "internal" }],
    ["pectoral", "one of the chest muscles that move the arm, named in gym and clinic dress", { pairing: "paired", register: "technical", visibility: "partly-visible", variants: ["pectorals", "pecs"] }],
    ["abs", "the abdominal muscles in colloquial dress, counted and flexed at the mirror", { pairing: "multiple", register: "colloquial", plural: false, visibility: "partly-visible" }],
    ["love handles", "the soft flesh at the sides of the waist in teasing colloquial dress", { pairing: "paired", register: "colloquial", head: "handles", plural: false }],
    ["potbelly", "a rounded protruding belly in colloquial dress, straining a shirt front", { pairing: "single", register: "colloquial" }],
    ["spare tire", "the roll of flesh around the waist in joking colloquial dress", { pairing: "single", register: "colloquial", head: "tire", figurative: true }],
    ["hump", "a rounded swelling on the back or shoulders, stooping a silhouette", { pairing: "single" }],
  ]),
  ...specs("limb", [
    ["limb", "an arm or a leg, one of the four jointed members a body reaches and strides with", { pairing: "multiple", region: "unspecified" }],
    ["arm", "the upper limb from shoulder to wrist, reaching, lifting, and embracing", { region: "arm", pairing: "paired", senseId: "upper-limb", senseLabel: "arm (limb)", cues: ["raised", "lowered", "reached", "wrapped", "bare", "strong", "thin", "around", "sore", "broken"] }],
    ["upper arm", "the part of the arm between shoulder and elbow, where sleeves end and muscles swell", { region: "arm", pairing: "paired", head: "arm" }],
    ["forearm", "the part of the arm between elbow and wrist, veined and corded in effort", { region: "arm", pairing: "paired" }],
    ["elbow", "the joint midway along the arm where it bends, pointed and easily bumped", { region: "arm", pairing: "paired" }],
    ["funny bone", "the spot at the elbow where a knock sends tingling down the arm, in everyday dress", { region: "arm", pairing: "paired", register: "everyday", head: "bone" }],
    ["biceps", "the muscle at the front of the upper arm that flexes the elbow and swells", { region: "arm", pairing: "paired", register: "technical", plural: false, variants: ["bicep"] }],
    ["triceps", "the muscle at the back of the upper arm that straightens the elbow", { region: "arm", pairing: "paired", register: "technical", plural: false, variants: ["tricep"] }],
    ["rotator cuff", "the group of muscles and tendons steadying the shoulder joint in its socket", { region: "arm", pairing: "paired", head: "cuff", register: "technical", visibility: "internal" }],
    ["leg", "the lower limb from hip to ankle, standing, striding, and kicking", { region: "leg", pairing: "paired", senseId: "lower-limb", senseLabel: "leg (limb)", cues: ["stood", "walked", "bare", "long", "crossed", "sore", "broken", "shook", "stretched"] }],
    ["thigh", "the part of the leg between hip and knee, the body's strongest segment", { region: "leg", pairing: "paired" }],
    ["hamstring", "the tendon and muscle group at the back of the thigh, strained in a sprint", { region: "leg", pairing: "paired", variants: ["hamstrings"] }],
    ["quadriceps", "the large muscle group at the front of the thigh that straightens the knee", { region: "leg", pairing: "paired", register: "technical", plural: false, variants: ["quad", "quads"] }],
    ["knee", "the joint midway along the leg where it bends, knelt on and knocked together", { region: "leg", pairing: "paired", cues: ["bent", "knelt", "sore", "shook", "buckled", "bare", "scraped"] }],
    ["kneecap", "the small flat bone at the front of the knee, sliding as the leg bends", { region: "leg", pairing: "paired", visibility: "partly-visible" }],
    ["patella", "the kneecap in anatomical dress, the small bone guarding the knee joint", { region: "leg", pairing: "paired", register: "technical", visibility: "partly-visible" }],
    ["shin", "the front of the leg below the knee, bone close under skin and easily bruised", { region: "leg", pairing: "paired" }],
    ["shinbone", "the large bone of the lower leg, felt sharp under the skin of the shin", { region: "leg", pairing: "paired", visibility: "partly-visible" }],
    ["tibia", "the shinbone in anatomical dress, the weight-bearing bone of the lower leg", { region: "leg", pairing: "paired", register: "technical", visibility: "internal" }],
    ["fibula", "the slender bone beside the tibia in the lower leg, thin as a splint", { region: "leg", pairing: "paired", register: "technical", visibility: "internal" }],
    ["calf", "the fleshy back of the lower leg that pushes the foot down in walking", { region: "leg", pairing: "paired", senseId: "lower-leg", senseLabel: "calf (leg)", cues: ["muscle", "cramp", "sore", "tight", "leg", "stretched", "ached"] }],
    ["ankle", "the joint between leg and foot, twisted on curbs and swollen after a fall", { region: "leg", pairing: "paired", cues: ["twisted", "swollen", "sprained", "sore", "thin", "bracelet"] }],
    ["Achilles tendon", "the strong tendon at the back of the ankle joining calf to heel", { region: "leg", pairing: "paired", head: "tendon", visibility: "partly-visible", variants: ["achilles"] }],
    ["joint", "a place where two bones meet and move, knee, elbow, shoulder, or knuckle", { pairing: "multiple", senseId: "bone-joint", senseLabel: "joint (body)", cues: ["sore", "stiff", "ached", "swollen", "cracked", "bent", "knee", "elbow", "finger"] }],
    ["socket", "a hollow in a bone where another bone fits, as the shoulder or hip socket", { pairing: "multiple", visibility: "internal" }],
    ["tendon", "a cord of tough tissue joining muscle to bone, taut in effort", { pairing: "multiple", visibility: "internal" }],
    ["ligament", "a band of tissue joining bone to bone across a joint, torn in a twist", { pairing: "multiple", visibility: "internal" }],
    ["cartilage", "the smooth firm tissue cushioning joints and shaping ear and nose", { pairing: "unspecified", visibility: "internal" }],
    ["muscle", "tissue that contracts to move the body, named singly or as a whole system", { pairing: "multiple", visibility: "partly-visible", senseId: "body-tissue", senseLabel: "muscle (body)", cues: ["sore", "tight", "flexed", "strained", "torn", "strong", "ached", "relaxed"] }],
    ["bone", "one of the hard pieces of the skeleton, or the material they are made of", { pairing: "multiple", visibility: "partly-visible", senseId: "skeleton-piece", senseLabel: "bone (skeleton)", cues: ["broken", "fractured", "white", "dry", "chilled", "deep", "marrow", "cracked"] }],
    ["femur", "the thighbone in anatomical dress, the longest and strongest bone in the body", { region: "leg", pairing: "paired", register: "technical", visibility: "internal" }],
    ["thighbone", "the long bone of the thigh from hip to knee, bearing the body's weight", { region: "leg", pairing: "paired", visibility: "internal" }],
    ["humerus", "the long bone of the upper arm from shoulder to elbow, in anatomical dress", { region: "arm", pairing: "paired", register: "technical", visibility: "internal" }],
    ["radius", "the forearm bone on the thumb side, turning as the hand rotates", { region: "arm", pairing: "paired", register: "technical", visibility: "internal" }],
    ["ulna", "the forearm bone on the little-finger side, forming the point of the elbow", { region: "arm", pairing: "paired", register: "technical", visibility: "internal" }],
    ["hip joint", "the ball-and-socket joint where thigh meets pelvis, bearing every step", { region: "leg", pairing: "paired", head: "joint", visibility: "internal" }],
    ["knee joint", "the hinge where thighbone meets shinbone, guarded by the kneecap", { region: "leg", pairing: "paired", head: "joint", visibility: "internal" }],
    ["armless", "without arms, in description of a statue, a shirt, or a body imagined", { grammar: "adjective", derived: true, region: "arm" }],
    ["legless", "without legs, or too drunk to stand in colloquial dress", { grammar: "adjective", derived: true, region: "leg" }],
    ["boneless", "without bones, or limp as if the bones were gone, as in boneless chicken", { grammar: "adjective", derived: true }],
    ["spineless", "without a spine, or without courage in figurative dress", { grammar: "adjective", derived: true }],
  ]),
  ...specs("extremity", [
    ["hand", "the end of the arm, palm, fingers, and thumb, for gripping, touching, and making", { region: "hand", pairing: "paired", senseId: "body-part", senseLabel: "hand (body)", cues: ["held", "reached", "shook", "trembled", "warm", "cold", "bare", "fingers", "palm", "waved", "washed"] }],
    ["palm", "the inner surface of the hand, lined, cupped, or pressed flat in a gesture", { region: "hand", pairing: "paired", senseId: "hand-surface", senseLabel: "palm (hand)", cues: ["sweaty", "open", "pressed", "cupped", "lines", "flat", "up", "down", "read"] }],
    ["open palm", "a palm turned up or out, showing emptiness, welcome, or surrender", { region: "hand", pairing: "paired", head: "palm" }],
    ["back of the hand", "the outer surface of the hand, veined and knuckled, shown in a dismissal", { region: "hand", pairing: "paired", head: "hand" }],
    ["finger", "one of the four slender digits of the hand beside the thumb, jointed and nailed", { region: "hand", pairing: "multiple", senseId: "hand-digit", senseLabel: "finger (hand)", cues: ["pointed", "tapped", "curled", "long", "thin", "ring", "cut", "traced", "counted"] }],
    ["index finger", "the finger next to the thumb, used for pointing and pressing", { region: "hand", pairing: "paired", head: "finger" }],
    ["middle finger", "the longest finger at the center of the hand, raised in a rude gesture", { region: "hand", pairing: "paired", head: "finger" }],
    ["ring finger", "the finger between middle and little, where a wedding ring is worn", { region: "hand", pairing: "paired", head: "finger" }],
    ["little finger", "the smallest finger at the outer edge of the hand, pinky in informal dress", { region: "hand", pairing: "paired", head: "finger" }],
    ["pinky", "the little finger in colloquial dress, linked in a promise or raised at tea", { region: "hand", pairing: "paired", register: "colloquial" }],
    ["thumb", "the short thick digit opposite the fingers that makes gripping possible", { region: "hand", pairing: "paired", senseId: "hand-digit", senseLabel: "thumb (hand)", cues: ["pressed", "sucked", "raised", "print", "twiddled", "sore"] }],
    ["fingertip", "the tip of a finger, where touch is finest and prints are taken", { region: "hand", pairing: "multiple" }],
    ["fingernail", "the hard plate at the tip of a finger, trimmed, bitten, or painted", { region: "hand", pairing: "multiple" }],
    ["nail", "the hard plate at the tip of a finger or toe, growing from its bed", { region: "hand", pairing: "multiple", senseId: "finger-plate", senseLabel: "nail (finger)", cues: ["bitten", "painted", "trimmed", "broken", "polish", "filed", "long", "short", "finger", "toe"] }],
    ["knuckle", "a joint of a finger, prominent when the hand makes a fist", { region: "hand", pairing: "multiple", cues: ["white", "cracked", "bruised", "rapped", "bare"] }],
    ["fist", "a hand closed tight with fingers curled into the palm, for striking or holding", { region: "hand", pairing: "paired", cues: ["clenched", "raised", "shook", "tight", "pounded", "small"] }],
    ["clenched fist", "a fist closed hard in anger, effort, or resolve, knuckles white", { region: "hand", pairing: "paired", head: "fist" }],
    ["wrist", "the joint between hand and forearm, circled by a watch or a pulse taken there", { region: "hand", pairing: "paired", cues: ["pulse", "watch", "thin", "sore", "twisted", "grabbed"] }],
    ["fingerprint", "the pattern of ridges on a fingertip, and the print it leaves behind", { region: "hand", pairing: "multiple", visibility: "partly-visible" }],
    ["palm print", "the pattern of lines on a palm, and the print a pressed hand leaves", { region: "hand", pairing: "paired", head: "print", visibility: "partly-visible" }],
    ["handspan", "the stretch from thumb tip to little-finger tip of a spread hand", { region: "hand", pairing: "paired" }],
    ["foot", "the end of the leg below the ankle, sole, arch, heel, and toes together", { region: "foot", pairing: "paired", senseId: "body-part", senseLabel: "foot (body)", cues: ["bare", "sore", "stepped", "tapped", "cold", "left", "right", "shoe", "toes", "sole"] }],
    ["bare feet", "feet without shoes or socks, on floor, grass, or hot pavement", { region: "foot", pairing: "paired", head: "feet", plural: false }],
    ["sole", "the underside of the foot that meets the ground, arched and callused", { region: "foot", pairing: "paired", senseId: "foot-underside", senseLabel: "sole (foot)", cues: ["foot", "bare", "callused", "arched", "ticklish", "pressed", "ground"] }],
    ["heel", "the back part of the foot under the ankle, striking first in a stride", { region: "foot", pairing: "paired", senseId: "foot-back", senseLabel: "heel (foot)", cues: ["foot", "sore", "cracked", "struck", "ground", "dug", "lifted"] }],
    ["arch", "the curved middle part of the sole that springs with every step", { region: "foot", pairing: "paired" }],
    ["instep", "the top of the foot between toes and ankle, where laces cross", { region: "foot", pairing: "paired" }],
    ["ball of the foot", "the padded front part of the sole behind the toes, bearing tiptoe weight", { region: "foot", pairing: "paired", head: "foot" }],
    ["toe", "one of the five digits of the foot, stubbed on furniture in the dark", { region: "foot", pairing: "multiple", senseId: "foot-digit", senseLabel: "toe (foot)", cues: ["stubbed", "wiggled", "bare", "nail", "curled", "cold", "big", "little"] }],
    ["big toe", "the largest toe at the inner edge of the foot, pushing off in a stride", { region: "foot", pairing: "paired", head: "toe" }],
    ["little toe", "the smallest toe at the outer edge of the foot, stubbed most often", { region: "foot", pairing: "paired", head: "toe" }],
    ["toenail", "the hard plate at the tip of a toe, trimmed or ingrown and sore", { region: "foot", pairing: "multiple" }],
    ["footprint", "the mark a foot leaves in sand, mud, snow, or dust, heel and toes recorded", { region: "foot", pairing: "multiple", visibility: "partly-visible" }],
    ["tiptoe", "the tips of the toes, walked on for quiet or height, and the walk itself", { region: "foot", pairing: "paired", grammar: "noun" }],
    ["handless", "without hands, in description of a figure, a clock, or a task imagined", { grammar: "adjective", derived: true, region: "hand" }],
    ["footless", "without feet, in description of a figure or a garment imagined", { grammar: "adjective", derived: true, region: "foot" }],
    ["handheld", "held in the hand, as in a handheld device, an adjective of grip and size", { grammar: "adjective", derived: true, region: "hand" }],
    ["barefoot", "with bare feet, without shoes, as in barefoot on the grass", { grammar: "adjective", derived: true, region: "foot" }],
    ["barehanded", "with bare hands, without gloves or tools, as in barehanded in the garden", { grammar: "adjective", derived: true, region: "hand" }],
    ["left-handed", "using the left hand by preference, as in a left-handed writer", { grammar: "adjective", derived: true, region: "hand" }],
    ["right-handed", "using the right hand by preference, as in a right-handed thrower", { grammar: "adjective", derived: true, region: "hand" }],
    ["heavy-handed", "using too much force of hand or manner, as in a heavy-handed edit", { grammar: "adjective", derived: true, region: "hand" }],
    ["light-footed", "stepping lightly and quietly, as in a light-footed dancer on the boards", { grammar: "adjective", derived: true, region: "foot" }],
    ["flat-footed", "with arches fallen flat, or caught unprepared in figurative dress", { grammar: "adjective", derived: true, region: "foot" }],
    ["manual", "done with the hands, as in manual labor or a manual gear change", { grammar: "adjective", derived: true, region: "hand", visibility: "visible" }],
    ["digital", "relating to fingers or toes in anatomical dress, beside its computing sense", { grammar: "adjective", derived: true, region: "hand", register: "technical" }],
  ]),
  ...specs("surface", [
    ["skin", "the outer covering of the body, warm, scarred, freckled, or smooth to the touch", { pairing: "unspecified", senseId: "body-covering", senseLabel: "skin (body)", cues: ["warm", "cold", "smooth", "rough", "pale", "dark", "bare", "touched", "goose", "sensitive", "dry"] }],
    ["complexion", "the color and texture of facial skin, clear, ruddy, pale, or weathered", { region: "head", pairing: "single", register: "formal" }],
    ["skin tone", "the shade of a person's skin, described for makeup, casting, or portraiture", { head: "tone", pairing: "unspecified" }],
    ["undertone", "the hue beneath skin tone, warm, cool, or olive in makeup dress", { pairing: "unspecified" }],
    ["pore", "one of the tiny openings in the skin where sweat and oil reach the surface", { pairing: "multiple", visibility: "partly-visible" }],
    ["scar", "the mark left on skin after a wound heals, pale, raised, or silvered", { pairing: "multiple", cues: ["pale", "raised", "old", "thin", "across", "cheek", "knee", "surgical"] }],
    ["freckle", "a small brown spot on skin darkened by sun, scattered over nose and shoulders", { pairing: "multiple" }],
    ["mole", "a small dark growth on the skin, flat or raised, watched for change", { region: "whole", pairing: "multiple" }],
    ["birthmark", "a mark on the skin present from birth, colored or raised in a lasting shape", { pairing: "multiple" }],
    ["dimple", "a small hollow in cheek or chin that appears with a smile", { region: "head", pairing: "paired" }],
    ["wrinkle", "a line or fold in the skin, at eye corners, brow, or knuckles, deepening with age", { pairing: "multiple", cues: ["deep", "fine", "forehead", "eyes", "lined", "creased"] }],
    ["crease", "a fold line in skin at a joint or in a palm, where bending repeats", { pairing: "multiple" }],
    ["callus", "hardened thick skin from repeated friction, on palms, heels, or fingertips", { pairing: "multiple", visibility: "partly-visible" }],
    ["blister", "a bubble of fluid under skin raised by friction, heat, or a burn", { pairing: "multiple", visibility: "partly-visible" }],
    ["bruise", "a discolored patch where blood leaks under skin after a blow, tender to touch", { pairing: "multiple", visibility: "partly-visible", cues: ["purple", "yellow", "tender", "dark", "fading", "shin", "arm"] }],
    ["cut", "a break in the skin from a sharp edge, bleeding, stinging, or stitched", { pairing: "multiple", visibility: "partly-visible" }],
    ["scrape", "a raw patch where skin has been rubbed away, on knee, elbow, or palm", { pairing: "multiple", visibility: "partly-visible" }],
    ["rash", "an eruption of spots or redness on the skin, itching, spreading, or fading", { pairing: "unspecified", visibility: "partly-visible" }],
    ["sunburn", "reddened painful skin after too much sun, peeling as it heals", { pairing: "unspecified", visibility: "partly-visible" }],
    ["tan", "skin darkened by sun or a lamp, even, fading, or lined by straps", { pairing: "unspecified" }],
    ["pallor", "unusual paleness of the skin, from illness, fright, or a winter indoors", { pairing: "unspecified", register: "literary" }],
    ["flush", "a reddening of the skin, especially the face, from heat, fever, or feeling", { region: "head", pairing: "unspecified", visibility: "partly-visible" }],
    ["goose bumps", "the small raised bumps on skin from cold or a shiver of feeling", { pairing: "multiple", register: "everyday", head: "bumps", plural: false, variants: ["goosebumps", "goose-bumps"] }],
    ["body hair", "hair growing on arms, legs, chest, or back, fine, dark, or shaved away", { head: "hair", pairing: "multiple" }],
    ["stubble", "short stiff hairs growing after shaving, rough on chin and jaw", { region: "head", pairing: "unspecified" }],
    ["cuticle", "the thin skin at the base of a fingernail or toenail, pushed back in grooming", { region: "hand", pairing: "multiple", visibility: "partly-visible" }],
    ["hangnail", "a torn strip of skin beside a fingernail, small and disproportionately sore", { region: "hand", pairing: "multiple", visibility: "partly-visible" }],
    ["wart", "a small rough growth on the skin, on hands, feet, or knees, stubborn to remove", { pairing: "multiple", visibility: "partly-visible" }],
    ["pimple", "a small inflamed spot on the skin, especially the face, in everyday dress", { region: "head", pairing: "multiple", register: "everyday", visibility: "partly-visible" }],
    ["blackhead", "a clogged pore darkened at the surface, on nose, chin, or back", { region: "head", pairing: "multiple", visibility: "partly-visible" }],
    ["stretch mark", "a streaked line in skin stretched by growth or pregnancy, fading silver", { head: "mark", pairing: "multiple" }],
    ["tattoo", "a permanent design marked into the skin with ink, chosen or imposed", { pairing: "multiple", cues: ["ink", "arm", "shoulder", "faded", "fresh", "sleeve", "small"] }],
    ["piercing", "a hole made in ear, nose, lip, or brow to wear jewelry through it", { pairing: "multiple", visibility: "partly-visible" }],
    ["body odor", "the smell of a body, sweat and skin together, in polite descriptive dress", { head: "odor", pairing: "unspecified", visibility: "unspecified", variants: ["body odour"] }],
    ["second skin", "something fitting as closely as skin itself, a garment or a habit worn daily", { head: "skin", pairing: "unspecified", figurative: true, senseId: "close-fitting", senseLabel: "close-fitting layer" }],
    ["skin deep", "only as deep as the skin, superficial in figurative dress for beauty or damage", { head: "deep", pairing: "unspecified", figurative: true, grammar: "adjective", senseId: "superficial", senseLabel: "superficial" }],
    ["skinless", "without skin, or with the skin removed, as in skinless chicken", { grammar: "adjective", derived: true }],
    ["tactile", "relating to touch or the sense of touch, as in tactile memory in the fingers", { grammar: "adjective", derived: true, register: "technical", visibility: "felt" }],
  ]),
  ...specs("internal", [
    ["brain", "the organ inside the skull that thinks, remembers, and directs the body", { region: "head", pairing: "single", senseId: "organ", senseLabel: "brain (organ)", cues: ["thought", "memory", "skull", "injury", "scan", "cells", "worked", "fog"] }],
    ["heart", "the muscular organ in the chest that pumps blood around the body", { region: "torso", pairing: "single", senseId: "organ", senseLabel: "heart (organ)", cues: ["beat", "beating", "raced", "pounded", "chest", "pulse", "attack", "rate", "stopped", "fluttered"] }],
    ["lung", "one of the two organs in the chest that take in air and release breath", { region: "torso", pairing: "paired", senseId: "organ", senseLabel: "lung (organ)", cues: ["breath", "air", "filled", "burned", "capacity", "chest", "smoke", "infection"] }],
    ["liver", "the large organ under the right ribs that filters blood and makes bile", { region: "torso", pairing: "single", senseId: "organ", senseLabel: "liver (organ)", cues: ["bile", "blood", "damage", "disease", "filtered", "ribs", "alcohol"] }],
    ["kidney", "one of the two organs in the back that filter blood and make urine", { region: "torso", pairing: "paired" }],
    ["spleen", "the organ under the left ribs that filters blood and stores its cells", { region: "torso", pairing: "single" }],
    ["pancreas", "the gland behind the stomach that makes insulin and digestive juices", { region: "torso", pairing: "single", register: "technical" }],
    ["gallbladder", "the small sac under the liver that stores bile for digesting fat", { region: "torso", pairing: "single" }],
    ["stomach", "the organ in the abdomen where food is churned and digestion begins", { region: "torso", pairing: "single", senseId: "organ", senseLabel: "stomach (organ)", cues: ["growled", "ached", "empty", "full", "food", "acid", "turned", "sick", "pit"] }],
    ["gut", "the stomach and intestines taken together, where food is broken down and absorbed", { region: "torso", pairing: "single", senseId: "digestive-tract", senseLabel: "gut (body)", cues: ["stomach", "intestines", "digestion", "bacteria", "pain", "health", "twisted"] }],
    ["intestine", "the long coiled tube in the abdomen where food is absorbed, small and large", { region: "torso", pairing: "multiple", variants: ["intestines"] }],
    ["bowel", "the intestine in everyday and clinical dress, and its movements and habits", { region: "torso", pairing: "multiple", variants: ["bowels"] }],
    ["colon", "the large intestine, the final stretch where water is absorbed from waste", { region: "torso", pairing: "single", register: "technical" }],
    ["bladder", "the sac in the pelvis that stores urine until it is released", { region: "torso", pairing: "single" }],
    ["uterus", "the organ in the pelvis where a pregnancy grows, in clinical dress", { region: "torso", pairing: "single", register: "technical" }],
    ["ovary", "one of the two glands in the pelvis that release eggs and hormones", { region: "torso", pairing: "paired", register: "technical" }],
    ["prostate", "the gland below the bladder in men, around the start of the urethra", { region: "torso", pairing: "single", register: "technical" }],
    ["testicle", "one of the two glands in the scrotum that make sperm and testosterone", { region: "torso", pairing: "paired", register: "technical" }],
    ["gland", "an organ that makes and releases a substance, sweat, saliva, or a hormone", { pairing: "multiple" }],
    ["thyroid", "the gland at the front of the neck that sets the body's metabolic pace", { region: "neck", pairing: "single", register: "technical" }],
    ["pituitary gland", "the small gland under the brain that directs other glands by hormones", { region: "head", pairing: "single", head: "gland", register: "technical" }],
    ["adrenal gland", "one of the two glands above the kidneys that release adrenaline under stress", { region: "torso", pairing: "paired", head: "gland", register: "technical" }],
    ["nerve", "a cord of fibers carrying signals between brain, spinal cord, and body", { pairing: "multiple", senseId: "signal-cord", senseLabel: "nerve (body)", cues: ["pinched", "damaged", "signals", "pain", "endings", "sciatic", "optic", "cells"] }],
    ["spinal cord", "the thick cord of nerves inside the spine carrying signals to and from the brain", { region: "torso", pairing: "single", head: "cord" }],
    ["vessel", "a tube in the body carrying blood or another fluid, artery, vein, or duct", { pairing: "multiple", senseId: "body-tube", senseLabel: "vessel (body)", cues: ["blood", "artery", "vein", "capillary", "burst", "narrowed", "fluid"] }],
    ["blood vessel", "a tube carrying blood around the body, artery, vein, or capillary", { head: "vessel", pairing: "multiple" }],
    ["artery", "a vessel carrying blood away from the heart, pulsing under the skin", { pairing: "multiple" }],
    ["vein", "a vessel carrying blood toward the heart, blue-green under pale skin", { pairing: "multiple", visibility: "partly-visible", cues: ["blue", "raised", "blood", "arm", "neck", "drew", "collapsed"] }],
    ["capillary", "one of the tiniest blood vessels, where blood and tissue exchange gases", { pairing: "multiple", register: "technical" }],
    ["aorta", "the main artery leaving the heart, arching over and down the back", { region: "torso", pairing: "single", register: "technical" }],
    ["windpipe", "the tube carrying air from throat to lungs, ringed with cartilage", { region: "neck", pairing: "single", visibility: "internal" }],
    ["trachea", "the windpipe in anatomical dress, the air tube below the voice box", { region: "neck", pairing: "single", register: "technical" }],
    ["esophagus", "the tube carrying food from throat to stomach, in anatomical dress", { region: "neck", pairing: "single", register: "technical", variants: ["oesophagus"] }],
    ["larynx", "the voice box at the top of the windpipe where vocal cords vibrate", { region: "neck", pairing: "single", register: "technical" }],
    ["pharynx", "the passage behind nose and mouth where air and food routes cross", { region: "neck", pairing: "single", register: "technical" }],
    ["sinus", "one of the air-filled hollows in the skull bones around the nose", { region: "head", pairing: "multiple", visibility: "internal" }],
    ["diaphragm", "the sheet of muscle under the lungs that drives breathing up and down", { region: "torso", pairing: "single" }],
    ["bone marrow", "the soft tissue inside bones where blood cells are made, red and yellow", { head: "marrow", pairing: "unspecified" }],
    ["marrow", "the soft substance inside a bone, and by extension the innermost part", { pairing: "unspecified", visibility: "internal" }],
    ["organ", "a part of the body with a particular job, heart, liver, lung, or skin", { pairing: "multiple", senseId: "body-organ", senseLabel: "organ (body)", cues: ["donor", "transplant", "internal", "vital", "failed", "body", "tissue"] }],
    ["tissue", "a group of similar cells working together, muscle, nerve, or skin tissue", { pairing: "unspecified", senseId: "body-tissue", senseLabel: "tissue (body)", cues: ["muscle", "nerve", "scar", "sample", "cells", "soft", "deep", "damage"] }],
    ["cell", "the smallest living unit of the body, blood cell, nerve cell, skin cell", { pairing: "multiple", senseId: "body-cell", senseLabel: "cell (body)", cues: ["blood", "nerve", "skin", "cancer", "division", "membrane", "white", "red"] }],
    ["membrane", "a thin sheet of tissue lining or covering a part, delicate and permeable", { pairing: "multiple" }],
    ["valve", "a flap in the heart or a vein that keeps blood flowing one way", { pairing: "multiple", senseId: "heart-valve", senseLabel: "valve (heart)", cues: ["heart", "blood", "replaced", "leaking", "mitral", "vein"] }],
    ["ventricle", "one of the two lower chambers of the heart that pump blood outward", { region: "torso", pairing: "paired", register: "technical" }],
    ["atrium", "one of the two upper chambers of the heart that receive returning blood", { region: "torso", pairing: "paired", register: "technical" }],
    ["heart chamber", "one of the four spaces inside the heart where blood gathers and pumps", { region: "torso", pairing: "multiple", head: "chamber" }],
    ["bronchi", "the two main air tubes branching from the windpipe into the lungs", { region: "torso", pairing: "paired", register: "technical", plural: false, variants: ["bronchus"] }],
    ["alveoli", "the tiny air sacs in the lungs where oxygen passes into the blood", { region: "torso", pairing: "multiple", register: "technical", plural: false }],
    ["duct", "a tube in the body carrying fluid from a gland, tear, bile, or sweat duct", { pairing: "multiple", senseId: "body-duct", senseLabel: "duct (body)", cues: ["tear", "bile", "sweat", "blocked", "gland", "milk"] }],
    ["tract", "a system of organs or a bundle of nerve fibers, digestive or urinary tract", { pairing: "multiple", senseId: "body-tract", senseLabel: "tract (body)", cues: ["digestive", "urinary", "respiratory", "infection", "nerve"] }],
    ["chamber", "a hollow space inside an organ, as in the chambers of the heart", { pairing: "multiple", senseId: "organ-chamber", senseLabel: "chamber (organ)", cues: ["heart", "blood", "upper", "lower", "pumping"] }],
    ["heartless", "without a heart, or without pity in figurative dress for a cruel act", { grammar: "adjective", derived: true, region: "torso" }],
    ["gutless", "without guts or courage in colloquial figurative dress", { grammar: "adjective", derived: true, region: "torso", register: "colloquial" }],
    ["visceral", "relating to the internal organs, or felt deep in the gut rather than reasoned", { grammar: "adjective", derived: true, register: "technical", visibility: "felt" }],
    ["cardiac", "relating to the heart, as in cardiac muscle or a cardiac arrest", { grammar: "adjective", derived: true, register: "technical", region: "torso" }],
    ["pulmonary", "relating to the lungs, as in pulmonary artery or pulmonary disease", { grammar: "adjective", derived: true, register: "technical", region: "torso" }],
    ["renal", "relating to the kidneys, as in renal failure or a renal artery", { grammar: "adjective", derived: true, register: "technical", region: "torso" }],
    ["hepatic", "relating to the liver, as in hepatic function or a hepatic vein", { grammar: "adjective", derived: true, register: "technical", region: "torso" }],
    ["cerebral", "relating to the brain, or intellectual in figurative dress", { grammar: "adjective", derived: true, register: "technical", region: "head" }],
  ]),
  ...specs("substance", [
    ["blood", "the red fluid pumped by the heart through vessels, carrying oxygen everywhere", { visibility: "partly-visible", senseId: "body-fluid", senseLabel: "blood (body)", cues: ["red", "flowed", "dripped", "pressure", "test", "loss", "warm", "pumped", "veins"] }],
    ["plasma", "the pale liquid part of blood in which cells float, donated and transfused", { visibility: "partly-visible", register: "technical" }],
    ["serum", "the clear fluid left when blood clots, used in tests and treatments", { visibility: "partly-visible", register: "technical" }],
    ["sweat", "the salty fluid skin releases to cool the body, beading on brow and back", { region: "whole", visibility: "visible", senseId: "body-fluid", senseLabel: "sweat (body)", cues: ["beaded", "dripped", "brow", "forehead", "smell", "shirt", "cold", "poured"] }],
    ["tear", "a drop of the fluid that wets the eye, shed in grief, laughter, or wind", { region: "head", pairing: "multiple", visibility: "visible", senseId: "eye-drop", senseLabel: "tear (eye)", cues: ["eye", "eyes", "cheek", "cried", "wiped", "rolled", "shed", "grief", "laughter", "single"] }],
    ["tears", "the fluid of the eyes shed in weeping, and the weeping itself in one word", { region: "head", pairing: "multiple", visibility: "visible", plural: false, senseId: "eye-fluid", senseLabel: "tears (eyes)", cues: ["eyes", "cheeks", "cried", "wiped", "streamed", "burst", "into", "held", "back"] }],
    ["saliva", "the fluid the mouth makes to wet food and begin digestion, in formal dress", { region: "head", visibility: "partly-visible", register: "formal" }],
    ["spit", "saliva in everyday dress, and the act of ejecting it from the mouth", { region: "head", visibility: "visible", register: "everyday", senseId: "saliva", senseLabel: "spit (saliva)", cues: ["mouth", "ground", "swallowed", "dry", "flew", "chin"] }],
    ["mucus", "the slippery fluid lining nose, throat, and gut, trapping dust and germs", { region: "head", visibility: "partly-visible" }],
    ["phlegm", "thick mucus coughed up from the chest and throat during a cold", { region: "torso", visibility: "partly-visible" }],
    ["bile", "the bitter green fluid the liver makes to digest fat, stored in the gallbladder", { region: "torso", visibility: "internal", senseId: "liver-fluid", senseLabel: "bile (liver)", cues: ["liver", "gallbladder", "bitter", "green", "rose", "throat", "taste", "vomited"] }],
    ["urine", "the fluid the kidneys make and the bladder stores, in clinical dress", { region: "torso", visibility: "partly-visible", register: "technical" }],
    ["semen", "the fluid carrying sperm, named in clinical and reproductive dress", { region: "torso", visibility: "partly-visible", register: "technical" }],
    ["breast milk", "the milk a mother's body makes to feed an infant, in plain descriptive dress", { region: "torso", head: "milk", visibility: "partly-visible" }],
    ["earwax", "the waxy substance the ear canal makes to trap dust and guard the eardrum", { region: "head", visibility: "partly-visible", register: "everyday" }],
    ["dandruff", "flakes of dead skin shed from the scalp onto shoulders and collars", { region: "head", visibility: "visible", register: "everyday" }],
    ["pus", "the thick fluid of infection, white or yellow, gathering in a wound or boil", { visibility: "partly-visible" }],
    ["lymph", "the clear fluid draining tissues back to the blood, carrying immune cells", { visibility: "internal", register: "technical" }],
    ["hormone", "a chemical messenger released into the blood to direct distant organs", { visibility: "internal", register: "technical", pairing: "multiple" }],
    ["adrenaline", "the hormone of alarm and effort that speeds heart and breath under stress", { visibility: "internal", register: "technical", variants: ["epinephrine"] }],
    ["insulin", "the hormone from the pancreas that governs blood sugar, injected by many", { visibility: "internal", register: "technical" }],
    ["collagen", "the tough protein giving skin, tendon, and bone their strength and stretch", { visibility: "internal", register: "technical" }],
    ["keratin", "the hard protein of hair, nails, and outer skin, named in technical dress", { visibility: "partly-visible", register: "technical" }],
    ["melanin", "the pigment that colors skin, hair, and eyes, deepening under sun", { region: "whole", visibility: "partly-visible", register: "technical" }],
    ["hemoglobin", "the red protein in blood cells that carries oxygen around the body", { visibility: "internal", register: "technical", variants: ["haemoglobin"] }],
    ["platelet", "a tiny fragment in blood that helps it clot at a wound", { visibility: "internal", register: "technical", pairing: "multiple" }],
    ["white blood cell", "a blood cell that fights infection, counted in a laboratory test", { head: "cell", visibility: "internal", register: "technical", pairing: "multiple" }],
    ["red blood cell", "a blood cell carrying oxygen, giving blood its red color in millions", { head: "cell", visibility: "internal", register: "technical", pairing: "multiple" }],
    ["antibody", "a protein the immune system makes to mark germs for destruction", { visibility: "internal", register: "technical", pairing: "multiple" }],
    ["enzyme", "a protein that speeds a chemical change in digestion or cells", { visibility: "internal", register: "technical", pairing: "multiple" }],
    ["fat", "the soft tissue under skin storing energy, and the substance itself in food", { region: "whole", visibility: "partly-visible", senseId: "body-tissue", senseLabel: "fat (body)", cues: ["body", "stored", "under", "skin", "belly", "burned", "layer", "saturated"] }],
    ["gastric juice", "the acid fluid the stomach makes to break down food, in technical dress", { region: "torso", head: "juice", visibility: "internal", register: "technical" }],
    ["stomach acid", "the acid in the stomach that digests food and can burn the throat rising", { region: "torso", head: "acid", visibility: "internal" }],
    ["humor", "one of the four body fluids of old medicine, blood, phlegm, and the biles", { visibility: "internal", register: "archaic", senseId: "body-fluid", senseLabel: "humor (body fluid)", variants: ["humour"], cues: ["four", "blood", "phlegm", "bile", "balance", "medieval", "fluids"] }],
    ["bloodless", "without blood, or drained of it, pale as a bloodless face after shock", { grammar: "adjective", derived: true, visibility: "partly-visible" }],
  ]),
  ...specs("sensation", [
    ["breath", "air drawn into and let out of the lungs, and one such drawing named singly", { region: "torso", visibility: "audible", senseId: "body-breath", senseLabel: "breath (body)", cues: ["took", "held", "deep", "sharp", "caught", "ragged", "warm", "fogged", "short", "drew"] }],
    ["heartbeat", "one beat of the heart, and the sound and thump of beating together", { region: "torso", visibility: "audible", cues: ["loud", "fast", "slow", "heard", "felt", "skipped", "steady"] }],
    ["pulse", "the rhythmic throb of arteries as the heart beats, felt at wrist and neck", { region: "whole", visibility: "felt", senseId: "artery-throb", senseLabel: "pulse (body)", cues: ["wrist", "neck", "felt", "racing", "weak", "strong", "checked", "beat", "throat"] }],
    ["heart rate", "the number of heartbeats in a minute, read as a figure in clinical dress", { region: "torso", head: "rate", visibility: "unspecified", register: "technical" }],
    ["blood pressure", "the force of blood against vessel walls, read as two numbers on a cuff", { head: "pressure", visibility: "unspecified", register: "technical", abbrev: ["BP"], senseId: "vessel-force", senseLabel: "blood pressure (reading)" }],
    ["body temperature", "the warmth of the body read by thermometer, rising in fever", { head: "temperature", visibility: "unspecified", register: "technical" }],
    ["body heat", "the warmth a body gives off, felt through a shirt or under blankets", { head: "heat", visibility: "felt" }],
    ["blink", "a quick closing and opening of the eyelids, and the instant it takes", { region: "head", visibility: "visible", senseId: "eyelid-movement", senseLabel: "blink (eyes)", cues: ["eyes", "quick", "slow", "single", "hard", "rapid"] }],
    ["swallow", "one act of moving food, drink, or saliva down the throat", { region: "neck", visibility: "partly-visible", senseId: "throat-act", senseLabel: "swallow (throat)", cues: ["hard", "dry", "painful", "single", "water", "pill", "throat"] }],
    ["cough", "a sharp expulsion of air from the lungs, clearing the throat or marking illness", { region: "torso", visibility: "audible", senseId: "lung-expulsion", senseLabel: "cough (body)", cues: ["dry", "wet", "hacking", "fit", "chest", "throat", "persistent", "small"] }],
    ["sneeze", "a sudden explosive breath through nose and mouth, scattering droplets", { region: "head", visibility: "audible" }],
    ["yawn", "a wide opening of the mouth drawing deep air, from tiredness or boredom", { region: "head", visibility: "visible" }],
    ["hiccup", "a sharp involuntary intake of breath with a click, repeating in a fit", { region: "torso", visibility: "audible", variants: ["hiccough"] }],
    ["sigh", "a long audible breath let out in relief, weariness, or longing", { region: "torso", visibility: "audible" }],
    ["gasp", "a short sharp intake of breath in shock, pain, or surfacing from water", { region: "torso", visibility: "audible" }],
    ["shiver", "a trembling of the whole body from cold, fever, or a thrill of feeling", { region: "whole", visibility: "visible" }],
    ["tremor", "an involuntary shaking of hands, voice, or body, fine or violent", { region: "whole", visibility: "visible", register: "technical" }],
    ["twitch", "a small involuntary jerk of a muscle, eyelid, or finger", { visibility: "visible" }],
    ["spasm", "a sudden involuntary contraction of muscle, gripping back, gut, or calf", { visibility: "felt", register: "technical" }],
    ["cramp", "a painful sustained contraction of muscle, in calf, foot, or writing hand", { visibility: "felt" }],
    ["ache", "a dull steady pain in a part of the body, head, back, tooth, or limbs", { visibility: "felt", senseId: "dull-pain", senseLabel: "ache (body)", cues: ["dull", "head", "back", "tooth", "muscle", "deep", "steady", "bones"] }],
    ["pain", "the body's signal of hurt, sharp, dull, burning, or throbbing, located or spread", { visibility: "felt", cues: ["sharp", "dull", "burning", "throbbing", "chest", "back", "sudden", "constant"] }],
    ["itch", "an irritation of the skin that asks to be scratched, from bite, rash, or wool", { region: "whole", visibility: "felt" }],
    ["hunger", "the body's want of food, felt in the stomach and sharpened by smell", { region: "torso", visibility: "felt", senseId: "food-want", senseLabel: "hunger (body)", cues: ["stomach", "food", "gnawing", "sharp", "ate", "meal", "pangs"] }],
    ["thirst", "the body's want of water, dry in the mouth and throat after heat or effort", { region: "neck", visibility: "felt", senseId: "water-want", senseLabel: "thirst (body)", cues: ["water", "dry", "mouth", "throat", "drank", "parched", "glass"] }],
    ["appetite", "the desire to eat, keen before a meal or lost in illness and grief", { region: "torso", visibility: "felt" }],
    ["fatigue", "weariness of body or mind after effort, heavy in limbs and eyelids", { region: "whole", visibility: "felt", register: "formal" }],
    ["fever", "a raised body temperature in illness, with chills, sweat, and aching", { region: "whole", visibility: "felt", senseId: "raised-temperature", senseLabel: "fever (body)", cues: ["high", "broke", "temperature", "chills", "sweat", "ill", "degrees", "burning"] }],
    ["chill", "a shivering cold felt in the body, at fever's onset or in a draft", { region: "whole", visibility: "felt", senseId: "body-shiver", senseLabel: "chill (body)", cues: ["fever", "shivered", "spine", "draft", "sudden", "bones", "felt"] }],
    ["nausea", "the sick feeling before vomiting, rising from stomach to throat", { region: "torso", visibility: "felt", register: "technical" }],
    ["dizziness", "a spinning or unsteady feeling, the room tilting when standing too fast", { region: "head", visibility: "felt" }],
    ["numbness", "loss of feeling in a part, fingers, foot, or face, from cold or pressure", { visibility: "felt" }],
    ["tingling", "a pins-and-needles feeling in skin or limbs as feeling returns", { visibility: "felt" }],
    ["soreness", "tenderness in muscles or skin after effort, a blow, or a long day", { visibility: "felt" }],
    ["stiffness", "resistance in joints or muscles to bending, worst on waking", { visibility: "felt", senseId: "joint-stiffness", senseLabel: "stiffness (body)", cues: ["joints", "neck", "morning", "muscles", "back", "fingers", "woke"] }],
    ["weakness", "loss of strength in a limb or the whole body, from illness or effort", { region: "whole", visibility: "felt", senseId: "strength-loss", senseLabel: "weakness (body)", cues: ["legs", "arms", "sudden", "muscle", "felt", "knees", "illness"] }],
    ["sleepiness", "the body's pull toward sleep, heavy eyelids and a drifting mind", { region: "whole", visibility: "felt" }],
    ["wakefulness", "the state of being awake, alert or lying open-eyed in the dark", { region: "whole", visibility: "felt", register: "formal" }],
    ["respiration", "the act of breathing, rate and depth read in clinical dress", { region: "torso", visibility: "audible", register: "technical" }],
    ["digestion", "the body's breaking down of food in stomach and intestines after a meal", { region: "torso", visibility: "internal", register: "technical" }],
    ["circulation", "the movement of blood around the body through heart and vessels", { region: "whole", visibility: "internal", register: "technical" }],
    ["reflex", "an involuntary response, knee jerk, blink, or startle, faster than thought", { visibility: "visible", register: "technical" }],
    ["perspiration", "sweating in formal dress, the skin's cooling fluid under effort or fever", { region: "whole", visibility: "visible", register: "formal" }],
    ["blush", "a reddening of the face from embarrassment, heat, or feeling, rising unbidden", { region: "head", visibility: "visible" }],
    ["cardiopulmonary resuscitation", "the emergency pressing of the chest and breathing for another, in clinical dress", { region: "torso", head: "resuscitation", visibility: "visible", register: "technical", abbrev: ["CPR"] }],
    ["breathless", "short of breath or holding the breath, from effort, fear, or wonder", { grammar: "adjective", derived: true, region: "torso", visibility: "felt" }],
  ]),
  ...specs("gesture", [
    ["posture", "the position in which a body is held, upright, slumped, or braced", { senseId: "body-position", senseLabel: "posture (body)", cues: ["upright", "slumped", "straight", "poor", "good", "shoulders", "back", "seated"] }],
    ["stance", "the way a body stands, feet planted wide or weight on one leg", { region: "leg", senseId: "standing-position", senseLabel: "stance (body)", cues: ["wide", "feet", "planted", "relaxed", "fighting", "weight", "legs"] }],
    ["gait", "the manner of walking, stride, sway, and speed taken as one signature", { region: "leg", register: "formal" }],
    ["gesture", "a movement of hand, head, or body that signals meaning to a watcher", { region: "whole" }],
    ["shrug", "a lifting of the shoulders signaling doubt, indifference, or not knowing", { region: "torso" }],
    ["nod", "a dipping of the head signaling yes, greeting, or acknowledgment", { region: "head" }],
    ["bow", "a bending of head or body in greeting, respect, or thanks after performance", { region: "whole", senseId: "body-bend", senseLabel: "bow (body)", cues: ["deep", "slight", "head", "audience", "respect", "greeting", "took", "low"] }],
    ["crouch", "a low bent position, knees folded and body close to the ground", { region: "whole" }],
    ["squat", "a position with knees bent and heels down, body lowered over the feet", { region: "leg" }],
    ["kneel", "the act or position of resting on one or both knees, in prayer or work", { region: "leg", grammar: "verb" }],
    ["slouch", "a drooping posture, shoulders rounded and spine curved in a chair", { region: "torso" }],
    ["lean", "an inclination of the body toward or against something, weight shifted", { region: "whole", senseId: "body-inclination", senseLabel: "lean (body)", cues: ["against", "forward", "back", "wall", "doorway", "toward", "in"] }],
    ["reach", "an extension of arm or body toward something, and the distance it covers", { region: "arm", senseId: "arm-extension", senseLabel: "reach (arm)", cues: ["arm", "hand", "toward", "for", "long", "beyond", "within", "shelf"] }],
    ["grip", "a firm hold of the hand on something, and the strength of that hold", { region: "hand", senseId: "hand-hold", senseLabel: "grip (hand)", cues: ["firm", "tight", "hand", "fingers", "loosened", "iron", "handle", "sword"] }],
    ["stride", "a long step, and the pattern of steps in a walk or run taken together", { region: "leg", senseId: "long-step", senseLabel: "stride (leg)", cues: ["long", "quick", "broke", "matched", "legs", "walked", "confident"] }],
    ["step", "one movement of a foot in walking, and the distance that movement covers", { region: "foot", senseId: "foot-movement", senseLabel: "step (foot)", cues: ["forward", "back", "took", "small", "quick", "foot", "toward", "aside"] }],
    ["footstep", "a step and the sound or mark it makes, heard on stairs or seen in snow", { region: "foot", visibility: "audible" }],
    ["wave", "a movement of the hand in greeting or farewell, raised and fluttered", { region: "hand", senseId: "hand-wave", senseLabel: "wave (hand)", cues: ["hand", "goodbye", "greeting", "dismissive", "small", "returned", "platform"] }],
    ["point", "an extension of finger or hand toward something to direct attention", { region: "hand", senseId: "finger-point", senseLabel: "point (finger)", grammar: "verb", cues: ["finger", "at", "toward", "accusing", "window", "door"] }],
    ["beckon", "a curling movement of fingers or hand calling someone nearer", { region: "hand", grammar: "verb" }],
    ["embrace", "a holding of another body in the arms, in greeting, comfort, or love", { region: "arm" }],
    ["hug", "a brief embrace with arms around shoulders or waist, in everyday dress", { region: "arm", register: "everyday" }],
    ["kiss", "a pressing of lips to skin in greeting, love, or farewell, and its sound", { region: "head", senseId: "lip-press", senseLabel: "kiss (lips)", cues: ["cheek", "lips", "forehead", "goodbye", "soft", "quick", "blew"] }],
    ["handshake", "a clasping of right hands in greeting or agreement, firm, limp, or warm", { region: "hand" }],
    ["body language", "the signals posture, gesture, and expression send beside or against words", { head: "language", senseId: "gesture-signals", senseLabel: "body language (gesture)" }],
    ["eye contact", "a meeting of gazes between two people, held, broken, or avoided", { region: "head", head: "contact" }],
    ["folded arms", "arms crossed over the chest, a closed or self-holding posture", { region: "arm", head: "arms", plural: false }],
    ["crossed legs", "legs laid one over the other seated, ankle on knee or knee on knee", { region: "leg", head: "legs", plural: false }],
    ["open arms", "arms spread wide in welcome, and the welcome itself in figurative dress", { region: "arm", head: "arms", plural: false }],
    ["bowed head", "a head lowered in grief, prayer, shame, or concentration", { region: "head", head: "head" }],
    ["slumped shoulders", "shoulders drooped forward in weariness, defeat, or a long desk day", { region: "torso", head: "shoulders", plural: false }],
    ["head tilt", "an inclination of the head to one side, listening, puzzled, or fond", { region: "head", head: "tilt" }],
    ["chin lift", "a raising of the chin in defiance, pride, or a greeting across a room", { region: "head", head: "lift" }],
    ["lip bite", "a catching of the lower lip between teeth, in thought, worry, or restraint", { region: "head", head: "bite" }],
    ["nail biting", "the habit of biting fingernails in anxiety or concentration, hands to mouth", { region: "hand", head: "biting" }],
    ["foot tap", "a rhythmic tapping of a foot, impatient, musical, or anxious under a table", { region: "foot", head: "tap", visibility: "audible" }],
    ["hand wringing", "a twisting of the hands together in anxiety or pleading, fingers interlaced", { region: "hand", head: "wringing" }],
    ["pacing", "walking back and forth in a small space, in thought, worry, or waiting", { region: "leg" }],
    ["cold feet", "a loss of nerve before an undertaking, in figurative dress from chilly toes", { region: "foot", head: "feet", figurative: true, plural: false, senseId: "loss-of-nerve", senseLabel: "loss of nerve" }],
    ["by heart", "from memory without the page, in figurative dress from the heart as seat of memory", { region: "torso", head: "heart", figurative: true, grammar: "adverb", senseId: "from-memory", senseLabel: "from memory" }],
    ["head over heels", "completely in love, in figurative dress from tumbling head over heels", { region: "whole", head: "heels", figurative: true, grammar: "adverb", senseId: "completely-in-love", senseLabel: "completely in love" }],
    ["at hand", "near in place or time, in figurative dress from a thing beside the hand", { region: "hand", head: "hand", figurative: true, grammar: "adverb", senseId: "near", senseLabel: "near" }],
    ["on foot", "walking rather than riding, in plain dress from feet on the ground", { region: "foot", head: "foot", figurative: true, grammar: "adverb", senseId: "walking", senseLabel: "walking" }],
    ["eye to eye", "in agreement, in figurative dress from gazes meeting at one level", { region: "head", head: "eye", figurative: true, grammar: "adverb", senseId: "in-agreement", senseLabel: "in agreement" }],
    ["face to face", "in each other's presence, in plain dress from faces turned toward each other", { region: "head", head: "face", figurative: true, grammar: "adverb" }],
    ["hand in hand", "holding hands, or together in figurative dress for things that accompany", { region: "hand", head: "hand", figurative: true, grammar: "adverb" }],
    ["back to back", "with backs touching, or consecutive in figurative dress for events in a row", { region: "torso", head: "back", figurative: true, grammar: "adverb" }],
    ["shoulder to shoulder", "side by side in support, in figurative dress from bodies in a line", { region: "torso", head: "shoulder", figurative: true, grammar: "adverb" }],
    ["cheek to cheek", "with cheeks touching, in a dance or an embrace, faces side by side", { region: "head", head: "cheek", figurative: true, grammar: "adverb" }],
    ["toe to toe", "in direct confrontation, in figurative dress from feet squared against feet", { region: "foot", head: "toe", figurative: true, grammar: "adverb" }],
    ["arm in arm", "with arms linked in walking, companionable and close in plain dress", { region: "arm", head: "arm", figurative: true, grammar: "adverb" }],
    ["gut feeling", "an instinctive judgment without stated reasons, in figurative dress from the abdomen", { region: "torso", head: "feeling", figurative: true, visibility: "felt", senseId: "instinct", senseLabel: "instinct" }],
    ["heart attack", "a sudden failure of blood flow to the heart, in plain clinical dress", { region: "torso", head: "attack", visibility: "internal", senseId: "cardiac-event", senseLabel: "heart attack (cardiac)" }],
  ]),
];

const KIND_NOTES: Record<BodyWordKind, string> = {
  whole: "whole-body wording frames the person entire before any part is singled out",
  "head-face": "head-and-face wording gathers looking, speaking, and recognition in one compass",
  torso: "torso wording carries breath, posture, and the center a gesture turns around",
  limb: "limb wording is reach and stride, the body's levers caught in motion or rest",
  extremity: "extremity wording is touch and footing, where the body meets the world",
  surface: "surface wording is the visible record a body carries into every scene",
  internal: "internal wording names what a passage cannot see and must infer or imagine",
  substance: "substance wording crosses the surface and leaves evidence behind it",
  sensation: "sensation wording is the body's own report, felt before it is seen",
  gesture: "gesture wording is the body as signal, deliberate, habitual, or betraying",
};

function buildEntry(spec: EntrySpec): BodyCatalogEntry {
  const defaults = KIND_DEFAULTS[spec.kind];
  const components = spec.display.toLowerCase()
    .replace(/['’]/g, "").split(/[\s-]+/).filter(Boolean);
  const variants = new Set<string>(spec.variants ?? []);
  if (spec.plural !== false) {
    variants.add(typeof spec.plural === "string"
      ? spec.plural : pluralOf(spec.display));
  }
  for (const variant of [...variants]) {
    if (variant.toLowerCase() === spec.display.toLowerCase()) {
      variants.delete(variant);
    }
  }
  const primary: BodySense = {
    id: spec.senseId ?? spec.kind,
    label: spec.senseLabel ?? spec.kind,
    gloss: spec.gloss,
    cues: spec.cues ?? BODY_CUES,
    bodily: !(spec.figurative ?? false),
    grammar: spec.grammar ?? "noun",
  };
  const others = [...(OTHER_SENSES[spec.display] ?? [])];
  if (NAMEABLE.has(spec.display)) others.push(NAME_SENSE);
  const senses = [primary, ...others];
  const region = spec.region ?? defaults.region;
  const visibility = spec.visibility ?? defaults.visibility;
  const register = spec.register ?? "neutral";
  const pairing = spec.pairing ?? "unspecified";
  const note = spec.note ??
    `In passage texture, ${spec.display} sits in the ${region} ` +
    `region with ${visibility} visibility; its register note is ` +
    `${register}, its pairing is ${pairing}, and ` +
    `${KIND_NOTES[spec.kind]}.`;
  return {
    id: slug(spec.display),
    display: spec.display,
    variants: [...variants],
    abbreviations: spec.abbrev ?? [],
    kind: spec.kind,
    region,
    visibility,
    register,
    pairing,
    grammar: spec.grammar ?? "noun",
    figurative: spec.figurative ?? false,
    components,
    headForm: spec.head !== undefined
      ? spec.head
      : components.length > 1
        ? components[components.length - 1]
        : null,
    gloss: spec.gloss,
    senses,
    note,
    ...(senses.length > 1
      ? {
          ambiguityNote:
            `One spelling, several readings: ${senses
              .map((s) => s.label).join(", ")}. Nearby words and ` +
            `the shape of the construction are counted as a lean, ` +
            `never a ruling.`,
        }
      : {}),
  };
}

export const BODY_WORD_CATALOG: readonly BodyCatalogEntry[] =
  CATALOG_SPECS.map(buildEntry);

// ---------------------------------------------------------------------------
// Catalog access
// ---------------------------------------------------------------------------

/** Lowercase, unify apostrophes and hyphens: "Goose-Bumps" -> "goose bumps". */
export function normalizeBodyWordForm(raw: string): string {
  return raw.trim().toLowerCase().replace(/[’]/g, "'")
    .replace(/[-_]+/g, " ").replace(/\s+/g, " ")
    .replace(/\.+$/g, "");
}

const CATALOG_BY_KEY = new Map<string, BodyCatalogEntry>();
for (const item of BODY_WORD_CATALOG) {
  for (const form of [item.display, ...item.variants,
    ...item.abbreviations]) {
    const key = normalizeBodyWordForm(form);
    if (!CATALOG_BY_KEY.has(key)) CATALOG_BY_KEY.set(key, item);
  }
}

/**
 * Catalog entry for a single catalogued spelling, or null.
 * Modifier phrases ("trembling hand"), measurement phrases,
 * and candidate compounds are read by findBodyWordForms /
 * parseBodyWordSurface, not by this lookup. A possessive
 * spelling ("heart's", "hands'") resolves to its entry.
 */
export function bodyWordCatalogEntry(
  form: string,
): BodyCatalogEntry | null {
  let key = normalizeBodyWordForm(form);
  if (!key) return null;
  const direct = CATALOG_BY_KEY.get(key);
  if (direct) return direct;
  key = key.replace(/'s$/g, "").replace(/'$/g, "");
  return CATALOG_BY_KEY.get(key) ?? null;
}

export function bodyWordsByKind(
  kind: BodyWordKind,
): BodyCatalogEntry[] {
  return BODY_WORD_CATALOG.filter((item) => item.kind === kind);
}

export function bodyWordsByRegion(
  region: BodyRegion,
): BodyCatalogEntry[] {
  return BODY_WORD_CATALOG.filter((item) => item.region === region);
}

export function bodyWordsByVisibility(
  visibility: BodyVisibility,
): BodyCatalogEntry[] {
  return BODY_WORD_CATALOG.filter(
    (item) => item.visibility === visibility);
}

export function bodyWordsByRegister(
  register: BodyRegister,
): BodyCatalogEntry[] {
  return BODY_WORD_CATALOG.filter(
    (item) => item.register === register);
}

export function bodyWordsByPairing(
  pairing: BodyPairing,
): BodyCatalogEntry[] {
  return BODY_WORD_CATALOG.filter((item) => item.pairing === pairing);
}

/** Entries carrying more than one reading candidate. */
export function ambiguousBodyWords(): BodyCatalogEntry[] {
  return BODY_WORD_CATALOG.filter((item) => item.senses.length > 1);
}

/** Phrase entries built on one head word ("cage", "finger", "hand"). */
export function bodyPhrasesWith(head: string): BodyCatalogEntry[] {
  const piece = normalizeBodyWordForm(head);
  return BODY_WORD_CATALOG.filter(
    (item) => item.components.length > 1 && item.headForm === piece,
  );
}

/** Figurative idiom entries built from body words. */
export function figurativeBodyWords(): BodyCatalogEntry[] {
  return BODY_WORD_CATALOG.filter((item) => item.figurative);
}

// ---------------------------------------------------------------------------
// Tokenizing and surface classification
// ---------------------------------------------------------------------------

export interface BodyWordToken {
  text: string;
  /** Normalized form: lowercased, hyphens kept, period stripped. */
  lower: string;
  start: number;
  end: number;
  index: number;
  sentenceInitial: boolean;
  /** Hyphen pieces ("goose-bumps" -> ["goose", "bumps"]). */
  pieces: string[];
}

const TOKEN_RE =
  /[A-Za-z]+(?:['’][A-Za-z]+)?(?:-[A-Za-z]+(?:['’][A-Za-z]+)?)*|\d+(?:\.\d+)?%?/g;

/** Split a passage into word and number tokens with offsets. */
export function tokenizeBodyWordText(text: string): BodyWordToken[] {
  const tokens: BodyWordToken[] = [];
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  while ((match = TOKEN_RE.exec(text)) !== null) {
    const raw = match[0];
    const before = text.slice(0, match.index).trimEnd();
    const sentenceInitial = before.length === 0 ||
      /[.!?…]["'”’)]?$/.test(before) || /\n\s*\n$/.test(
        text.slice(0, match.index));
    tokens.push({
      text: raw,
      lower: raw.toLowerCase().replace(/[’]/g, "'")
        .replace(/\.+$/g, ""),
      start: match.index,
      end: match.index + raw.length,
      index: tokens.length,
      sentenceInitial,
      pieces: raw.toLowerCase().replace(/[’]/g, "'")
        .replace(/\.+$/g, "").split("-").filter(Boolean),
    });
  }
  return tokens;
}

/** Adjectives and qualifiers that attach in front of a body head. */
export const BODY_WORD_MODIFIERS: readonly string[] = [
  "left", "right", "bare", "trembling", "shaking", "aching",
  "swollen", "broken", "sore", "stiff", "cold", "warm", "hot",
  "wet", "dry", "pale", "flushed", "hairy", "smooth", "rough",
  "strong", "weak", "young", "old", "little", "small", "big",
  "large", "long", "short", "thin", "thick", "broad", "narrow",
  "upper", "lower", "inner", "outer", "front", "back", "deep",
  "sharp", "dull", "heavy", "light", "quick", "slow", "steady",
  "ragged", "clenched", "folded", "crossed", "raised", "bowed",
  "open", "closed", "tight", "loose", "soft", "hard", "dark",
  "bright", "red", "white", "blue", "gray", "grey", "black",
  "brown", "green", "golden", "silver", "scarred", "freckled",
  "callused", "bruised", "bandaged", "gloved", "naked",
  "sweaty", "clammy", "numb", "tingling", "throbbing",
  "pounding", "racing", "fluttering", "growling", "empty",
  "full", "hungry", "thirsty", "tired", "restless", "still",
  "quiet", "loud", "faint", "rapid", "slow", "even", "uneven",
];

const MODIFIER_SET: ReadonlySet<string> = new Set(BODY_WORD_MODIFIERS);
const SIDE_WORDS: ReadonlySet<string> = new Set(["left", "right"]);
const POSSESSIVE_PRONOUNS: ReadonlySet<string> = new Set([
  "my", "your", "his", "her", "its", "our", "their",
]);

const QUANTITY_WORDS: Readonly<Record<string, number>> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, hundred: 100,
  half: 0.5, quarter: 0.25,
};

const MEASURE_UNITS: Readonly<Record<string, string>> = {
  inch: "inch", inches: "inch", centimeter: "centimeter",
  centimeters: "centimeter", centimetre: "centimeter",
  centimetres: "centimeter", cm: "centimeter",
  kilogram: "kilogram", kilograms: "kilogram", kg: "kilogram",
  pound: "pound", pounds: "pound", lb: "pound", lbs: "pound",
  bpm: "bpm", degree: "degree", degrees: "degree",
  stone: "stone", stones: "stone",
};

export interface BodyWordSurface {
  surface: string;
  normalized: string;
  formStyle: BodyFormStyle;
  /** Letter pieces in the surface ("goose-bumps" -> 2). */
  pieceCount: number;
  isHyphenated: boolean;
  /** Leading modifier-phrase qualifiers, when present. */
  modifiers: string[];
  /** Possessor in a possessive phrase ("her hand"), else null. */
  possessor: string | null;
  /** Side in a side phrase ("left hand"), else null. */
  side: "left" | "right" | null;
  /** Abbreviation in use ("BMI"), else null. */
  abbreviation: string | null;
  /** Spelling variant in use ("moustache"), else null. */
  spellingVariant: string | null;
  isPlural: boolean;
  isPossessive: boolean;
}

function quantityValue(word: string): number | null {
  if (/^\d+(?:\.\d+)?%?$/.test(word)) {
    return Number.parseFloat(word);
  }
  return QUANTITY_WORDS[word] ?? null;
}

interface MeasurementParse {
  quantityValue: number | null;
  quantityUnit: string;
  exactness: "unmarked" | "approximate-marked" | "lower-bound" |
    "upper-bound";
  exactnessMarker: string | null;
  wordCount: number;
}

/**
 * Read a measurement phrase at the head of a word list:
 * "six feet tall", "five foot six", "72 bpm", "about 37
 * degrees", "at least 70 kilograms". Returns null when the
 * shape is not a body measurement ("ten fingers" is a count
 * of parts, not a measurement phrase).
 */
function parseMeasurement(
  words: readonly string[],
): MeasurementParse | null {
  let i = 0;
  let exactness: MeasurementParse["exactness"] = "unmarked";
  let exactnessMarker: string | null = null;
  if (words[0] === "at" && words[1] === "least") {
    i = 2; exactness = "lower-bound"; exactnessMarker = "at least";
  } else if (words[0] === "at" && words[1] === "most") {
    i = 2; exactness = "upper-bound"; exactnessMarker = "at most";
  } else if (words[0] === "more" && words[1] === "than") {
    i = 2; exactness = "lower-bound"; exactnessMarker = "more than";
  } else if (["about", "around", "nearly", "almost", "roughly"]
    .includes(words[0] ?? "")) {
    i = 1; exactness = "approximate-marked";
    exactnessMarker = words[0];
  }
  const first = quantityValue(words[i] ?? "");
  if (first === null) return null;
  let j = i + 1;
  // Compound quantities: "twenty one", "one hundred".
  const second = quantityValue(words[j] ?? "");
  let value = first;
  if (second !== null && first >= 20 && second < 10) {
    value = first + second;
    j += 1;
  } else if (words[j] === "hundred" && first < 10) {
    value = first * 100;
    j += 1;
    const rest = quantityValue(words[j] ?? "");
    if (rest !== null && rest < 100) {
      value += rest;
      j += 1;
    }
  }
  const unitWord = words[j] ?? "";
  // Height in feet and inches: "five foot six", "six feet two".
  if ((unitWord === "foot" || unitWord === "feet") &&
      quantityValue(words[j + 1] ?? "") !== null &&
      quantityValue(words[j + 1] ?? "")! < 12) {
    return {
      quantityValue: value, quantityUnit: "foot",
      exactness, exactnessMarker, wordCount: j + 2,
    };
  }
  if (unitWord === "foot" || unitWord === "feet") {
    // Feet alone measure a body only with a stature word.
    if (["tall", "long"].includes(words[j + 1] ?? "")) {
      return {
        quantityValue: value, quantityUnit: "foot",
        exactness, exactnessMarker, wordCount: j + 2,
      };
    }
    return null;
  }
  const unit = MEASURE_UNITS[unitWord];
  if (!unit) return null;
  let wordCount = j + 1;
  if (unit === "degree" &&
      ["celsius", "fahrenheit", "centigrade"]
        .includes(words[wordCount] ?? "")) {
    wordCount += 1;
  }
  if (words[wordCount] === "tall" || words[wordCount] === "heavy") {
    wordCount += 1;
  }
  return {
    quantityValue: value, quantityUnit: unit,
    exactness, exactnessMarker, wordCount,
  };
}

/** Classify how a body surface is dressed, without valuing it. */
export function classifyBodyWordSurface(
  surface: string,
): BodyWordSurface {
  const trimmed = surface.trim();
  const normalized = normalizeBodyWordForm(trimmed);
  const rawWords = trimmed.split(/\s+/).filter(Boolean);
  const words = normalized.split(" ").filter(Boolean);
  const pieces = trimmed.toLowerCase()
    .split(/[\s-]+/).filter(Boolean)
    .map((p) => p.replace(/\.+$/g, ""));
  const entry = bodyWordCatalogEntry(trimmed);
  const isHyphenated = /[a-z]-[a-z]/i.test(trimmed);
  const isPossessive = /['’]s?$/.test(trimmed) &&
    !/^(its|this|yes)$/i.test(trimmed);
  const abbreviation = entry !== null && words.length === 1 &&
    entry.abbreviations.some(
      (a) => a.toLowerCase() === words[0])
    ? entry.abbreviations.find(
        (a) => a.toLowerCase() === words[0]) ?? null
    : null;
  const spellingVariant = entry !== null && words.length === 1 &&
    entry.variants.includes(words[0]) &&
    words[0] !== pluralOf(entry.display) &&
    !(entry.display === "foot" && words[0] === "feet") &&
    !(entry.display === "tooth" && words[0] === "teeth") &&
    !(entry.display === "calf" && words[0] === "calves")
    ? words[0]
    : null;
  const isPlural = entry !== null && words.length === 1 &&
    (words[0] === pluralOf(entry.display) ||
      (entry.display === "foot" && words[0] === "feet") ||
      (entry.display === "tooth" && words[0] === "teeth") ||
      (entry.display === "calf" && words[0] === "calves")) &&
    words[0] !== entry.display;

  const modifiers: string[] = [];
  let possessor: string | null = null;
  let side: "left" | "right" | null = null;
  let formStyle: BodyFormStyle;

  const measurement = parseMeasurement(words);
  if (measurement !== null &&
      measurement.wordCount === words.length) {
    formStyle = "measurement-phrase";
  } else if (abbreviation !== null) {
    formStyle = "abbreviation";
  } else if (words.length === 1 &&
      words[0] in BODY_DERIVED_FORMS) {
    formStyle = "derived";
  } else if (words.length >= 2 &&
      (POSSESSIVE_PRONOUNS.has(words[0]) ||
        /['’]s$/.test(rawWords[0] ?? "")) &&
      (() => {
        let i = 1;
        while (i < words.length - 1 &&
            MODIFIER_SET.has(words[i])) {
          modifiers.push(words[i]);
          i += 1;
        }
        return bodyWordCatalogEntry(
          words.slice(i).join(" ")) !== null;
      })()) {
    possessor = POSSESSIVE_PRONOUNS.has(words[0])
      ? words[0] : words[0].replace(/'s$/g, "");
    formStyle = "possessive-phrase";
  } else if (entry !== null && words.length > 1 && !isHyphenated) {
    formStyle = "spaced-phrase";
  } else if (entry !== null && isHyphenated) {
    formStyle = "hyphenated-compound";
  } else if (words.length >= 2 && (() => {
    let i = 0;
    while (i < words.length - 1 &&
        (MODIFIER_SET.has(words[i]) ||
          /^[a-z]+-(faced|eyed|haired|skinned|boned|handed|footed|legged|armed|necked|chested|shouldered)$/
            .test(rawWords[i]?.toLowerCase() ?? ""))) {
      modifiers.push(words[i]);
      i += 1;
    }
    return modifiers.length > 0 &&
      bodyWordCatalogEntry(words.slice(i).join(" ")) !== null;
  })()) {
    formStyle = modifiers.length === 1 &&
      SIDE_WORDS.has(modifiers[0])
      ? "side-phrase" : "modifier-phrase";
  } else if (isHyphenated && pieces.length >= 2 &&
      bodyWordCatalogEntry(pieces[pieces.length - 1]) !== null &&
      entry === null) {
    formStyle = "candidate-compound";
  } else if (isPossessive && entry !== null) {
    formStyle = "possessive";
  } else if (isPlural) {
    formStyle = "plural";
  } else {
    formStyle = "plain-word";
    modifiers.length = 0;
  }
  if (formStyle !== "modifier-phrase" &&
      formStyle !== "side-phrase" &&
      formStyle !== "possessive-phrase") {
    modifiers.length = 0;
  }
  const sideModifier = modifiers.find((m) => SIDE_WORDS.has(m));
  if (sideModifier === "left" || sideModifier === "right") {
    side = sideModifier;
  }
  return {
    surface: trimmed,
    normalized,
    formStyle,
    pieceCount: pieces.length,
    isHyphenated,
    modifiers,
    possessor,
    side,
    abbreviation,
    spellingVariant,
    isPlural,
    isPossessive: formStyle === "possessive" ||
      formStyle === "possessive-phrase",
  };
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own body words win
// ---------------------------------------------------------------------------

export interface BodyLexiconEntry {
  /** Surface form as the writer writes it, e.g. "tidegill". */
  form: string;
  kind: BodyWordKind;
  region: BodyRegion;
  visibility: BodyVisibility;
  register: BodyRegister;
  pairing: BodyPairing;
  /** The writer's own note about the form. */
  note?: string;
}

const LEXICON_KINDS = new Set<string>(BODY_WORD_KINDS);
const LEXICON_REGIONS = new Set<string>(BODY_REGIONS);
const LEXICON_VISIBILITIES = new Set<string>(BODY_VISIBILITIES);
const LEXICON_REGISTERS = new Set<string>(BODY_REGISTERS);
const LEXICON_PAIRINGS = new Set<string>(BODY_PAIRINGS);

/**
 * Validate untrusted caller-lexicon data (saved JSON, imports).
 * Malformed rows are dropped, never repaired into guesses;
 * duplicate forms keep the first row, as the writer listed them.
 */
export function sanitizeBodyLexicon(
  raw: unknown,
): BodyLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: BodyLexiconEntry[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const form = typeof r.form === "string" ? r.form.trim() : "";
    if (!form || form.length > 60) continue;
    const key = normalizeBodyWordForm(form);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      form,
      kind: LEXICON_KINDS.has(r.kind as string)
        ? (r.kind as BodyWordKind) : "whole",
      region: LEXICON_REGIONS.has(r.region as string)
        ? (r.region as BodyRegion) : "unspecified",
      visibility: LEXICON_VISIBILITIES.has(r.visibility as string)
        ? (r.visibility as BodyVisibility) : "unspecified",
      register: LEXICON_REGISTERS.has(r.register as string)
        ? (r.register as BodyRegister) : "neutral",
      pairing: LEXICON_PAIRINGS.has(r.pairing as string)
        ? (r.pairing as BodyPairing) : "unspecified",
      ...(typeof r.note === "string" && r.note.trim()
        ? { note: r.note.trim().slice(0, 240) } : {}),
    });
    if (out.length >= 500) break;
  }
  return out;
}

function lexiconEntry(row: BodyLexiconEntry): BodyCatalogEntry {
  const components = row.form.toLowerCase()
    .replace(/['’]/g, "").split(/[\s-]+/).filter(Boolean);
  const gloss = row.note ??
    `the writer's own body word, tagged ${row.kind} in the ` +
    `${row.region} region by the caller lexicon`;
  return {
    id: slug(row.form),
    display: row.form.toLowerCase(),
    variants: [pluralOf(row.form.toLowerCase())]
      .filter((v) => v !== row.form.toLowerCase()),
    abbreviations: [],
    kind: row.kind,
    region: row.region,
    visibility: row.visibility,
    register: row.register,
    pairing: row.pairing,
    grammar: "noun",
    figurative: false,
    components,
    headForm: components.length > 1
      ? components[components.length - 1] : null,
    gloss,
    senses: [{
      id: row.kind, label: row.kind, gloss, cues: BODY_CUES,
      bodily: true, grammar: "noun",
    }],
    note: gloss,
  };
}

// ---------------------------------------------------------------------------
// Forms in a passage
// ---------------------------------------------------------------------------

export interface BodyWordOptions {
  /** The writer's own body words; they win over the catalog. */
  lexicon?: readonly BodyLexiconEntry[];
  /**
   * Caller knowledge resolving an ambiguous spelling in this
   * text: normalized form -> sense id or sense label. A lean
   * the caller asserts, recorded as theirs.
   */
  knownSenses?: Readonly<Record<string, string>>;
  /**
   * Keep ambiguous candidates whose lean is a non-body
   * reading ("foot the bill"). Default true; set false to
   * count only forms leaning bodily or still open.
   */
  includeAmbiguousCandidates?: boolean;
  /**
   * Keep candidate compounds ("ember-skin") and flag
   * capitalized surname candidates. Default true; set false
   * to fall back to the known head word of a compound.
   */
  includeCandidates?: boolean;
}

export interface BodySenseScore {
  senseId: string;
  score: number;
  cueHits: string[];
}

export interface BodyLean {
  leaningSenseId: string | null;
  source: "settled" | "cues" | "construction" |
    "caller-knowledge" | "open";
  scores: BodySenseScore[];
}

export interface BodyWordOccurrence {
  surface: string;
  start: number;
  end: number;
  /** Catalog display form, or the candidate surface lowercased. */
  display: string;
  id: string;
  kind: BodyWordKind;
  region: BodyRegion;
  visibility: BodyVisibility;
  register: BodyRegister;
  pairing: BodyPairing;
  formStyle: BodyFormStyle;
  role: BodyRole;
  /** False for candidate compounds the catalog cannot confirm. */
  known: boolean;
  /** True when several readings stay in play for this spelling. */
  ambiguous: boolean;
  /** True for figurative idioms built from body words. */
  figurative: boolean;
  /** Known, and leaning to a bodily reading (or settled). */
  settled: boolean;
  senses: BodySense[];
  lean: BodyLean;
  gloss: string;
  note: string;
  modifiers: string[];
  possessor: string | null;
  side: "left" | "right" | null;
  headForm: string | null;
  isPlural: boolean;
  isPossessive: boolean;
  abbreviation: string | null;
  spellingVariant: string | null;
  sentenceInitial: boolean;
  properNameCandidate: boolean;
  candidateReason: string | null;
  quantityValue: number | null;
  quantityUnit: string | null;
  exactness: "unmarked" | "approximate-marked" | "lower-bound" |
    "upper-bound" | null;
  exactnessMarker: string | null;
}

export interface BodyWordAmbiguity {
  key: string;
  surface: string;
  start: number;
  end: number;
  senses: BodySense[];
  leaningSenseId: string | null;
  source: BodyLean["source"];
  scores: BodySenseScore[];
}

interface ParsedForm {
  endToken: number; // exclusive
  entry: BodyCatalogEntry;
  formStyle: BodyFormStyle;
  modifiers: string[];
  possessor: string | null;
  side: "left" | "right" | null;
  known: boolean;
  candidateReason: string | null;
  measurement: MeasurementParse | null;
  /** Character span override for a compound's head fallback. */
  spanOverride?: { start: number; end: number; surface: string };
}

const DETERMINERS: ReadonlySet<string> = new Set([
  "the", "a", "an", "this", "that", "these", "those", "each",
  "every", "any", "some", "no", "one", "both",
]);
const VERB_FOLLOWERS: ReadonlySet<string> = new Set([
  "the", "a", "an", "me", "him", "her", "them", "us", "it",
  "home", "north", "south", "east", "west", "around", "into",
  "in", "out", "up", "over", "down", "about", "through",
  "toward", "towards", "to", "off", "on",
]);
const VERB_PRECEDERS: ReadonlySet<string> = new Set([
  "to", "will", "would", "can", "could", "please", "must",
  "should", "don't", "dont", "do", "does", "did", "let's",
  "lets", "never", "not",
]);
const PERSON_VERBS: ReadonlySet<string> = new Set([
  "arrived", "smiled", "said", "laughed", "nodded", "waited",
  "stood", "sat", "walked", "turned", "entered", "left",
  "spoke", "looked", "waved", "frowned", "shrugged",
]);
const ROLE_PREPOSITIONS: Readonly<Record<string, BodyRole>> = {
  in: "location", on: "location", inside: "location",
  within: "location", at: "location", under: "location",
  over: "location", across: "location",
  from: "source", off: "source", out: "source",
  to: "destination", toward: "destination",
  towards: "destination", into: "destination",
  onto: "destination",
  with: "instrument", by: "instrument", through: "instrument",
  beside: "proximity", near: "proximity", against: "proximity",
  next: "proximity", behind: "proximity",
  like: "comparison", as: "comparison",
};

function gapIsSpace(
  text: string, a: BodyWordToken, b: BodyWordToken,
): boolean {
  return /^\s+$/.test(text.slice(a.end, b.start));
}

export function findBodyWordForms(
  text: string,
  options: BodyWordOptions = {},
): BodyWordOccurrence[] {
  const tokens = tokenizeBodyWordText(text);
  const lexicon = sanitizeBodyLexicon(options.lexicon ?? []);
  const lexiconByKey = new Map<string, BodyCatalogEntry>();
  for (const row of lexicon) {
    const entry = lexiconEntry(row);
    for (const form of [entry.display, ...entry.variants]) {
      const key = normalizeBodyWordForm(form);
      if (!lexiconByKey.has(key)) lexiconByKey.set(key, entry);
    }
  }
  const entryForKey = (key: string): BodyCatalogEntry | null =>
    lexiconByKey.get(key) ?? CATALOG_BY_KEY.get(key) ?? null;
  const entryForSurface = (
    surface: string,
  ): BodyCatalogEntry | null => {
    let key = normalizeBodyWordForm(surface);
    const direct = entryForKey(key);
    if (direct) return direct;
    key = key.replace(/'s$/g, "").replace(/'$/g, "");
    return entryForKey(key);
  };
  const includeCandidates = options.includeCandidates !== false;
  const includeAmbiguous =
    options.includeAmbiguousCandidates !== false;

  const wordsFrom = (i: number, count: number): string[] =>
    tokens.slice(i, i + count).map((t) => t.lower);

  function spanOk(i: number, endToken: number): boolean {
    for (let k = i + 1; k < endToken; k += 1) {
      if (tokens[k].sentenceInitial) return false;
      if (!gapIsSpace(text, tokens[k - 1], tokens[k])) return false;
    }
    return true;
  }

  function measurementEntry(
    parsed: MeasurementParse,
  ): BodyCatalogEntry {
    const unit = parsed.quantityUnit;
    const kind: BodyWordKind = unit === "bpm" || unit === "degree"
      ? "sensation" : "whole";
    const gloss = unit === "bpm"
      ? "a heart rate read as beats per minute, a measurement shape in the text"
      : unit === "degree"
        ? "a body temperature read in degrees, a measurement shape in the text"
        : unit === "foot" || unit === "inch" ||
            unit === "centimeter"
          ? "a body height or length read in units, a measurement shape in the text"
          : "a body weight read in units, a measurement shape in the text";
    return {
      id: `measurement-${unit}`,
      display: unit,
      variants: [], abbreviations: [],
      kind,
      region: unit === "bpm" ? "torso" : "whole",
      visibility: "unspecified",
      register: "technical",
      pairing: "unspecified",
      grammar: "noun",
      figurative: false,
      components: [unit],
      headForm: null,
      gloss,
      senses: [{
        id: "measurement", label: "measurement",
        gloss, cues: [], bodily: true, grammar: "noun",
      }],
      note: "A measurement phrase is read as a shape in the " +
        "passage; no body is checked against it here.",
    };
  }

  function tryMeasurement(i: number): ParsedForm | null {
    // Vital-sign phrases: "heart rate of 72", "blood pressure
    // of 120 over 80", "body temperature of 37 degrees".
    const vitalHeads: [string, string][] = [
      ["heart", "rate"], ["blood", "pressure"],
      ["body", "temperature"],
    ];
    for (const [a, b] of vitalHeads) {
      if (tokens[i]?.lower === a && tokens[i + 1]?.lower === b &&
          tokens[i + 2]?.lower === "of" &&
          quantityValue(tokens[i + 3]?.lower ?? "") !== null &&
          spanOk(i, i + 4)) {
        let endToken = i + 4;
        let unit = a === "heart" ? "bpm"
          : a === "blood" ? "mmhg" : "degree";
        if (tokens[endToken]?.lower === "over" &&
            quantityValue(tokens[endToken + 1]?.lower ?? "")
              !== null) {
          endToken += 2;
        } else if (MEASURE_UNITS[tokens[endToken]?.lower ?? ""]) {
          unit = MEASURE_UNITS[tokens[endToken].lower];
          endToken += 1;
        }
        const entry = entryForKey(`${a} ${b}`) ??
          measurementEntry({
            quantityValue: null, quantityUnit: unit,
            exactness: "unmarked", exactnessMarker: null,
            wordCount: 0,
          });
        return {
          endToken, entry, formStyle: "measurement-phrase",
          modifiers: [], possessor: null, side: null,
          known: true, candidateReason: null,
          measurement: {
            quantityValue:
              quantityValue(tokens[i + 3].lower),
            quantityUnit: unit, exactness: "unmarked",
            exactnessMarker: null, wordCount: endToken - i,
          },
        };
      }
    }
    const words = wordsFrom(i, 7);
    const parsed = parseMeasurement(words);
    if (parsed === null) return null;
    const endToken = i + parsed.wordCount;
    if (endToken > tokens.length || !spanOk(i, endToken)) {
      return null;
    }
    return {
      endToken, entry: measurementEntry(parsed),
      formStyle: "measurement-phrase",
      modifiers: [], possessor: null, side: null,
      known: true, candidateReason: null,
      measurement: parsed,
    };
  }

  function tryCatalogPhrase(i: number): ParsedForm | null {
    for (let len = Math.min(4, tokens.length - i); len >= 1;
        len -= 1) {
      if (!spanOk(i, i + len)) continue;
      const key = tokens.slice(i, i + len)
        .map((t) => normalizeBodyWordForm(t.text)).join(" ");
      const entry = entryForSurface(key);
      if (entry === null) continue;
      const token = tokens[i];
      const isAbbrev = len === 1 && entry.abbreviations.some(
        (a) => a.toLowerCase() === token.lower);
      const isDerived = len === 1 &&
        token.lower in BODY_DERIVED_FORMS;
      const headToken = tokens[i + len - 1];
      const isPossessive = /['’]s$/.test(headToken.text) &&
        entryForKey(normalizeBodyWordForm(headToken.text)
          .replace(/'s$/g, "")) === entry;
      const isPlural = len === 1 &&
        normalizeBodyWordForm(token.text) ===
          pluralOf(entry.display) &&
        normalizeBodyWordForm(token.text) !==
          normalizeBodyWordForm(entry.display);
      const formStyle: BodyFormStyle = isAbbrev
        ? "abbreviation"
        : isDerived ? "derived"
        : isPossessive ? "possessive"
        : isPlural ? "plural"
        : len > 1
          ? (token.pieces.length > 1 || tokens.slice(i, i + len)
              .some((t) => t.text.includes("-")))
            ? "hyphenated-compound" : "spaced-phrase"
          : token.pieces.length > 1
            ? "hyphenated-compound" : "plain-word";
      return {
        endToken: i + len, entry, formStyle,
        modifiers: [], possessor: null, side: null,
        known: true, candidateReason: null, measurement: null,
      };
    }
    return null;
  }

  function tryHeadPhrase(
    i: number,
  ): { endToken: number; entry: BodyCatalogEntry } | null {
    for (let len = Math.min(3, tokens.length - i); len >= 1;
        len -= 1) {
      if (!spanOk(i, i + len)) continue;
      const key = tokens.slice(i, i + len)
        .map((t) => normalizeBodyWordForm(t.text)).join(" ");
      const entry = entryForSurface(key);
      if (entry !== null) return { endToken: i + len, entry };
    }
    return null;
  }

  /**
   * Collect up to three modifiers from `start`, choosing the
   * longest modifier run that still lands on a body head:
   * "trembling left hand" takes two, "her back" takes none
   * (back is the head), "back pain" takes one.
   */
  function collectModifiers(
    start: number, minCount: number,
  ): {
    modifiers: string[];
    head: { endToken: number; entry: BodyCatalogEntry };
  } | null {
    let best: {
      modifiers: string[];
      head: { endToken: number; entry: BodyCatalogEntry };
    } | null = null;
    for (let count = minCount; count <= 3; count += 1) {
      const headStart = start + count;
      if (headStart >= tokens.length) break;
      if (count > 0 &&
          !MODIFIER_SET.has(tokens[headStart - 1].lower)) break;
      if (!spanOk(start, headStart + 1)) break;
      const head = tryHeadPhrase(headStart);
      if (head !== null) {
        best = {
          modifiers: tokens.slice(start, headStart)
            .map((t) => t.lower),
          head,
        };
      }
    }
    return best;
  }

  function tryPossessivePhrase(i: number): ParsedForm | null {
    const token = tokens[i];
    const isPronoun = POSSESSIVE_PRONOUNS.has(token.lower);
    const isNounPossessive = /['’]s$/.test(token.text) &&
      !isPronoun;
    if (!isPronoun && !isNounPossessive) return null;
    // A catalogued possessive ("heart's rhythm") is a single
    // form unless a body head follows it ("heart's blood").
    const collected = collectModifiers(i + 1, 0);
    if (collected === null) return null;
    const { modifiers, head } = collected;
    const sideModifier = modifiers.find((m) => SIDE_WORDS.has(m));
    return {
      endToken: head.endToken, entry: head.entry,
      formStyle: "possessive-phrase",
      modifiers,
      possessor: isPronoun ? token.lower
        : token.lower.replace(/'s$/g, ""),
      side: sideModifier === "left" || sideModifier === "right"
        ? sideModifier : null,
      known: true, candidateReason: null, measurement: null,
    };
  }

  function tryModifierPhrase(i: number): ParsedForm | null {
    if (!MODIFIER_SET.has(tokens[i].lower)) return null;
    const collected = collectModifiers(i, 1);
    if (collected === null) return null;
    const { modifiers, head } = collected;
    const sideModifier = modifiers.find((m) => SIDE_WORDS.has(m));
    return {
      endToken: head.endToken, entry: head.entry,
      formStyle: modifiers.length === 1 &&
          SIDE_WORDS.has(modifiers[0])
        ? "side-phrase" : "modifier-phrase",
      modifiers, possessor: null,
      side: sideModifier === "left" || sideModifier === "right"
        ? sideModifier : null,
      known: true, candidateReason: null, measurement: null,
    };
  }

  function tryCandidateCompound(i: number): ParsedForm | null {
    const token = tokens[i];
    if (token.pieces.length < 2) return null;
    if (entryForSurface(token.text) !== null) return null;
    const headPiece = token.pieces[token.pieces.length - 1]
      .replace(/'s$/g, "");
    const headEntry = entryForSurface(headPiece);
    if (headEntry === null || headEntry.components.length > 1) {
      return null;
    }
    if (!includeCandidates) {
      const headStart = token.end - headPiece.length -
        (token.text.endsWith("'s") ||
          token.text.endsWith("’s") ? 2 : 0);
      return {
        endToken: i + 1, entry: headEntry,
        formStyle: "plain-word",
        modifiers: [], possessor: null, side: null,
        known: true, candidateReason: null, measurement: null,
        spanOverride: {
          start: headStart, end: token.end,
          surface: text.slice(headStart, token.end),
        },
      };
    }
    const gloss =
      `a candidate compound built on ${headPiece}, whose shape ` +
      `suggests body work the catalog cannot confirm`;
    const entry: BodyCatalogEntry = {
      ...headEntry,
      id: slug(token.lower),
      display: token.lower,
      variants: [], abbreviations: [],
      components: token.pieces,
      headForm: headPiece,
      figurative: false,
      gloss,
      senses: [{
        id: "candidate-compound", label: "candidate compound",
        gloss, cues: [], bodily: true, grammar: "noun",
      }],
      note: gloss,
    };
    return {
      endToken: i + 1, entry,
      formStyle: "candidate-compound",
      modifiers: [], possessor: null, side: null,
      known: false,
      candidateReason:
        `candidate compound ending in the known body word ` +
        `${headPiece}; the catalog cannot confirm the whole form`,
      measurement: null,
    };
  }

  function activeSenses(
    parsed: ParsedForm, i: number,
  ): BodySense[] {
    const token = tokens[i];
    // Case is read off the head token, so "Her heart" does
    // not activate the surname reading of heart.
    const headToken = tokens[parsed.endToken - 1];
    const capitalized = /^[A-Z]/.test(headToken.text);
    // Gates read the immediate neighbors: "foot the bill"
    // activates the verb, "her foot by the clock" does not.
    const preceding = tokens[i - 1]?.pieces ?? [];
    const following = tokens[parsed.endToken]?.pieces ?? [];
    const context = [
      ...tokens.slice(Math.max(0, i - 6), i),
      ...tokens.slice(parsed.endToken, parsed.endToken + 6),
    ].flatMap((t) => t.pieces);
    return parsed.entry.senses.filter((s) => {
      if (s.surfaces && !s.surfaces.includes(
          normalizeBodyWordForm(token.text))) return false;
      if (s.capitalization === "capitalized" &&
          !capitalized) return false;
      if (s.capitalization === "lowercase" && capitalized &&
          !headToken.sentenceInitial) return false;
      if (s.id === "surname" && !includeCandidates) return false;
      if (s.gate) {
        const gate = s.gate;
        const ok =
          (gate.preceding?.some((w) => preceding.includes(w)) ??
            false) ||
          (gate.following?.some((w) => following.includes(w)) ??
            false) ||
          (gate.cuesAny?.some((w) => context.includes(w)) ??
            false);
        if (!ok) return false;
      }
      return true;
    });
  }

  function leanFor(
    parsed: ParsedForm, i: number, senses: BodySense[],
  ): BodyLean {
    const entry = parsed.entry;
    const known = options.knownSenses ?? {};
    const callerValue = known[normalizeBodyWordForm(entry.display)] ??
      known[entry.id] ??
      known[tokens[i].lower];
    if (callerValue) {
      const match = senses.find((s) =>
        s.id === callerValue ||
        s.label.toLowerCase() === callerValue.toLowerCase());
      if (match) {
        return {
          leaningSenseId: match.id,
          source: "caller-knowledge",
          scores: senses.map((s) => ({
            senseId: s.id,
            score: s.id === match.id ? 1 : 0,
            cueHits: [],
          })),
        };
      }
    }
    if (senses.length === 1) {
      return {
        leaningSenseId: senses[0].id, source: "settled",
        scores: [{ senseId: senses[0].id, score: 1, cueHits: [] }],
      };
    }
    const contextTokens = [
      ...tokens.slice(Math.max(0, i - 6), i),
      ...tokens.slice(parsed.endToken, parsed.endToken + 6),
    ];
    const contextWords = contextTokens.flatMap((t) => t.pieces);
    const contextSet = new Set(contextWords);
    const contextString = ` ${contextWords.join(" ")} `;
    const prevWord = tokens[i - 1]?.lower ?? null;
    const nextWord = tokens[parsed.endToken]?.lower ?? null;
    const afterOf = tokens[parsed.endToken]?.lower === "of"
      ? tokens.slice(parsed.endToken + 1, parsed.endToken + 4)
          .flatMap((t) => t.pieces)
      : [];
    let constructionUsed = false;
    const scores = senses.map((s, index) => {
      const cueHits = s.cues.filter((cue) =>
        cue.includes(" ")
          ? contextString.includes(` ${cue} `)
          : contextSet.has(cue));
      const specific = s.cues !== BODY_CUES;
      let score = cueHits.length * (specific ? 2 : 1);
      if (index === 0 && entry.figurative) score += 2;
      if (index === 0 && !entry.figurative &&
          entry.components.length > 1) score += 2;
      if (index === 0 && (parsed.possessor !== null ||
          (prevWord !== null &&
            (DETERMINERS.has(prevWord) ||
              POSSESSIVE_PRONOUNS.has(prevWord) ||
              MODIFIER_SET.has(prevWord))))) {
        score += 2;
        constructionUsed = true;
      }
      if (index > 0 &&
          (s.grammar === "noun" || s.grammar === "adjective") &&
          ((prevWord !== null && s.cues.includes(prevWord)) ||
            (nextWord !== null && s.cues.includes(nextWord)) ||
            afterOf.some((w) => s.cues.includes(w)))) {
        score += 2;
        constructionUsed = true;
      }
      if (s.grammar === "verb" &&
          (tokens[i].sentenceInitial ||
            (prevWord !== null && VERB_PRECEDERS.has(prevWord))) &&
          nextWord !== null && VERB_FOLLOWERS.has(nextWord)) {
        score += 4;
        constructionUsed = true;
      }
      if (s.id === "surname" &&
          /^[A-Z]/.test(tokens[parsed.endToken - 1].text) &&
          !tokens[parsed.endToken - 1].sentenceInitial) {
        if (nextWord !== null && PERSON_VERBS.has(nextWord)) {
          score += 4;
          constructionUsed = true;
        }
        const prevToken = tokens[i - 1];
        if (prevToken && /^[A-Z]/.test(prevToken.text) &&
            !prevToken.sentenceInitial) {
          score += 2;
          constructionUsed = true;
        }
      }
      return { senseId: s.id, score, cueHits };
    });
    const best = Math.max(...scores.map((s) => s.score));
    const winners = scores.filter((s) => s.score === best);
    if (best <= 0 || winners.length !== 1) {
      return { leaningSenseId: null, source: "open", scores };
    }
    return {
      leaningSenseId: winners[0].senseId,
      source: constructionUsed ? "construction" : "cues",
      scores,
    };
  }

  function roleFor(parsed: ParsedForm, i: number): BodyRole {
    for (let k = i - 1; k >= Math.max(0, i - 3); k -= 1) {
      const word = tokens[k].lower;
      if (DETERMINERS.has(word)) continue;
      const role = ROLE_PREPOSITIONS[word];
      if (role) return role;
      break;
    }
    if (parsed.possessor !== null) return "bearer";
    return "standalone";
  }

  const occurrences: BodyWordOccurrence[] = [];
  let i = 0;
  while (i < tokens.length) {
    const measurement = tryMeasurement(i);
    const possessive = measurement ? null : tryPossessivePhrase(i);
    const catalog = measurement || possessive
      ? null : tryCatalogPhrase(i);
    const modifier = measurement || possessive
      ? null : tryModifierPhrase(i);
    let parsed: ParsedForm | null = measurement ?? possessive;
    if (parsed === null) {
      if (catalog !== null && modifier !== null) {
        // A longer modifier phrase ("back pain", "open hand")
        // wins over a single catalogued modifier word; a
        // catalogued phrase ("open palm") wins over both.
        parsed = catalog.endToken - i > 1 ? catalog
          : modifier.endToken - i > catalog.endToken - i
            ? modifier : catalog;
      } else {
        parsed = catalog ?? modifier ??
          tryCandidateCompound(i);
      }
    }
    if (parsed === null) {
      i += 1;
      continue;
    }
    const startToken = tokens[i];
    const endToken = tokens[parsed.endToken - 1];
    const surface = parsed.spanOverride?.surface ??
      text.slice(startToken.start, endToken.end);
    const senses = activeSenses(parsed, i);
    const lean = leanFor(parsed, i, senses);
    const leaningSense = senses.find(
      (s) => s.id === lean.leaningSenseId) ?? null;
    const ambiguous = senses.length > 1;
    if (!includeAmbiguous && ambiguous && leaningSense &&
        !leaningSense.bodily) {
      i = parsed.endToken;
      continue;
    }
    const capitalized = /^[A-Z]/.test(startToken.text);
    const properNameCandidate = includeCandidates &&
      parsed.known && capitalized &&
      !startToken.sentenceInitial &&
      NAMEABLE.has(parsed.entry.display) &&
      parsed.formStyle === "plain-word";
    const headToken = tokens[parsed.endToken - 1];
    const headNormalized = normalizeBodyWordForm(headToken.text);
    const isPlural = parsed.formStyle === "plural" ||
      (headNormalized === pluralOf(parsed.entry.display) &&
        headNormalized !==
          normalizeBodyWordForm(parsed.entry.display) &&
        parsed.entry.components.length === 1);
    const abbreviation = parsed.entry.abbreviations.find(
      (a) => a.toLowerCase() === startToken.lower) ?? null;
    const spellingVariant = parsed.entry.variants.includes(
        headNormalized) &&
      headNormalized !== pluralOf(parsed.entry.display) &&
      !(parsed.entry.display === "foot" &&
        headNormalized === "feet") &&
      !(parsed.entry.display === "tooth" &&
        headNormalized === "teeth") &&
      !(parsed.entry.display === "calf" &&
        headNormalized === "calves")
      ? headNormalized : null;
    occurrences.push({
      surface,
      start: parsed.spanOverride?.start ?? startToken.start,
      end: parsed.spanOverride?.end ?? endToken.end,
      display: parsed.entry.display,
      id: parsed.entry.id,
      kind: parsed.entry.kind,
      region: parsed.entry.region,
      visibility: parsed.entry.visibility,
      register: parsed.entry.register,
      pairing: parsed.entry.pairing,
      formStyle: parsed.formStyle,
      role: roleFor(parsed, i),
      known: parsed.known,
      ambiguous,
      figurative: parsed.entry.figurative,
      settled: parsed.known && (leaningSense?.bodily ?? false),
      senses,
      lean,
      gloss: parsed.entry.gloss,
      note: parsed.entry.note,
      modifiers: parsed.modifiers,
      possessor: parsed.possessor,
      side: parsed.side,
      headForm: parsed.entry.headForm,
      isPlural,
      isPossessive: parsed.possessor !== null ||
        parsed.formStyle === "possessive",
      abbreviation,
      spellingVariant,
      sentenceInitial: startToken.sentenceInitial,
      properNameCandidate,
      candidateReason: parsed.candidateReason ??
        (properNameCandidate
          ? "capitalized spelling that also serves as a " +
            "surname; the name reading stays a candidate"
          : null),
      quantityValue: parsed.measurement?.quantityValue ?? null,
      quantityUnit: parsed.measurement?.quantityUnit ?? null,
      exactness: parsed.measurement?.exactness ?? null,
      exactnessMarker: parsed.measurement?.exactnessMarker ?? null,
    });
    i = parsed.endToken;
  }
  return occurrences;
}

/**
 * Parse a surface that is exactly one body form ("trembling
 * left hand", "six feet tall", "ember-skin"), or null when
 * the surface is not one form ("morning coffee", "hand towel").
 */
export function parseBodyWordSurface(
  surface: string,
  options: BodyWordOptions = {},
): BodyWordOccurrence | null {
  const trimmed = surface.trim();
  if (!trimmed) return null;
  const forms = findBodyWordForms(trimmed, options);
  if (forms.length !== 1) return null;
  const form = forms[0];
  return form.start === 0 && form.end === trimmed.length
    ? form : null;
}

/** Ambiguous occurrences in a passage, with their leans. */
export function bodyWordAmbiguities(
  text: string,
  options: BodyWordOptions = {},
): BodyWordAmbiguity[] {
  return findBodyWordForms(text, options)
    .filter((o) => o.ambiguous)
    .map((o) => ({
      key: o.display,
      surface: o.surface,
      start: o.start,
      end: o.end,
      senses: o.senses,
      leaningSenseId: o.lean.leaningSenseId,
      source: o.lean.source,
      scores: o.lean.scores,
    }));
}

// ---------------------------------------------------------------------------
// Passage profile, comparison, segments
// ---------------------------------------------------------------------------

export interface BodyWordProfileOptions extends BodyWordOptions {
  /** Cap on evidence occurrences returned. Default 50. */
  maxEvidence?: number;
  /** Cap on words read from the passage. Default 20000. */
  maxWords?: number;
}

export interface BodyCountRow<T extends string = string> {
  value: T;
  count: number;
  share: number;
}

export interface BodyWordProfile {
  totalWords: number;
  totalOccurrences: number;
  settledOccurrences: number;
  ambiguousOccurrences: number;
  candidateOccurrences: number;
  properNameCandidates: number;
  figurativeOccurrences: number;
  measurementOccurrences: number;
  sideOccurrences: number;
  possessiveOccurrences: number;
  densityPer100Words: number | null;
  byKind: BodyCountRow<BodyWordKind>[];
  byRegion: BodyCountRow<BodyRegion>[];
  byVisibility: BodyCountRow<BodyVisibility>[];
  byRegister: BodyCountRow<BodyRegister>[];
  byPairing: BodyCountRow<BodyPairing>[];
  byRole: BodyCountRow<BodyRole>[];
  byFormStyle: BodyCountRow<BodyFormStyle>[];
  kindsPresent: BodyWordKind[];
  regionsPresent: BodyRegion[];
  formsPresent: string[];
  ambiguousForms: string[];
  dominantKind: BodyWordKind | null;
  visibleShare: number | null;
  internalShare: number | null;
  feltShare: number | null;
  audibleShare: number | null;
  figurativeShare: number | null;
  smallSample: boolean;
  truncated: boolean;
  evidence: BodyWordOccurrence[];
  notes: string[];
}

function countRows<T extends string>(
  occurrences: readonly BodyWordOccurrence[],
  values: readonly T[],
  pick: (o: BodyWordOccurrence) => T,
): BodyCountRow<T>[] {
  const total = occurrences.length;
  return values.map((value) => {
    const count = occurrences.filter(
      (o) => pick(o) === value).length;
    return {
      value, count,
      share: total === 0 ? 0 : count / total,
    };
  });
}

function shareOf(
  occurrences: readonly BodyWordOccurrence[],
  predicate: (o: BodyWordOccurrence) => boolean,
): number | null {
  if (occurrences.length === 0) return null;
  return occurrences.filter(predicate).length /
    occurrences.length;
}

/**
 * Count the body texture of a passage: kinds, regions,
 * visibility, roles, ambiguity, figurative idioms,
 * measurements, and density. Descriptive counts with
 * caveats; no verdict on the passage and no health reading.
 */
export function analyzeBodyWordProfile(
  text: string,
  options: BodyWordProfileOptions = {},
): BodyWordProfile {
  const maxWords = clampLimit(options.maxWords, 20000);
  const maxEvidence = clampLimit(options.maxEvidence, 50);
  const tokens = tokenizeBodyWordText(text);
  const truncated = tokens.length > maxWords;
  const readText = truncated && maxWords > 0
    ? text.slice(0, tokens[maxWords - 1].end)
    : truncated ? "" : text;
  const totalWords = Math.min(tokens.length, maxWords);
  const occurrences = findBodyWordForms(readText, options);
  const total = occurrences.length;
  const byKind = countRows(occurrences, BODY_WORD_KINDS,
    (o) => o.kind);
  const kindsPresent = BODY_WORD_KINDS.filter(
    (kind) => occurrences.some((o) => o.kind === kind));
  const regionsPresent = BODY_REGIONS.filter(
    (region) => occurrences.some((o) => o.region === region));
  const formsPresent = [...new Set(
    occurrences.map((o) => o.display))].sort();
  const ambiguousForms = [...new Set(
    occurrences.filter((o) => o.ambiguous)
      .map((o) => o.display))].sort();
  const dominantKind = total === 0 ? null
    : [...byKind].sort((a, b) =>
        b.count - a.count ||
        BODY_WORD_KINDS.indexOf(a.value) -
          BODY_WORD_KINDS.indexOf(b.value))[0].value;
  const visibleShare = shareOf(occurrences,
    (o) => o.visibility === "visible");
  const internalShare = shareOf(occurrences,
    (o) => o.visibility === "internal");
  const feltShare = shareOf(occurrences,
    (o) => o.visibility === "felt");
  const audibleShare = shareOf(occurrences,
    (o) => o.visibility === "audible");
  const figurativeShare = shareOf(occurrences,
    (o) => o.figurative);
  const candidateOccurrences = occurrences.filter(
    (o) => !o.known || o.properNameCandidate).length;
  const measurementOccurrences = occurrences.filter(
    (o) => o.formStyle === "measurement-phrase").length;
  const smallSample = total < 8;
  const notes: string[] = [];
  if (total === 0) {
    notes.push(
      "No body forms from the catalog appear in this passage; " +
      "the body may be present in other wording this module " +
      "does not count.");
  }
  if (smallSample && total > 0) {
    notes.push(
      `Small sample: ${total} body form${total === 1 ? "" : "s"} ` +
      `counted, so shares describe this passage only.`);
  }
  if (visibleShare !== null && visibleShare > 0 &&
      internalShare !== null && internalShare > 0) {
    notes.push(
      "Visible surface and internal parts appear together; " +
      "the passage moves between what can be seen and what " +
      "is inferred inside.");
  }
  if (feltShare !== null && feltShare > 0 &&
      visibleShare !== null && visibleShare > 0) {
    notes.push(
      "Felt sensation and visible wording appear together; " +
      "the body's own report sits beside its outward show.");
  }
  if (candidateOccurrences > 0) {
    notes.push(
      `${candidateOccurrences} candidate form` +
      `${candidateOccurrences === 1 ? "" : "s"} counted open; ` +
      `the catalog cannot confirm ` +
      `${candidateOccurrences === 1 ? "it" : "them"} as body ` +
      `wording.`);
  }
  if (measurementOccurrences > 0) {
    notes.push(
      "Measurement phrases are counted as shapes in the " +
      "text; no body is checked against the numbers here.");
  }
  if (figurativeShare !== null && figurativeShare > 0) {
    notes.push(
      "Figurative body idioms appear beside literal body " +
      "wording; the idioms are counted apart from settled " +
      "body forms.");
  }
  if (ambiguousForms.length > 0) {
    notes.push(
      `Ambiguous spellings counted open or by lean: ` +
      `${ambiguousForms.join(", ")}.`);
  }
  if (truncated) {
    notes.push(
      `Reading capped at ${maxWords} words; counts cover ` +
      `the capped stretch only.`);
  }
  return {
    totalWords,
    totalOccurrences: total,
    settledOccurrences: occurrences.filter(
      (o) => o.settled).length,
    ambiguousOccurrences: occurrences.filter(
      (o) => o.ambiguous).length,
    candidateOccurrences,
    properNameCandidates: occurrences.filter(
      (o) => o.properNameCandidate).length,
    figurativeOccurrences: occurrences.filter(
      (o) => o.figurative).length,
    measurementOccurrences,
    sideOccurrences: occurrences.filter(
      (o) => o.side !== null).length,
    possessiveOccurrences: occurrences.filter(
      (o) => o.isPossessive).length,
    densityPer100Words: totalWords === 0 ? null
      : (total / totalWords) * 100,
    byKind,
    byRegion: countRows(occurrences, BODY_REGIONS,
      (o) => o.region),
    byVisibility: countRows(occurrences, BODY_VISIBILITIES,
      (o) => o.visibility),
    byRegister: countRows(occurrences, BODY_REGISTERS,
      (o) => o.register),
    byPairing: countRows(occurrences, BODY_PAIRINGS,
      (o) => o.pairing),
    byRole: countRows(occurrences, BODY_ROLES, (o) => o.role),
    byFormStyle: countRows(occurrences, BODY_FORM_STYLES,
      (o) => o.formStyle),
    kindsPresent,
    regionsPresent,
    formsPresent,
    ambiguousForms,
    dominantKind,
    visibleShare,
    internalShare,
    feltShare,
    audibleShare,
    figurativeShare,
    smallSample,
    truncated,
    evidence: occurrences.slice(0, maxEvidence),
    notes,
  };
}

export interface BodyWordComparison {
  a: BodyWordProfile;
  b: BodyWordProfile;
  formsOnlyInA: string[];
  formsOnlyInB: string[];
  formsInBoth: string[];
  kindDeltas: { value: BodyWordKind; delta: number }[];
  regionDeltas: { value: BodyRegion; delta: number }[];
  visibilityDeltas: { value: BodyVisibility; delta: number }[];
  roleDeltas: { value: BodyRole; delta: number }[];
  visibleShareDelta: number | null;
  internalShareDelta: number | null;
  feltShareDelta: number | null;
  figurativeShareDelta: number | null;
  densityDelta: number | null;
}

function delta(
  a: number | null, b: number | null,
): number | null {
  return a === null || b === null ? null : b - a;
}

function rowDeltas<T extends string>(
  a: BodyCountRow<T>[], b: BodyCountRow<T>[],
): { value: T; delta: number }[] {
  return a.map((row, index) => ({
    value: row.value,
    delta: b[index].share - row.share,
  })).filter((row) => row.delta !== 0);
}

/** Compare two passages' body textures without grading either. */
export function compareBodyWordTexts(
  textA: string,
  textB: string,
  options: BodyWordProfileOptions = {},
): BodyWordComparison {
  const a = analyzeBodyWordProfile(textA, options);
  const b = analyzeBodyWordProfile(textB, options);
  const setA = new Set(a.formsPresent);
  const setB = new Set(b.formsPresent);
  return {
    a, b,
    formsOnlyInA: a.formsPresent.filter((f) => !setB.has(f)),
    formsOnlyInB: b.formsPresent.filter((f) => !setA.has(f)),
    formsInBoth: a.formsPresent.filter((f) => setB.has(f)),
    kindDeltas: rowDeltas(a.byKind, b.byKind),
    regionDeltas: rowDeltas(a.byRegion, b.byRegion),
    visibilityDeltas: rowDeltas(a.byVisibility, b.byVisibility),
    roleDeltas: rowDeltas(a.byRole, b.byRole),
    visibleShareDelta: delta(a.visibleShare, b.visibleShare),
    internalShareDelta: delta(a.internalShare, b.internalShare),
    feltShareDelta: delta(a.feltShare, b.feltShare),
    figurativeShareDelta: delta(
      a.figurativeShare, b.figurativeShare),
    densityDelta: delta(
      a.densityPer100Words, b.densityPer100Words),
  };
}

export interface BodyWordSegmentInput {
  label: string;
  text: string;
}

export interface BodyWordSegmentShift {
  fromLabel: string;
  toLabel: string;
  newForms: string[];
  droppedForms: string[];
  visibleShareDelta: number | null;
  internalShareDelta: number | null;
  feltShareDelta: number | null;
  figurativeShareDelta: number | null;
  densityDelta: number | null;
}

export interface BodyWordSegmentsResult {
  segments: { label: string; profile: BodyWordProfile }[];
  shifts: BodyWordSegmentShift[];
}

/** Validate untrusted segment input (saved JSON, imports). */
export function sanitizeBodyWordSegments(
  raw: unknown,
): BodyWordSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: BodyWordSegmentInput[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const label = typeof r.label === "string"
      ? r.label.trim() : "";
    const text = typeof r.text === "string" ? r.text : null;
    if (!label || text === null) continue;
    out.push({ label: label.slice(0, 80), text });
    if (out.length >= 200) break;
  }
  return out;
}

/**
 * Track body texture across labeled segments: which forms
 * arrive, which drop away, and how the visible, internal,
 * felt, and figurative shares move between neighbors.
 */
export function analyzeBodyWordSegments(
  segments: readonly BodyWordSegmentInput[],
  options: BodyWordProfileOptions = {},
): BodyWordSegmentsResult {
  const clean = sanitizeBodyWordSegments(segments);
  const analyzed = clean.map((segment) => ({
    label: segment.label,
    profile: analyzeBodyWordProfile(segment.text, options),
  }));
  const shifts: BodyWordSegmentShift[] = [];
  for (let k = 1; k < analyzed.length; k += 1) {
    const from = analyzed[k - 1];
    const to = analyzed[k];
    const fromForms = new Set(from.profile.formsPresent);
    const toForms = new Set(to.profile.formsPresent);
    shifts.push({
      fromLabel: from.label,
      toLabel: to.label,
      newForms: to.profile.formsPresent.filter(
        (f) => !fromForms.has(f)),
      droppedForms: from.profile.formsPresent.filter(
        (f) => !toForms.has(f)),
      visibleShareDelta: delta(
        from.profile.visibleShare, to.profile.visibleShare),
      internalShareDelta: delta(
        from.profile.internalShare, to.profile.internalShare),
      feltShareDelta: delta(
        from.profile.feltShare, to.profile.feltShare),
      figurativeShareDelta: delta(
        from.profile.figurativeShare,
        to.profile.figurativeShare),
      densityDelta: delta(
        from.profile.densityPer100Words,
        to.profile.densityPer100Words),
    });
  }
  return { segments: analyzed, shifts };
}

// ---------------------------------------------------------------------------
// Descriptions, kept descriptive
// ---------------------------------------------------------------------------

/** Describe a catalog entry with its readings and note. */
export function describeBodyWordEntry(
  entry: BodyCatalogEntry,
): string {
  const readings = entry.senses
    .map((s) => `${s.label}: ${s.gloss}`)
    .join("; ");
  const figurative = entry.figurative
    ? " Figurative idiom built from body words." : "";
  return `${entry.display} (${entry.kind}, ${entry.region} ` +
    `region, ${entry.visibility} visibility, ${entry.register} ` +
    `register, ${entry.pairing} pairing). ${entry.gloss}. ` +
    `Readings: ${readings}. ${entry.note}${figurative}`;
}

/** Describe one occurrence, its role, and its open readings. */
export function describeBodyWordOccurrence(
  occurrence: BodyWordOccurrence,
): string {
  const parts: string[] = [];
  if (!occurrence.known) {
    parts.push(
      `Candidate form "${occurrence.surface}": ` +
      `${occurrence.candidateReason ?? "unconfirmed form"}.`);
  } else {
    parts.push(
      `"${occurrence.surface}" reads as ${occurrence.display} ` +
      `(${occurrence.kind}, ${occurrence.region} region, ` +
      `${occurrence.visibility} visibility), ` +
      `${occurrence.formStyle} dress, ${occurrence.role} role.`);
  }
  if (occurrence.possessor !== null) {
    parts.push(`Bearer marked by "${occurrence.possessor}".`);
  }
  if (occurrence.side !== null) {
    parts.push(`Side marked ${occurrence.side}.`);
  }
  if (occurrence.modifiers.length > 0) {
    parts.push(
      `Modifiers: ${occurrence.modifiers.join(", ")}.`);
  }
  if (occurrence.formStyle === "measurement-phrase") {
    parts.push(
      `Measurement shape: quantity ` +
      `${occurrence.quantityValue ?? "unstated"} ` +
      `${occurrence.quantityUnit ?? ""}` +
      `${occurrence.exactnessMarker
        ? `, marked "${occurrence.exactnessMarker}"` : ""}; ` +
      `read as text, checked against no body.`);
  }
  if (occurrence.properNameCandidate) {
    parts.push(
      "Capitalized spelling that also serves as a surname; " +
      "the name reading stays a candidate.");
  }
  if (occurrence.figurative) {
    parts.push(
      "Figurative idiom built from body words, counted " +
      "apart from literal anatomy.");
  }
  if (occurrence.ambiguous) {
    const labels = occurrence.senses
      .map((s) => s.label).join(", ");
    if (occurrence.lean.leaningSenseId === null) {
      parts.push(
        `Readings stay open (${labels}); candidates stay ` +
        `open rather than guessed.`);
    } else {
      const leaning = occurrence.senses.find(
        (s) => s.id === occurrence.lean.leaningSenseId);
      parts.push(
        `Readings: ${labels}. Nearby words lean toward ` +
        `"${leaning?.label ?? occurrence.lean.leaningSenseId}" ` +
        `(${occurrence.lean.source}); the lean is counted, ` +
        `never ruled.`);
    }
  }
  return parts.join(" ");
}
