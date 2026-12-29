// Allusion-depth tests (wave 23, lane 2).
// Fixtures are hand-computed: a nine-line, three-stanza piece
// borrowing Icarus four times (framed first, bare later), the
// prodigal son inverted and then plain, Waterloo returning as a
// shared word, a glass slipper, Orpheus refused, and an atlas
// standing as a possible mention only — inventory, signal and
// framing, declared allusions read against the page,
// development, the reference system, and the caps.
// No grading: copy passes the error-language gate and readings
// carry no score/rank/grade keys; associations are authored
// starting points and whether a reader catches a nod is
// explicitly not measured.
import { describe, expect, it } from "vitest";
import {
  ALLUSION_CATALOG,
  ALLUSION_CATALOG_IDS,
  ALLUSION_CUES,
  ALLUSION_CUE_IDS,
  ALLUSION_DEPTH_FEATURES,
  ALLUSION_DEPTH_FEATURE_IDS,
  ALLUSION_DOMAINS,
  ALLUSION_DOMAIN_IDS,
  ALLUSION_EPITHET_MARKERS,
  ALLUSION_GLOSS_MARKERS,
  ALLUSION_SHAPES,
  ALLUSION_SHAPE_IDS,
  ALLUSION_SOURCE_MARKERS,
  MAX_ALLUSION_LINES,
  analyzeAllusionContexts,
  analyzeAllusionDepth,
  analyzeAllusionDevelopment,
  analyzeAllusionInventory,
  analyzeAllusionShapes,
  analyzeAllusionSystem,
  analyzeDeclaredAllusions,
  allusionIdForName,
  allusionWordBases,
  catalogAllusionForWord,
  getAllusionCatalogEntry,
  getAllusionCue,
  getAllusionDepthFeature,
  getAllusionDomain,
  getAllusionShape,
  normalizeAllusionWord,
  normalizeAllusionWords,
} from "../src/engine/allusionDepth";
import { errorLanguageIn } from "../src/engine/gates";

const PIECE = [
  "Like Icarus toward the sun, laughing",
  "No prodigal son came home to the porch light",
  "The atlas on the shelf held every road",
  "",
  "Waterloo again, and the rent was due",
  "He kept a glass slipper by the door",
  "Unlike Orpheus, she did not look back",
  "",
  "Icarus in the last light, Icarus in the rain",
  "The prodigal at the gate, Waterloo at the table",
  "And Icarus, still climbing, closed the gate",
].join("\n");

const DECLARED = [
  { name: "Icarus", associations: ["sun", "climbing", "warning"] },
  { name: "Camelot", associations: ["shining court"] },
];

describe("the Icarus piece: inventory", () => {
  it("present references, candidates, possible mentions, domains", () => {
    const result = analyzeAllusionInventory(PIECE);
    expect(result.writtenLineCount).toBe(9);
    expect(result.stanzaCount).toBe(3);
    expect(result.wordCount).toBe(70);
    expect(result.minOccurrences).toBe(2);
    expect(result.contextWindowWords).toBe(4);
    expect(result.catalogReferenceCount).toBe(80);
    expect(result.customAllusionCount).toBe(0);
    expect(result.excludedAllusionCount).toBe(0);
    expect(result.presentCount).toBe(6);
    expect(
      result.presentReferences.map((s) => [s.id, s.count, s.candidateReason]),
    ).toEqual([
      ["icarus", 4, "distinctive"],
      ["prodigal-son", 2, "distinctive"],
      ["waterloo", 2, "returning-shared-word"],
      ["atlas", 1, "possible-shared-word"],
      ["glass-slipper", 1, "distinctive"],
      ["orpheus", 1, "distinctive"],
    ]);
    expect(result.candidateCount).toBe(5);
    expect(result.candidates.map((s) => s.id)).toEqual([
      "icarus",
      "prodigal-son",
      "waterloo",
      "glass-slipper",
      "orpheus",
    ]);
    expect(result.possibleCount).toBe(1);
    expect(result.possibleIds).toEqual(["atlas"]);
    expect(result.referenceOccurrenceCount).toBe(11);
    expect(result.candidateOccurrenceCount).toBe(10);
    expect(result.linesWithReference).toBe(9);
    expect(result.linesWithReferenceShare).toBe(1);
    expect(result.linesWithCandidate).toBe(8);
    expect(result.linesWithCandidateShare).toBe(0.8889);
    expect(result.mostReturns).toBe(4);
    expect(result.mostReturnedIds).toEqual(["icarus"]);
    expect(
      result.domainCounts.map((row) => [
        row.domain,
        row.referenceCount,
        row.candidateCount,
        row.occurrenceCount,
        row.occurrenceShare,
        row.referenceIds,
      ]),
    ).toEqual([
      ["classical-myth", 3, 2, 6, 0.5455, ["icarus", "atlas", "orpheus"]],
      ["biblical-story", 1, 1, 2, 0.1818, ["prodigal-son"]],
      ["folklore-and-fairy-tale", 1, 1, 1, 0.0909, ["glass-slipper"]],
      ["history-and-legend", 1, 1, 2, 0.1818, ["waterloo"]],
    ]);
    expect(result.notes.join(" ")).toContain("possible mention only");

    const icarus = result.candidates[0];
    expect(icarus.name).toBe("Icarus");
    expect(icarus.domain).toBe("classical-myth");
    expect(icarus.source).toBe("the Daedalus and Icarus story");
    expect(icarus.origin).toBe("catalog");
    expect(icarus.signal).toBe("distinctive");
    expect(icarus.associations).toContain("the climb toward the sun");
    expect(icarus.counterReadings.length).toBeGreaterThan(0);
    expect(icarus.returnCount).toBe(3);
    expect(icarus.formCounts).toEqual([
      { form: "icarus", count: 4, writtenIndexes: [0, 6, 6, 8] },
    ]);
    expect(icarus.writtenIndexes).toEqual([0, 6, 6, 8]);
    expect(icarus.lineCount).toBe(3);
    expect(icarus.lineShare).toBe(0.3333);
    expect(icarus.stanzaIndexes).toEqual([0, 2, 2, 2]);
    expect(icarus.stanzaCount).toBe(2);
    expect(icarus.stanzaShare).toBe(0.6667);
    expect(icarus.thirds).toEqual([
      { third: "beginning", count: 1, shareOfOccurrences: 0.25 },
      { third: "middle", count: 0, shareOfOccurrences: 0 },
      { third: "end", count: 3, shareOfOccurrences: 0.75 },
    ]);
    expect(icarus.firstPositionShare).toBe(0);
    expect(icarus.lastPositionShare).toBe(1);
    expect(icarus.spanLines).toBe(9);
    expect(icarus.perHundredWords).toBe(5.7143);
    expect(icarus.invertedCount).toBe(0);
    expect(icarus.framedCount).toBe(1);
    expect(icarus.associationCompanyCount).toBe(1);
    expect(icarus.plainCount).toBe(2);
    expect(icarus.associationWords).toEqual(["sun", "climbing"]);
    expect(icarus.coReferenceIds).toEqual([]);
    expect(icarus.candidate).toBe(true);

    const prodigal = result.candidates[1];
    expect(prodigal.formCounts).toEqual([
      { form: "prodigal son", count: 1, writtenIndexes: [1] },
      { form: "prodigal", count: 1, writtenIndexes: [7] },
    ]);
    expect(prodigal.invertedCount).toBe(1);
    expect(prodigal.associationWords).toEqual(["home"]);
    expect(prodigal.coReferenceIds).toEqual(["waterloo"]);

    const atlas = result.possibleMentions[0];
    expect(atlas.candidate).toBe(false);
    expect(atlas.signal).toBe("shared-word");
    expect(atlas.plainCount).toBe(1);
  });

  it("shared words read by return, framing, capitalization, or not at all", () => {
    const capitalized = analyzeAllusionInventory([
      "The rent was due, and then Waterloo",
    ]);
    expect(capitalized.candidateCount).toBe(1);
    expect(capitalized.candidates[0].candidateReason).toBe(
      "capitalized-shared-word",
    );
    expect(capitalized.candidates[0].plainCount).toBe(1);

    const framed = analyzeAllusionInventory([
      "Hamlet, the one who thought too long",
    ]);
    expect(framed.candidates[0].id).toBe("hamlet");
    expect(framed.candidates[0].candidateReason).toBe("framed-shared-word");
    expect(framed.candidates[0].framedCount).toBe(1);

    const association = analyzeAllusionInventory([
      "a siren song over the rocks",
    ]);
    expect(association.candidates[0].id).toBe("siren");
    expect(association.candidates[0].candidateReason).toBe(
      "framed-shared-word",
    );
    expect(association.candidates[0].associationCompanyCount).toBe(1);
    expect(association.candidates[0].associationWords).toEqual([
      "song",
      "rocks",
    ]);

    const plain = analyzeAllusionInventory([
      "the siren on the corner woke the street",
    ]);
    expect(plain.candidateCount).toBe(0);
    expect(plain.possibleIds).toEqual(["siren"]);
  });

  it("inflections gather, exact forms stand beside the reference", () => {
    const result = analyzeAllusionInventory([
      "Sirens over the harbor wall",
      "the siren again at dusk",
      "Phoenixes in the margin of the map",
      "a phoenix over the ashes",
    ]);
    const siren = result.candidates.find((s) => s.id === "siren");
    expect(siren?.count).toBe(2);
    expect(siren?.candidateReason).toBe("returning-shared-word");
    expect(siren?.formCounts).toEqual([
      { form: "sirens", count: 1, writtenIndexes: [0] },
      { form: "siren", count: 1, writtenIndexes: [1] },
    ]);
    const phoenix = result.candidates.find((s) => s.id === "phoenix");
    expect(phoenix?.count).toBe(2);
    expect(phoenix?.formCounts.map((row) => row.form)).toEqual([
      "phoenixes",
      "phoenix",
    ]);
  });
});

describe("the Icarus piece: signal and framing", () => {
  it("occurrence cues, kinds, and cue counts", () => {
    const result = analyzeAllusionContexts(PIECE);
    expect(result.candidateCount).toBe(5);
    expect(result.candidateOccurrenceCount).toBe(10);
    expect(result.invertedCount).toBe(2);
    expect(result.framedCount).toBe(1);
    expect(result.associationCompanyCount).toBe(1);
    expect(result.plainCount).toBe(6);
    expect(result.invertedShare).toBe(0.2);
    expect(result.framedShare).toBe(0.1);
    expect(result.associationCompanyShare).toBe(0.1);
    expect(result.plainShare).toBe(0.6);
    expect(result.cueCounts.map((row) => [row.cueId, row.count])).toEqual([
      ["named-source", 0],
      ["comparison-frame", 1],
      ["epithet-frame", 0],
      ["explanation-nearby", 0],
      ["inverted", 2],
      ["identification", 0],
      ["association-company", 4],
      ["addressed", 0],
      ["possessive-company", 0],
      ["capitalized", 5],
      ["quoted", 0],
      ["line-opening", 2],
      ["line-closing", 0],
      ["repeated-in-line", 2],
      ["question-line", 0],
      ["co-reference", 2],
    ]);
    expect(result.framedOccurrences).toEqual([
      {
        allusionId: "icarus",
        writtenIndex: 0,
        lineText: "Like Icarus toward the sun, laughing",
        markers: ["like"],
      },
    ]);
    expect(result.invertedOccurrences).toEqual([
      {
        allusionId: "prodigal-son",
        writtenIndex: 1,
        lineText: "No prodigal son came home to the porch light",
        markers: ["no"],
      },
      {
        allusionId: "orpheus",
        writtenIndex: 5,
        lineText: "Unlike Orpheus, she did not look back",
        markers: ["unlike"],
      },
    ]);

    const icarus = result.references[0];
    expect(icarus.contextKindSequence).toEqual([
      "explicitly-framed",
      "plain-named",
      "plain-named",
      "association-company",
    ]);
    expect(icarus.occurrences.map((occ) => occ.cueIds)).toEqual([
      ["comparison-frame", "association-company", "capitalized"],
      ["line-opening", "repeated-in-line"],
      ["capitalized", "repeated-in-line"],
      ["association-company", "capitalized"],
    ]);
    expect(icarus.occurrences[0].comparisonMarkers).toEqual(["like"]);
    expect(icarus.occurrences[0].associationWords).toEqual(["sun"]);
    expect(icarus.occurrences[3].associationWords).toEqual(["climbing"]);

    const prodigal = result.references[1];
    expect(prodigal.occurrences.map((occ) => occ.cueIds)).toEqual([
      ["inverted", "association-company"],
      ["co-reference"],
    ]);
    expect(prodigal.occurrences[0].negationWords).toEqual(["no"]);
    expect(prodigal.occurrences[1].coReferenceIds).toEqual(["waterloo"]);
  });

  it("source, epithet, identification, address, quotation, explanation", () => {
    const result = analyzeAllusionContexts([
      "O Orpheus, call me Orpheus tonight",
      "Another modern Scrooge kept the ledger",
      "In the story of Icarus, the sun was close",
      'The "Waterloo" of the rent came due',
      "Hamlet, the one who thought too long",
    ]);
    expect(result.candidateCount).toBe(5);
    expect(result.candidateOccurrenceCount).toBe(6);
    expect(result.framedCount).toBe(4);
    expect(result.plainCount).toBe(2);

    const orpheus = result.references.find((row) => row.id === "orpheus");
    expect(orpheus?.contextKindSequence).toEqual([
      "plain-named",
      "explicitly-framed",
    ]);
    expect(orpheus?.occurrences.map((occ) => occ.cueIds)).toEqual([
      ["addressed", "capitalized", "repeated-in-line"],
      ["identification", "capitalized", "repeated-in-line"],
    ]);
    expect(orpheus?.occurrences[1].identificationMarkers).toEqual([
      "call me",
    ]);

    const scrooge = result.references.find((row) => row.id === "scrooge");
    expect(scrooge?.occurrences[0].cueIds).toEqual([
      "epithet-frame",
      "capitalized",
    ]);
    expect(scrooge?.occurrences[0].epithetMarkers).toEqual([
      "another",
      "modern",
    ]);

    const icarus = result.references.find((row) => row.id === "icarus");
    expect(icarus?.occurrences[0].cueIds).toEqual([
      "named-source",
      "association-company",
      "capitalized",
    ]);
    expect(icarus?.occurrences[0].sourceMarkers).toEqual([
      "in the story of",
      "story of",
    ]);

    const waterloo = result.references.find((row) => row.id === "waterloo");
    expect(waterloo?.occurrences[0].cueIds).toEqual([
      "capitalized",
      "quoted",
    ]);
    expect(waterloo?.occurrences[0].contextKind).toBe("plain-named");

    const hamlet = result.references.find((row) => row.id === "hamlet");
    expect(hamlet?.occurrences[0].cueIds).toEqual([
      "explanation-nearby",
      "line-opening",
    ]);
    expect(hamlet?.occurrences[0].glossMarkers).toEqual(["the one who"]);
  });
});

describe("the Icarus piece: declared allusions", () => {
  it("associations near, associations never near, absent, undeclared", () => {
    const result = analyzeDeclaredAllusions({
      lines: PIECE.split("\n"),
      declaredAllusions: DECLARED,
    });
    expect(result.declaredCount).toBe(2);
    expect(result.presentDeclaredCount).toBe(1);
    expect(result.absentNames).toEqual(["Camelot"]);
    expect(result.candidateCount).toBe(5);
    expect(result.declaredCandidateIds).toEqual(["icarus"]);
    expect(result.undeclaredCandidateIds).toEqual([
      "prodigal-son",
      "waterloo",
      "glass-slipper",
      "orpheus",
    ]);
    expect(result.undeclaredCandidateCount).toBe(4);

    const icarus = result.declared[0];
    expect(icarus.catalogId).toBe("icarus");
    expect(icarus.present).toBe(true);
    expect(icarus.count).toBe(4);
    expect(icarus.writtenIndexes).toEqual([0, 6, 6, 8]);
    expect(icarus.occurrences.map((occ) => occ.nearAssociations)).toEqual([
      ["sun"],
      [],
      [],
      ["climbing"],
    ]);
    expect(icarus.associationReadings).toEqual([
      {
        association: "sun",
        nearOccurrenceCount: 1,
        nearWrittenIndexes: [0],
        lineCountWithAssociation: 1,
        linesWithAssociationWithoutReference: 0,
        firstNearWrittenIndex: 0,
        lastNearWrittenIndex: 0,
      },
      {
        association: "climbing",
        nearOccurrenceCount: 1,
        nearWrittenIndexes: [8],
        lineCountWithAssociation: 1,
        linesWithAssociationWithoutReference: 0,
        firstNearWrittenIndex: 8,
        lastNearWrittenIndex: 8,
      },
      {
        association: "warning",
        nearOccurrenceCount: 0,
        nearWrittenIndexes: [],
        lineCountWithAssociation: 0,
        linesWithAssociationWithoutReference: 0,
        firstNearWrittenIndex: null,
        lastNearWrittenIndex: null,
      },
    ]);
    expect(icarus.associationsNearCount).toBe(2);
    expect(icarus.associationsNeverNear).toEqual(["warning"]);
    expect(icarus.firstHalfAssociations).toEqual(["sun"]);
    expect(icarus.secondHalfAssociations).toEqual(["climbing"]);
    expect(icarus.addedAssociations).toEqual(["climbing"]);
    expect(icarus.setAsideAssociations).toEqual(["sun"]);
    expect(icarus.conventionalAssociations).toContain(
      "the climb toward the sun",
    );
    expect(icarus.associationOverlapWords).toEqual(["sun"]);

    const camelot = result.declared[1];
    expect(camelot.catalogId).toBe("camelot");
    expect(camelot.present).toBe(false);
    expect(camelot.count).toBe(0);
    expect(camelot.associationsNeverNear).toEqual(["shining court"]);
    expect(camelot.associationOverlapWords).toEqual(["shining", "court"]);
  });

  it("an association living elsewhere is told apart from one never near", () => {
    const result = analyzeDeclaredAllusions({
      lines: [
        "Icarus over the harbor wall",
        "The sun over the far field",
        "Icarus over the road home",
      ],
      declaredAllusions: [
        { name: "Icarus", associations: ["sun", "warning"] },
      ],
    });
    const icarus = result.declared[0];
    expect(icarus.count).toBe(2);
    expect(icarus.associationReadings[0]).toMatchObject({
      association: "sun",
      nearOccurrenceCount: 0,
      lineCountWithAssociation: 1,
      linesWithAssociationWithoutReference: 1,
    });
    expect(icarus.associationsNeverNear).toEqual(["sun", "warning"]);
  });
});

describe("the Icarus piece: development and system", () => {
  it("framing careers, gaps, frame, domain halves", () => {
    const result = analyzeAllusionDevelopment(PIECE);
    expect(result.candidateCount).toBe(5);
    const icarus = result.references[0];
    expect(icarus.gaps).toEqual([6, 0, 2]);
    expect(icarus.gapStats).toEqual({
      count: 3,
      mean: 2.6667,
      median: 2,
      min: 0,
      max: 6,
    });
    expect(icarus.longestAbsenceLines).toBe(5);
    expect(icarus.returnsAfterAbsence).toBe(1);
    expect(icarus.clusteredOccurrenceCount).toBe(1);
    expect(icarus.frameReference).toBe(true);
    expect(icarus.coversEveryStanza).toBe(false);
    expect(icarus.contextKindSequence).toEqual([
      "explicitly-framed",
      "plain-named",
      "plain-named",
      "association-company",
    ]);
    expect(icarus.firstContextKind).toBe("explicitly-framed");
    expect(icarus.lastContextKind).toBe("association-company");
    expect(icarus.framingChange).toBe("framed-then-bare");
    expect(icarus.firstAssociationWords).toEqual(["sun"]);
    expect(icarus.lastAssociationWords).toEqual(["climbing"]);
    expect(icarus.addedAssociationWords).toEqual(["climbing"]);
    expect(icarus.setAsideAssociationWords).toEqual(["sun"]);
    expect(icarus.voices).toEqual([{ label: null, count: 4 }]);
    expect(icarus.sections).toEqual([{ label: null, count: 4 }]);

    const prodigal = result.references[1];
    expect(prodigal.framingChange).toBe("framed-then-bare");
    expect(prodigal.invertedWrittenIndexes).toEqual([1]);

    const glass = result.references.find((row) => row.id === "glass-slipper");
    expect(glass?.framingChange).toBe("single-appearance");

    expect(result.domainHalves).toEqual([
      {
        domain: "classical-myth",
        firstHalfCount: 1,
        secondHalfCount: 4,
        referenceIds: ["icarus", "orpheus"],
      },
      {
        domain: "biblical-story",
        firstHalfCount: 1,
        secondHalfCount: 1,
        referenceIds: ["prodigal-son"],
      },
      {
        domain: "folklore-and-fairy-tale",
        firstHalfCount: 0,
        secondHalfCount: 1,
        referenceIds: ["glass-slipper"],
      },
      {
        domain: "history-and-legend",
        firstHalfCount: 1,
        secondHalfCount: 1,
        referenceIds: ["waterloo"],
      },
    ]);
    expect(result.firstHalfOnlyDomains).toEqual([]);
    expect(result.secondHalfOnlyDomains).toEqual([
      "folklore-and-fairy-tale",
    ]);
  });

  it("meetings, never-meetings, groups, domains, crowded line", () => {
    const result = analyzeAllusionSystem(PIECE);
    expect(result.candidateCount).toBe(5);
    expect(result.consideredCandidateCount).toBe(5);
    expect(result.pairCount).toBe(10);
    expect(result.meetingPairCount).toBe(1);
    expect(result.pairs).toEqual([
      {
        firstId: "prodigal-son",
        secondId: "waterloo",
        firstDomain: "biblical-story",
        secondDomain: "history-and-legend",
        sameDomain: false,
        lineMeetingCount: 1,
        sharedWrittenIndexes: [7],
        stanzaMeetingCount: 1,
        sharedStanzaIndexes: [2],
        shareOfFirstLines: 0.5,
        shareOfSecondLines: 0.5,
      },
    ]);
    expect(result.neverMeetingPairCount).toBe(9);
    expect(result.sameDomainMeetingPairCount).toBe(0);
    expect(result.crossDomainMeetingPairCount).toBe(1);
    expect(result.isolatedCandidateIds).toEqual([
      "icarus",
      "glass-slipper",
      "orpheus",
    ]);
    expect(result.groups).toEqual([
      {
        ids: ["prodigal-son", "waterloo"],
        size: 2,
        lineCount: 3,
        meetingPairCount: 1,
      },
    ]);
    expect(result.domainMeetings).toEqual([
      {
        firstDomain: "biblical-story",
        secondDomain: "history-and-legend",
        lineCount: 1,
        sharedWrittenIndexes: [7],
      },
    ]);
    expect(result.domainMeetingCount).toBe(1);
    expect(result.crowdedLine).toEqual({
      writtenIndex: 7,
      lineText: "The prodigal at the gate, Waterloo at the table",
      candidateIds: ["prodigal-son", "waterloo"],
      candidateCount: 2,
    });
  });

  it("voices, sections, and supplied stanzas are read as given", () => {
    const result = analyzeAllusionDevelopment({
      lines: [
        {
          text: "Like Icarus toward the sun",
          voice: "Mara",
          section: "Verse",
          stanzaIndex: 0,
        },
        {
          text: "Waterloo again at the table",
          voice: "Jon",
          section: "Verse",
          stanzaIndex: 0,
        },
        {
          text: "Icarus, Waterloo, and the rain",
          voice: "Mara",
          section: "Hook",
          stanzaIndex: 1,
        },
      ],
    });
    expect(result.stanzaCount).toBe(2);
    const icarus = result.references.find((row) => row.id === "icarus");
    expect(icarus?.voices).toEqual([{ label: "Mara", count: 2 }]);
    expect(icarus?.sections).toEqual([
      { label: "Verse", count: 1 },
      { label: "Hook", count: 1 },
    ]);
    expect(icarus?.coversEveryStanza).toBe(true);
    const waterloo = result.references.find((row) => row.id === "waterloo");
    expect(waterloo?.voices).toEqual([
      { label: "Jon", count: 1 },
      { label: "Mara", count: 1 },
    ]);
  });
});

describe("named shapes and the aggregate", () => {
  it("the Icarus piece matches its shapes in catalog order", () => {
    const shapes = analyzeAllusionShapes({
      lines: PIECE.split("\n"),
      declaredAllusions: DECLARED,
    });
    expect(shapes.matchedShapeIds).toEqual([
      "sustained-reference",
      "framed-then-bare-reference",
      "inverted-allusion",
      "crowded-field",
      "cross-domain-meeting",
      "frame-reference",
      "declared-reference-absent",
      "candidate-nobody-declared",
    ]);
    const framed = shapes.matches.find(
      (match) => match.id === "framed-then-bare-reference",
    );
    expect(framed?.allusionIds).toEqual(["icarus", "prodigal-son"]);
    const inverted = shapes.matches.find(
      (match) => match.id === "inverted-allusion",
    );
    expect(inverted?.allusionIds).toEqual(["prodigal-son", "orpheus"]);
    expect(inverted?.writtenIndexes).toEqual([1, 5]);
    const cross = shapes.matches.find(
      (match) => match.id === "cross-domain-meeting",
    );
    expect(cross?.allusionIds).toEqual(["prodigal-son", "waterloo"]);
    expect(cross?.writtenIndexes).toEqual([7]);
  });

  it("a single nod, a bare return, a same-domain late cluster", () => {
    const nod = analyzeAllusionShapes([
      "The rent was due, and then Waterloo",
    ]);
    expect(nod.matchedShapeIds).toEqual(["single-nod"]);

    const bare = analyzeAllusionShapes([
      "icarus over the field",
      "icarus over the harbor",
      "icarus over the road",
    ]);
    expect(bare.matchedShapeIds).toEqual([
      "sustained-reference",
      "bare-returning-reference",
      "frame-reference",
    ]);

    const cluster = analyzeAllusionShapes([
      "the rent was due on monday",
      "the rain kept off the roof",
      "she folded the letter twice",
      "the kettle sang at six",
      "he counted the stairs again",
      "the porch light held all night",
      "Odin at the crossroads sign",
      "Thor over the far ridge",
      "Loki by the garden gate",
    ]);
    expect(cluster.matchedShapeIds).toEqual([
      "same-domain-cluster",
      "late-arriving-reference",
    ]);
    const late = cluster.matches.find(
      (match) => match.id === "late-arriving-reference",
    );
    expect(late?.allusionIds).toEqual(["odin", "thor", "loki"]);
    expect(late?.writtenIndexes).toEqual([6, 7, 8]);
  });

  it("empty, no-reference, and possible-mention-only pieces", () => {
    const empty = analyzeAllusionDepth("");
    expect(empty.inventory.writtenLineCount).toBe(0);
    expect(empty.inventory.presentCount).toBe(0);
    expect(empty.shapes.matches).toEqual([]);
    expect(empty.summary[0]).toContain("No written lines yet");

    const plain = analyzeAllusionDepth(["A plain table by the chair"]);
    expect(plain.inventory.presentCount).toBe(0);
    expect(plain.shapes.matchedShapeIds).toEqual([]);
    expect(plain.notes.join(" ")).toContain("starting vocabulary");

    const possible = analyzeAllusionDepth([
      "The atlas on the shelf held every road",
    ]);
    expect(possible.inventory.presentCount).toBe(1);
    expect(possible.inventory.candidateCount).toBe(0);
    expect(possible.inventory.possibleIds).toEqual(["atlas"]);
    expect(possible.shapes.matchedShapeIds).toEqual([]);
  });

  it("the aggregate summary describes, and states its limits", () => {
    const analysis = analyzeAllusionDepth({
      lines: PIECE.split("\n"),
      declaredAllusions: DECLARED,
    });
    expect(analysis.version).toBe("allusion-depth-1");
    expect(analysis.summary[0]).toContain("9 written lines");
    expect(analysis.summary[0]).toContain("6 catalogued references present");
    expect(analysis.summary[0]).toContain("possible mention only");
    expect(analysis.summary.join(" ")).toContain(
      "explicitly framed 1 time",
    );
    expect(analysis.summary.join(" ")).toContain(
      "most crowded written line is line 8",
    );
    expect(analysis.summary[analysis.summary.length - 1]).toContain(
      "not measured here",
    );
    expect(analysis.assumptions.join(" ")).toContain(
      "not proof of allusive intent",
    );
  });
});

describe("writer-added references, exclusions, and options", () => {
  it("a writer-added reference joins; an excluded one stands aside", () => {
    const result = analyzeAllusionInventory({
      lines: [
        "Like the harbor bell, she came home",
        "The bell, the bell",
        "Like Icarus toward the sun",
      ],
      additionalAllusions: [
        {
          name: "Harbor bell",
          forms: ["harbor bell", "bell"],
          associations: ["belonging"],
          signal: "shared-word",
        },
      ],
      excludedAllusions: ["icarus"],
    });
    expect(result.customAllusionCount).toBe(1);
    expect(result.excludedAllusionCount).toBe(1);
    expect(result.catalogReferenceCount).toBe(80);
    expect(result.presentReferences.map((s) => s.id)).toEqual([
      "harbor-bell",
    ]);
    const bell = result.candidates[0];
    expect(bell.origin).toBe("writer-added");
    expect(bell.domain).toBe("writer-added");
    expect(bell.count).toBe(3);
    expect(bell.candidateReason).toBe("returning-shared-word");
    expect(bell.associations).toEqual(["belonging"]);
    expect(bell.formCounts.map((row) => row.form)).toEqual([
      "bell",
      "harbor bell",
    ]);
    expect(result.notes.join(" ")).toContain("left out of this reading");
  });

  it("set-aside options fall back to stated defaults, named", () => {
    const setAside = analyzeAllusionDepth({
      lines: PIECE.split("\n"),
      minOccurrences: 1,
      contextWindowWords: 0,
    });
    expect(setAside.inventory.minOccurrences).toBe(2);
    expect(setAside.contexts.contextWindowWords).toBe(4);
    expect(
      setAside.notes.filter((note) => note.includes("was set aside")),
    ).toHaveLength(2);
  });

  it("a raised minimum reads a returning shared word by its framing", () => {
    const result = analyzeAllusionInventory({
      lines: PIECE.split("\n"),
      minOccurrences: 3,
    });
    // Waterloo returns twice, under the raised minimum; its
    // capitalized second appearance still reads as a candidate.
    const waterloo = result.candidates.find((s) => s.id === "waterloo");
    expect(waterloo?.candidateReason).toBe("capitalized-shared-word");
    expect(result.possibleIds).toEqual(["atlas"]);
  });
});

describe("options, caps, catalog, and no-grading gates", () => {
  it("caps keep counts exact", () => {
    const many = Array.from(
      { length: MAX_ALLUSION_LINES + 1 },
      (_, i) => `Line ${i} walking`,
    );
    const capped = analyzeAllusionInventory(many);
    expect(capped.writtenLineCount).toBe(MAX_ALLUSION_LINES);
    expect(capped.omittedWrittenLineCount).toBe(1);
    expect(capped.notes.join(" ")).toContain("left out of the readings");

    const customs = analyzeAllusionInventory({
      lines: Array.from(
        { length: 30 },
        (_, i) => `marker${i} marker${i}`,
      ),
      additionalAllusions: Array.from({ length: 30 }, (_, i) => ({
        name: `Marker ${i}`,
        forms: [`marker${i}`],
      })),
    });
    expect(customs.candidateCount).toBe(30);
    expect(customs.candidates).toHaveLength(24);
    expect(customs.omittedCandidateCount).toBe(6);

    const occurrences = analyzeAllusionContexts(
      Array.from({ length: 30 }, () => "Icarus over the harbor"),
    );
    const icarus = occurrences.references.find((row) => row.id === "icarus");
    expect(icarus?.count).toBe(30);
    expect(icarus?.occurrences).toHaveLength(24);
    expect(icarus?.omittedOccurrenceCount).toBe(6);
  });

  it("catalog, domains, cues, and markers are sound", () => {
    expect(ALLUSION_CATALOG).toHaveLength(80);
    expect(new Set(ALLUSION_CATALOG_IDS).size).toBe(80);
    for (const entry of ALLUSION_CATALOG) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(ALLUSION_DOMAIN_IDS).toContain(entry.domain);
      expect(entry.domain).not.toBe("writer-added");
      expect(entry.source.length).toBeGreaterThan(0);
      expect(entry.forms.length).toBeGreaterThan(0);
      expect(entry.associations.length).toBeGreaterThanOrEqual(2);
      expect(entry.counterReadings.length).toBeGreaterThanOrEqual(1);
      expect(entry.provenance.licenseLane).toBe("original");
      expect(entry.provenance.version).toBe("allusion-depth-1");
      expect(getAllusionCatalogEntry(entry.id)).toBe(entry);
    }
    expect(getAllusionCatalogEntry("unobtainium")).toBeNull();
    const formOwners = new Map<string, string>();
    for (const entry of ALLUSION_CATALOG) {
      for (const form of entry.forms) {
        expect(formOwners.has(form), form).toBe(false);
        formOwners.set(form, entry.id);
      }
    }

    expect(ALLUSION_DOMAINS).toHaveLength(9);
    for (const domainEntry of ALLUSION_DOMAINS) {
      expect(getAllusionDomain(domainEntry.id)).toBe(domainEntry);
      if (domainEntry.id !== "writer-added") {
        expect(
          ALLUSION_CATALOG.some((entry) => entry.domain === domainEntry.id),
        ).toBe(true);
      }
    }

    expect(ALLUSION_CUES).toHaveLength(16);
    expect(new Set(ALLUSION_CUE_IDS).size).toBe(16);
    for (const entry of ALLUSION_CUES) {
      expect(entry.definition.length).toBeGreaterThan(0);
      expect(entry.limits.length).toBeGreaterThan(0);
      expect(getAllusionCue(entry.id)).toBe(entry);
    }
    expect(ALLUSION_SOURCE_MARKERS).toContain("in the story of");
    expect(ALLUSION_EPITHET_MARKERS).toContain("another");
    expect(ALLUSION_GLOSS_MARKERS).toContain("the one who");
  });

  it("word helpers gather by form family", () => {
    expect(normalizeAllusionWord("Icarus's")).toBe("icarus");
    expect(normalizeAllusionWords("Like Icarus, laughing!")).toEqual([
      "like",
      "icarus",
      "laughing",
    ]);
    expect(allusionWordBases("sirens")).toContain("siren");
    expect(allusionIdForName("Harbor Bell")).toBe("harbor-bell");
    expect(catalogAllusionForWord("sirens")?.id).toBe("siren");
    expect(catalogAllusionForWord("phoenixes")?.id).toBe("phoenix");
    expect(catalogAllusionForWord("goliath")?.id).toBe("david-and-goliath");
    expect(catalogAllusionForWord("schrodinger")?.id).toBe(
      "schrodingers-cat",
    );
    expect(catalogAllusionForWord("unobtainium")).toBeNull();
  });

  it("features and shapes carry tradition, limits, provenance", () => {
    expect(ALLUSION_DEPTH_FEATURE_IDS).toEqual([
      "reference-inventory",
      "signal-and-framing",
      "declared-allusions",
      "development-and-placement",
      "reference-system",
      "named-shapes",
    ]);
    for (const feature of ALLUSION_DEPTH_FEATURES) {
      expect(feature.tradition.length).toBeGreaterThan(0);
      expect(feature.definition.length).toBeGreaterThan(0);
      expect(feature.detection.length).toBeGreaterThan(0);
      expect(feature.limits.length).toBeGreaterThan(0);
      expect(feature.example.length).toBeGreaterThan(0);
      expect(feature.provenance.licenseLane).toBe("original");
      expect(feature.provenance.version).toBe("allusion-depth-1");
      expect(getAllusionDepthFeature(feature.id)).toBe(feature);
    }
    expect(getAllusionDepthFeature("nope")).toBeNull();

    expect(ALLUSION_SHAPE_IDS).toHaveLength(12);
    for (const shape of ALLUSION_SHAPES) {
      expect(shape.tradition.length).toBeGreaterThan(0);
      expect(shape.definition.length).toBeGreaterThan(0);
      expect(shape.limits.length).toBeGreaterThan(0);
      expect(shape.provenance.licenseLane).toBe("original");
      expect(getAllusionShape(shape.id)).toBe(shape);
    }
    expect(getAllusionShape("leitmotif")).toBeNull();
  });

  it("no error language and no grading keys anywhere", () => {
    const analysis = analyzeAllusionDepth({
      lines: PIECE.split("\n"),
      declaredAllusions: DECLARED,
    });
    const copy = [
      ...analysis.summary,
      ...analysis.notes,
      ...analysis.assumptions,
      ...analysis.shapes.matches.map((match) => match.evidence),
      ...ALLUSION_DEPTH_FEATURES.flatMap((f) => [
        f.name, f.tradition, f.definition, f.detection, f.limits, f.example,
      ]),
      ...ALLUSION_SHAPES.flatMap((s) => [
        s.name, s.tradition, s.definition, s.limits,
      ]),
      ...ALLUSION_CUES.flatMap((c) => [c.name, c.definition, c.limits]),
      ...ALLUSION_CATALOG.flatMap((entry) => [
        entry.name,
        entry.source,
        ...entry.associations,
        ...entry.counterReadings,
      ]),
      ...ALLUSION_DOMAINS.flatMap((d) => [d.name, d.description]),
    ];
    for (const text of copy) {
      expect(errorLanguageIn(text), text).toBeNull();
    }
    const forbidden = new Set([
      "error", "severity", "score", "rank", "grade", "level",
      "correct", "fix",
    ]);
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          expect(forbidden.has(key), key).toBe(false);
          walk(entry);
        }
      }
    };
    walk(analysis);
    walk(ALLUSION_DEPTH_FEATURES);
    walk(ALLUSION_SHAPES);
    walk(ALLUSION_CATALOG);
    walk(ALLUSION_CUES);
  });
});
