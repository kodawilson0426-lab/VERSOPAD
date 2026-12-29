// Euphemism depth analyzer tests (wave 27, lane 2).
// Fixtures are hand-computed: signal occurrences from the authored
// catalog (softened, plain, and hardened alike), candidate instances
// from the movements standing in a line, domains and directness
// bands from each signal's authored placement, and declared
// instances read at their stated wording. The descriptive rule is
// asserted mechanically: no graded keys and no fault language
// anywhere in the analysis or its Markdown rendering.
import { describe, expect, it } from "vitest";
import {
  EUPHEMISM_BANDS,
  EUPHEMISM_DEPTH_FEATURES,
  EUPHEMISM_DEPTH_FEATURE_IDS,
  EUPHEMISM_DIRECTNESS_BANDS,
  EUPHEMISM_DOMAINS,
  EUPHEMISM_DOMAIN_IDS,
  EUPHEMISM_KINDS,
  EUPHEMISM_KIND_IDS,
  EUPHEMISM_SHAPES,
  EUPHEMISM_SHAPE_IDS,
  EUPHEMISM_SIGNALS,
  EUPHEMISM_SIGNAL_IDS,
  analyzeDeclaredEuphemisms,
  analyzeEuphemismDepth,
  analyzeEuphemismDirectness,
  analyzeEuphemismDomains,
  analyzeEuphemismFraming,
  analyzeEuphemismInstances,
  analyzeEuphemismInventory,
  analyzeEuphemismShapes,
  analyzeEuphemismSystem,
  catalogEuphemismForWord,
  euphemismIdForName,
  euphemismWordBases,
  euphemismWordsMeet,
  getEuphemismBand,
  getEuphemismDepthFeature,
  getEuphemismDomain,
  getEuphemismKind,
  getEuphemismShape,
  getEuphemismSignal,
  normalizeEuphemismWord,
  normalizeEuphemismWords,
  renderEuphemismDepthMarkdown,
  type EuphemismDepthInput,
} from "../src/engine/euphemismDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: EuphemismDepthInput = {
  lines: [
    { text: "grandmother passed away in the spring", section: "Verse", voice: "A" },
    { text: "they let him go on Friday, between jobs now", section: "Verse", voice: "A" },
    { text: "to put it gently, she is expecting", section: "Verse", voice: "A" },
    { text: "to be blunt, he is broke and dirt poor", section: "Hook", voice: "B" },
    { text: "he croaked, six feet under", section: "Hook", voice: "B" },
    { text: "she died in winter, plain as that", section: "Hook", voice: "B" },
    { text: "the situation at the correctional facility", section: "Verse", voice: "A" },
    { text: "money is tight, we make ends meet", section: "Verse", voice: "A" },
    { text: "a heated exchange, then a brawl", section: "Hook", voice: "B" },
    { text: "not dead yet, she laughed", section: "Hook", voice: "B" },
    { text: '"passed away" the notice said', section: "Verse", voice: "A" },
    { text: "he was fired, canned, given the boot", section: "Hook", voice: "B" },
  ],
  declaredInstances: [
    {
      name: "grandmother's passing",
      forms: ["passed away"],
      counterpartForms: ["died"],
      subject: "grandmother",
      movement: "softening",
      domain: "death",
    },
    {
      name: "farm wording",
      forms: ["gone to the farm"],
      counterpartForms: ["croaked"],
    },
    { name: "quiet dismissal", forms: ["let him go"], movement: "softening" },
  ],
};

describe("catalog", () => {
  it("carries unique signals with readings and counter-readings", () => {
    expect(new Set(EUPHEMISM_SIGNAL_IDS).size).toBe(EUPHEMISM_SIGNALS.length);
    expect(EUPHEMISM_SIGNALS.length).toBeGreaterThan(100);
    for (const signal of EUPHEMISM_SIGNALS) {
      expect(EUPHEMISM_KIND_IDS).toContain(signal.kind);
      expect(EUPHEMISM_DOMAIN_IDS).toContain(signal.domain);
      expect(["softening", "hardening", "direct", "either"]).toContain(
        signal.movement,
      );
      if (signal.kind === "framing") {
        expect(signal.band).toBeNull();
      } else {
        expect(EUPHEMISM_DIRECTNESS_BANDS).toContain(signal.band);
      }
      expect(signal.forms.length).toBeGreaterThan(0);
      expect(signal.reading.trim().length).toBeGreaterThan(0);
      expect(signal.counterReading.trim().length).toBeGreaterThan(0);
      expect(signal.provenance.licenseLane).toBe("original");
    }
    for (const kindId of EUPHEMISM_KIND_IDS) {
      expect(EUPHEMISM_SIGNALS.some((signal) => signal.kind === kindId)).toBe(
        true,
      );
    }
    for (const domainId of EUPHEMISM_DOMAIN_IDS) {
      expect(
        EUPHEMISM_SIGNALS.some((signal) => signal.domain === domainId),
      ).toBe(true);
    }
    for (const bandId of EUPHEMISM_DIRECTNESS_BANDS) {
      expect(EUPHEMISM_SIGNALS.some((signal) => signal.band === bandId)).toBe(
        true,
      );
    }
  });

  it("reads softening, direct naming, and hardening in every grounded domain", () => {
    for (const domainId of EUPHEMISM_DOMAIN_IDS) {
      if (domainId === "general") continue;
      const inDomain = EUPHEMISM_SIGNALS.filter(
        (signal) => signal.domain === domainId,
      );
      const movements = new Set(inDomain.map((signal) => signal.movement));
      expect(movements.has("softening")).toBe(true);
      expect(movements.has("hardening")).toBe(true);
    }
  });

  it("names features, kinds, domains, bands, and shapes with stated rules", () => {
    expect(EUPHEMISM_DEPTH_FEATURE_IDS).toEqual(
      EUPHEMISM_DEPTH_FEATURES.map((f) => f.id),
    );
    expect(EUPHEMISM_DEPTH_FEATURES).toHaveLength(7);
    for (const feature of EUPHEMISM_DEPTH_FEATURES) {
      expect(feature.tradition.trim().length).toBeGreaterThan(0);
      expect(feature.definition.trim().length).toBeGreaterThan(0);
      expect(feature.detection.trim().length).toBeGreaterThan(0);
      expect(feature.limits.trim().length).toBeGreaterThan(0);
      expect(feature.example.trim().length).toBeGreaterThan(0);
    }
    expect(getEuphemismDepthFeature("directness-spectrum")?.name).toBe(
      "Directness spectrum",
    );
    expect(getEuphemismDepthFeature("nope")).toBeNull();
    expect(getEuphemismKind("softened-naming")?.movement).toBe("softening");
    expect(getEuphemismKind("hardened-naming")?.movement).toBe("hardening");
    expect(getEuphemismKind("framing")?.band).toBeNull();
    expect(getEuphemismKind("nope")).toBeNull();
    expect(EUPHEMISM_KINDS).toHaveLength(10);
    expect(EUPHEMISM_DOMAINS).toHaveLength(10);
    expect(getEuphemismDomain("death")?.name).toBe("Death");
    expect(getEuphemismDomain("nope")).toBeNull();
    expect(EUPHEMISM_BANDS).toHaveLength(6);
    expect(getEuphemismBand("plain")?.name).toBe("Plain");
    expect(getEuphemismBand("nope")).toBeNull();
    expect(EUPHEMISM_SHAPE_IDS).toEqual(EUPHEMISM_SHAPES.map((s) => s.id));
    for (const shape of EUPHEMISM_SHAPES) {
      expect(shape.definition.trim().length).toBeGreaterThan(0);
      expect(shape.tradition.trim().length).toBeGreaterThan(0);
    }
    expect(getEuphemismShape("no-catalogued-signal")?.name).toBe(
      "No catalogued signal",
    );
    expect(getEuphemismShape("nope")).toBeNull();
    expect(getEuphemismSignal("passed-away")?.domain).toBe("death");
    expect(getEuphemismSignal("nope")).toBeNull();
  });

  it("normalizes words and gathers inflections without derived kin", () => {
    expect(normalizeEuphemismWord("  Grandmother's ")).toBe("grandmother");
    expect(normalizeEuphemismWords("Passed away, in spring!")).toEqual([
      "passed",
      "away",
      "in",
      "spring",
    ]);
    expect(euphemismIdForName("Gone to the Farm")).toBe("gone-to-the-farm");
    expect(euphemismWordBases("facilities")).toContain("facility");
    expect(euphemismWordsMeet("facilities", "facility")).toBe(true);
    expect(euphemismWordsMeet("passed", "passing")).toBe(true);
    expect(euphemismWordsMeet("old", "older")).toBe(false);
    expect(euphemismWordsMeet("honest", "honestly")).toBe(false);
    expect(euphemismWordsMeet("", "dead")).toBe(false);
    expect(catalogEuphemismForWord("croaked")?.id).toBe("croaked");
    expect(catalogEuphemismForWord("died")?.movement).toBe("direct");
    expect(catalogEuphemismForWord("banana")).toBeNull();
    expect(catalogEuphemismForWord("")).toBeNull();
  });
});

describe("inventory and instances", () => {
  it("counts the fixture's standings by movement and band", () => {
    const inventory = analyzeEuphemismInventory(FIXTURE);
    expect(inventory.lineCount).toBe(12);
    expect(inventory.occurrenceCount).toBe(22);
    expect(inventory.negatedCount).toBe(1);
    expect(inventory.quotedCount).toBe(1);
    expect(inventory.movementCounts).toEqual({
      softening: 11,
      hardening: 7,
      direct: 3,
      either: 0,
    });
    expect(inventory.bandCounts).toEqual({
      circumlocutory: 1,
      indirect: 2,
      softened: 7,
      plain: 1,
      blunt: 2,
      hardened: 6,
    });
    const passed = inventory.signals.find((s) => s.signalId === "passed-away");
    expect(passed?.occurrenceCount).toBe(2);
    expect(passed?.firstWrittenIndex).toBe(0);
    expect(passed?.lastWrittenIndex).toBe(10);
    expect(passed?.quotedCount).toBe(1);
    expect(passed?.counterReading.trim().length).toBeGreaterThan(0);
  });

  it("shapes each fixture line from its movements", () => {
    const result = analyzeEuphemismInstances(FIXTURE);
    expect(result.instanceCount).toBe(12);
    expect(result.instances.map((instance) => instance.shape)).toEqual([
      "softened",
      "softened",
      "framed-softening",
      "mixed-movement",
      "hardened",
      "direct",
      "softened",
      "softened",
      "mixed-movement",
      "negated-wording",
      "softened",
      "mixed-movement",
    ]);
    expect(result.softenedCount).toBe(5);
    expect(result.hardenedCount).toBe(1);
    expect(result.directCount).toBe(1);
    expect(result.mixedMovementCount).toBe(3);
    expect(result.framedCount).toBe(1);
    expect(result.negatedOnlyCount).toBe(1);
    for (const instance of result.instances) {
      expect(instance.evidence.trim().length).toBeGreaterThan(0);
      expect(instance.counterReadings.length).toBeGreaterThan(0);
    }
  });

  it("lets the longer wording stand where signals overlap", () => {
    const inventory = analyzeEuphemismInventory([
      "the final resting place by the wall",
      "she passed away at dawn",
    ]);
    expect(inventory.occurrenceCount).toBe(2);
    expect(inventory.signals.map((s) => s.signalId).sort()).toEqual([
      "passed-away",
      "resting-place",
    ]);
    const resting = inventory.signals.find(
      (s) => s.signalId === "resting-place",
    );
    expect(resting?.occurrences[0].displayForm).toBe("final resting place");
    expect(resting?.occurrences[0].spanWords).toBe(3);
  });

  it("reads negation, quotation, emphasis, and cues as observable marks", () => {
    const inventory = analyzeEuphemismInventory([
      "not dead yet!",
      'she said "croaked" and laughed',
      "he *died* in the telling...",
      "is she expecting?",
    ]);
    const byId = new Map(inventory.signals.map((s) => [s.signalId, s]));
    expect(byId.get("dead")?.negatedCount).toBe(1);
    expect(byId.get("dead")?.occurrences[0].cues).toContain("exclamation");
    expect(byId.get("croaked")?.quotedCount).toBe(1);
    expect(byId.get("died")?.emphasisedCount).toBe(1);
    expect(byId.get("died")?.occurrences[0].cues).toContain("ellipsis");
    expect(byId.get("expecting")?.occurrences[0].cues).toContain("question");
    // A signal whose own wording opens with a negation is not
    // negated by that wording.
    const own = analyzeEuphemismInventory(["she is no longer with us"]);
    expect(own.negatedCount).toBe(0);
    expect(own.movementCounts.softening).toBe(1);
  });

  it("accepts a text block, a bare line list, and empty input", () => {
    const fromText = analyzeEuphemismDepth("she passed away\n\nhe croaked");
    expect(fromText.inventory.lineCount).toBe(2);
    expect(fromText.inventory.occurrenceCount).toBe(2);
    expect(fromText.system.stanzaCounts).toEqual([
      { label: "stanza 0", count: 1 },
      { label: "stanza 1", count: 1 },
    ]);
    const empty = analyzeEuphemismDepth([]);
    expect(empty.inventory.occurrenceCount).toBe(0);
    expect(empty.instances.instanceCount).toBe(0);
    expect(empty.summary[0]).toContain("No written lines");
    expect(empty.shapes.matchedShapeIds).toEqual([]);
  });

  it("adds writer signals and removes excluded ones", () => {
    const input: EuphemismDepthInput = {
      lines: ["the dog went to the farm in June", "the facilities were new"],
      additionalSignals: [
        {
          name: "gone to the farm",
          kind: "softened-naming",
          domain: "death",
          forms: ["went to the farm", "gone to the farm"],
          reading: "Death named as a trip to the farm.",
          counterReading: "The dog may have gone to an actual farm.",
        },
      ],
      excludedSignals: ["facilities"],
    };
    const inventory = analyzeEuphemismInventory(input);
    expect(inventory.writerAddedSignalCount).toBe(1);
    expect(inventory.signals.map((s) => s.signalId)).toEqual([
      "gone-to-the-farm",
    ]);
    expect(inventory.signals[0].origin).toBe("writer-added");
    expect(inventory.signals[0].band).toBe("softened");
    // Exclusion by wording works as well as by id.
    const byWording = analyzeEuphemismInventory({
      lines: ["she passed away"],
      excludedSignals: ["passed away"],
    });
    expect(byWording.occurrenceCount).toBe(0);
  });

  it("counts writer-added signals beyond the cap and names them", () => {
    const additionalSignals = Array.from({ length: 70 }, (_, i) => ({
      name: `signal ${i}`,
      kind: "softened-naming" as const,
      forms: [`wording${i}`],
    }));
    const inventory = analyzeEuphemismInventory({
      lines: ["a plain line"],
      additionalSignals,
    });
    expect(inventory.writerAddedSignalCount).toBe(64);
    expect(inventory.notes.join(" ")).toContain("6 writer-added signals");
  });
});

describe("domains and directness", () => {
  it("divides the fixture among domains with meetings and absences", () => {
    const domains = analyzeEuphemismDomains(FIXTURE);
    const byDomain = new Map(domains.rows.map((row) => [row.domain, row]));
    expect(byDomain.get("death")?.occurrenceCount).toBe(6);
    expect(byDomain.get("work")?.occurrenceCount).toBe(5);
    expect(byDomain.get("money")?.occurrenceCount).toBe(4);
    expect(byDomain.get("general")?.occurrenceCount).toBe(3);
    expect(byDomain.get("conflict")?.occurrenceCount).toBe(2);
    expect(byDomain.get("body")?.occurrenceCount).toBe(1);
    expect(byDomain.get("law")?.occurrenceCount).toBe(1);
    expect(domains.presentDomainCount).toBe(7);
    expect(domains.absentDomains).toEqual([
      "health",
      "family-and-home",
      "age-and-stage",
    ]);
    expect(byDomain.get("death")?.movementCounts).toEqual({
      softening: 2,
      hardening: 2,
      direct: 1,
      either: 0,
    });
    expect(byDomain.get("death")?.voices).toEqual(["A", "B"]);
    const meeting = domains.meetings.find(
      (row) => row.domains.join("|") === "law|general",
    );
    expect(meeting?.writtenIndices).toEqual([6]);
  });

  it("counts bands and their succession without averaging them", () => {
    const directness = analyzeEuphemismDirectness(FIXTURE);
    expect(directness.bandedOccurrenceCount).toBe(19);
    expect(directness.unbandedOccurrenceCount).toBe(2);
    expect(directness.presentBandCount).toBe(6);
    expect(directness.presentBands).toEqual([...EUPHEMISM_DIRECTNESS_BANDS]);
    expect(directness.absentBands).toEqual([]);
    expect(directness.transitionCount).toBe(18);
    expect(directness.sameBandTransitionCount).toBe(7);
    expect(directness.towardHardenedCount).toBe(7);
    expect(directness.towardCircumlocutoryCount).toBe(4);
    const softenedRow = directness.rows.find((row) => row.band === "softened");
    expect(softenedRow?.occurrenceCount).toBe(7);
    expect(softenedRow?.counterReading.trim().length).toBeGreaterThan(0);
    const meeting = directness.meetings.find(
      (row) => row.bands.join("|") === "blunt|hardened",
    );
    expect(meeting?.writtenIndices).toEqual([3, 11]);
    const deathRow = directness.domainRows.find(
      (row) => row.domain === "death",
    );
    expect(deathRow?.bandedOccurrenceCount).toBe(5);
    expect(directness.thirds.map((row) => row.lineCount)).toEqual([4, 4, 4]);
    expect(
      directness.thirdBandCounts.reduce(
        (sum, row) =>
          sum +
          Object.values(row.bandCounts).reduce((a, b) => a + b, 0),
        0,
      ),
    ).toBe(19);
  });

  it("keeps framing out of the spectrum while counting it beside it", () => {
    const directness = analyzeEuphemismDirectness([
      "to be blunt, as they say",
      "she died",
    ]);
    expect(directness.bandedOccurrenceCount).toBe(1);
    expect(directness.unbandedOccurrenceCount).toBe(2);
    expect(directness.presentBands).toEqual(["plain"]);
    expect(directness.movementCounts).toEqual({
      softening: 0,
      hardening: 1,
      direct: 1,
      either: 1,
    });
  });
});

describe("framing and voice", () => {
  it("reads framing beside the naming inside the stated window", () => {
    const framing = analyzeEuphemismFraming(FIXTURE);
    expect(framing.framingCount).toBe(2);
    expect(framing.framingMovementCounts).toEqual({
      softening: 1,
      hardening: 1,
      direct: 0,
      either: 0,
    });
    expect(framing.accompaniedCount).toBe(2);
    const gentle = framing.standings.find(
      (standing) => standing.signalId === "to-put-it-gently",
    );
    expect(gentle?.nearbySignalIds).toContain("expecting");
    // The default window reaches one written line either side, so
    // the neighbouring lines' movements stand in the reading too.
    expect(gentle?.nearbyMovements).toEqual([
      "softening",
      "direct",
      "hardening",
    ]);
    expect(gentle?.nearbyWrittenIndices).toEqual([1, 2, 3]);
    // A narrower window leaves a neighbouring line's naming out.
    const narrow = analyzeEuphemismFraming({
      lines: ["to put it gently", "she is expecting"],
      lineWindow: 0,
    });
    expect(narrow.unaccompaniedCount).toBe(1);
    const wide = analyzeEuphemismFraming({
      lines: ["to put it gently", "she is expecting"],
      lineWindow: 1,
    });
    expect(wide.accompaniedCount).toBe(1);
  });

  it("profiles voices and sections without guessing labels", () => {
    const framing = analyzeEuphemismFraming(FIXTURE);
    const voiceA = framing.voices.find((voice) => voice.label === "A");
    const voiceB = framing.voices.find((voice) => voice.label === "B");
    expect(voiceA?.movementCounts.softening).toBe(10);
    expect(voiceA?.movementCounts.hardening).toBe(0);
    expect(voiceB?.movementCounts.hardening).toBe(7);
    expect(voiceB?.movementCounts.softening).toBe(1);
    expect(framing.sections.map((section) => section.label).sort()).toEqual([
      "Hook",
      "Verse",
    ]);
    expect(framing.unlabelledLineCount).toBe(0);
    const unlabelled = analyzeEuphemismFraming(["she passed away"]);
    expect(unlabelled.voices).toEqual([]);
    expect(unlabelled.unlabelledLineCount).toBe(1);
  });

  it("names subject proximity by stated rules", () => {
    const framing = analyzeEuphemismFraming([
      "I passed away in the story I tell",
      "you croaked in the joke",
      "she died in winter",
      "we buried Mabel, passed away in spring",
      "passed away",
    ]);
    const counts = new Map(
      framing.subjectCounts.map((row) => [row.label, row.count]),
    );
    expect(counts.get("self")).toBe(1);
    expect(counts.get("addressed")).toBe(1);
    expect(counts.get("third-person")).toBe(1);
    expect(counts.get("named-candidate")).toBe(1);
    expect(counts.get("none-nearby")).toBe(1);
  });

  it("reads a frame leaning against its naming as mixed movement", () => {
    const result = analyzeEuphemismInstances([
      "to put it gently, he croaked",
      "to be blunt, she passed away",
      "in plain terms, he was fired",
      "as they say",
    ]);
    expect(result.instances.map((instance) => instance.shape)).toEqual([
      "mixed-movement",
      "mixed-movement",
      "framed-direct",
      "framing-only",
    ]);
  });
});

describe("declared instances", () => {
  it("reads declarations against the page with counterparts and subjects", () => {
    const declared = analyzeDeclaredEuphemisms(FIXTURE);
    expect(declared.declaredCount).toBe(3);
    expect(declared.presentCount).toBe(2);
    expect(declared.absentCount).toBe(1);
    const passing = declared.readings[0];
    expect(passing.status).toBe("present");
    expect(passing.writtenIndices).toEqual([0, 10]);
    expect(passing.standingCount).toBe(2);
    expect(passing.counterpartStatus).toBe("present");
    expect(passing.counterpartWrittenIndices).toEqual([5]);
    expect(passing.subjectStatus).toBe("nearby");
    expect(passing.statedMovement).toBe("softening");
    expect(passing.statedDomain).toBe("death");
    expect(passing.nearbySignalIds).toContain("passed-away");
    const farm = declared.readings[1];
    expect(farm.status).toBe("absent");
    expect(farm.counterpartStatus).toBe("present");
    expect(farm.subjectStatus).toBe("not-stated");
    const dismissal = declared.readings[2];
    expect(dismissal.status).toBe("present");
    expect(dismissal.counterpartStatus).toBe("not-stated");
    // Lines 0, 1, and 10 meet a declared wording; the rest do not,
    // and a shared "the" never declares a line.
    expect(declared.undeclaredWrittenIndices).toEqual([
      2, 3, 4, 5, 6, 7, 8, 9, 11,
    ]);
    expect(declared.undeclaredInstanceCount).toBe(9);
  });

  it("names counterpart and subject standings plainly", () => {
    const declared = analyzeDeclaredEuphemisms({
      lines: ["she passed away in spring", "the kettle sang", "grandmother smiled"],
      declaredInstances: [
        {
          name: "passing",
          forms: ["passed away"],
          counterpartForms: ["died"],
          subject: "grandmother",
        },
        { name: "kettle", forms: ["kettle"], subject: "teapot" },
      ],
    });
    expect(declared.readings[0].counterpartStatus).toBe("absent");
    expect(declared.readings[0].subjectStatus).toBe("elsewhere");
    expect(declared.readings[1].subjectStatus).toBe("absent");
    const none = analyzeDeclaredEuphemisms(["she passed away"]);
    expect(none.declaredCount).toBe(0);
    expect(none.undeclaredInstanceCount).toBe(0);
  });
});

describe("system and shapes", () => {
  it("reads kind meetings, groups, returns, and the crowded line", () => {
    const system = analyzeEuphemismSystem(FIXTURE);
    expect(system.presentKindCount).toBeGreaterThan(3);
    expect(system.meetingCount).toBeGreaterThan(0);
    expect(system.groups.length).toBeGreaterThan(0);
    const returning = system.returningSignals.find(
      (signal) => signal.signalId === "passed-away",
    );
    expect(returning?.occurrenceCount).toBe(2);
    expect(returning?.writtenIndices).toEqual([0, 10]);
    expect(system.crowdedLine?.writtenIndex).toBe(3);
    expect(system.crowdedLine?.occurrenceCount).toBe(3);
    expect(system.thirds.map((row) => row.instanceCount)).toEqual([4, 4, 4]);
    expect(system.kindTransitions.length).toBeGreaterThan(0);
  });

  it("finds repeated lines and isolated kinds", () => {
    const system = analyzeEuphemismSystem([
      "she passed away in spring",
      "a quiet road home",
      "she passed away in spring",
      "to be blunt",
    ]);
    expect(system.repeatedLines).toHaveLength(1);
    expect(system.repeatedLines[0].writtenIndices).toEqual([0, 2]);
    expect(system.isolatedKinds).toContain("framing");
  });

  it("matches the fixture's named shapes by their stated rules", () => {
    const shapes = analyzeEuphemismShapes(FIXTURE);
    expect(shapes.matchedShapeIds).toEqual([
      "softening-and-hardening-one-line",
      "direct-and-hardened-one-line",
      "framed-softening",
      "several-domains-present",
      "several-bands-present",
      "returning-softened-naming",
      "declared-instance-absent",
      "candidate-undeclared",
    ]);
    for (const match of shapes.matches) {
      expect(match.reasons[0].trim().length).toBeGreaterThan(0);
    }
  });

  it("matches single-line, plain-only, and no-signal shapes", () => {
    expect(
      analyzeEuphemismShapes(["she passed away in spring"])
        .matchedShapeIds,
    ).toContain("single-softened-line");
    expect(
      analyzeEuphemismShapes(["he croaked in June"]).matchedShapeIds,
    ).toContain("single-hardened-line");
    expect(
      analyzeEuphemismShapes(["she died", "he was dismissed"])
        .matchedShapeIds,
    ).toContain("direct-wording-only");
    const none = analyzeEuphemismShapes(["a quiet road", "the kettle sang"]);
    expect(none.matchedShapeIds).toEqual(["no-catalogued-signal"]);
  });

  it("matches one-domain, late-hardening, and voice-split shapes", () => {
    const oneDomain = analyzeEuphemismShapes([
      "she passed away",
      "he died",
      "the resting place",
    ]);
    expect(oneDomain.matchedShapeIds).toContain("one-domain-throughout");
    const late = analyzeEuphemismShapes([
      "she passed away",
      "a quiet road",
      "the kettle sang",
      "he croaked",
    ]);
    expect(late.matchedShapeIds).toContain("late-hardening");
    const split = analyzeEuphemismShapes({
      lines: [
        { text: "she passed away", voice: "A" },
        { text: "he croaked", voice: "B" },
      ],
    });
    expect(split.matchedShapeIds).toContain("voices-split-by-movement");
    const framedHard = analyzeEuphemismShapes([
      "to be blunt, he croaked",
    ]);
    expect(framedHard.matchedShapeIds).toContain("framed-hardening");
    const directSoft = analyzeEuphemismShapes([
      "she died, passed away, the notice said",
    ]);
    expect(directSoft.matchedShapeIds).toContain(
      "direct-and-softened-one-line",
    );
  });
});

describe("aggregate and rendering", () => {
  it("summarizes the fixture in descriptive wording", () => {
    const analysis = analyzeEuphemismDepth(FIXTURE);
    expect(analysis.version).toBe("euphemism-depth-1");
    const summary = analysis.summary.join(" ");
    expect(summary).toContain("22 standings");
    expect(summary).toContain("soften 11 times");
    expect(summary).toContain("harden 7 times");
    expect(summary).toContain("name directly 3 times");
    expect(summary).toContain("never averaged");
    expect(analysis.assumptions.length).toBeGreaterThan(3);
  });

  it("renders Markdown with every section and escaped cells", () => {
    const analysis = analyzeEuphemismDepth({
      lines: ["she passed away | he croaked", "to be blunt, he is broke"],
      declaredInstances: [{ name: "passing", forms: ["passed away"] }],
    });
    const markdown = renderEuphemismDepthMarkdown(analysis, {
      title: "Naming | reading",
    });
    expect(markdown).toContain("# Naming \\| reading");
    expect(markdown).toContain("## Summary");
    expect(markdown).toContain("## Signal inventory");
    expect(markdown).toContain("## Candidate instances");
    expect(markdown).toContain("## Domains");
    expect(markdown).toContain("## Directness spectrum");
    expect(markdown).toContain("never averaged");
    expect(markdown).toContain("## Declared instances");
    expect(markdown).toContain("## Named shapes");
    expect(markdown).toContain("## Assumptions");
    expect(markdown).toContain("passed away \\| he croaked");
    const bare = renderEuphemismDepthMarkdown(analyzeEuphemismDepth([]));
    expect(bare).toContain("# Euphemism depth reading");
    expect(bare).toContain("No catalogued naming signal");
  });

  it("carries no graded keys and no fault language", () => {
    const analysis = analyzeEuphemismDepth(FIXTURE);
    const seen: string[] = [];
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          seen.push(key);
          walk(entry);
        }
      }
    };
    walk(analysis);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(seen).not.toContain(forbidden);
    }
    const rendered = renderEuphemismDepthMarkdown(analysis);
    expect(errorLanguageIn(rendered)).toBeNull();
    expect(errorLanguageIn(JSON.stringify(analysis))).toBeNull();
    expect(rendered).not.toMatch(/\bscore\b/i);
    expect(rendered).not.toMatch(/\brank\b/i);
  });

  it("is deterministic and leaves its input untouched", () => {
    const input: EuphemismDepthInput = {
      lines: [{ text: "she passed away", voice: "A" }, "he croaked"],
      declaredInstances: [{ name: "passing", forms: ["passed away"] }],
    };
    const snapshot = JSON.stringify(input);
    const first = analyzeEuphemismDepth(input);
    const second = analyzeEuphemismDepth(input);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
