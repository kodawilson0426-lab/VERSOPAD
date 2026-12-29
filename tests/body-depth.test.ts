// VersoPad body-word depth (descriptive).
// src/wordlab/bodyDepth.ts: authored catalog of whole-body /
// head-face / torso / limb / extremity / surface / internal /
// substance / sensation / gesture body wording with original
// glosses, forms in a passage (phrases, modifier, side, and
// possessive phrases, abbreviations, derived forms, measurement
// phrases, candidate compounds), ambiguity with cue-word and
// construction leans (foot the bill beside her bare foot, the
// clock face beside her face), figurative idioms counted apart
// from anatomy, register, profiles, comparison, and segments.
// The stance under test throughout: counted surface texture
// with caveats — never a quality verdict, never a health
// reading, never a suggested swap, ambiguous and candidate
// forms counted open rather than guessed.
import { describe, expect, it } from "vitest";
import {
  BODY_FORM_STYLES,
  BODY_PAIRINGS,
  BODY_PAIRING_INFO,
  BODY_REGIONS,
  BODY_REGION_INFO,
  BODY_REGISTERS,
  BODY_REGISTER_INFO,
  BODY_ROLES,
  BODY_ROLE_INFO,
  BODY_TABLES_REVIEW_DUE,
  BODY_TABLES_VERSION,
  BODY_VISIBILITIES,
  BODY_VISIBILITY_INFO,
  BODY_WORD_CATALOG,
  BODY_WORD_KIND_INFO,
  BODY_WORD_KINDS,
  ambiguousBodyWords,
  analyzeBodyWordProfile,
  analyzeBodyWordSegments,
  bodyPhrasesWith,
  bodyWordAmbiguities,
  bodyWordCatalogEntry,
  bodyWordsByKind,
  bodyWordsByPairing,
  bodyWordsByRegion,
  bodyWordsByRegister,
  bodyWordsByVisibility,
  classifyBodyWordSurface,
  compareBodyWordTexts,
  describeBodyWordEntry,
  describeBodyWordOccurrence,
  figurativeBodyWords,
  findBodyWordForms,
  normalizeBodyWordForm,
  parseBodyWordSurface,
  sanitizeBodyLexicon,
  sanitizeBodyWordSegments,
  tokenizeBodyWordText,
} from "../src/wordlab/bodyDepth";

const surfacesOf = (text: string) =>
  findBodyWordForms(text).map((o) => o.surface);
const bySurface = (text: string, surface: string) =>
  findBodyWordForms(text).find((o) => o.surface === surface);

describe("the catalog", () => {
  it("is well-formed, review-dated, and covers all ten kinds", () => {
    expect(BODY_TABLES_VERSION).toBe("body-depth-1");
    expect(BODY_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(BODY_WORD_CATALOG.length).toBeGreaterThanOrEqual(400);
    const ids = new Set<string>();
    for (const item of BODY_WORD_CATALOG) {
      expect(ids.has(item.id), item.id).toBe(false);
      ids.add(item.id);
      expect(BODY_WORD_KINDS).toContain(item.kind);
      expect(BODY_REGIONS).toContain(item.region);
      expect(BODY_VISIBILITIES).toContain(item.visibility);
      expect(BODY_REGISTERS).toContain(item.register);
      expect(BODY_PAIRINGS).toContain(item.pairing);
      expect(item.senses.length).toBeGreaterThanOrEqual(1);
      expect(item.gloss.length, item.id).toBeGreaterThan(25);
      expect(item.note.length, item.id).toBeGreaterThan(40);
      for (const itemSense of item.senses) {
        expect(itemSense.gloss.length, item.id)
          .toBeGreaterThan(15);
      }
      if (item.senses.length > 1) {
        expect(item.ambiguityNote, item.id).toBeTruthy();
      }
      if (!item.figurative) {
        expect(item.senses[0].bodily, item.id).toBe(true);
      }
    }
    for (const kind of BODY_WORD_KINDS) {
      expect(bodyWordsByKind(kind).length, kind)
        .toBeGreaterThanOrEqual(20);
    }
  });

  it("has info rows for every kind and axis", () => {
    expect(BODY_WORD_KIND_INFO.map((k) => k.kind).sort())
      .toEqual([...BODY_WORD_KINDS].sort());
    expect(BODY_REGION_INFO.map((r) => r.region).sort())
      .toEqual([...BODY_REGIONS].sort());
    expect(BODY_VISIBILITY_INFO.map((v) => v.visibility).sort())
      .toEqual([...BODY_VISIBILITIES].sort());
    expect(BODY_REGISTER_INFO.map((r) => r.register).sort())
      .toEqual([...BODY_REGISTERS].sort());
    expect(BODY_PAIRING_INFO.map((p) => p.pairing).sort())
      .toEqual([...BODY_PAIRINGS].sort());
    expect(BODY_ROLE_INFO.map((r) => r.role).sort())
      .toEqual([...BODY_ROLES].sort());
    for (const info of [...BODY_WORD_KIND_INFO, ...BODY_ROLE_INFO]) {
      expect(info.description.length).toBeGreaterThan(60);
    }
    expect(BODY_FORM_STYLES).toContain("measurement-phrase");
    expect(BODY_FORM_STYLES).toContain("side-phrase");
    expect(BODY_FORM_STYLES).toContain("candidate-compound");
  });

  it("keeps kinds, regions, visibility, registers, pairings browsable", () => {
    expect(bodyWordsByKind("head-face").map((e) => e.display))
      .toContain("eyebrow");
    expect(bodyWordsByKind("internal").map((e) => e.display))
      .toContain("spinal cord");
    expect(bodyWordsByKind("gesture").map((e) => e.display))
      .toContain("eye contact");
    expect(bodyWordsByRegion("hand").map((e) => e.display))
      .toContain("fingertip");
    expect(bodyWordsByRegion("foot").map((e) => e.display))
      .toContain("sole");
    expect(bodyWordsByVisibility("internal").map((e) => e.display))
      .toContain("liver");
    expect(bodyWordsByVisibility("felt").map((e) => e.display))
      .toContain("ache");
    expect(bodyWordsByVisibility("audible").map((e) => e.display))
      .toContain("heartbeat");
    expect(bodyWordsByRegister("technical").map((e) => e.display))
      .toContain("sternum");
    expect(bodyWordsByRegister("archaic").map((e) => e.display))
      .toContain("humor");
    expect(bodyWordsByRegister("colloquial").map((e) => e.display))
      .toContain("pinky");
    expect(bodyWordsByPairing("paired").map((e) => e.display))
      .toContain("eye");
    expect(bodyWordsByPairing("single").map((e) => e.display))
      .toContain("nose");
    expect(bodyWordsByPairing("multiple").map((e) => e.display))
      .toContain("finger");
  });

  it("looks entries up by display, variant, abbreviation, possessive", () => {
    expect(bodyWordCatalogEntry("Heart")?.kind).toBe("internal");
    expect(bodyWordCatalogEntry("moustache")?.id).toBe("mustache");
    expect(bodyWordCatalogEntry("oesophagus")?.id).toBe("esophagus");
    expect(bodyWordCatalogEntry("eyes")?.id).toBe("eye");
    expect(bodyWordCatalogEntry("feet")?.id).toBe("foot");
    expect(bodyWordCatalogEntry("teeth")?.id).toBe("tooth");
    expect(bodyWordCatalogEntry("heart's")?.id).toBe("heart");
    expect(bodyWordCatalogEntry("BMI")?.id)
      .toBe("body-mass-index");
    expect(bodyWordCatalogEntry("BP")?.id).toBe("blood-pressure");
    expect(bodyWordCatalogEntry("goose-bumps")?.id)
      .toBe("goose-bumps");
    expect(bodyWordCatalogEntry("early morning")).toBeNull();
    expect(bodyWordCatalogEntry("banana")).toBeNull();
    expect(normalizeBodyWordForm("Goose-Bumps")).toBe("goose bumps");
  });

  it("lists phrases by head and figurative idioms apart", () => {
    expect(bodyPhrasesWith("cage").map((e) => e.display))
      .toContain("rib cage");
    expect(bodyPhrasesWith("finger").map((e) => e.display))
      .toContain("index finger");
    expect(bodyPhrasesWith("hand").map((e) => e.display))
      .toContain("back of the hand");
    const figurative = figurativeBodyWords().map((e) => e.display);
    for (const display of ["cold feet", "by heart", "skin deep",
      "head over heels", "at hand", "eye to eye",
      "gut feeling"]) {
      expect(figurative, display).toContain(display);
    }
    expect(bodyWordCatalogEntry("cold feet")?.figurative).toBe(true);
    expect(bodyWordCatalogEntry("rib cage")?.figurative).toBe(false);
  });

  it("keeps ambiguous spellings browsable with their readings", () => {
    const ambiguous = ambiguousBodyWords().map((e) => e.display);
    for (const display of ["head", "face", "eye", "ear", "mouth",
      "neck", "temple", "crown", "pupil", "iris", "cheek",
      "shoulder", "chest", "back", "hip", "rib", "spine",
      "heart", "stomach", "gut", "nerve", "blood", "skin",
      "palm", "nail", "foot", "sole", "heel", "calf", "arm",
      "hand", "leg", "joint", "organ", "tissue", "cell",
      "vessel", "frame", "figure", "constitution", "pulse",
      "tear", "spit", "bile", "humor"]) {
      expect(ambiguous, display).toContain(display);
    }
    expect(bodyWordCatalogEntry("heart")?.senses.map((s) => s.id))
      .toEqual(["organ", "core", "courage-feeling", "card-suit",
        "verb-heart", "surname"]);
    expect(bodyWordCatalogEntry("foot")?.senses.map((s) => s.id))
      .toContain("verb-foot");
    expect(bodyWordCatalogEntry("palm")?.senses.map((s) => s.id))
      .toEqual(["hand-surface", "tree", "verb-palm", "surname"]);
  });
});

describe("surface classification", () => {
  it("reads plain, plural, possessive, phrase, and compound dress", () => {
    expect(classifyBodyWordSurface("hand").formStyle)
      .toBe("plain-word");
    expect(classifyBodyWordSurface("eyes")).toMatchObject({
      formStyle: "plural", isPlural: true,
    });
    expect(classifyBodyWordSurface("feet").formStyle).toBe("plural");
    expect(classifyBodyWordSurface("heart's")).toMatchObject({
      formStyle: "possessive", isPossessive: true,
    });
    expect(classifyBodyWordSurface("rib cage").formStyle)
      .toBe("spaced-phrase");
    expect(classifyBodyWordSurface("goose-bumps")).toMatchObject({
      formStyle: "hyphenated-compound", pieceCount: 2,
      isHyphenated: true,
    });
    expect(classifyBodyWordSurface("trembling left hand"))
      .toMatchObject({
        formStyle: "modifier-phrase",
        modifiers: ["trembling", "left"], side: "left",
      });
    expect(classifyBodyWordSurface("left hand")).toMatchObject({
      formStyle: "side-phrase", side: "left",
    });
    expect(classifyBodyWordSurface("her hand")).toMatchObject({
      formStyle: "possessive-phrase", possessor: "her",
    });
    expect(classifyBodyWordSurface("mother's shoulder"))
      .toMatchObject({
        formStyle: "possessive-phrase", possessor: "mother",
      });
    expect(classifyBodyWordSurface("moustache")).toMatchObject({
      formStyle: "plain-word", spellingVariant: "moustache",
    });
  });

  it("reads abbreviation, derived, measurement, candidate dress", () => {
    expect(classifyBodyWordSurface("BMI")).toMatchObject({
      formStyle: "abbreviation", abbreviation: "BMI",
    });
    expect(classifyBodyWordSurface("breathless").formStyle)
      .toBe("derived");
    expect(classifyBodyWordSurface("six feet tall").formStyle)
      .toBe("measurement-phrase");
    expect(classifyBodyWordSurface("five foot six").formStyle)
      .toBe("measurement-phrase");
    expect(classifyBodyWordSurface("72 bpm").formStyle)
      .toBe("measurement-phrase");
    expect(classifyBodyWordSurface("about 37 degrees").formStyle)
      .toBe("measurement-phrase");
    expect(classifyBodyWordSurface("ember-skin").formStyle)
      .toBe("candidate-compound");
    // A count of parts is not a measurement phrase.
    expect(classifyBodyWordSurface("ten fingers").formStyle)
      .not.toBe("measurement-phrase");
  });

  it("tokenizes hyphenated dress and numbers whole", () => {
    const text = "Her goose-bumps rose at 72 bpm by heart.";
    const tokens = tokenizeBodyWordText(text);
    expect(tokens.map((t) => t.text)).toContain("goose-bumps");
    expect(tokens.map((t) => t.text)).toContain("72");
    expect(tokens.find((t) => t.text === "goose-bumps")?.pieces)
      .toEqual(["goose", "bumps"]);
    const heart = tokens.find((t) => t.text === "heart");
    expect(heart?.sentenceInitial).toBe(false);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
  });
});

describe("forms in a passage", () => {
  it("reads kinds and roles off the words in front", () => {
    const forms = findBodyWordForms(
      "In her chest, a heartbeat sounded; words came from his mouth to her ear.");
    expect(forms.map((o) => [o.surface, o.kind, o.role])).toEqual([
      ["her chest", "torso", "location"],
      ["heartbeat", "sensation", "standalone"],
      ["his mouth", "head-face", "source"],
      ["her ear", "head-face", "destination"],
    ]);
    expect(bySurface("She wrote with his hands in mind.",
      "his hands")?.role).toBe("instrument");
    expect(bySurface("A letter lay beside her cheek.",
      "her cheek")?.role).toBe("proximity");
    expect(bySurface("A stone like a fist sat there.",
      "fist")?.role).toBe("comparison");
    expect(bySurface("Her hand shook.", "Her hand")?.role)
      .toBe("bearer");
    expect(bySurface("The hand shook.", "hand")?.role)
      .toBe("standalone");
  });

  it("reads settled phrases, modifier phrases, possessive phrases", () => {
    expect(surfacesOf(
      "The rib cage rose over vocal cords and body language."))
      .toEqual(["rib cage", "vocal cords", "body language"]);
    const hand = bySurface(
      "Her trembling left hand rested on mother's shoulder.",
      "Her trembling left hand");
    expect(hand).toMatchObject({
      formStyle: "possessive-phrase", display: "hand",
      modifiers: ["trembling", "left"], side: "left",
      possessor: "her", kind: "extremity",
    });
    const shoulder = bySurface(
      "Her trembling left hand rested on mother's shoulder.",
      "mother's shoulder");
    expect(shoulder).toMatchObject({
      formStyle: "possessive-phrase", display: "shoulder",
      possessor: "mother", role: "location",
    });
    expect(bySurface("A bare foot touched cold skin.",
      "bare foot")).toMatchObject({
        formStyle: "modifier-phrase", display: "foot",
      });
    expect(bySurface("Her right eye twitched.", "Her right eye"))
      .toMatchObject({ side: "right", display: "eye" });
    expect(bySurface("The left hand held the right hand.",
      "left hand")).toMatchObject({
        formStyle: "side-phrase", side: "left",
      });
  });

  it("reads measurement phrases with quantities and exactness", () => {
    expect(bySurface("She stood six feet tall in the doorway.",
      "six feet tall")).toMatchObject({
        formStyle: "measurement-phrase", quantityValue: 6,
        quantityUnit: "foot", exactness: "unmarked",
      });
    expect(bySurface("He was five foot six and wiry.",
      "five foot six")).toMatchObject({
        quantityValue: 5, quantityUnit: "foot",
      });
    expect(bySurface("About 37 degrees, the fever held.",
      "About 37 degrees")).toMatchObject({
        quantityValue: 37, quantityUnit: "degree",
        exactness: "approximate-marked",
        exactnessMarker: "about",
      });
    expect(bySurface("At least 70 kilograms of muscle moved.",
      "At least 70 kilograms")).toMatchObject({
        quantityValue: 70, quantityUnit: "kilogram",
        exactness: "lower-bound",
      });
    expect(bySurface("A heart rate of 72 steadied her.",
      "heart rate of 72")).toMatchObject({
        formStyle: "measurement-phrase", quantityValue: 72,
        quantityUnit: "bpm", display: "heart rate",
      });
    expect(bySurface("Blood pressure of 120 over 80 was noted.",
      "Blood pressure of 120 over 80")).toMatchObject({
        quantityValue: 120, quantityUnit: "mmhg",
      });
    // Counts of parts stay counts, not measurements.
    expect(surfacesOf("Ten fingers tapped the table."))
      .toEqual(["fingers"]);
    expect(surfacesOf("Six feet shuffled in the hall."))
      .toEqual(["feet"]);
  });

  it("reads candidate compounds and falls back to the head", () => {
    const candidate = bySurface(
      "An ember-skin glowed in the dark.", "ember-skin");
    expect(candidate?.known).toBe(false);
    expect(candidate?.formStyle).toBe("candidate-compound");
    expect(candidate?.headForm).toBe("skin");
    expect(candidate?.candidateReason).toContain("candidate");
    expect(findBodyWordForms("An ember-skin glowed in the dark.", {
      includeCandidates: false,
    }).map((o) => o.surface)).toEqual(["skin"]);
  });

  it("reads plurals, possessives, abbreviations, derived forms", () => {
    expect(bySurface("Eyes lined the portrait wall.", "Eyes"))
      .toMatchObject({ formStyle: "plural", display: "eye" });
    expect(bySurface("The heart's rhythm steadied.", "heart's"))
      .toMatchObject({ formStyle: "possessive", display: "heart" });
    expect(bySurface("BMI was charted beside BP.", "BMI"))
      .toMatchObject({
        formStyle: "abbreviation", display: "body mass index",
      });
    expect(bySurface("BMI was charted beside BP.", "BP"))
      .toMatchObject({ display: "blood pressure" });
    expect(bySurface("Breathless and heartless, he ran on.",
      "Breathless")).toMatchObject({
        formStyle: "derived", display: "breathless",
      });
    expect(bySurface("A moustache hid his smile.", "moustache"))
      .toMatchObject({ spellingVariant: "moustache" });
  });

  it("does not count motion verbs, feelings, or clothing alone", () => {
    expect(surfacesOf("She walked sadly in a hat and gloves."))
      .toEqual([]);
    expect(surfacesOf("A well-known heartbeat at rest."))
      .toEqual(["heartbeat"]);
  });
});

describe("ambiguity", () => {
  it("leans foot, face, and hand by construction and neighbors", () => {
    expect(bodyWordAmbiguities("Foot the bill for dinner.")
      .find((a) => a.key === "foot")?.leaningSenseId)
      .toBe("verb-foot");
    expect(bodyWordAmbiguities("Her bare foot touched the floor.")
      .find((a) => a.key === "foot")?.leaningSenseId)
      .toBe("body-part");
    expect(bodyWordAmbiguities("The clock face glowed at noon.")
      .find((a) => a.key === "face")?.leaningSenseId)
      .toBe("clock-face");
    expect(bodyWordAmbiguities("Face the music at last.")
      .find((a) => a.key === "face")?.leaningSenseId)
      .toBe("verb-face");
    expect(bodyWordAmbiguities("Her face flushed with heat.")
      .find((a) => a.key === "face")?.leaningSenseId)
      .toBe("body-part");
    expect(bodyWordAmbiguities("Hand me the letter, please.")
      .find((a) => a.key === "hand")?.leaningSenseId)
      .toBe("verb-hand");
    expect(bodyWordAmbiguities("The minute hand reached twelve.")
      .find((a) => a.key === "hand")?.leaningSenseId)
      .toBe("clock-hand");
    const open = bodyWordAmbiguities("The hand sat there.");
    expect(open.find((a) => a.key === "hand")?.leaningSenseId)
      .toBe("body-part");
  });

  it("leans heart, palm, sole, and calf by their neighbors", () => {
    expect(bodyWordAmbiguities("Her heart raced in her chest.")
      .find((a) => a.key === "heart")?.leaningSenseId).toBe("organ");
    expect(bodyWordAmbiguities("The ace of hearts turned up.")
      .find((a) => a.key === "heart")?.leaningSenseId)
      .toBe("card-suit");
    expect(bodyWordAmbiguities("In the heart of the city, bells rang.")
      .find((a) => a.key === "heart")?.leaningSenseId).toBe("core");
    expect(bodyWordAmbiguities("A palm tree shaded the pool.")
      .find((a) => a.key === "palm")?.leaningSenseId).toBe("tree");
    expect(bodyWordAmbiguities("Her palm was sweaty and open.")
      .find((a) => a.key === "palm")?.leaningSenseId)
      .toBe("hand-surface");
    expect(bodyWordAmbiguities("Grilled sole with lemon arrived.")
      .find((a) => a.key === "sole")?.leaningSenseId).toBe("fish");
    expect(bodyWordAmbiguities("The sole survivor told the story.")
      .find((a) => a.key === "sole")?.leaningSenseId).toBe("only");
    expect(bodyWordAmbiguities("The calf followed its mother to the field.")
      .find((a) => a.key === "calf")?.leaningSenseId)
      .toBe("young-cow");
    expect(bodyWordAmbiguities("A cramp seized her calf muscle.")
      .find((a) => a.key === "calf")?.leaningSenseId)
      .toBe("lower-leg");
  });

  it("leans head, eye, mouth, neck, and temple compounds", () => {
    expect(bodyWordAmbiguities("Head home before dark.")
      .find((a) => a.key === "head")?.leaningSenseId)
      .toBe("verb-head");
    expect(bodyWordAmbiguities("She bowed her head in grief.")
      .find((a) => a.key === "head")?.leaningSenseId)
      .toBe("body-part");
    expect(bodyWordAmbiguities("Thread the eye of the needle.")
      .find((a) => a.key === "eye")?.leaningSenseId)
      .toBe("needle-eye");
    expect(bodyWordAmbiguities("At the mouth of the river, mist rose.")
      .find((a) => a.key === "mouth")?.leaningSenseId)
      .toBe("river-mouth");
    expect(bodyWordAmbiguities("The neck of the bottle was narrow.")
      .find((a) => a.key === "neck")?.leaningSenseId)
      .toBe("bottle-neck");
    expect(bodyWordAmbiguities("The temple on the hill opened at dawn.")
      .find((a) => a.key === "temple")?.leaningSenseId)
      .toBe("building");
    expect(bodyWordAmbiguities("A pulse throbbed in her temple.")
      .find((a) => a.key === "temple")?.leaningSenseId)
      .toBe("head-side");
  });

  it("leans pupil, iris, cheek, nerve, blood, and gut", () => {
    expect(bodyWordAmbiguities("Every pupil in the class raised a hand.")
      .find((a) => a.key === "pupil")?.leaningSenseId)
      .toBe("student");
    expect(bodyWordAmbiguities("Purple irises bloomed by the garden fence.")
      .find((a) => a.key === "iris")?.leaningSenseId).toBe("flower");
    expect(bodyWordAmbiguities("Her cheek flushed warm.")
      .find((a) => a.key === "cheek")?.leaningSenseId)
      .toBe("face-side");
    expect(bodyWordAmbiguities("A pinched nerve sent pain down her leg.")
      .find((a) => a.key === "nerve")?.leaningSenseId)
      .toBe("signal-cord");
    expect(bodyWordAmbiguities("Royal blood ran in the family line.")
      .find((a) => a.key === "blood")?.leaningSenseId)
      .toBe("lineage");
    expect(bodyWordAmbiguities("Blood dripped red from the cut.")
      .find((a) => a.key === "blood")?.leaningSenseId)
      .toBe("body-fluid");
    expect(bodyWordAmbiguities("It took guts to speak.")
      .find((a) => a.key === "gut")?.leaningSenseId).toBe("courage");
  });

  it("activates gated senses only inside their contexts", () => {
    const foot = bySurface("Her foot ached.", "Her foot");
    expect(foot?.senses.map((s) => s.id)).not.toContain("verb-foot");
    expect(bySurface("Foot the bill tonight.", "Foot")
      ?.senses.map((s) => s.id)).toContain("verb-foot");
    const hand = bySurface("Her hand shook.", "Her hand");
    expect(hand?.senses.map((s) => s.id)).not.toContain("verb-hand");
    const head = bySurface("Her head ached.", "Her head");
    expect(head?.senses.map((s) => s.id)).not.toContain("verb-head");
    const sweat = bySurface("Sweat beaded on her brow.", "Sweat");
    expect(sweat?.senses.map((s) => s.id))
      .not.toContain("verb-sweat");
    expect(bodyWordAmbiguities("Don't sweat the small stuff.")
      .find((a) => a.key === "sweat")?.leaningSenseId)
      .toBe("verb-sweat");
  });

  it("flags capitalized spellings as surname candidates", () => {
    const heart = bySurface(
      "Then Heart arrived and smiled.", "Heart");
    expect(heart?.properNameCandidate).toBe(true);
    expect(heart?.lean.leaningSenseId).toBe("surname");
    const lower = bySurface("Her heart raced.", "Her heart");
    expect(lower?.properNameCandidate).toBe(false);
    expect(lower?.senses.map((s) => s.id)).not.toContain("surname");
    const initial = bySurface("Heart raced in her chest.", "Heart");
    expect(initial?.sentenceInitial).toBe(true);
    expect(initial?.properNameCandidate).toBe(false);
    expect(initial?.lean.leaningSenseId).toBe("organ");
  });

  it("counts figurative idioms apart from literal anatomy", () => {
    const idiom = bySurface(
      "He got cold feet before the wedding.", "cold feet");
    expect(idiom).toMatchObject({
      figurative: true, settled: false,
    });
    expect(idiom?.lean.leaningSenseId).toBe("loss-of-nerve");
    const literal = bySurface(
      "Cold feet in wet socks ached.", "Cold feet");
    expect(literal?.lean.leaningSenseId).toBe("cold-feet-literal");
    expect(literal?.settled).toBe(true);
    expect(bySurface("She knew the poem by heart.", "by heart")
      ?.lean.leaningSenseId).toBe("from-memory");
    expect(bySurface("Beauty is only skin deep here.", "skin deep")
      ?.lean.leaningSenseId).toBe("superficial");
    expect(bySurface("A gut feeling warned her.", "gut feeling")
      ?.lean.leaningSenseId).toBe("instinct");
  });

  it("lets caller knowledge lean, recorded as the caller's", () => {
    const ambiguities = bodyWordAmbiguities(
      "The heart sat there.", {
        knownSenses: { heart: "card-suit" },
      });
    expect(ambiguities[0].leaningSenseId).toBe("card-suit");
    expect(ambiguities[0].source).toBe("caller-knowledge");
  });

  it("can leave ambiguous candidates out when the caller asks", () => {
    const forms = findBodyWordForms(
      "Foot the bill, then rest her bare foot by the clock face and her face.",
      { includeAmbiguousCandidates: false },
    );
    expect(forms.map((o) => o.display)).toEqual(["foot", "face"]);
  });
});

describe("caller lexicon", () => {
  it("sanitizes untrusted rows and drops malformed ones", () => {
    const clean = sanitizeBodyLexicon([
      { form: "tidegill", kind: "internal", region: "neck",
        visibility: "partly-visible", register: "literary",
        pairing: "paired" },
      { form: "", kind: "internal" },
      { form: "tidegill", kind: "whole" },
      "junk",
      { form: "starvein", kind: "bogus", region: "bogus",
        visibility: "bogus", register: "bogus",
        pairing: "bogus" },
    ]);
    expect(clean.map((e) => e.form)).toEqual(["tidegill", "starvein"]);
    expect(clean[1].kind).toBe("whole");
    expect(clean[1].region).toBe("unspecified");
    expect(clean[1].visibility).toBe("unspecified");
    expect(clean[1].register).toBe("neutral");
    expect(clean[1].pairing).toBe("unspecified");
    expect(sanitizeBodyLexicon("nope")).toEqual([]);
    expect(sanitizeBodyLexicon(null)).toEqual([]);
  });

  it("wins over the catalog form for form", () => {
    const forms = findBodyWordForms(
      "A tidegill fluttered past her heart.", {
        lexicon: [
          { form: "tidegill", kind: "internal", region: "neck",
            visibility: "partly-visible", register: "literary",
            pairing: "paired",
            note: "a gill that opens with the harbor tide" },
          { form: "heart", kind: "whole", region: "whole",
            visibility: "visible", register: "formal",
            pairing: "single" },
        ],
      });
    const gill = forms.find((o) => o.surface === "tidegill");
    expect(gill).toMatchObject({
      kind: "internal", region: "neck", register: "literary",
    });
    expect(gill?.gloss).toContain("harbor tide");
    const heart = forms.find((o) => o.display === "heart");
    expect(heart).toMatchObject({ kind: "whole", region: "whole" });
    expect(heart?.ambiguous).toBe(false);
  });
});

describe("passage profile", () => {
  it("counts kinds, visibility, and density", () => {
    const profile = analyzeBodyWordProfile(
      "Her hand shook; her heart raced, her breath caught, and her skin flushed with fever.");
    expect(profile.totalOccurrences).toBe(5);
    const kind = (v: string) =>
      profile.byKind.find((r) => r.value === v)?.count;
    expect(kind("extremity")).toBe(1);
    expect(kind("internal")).toBe(1);
    expect(kind("surface")).toBe(1);
    expect(kind("sensation")).toBe(2);
    expect(profile.kindsPresent).toEqual([
      "extremity", "surface", "internal", "sensation",
    ]);
    expect(profile.visibleShare).toBeCloseTo(2 / 5);
    expect(profile.internalShare).toBeCloseTo(1 / 5);
    expect(profile.feltShare).toBeCloseTo(1 / 5);
    expect(profile.densityPer100Words).toBeCloseTo(
      (5 / profile.totalWords) * 100, 5);
    expect(profile.smallSample).toBe(true);
    expect(profile.notes.some((n) => n.includes("Small sample")))
      .toBe(true);
    expect(profile.notes.some((n) =>
      n.includes("Visible surface and internal"))).toBe(true);
    expect(profile.dominantKind).toBe("sensation");
  });

  it("counts candidate, figurative, measurement, side texture", () => {
    const profile = analyzeBodyWordProfile(
      "Six feet tall, he got cold feet; her left hand touched an ember-skin.");
    expect(profile.measurementOccurrences).toBe(1);
    expect(profile.figurativeOccurrences).toBe(1);
    expect(profile.candidateOccurrences).toBe(1);
    expect(profile.sideOccurrences).toBe(1);
    expect(profile.possessiveOccurrences).toBe(1);
    expect(profile.settledOccurrences)
      .toBeLessThan(profile.totalOccurrences);
    expect(profile.notes.some((n) => n.includes("candidate form")))
      .toBe(true);
    expect(profile.notes.some((n) =>
      n.includes("Measurement phrases"))).toBe(true);
    expect(profile.notes.some((n) =>
      n.includes("Figurative body idioms"))).toBe(true);
  });

  it("counts ambiguity apart from settled forms", () => {
    const profile = analyzeBodyWordProfile(
      "Foot the bill, then rest her bare foot by the clock face.");
    expect(profile.ambiguousForms).toContain("foot");
    expect(profile.ambiguousForms).toContain("face");
    expect(profile.ambiguousOccurrences).toBe(3);
    expect(profile.settledOccurrences).toBe(1);
  });

  it("handles empty and body-free passages honestly", () => {
    const empty = analyzeBodyWordProfile("");
    expect(empty.totalWords).toBe(0);
    expect(empty.densityPer100Words).toBeNull();
    expect(empty.visibleShare).toBeNull();
    expect(empty.dominantKind).toBeNull();
    const free = analyzeBodyWordProfile(
      "She sang brightly and laughed coldly onward.");
    expect(free.totalOccurrences).toBe(0);
    expect(free.notes.some((n) => n.includes("No body forms")))
      .toBe(true);
  });

  it("caps evidence and words, reporting truncation", () => {
    const text = Array.from({ length: 30 }, () => "hand").join(" ");
    const capped = analyzeBodyWordProfile(text, { maxEvidence: 5 });
    expect(capped.evidence).toHaveLength(5);
    expect(capped.totalOccurrences).toBe(30);
    const truncated = analyzeBodyWordProfile(text, { maxWords: 10 });
    expect(truncated.truncated).toBe(true);
    expect(truncated.totalWords).toBe(10);
    expect(truncated.totalOccurrences).toBe(10);
    expect(truncated.notes.some((n) => n.includes("capped")))
      .toBe(true);
  });
});

describe("comparison and segments", () => {
  it("compares two textures without grading either", () => {
    const comparison = compareBodyWordTexts(
      "Her face and hands showed every scar and freckle.",
      "His heart, lungs, and liver worked under a steady pulse.",
    );
    expect(comparison.formsOnlyInA).toContain("face");
    expect(comparison.formsOnlyInB).toContain("heart");
    expect(comparison.visibleShareDelta).toBeLessThan(0);
    expect(comparison.internalShareDelta).toBeGreaterThan(0);
    expect(comparison.kindDeltas.length).toBeGreaterThan(0);
    expect(comparison.regionDeltas.length).toBeGreaterThan(0);
    expect(comparison.roleDeltas.length).toBeGreaterThan(0);
  });

  it("tracks form arrivals and departures across segments", () => {
    const result = analyzeBodyWordSegments([
      { label: "ch1", text: "Her hand shook over her skin." },
      { label: "ch2", text: "His heart raced with fever." },
      { label: "ch3", text: "She sang brightly onward." },
    ]);
    expect(result.segments.map((s) => s.label))
      .toEqual(["ch1", "ch2", "ch3"]);
    expect(result.shifts).toHaveLength(2);
    expect(result.shifts[0].newForms).toContain("heart");
    expect(result.shifts[0].droppedForms).toContain("hand");
    expect(result.shifts[0].internalShareDelta).toBeGreaterThan(0);
    expect(result.shifts[1].droppedForms).toContain("heart");
  });

  it("sanitizes segment input", () => {
    expect(sanitizeBodyWordSegments([
      { label: " a ", text: "hand" },
      { label: "", text: "x" },
      { text: "no label" },
      42,
    ])).toEqual([{ label: "a", text: "hand" }]);
    expect(sanitizeBodyWordSegments("nope")).toEqual([]);
  });
});

describe("descriptions stay descriptive", () => {
  it("describes an entry with readings and note", () => {
    const heart = describeBodyWordEntry(
      bodyWordCatalogEntry("heart")!);
    expect(heart).toContain("card suit");
    expect(heart).toContain("internal");
    const hand = describeBodyWordEntry(
      bodyWordCatalogEntry("hand")!);
    expect(hand).toContain("extremity");
    expect(hand).toContain("gripping");
  });

  it("describes occurrences, candidates, and open ambiguity", () => {
    const [candidate] = findBodyWordForms(
      "An ember-skin glowed in the dark.");
    expect(describeBodyWordOccurrence(candidate))
      .toContain("Candidate form");
    const [measurement] = findBodyWordForms(
      "She stood six feet tall.");
    expect(describeBodyWordOccurrence(measurement))
      .toContain("quantity 6 foot");
    const [idiom] = findBodyWordForms(
      "He got cold feet before the wedding.");
    expect(describeBodyWordOccurrence(idiom))
      .toContain("Figurative idiom");
    const [hand] = findBodyWordForms("Her trembling left hand shook.");
    expect(describeBodyWordOccurrence(hand))
      .toContain("Side marked left");
    expect(parseBodyWordSurface("trembling left hand")?.display)
      .toBe("hand");
    expect(parseBodyWordSurface("six feet tall")?.formStyle)
      .toBe("measurement-phrase");
    expect(parseBodyWordSurface("hand towel")).toBeNull();
    expect(parseBodyWordSurface("morning coffee")).toBeNull();
    expect(parseBodyWordSurface("banana")).toBeNull();
  });

  it("produces no verdict or replacement language in notes", () => {
    const profile = analyzeBodyWordProfile(
      "Foot the bill by an ember-skin at six feet tall.");
    const banned = /\b(should|must|avoid|too many|unprofessional|incorrect|wrong|better|replace|instead use)\b/i;
    for (const note of profile.notes) {
      expect(note, note).not.toMatch(banned);
    }
    for (const item of BODY_WORD_CATALOG) {
      expect(item.note, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i);
      expect(item.gloss, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i);
    }
  });
});
