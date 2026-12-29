// Wave29 lane3 — romance depth (descriptive). Pure model only:
// writer-declared connections (declared pair or more, form,
// wants/boundaries/care, barriers, shared threads, open
// questions, agreements, who knows / does not / is a confidant,
// intended audience and choice target), writer-tagged beats
// (meet/reunion, shared time, closeness, support, recognition,
// repair, disclosure, conflict, distance, separation, parting,
// boundary, choice, agreement, echo), visibility / audience /
// alignment per beat, state/shape/balance/spacing/visibility/
// aftermath derivations, declared-versus-placed apparatus,
// togetherness spacing from present tags only, knowledge tracks,
// co-occurrence, concentration. Nothing inferred from manuscript
// text or about people; no score, no chemistry rating, no
// verdict on any form a connection takes.
import { describe, expect, it } from "vitest";
import * as romanceModule from "../src/story/romanceDepth";
import {
  ROMANCE_AFTERMATHS, ROMANCE_AFTERMATH_DEFS,
  ROMANCE_AGREEMENT_ROLES, ROMANCE_ALIGNMENTS,
  ROMANCE_ALIGNMENT_DEFS, ROMANCE_AUDIENCES,
  ROMANCE_AUDIENCE_DEFS, ROMANCE_BALANCES, ROMANCE_BALANCE_DEFS,
  ROMANCE_BEAT_ROLES, ROMANCE_BEAT_ROLE_DEFS,
  ROMANCE_CHOICE_ROLES, ROMANCE_CHOICE_SHAPES,
  ROMANCE_CHOICE_SHAPE_DEFS, ROMANCE_CLOSENESS_ROLES,
  ROMANCE_CONFLICT_ROLES, ROMANCE_DECISION_ROLES,
  ROMANCE_DECLARED_FIELDS, ROMANCE_DERIVED_STATES,
  ROMANCE_DERIVED_STATE_DEFS, ROMANCE_DEVELOPMENT_ROLES,
  ROMANCE_DISCLOSURE_ROLES, ROMANCE_DISTANCE_ROLES,
  ROMANCE_ENCOUNTER_ROLES, ROMANCE_KINDS, ROMANCE_KIND_DEFS,
  ROMANCE_PRESENT_LINK_ROLES, ROMANCE_SCOPES, ROMANCE_SCOPE_DEFS,
  ROMANCE_SEGMENTS, ROMANCE_SPACING_CLASSES,
  ROMANCE_SPACING_CLASS_DEFS, ROMANCE_STATUSES,
  ROMANCE_STATUS_DEFS, ROMANCE_VISIBILITIES,
  ROMANCE_VISIBILITY_CLASSES, ROMANCE_VISIBILITY_CLASS_DEFS,
  ROMANCE_VISIBILITY_DEFS, ROMANCE_WEIGHTS, ROMANCE_WEIGHT_DEFS,
  ROMANCE_AFTERMATH_ROLES,
  DEFAULT_ROMANCE_CHOICE_CLUSTER_SECTIONS,
  DEFAULT_ROMANCE_DORMANT_SECTIONS,
  DEFAULT_ROMANCE_RETURN_ABSENT_SECTIONS,
  MAX_ROMANCES, MAX_ROMANCE_LINKS,
  analyzeRomances, buildRomanceDepthReport,
  clampRomanceWeight, classifyRomanceAftermath,
  classifyRomanceBalance, classifyRomanceChoiceShape,
  classifyRomanceSpacing, classifyRomanceVisibility,
  compareRomanceAnalyses, deriveRomanceState,
  pruneRomanceBeats, removeRomanceBeat, removeRomanceDefinition,
  romanceAftermathById, romanceAlignmentById, romanceAudienceById,
  romanceBalanceById, romanceBeatFor, romanceBeatKey,
  romanceBeatRoleById, romanceBeatsForRomance,
  romanceBeatsForSection, romanceChoiceShapeById,
  romanceConcentration, romanceDeclaredFields,
  romanceDefinitionById, romanceDerivedStateById,
  romanceGroupProfiles, romanceKindById, romanceNameKey,
  romanceScopeById, romanceSectionsFromSections, romanceSegmentOf,
  romanceSpacingClassById, romanceStatusById, romanceTrackFor,
  romanceVisibilityById, romanceVisibilityClassById,
  sanitizeRomanceBeat, sanitizeRomanceBeats,
  sanitizeRomanceDefinition, sanitizeRomanceDefinitions,
  sanitizeRomanceSection, sanitizeRomanceSections,
  searchRomanceDefinitions, setRomanceStatus,
  upsertRomanceBeat, upsertRomanceDefinition,
  type RomanceBeat, type RomanceDefinition,
  type RomanceSectionRef,
} from "../src/story/romanceDepth";

const definition = (
  partial: Partial<RomanceDefinition> & { id: string; name: string },
): RomanceDefinition =>
  sanitizeRomanceDefinition(partial) as RomanceDefinition;

const sections9 = (): RomanceSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  romanceId: string, sectionId: string,
  partial: Partial<RomanceBeat> = {},
): RomanceBeat =>
  sanitizeRomanceBeat({ romanceId, sectionId, ...partial }) as RomanceBeat;

// ferry: long beginning, declared barriers/threads/questions,
// rota addressed, debt standing, Tom learns at the disclosure,
// choice at s8 with a question carried past it, echo at s9.
// letters: three declared participants, never tagged together,
// hinted to the reader only, open-ended.
// winter: past connection, conflict then parting, declared ended.
// quiet: established, closeness then an early choice, no meet beat.
// planned: declared, no people cast, no beats.
// solo: one participant declared, encounter only.
// dormant: developing early, then untouched.
// terminal: choice in the final section, unabsorbed.
// mismatch: declared decided, beats show closeness only; shares
// participant mara with ferry.
// archived: discarded/archived, decided in the beats.
const fixtureDefinitions = (): RomanceDefinition[] => [
  definition({
    id: "ferry", name: "Mara and Tom",
    kind: "beginning", status: "decided",
    scope: "storyline", scopeLabel: "The ferry route",
    participantIds: ["mara", "tom"],
    premise: "Two people working the same crossing, deciding what they are.",
    wantsLabel: "Mara wants steadiness; Tom wants the route kept.",
    boundariesLabel: "No decisions made for the other person.",
    careLabel: "Showing up for the early shift.",
    intendedForm: "Staying, on terms they name themselves.",
    choiceTimingLabel: "the harbour confrontation",
    intendedAudience: "reader-and-cast",
    stakes: "The route, and working beside each other either way.",
    whatChangesWhenChosen: "They stop signing the rota blind.",
    targetChoicePosition: 0.75,
    declaredQuestionIds: ["stay-or-go", "tell-the-crew"],
    declaredBarrierIds: ["rota", "debt"],
    declaredSharedThreadIds: ["kettle-ritual", "ferry-crossing"],
    declaredAgreementIds: ["sundays"],
    knowerIds: ["mara"],
    unawareIds: ["tom", "crew-lead"],
    confidantIds: ["sister", "ghost-confidant"],
    linkedPresentBeatIds: ["present-signing"],
    linkedClimaxIds: ["harbour"],
  }),
  definition({
    id: "letters", name: "The postcard arrangement",
    kind: "long-distance", status: "open-ended",
    participantIds: ["ana", "bea", "cy"],
    knowerIds: ["ana", "bea", "cy"],
    unawareIds: ["family"],
  }),
  definition({
    id: "winter", name: "The winter parting",
    kind: "past", status: "ended",
    participantIds: ["jo", "kit"],
  }),
  definition({
    id: "quiet", name: "Rue and Sam, established",
    kind: "established", status: "decided",
    participantIds: ["rue", "sam"],
  }),
  definition({
    id: "planned", name: "The lighthouse keeper's visitor",
    kind: "possible", status: "planned",
  }),
  definition({
    id: "solo", name: "One name so far",
    kind: "beginning", status: "developing",
    participantIds: ["only-one"],
  }),
  definition({
    id: "dormant", name: "Ivy and Noor",
    kind: "beginning", status: "developing",
    participantIds: ["ivy", "noor"],
  }),
  definition({
    id: "terminal", name: "Eli and Fox",
    kind: "beginning", status: "decided",
    participantIds: ["eli", "fox"],
  }),
  definition({
    id: "mismatch", name: "Gia, and Mara again",
    kind: "changing-form", status: "decided",
    participantIds: ["gia", "mara"],
  }),
  definition({
    id: "archived", name: "Ada and Ben, set aside",
    kind: "beginning", status: "discarded", archived: true,
    participantIds: ["ada", "ben"],
  }),
];

const fixtureBeats = (): RomanceBeat[] => [
  beat("ferry", "s1", {
    role: "meet", visibility: "shown", audience: "reader-and-cast",
    alignment: "mutual", presentIds: ["mara", "tom"],
    sharedThreadIds: ["ferry-crossing"],
  }),
  beat("ferry", "s2", {
    role: "shared-time", visibility: "hinted", audience: "reader",
    alignment: "mutual", presentIds: ["mara", "tom"],
    sharedThreadIds: ["kettle-ritual"], barrierIds: ["rota"],
  }),
  beat("ferry", "s3", {
    role: "closeness", visibility: "shown", audience: "reader",
    alignment: "one-sided", presentIds: ["mara"],
    participantIds: ["mara", "tom"],
    questionIds: ["stay-or-go"], openQuestionIds: ["stay-or-go"],
  }),
  beat("ferry", "s4", {
    role: "conflict", visibility: "shown", audience: "reader-and-cast",
    alignment: "differing", presentIds: ["mara", "tom"],
    barrierIds: ["rota"], openQuestionIds: ["stay-or-go"],
  }),
  beat("ferry", "s5", {
    role: "repair", visibility: "shown", audience: "cast",
    alignment: "mutual", presentIds: ["mara", "tom"],
    addressedBarrierIds: ["rota"],
  }),
  beat("ferry", "s6", {
    role: "distance", visibility: "hinted", audience: "reader",
    alignment: "uncertain", presentIds: ["tom"],
    barrierIds: ["debt"],
    openQuestionIds: ["stay-or-go", "tell-the-crew"],
  }),
  beat("ferry", "s7", {
    role: "disclosure", visibility: "shown", audience: "cast",
    alignment: "mutual", presentIds: ["mara", "tom", "sister"],
    learnerIds: ["tom", "sister"], stillUnawareIds: ["crew-lead"],
  }),
  beat("ferry", "s8", {
    role: "choice", visibility: "shown", audience: "reader-and-cast",
    alignment: "mutual", weight: 3, presentIds: ["mara", "tom"],
    agreementIds: ["sundays"], openQuestionIds: ["tell-the-crew"],
    stillUnawareIds: ["crew-lead"],
    presentBeatIds: ["present-choice"],
  }),
  beat("ferry", "s9", {
    role: "echo", visibility: "shown", audience: "reader-and-cast",
    alignment: "mutual", presentIds: ["mara", "tom"],
    sharedThreadIds: ["kettle-ritual"],
    openQuestionIds: ["tell-the-crew"],
  }),
  beat("letters", "s2", {
    role: "shared-time", visibility: "hinted", audience: "reader",
    presentIds: ["ana"], sharedThreadIds: ["postcards"],
  }),
  beat("letters", "s5", {
    role: "closeness", visibility: "hinted", audience: "reader",
    presentIds: ["bea"],
  }),
  beat("letters", "s8", {
    role: "shared-time", visibility: "ambiguous", audience: "reader",
    presentIds: ["cy"],
  }),
  beat("winter", "s3", {
    role: "reunion", visibility: "shown", audience: "cast",
    presentIds: ["jo", "kit"],
  }),
  beat("winter", "s4", {
    role: "conflict", visibility: "shown", audience: "cast",
    alignment: "differing", presentIds: ["jo", "kit"],
  }),
  beat("winter", "s5", {
    role: "parting", visibility: "shown", audience: "reader-and-cast",
    presentIds: ["jo", "kit"],
  }),
  beat("quiet", "s1", {
    role: "closeness", visibility: "shown", audience: "reader-and-cast",
    alignment: "mutual", presentIds: ["rue", "sam"],
  }),
  beat("quiet", "s2", {
    role: "choice", visibility: "shown", audience: "reader-and-cast",
    alignment: "mutual", weight: 3, presentIds: ["rue", "sam"],
  }),
  beat("quiet", "s3", {
    role: "echo", visibility: "shown", audience: "reader",
    presentIds: ["rue", "sam"],
  }),
  beat("solo", "s6", {
    role: "meet", visibility: "hinted", audience: "reader",
    presentIds: ["only-one", "stranger"],
  }),
  beat("dormant", "s1", {
    role: "meet", visibility: "shown", audience: "reader-and-cast",
    presentIds: ["ivy", "noor"],
  }),
  beat("dormant", "s2", {
    role: "shared-time", visibility: "shown", audience: "reader",
    presentIds: ["ivy", "noor"],
  }),
  beat("terminal", "s7", {
    role: "meet", visibility: "shown", audience: "reader",
    presentIds: ["eli", "fox"],
  }),
  beat("terminal", "s8", {
    role: "conflict", visibility: "shown", audience: "reader-and-cast",
    alignment: "differing", presentIds: ["eli", "fox"],
  }),
  beat("terminal", "s9", {
    role: "choice", visibility: "shown", audience: "reader-and-cast",
    alignment: "mutual", weight: 3, presentIds: ["eli", "fox"],
  }),
  beat("mismatch", "s4", {
    role: "closeness", visibility: "shown", audience: "reader",
    presentIds: ["gia", "mara"],
  }),
  beat("archived", "s2", {
    role: "meet", visibility: "shown", audience: "reader",
    presentIds: ["ada", "ben"],
  }),
  beat("archived", "s3", {
    role: "choice", visibility: "shown", audience: "reader",
    presentIds: ["ada", "ben"],
  }),
];

const analyzeFixture = () =>
  analyzeRomances(fixtureDefinitions(), fixtureBeats(), sections9());

describe("romance vocabularies", () => {
  it("defines every vocabulary entry exactly once, with lookups", () => {
    const pairs = [
      [ROMANCE_KINDS, ROMANCE_KIND_DEFS, romanceKindById],
      [ROMANCE_STATUSES, ROMANCE_STATUS_DEFS, romanceStatusById],
      [ROMANCE_SCOPES, ROMANCE_SCOPE_DEFS, romanceScopeById],
      [ROMANCE_BEAT_ROLES, ROMANCE_BEAT_ROLE_DEFS, romanceBeatRoleById],
      [ROMANCE_VISIBILITIES, ROMANCE_VISIBILITY_DEFS,
        romanceVisibilityById],
      [ROMANCE_AUDIENCES, ROMANCE_AUDIENCE_DEFS, romanceAudienceById],
      [ROMANCE_ALIGNMENTS, ROMANCE_ALIGNMENT_DEFS, romanceAlignmentById],
      [ROMANCE_DERIVED_STATES, ROMANCE_DERIVED_STATE_DEFS,
        romanceDerivedStateById],
      [ROMANCE_CHOICE_SHAPES, ROMANCE_CHOICE_SHAPE_DEFS,
        romanceChoiceShapeById],
      [ROMANCE_BALANCES, ROMANCE_BALANCE_DEFS, romanceBalanceById],
      [ROMANCE_SPACING_CLASSES, ROMANCE_SPACING_CLASS_DEFS,
        romanceSpacingClassById],
      [ROMANCE_VISIBILITY_CLASSES, ROMANCE_VISIBILITY_CLASS_DEFS,
        romanceVisibilityClassById],
      [ROMANCE_AFTERMATHS, ROMANCE_AFTERMATH_DEFS, romanceAftermathById],
    ] as const;
    for (const [vocab, defs, byId] of pairs) {
      expect(defs.map((d) => d.id)).toEqual([...vocab]);
      expect(new Set(vocab).size).toBe(vocab.length);
      for (const def of defs) {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.description.length).toBeGreaterThan(0);
        expect(byId(def.id)).toBe(def);
      }
      expect(byId("no-such-id")).toBeNull();
    }
    expect(ROMANCE_WEIGHT_DEFS.map((d) => d.weight))
      .toEqual([...ROMANCE_WEIGHTS]);
    expect(ROMANCE_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(DEFAULT_ROMANCE_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_ROMANCE_DORMANT_SECTIONS).toBe(3);
    expect(DEFAULT_ROMANCE_CHOICE_CLUSTER_SECTIONS).toBe(1);
  });

  it("keeps vocabulary neutral and exports no score", () => {
    const text = [
      ...ROMANCE_KIND_DEFS, ...ROMANCE_STATUS_DEFS,
      ...ROMANCE_BEAT_ROLE_DEFS, ...ROMANCE_ALIGNMENT_DEFS,
      ...ROMANCE_DERIVED_STATE_DEFS, ...ROMANCE_BALANCE_DEFS,
    ].map((d) => `${d.name} ${d.description}`).join(" ");
    expect(text).not.toMatch(
      /\b(husband|wife|boyfriend|girlfriend|man|woman|male|female|soulmate|meant to be)\b/i);
    for (const key of Object.keys(romanceModule)) {
      expect(key).not.toMatch(/score|grade|rating|chemistry|rank/i);
    }
  });

  it("groups beat roles as documented, boundary under choice", () => {
    expect(ROMANCE_ENCOUNTER_ROLES).toEqual(["meet", "reunion"]);
    expect(ROMANCE_CLOSENESS_ROLES).toContain("repair");
    expect(ROMANCE_DISCLOSURE_ROLES).toEqual(["disclosure"]);
    expect(ROMANCE_CONFLICT_ROLES).toEqual(["conflict"]);
    expect(ROMANCE_DISTANCE_ROLES)
      .toEqual(["distance", "separation", "parting"]);
    expect(ROMANCE_CHOICE_ROLES)
      .toEqual(["boundary", "choice", "agreement"]);
    expect(ROMANCE_DECISION_ROLES).toEqual(["choice"]);
    expect(ROMANCE_AGREEMENT_ROLES).toEqual(["agreement"]);
    expect(ROMANCE_AFTERMATH_ROLES).toEqual(["echo"]);
    expect(ROMANCE_PRESENT_LINK_ROLES).toEqual(["choice", "agreement"]);
    expect(ROMANCE_DEVELOPMENT_ROLES).toContain("disclosure");
    expect(ROMANCE_DEVELOPMENT_ROLES).not.toContain("choice");
    // The five roles the lane names are all first-class.
    for (const role of ["meet", "conflict", "closeness", "distance",
      "choice"] as const) {
      expect(ROMANCE_BEAT_ROLES).toContain(role);
    }
  });

  it("clamps weights to 1..3 or null", () => {
    expect(clampRomanceWeight(1)).toBe(1);
    expect(clampRomanceWeight(3.9)).toBe(3);
    expect(clampRomanceWeight(0)).toBeNull();
    expect(clampRomanceWeight(4)).toBeNull();
    expect(clampRomanceWeight("2")).toBeNull();
    expect(clampRomanceWeight(Number.NaN)).toBeNull();
  });
});

describe("romance definitions", () => {
  it("sanitizes with defaults, dedupes ids, and rejects junk", () => {
    expect(sanitizeRomanceDefinition(null)).toBeNull();
    expect(sanitizeRomanceDefinition({ id: "x" })).toBeNull();
    expect(sanitizeRomanceDefinition({ name: "No id" })).toBeNull();
    const def = definition({
      id: " x ", name: "  A   connection ",
      kind: "bogus" as never, status: "bogus" as never,
      participantIds: [" a ", "a", "", "b"],
      targetChoicePosition: 1.5,
    });
    expect(def.id).toBe("x");
    expect(def.name).toBe("A connection");
    expect(def.kind).toBe("unspecified");
    expect(def.status).toBe("unspecified");
    expect(def.participantIds).toEqual(["a", "b"]);
    expect(def.targetChoicePosition).toBeNull();
    expect(def.archived).toBe(false);
    expect(definition({
      id: "y", name: "Y", targetChoicePosition: 0.756,
    }).targetChoicePosition).toBe(0.76);
    const many = definition({
      id: "z", name: "Z",
      participantIds: Array.from({ length: 80 }, (_, i) => `p${i}`),
    });
    expect(many.participantIds).toHaveLength(MAX_ROMANCE_LINKS);
  });

  it("sanitizes lists with later duplicate winning, capped", () => {
    const list = sanitizeRomanceDefinitions([
      { id: "a", name: "First" }, "junk",
      { id: "b", name: "Bee" }, { id: "a", name: "Second" },
    ]);
    expect(list.map((d) => d.id)).toEqual(["b", "a"]);
    expect(list[1]?.name).toBe("Second");
    expect(sanitizeRomanceDefinitions("nope")).toEqual([]);
    const capped = sanitizeRomanceDefinitions(Array.from(
      { length: MAX_ROMANCES + 5 },
      (_, i) => ({ id: `r${i}`, name: `R${i}` })));
    expect(capped).toHaveLength(MAX_ROMANCES);
  });

  it("upserts, removes, finds, and sets status without mutating", () => {
    const base = fixtureDefinitions();
    const snapshot = JSON.stringify(base);
    const added = upsertRomanceDefinition(base,
      { id: "new", name: "New", participantIds: ["mara", "noor"] });
    expect(added.ok).toBe(true);
    expect(added.definitions).toHaveLength(base.length + 1);
    // A person declared in several records touches no other record.
    expect(romanceDefinitionById(added.definitions, "ferry")
      ?.participantIds).toEqual(["mara", "tom"]);
    const replaced = upsertRomanceDefinition(base,
      { id: "ferry", name: "Renamed" });
    expect(replaced.definitions[replaced.definitions.length - 1]?.name)
      .toBe("Renamed");
    expect(upsertRomanceDefinition(base, { id: "" }).ok).toBe(false);
    expect(removeRomanceDefinition(base, "ferry"))
      .toHaveLength(base.length - 1);
    expect(romanceDefinitionById(base, "nope")).toBeNull();
    const status = setRomanceStatus(base, "letters", "paused");
    expect(status.ok).toBe(true);
    expect(romanceDefinitionById(status.definitions, "letters")?.status)
      .toBe("paused");
    expect(setRomanceStatus(base, "letters", "bogus" as never).ok)
      .toBe(false);
    expect(setRomanceStatus(base, "nope", "paused").ok).toBe(false);
    expect(JSON.stringify(base)).toBe(snapshot);
  });

  it("reports declared fields and searches text fields", () => {
    const ferry = fixtureDefinitions()[0] as RomanceDefinition;
    const fields = romanceDeclaredFields(ferry);
    expect(fields.declared).toContain("participants");
    expect(fields.declared).toContain("barriers");
    expect(fields.declared).toContain("knowers");
    expect(fields.declared).toContain("links");
    expect(fields.missing).toContain("notes");
    expect([...fields.declared, ...fields.missing].sort())
      .toEqual([...ROMANCE_DECLARED_FIELDS].sort());
    const planned = fixtureDefinitions()
      .find((d) => d.id === "planned") as RomanceDefinition;
    expect(romanceDeclaredFields(planned).missing)
      .toContain("participants");
    expect(romanceNameKey("  Mara   AND Tom ")).toBe("mara and tom");
    expect(searchRomanceDefinitions(fixtureDefinitions(), "FERRY")
      .map((d) => d.id)).toEqual(["ferry"]);
    expect(searchRomanceDefinitions(fixtureDefinitions(), ""))
      .toHaveLength(10);
    expect(searchRomanceDefinitions(fixtureDefinitions(), "zzz"))
      .toEqual([]);
  });
});

describe("romance sections and beats", () => {
  it("sanitizes sections, first duplicate wins", () => {
    expect(sanitizeRomanceSection({ title: "No id" })).toBeNull();
    const result = sanitizeRomanceSections([
      { id: "s1", title: " One ", chapterId: "ch1", wordCount: 10.7 },
      { id: "s1", title: "Dupe" }, { title: "junk" }, "junk",
      { id: "s2", wordCount: -5 },
    ]);
    expect(result.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(result.sections[0]?.wordCount).toBe(10);
    expect(result.sections[1]?.wordCount).toBeNull();
    expect(result.duplicateIds).toEqual(["s1"]);
    expect(result.dropped).toBe(2);
    expect(sanitizeRomanceSections("nope"))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
    expect(romanceSectionsFromSections([{ id: "a" }, { id: "b" }])
      .map((s) => s.id)).toEqual(["a", "b"]);
  });

  it("sanitizes beats with fallbacks and rejects missing ids", () => {
    expect(sanitizeRomanceBeat({ romanceId: "x" })).toBeNull();
    expect(sanitizeRomanceBeat(null)).toBeNull();
    const b = beat("x", "s1", {
      role: "bogus" as never, alignment: "bogus" as never,
      weight: 9 as never, presentIds: ["a", "a", " b "],
    });
    expect(b.role).toBe("unspecified");
    expect(b.alignment).toBe("unspecified");
    expect(b.weight).toBe(2);
    expect(b.presentIds).toEqual(["a", "b"]);
  });

  it("upserts, removes, finds, filters, and prunes beats", () => {
    const beats = fixtureBeats();
    expect(romanceBeatKey("ferry", "s1", "meet"))
      .toBe("ferry\ns1\nmeet");
    expect(sanitizeRomanceBeats([
      { romanceId: "x", sectionId: "s1", role: "meet", note: "first" },
      { romanceId: "x", sectionId: "s1", role: "meet", note: "second" },
      "junk",
    ])[0]?.note).toBe("second");
    const upserted = upsertRomanceBeat(beats,
      { romanceId: "ferry", sectionId: "s1", role: "meet", weight: 1 });
    expect(upserted.ok).toBe(true);
    expect(upserted.beats).toHaveLength(beats.length);
    expect(romanceBeatFor(upserted.beats, "ferry", "s1", "meet")?.weight)
      .toBe(1);
    expect(upsertRomanceBeat(beats, { romanceId: "" }).ok).toBe(false);
    expect(removeRomanceBeat(beats, "ferry", "s1", "meet"))
      .toHaveLength(beats.length - 1);
    expect(romanceBeatsForRomance(beats, "ferry")).toHaveLength(9);
    expect(romanceBeatsForSection(beats, "s1")).toHaveLength(3);
    const pruned = pruneRomanceBeats(
      [...beats, beat("ghost", "s1"), beat("ferry", "nowhere")],
      fixtureDefinitions(), sections9());
    expect(pruned.beats).toHaveLength(beats.length);
    expect(pruned.dropped).toHaveLength(2);
  });
});

describe("romance classifiers", () => {
  const stateInput = {
    hasEncounter: false, hasCloseness: false, hasConflict: false,
    hasDistance: false, hasDisclosure: false, hasChoice: false,
    hasBeatAfterChoice: false, beatCount: 1,
  };
  it("derives state from role groups alone", () => {
    expect(deriveRomanceState({ ...stateInput, beatCount: 0 }))
      .toBe("unplaced");
    expect(deriveRomanceState({ ...stateInput, hasEncounter: true }))
      .toBe("encounter-only");
    expect(deriveRomanceState({ ...stateInput, hasDisclosure: true }))
      .toBe("encounter-only");
    expect(deriveRomanceState({ ...stateInput, hasCloseness: true }))
      .toBe("closeness-without-choice");
    expect(deriveRomanceState({ ...stateInput, hasDistance: true }))
      .toBe("conflict-or-distance");
    expect(deriveRomanceState({
      ...stateInput, hasCloseness: true, hasConflict: true,
    })).toBe("developing");
    expect(deriveRomanceState({ ...stateInput, hasChoice: true }))
      .toBe("choice-made");
    expect(deriveRomanceState({
      ...stateInput, hasChoice: true, hasBeatAfterChoice: true,
    })).toBe("choice-with-aftermath");
    expect(deriveRomanceState(stateInput)).toBe("echo-only");
  });

  it("classifies choice shape by document third, terminal last", () => {
    expect(romanceSegmentOf(0, 9)).toBe("opening");
    expect(romanceSegmentOf(4, 9)).toBe("middle");
    expect(romanceSegmentOf(8, 9)).toBe("closing");
    expect(romanceSegmentOf(0, 0)).toBe("opening");
    const shape = (choiceIndex: number | null, beatCount = 3) =>
      classifyRomanceChoiceShape({ sectionCount: 9, beatCount, choiceIndex });
    expect(shape(null, 0)).toBe("unplaced");
    expect(shape(null)).toBe("no-choice");
    expect(shape(1)).toBe("opening");
    expect(shape(4)).toBe("middle");
    expect(shape(7)).toBe("closing");
    expect(shape(8)).toBe("terminal");
  });

  it("classifies balance without ranking any side", () => {
    const balance = (c: number, f: number, d: number, beatCount = 5) =>
      classifyRomanceBalance({
        beatCount, closenessCount: c, conflictCount: f, distanceCount: d,
      });
    expect(balance(0, 0, 0, 0)).toBe("unplaced");
    expect(balance(0, 0, 0)).toBe("encounter-only");
    expect(balance(3, 1, 1)).toBe("closeness-led");
    expect(balance(1, 3, 1)).toBe("conflict-led");
    expect(balance(1, 1, 3)).toBe("distance-led");
    expect(balance(2, 2, 1)).toBe("evenly-mixed");
    expect(balance(2, 1, 1)).toBe("evenly-mixed");
  });

  it("classifies spacing by mean marked-section distance", () => {
    const spacing = (markedIndices: number[]) =>
      classifyRomanceSpacing({ markedIndices });
    expect(spacing([])).toBe("unplaced");
    expect(spacing([4])).toBe("single-beat");
    expect(spacing([0, 1, 2])).toBe("clustered");
    expect(spacing([0, 2, 3])).toBe("clustered");
    expect(spacing([1, 4, 7])).toBe("even");
    expect(spacing([0, 4, 8])).toBe("sparse");
    expect(spacing([8, 0])).toBe("sparse");
  });

  it("classifies visibility and aftermath by documented thresholds", () => {
    const vis = (s: number, h: number, w: number, beatCount = 5) =>
      classifyRomanceVisibility({
        beatCount, shownCount: s, hintedCount: h, withheldCount: w,
      });
    expect(vis(0, 0, 0, 0)).toBe("unplaced");
    expect(vis(3, 1, 1)).toBe("shown-led");
    expect(vis(1, 3, 1)).toBe("hinted-led");
    expect(vis(1, 1, 3)).toBe("withheld-led");
    expect(vis(2, 2, 1)).toBe("mixed-visibility");
    expect(vis(0, 0, 0)).toBe("mixed-visibility");
    const after = (
      choiceIndex: number | null, last: number | null,
      first: number | null = 0, beatCount = 5,
    ) => classifyRomanceAftermath({
      beatCount, choiceIndex, lastBeatIndex: last, firstBeatIndex: first,
    });
    expect(after(null, null, null, 0)).toBe("unplaced");
    expect(after(null, 4)).toBe("no-choice");
    expect(after(8, 8)).toBe("unabsorbed");
    expect(after(7, 8)).toBe("immediate");
    expect(after(2, 8)).toBe("long-tail");
    expect(after(5, 8)).toBe("gradual");
  });
});

describe("romance tracks", () => {
  it("derives the ferry track's core shape", () => {
    const ferry = romanceTrackFor(analyzeFixture(), "ferry");
    expect(ferry).not.toBeNull();
    const t = ferry as NonNullable<typeof ferry>;
    expect(t.state).toBe("choice-with-aftermath");
    expect(t.choiceShape).toBe("closing");
    expect(t.balance).toBe("closeness-led");
    expect(t.spacingClass).toBe("clustered");
    expect(t.aftermath).toBe("immediate");
    expect(t.statusMismatch).toBe(false);
    expect(t.beatCount).toBe(9);
    expect(t.sectionCount).toBe(9);
    expect(t.coverage).toBe(1);
    expect(t.encounterCount).toBe(1);
    expect(t.closenessCount).toBe(3);
    expect(t.conflictCount).toBe(1);
    expect(t.distanceCount).toBe(1);
    expect(t.choiceCount).toBe(1);
    expect(t.disclosureCount).toBe(1);
    expect(t.echoCount).toBe(1);
    expect(t.finalBeatRole).toBe("echo");
    expect(t.participantIds).toEqual(["mara", "tom"]);
    expect(t.mutualCount).toBe(6);
    expect(t.oneSidedCount).toBe(1);
    expect(t.differingCount).toBe(1);
    expect(t.uncertainCount).toBe(1);
    expect(t.choiceAlignment).toBe("mutual");
    expect(t.choiceWeight).toBe(3);
    expect(t.heaviestBeatIsChoice).toBe(true);
    expect(t.roleMix[0]?.count).toBe(1);
  });

  it("measures ferry spans, placement, and word distance", () => {
    const t = romanceTrackFor(analyzeFixture(), "ferry") as
      NonNullable<ReturnType<typeof romanceTrackFor>>;
    expect(t.firstEncounterIndex).toBe(0);
    expect(t.firstChoiceIndex).toBe(7);
    expect(t.firstChoicePosition).toBe(0.88);
    expect(t.targetChoicePosition).toBe(0.75);
    expect(t.placementDelta).toBe(0.13);
    expect(t.meetToChoiceSections).toBe(7);
    expect(t.meetToChoiceShare).toBe(0.875);
    expect(t.meetToChoiceWords).toBe(700);
    expect(t.meetToClosenessSections).toBe(1);
    expect(t.closenessToChoiceSections).toBe(6);
    expect(t.conflictToRepairSections).toBe(1);
    expect(t.distanceToReturnSections).toBe(2);
    expect(t.choiceToEchoSections).toBe(1);
    expect(t.aftermathTailSections).toBe(1);
    expect(t.beatsBeforeChoice).toBe(7);
    expect(t.beatsAfterChoice).toBe(1);
    expect(t.developmentAfterChoiceCount).toBe(0);
    expect(t.sectionsAfterChoice).toBe(1);
    // Word spans vanish rather than reweight on partial counts.
    const partial = sections9().map((s, i) =>
      i === 4 ? { ...s, wordCount: null } : s);
    const t2 = romanceTrackFor(
      analyzeRomances(fixtureDefinitions(), fixtureBeats(), partial),
      "ferry");
    expect(t2?.meetToChoiceWords).toBeNull();
    expect(t2?.meetToChoiceSections).toBe(7);
  });

  it("reports declared-versus-placed apparatus side by side", () => {
    const t = romanceTrackFor(analyzeFixture(), "ferry") as
      NonNullable<ReturnType<typeof romanceTrackFor>>;
    expect(t.placedBarrierIds).toEqual(["debt", "rota"]);
    expect(t.unplacedDeclaredBarrierIds).toEqual([]);
    expect(t.barrierPlacementShare).toBe(1);
    expect(t.addressedBarrierIds).toEqual(["rota"]);
    expect(t.unaddressedBarrierIds).toEqual(["debt"]);
    expect(t.barriers.find((b) => b.entityId === "rota")
      ?.resolutionIndex).toBe(4);
    expect(t.placedSharedThreadIds)
      .toEqual(["ferry-crossing", "kettle-ritual"]);
    expect(t.placedAgreementIds).toEqual(["sundays"]);
    expect(t.agreementPlacementShare).toBe(1);
    expect(t.answeredQuestionIds).toEqual([]);
    expect(t.unansweredQuestionIds)
      .toEqual(["stay-or-go", "tell-the-crew"]);
    const letters = romanceTrackFor(analyzeFixture(), "letters");
    expect(letters?.undeclaredPlacedSharedThreadIds).toEqual(["postcards"]);
    expect(letters?.sharedThreadPlacementShare).toBe(0);
  });

  it("reads togetherness and its spacing from present tags only", () => {
    const t = romanceTrackFor(analyzeFixture(), "ferry") as
      NonNullable<ReturnType<typeof romanceTrackFor>>;
    expect(t.togetherIndices).toEqual([0, 1, 3, 4, 6, 7, 8]);
    expect(t.togetherSectionCount).toBe(7);
    expect(t.soloSectionCount).toBe(2);
    expect(t.absentSectionCount).toBe(0);
    expect(t.togetherGaps).toEqual([1, 2, 1, 2, 1, 1]);
    expect(t.longestTogetherGap).toBe(2);
    expect(t.meanTogetherGap).toBe(1.33);
    expect(t.participantsAtChoiceIds).toEqual(["mara", "tom"]);
    expect(t.neverPresentParticipantIds).toEqual([]);
    const mara = t.participants.find((p) => p.participantId === "mara");
    const tom = t.participants.find((p) => p.participantId === "tom");
    expect(mara?.presentCount).toBe(8);
    expect(tom?.presentCount).toBe(8);
    expect(tom?.aboutWhileAbsentCount).toBe(1);
    expect(mara?.togetherSectionCount).toBe(7);
    expect(mara?.aloneSectionCount).toBe(1);
    expect(t.beatGaps).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(t.longestGap).toBe(0);
    expect(t.runs).toEqual([{ startIndex: 0, endIndex: 8, length: 9 }]);
    expect(t.returns).toEqual([]);
  });

  it("tracks who knows, who learns, and who is still unaware", () => {
    const t = romanceTrackFor(analyzeFixture(), "ferry") as
      NonNullable<ReturnType<typeof romanceTrackFor>>;
    expect(t.declaredKnowerIds).toEqual(["mara"]);
    expect(t.declaredUnawareIds).toEqual(["crew-lead", "tom"]);
    expect(t.unawareWhoLearnIds).toEqual(["tom"]);
    expect(t.unawareNeverLearnIds).toEqual(["crew-lead"]);
    expect(t.undeclaredLearnerIds).toEqual(["sister"]);
    expect(t.knowersWhoLearnIds).toEqual([]);
    expect(t.confidantsNotKnowersIds)
      .toEqual(["ghost-confidant", "sister"]);
    expect(t.absentConfidantIds).toEqual(["ghost-confidant"]);
    expect(t.unawareParticipantIds).toEqual(["tom"]);
    expect(t.knowerParticipantIds).toEqual(["mara"]);
    expect(t.stillUnawareAfterDisclosureIds).toEqual(["crew-lead"]);
    expect(t.stillUnawareAfterChoiceIds).toEqual([]);
    const tom = t.knowledge.find((k) => k.personId === "tom");
    expect(tom?.isParticipant).toBe(true);
    expect(tom?.declaredUnaware).toBe(true);
    expect(tom?.firstLearnIndex).toBe(6);
    expect(tom?.presentAtDisclosure).toBe(true);
    expect(tom?.presentAtChoice).toBe(true);
    expect(t.notes.map((n) => n.code)).toContain("participant-unaware");
    expect(t.notes.map((n) => n.code)).toContain("confidant-not-knower");
    expect(t.notes.map((n) => n.code))
      .toContain("barriers-unaddressed-at-choice");
    expect(t.notes.map((n) => n.code))
      .toContain("questions-carried-past-choice");
  });

  it("separates reader and cast knowledge, questions, present links", () => {
    const t = romanceTrackFor(analyzeFixture(), "ferry") as
      NonNullable<ReturnType<typeof romanceTrackFor>>;
    expect(t.firstReaderShownIndex).toBe(0);
    expect(t.firstCastShownIndex).toBe(0);
    expect(t.readerCastKnowledgeGap).toBe(0);
    expect(t.firstReaderHintIndex).toBe(1);
    expect(t.openAtChoiceQuestionIds).toEqual(["tell-the-crew"]);
    expect(t.questionsCarriedPastChoiceIds).toEqual(["tell-the-crew"]);
    expect(t.declaredQuestionsAbsentAtChoiceIds).toEqual(["stay-or-go"]);
    expect(t.undeclaredQuestionsAtChoiceIds).toEqual([]);
    const tell = t.questions.find((q) => q.questionId === "tell-the-crew");
    expect(tell?.openAtChoice).toBe(true);
    expect(tell?.openAfterChoice).toBe(true);
    expect(tell?.declared).toBe(true);
    expect(t.declaredPresentBeatIds).toEqual(["present-signing"]);
    expect(t.beatPresentBeatIds).toEqual(["present-choice"]);
    expect(t.presentBeatIds)
      .toEqual(["present-choice", "present-signing"]);
    expect(t.presentLinksAtChoice).toBe(1);
    expect(t.presentLinkRoleCount).toBe(1);
    expect(t.segments.map((s) => s.beatCount)).toEqual([3, 3, 3]);
    expect(t.segments[0]?.closenessCount).toBe(2);
    expect(t.segments[2]?.choiceCount).toBe(1);
  });

  it("holds a three-person, never-together, open-ended connection", () => {
    const t = romanceTrackFor(analyzeFixture(), "letters") as
      NonNullable<ReturnType<typeof romanceTrackFor>>;
    expect(t.participantCount).toBe(3);
    expect(t.state).toBe("closeness-without-choice");
    expect(t.choiceShape).toBe("no-choice");
    expect(t.balance).toBe("closeness-led");
    expect(t.spacingClass).toBe("even");
    expect(t.visibilityClass).toBe("hinted-led");
    expect(t.statusMismatch).toBe(false);
    expect(t.togetherSectionCount).toBe(0);
    expect(t.soloSectionCount).toBe(3);
    expect(t.firstReaderShownIndex).toBeNull();
    expect(t.firstReaderHintIndex).toBe(1);
    expect(t.firstCastShownIndex).toBeNull();
    expect(t.beatGaps).toEqual([3, 3]);
    expect(t.longestGap).toBe(2);
    expect(t.returns.map((r) => r.sectionIndex)).toEqual([4, 7]);
    expect(t.notes.map((n) => n.code)).toContain("never-together");
  });

  it("describes ended, early-choice, and unplaced shapes plainly", () => {
    const analysis = analyzeFixture();
    const winter = romanceTrackFor(analysis, "winter");
    expect(winter?.state).toBe("conflict-or-distance");
    expect(winter?.balance).toBe("evenly-mixed");
    expect(winter?.finalBeatRole).toBe("parting");
    expect(winter?.statusMismatch).toBe(false);
    expect(winter?.conflictToRepairSections).toBeNull();
    const quiet = romanceTrackFor(analysis, "quiet");
    expect(quiet?.state).toBe("choice-with-aftermath");
    expect(quiet?.choiceShape).toBe("opening");
    expect(quiet?.meetToChoiceSections).toBeNull();
    expect(quiet?.closenessToChoiceSections).toBe(1);
    const planned = romanceTrackFor(analysis, "planned");
    expect(planned?.state).toBe("unplaced");
    expect(planned?.choiceShape).toBe("unplaced");
    expect(planned?.beatCount).toBe(0);
    expect(planned?.notes.map((n) => n.code))
      .toContain("participants-incomplete");
    expect(planned?.notes.map((n) => n.code))
      .not.toContain("unplaced-romance");
  });

  it("notes dormant, terminal, mismatch, and discarded records", () => {
    const analysis = analyzeFixture();
    const dormant = romanceTrackFor(analysis, "dormant");
    expect(dormant?.sectionsAfterLastBeat).toBe(7);
    expect(dormant?.notes.map((n) => n.code))
      .toContain("dormant-romance");
    const terminal = romanceTrackFor(analysis, "terminal");
    expect(terminal?.choiceShape).toBe("terminal");
    expect(terminal?.aftermath).toBe("unabsorbed");
    expect(terminal?.state).toBe("choice-made");
    expect(terminal?.meetToChoiceSections).toBe(2);
    const mismatch = romanceTrackFor(analysis, "mismatch");
    expect(mismatch?.statusMismatch).toBe(true);
    expect(mismatch?.notes.map((n) => n.code))
      .toContain("status-mismatch");
    const archived = romanceTrackFor(analysis, "archived");
    expect(archived?.state).toBe("choice-made");
    expect(archived?.notes.map((n) => n.code))
      .toContain("discarded-but-decided");
    const solo = romanceTrackFor(analysis, "solo");
    expect(solo?.state).toBe("encounter-only");
    expect(solo?.notes.map((n) => n.code))
      .toContain("participants-incomplete");
    expect(romanceTrackFor(analysis, "nope")).toBeNull();
  });

  it("infers nothing from role or evidence text alone", () => {
    const defs = [definition({
      id: "x", name: "X", participantIds: ["a", "b"],
    })];
    const beats = [beat("x", "s1", {
      role: "closeness", visibility: "shown", audience: "reader",
      evidence: "a and b are clearly in love and everyone knows",
      note: "a tells b everything",
    })];
    const t = romanceTrackFor(
      analyzeRomances(defs, beats, sections9()), "x");
    expect(t?.togetherSectionCount).toBe(0);
    expect(t?.absentSectionCount).toBe(1);
    expect(t?.neverPresentParticipantIds).toEqual(["a", "b"]);
    expect(t?.knowledge.every((k) => k.learnCount === 0)).toBe(true);
    expect(t?.declaredKnowerIds).toEqual([]);
    // A hinted beat is never upgraded to reader knowledge.
    const hinted = analyzeRomances(defs, [beat("x", "s1", {
      role: "disclosure", visibility: "hinted", audience: "reader",
    })], sections9());
    expect(romanceTrackFor(hinted, "x")?.firstReaderShownIndex).toBeNull();
    expect(romanceTrackFor(hinted, "x")?.firstReaderHintIndex).toBe(0);
  });
});

describe("romance portfolio", () => {
  it("analyzes the fixture portfolio with mixes and id lists", () => {
    const a = analyzeFixture();
    expect(a.romanceCount).toBe(10);
    expect(a.activeRomanceCount).toBe(9);
    expect(a.archivedRomanceCount).toBe(1);
    expect(a.sectionCount).toBe(9);
    expect(a.beatCount).toBe(27);
    expect(a.danglingBeatCount).toBe(0);
    expect(a.taggedSectionCount).toBe(9);
    expect(a.coverage).toBe(1);
    expect(a.decidedRomanceIds)
      .toEqual(["archived", "ferry", "quiet", "terminal"]);
    expect(a.undecidedRomanceIds).toContain("letters");
    expect(a.declaredOpenEndedRomanceIds).toEqual(["letters"]);
    expect(a.declaredEndedRomanceIds).toEqual(["winter"]);
    expect(a.terminalRomanceIds).toEqual(["terminal"]);
    expect(a.unabsorbedRomanceIds).toEqual(["archived", "terminal"]);
    expect(a.neverTogetherRomanceIds).toContain("letters");
    expect(a.conflictWithoutRepairRomanceIds)
      .toEqual(["terminal", "winter"]);
    expect(a.repairRomanceIds).toEqual(["ferry"]);
    expect(a.firstChoiceIndex).toBe(1);
    expect(a.lastChoiceIndex).toBe(8);
    expect(a.kindMix.find((m) => m.id === "beginning")?.count).toBe(5);
    expect(a.stateMix.find((m) => m.id === "choice-with-aftermath")
      ?.count).toBe(2);
    expect(a.roleMix.reduce((sum, m) => sum + m.count, 0)).toBe(27);
    expect(a.alignmentMix.find((m) => m.id === "mutual")?.count)
      .toBeGreaterThan(0);
  });

  it("counts dangling and duplicate beats instead of placing them", () => {
    const a = analyzeRomances(fixtureDefinitions(), [
      ...fixtureBeats(),
      beat("ghost", "s1", { role: "meet" }),
      beat("ferry", "nowhere", { role: "meet" }),
      beat("ferry", "s1", { role: "meet" }),
    ], sections9());
    expect(a.danglingBeatCount).toBe(3);
    expect(a.beatCount).toBe(27);
    expect(a.notes.some((n) => n.code === "dangling-beats" &&
      n.severity === "warn")).toBe(true);
  });

  it("spaces first encounters, closeness, and choices comparably", () => {
    const a = analyzeFixture();
    expect(a.encounterSpacing.indices).toEqual([0, 0, 1, 2, 5, 6]);
    expect(a.encounterSpacing.gaps).toEqual([0, 1, 1, 3, 1]);
    expect(a.closenessSpacing.indices).toEqual([0, 1, 1, 1, 3]);
    expect(a.closenessSpacing.medianGap).toBe(0.5);
    expect(a.choiceSpacing.indices).toEqual([1, 2, 7, 8]);
    expect(a.choiceSpacing.gaps).toEqual([1, 5, 1]);
    expect(a.choiceSpacing.medianGap).toBe(1);
    expect(a.choiceSpacing.longestFreeRun).toBe(4);
    expect(a.choiceSpacing.sectionsBeforeFirst).toBe(1);
    expect(a.choiceSpacing.sectionsAfterLast).toBe(0);
    expect(a.choiceSpacing.clusteredPairs).toEqual([
      { romanceAId: "quiet", romanceBId: "archived", gap: 1 },
      { romanceAId: "ferry", romanceBId: "terminal", gap: 1 },
    ]);
    expect(a.spanStats.spans).toEqual([1, 2, 7]);
    expect(a.spanStats.medianSpan).toBe(2);
    expect(a.spanStats.meanSpan).toBe(3.33);
    // A wider cluster threshold is the caller's to set.
    const wide = analyzeRomances(
      fixtureDefinitions(), fixtureBeats(), sections9(),
      { choiceClusterSections: 5 });
    expect(wide.choiceSpacing.clusteredPairs.length)
      .toBeGreaterThan(a.choiceSpacing.clusteredPairs.length);
  });

  it("profiles sections and segment totals", () => {
    const a = analyzeFixture();
    expect(a.sectionProfiles).toHaveLength(9);
    const s1 = a.sectionProfiles[0];
    expect(s1?.romanceIds).toEqual(["dormant", "ferry", "quiet"]);
    expect(s1?.encounterRomanceIds).toEqual(["dormant", "ferry"]);
    expect(s1?.closenessRomanceIds).toEqual(["quiet"]);
    const s8 = a.sectionProfiles[7];
    expect(s8?.choiceRomanceIds).toEqual(["ferry"]);
    expect(a.segmentTotals.map((s) => s.segment))
      .toEqual(["opening", "middle", "closing"]);
    expect(a.segmentTotals.reduce((sum, s) => sum + s.beatCount, 0))
      .toBe(27);
    expect(a.segmentTotals[2]?.choiceCount).toBe(2);
  });

  it("co-occurs connections and records shared participants", () => {
    const a = analyzeFixture();
    const pair = a.cooccurrence.find((c) =>
      (c.romanceAId === "ferry" && c.romanceBId === "mismatch") ||
      (c.romanceAId === "mismatch" && c.romanceBId === "ferry"));
    expect(pair?.sharedSectionIds).toEqual(["s4"]);
    expect(pair?.sharedParticipantIds).toEqual(["mara"]);
    expect(pair?.jaccard).toBeGreaterThan(0);
    for (const entry of a.cooccurrence) {
      expect(entry.sharedCount).toBe(entry.sharedSectionIds.length);
      expect(["identical", "subset", "superset", "overlap"])
        .toContain(entry.relation);
    }
  });

  it("concentrates beats by entropy, empty portfolio included", () => {
    const a = analyzeFixture();
    expect(a.concentration.topRomanceId).toBe("ferry");
    expect(a.concentration.topShare).toBe(0.3333);
    expect(a.concentration.beatenRomanceCount).toBe(9);
    expect(a.concentration.effectiveRomanceCount).toBeGreaterThan(1);
    expect(romanceConcentration([])).toEqual({
      entropy: 0, effectiveRomanceCount: 0, topRomanceId: null,
      topShare: 0, beatenRomanceCount: 0,
    });
    const empty = analyzeRomances([], [], []);
    expect(empty.romanceCount).toBe(0);
    expect(empty.coverage).toBe(0);
    expect(empty.choiceSpacing.longestFreeRun).toBe(0);
    expect(empty.firstChoiceIndex).toBeNull();
  });

  it("groups by kind, status, scope, chapter, and section kind", () => {
    const defs = fixtureDefinitions();
    const beats = fixtureBeats();
    const sections = sections9();
    const byKind = romanceGroupProfiles(defs, beats, sections, "kind");
    expect(byKind.find((g) => g.key === "beginning")?.romanceCount)
      .toBe(5);
    expect(byKind.find((g) => g.key === "past")?.endedCount).toBe(1);
    const byStatus = romanceGroupProfiles(defs, beats, sections, "status");
    expect(byStatus.find((g) => g.key === "decided")?.romanceCount)
      .toBe(4);
    expect(byStatus.find((g) => g.key === "open-ended")
      ?.openEndedCount).toBe(1);
    const byScope = romanceGroupProfiles(defs, beats, sections, "scope");
    expect(byScope.reduce((sum, g) => sum + g.romanceCount, 0)).toBe(10);
    const byChapter = romanceGroupProfiles(defs, beats, sections, "chapter");
    expect(byChapter.map((g) => g.key).sort())
      .toEqual(["ch1", "ch2", "ch3"]);
    expect(byChapter.reduce((sum, g) => sum + g.beatCount, 0)).toBe(27);
    const byKindOfSection = romanceGroupProfiles(
      defs, beats, sections, "sectionKind");
    expect(byKindOfSection.find((g) => g.key === "verse")?.sectionCount)
      .toBe(1);
  });

  it("builds a report headline from the analysis", () => {
    const report = buildRomanceDepthReport({
      definitions: fixtureDefinitions(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline.romanceCount).toBe(10);
    expect(report.headline.decidedCount).toBe(4);
    expect(report.headline.declaredOpenEndedCount).toBe(1);
    expect(report.headline.declaredEndedCount).toBe(1);
    expect(report.headline.terminalCount).toBe(1);
    expect(report.headline.medianMeetToChoiceSpan).toBe(2);
    expect(report.headline.medianChoiceGap).toBe(1);
    expect(report.headline.longestChoiceFreeRun).toBe(4);
    expect(report.headline.topRomanceId).toBe("ferry");
    expect(report.byKind.length).toBeGreaterThan(0);
    expect(report.byStatus.length).toBeGreaterThan(0);
    expect(report.byChapter).toHaveLength(3);
    expect(report.notes).toBe(report.analysis.notes);
  });

  it("compares snapshots without treating either as standard", () => {
    const before = analyzeFixture();
    const afterDefs = [
      ...fixtureDefinitions().filter((d) => d.id !== "solo"),
      definition({
        id: "fresh", name: "Fresh", participantIds: ["p", "q"],
      }),
    ];
    const afterBeats = [
      ...fixtureBeats().filter((b) => b.romanceId !== "solo"),
      beat("letters", "s9", {
        role: "choice", visibility: "shown", audience: "reader",
        presentIds: ["ana", "bea", "cy"],
      }),
      beat("fresh", "s1", { role: "meet", presentIds: ["p", "q"] }),
    ];
    const after = analyzeRomances(afterDefs, afterBeats, sections9());
    const comparison = compareRomanceAnalyses(before, after);
    expect(comparison.addedRomanceIds).toEqual(["fresh"]);
    expect(comparison.removedRomanceIds).toEqual(["solo"]);
    const letters = comparison.deltas
      .find((d) => d.romanceId === "letters");
    expect(letters?.beatCountDelta).toBe(1);
    expect(letters?.stateBefore).toBe("closeness-without-choice");
    expect(letters?.stateAfter).toBe("choice-made");
    expect(letters?.stateChanged).toBe(true);
    expect(letters?.firstChoiceBefore).toBeNull();
    expect(letters?.firstChoiceAfter).toBe(8);
    expect(letters?.togetherSectionsBefore).toBe(0);
    expect(letters?.togetherSectionsAfter).toBe(1);
    expect(comparison.decidedCountAfter)
      .toBe(comparison.decidedCountBefore + 1);
  });

  it("is pure and deterministic", () => {
    const defs = fixtureDefinitions();
    const beats = fixtureBeats();
    const sections = sections9();
    const snapshot = JSON.stringify({ defs, beats, sections });
    const first = analyzeRomances(defs, beats, sections);
    const second = analyzeRomances(defs, beats, sections);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(JSON.stringify({ defs, beats, sections })).toBe(snapshot);
  });

  it("honours caller thresholds for returns and dormancy", () => {
    const defs = [definition({
      id: "x", name: "X", status: "developing",
      participantIds: ["a", "b"],
    })];
    const beats = [
      beat("x", "s1", { role: "meet", presentIds: ["a", "b"] }),
      beat("x", "s4", { role: "closeness", presentIds: ["a", "b"] }),
    ];
    const relaxed = romanceTrackFor(
      analyzeRomances(defs, beats, sections9(),
        { returnAbsentSections: 5, dormantSections: 99 }), "x");
    expect(relaxed?.returns).toEqual([]);
    expect(relaxed?.notes.map((n) => n.code))
      .not.toContain("dormant-romance");
    const strict = romanceTrackFor(
      analyzeRomances(defs, beats, sections9()), "x");
    expect(strict?.returns).toEqual([
      { sectionIndex: 3, sectionId: "s4", absentSections: 2 },
    ]);
    expect(strict?.notes.map((n) => n.code)).toContain("dormant-romance");
    expect(strict?.spacingClass).toBe("even");
    expect(strict?.weightDirection).toBe("flat");
  });
});
