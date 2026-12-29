// VersoPad wave 18 lane 7 — synonym depth (descriptive).
// src/wordlab/synonymDepth.ts: sense-specific near-synonym clusters
// with shade readings (intensity/formality/valence/specificity),
// ranked candidates toward a target shade, two-word comparison,
// substitution assessment, confusable pairs, annotation of flat
// thesaurus lists, and passage/segment profiles. The stance under
// test throughout: shades and counts with caveats — never a
// "better word" verdict, close shade never dressed up as
// interchangeable, absence from the table never a finding.
import { describe, expect, it } from "vitest";
import {
  CONFUSABLE_SYNONYM_PAIRS,
  SYNONYM_CLUSTERS,
  SYNONYM_DIMENSIONS,
  SYNONYM_POSES,
  SYNONYM_REGISTERS,
  SYNONYM_TABLES_REVIEW_DUE,
  analyzeSynonymSegments,
  analyzeSynonyms,
  annotateSynonymCandidates,
  assessSubstitution,
  compareSynonyms,
  confusablesFor,
  normalizeSynonymTerm,
  sanitizeSynonymLexicon,
  sanitizeSynonymSegments,
  searchSynonymClusters,
  synonymClustersFor,
  synonymReading,
  synonymScale,
  synonymShadeDistance,
  synonymsFor,
  tokenizeSynonymText,
} from "../src/wordlab/synonymDepth";

describe("built-in tables", () => {
  it("are well-formed, normalized, unique, and review-dated", () => {
    expect(SYNONYM_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(SYNONYM_CLUSTERS.length).toBeGreaterThanOrEqual(40);
    const ids = new Set<string>();
    let memberCount = 0;
    const posesSeen = new Set<string>();
    const registersSeen = new Set<string>();
    for (const cluster of SYNONYM_CLUSTERS) {
      expect(ids.has(cluster.id), cluster.id).toBe(false);
      ids.add(cluster.id);
      expect(cluster.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(cluster.label.length).toBeGreaterThan(1);
      expect(cluster.sense.length).toBeGreaterThan(15);
      expect(SYNONYM_POSES).toContain(cluster.pos);
      expect(cluster.source).toBe("built-in");
      expect(cluster.members.length).toBeGreaterThanOrEqual(7);
      posesSeen.add(cluster.pos);
      const terms = new Set<string>();
      const intensities = cluster.members.map((m) => m.intensity);
      // Every cluster is a gradable scale, not one shade repeated.
      expect(
        Math.max(...intensities) - Math.min(...intensities),
        cluster.id,
      ).toBeGreaterThanOrEqual(1);
      for (const member of cluster.members) {
        memberCount += 1;
        expect(member.term, cluster.id).toBe(
          normalizeSynonymTerm(member.term),
        );
        expect(terms.has(member.term), `${cluster.id}:${member.term}`)
          .toBe(false);
        terms.add(member.term);
        expect(member.intensity).toBeGreaterThanOrEqual(1);
        expect(member.intensity).toBeLessThanOrEqual(5);
        expect(member.formality).toBeGreaterThanOrEqual(-2);
        expect(member.formality).toBeLessThanOrEqual(2);
        expect(member.valence).toBeGreaterThanOrEqual(-2);
        expect(member.valence).toBeLessThanOrEqual(2);
        expect(member.specificity).toBeGreaterThanOrEqual(1);
        expect(member.specificity).toBeLessThanOrEqual(5);
        expect(SYNONYM_REGISTERS).toContain(member.register);
        expect(member.note.length, member.term).toBeGreaterThan(20);
        expect(member.source).toBe("built-in");
        registersSeen.add(member.register);
      }
    }
    expect(memberCount).toBeGreaterThanOrEqual(320);
    // Adjective/verb/noun/adverb clusters all ship; phrase members
    // live inside their sense clusters (fed up, pass away).
    for (const pos of ["adjective", "verb", "noun", "adverb"]) {
      expect(posesSeen.has(pos), pos).toBe(true);
    }
    for (const register of SYNONYM_REGISTERS) {
      expect(registersSeen.has(register), register).toBe(true);
    }
    // Polysemy is represented, not flattened: cold is temperature
    // and manner, big is size and importance.
    expect(synonymClustersFor("cold").map((c) => c.id)).toEqual([
      "cold",
      "distant",
    ]);
    expect(synonymClustersFor("big").map((c) => c.id)).toEqual([
      "big",
      "important",
    ]);
  });

  it("dimensions describe their scales", () => {
    expect(SYNONYM_DIMENSIONS.map((d) => d.dimension)).toEqual([
      "intensity",
      "formality",
      "valence",
      "specificity",
    ]);
    for (const info of SYNONYM_DIMENSIONS) {
      expect(info.max).toBeGreaterThan(info.min);
      expect(info.description.length).toBeGreaterThan(30);
      expect(info.lowLabel.length).toBeGreaterThan(2);
      expect(info.highLabel.length).toBeGreaterThan(2);
    }
  });

  it("confusable pairs are unique and explained", () => {
    expect(CONFUSABLE_SYNONYM_PAIRS.length).toBeGreaterThanOrEqual(20);
    const seen = new Set<string>();
    for (const pair of CONFUSABLE_SYNONYM_PAIRS) {
      const key = [pair.a, pair.b].sort().join("|");
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      expect(pair.a).not.toBe(pair.b);
      expect(pair.distinction.length).toBeGreaterThan(30);
    }
    expect(confusablesFor("notorious")[0].a).toBe("famous");
    expect(confusablesFor("house").map((p) => p.b)).toContain("home");
    expect(confusablesFor("angry")).toEqual([]);
  });
});

describe("normalizing + sanitizing", () => {
  it("folds case, hyphens, curly apostrophes, and punctuation", () => {
    expect(normalizeSynonymTerm("  Well-Off! ")).toBe("well off");
    expect(normalizeSynonymTerm("Child’s Play")).toBe("child's play");
    expect(normalizeSynonymTerm("FED   UP")).toBe("fed up");
    expect(normalizeSynonymTerm("...")).toBe("");
  });

  it("sanitizes caller lexicon: clamps, drops junk, last wins", () => {
    const clean = sanitizeSynonymLexicon([
      { clusterId: "Angry!", term: " Mad ", intensity: 99, valence: -9 },
      { clusterId: "angry", term: "mad", intensity: 1, note: "  mine  " },
      { clusterId: "", term: "x" },
      { term: "no cluster" },
      "junk",
      { clusterId: "grief", term: "raw", register: "bogus", pos: "noun" },
    ]);
    expect(clean).toHaveLength(2);
    const mad = clean.find((e) => e.term === "mad")!;
    expect(mad.clusterId).toBe("angry");
    expect(mad.intensity).toBe(1);
    expect(mad.note).toBe("mine");
    const raw = clean.find((e) => e.term === "raw")!;
    expect(raw.register).toBeUndefined();
    expect(raw.pos).toBe("noun");
    expect(raw.intensity).toBe(3);
    expect(sanitizeSynonymLexicon("nope")).toEqual([]);
    expect(sanitizeSynonymLexicon(null)).toEqual([]);
  });

  it("caller members replace built-ins and can add clusters", () => {
    const options = {
      lexicon: [
        {
          clusterId: "angry",
          term: "mad",
          intensity: 5,
          formality: 0,
          valence: -2,
          specificity: 5,
          note: "In my narrator's mouth, mad is the extreme word.",
        },
        {
          clusterId: "grief",
          label: "Grief",
          pos: "noun" as const,
          sense: "Deep sorrow after a loss.",
          term: "ache",
          intensity: 3,
        },
        { clusterId: "grief", term: "hollow", intensity: 4 },
      ],
    };
    const reading = synonymReading("mad", options);
    expect(reading.memberships[0].member.intensity).toBe(5);
    expect(reading.memberships[0].member.source).toBe("caller");
    // Built-in table itself is untouched.
    expect(synonymReading("mad").memberships[0].member.intensity).toBe(3);
    expect(synonymsFor("ache", options).map((c) => c.term)).toEqual([
      "hollow",
    ]);
    expect(synonymClustersFor("ache", options)[0].source).toBe("caller");
  });
});

describe("shade distance", () => {
  it("weights intensity and valence double", () => {
    const base = { intensity: 3, formality: 0, valence: 0, specificity: 3 };
    expect(synonymShadeDistance(base, base)).toBe(0);
    expect(synonymShadeDistance(base, { ...base, intensity: 4 })).toBe(2);
    expect(synonymShadeDistance(base, { ...base, valence: -1 })).toBe(2);
    expect(synonymShadeDistance(base, { ...base, formality: 1 })).toBe(1);
    expect(synonymShadeDistance(base, { ...base, specificity: 5 })).toBe(2);
  });
});

describe("single-term reading", () => {
  it("ranks neighbours by shade distance with reasons", () => {
    const reading = synonymReading("angry");
    expect(reading.known).toBe(true);
    expect(reading.ambiguous).toBe(false);
    const membership = reading.memberships[0];
    expect(membership.clusterId).toBe("angry");
    expect(membership.neighbours[0].term).toBe("mad");
    expect(membership.neighbours[0].distance).toBe(2);
    expect(membership.neighbours[0].reasons).toContain("more casual");
    const distances = membership.neighbours.map((n) => n.distance);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(reading.summary.join(" ")).toContain("Closest shade neighbour");
    expect(reading.caveats.join(" ")).toContain("not interchangeable");
  });

  it("keeps polysemous senses separate", () => {
    const reading = synonymReading("Cold");
    expect(reading.ambiguous).toBe(true);
    expect(reading.memberships.map((m) => m.clusterId)).toEqual([
      "cold",
      "distant",
    ]);
    expect(reading.summary.join(" ")).toContain("different senses");
  });

  it("unknown terms stay unknown, confusables still surface", () => {
    const reading = synonymReading("notorious");
    expect(reading.known).toBe(false);
    expect(reading.memberships).toEqual([]);
    expect(reading.confusables).toHaveLength(1);
    expect(reading.summary.join(" ")).toContain("not in the synonym tables");
    expect(synonymReading("").summary[0]).toContain("Nothing word-like");
    expect(synonymsFor("notorious")).toEqual([]);
  });
});

describe("ranked candidates", () => {
  it("defaults to closest shade; targets redirect the ranking", () => {
    expect(synonymsFor("angry")[0].term).toBe("mad");
    const hotter = synonymsFor("angry", { targetIntensity: 5 });
    expect(hotter[0].term).toBe("furious");
    const milderFormal = synonymsFor("angry", {
      targetIntensity: 2,
      targetFormality: 1,
    });
    expect(["annoyed", "cross"]).toContain(milderFormal[0].term);
    // Query excluded by default, included on request.
    expect(synonymsFor("angry").map((c) => c.term)).not.toContain("angry");
    expect(
      synonymsFor("angry", { includeQuery: true }).map((c) => c.term),
    ).toContain("angry");
  });

  it("honours cluster pinning, distance cap, register and pos filters", () => {
    const distant = synonymsFor("cold", { clusterId: "distant" });
    expect(distant.every((c) => c.clusterId === "distant")).toBe(true);
    expect(distant.map((c) => c.term)).toContain("hostile");
    expect(distant.map((c) => c.term)).not.toContain("freezing");
    expect(
      synonymsFor("angry", { maxDistance: 2 }).map((c) => c.term),
    ).toEqual(["mad"]);
    const formal = synonymsFor("angry", { registers: ["formal"] });
    expect(formal.map((c) => c.term).sort()).toEqual(["enraged", "irate"]);
    expect(synonymsFor("angry", { poses: ["noun"] })).toEqual([]);
    expect(synonymsFor("angry", { maxResults: 3 })).toHaveLength(3);
    expect(synonymsFor("angry", { maxResults: 0 })).toEqual([]);
  });

  it("dedupes candidates across a polysemous query's clusters", () => {
    const candidates = synonymsFor("cold");
    const terms = candidates.map((c) => c.term);
    expect(new Set(terms).size).toBe(terms.length);
    // icy lives in both cold clusters; it appears once.
    expect(terms.filter((t) => t === "icy")).toHaveLength(1);
  });

  it("scale orders a cluster by the chosen dimension", () => {
    const scale = synonymScale("angry");
    const intensities = scale.map((m) => m.intensity);
    expect(intensities).toEqual([...intensities].sort((a, b) => a - b));
    expect(scale[0].term).toBe("annoyed");
    expect(scale[scale.length - 1].intensity).toBe(5);
    // A term resolves to its first cluster; unknown resolves empty.
    expect(synonymScale("furious").map((m) => m.term)).toContain("angry");
    expect(synonymScale("notorious")).toEqual([]);
    const byFormality = synonymScale("buy", "formality");
    const formalities = byFormality.map((m) => m.formality);
    expect(formalities).toEqual([...formalities].sort((a, b) => a - b));
  });

  it("searches clusters by member, label, and note keywords", () => {
    expect(searchSynonymClusters("furious").map((c) => c.id)).toContain(
      "angry",
    );
    expect(searchSynonymClusters("money slang").map((c) => c.id)).toContain(
      "money",
    );
    expect(searchSynonymClusters("")).toEqual([]);
    expect(searchSynonymClusters("zzzznotaword")).toEqual([]);
  });
});

describe("comparison", () => {
  it("classifies close, distinct, and far shades", () => {
    const close = compareSynonyms("angry", "mad");
    expect(close.relation).toBe("close-shade");
    expect(close.closest?.distance).toBe(2);
    expect(close.closest?.delta.formality).toBe(-1);

    const distinct = compareSynonyms("house", "home");
    expect(distinct.relation).toBe("distinct-shade");
    expect(distinct.sharedClusters[0].clusterId).toBe("house-home");
    // The confusable note rides along even with a shared cluster.
    expect(distinct.confusable?.a).toBe("house");
    expect(distinct.summary.join(" ")).toContain("Confusable pair");

    const far = compareSynonyms("angry", "furious");
    expect(far.relation).toBe("far-shade");
    expect(far.closest?.reasons).toContain("much more intense");
  });

  it("separates different clusters, confusables, same, and unknown", () => {
    expect(compareSynonyms("angry", "happy").relation).toBe(
      "different-clusters",
    );
    const confusable = compareSynonyms("famous", "notorious");
    expect(confusable.relation).toBe("confusable-pair");
    expect(confusable.closest).toBeNull();
    expect(compareSynonyms("angry", "ANGRY").relation).toBe("same-term");
    const unknown = compareSynonyms("angry", "flibberty");
    expect(unknown.relation).toBe("unknown");
    expect(unknown.summary.join(" ")).toContain("flibberty");
    expect(compareSynonyms("", "").relation).toBe("unknown");
  });
});

describe("substitution assessment", () => {
  it("reports shade shifts and register moves", () => {
    const assessment = assessSubstitution("angry", "furious");
    expect(assessment.fit).toBe("shade-shift");
    expect(assessment.shifts.join(" ")).toContain("much more intense");

    const register = assessSubstitution("buy", "purchase");
    expect(register.shifts.join(" ")).toContain(
      "Register moves from neutral to formal",
    );

    const flip = assessSubstitution("comfortable", "filthy rich");
    expect(flip.shifts.join(" ")).toContain("Connotation flips sign");
    expect(flip.formChecks.join(" ")).toContain("is a phrase");
  });

  it("flags sense risk: no shared cluster, confusable, pos mismatch", () => {
    expect(assessSubstitution("angry", "happy").fit).toBe("sense-risk");
    const confusable = assessSubstitution("imply", "infer");
    expect(confusable.fit).toBe("sense-risk");
    expect(confusable.shifts.join(" ")).toContain("Confusable pair");
    const pos = assessSubstitution("big", "money");
    expect(pos.fit).toBe("sense-risk");
    expect(pos.shifts.join(" ")).toContain("Part of speech differs");
    expect(assessSubstitution("angry", "angry").fit).toBe("same-term");
    expect(assessSubstitution("angry", "flibberty").fit).toBe("unknown");
    expect(assessSubstitution("angry", "mad").fit).toBe("close-shade");
  });

  it("checks article, capitalization, and inflection in context", () => {
    const article = assessSubstitution("angry", "mad", "An angry letter.");
    expect(article.formChecks.join(" ")).toContain(
      'Article changes: "an angry" becomes "a mad"',
    );
    const capital = assessSubstitution("angry", "furious", "Angry words.");
    expect(capital.formChecks.join(" ")).toContain("Capitalization");
    const missing = assessSubstitution("angry", "mad", "No match here.");
    expect(missing.formChecks.join(" ")).toContain("not found");
    const inflection = assessSubstitution("walked", "stroll");
    expect(inflection.formChecks.join(" ")).toContain("Inflection differs");
    // Member cautions surface: pass away is for people.
    const caution = assessSubstitution("die", "pass away");
    expect(caution.shifts.join(" ")).toContain("For people");
  });
});

describe("annotating flat candidate lists", () => {
  it("keeps unknown candidates, orders shared sense first", () => {
    const annotated = annotateSynonymCandidates("angry", [
      { word: "furious", pos: ["adjective"] },
      { word: "flibberty" },
      { word: "house" },
      { word: "mad" },
      { word: "mad" },
      { word: "angry" },
    ]);
    expect(annotated.map((a) => a.term)).toEqual([
      "mad",
      "furious",
      "house",
      "flibberty",
    ]);
    expect(annotated[0].status).toBe("shared-sense");
    expect(annotated[0].candidate?.distance).toBe(2);
    expect(annotated[2].status).toBe("listed-elsewhere");
    expect(annotated[2].clusterLabels).toContain("House / home");
    expect(annotated[3].status).toBe("unknown-shade");
    expect(annotated[3].note).toContain("candidate kept");
    expect(annotated[1].sourcePos).toEqual(["adjective"]);
  });
});

describe("tokenizing", () => {
  it("keeps offsets exact and tracks lines and sentences", () => {
    const text = "Well-off, don't wait.\nCold hands!";
    const tokens = tokenizeSynonymText(text);
    expect(tokens.map((t) => t.normalized)).toEqual([
      "well",
      "off",
      "don't",
      "wait",
      "cold",
      "hands",
    ]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
    expect(tokens[4].lineIndex).toBe(1);
    expect(tokens[4].sentenceIndex).toBe(1);
    expect(tokenizeSynonymText("")).toEqual([]);
  });
});

describe("passage profile", () => {
  const PASSAGE =
    "She was angry, then furious, then angry again. " +
    "The big house felt cold and the cold wind kept coming.";

  it("counts hits, clusters, variation, and ambiguity", () => {
    const profile = analyzeSynonyms(PASSAGE);
    expect(profile.hitCount).toBe(7);
    expect(profile.distinctTerms).toBe(5);
    expect(profile.distinctClusters).toBe(4);
    // big (size/importance) + cold x2 (temperature/manner).
    expect(profile.ambiguousHitCount).toBe(3);
    const angry = profile.clusters.find((c) => c.clusterId === "angry")!;
    expect(angry.count).toBe(3);
    expect(angry.distinctTerms).toBe(2);
    expect(angry.forms[0]).toEqual({
      term: "angry",
      clusterId: "angry",
      count: 2,
    });
    expect(profile.variedClusterShare).toBe(0.25);
    expect(profile.repeatHitShare).toBe(0.286);
    expect(profile.markedTokenCount).toBe(7);
    expect(profile.markedTokenShare).toBe(
      Math.round((7 / profile.wordCount) * 1000) / 1000,
    );
    expect(profile.meanIntensity).not.toBeNull();
    expect(
      profile.registers.reduce((sum, r) => sum + r.count, 0),
    ).toBe(profile.hitCount);
    expect(profile.registers).toHaveLength(SYNONYM_REGISTERS.length);
    for (const occurrence of profile.occurrences) {
      expect(PASSAGE.slice(occurrence.start, occurrence.end)).toBe(
        occurrence.text,
      );
    }
    const coldHit = profile.occurrences.find((o) => o.term === "cold")!;
    expect(coldHit.ambiguous).toBe(true);
    expect(coldHit.clusterIds).toEqual(["cold", "distant"]);
    expect(profile.summary.join(" ")).toContain("Most-drawn cluster: Angry");
  });

  it("matches phrase members across hyphen and space spellings", () => {
    const text = "The well-off family was fed up; grandpa passed away. " +
      "Actually he will pass away in the story she told.";
    const profile = analyzeSynonyms(text);
    const terms = profile.occurrences.map((o) => o.term);
    expect(terms).toContain("well off");
    expect(terms).toContain("fed up");
    expect(terms).toContain("pass away");
    // No lemmatization: "passed away" is not the listed form.
    expect(terms.filter((t) => t === "pass away")).toHaveLength(1);
    const wellOff = profile.occurrences.find((o) => o.term === "well off")!;
    expect(wellOff.text).toBe("well-off");
  });

  it("handles empty, no-hit, small-sample, and caps honestly", () => {
    const empty = analyzeSynonyms("");
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.hitCount).toBe(0);
    expect(empty.meanIntensity).toBeNull();
    expect(empty.markedTokenShare).toBeNull();

    const noHit = analyzeSynonyms("Zqx jkv wobblefratz snizzle.");
    expect(noHit.hitCount).toBe(0);
    expect(noHit.summary.join(" ")).toContain("table boundary");

    expect(analyzeSynonyms(PASSAGE).sampleStatus).toBe("small-sample");
    const long = analyzeSynonyms(
      Array.from({ length: 60 }, () => "angry").join(" "),
    );
    expect(long.sampleStatus).toBe("sample");
    expect(long.hitCount).toBe(60);
    expect(long.repeatHitShare).toBe(0.983);

    const capped = analyzeSynonyms(PASSAGE, { maxOccurrences: 2 });
    expect(capped.occurrences).toHaveLength(2);
    expect(capped.occurrencesTruncated).toBe(true);
    expect(capped.hitCount).toBe(7);

    const wordCapped = analyzeSynonyms(PASSAGE, { maxWords: 5 });
    expect(wordCapped.truncatedByWordCap).toBe(true);
    expect(wordCapped.wordCount).toBe(5);
    expect(wordCapped.summary.join(" ")).toContain("word cap");
  });

  it("is deterministic and caller lexicon reaches the profile", () => {
    expect(analyzeSynonyms(PASSAGE)).toEqual(analyzeSynonyms(PASSAGE));
    const profile = analyzeSynonyms("A raw ache, a hollow ache.", {
      lexicon: [
        { clusterId: "grief", label: "Grief", pos: "noun", term: "ache" },
        { clusterId: "grief", term: "hollow" },
      ],
    });
    // hollow also sits in no built-in cluster; ache is caller-only.
    const grief = profile.clusters.find((c) => c.clusterId === "grief")!;
    expect(grief.count).toBe(3);
    expect(grief.distinctTerms).toBe(2);
  });
});

describe("segments", () => {
  it("profiles segments and reports shared clusters", () => {
    const result = analyzeSynonymSegments([
      { label: "Verse", text: "I was angry at the cold house." },
      { label: "Chorus", text: "Furious now, angry at the world." },
      { label: "Bridge", text: "A happy, cheerful morning." },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Verse",
      "Chorus",
      "Bridge",
    ]);
    const shared = result.sharedClusters.find(
      (c) => c.clusterId === "angry",
    )!;
    expect(shared.segmentLabels).toEqual(["Verse", "Chorus"]);
    expect(shared.totalCount).toBe(3);
    expect(
      result.sharedClusters.map((c) => c.clusterId),
    ).not.toContain("happy");
  });

  it("sanitizes segment input", () => {
    expect(
      sanitizeSynonymSegments([
        { label: " Verse ", text: "angry" },
        { label: "", text: "x" },
        { label: "No text" },
        "junk",
      ]),
    ).toEqual([{ label: "Verse", text: "angry" }]);
    expect(sanitizeSynonymSegments(null)).toEqual([]);
    expect(analyzeSynonymSegments([]).segments).toEqual([]);
  });
});
