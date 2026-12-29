// Wave3 lane3 — tension arc + motif tracker. Pure models only:
// writer-tagged tension (never inferred), descriptive arc shapes,
// motif occurrence tracking with return detection.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_RETURN_ABSENT_SECTIONS, TENSION_SHAPES, clampTension,
  classifyTensionShape, motifOccurrenceKey, motifOccurrencesInSection,
  motifTensionContext, pruneTensionTags, removeMotif, sanitizeMotif,
  sanitizeMotifs, sanitizeTensionTag, sanitizeTensionTags, setTension,
  tensionArc, tensionFor, tensionSegments, tensionShapeById, trackMotifs,
  upsertMotif, type Motif, type SectionRef, type SectionText,
  type TensionTag,
} from "../src/story/tensionMotif";

const sections = (...ids: string[]): SectionRef[] =>
  ids.map((id) => ({ id, title: id.toUpperCase() }));
const tag = (sectionId: string, tension: number): TensionTag =>
  ({ sectionId, tension, note: "" });
const motif = (partial: Partial<Motif> & { id: string; name: string }): Motif =>
  sanitizeMotif(partial) as Motif;
const texts = (...pairs: [string, string][]): SectionText[] =>
  pairs.map(([sectionId, text]) => ({ sectionId, text }));

describe("tension tags", () => {
  it("clamps onto 0–10 at one decimal and rejects non-numbers", () => {
    expect(clampTension(12)).toBe(10);
    expect(clampTension(-3)).toBe(0);
    expect(clampTension(7.26)).toBe(7.3);
    expect(clampTension(Number.NaN)).toBeNull();
    expect(clampTension("8")).toBeNull();
    expect(clampTension(undefined)).toBeNull();
  });

  it("sanitizes untrusted tags; later duplicate wins", () => {
    expect(sanitizeTensionTag({ sectionId: " s1 ", tension: 99, note: "  peak  " }))
      .toEqual({ sectionId: "s1", tension: 10, note: "peak" });
    expect(sanitizeTensionTag({ tension: 5 })).toBeNull();
    expect(sanitizeTensionTag({ sectionId: "s1" })).toBeNull();
    expect(sanitizeTensionTag(null)).toBeNull();
    const tags = sanitizeTensionTags([
      { sectionId: "s1", tension: 3 },
      { sectionId: "s2", tension: 6 },
      { sectionId: "s1", tension: 8 },
      "junk",
    ]);
    expect(tags.map((t) => [t.sectionId, t.tension]))
      .toEqual([["s1", 8], ["s2", 6]]);
    expect(sanitizeTensionTags("nope")).toEqual([]);
  });

  it("set/clear is pure, preserves notes, rejects bad input", () => {
    const start = [tag("s1", 4)];
    const set = setTension(start, "s2", 15, "climax");
    expect(set.ok).toBe(true);
    expect(set.tags).toContainEqual(
      { sectionId: "s2", tension: 10, note: "climax" });
    expect(start).toEqual([tag("s1", 4)]); // input untouched
    const noted = setTension(set.tags, "s2", 9); // note survives re-tag
    expect(noted.tags.find((t) => t.sectionId === "s2")?.note).toBe("climax");
    const cleared = setTension(noted.tags, "s2", null);
    expect(cleared.tags.map((t) => t.sectionId)).toEqual(["s1"]);
    expect(setTension(start, " ", 5)).toMatchObject(
      { ok: false, reason: "invalid-section" });
    expect(setTension(start, "s1", Number.NaN)).toMatchObject(
      { ok: false, reason: "invalid-tension" });
    expect(tensionFor(start, "s1")).toBe(4);
    expect(tensionFor(start, "ghost")).toBeNull();
  });

  it("prunes tags for deleted sections with a count", () => {
    const pruned = pruneTensionTags(
      [tag("s1", 1), tag("gone", 2), tag("s2", 3)], ["s1", "s2"]);
    expect(pruned.pruned).toBe(1);
    expect(pruned.tags.map((t) => t.sectionId)).toEqual(["s1", "s2"]);
  });
});

describe("arc shape classification (descriptive)", () => {
  it("names each shape from tagged values only", () => {
    expect(classifyTensionShape([])).toBe("untagged");
    expect(classifyTensionShape([5])).toBe("single-point");
    expect(classifyTensionShape([5, 5.2, 4.9])).toBe("level");
    expect(classifyTensionShape([2, 4, 7, 9])).toBe("rising");
    expect(classifyTensionShape([9, 6, 3, 1])).toBe("falling");
    expect(classifyTensionShape([2, 6, 9, 4, 2])).toBe("peak");
    expect(classifyTensionShape([8, 3, 2, 7])).toBe("valley");
    expect(classifyTensionShape([2, 8, 3, 9, 2])).toBe("oscillating");
  });

  it("small wobble does not break a climb; flat tops still peak", () => {
    expect(classifyTensionShape([2, 4, 3.8, 7, 9])).toBe("rising");
    expect(classifyTensionShape([2, 9, 9, 3])).toBe("peak");
    expect(classifyTensionShape([3, 3, 3])).toBe("level");
  });

  it("catalog covers every shape with no graded language", () => {
    for (const id of ["untagged", "single-point", "level", "rising",
      "falling", "peak", "valley", "oscillating"]) {
      expect(tensionShapeById(id)?.description.length).toBeGreaterThan(20);
    }
    expect(tensionShapeById("nope")).toBeNull();
    const data = JSON.stringify(TENSION_SHAPES).toLowerCase();
    for (const banned of ["score", "grade", "should", "must", "better"]) {
      expect(data).not.toContain(banned);
    }
  });
});

describe("tension arc derivation", () => {
  const doc = sections("s1", "s2", "s3", "s4", "s5");

  it("untagged sections stay null and coverage is honest", () => {
    const arc = tensionArc(doc, [tag("s1", 2), tag("s3", 9), tag("s5", 3)]);
    expect(arc.points.map((p) => p.tension)).toEqual([2, null, 9, null, 3]);
    expect(arc.taggedCount).toBe(3);
    expect(arc.coverage).toBe(0.6);
    expect(arc.untaggedSectionIds).toEqual(["s2", "s4"]);
    expect(arc.shape).toBe("peak");
    expect(arc.peakSectionIds).toEqual(["s3"]);
    expect(arc.peakPosition).toBe(0.5);
    expect(arc.min).toBe(2);
    expect(arc.max).toBe(9);
    expect(arc.mean).toBe(4.67);
    expect(arc.startTension).toBe(2);
    expect(arc.endTension).toBe(3);
    expect(arc.netChange).toBe(1);
    expect(arc.largestRise).toEqual(
      { fromSectionId: "s1", toSectionId: "s3", delta: 7 });
    expect(arc.largestFall).toEqual(
      { fromSectionId: "s3", toSectionId: "s5", delta: -6 });
    expect(arc.points[2].deltaFromPrevTagged).toBe(7);
    expect(arc.points[1].deltaFromPrevTagged).toBeNull();
    expect(arc.observations.join(" ")).toContain("untagged");
    expect(arc.observations.join(" ")).toContain("S3");
  });

  it("empty and untagged documents describe themselves plainly", () => {
    const empty = tensionArc([], []);
    expect(empty).toMatchObject({
      shape: "untagged", coverage: 0, min: null, max: null,
      mean: null, netChange: null, largestRise: null,
    });
    const bare = tensionArc(doc, []);
    expect(bare.shape).toBe("untagged");
    expect(bare.observations[0]).toContain("No section is tagged");
    const single = tensionArc(doc, [tag("s4", 6)]);
    expect(single.shape).toBe("single-point");
    expect(single.netChange).toBeNull();
    expect(single.peakPosition).toBe(0.75);
  });

  it("orphan tags are counted and ignored; shared peaks list all", () => {
    const arc = tensionArc(doc,
      [tag("s1", 9), tag("s5", 9), tag("ghost", 10)]);
    expect(arc.orphanTagCount).toBe(1);
    expect(arc.max).toBe(9);
    expect(arc.peakSectionIds).toEqual(["s1", "s5"]);
    expect(arc.observations.join(" ")).toContain("shared by 2 sections");
  });

  it("segments break at untagged gaps instead of interpolating", () => {
    const arc = tensionArc(doc, [tag("s1", 0), tag("s2", 10), tag("s5", 5)]);
    const segments = tensionSegments(arc, 100, 50);
    expect(segments.map((s) => s.map((p) => p.sectionId)))
      .toEqual([["s1", "s2"], ["s5"]]);
    expect(segments[0][0]).toMatchObject({ x: 0, y: 50 }); // tension 0, bottom
    expect(segments[0][1]).toMatchObject({ x: 25, y: 0 }); // tension 10, top
    expect(segments[1][0]).toMatchObject({ x: 100, y: 25 });
    expect(tensionSegments(tensionArc(doc, []), 100, 50)).toEqual([]);
  });
});

describe("motif sanitize + edits", () => {
  it("name/form fallbacks, dedupe, caps", () => {
    expect(sanitizeMotif({ id: "m1", name: "Brass key" })).toMatchObject({
      name: "Brass key", forms: ["Brass key"], caseSensitive: false,
    });
    expect(sanitizeMotif({ id: "m1", forms: ["the key", "The Key", " key "] }))
      .toMatchObject({ name: "the key", forms: ["the key", "key"] });
    expect(sanitizeMotif({ name: "x" })).toBeNull();
    expect(sanitizeMotif({ id: "m1" })).toBeNull();
    const many = sanitizeMotifs([
      { id: "a", name: "A" }, { id: "a", name: "A2" }, "junk",
    ]);
    expect(many.map((m) => m.name)).toEqual(["A2"]);
  });

  it("upsert/remove are pure", () => {
    const start = [motif({ id: "a", name: "Ash" })];
    const added = upsertMotif(start, { id: "b", name: "Bell" });
    expect(added.ok).toBe(true);
    expect(added.motifs.map((m) => m.id)).toEqual(["a", "b"]);
    expect(start).toHaveLength(1);
    expect(upsertMotif(start, { name: "no id" }).ok).toBe(false);
    expect(removeMotif(added.motifs, "a").map((m) => m.id)).toEqual(["b"]);
  });
});

describe("motif occurrence tracking", () => {
  const key = motif({
    id: "key", name: "Brass key",
    forms: ["brass key", "the key"],
  });

  it("matches whole phrases, possessives, case-insensitively", () => {
    const report = trackMotifs([key], texts(
      ["s1", "The Brass Key turned. The key's teeth were worn.\nA keyboard sat nearby, keyless."],
      ["s2", "No mention here."],
      ["s3", "She found the  key\nagain — brass key, cold."],
    ));
    expect(report.occurrences.map((o) => [o.sectionId, o.matchedText]))
      .toEqual([
        ["s1", "Brass Key"],
        ["s1", "The key"],       // possessive 's excluded from span
        ["s3", "the  key"],      // flexible whitespace
        ["s3", "brass key"],
      ]);
    expect(report.occurrences[0].line).toBe(0);
    const track = report.tracks[0];
    expect(track.occurrenceCount).toBe(4);
    expect(track.sectionIds).toEqual(["s1", "s3"]);
    expect(track.countsBySection).toEqual([2, 0, 2]);
    expect(track.spread).toBe(0.67);
    expect(track.first).toMatchObject({ sectionId: "s1", position: 0 });
    expect(track.last).toMatchObject({ sectionId: "s3", position: 1 });
    expect(track.longestAbsence).toBe(1);
    expect(track.returns).toEqual([]); // 1 absent < default threshold
    expect(track.summary).toContain("4 times across 2 of 3 sections");
  });

  it("never matches substrings; case-sensitive motifs stay exact", () => {
    const will = motif({ id: "will", name: "Will", caseSensitive: true });
    const report = trackMotifs([will], texts(
      ["s1", "Will said he will go willingly."]));
    expect(report.occurrences).toHaveLength(1);
    expect(report.occurrences[0].start).toBe(0);
  });

  it("longest form wins overlaps within and across motifs", () => {
    const ash = motif({ id: "ash", name: "Ash", forms: ["ash"] });
    const ashTree = motif({ id: "tree", name: "Ash tree", forms: ["ash tree"] });
    const report = trackMotifs([ash, ashTree], texts(
      ["s1", "The ash tree shed ash."]));
    expect(report.occurrences.map((o) => o.motifId)).toEqual(["tree", "ash"]);
    expect(report.ambiguous).toEqual([]);
  });

  it("exact-span rivals are ambiguous and neither is counted", () => {
    const a = motif({ id: "a", name: "Ashford", forms: ["ash"] });
    const b = motif({ id: "b", name: "Ashley", forms: ["ash"] });
    const report = trackMotifs([a, b], texts(["s1", "Ash left early."]));
    expect(report.occurrences).toEqual([]);
    expect(report.ambiguous).toHaveLength(1);
    expect(report.ambiguous[0].motifIds).toEqual(["a", "b"]);
    expect(report.tracks[0].summary).toContain("does not appear");
  });

  it("dismissed occurrences are excluded exactly", () => {
    const doc = texts(["s1", "the key, the key"]);
    const first = trackMotifs([key], doc);
    expect(first.occurrences).toHaveLength(2);
    const dismissed = trackMotifs([key], doc, {
      dismissed: [motifOccurrenceKey(first.occurrences[0])],
    });
    expect(dismissed.occurrences).toHaveLength(1);
    expect(dismissed.occurrences[0].start).toBe(first.occurrences[1].start);
    expect(motifOccurrencesInSection(dismissed, "s1", "key")).toHaveLength(1);
    expect(motifOccurrencesInSection(dismissed, "s2")).toEqual([]);
  });

  it("regex metacharacters in forms match literally", () => {
    const bell = motif({ id: "bell", name: "Bell (cracked)", forms: ["bell (cracked)"] });
    const report = trackMotifs([bell], texts(
      ["s1", "The bell (cracked) rang. The bell cracked rang."]));
    expect(report.occurrences).toHaveLength(1);
  });
});

describe("return detection", () => {
  const refrain = motif({ id: "ref", name: "Refrain", forms: ["we go on"] });
  const doc = texts(
    ["s1", "We go on."],
    ["s2", "Quiet."],
    ["s3", "Quieter."],
    ["s4", "We go on, again."],   // returns after 2 absent
    ["s5", "We go on."],          // continuation, no absence
    ["s6", "Still."],
    ["s7", "Still."],
    ["s8", "Still."],
    ["s9", "We go on."],          // returns after 3 absent, at the end
  );

  it("detects returns after the default absence", () => {
    expect(DEFAULT_RETURN_ABSENT_SECTIONS).toBe(2);
    const track = trackMotifs([refrain], doc).tracks[0];
    expect(track.sectionIds).toEqual(["s1", "s4", "s5", "s9"]);
    expect(track.returns).toEqual([
      { motifId: "ref", sectionId: "s4", sectionIndex: 3, position: 0.38,
        previousSectionId: "s1", absentSections: 2 },
      { motifId: "ref", sectionId: "s9", sectionIndex: 8, position: 1,
        previousSectionId: "s5", absentSections: 3 },
    ]);
    expect(track.longestAbsence).toBe(3);
    expect(track.endsWithReturn).toBe(true);
    expect(track.summary).toContain("returns 2 times");
  });

  it("threshold is configurable and floored at one absent section", () => {
    const strict = trackMotifs([refrain], doc,
      { returnAfterAbsentSections: 3 }).tracks[0];
    expect(strict.returns.map((r) => r.sectionId)).toEqual(["s9"]);
    const loose = trackMotifs([refrain], doc,
      { returnAfterAbsentSections: 0 }).tracks[0];
    expect(loose.returns.map((r) => r.sectionId)).toEqual(["s4", "s9"]);
    const nonsense = trackMotifs([refrain], doc,
      { returnAfterAbsentSections: Number.NaN }).tracks[0];
    expect(nonsense.returns).toHaveLength(2);
  });

  it("single-section and absent motifs summarize plainly", () => {
    const once = trackMotifs([refrain], texts(
      ["s1", "we go on, we go on"], ["s2", "end"])).tracks[0];
    expect(once.summary).toContain("all in one section (s1)");
    expect(once.longestAbsence).toBeNull();
    expect(once.endsWithReturn).toBe(false);
    const never = trackMotifs([refrain], texts(["s1", "nothing"])).tracks[0];
    expect(never).toMatchObject({
      occurrenceCount: 0, first: null, last: null, spread: 0,
    });
    expect(trackMotifs([], doc)).toMatchObject(
      { occurrences: [], tracks: [], sectionCount: 9 });
    expect(trackMotifs([refrain], []).tracks[0].countsBySection).toEqual([]);
  });
});

describe("motif × tension context", () => {
  it("means rest only on tagged sections, counts shown", () => {
    const key = motif({ id: "key", name: "Key", forms: ["the key"] });
    const doc = texts(
      ["s1", "the key"], ["s2", "plain"], ["s3", "the key"], ["s4", "plain"]);
    const report = trackMotifs([key], doc);
    const [context] = motifTensionContext(
      report, sections("s1", "s2", "s3", "s4"),
      [tag("s1", 8), tag("s2", 2), tag("s4", 4)]); // s3 untagged
    expect(context).toEqual({
      motifId: "key",
      meanTensionWherePresent: 8,
      meanTensionWhereAbsent: 3,
      taggedPresentCount: 1,
      taggedAbsentCount: 2,
      difference: 5,
    });
  });

  it("no tagged evidence yields nulls, not zeroes", () => {
    const key = motif({ id: "key", name: "Key", forms: ["the key"] });
    const report = trackMotifs([key], texts(["s1", "the key"]));
    const [context] = motifTensionContext(report, sections("s1"), []);
    expect(context).toMatchObject({
      meanTensionWherePresent: null,
      meanTensionWhereAbsent: null,
      difference: null,
    });
  });
});
