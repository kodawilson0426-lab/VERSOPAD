// VersoPad place/space-word depth (descriptive).
// src/wordlab/placeWordDepth.ts: authored catalog of interior /
// dwelling / building / settlement / landscape / waterscape /
// route / boundary / region / relative place wording with
// original glosses, forms in a passage (phrases, modifier and
// possessive phrases, abbreviations, derived forms, distance
// phrases, numbered places, address shapes, proper-name
// candidates, candidate compounds), ambiguity with cue-word and
// construction leans (bank the river edge beside bank the
// account, park the green beside park the car), register,
// profiles, comparison, and segments. The stance under test
// throughout: counted surface texture with caveats — never a
// quality verdict, never a suggested swap, ambiguous and
// proper-name candidates counted open rather than guessed, and
// no gazetteer or address book consulted anywhere.
import { describe, expect, it } from "vitest";
import {
  PLACE_ENCLOSURES,
  PLACE_ENCLOSURE_INFO,
  PLACE_FORM_STYLES,
  PLACE_REGISTERS,
  PLACE_REGISTER_INFO,
  PLACE_ROLES,
  PLACE_ROLE_INFO,
  PLACE_SCALES,
  PLACE_SCALE_INFO,
  PLACE_SCALE_RANK,
  PLACE_SETTINGS,
  PLACE_SETTING_INFO,
  PLACE_WORD_CATALOG,
  PLACE_WORD_KIND_INFO,
  PLACE_WORD_KINDS,
  PLACE_WORD_TABLES_REVIEW_DUE,
  PLACE_WORD_TABLES_VERSION,
  ambiguousPlaceWords,
  analyzePlaceWordProfile,
  analyzePlaceWordSegments,
  classifyPlaceWordSurface,
  comparePlaceWordTexts,
  describePlaceWordEntry,
  describePlaceWordOccurrence,
  findPlaceWordForms,
  normalizePlaceWordForm,
  parsePlaceWordSurface,
  placePhrasesWith,
  placeWordAmbiguities,
  placeWordCatalogEntry,
  placeWordsAtLeastScale,
  placeWordsByEnclosure,
  placeWordsByKind,
  placeWordsByRegister,
  placeWordsByScale,
  placeWordsBySetting,
  sanitizePlaceLexicon,
  sanitizePlaceWordSegments,
  tokenizePlaceWordText,
} from "../src/wordlab/placeWordDepth";

const surfacesOf = (text: string) =>
  findPlaceWordForms(text).map((o) => o.surface);
const bySurface = (text: string, surface: string) =>
  findPlaceWordForms(text).find((o) => o.surface === surface);

describe("the catalog", () => {
  it("is well-formed, review-dated, and covers all ten kinds", () => {
    expect(PLACE_WORD_TABLES_VERSION).toBe("place-word-depth-1");
    expect(PLACE_WORD_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(PLACE_WORD_CATALOG.length).toBeGreaterThanOrEqual(400);
    const ids = new Set<string>();
    for (const item of PLACE_WORD_CATALOG) {
      expect(ids.has(item.id), item.id).toBe(false);
      ids.add(item.id);
      expect(PLACE_WORD_KINDS).toContain(item.kind);
      expect(PLACE_SCALES).toContain(item.scale);
      expect(PLACE_ENCLOSURES).toContain(item.enclosure);
      expect(PLACE_SETTINGS).toContain(item.setting);
      expect(PLACE_REGISTERS).toContain(item.register);
      expect(item.senses.length).toBeGreaterThanOrEqual(1);
      expect(item.senses[0].spatial, item.id).toBe(true);
      expect(item.gloss.length, item.id).toBeGreaterThan(25);
      expect(item.note.length, item.id).toBeGreaterThan(40);
      for (const itemSense of item.senses) {
        expect(itemSense.gloss.length, item.id).toBeGreaterThan(15);
      }
      if (item.senses.length > 1) {
        expect(item.ambiguityNote, item.id).toBeTruthy();
      }
    }
    for (const kind of PLACE_WORD_KINDS) {
      expect(placeWordsByKind(kind).length, kind)
        .toBeGreaterThanOrEqual(20);
    }
  });

  it("has info rows for every kind and axis", () => {
    expect(PLACE_WORD_KIND_INFO.map((k) => k.kind).sort())
      .toEqual([...PLACE_WORD_KINDS].sort());
    expect(PLACE_SCALE_INFO.map((s) => s.scale).sort())
      .toEqual([...PLACE_SCALES].sort());
    expect(PLACE_ENCLOSURE_INFO.map((e) => e.enclosure).sort())
      .toEqual([...PLACE_ENCLOSURES].sort());
    expect(PLACE_SETTING_INFO.map((s) => s.setting).sort())
      .toEqual([...PLACE_SETTINGS].sort());
    expect(PLACE_REGISTER_INFO.map((r) => r.register).sort())
      .toEqual([...PLACE_REGISTERS].sort());
    expect(PLACE_ROLE_INFO.map((r) => r.role).sort())
      .toEqual([...PLACE_ROLES].sort());
    for (const info of [...PLACE_WORD_KIND_INFO, ...PLACE_ROLE_INFO]) {
      expect(info.description.length).toBeGreaterThan(60);
    }
    expect(PLACE_FORM_STYLES).toContain("distance-phrase");
    expect(PLACE_FORM_STYLES).toContain("proper-name-candidate");
    expect(PLACE_SCALE_RANK.intimate)
      .toBeLessThan(PLACE_SCALE_RANK.room);
    expect(PLACE_SCALE_RANK.room).toBeLessThan(PLACE_SCALE_RANK.local);
    expect(PLACE_SCALE_RANK.local)
      .toBeLessThan(PLACE_SCALE_RANK.regional);
    expect(PLACE_SCALE_RANK.regional)
      .toBeLessThan(PLACE_SCALE_RANK.cosmic);
    expect(PLACE_SCALE_RANK.unspecified).toBe(-1);
  });

  it("keeps kinds, scales, enclosures, settings, registers browsable", () => {
    expect(placeWordsByKind("interior").map((e) => e.display))
      .toContain("kitchen");
    expect(placeWordsByKind("waterscape").map((e) => e.display))
      .toContain("harbor");
    expect(placeWordsByKind("relative").map((e) => e.display))
      .toContain("upstairs");
    expect(placeWordsByScale("cosmic").map((e) => e.display))
      .toContain("universe");
    expect(placeWordsByScale("intimate").map((e) => e.display))
      .toContain("nest");
    expect(placeWordsByEnclosure("threshold").map((e) => e.display))
      .toContain("gate");
    expect(placeWordsByEnclosure("linear").map((e) => e.display))
      .toContain("river");
    expect(placeWordsBySetting("underground").map((e) => e.display))
      .toContain("cave");
    expect(placeWordsBySetting("waterside").map((e) => e.display))
      .toContain("shore");
    expect(placeWordsByRegister("literary").map((e) => e.display))
      .toContain("glen");
    expect(placeWordsByRegister("technical").map((e) => e.display))
      .toContain("kilometer");
    expect(placeWordsByRegister("archaic").map((e) => e.display))
      .toContain("tavern");
  });

  it("looks entries up by display, variant, abbreviation, possessive", () => {
    expect(placeWordCatalogEntry("Kitchen")?.kind).toBe("interior");
    expect(placeWordCatalogEntry("theatre")?.id).toBe("theater");
    expect(placeWordCatalogEntry("harbour")?.id).toBe("harbor");
    expect(placeWordCatalogEntry("cities")?.id).toBe("city");
    expect(placeWordCatalogEntry("city's")?.id).toBe("city");
    expect(placeWordCatalogEntry("St")?.id).toBe("street");
    expect(placeWordCatalogEntry("living-room")?.id)
      .toBe("living-room");
    expect(placeWordCatalogEntry("early morning")).toBeNull();
    expect(placeWordCatalogEntry("banana")).toBeNull();
    expect(normalizePlaceWordForm("Cul-de-Sac")).toBe("cul de sac");
  });

  it("lists phrases by head and entries at larger scales", () => {
    expect(placePhrasesWith("room").map((e) => e.display))
      .toContain("living room");
    expect(placePhrasesWith("street").map((e) => e.display))
      .toContain("main street");
    expect(placePhrasesWith("floor").map((e) => e.display))
      .toContain("ground floor");
    expect(placePhrasesWith("house").map((e) => e.display))
      .toContain("lake house");
    const large = placeWordsAtLeastScale("regional")
      .map((e) => e.display);
    expect(large).toContain("continent");
    expect(large).toContain("universe");
    expect(large).not.toContain("kitchen");
    expect(placeWordsAtLeastScale("unspecified")).toEqual([]);
  });

  it("keeps ambiguous spellings browsable with their readings", () => {
    const ambiguous = ambiguousPlaceWords().map((e) => e.display);
    for (const display of ["bank", "park", "spring", "court",
      "floor", "story", "block", "bridge", "house", "home",
      "room", "space", "place", "capital", "state", "country",
      "field", "bay", "port", "quarter", "yard", "square",
      "school", "station", "edge", "left", "right", "here",
      "there"]) {
      expect(ambiguous, display).toContain(display);
    }
    expect(placeWordCatalogEntry("bank")?.senses.map((s) => s.id))
      .toEqual(["river-edge", "money-house", "account",
        "verb-rely-or-tilt", "row-of-things"]);
    expect(placeWordCatalogEntry("park")?.senses.map((s) => s.id))
      .toContain("verb-leave-vehicle");
    expect(placeWordCatalogEntry("spring")?.senses.map((s) => s.id))
      .toEqual(["water-source", "season", "coil", "verb-leap"]);
  });
});

describe("surface classification", () => {
  it("reads plain, plural, possessive, phrase, and compound dress", () => {
    expect(classifyPlaceWordSurface("kitchen").formStyle)
      .toBe("plain-word");
    expect(classifyPlaceWordSurface("cities")).toMatchObject({
      formStyle: "plural", isPlural: true,
    });
    expect(classifyPlaceWordSurface("feet").formStyle).toBe("plural");
    expect(classifyPlaceWordSurface("city's")).toMatchObject({
      formStyle: "possessive", isPossessive: true,
    });
    expect(classifyPlaceWordSurface("living room").formStyle)
      .toBe("spaced-phrase");
    expect(classifyPlaceWordSurface("cul-de-sac")).toMatchObject({
      formStyle: "hyphenated-compound", pieceCount: 3,
      isHyphenated: true,
    });
    expect(classifyPlaceWordSurface("old stone cottage"))
      .toMatchObject({
        formStyle: "modifier-phrase",
        modifiers: ["old", "stone"],
      });
    expect(classifyPlaceWordSurface("mother's house"))
      .toMatchObject({
        formStyle: "possessive-phrase", possessor: "mother",
      });
    expect(classifyPlaceWordSurface("theatre")).toMatchObject({
      formStyle: "plain-word", spellingVariant: "theatre",
    });
  });

  it("reads abbreviation, derived, distance, numbered, address dress", () => {
    expect(classifyPlaceWordSurface("St.")).toMatchObject({
      formStyle: "abbreviation", abbreviation: "St",
    });
    expect(classifyPlaceWordSurface("spacious").formStyle)
      .toBe("derived");
    expect(classifyPlaceWordSurface("three miles north").formStyle)
      .toBe("distance-phrase");
    expect(classifyPlaceWordSurface("half a mile").formStyle)
      .toBe("distance-phrase");
    expect(classifyPlaceWordSurface("at least five floors up")
      .formStyle).toBe("distance-phrase");
    expect(classifyPlaceWordSurface("miles away").formStyle)
      .toBe("distance-phrase");
    expect(classifyPlaceWordSurface("Room 204").formStyle)
      .toBe("numbered-place");
    expect(classifyPlaceWordSurface("12 Oak Street").formStyle)
      .toBe("address");
    expect(classifyPlaceWordSurface("Mount Rainier").formStyle)
      .toBe("proper-phrase");
    expect(classifyPlaceWordSurface("Riverton").formStyle)
      .toBe("proper-name-candidate");
    expect(classifyPlaceWordSurface("ember-hollow").formStyle)
      .toBe("candidate-compound");
  });

  it("tokenizes abbreviations and hyphenated dress whole", () => {
    const text = "On Oak St. by the cul-de-sac, Room 204 waited.";
    const tokens = tokenizePlaceWordText(text);
    expect(tokens.map((t) => t.text)).toContain("St.");
    expect(tokens.map((t) => t.text)).toContain("cul-de-sac");
    expect(tokens.map((t) => t.text)).toContain("204");
    expect(tokens.find((t) => t.text === "cul-de-sac")?.pieces)
      .toEqual(["cul", "de", "sac"]);
    const room = tokens.find((t) => t.text === "Room");
    expect(room?.sentenceInitial).toBe(false);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
  });
});

describe("forms in a passage", () => {
  it("reads kinds and roles off the prepositions in front", () => {
    const forms = findPlaceWordForms(
      "In the kitchen beside the river, she walked to the village through the forest.");
    expect(forms.map((o) => [o.surface, o.kind, o.role])).toEqual([
      ["kitchen", "interior", "location"],
      ["beside", "relative", "relation"],
      ["river", "waterscape", "proximity"],
      ["village", "settlement", "destination"],
      ["through", "relative", "relation"],
      ["forest", "landscape", "path"],
    ]);
    const from = bySurface(
      "She came from the coast, out of the cave, next to the station.",
      "cave");
    expect(from?.role).toBe("source");
    expect(bySurface(
      "She came from the coast, out of the cave, next to the station.",
      "station")?.role).toBe("proximity");
    expect(bySurface("The kitchen was warm.", "kitchen")?.role)
      .toBe("standalone");
  });

  it("reads settled phrases, modifier phrases, possessive phrases", () => {
    expect(surfacesOf(
      "The living room faced the town square down a dead end."))
      .toEqual(["living room", "town square", "dead end"]);
    const cottage = bySurface(
      "An old stone cottage stood behind mother's house.",
      "old stone cottage");
    expect(cottage).toMatchObject({
      formStyle: "modifier-phrase", display: "cottage",
      modifiers: ["old", "stone"], kind: "dwelling",
    });
    const house = bySurface(
      "An old stone cottage stood behind mother's house.",
      "mother's house");
    expect(house).toMatchObject({
      formStyle: "possessive-phrase", display: "house",
      possessor: "mother", role: "proximity",
    });
    expect(bySurface("A north-facing room caught the light.",
      "north-facing room")).toMatchObject({
        formStyle: "modifier-phrase", display: "room",
      });
    expect(bySurface("A two-story house stood there.",
      "two-story house")?.display).toBe("house");
  });

  it("reads distance phrases with quantities and exactness", () => {
    expect(bySurface("Three miles north, the road turned.",
      "Three miles north")).toMatchObject({
        formStyle: "distance-phrase", quantityValue: 3,
        quantityUnit: "mile", direction: "north",
        exactness: "unmarked", kind: "route",
      });
    expect(bySurface("About two blocks away, bells rang.",
      "About two blocks away")).toMatchObject({
        quantityValue: 2, quantityUnit: "block",
        direction: "away", exactness: "approximate-marked",
        exactnessMarker: "about",
      });
    expect(bySurface("At least five floors up, a window lit.",
      "At least five floors up")).toMatchObject({
        quantityValue: 5, quantityUnit: "floor", direction: "up",
        exactness: "lower-bound",
      });
    expect(bySurface("Half a mile from here, the lane ended.",
      "Half a mile from here")).toMatchObject({
        quantityValue: 0.5, direction: "from here",
      });
    expect(bySurface("Twenty-one kilometers remained.",
      "Twenty-one kilometers")?.quantityValue).toBe(21);
    expect(bySurface("Miles away, thunder rolled.", "Miles away"))
      .toMatchObject({ quantityValue: null, quantityUnit: "mile" });
    expect(bySurface("Three blocks or so away, bells rang.",
      "Three blocks or so away")).toMatchObject({
        exactness: "approximate-marked", direction: "away",
      });
    // Measure words in other work stay out of the distance dress.
    expect(surfacesOf("Ten yards of cloth lay folded."))
      .not.toContain("Ten yards");
  });

  it("reads numbered places and address shapes as candidates", () => {
    expect(bySurface("Room 204 sat above Platform 9.", "Room 204"))
      .toMatchObject({
        formStyle: "numbered-place", numberedLabel: "204",
        kind: "interior", known: true,
      });
    expect(bySurface("Room 204 sat above Platform 9.", "Platform 9"))
      .toMatchObject({ numberedLabel: "9", kind: "route" });
    const address = bySurface(
      "She lived at 12 Oak Street for years.", "12 Oak Street");
    expect(address).toMatchObject({
      formStyle: "address", addressNumber: 12,
      properName: "Oak", known: false, role: "location",
    });
    expect(address?.candidateReason).toContain("address-shaped");
    expect(address?.lean?.leaningSenseId).toBe("address");
  });

  it("reads proper phrases and proper-name candidates open", () => {
    const lake = bySurface(
      "Three miles north of Lake Erie, snow fell.", "Lake Erie");
    expect(lake).toMatchObject({
      formStyle: "proper-phrase", kind: "waterscape",
      known: false, properName: "Erie",
    });
    expect(lake?.lean?.leaningSenseId).toBe("proper-place");
    expect(lake?.senses.map((s) => s.id)).toEqual([
      "proper-place", "person-name", "organization",
    ]);
    expect(bySurface("She drove down Elm Dr. at dusk.", "Elm Dr."))
      .toMatchObject({ formStyle: "proper-phrase", kind: "route" });
    const town = bySurface(
      "She lived in Riverton by the river.", "Riverton");
    expect(town).toMatchObject({
      formStyle: "proper-name-candidate", known: false,
      properNameCandidate: true, role: "location",
    });
    expect(town?.candidateReason).toContain("no gazetteer");
    expect(findPlaceWordForms("She lived in Riverton by the river.", {
      includeCandidates: false,
    }).map((o) => o.surface)).toEqual(["river"]);
  });

  it("reads candidate compounds and falls back to the head", () => {
    const candidate = bySurface(
      "An ember-hollow settled into the hills.", "ember-hollow");
    expect(candidate?.known).toBe(false);
    expect(candidate?.formStyle).toBe("candidate-compound");
    expect(candidate?.headForm).toBe("hollow");
    expect(candidate?.candidateReason).toContain("candidate");
    expect(findPlaceWordForms("An ember-hollow settled in.", {
      includeCandidates: false,
    }).map((o) => o.surface)).toEqual(["hollow"]);
  });

  it("reads plurals, possessives, abbreviations, derived forms", () => {
    expect(bySurface("Cities lined the streets.", "Cities"))
      .toMatchObject({ formStyle: "plural", display: "city" });
    expect(bySurface("The city's roofs shone.", "city's roofs"))
      .toMatchObject({ formStyle: "possessive-phrase" });
    expect(bySurface("Her city's heart beat loud.", "city's"))
      .toMatchObject({ formStyle: "possessive", display: "city" });
    expect(bySurface("She walked down Oak Ave. slowly.", "Oak Ave."))
      .toMatchObject({ formStyle: "proper-phrase" });
    expect(bySurface("A spacious room, a roomy kitchen waited.",
      "spacious")).toMatchObject({
        formStyle: "derived", display: "spacious",
      });
    expect(bySurface("Homeless and placeless, he walked on.",
      "Homeless")?.formStyle).toBe("derived");
  });

  it("does not count motion verbs or light words alone", () => {
    expect(surfacesOf("She walked brightly and coldly onward."))
      .toEqual([]);
    expect(surfacesOf("A well-known harbor at rest."))
      .toEqual(["harbor"]);
  });
});

describe("ambiguity", () => {
  it("leans park and bank by construction and neighbors", () => {
    expect(placeWordAmbiguities("Park the car by the gate.")
      .find((a) => a.key === "park")?.leaningSenseId)
      .toBe("verb-leave-vehicle");
    expect(placeWordAmbiguities("Sit near the park bench.")
      .find((a) => a.key === "park")?.leaningSenseId).toBe("green");
    expect(placeWordAmbiguities("Sit on the river bank.")
      .find((a) => a.key === "river bank")).toBeUndefined();
    expect(placeWordAmbiguities("By the bank account, fees grew.")
      .find((a) => a.key === "bank")?.leaningSenseId).toBe("account");
    expect(placeWordAmbiguities("A savings bank stood there.")
      .find((a) => a.key === "bank")?.leaningSenseId)
      .toBe("money-house");
    expect(placeWordAmbiguities("A bank of fog rolled in.")
      .find((a) => a.key === "bank")?.leaningSenseId)
      .toBe("row-of-things");
    const open = placeWordAmbiguities("The bank sat there.");
    expect(open.find((a) => a.key === "bank")?.leaningSenseId)
      .toBeNull();
    expect(open.find((a) => a.key === "bank")?.source).toBe("open");
  });

  it("leans spring, home, and house by their constructions", () => {
    expect(placeWordAmbiguities("Flowers opened in spring.")
      .find((a) => a.key === "spring")?.leaningSenseId).toBe("season");
    expect(placeWordAmbiguities("She drank spring water.")
      .find((a) => a.key === "spring water")).toBeUndefined();
    expect(placeWordAmbiguities("A spring rose by the mountain.")
      .find((a) => a.key === "spring")?.leaningSenseId)
      .toBe("water-source");
    expect(placeWordAmbiguities("Go home now.")
      .find((a) => a.key === "home")?.leaningSenseId)
      .toBe("adverb-homeward");
    expect(placeWordAmbiguities("Stay at home today.")
      .find((a) => a.key === "home")?.leaningSenseId).toBe("dwelling");
    expect(placeWordAmbiguities("House the refugees tonight.")
      .find((a) => a.key === "house")?.leaningSenseId)
      .toBe("verb-shelter");
    expect(placeWordAmbiguities("In the house, lamps lit.")
      .find((a) => a.key === "house")?.leaningSenseId).toBe("dwelling");
  });

  it("leans court, school, office, country, and space idioms", () => {
    const text =
      "In court, in school, in office, in a state, " +
      "in the country, in space, a space between words.";
    const ambiguities = placeWordAmbiguities(text);
    const leanOf = (key: string) =>
      ambiguities.find((a) => a.key === key)?.leaningSenseId;
    expect(leanOf("court")).toBe("law");
    expect(leanOf("school")).toBe("institution");
    expect(leanOf("office")).toBe("role");
    expect(leanOf("state")).toBe("condition");
    expect(leanOf("country")).toBe("rural-land");
    expect(ambiguities.filter((a) => a.key === "space")
      .map((a) => a.leaningSenseId))
      .toEqual(["outer-space", "gap-blank"]);
    expect(placeWordAmbiguities("The tennis court dried fast.")
      .find((a) => a.key === "court")?.leaningSenseId)
      .toBe("sports-ground");
    expect(placeWordAmbiguities("In the school, bells rang.")
      .find((a) => a.key === "school")?.leaningSenseId)
      .toBe("building");
  });

  it("separates St., Dr., Ft., and Mt. by their neighbors", () => {
    expect(bySurface("St. Mary stood by the gate.", "St.")
      ?.lean?.leaningSenseId).toBe("saint-abbreviation");
    expect(bySurface("She lived on Oak St. for years.", "Oak St.")
      ?.lean?.leaningSenseId).toBe("proper-place");
    expect(bySurface("Dr. Lee arrived at noon.", "Dr.")
      ?.lean?.leaningSenseId).toBe("doctor-abbreviation");
    expect(bySurface("She drove down Elm Dr. slowly.", "Elm Dr.")
      ?.lean?.leaningSenseId).toBe("proper-place");
    expect(bySurface("The wall stood 6 ft tall.", "ft")
      ?.lean?.leaningSenseId).toBe("feet-abbreviation");
    expect(bySurface("Near Fort Wayne, snow fell.", "Fort Wayne"))
      .toMatchObject({ kind: "settlement" });
    expect(bySurface("Below Mt. Rainier, pines stood.", "Mt.")
      ?.lean?.leaningSenseId).toBe("mount-abbreviation");
  });

  it("activates gated senses only inside their contexts", () => {
    expect(bySurface("Ward off the blow, she said.", "Ward")
      ?.lean?.leaningSenseId).toBe("verb-ward-off");
    const ward = bySurface("The hospital ward was quiet.", "ward");
    expect(ward?.senses.map((s) => s.id))
      .not.toContain("verb-ward-off");
    expect(bySurface("The roof caved in at dawn.", "cave"))
      .toBeUndefined();
    expect(bySurface("They cave in to demands.", "cave")
      ?.lean?.leaningSenseId).toBe("verb-yield");
    const home = bySurface("Stay at home today.", "home");
    expect(home?.senses.map((s) => s.id))
      .not.toContain("adverb-homeward");
    expect(bySurface("Get in on the ground floor early.",
      "ground floor")?.lean?.leaningSenseId)
      .toBe("early-opportunity");
    expect(bySurface("The ground floor opened to a garden.",
      "ground floor")?.ambiguous).toBe(false);
  });

  it("flags capitalized spellings as given-name candidates", () => {
    const river = bySurface(
      "Then River arrived and smiled.", "River");
    expect(river?.properNameCandidate).toBe(true);
    expect(river?.lean?.leaningSenseId).toBe("given-name");
    const lower = bySurface("At the river, she waited.", "river");
    expect(lower?.properNameCandidate).toBe(false);
    expect(lower?.senses.map((s) => s.id))
      .not.toContain("given-name");
    const initial = bySurface("River water ran cold.", "River");
    expect(initial?.sentenceInitial).toBe(true);
    expect(initial?.properNameCandidate).toBe(false);
  });

  it("leans relative small words by their neighbors", () => {
    expect(placeWordAmbiguities("There is a letter here.")
      .find((a) => a.key === "there")?.leaningSenseId)
      .toBe("existential");
    expect(placeWordAmbiguities("Wait there by the gate.")
      .find((a) => a.key === "there")?.leaningSenseId)
      .toBe("that-place");
    expect(placeWordAmbiguities("She left right away.")
      .find((a) => a.key === "left")?.leaningSenseId).toBe("departed");
    expect(placeWordAmbiguities("Turn left at the corner.")
      .find((a) => a.key === "left")?.leaningSenseId)
      .toBe("left-side");
    expect(placeWordAmbiguities("The right answer waited.")
      .find((a) => a.key === "right")?.leaningSenseId)
      .toBe("correct-or-entitlement");
  });

  it("lets caller knowledge lean, recorded as the caller's", () => {
    const ambiguities = placeWordAmbiguities("The bank sat there.", {
      knownSenses: { bank: "money-house" },
    });
    expect(ambiguities[0].leaningSenseId).toBe("money-house");
    expect(ambiguities[0].source).toBe("caller-knowledge");
  });

  it("can leave ambiguous candidates out when the caller asks", () => {
    const forms = findPlaceWordForms(
      "Park the car near the park by the bank account and the river.",
      { includeAmbiguousCandidates: false },
    );
    expect(forms.map((o) => o.display)).toEqual(["park", "river"]);
  });
});

describe("caller lexicon", () => {
  it("sanitizes untrusted rows and drops malformed ones", () => {
    const clean = sanitizePlaceLexicon([
      { form: "moonhollow", kind: "landscape", scale: "local",
        enclosure: "semi-enclosed", setting: "outdoor" },
      { form: "", kind: "landscape" },
      { form: "moonhollow", kind: "region" },
      "junk",
      { form: "tidegate", kind: "bogus", scale: "bogus",
        enclosure: "bogus", setting: "bogus", register: "bogus" },
    ]);
    expect(clean.map((e) => e.form)).toEqual(["moonhollow", "tidegate"]);
    expect(clean[1].kind).toBe("region");
    expect(clean[1].scale).toBe("unspecified");
    expect(clean[1].enclosure).toBe("unspecified");
    expect(clean[1].setting).toBe("unspecified");
    expect(clean[1].register).toBe("neutral");
    expect(sanitizePlaceLexicon("nope")).toEqual([]);
    expect(sanitizePlaceLexicon(null)).toEqual([]);
  });

  it("wins over the catalog form for form", () => {
    const forms = findPlaceWordForms(
      "A moonhollow opened past the spring.", {
        lexicon: [
          { form: "moonhollow", kind: "landscape", scale: "local",
            enclosure: "semi-enclosed", setting: "outdoor",
            register: "literary",
            note: "a hollow where the harbor moon pools" },
          { form: "spring", kind: "region", scale: "regional",
            enclosure: "open", setting: "outdoor",
            register: "formal" },
        ],
      });
    const hollow = forms.find((o) => o.surface === "moonhollow");
    expect(hollow).toMatchObject({
      kind: "landscape", scale: "local", register: "literary",
    });
    expect(hollow?.gloss).toContain("harbor moon");
    const spring = forms.find((o) => o.surface === "spring");
    expect(spring).toMatchObject({ kind: "region", scale: "regional" });
    expect(spring?.ambiguous).toBe(false);
  });
});

describe("passage profile", () => {
  it("counts kinds, settings, enclosures, and density", () => {
    const profile = analyzePlaceWordProfile(
      "In the kitchen beside the river, she walked to the village through the forest.");
    expect(profile.totalOccurrences).toBe(6);
    const kind = (v: string) =>
      profile.byKind.find((r) => r.value === v)?.count;
    expect(kind("interior")).toBe(1);
    expect(kind("waterscape")).toBe(1);
    expect(kind("settlement")).toBe(1);
    expect(kind("landscape")).toBe(1);
    expect(kind("relative")).toBe(2);
    expect(profile.kindsPresent).toEqual([
      "interior", "settlement", "landscape", "waterscape",
      "relative",
    ]);
    expect(profile.indoorShare).toBeCloseTo(1 / 6);
    expect(profile.outdoorShare).toBeCloseTo(2 / 6);
    expect(profile.enclosedShare).toBeCloseTo(1 / 6);
    expect(profile.openShare).toBeCloseTo(2 / 6);
    expect(profile.densityPer100Words).toBeCloseTo(
      (6 / profile.totalWords) * 100, 5);
    expect(profile.smallSample).toBe(true);
    expect(profile.notes.some((n) => n.includes("Small sample")))
      .toBe(true);
    expect(profile.notes.some((n) =>
      n.includes("Indoor and outdoor"))).toBe(true);
    expect(profile.dominantKind).toBe("relative");
  });

  it("counts candidate, address, numbered, and distance texture", () => {
    const profile = analyzePlaceWordProfile(
      "At 12 Oak Street in Riverton, Room 204 sat three miles north of an ember-hollow.");
    expect(profile.addressOccurrences).toBe(1);
    expect(profile.numberedOccurrences).toBe(1);
    expect(profile.distanceOccurrences).toBe(1);
    expect(profile.candidateOccurrences).toBe(3);
    expect(profile.properNameCandidates).toBe(2);
    expect(profile.settledOccurrences)
      .toBeLessThan(profile.totalOccurrences);
    expect(profile.notes.some((n) => n.includes("candidate form")))
      .toBe(true);
    expect(profile.notes.some((n) =>
      n.includes("Distance or numbered"))).toBe(true);
  });

  it("counts ambiguity apart from settled forms", () => {
    const profile = analyzePlaceWordProfile(
      "Park the car near the park by the bank account.");
    expect(profile.ambiguousForms).toContain("park");
    expect(profile.ambiguousForms).toContain("bank");
    expect(profile.ambiguousOccurrences).toBe(3);
    expect(profile.settledOccurrences).toBe(1);
  });

  it("handles empty and place-free passages honestly", () => {
    const empty = analyzePlaceWordProfile("");
    expect(empty.totalWords).toBe(0);
    expect(empty.densityPer100Words).toBeNull();
    expect(empty.indoorShare).toBeNull();
    expect(empty.dominantKind).toBeNull();
    const free = analyzePlaceWordProfile(
      "She sang brightly and laughed coldly onward.");
    expect(free.totalOccurrences).toBe(0);
    expect(free.notes.some((n) => n.includes("No place forms")))
      .toBe(true);
  });

  it("caps evidence and words, reporting truncation", () => {
    const text = Array.from({ length: 30 }, () => "kitchen").join(" ");
    const capped = analyzePlaceWordProfile(text, { maxEvidence: 5 });
    expect(capped.evidence).toHaveLength(5);
    expect(capped.totalOccurrences).toBe(30);
    const truncated = analyzePlaceWordProfile(text, { maxWords: 10 });
    expect(truncated.truncated).toBe(true);
    expect(truncated.totalWords).toBe(10);
    expect(truncated.totalOccurrences).toBe(10);
    expect(truncated.notes.some((n) => n.includes("capped"))).toBe(true);
  });
});

describe("comparison and segments", () => {
  it("compares two textures without grading either", () => {
    const comparison = comparePlaceWordTexts(
      "In the kitchen and the attic, beside the gate.",
      "Across the desert toward the ocean and the universe.",
    );
    expect(comparison.formsOnlyInA).toContain("kitchen");
    expect(comparison.formsOnlyInB).toContain("desert");
    expect(comparison.indoorShareDelta).toBeLessThan(0);
    expect(comparison.outdoorShareDelta).toBeGreaterThan(0);
    expect(comparison.kindDeltas.length).toBeGreaterThan(0);
    expect(comparison.scaleDeltas.length).toBeGreaterThan(0);
    expect(comparison.roleDeltas.length).toBeGreaterThan(0);
  });

  it("tracks form arrivals and departures across segments", () => {
    const result = analyzePlaceWordSegments([
      { label: "ch1", text: "In the kitchen beside the gate." },
      { label: "ch2", text: "Across the desert toward the ocean." },
      { label: "ch3", text: "She sang brightly onward." },
    ]);
    expect(result.segments.map((s) => s.label))
      .toEqual(["ch1", "ch2", "ch3"]);
    expect(result.shifts).toHaveLength(2);
    expect(result.shifts[0].newForms).toContain("desert");
    expect(result.shifts[0].droppedForms).toContain("kitchen");
    expect(result.shifts[0].outdoorShareDelta).toBeGreaterThan(0);
    expect(result.shifts[1].droppedForms).toContain("desert");
  });

  it("sanitizes segment input", () => {
    expect(sanitizePlaceWordSegments([
      { label: " a ", text: "kitchen" },
      { label: "", text: "x" },
      { text: "no label" },
      42,
    ])).toEqual([{ label: "a", text: "kitchen" }]);
    expect(sanitizePlaceWordSegments("nope")).toEqual([]);
  });
});

describe("descriptions stay descriptive", () => {
  it("describes an entry with readings and note", () => {
    const bank = describePlaceWordEntry(placeWordCatalogEntry("bank")!);
    expect(bank).toContain("river edge");
    expect(bank).toContain("account");
    const kitchen = describePlaceWordEntry(
      placeWordCatalogEntry("kitchen")!);
    expect(kitchen).toContain("interior");
    expect(kitchen).toContain("cooked");
  });

  it("describes occurrences, candidates, and open ambiguity", () => {
    const [bank] = findPlaceWordForms("The bank sat there.");
    expect(describePlaceWordOccurrence(bank))
      .toContain("candidates stay open");
    const [candidate] = findPlaceWordForms(
      "An ember-hollow settled in.");
    expect(describePlaceWordOccurrence(candidate))
      .toContain("Candidate form");
    const [address] = findPlaceWordForms(
      "She lived at 12 Oak Street.");
    expect(describePlaceWordOccurrence(address))
      .toContain("Address shape: number 12");
    const [distance] = findPlaceWordForms(
      "Three miles north, snow fell.");
    expect(describePlaceWordOccurrence(distance))
      .toContain("quantity 3 mile");
    expect(parsePlaceWordSurface("old stone cottage")?.display)
      .toBe("cottage");
    expect(parsePlaceWordSurface("12 Oak Street")?.formStyle)
      .toBe("address");
    expect(parsePlaceWordSurface("kitchen table")).toBeNull();
    expect(parsePlaceWordSurface("morning coffee")).toBeNull();
    expect(parsePlaceWordSurface("banana")).toBeNull();
  });

  it("produces no verdict or replacement language in notes", () => {
    const profile = analyzePlaceWordProfile(
      "Park the car in Riverton by an ember-hollow at 12 Oak Street.");
    const banned = /\b(should|must|avoid|too many|unprofessional|incorrect|wrong|better|replace|instead use)\b/i;
    for (const note of profile.notes) {
      expect(note, note).not.toMatch(banned);
    }
    for (const item of PLACE_WORD_CATALOG) {
      expect(item.note, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i);
      expect(item.gloss, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i);
    }
  });
});
