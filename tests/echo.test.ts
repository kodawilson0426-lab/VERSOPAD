// Echo & crutch-word finder (plan §3.2): near-repetition of content
// words and 2–3 word phrases inside an adjustable window, function
// words set aside, section attribution, personal watchlist, and
// INTENTIONAL marking. Descriptive only — rows say a word returns
// nearby; nothing here grades the return.
import { describe, expect, it } from "vitest";
import {
  analyzeEcho,
  DEFAULT_ECHO_WINDOW_WORDS,
  normalizeEchoWord,
} from "../src/engine/echo";

/** Unique filler words (letters only) so filler never echoes itself. */
function filler(count: number): string {
  const words: string[] = [];
  for (let i = 0; i < count; i += 1) {
    let n = i;
    let suffix = "";
    do {
      suffix = String.fromCharCode(97 + (n % 26)) + suffix;
      n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    words.push(`filler${suffix}`);
  }
  return words.join(" ");
}

describe("echo finder", () => {
  it("finds chorus/refrain echoes with section attribution", () => {
    const chorus = "we carry the lantern through the harbor rain";
    const result = analyzeEcho({
      sections: [
        { label: "Verse 1", text: "a quiet road and a borrowed coat" },
        { label: "Chorus", text: chorus },
        { label: "Verse 2", text: "the ferry bell at closing time" },
        { label: "Chorus", text: chorus },
      ],
    });
    const lantern = result.words.find((row) => row.normalized === "lantern");
    expect(lantern).toBeDefined();
    expect(lantern?.count).toBe(2);
    expect(lantern?.sections).toEqual([{ sectionId: "Chorus", sectionLabel: "Chorus", count: 2 }]);
    expect(lantern?.occurrences.map((o) => o.sectionLabel)).toEqual(["Chorus", "Chorus"]);
    const phrase = result.phrases.find((row) => row.normalized === "carry the lantern");
    expect(phrase?.count).toBe(2);
    expect(phrase?.key).toBe("phrase:carry the lantern");
  });

  it("excludes function words from word rows", () => {
    const result = analyzeEcho({
      text: "the and of the and of the shadow and the shadow of the",
    });
    const normalized = result.words.map((row) => row.normalized);
    expect(normalized).toContain("shadow");
    for (const fn of ["the", "and", "of"]) expect(normalized).not.toContain(fn);
    // Phrases made only of function words are set aside too.
    for (const row of result.phrases) {
      expect(row.normalized).not.toMatch(/^(the|and|of)( (the|and|of))+$/);
    }
  });

  it("honours the window: far returns are not echoes until it widens", () => {
    const text = `lantern ${filler(200)} lantern`;
    const near = analyzeEcho({ text });
    expect(near.windowWords).toBe(DEFAULT_ECHO_WINDOW_WORDS);
    expect(near.words.find((row) => row.normalized === "lantern")).toBeUndefined();

    const wide = analyzeEcho({ text }, { windowWords: 300 });
    const lantern = wide.words.find((row) => row.normalized === "lantern");
    expect(lantern?.count).toBe(2);
    expect(lantern?.closestGapWords).toBe(201);
    expect(lantern?.nearbyPairs).toBe(1);

    // Boundary: a return exactly at the window edge counts.
    const edge = analyzeEcho(
      { text: `lantern ${filler(9)} lantern` },
      { windowWords: 10 },
    );
    expect(edge.words.find((row) => row.normalized === "lantern")?.closestGapWords).toBe(10);
    const pastEdge = analyzeEcho(
      { text: `lantern ${filler(9)} lantern` },
      { windowWords: 9 },
    );
    expect(pastEdge.words.find((row) => row.normalized === "lantern")).toBeUndefined();
  });

  it("finds repeated 2- and 3-word phrases, folding contained bigrams", () => {
    const result = analyzeEcho({
      text: [
        "in the dark we waited",
        "silver river silver river running",
        "in the dark we sang",
      ].join("\n"),
    });
    const trigram = result.phrases.find((row) => row.normalized === "in the dark");
    expect(trigram?.count).toBe(2);
    // "the dark" / "in the" live wholly inside the trigram: not listed twice.
    expect(result.phrases.find((row) => row.normalized === "the dark")).toBeUndefined();
    expect(result.phrases.find((row) => row.normalized === "in the")).toBeUndefined();
    // A standalone bigram still lists.
    expect(result.phrases.find((row) => row.normalized === "silver river")?.count).toBe(2);
    // Phrases do not cross line boundaries.
    expect(result.phrases.find((row) => row.normalized === "waited silver")).toBeUndefined();
  });

  it("folds plurals and possessives, shows the written form", () => {
    const result = analyzeEcho({
      text: "Shadows gather. The shadow's edge, one shadow more.",
    });
    const shadow = result.words.find((row) => row.normalized === "shadow");
    expect(shadow?.count).toBe(3);
    expect(shadow?.display).toBe("Shadows");
    expect(normalizeEchoWord("cities")).toBe("city");
    expect(normalizeEchoWord("classes")).toBe("class");
    expect(normalizeEchoWord("glass")).toBe("glass");
  });

  it("counts the personal watchlist exactly, function words and zeros included", () => {
    const result = analyzeEcho(
      { text: "just a little light, just enough light" },
      { watchlist: ["just", "really", "little light", "just"] },
    );
    expect(result.watchlist).toHaveLength(3); // duplicate folded
    const [just, really, littleLight] = result.watchlist;
    expect(just.count).toBe(2);
    expect(just.closestGapWords).toBe(4);
    expect(really.count).toBe(0);
    expect(really.closestGapWords).toBeNull();
    expect(littleLight.count).toBe(1);
  });

  it("marks INTENTIONAL rows by key without dropping them", () => {
    const result = analyzeEcho(
      { text: "lantern light, lantern light" },
      { intentionalKeys: ["word:lantern"] },
    );
    expect(result.words.find((row) => row.key === "word:lantern")?.intentional).toBe(true);
    expect(result.words.find((row) => row.key === "word:light")?.intentional).toBe(false);
  });

  it("is deterministic and sorts closest return first", () => {
    const input = { text: "harbor bells and harbor light, bells again bells" };
    const first = analyzeEcho(input);
    const second = analyzeEcho(input);
    expect(second).toEqual(first);
    const gaps = first.rows.map((row) => row.closestGapWords);
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    expect(first.rows[0].normalized).toBe("bell"); // plural folded; returns 2 words later
    expect(first.rows[0].display).toBe("bells");
  });

  it("handles empty and single-word input plainly", () => {
    const empty = analyzeEcho({ text: "" });
    expect(empty.totalWords).toBe(0);
    expect(empty.rows).toEqual([]);
    const single = analyzeEcho({ sections: [{ label: "Chorus", text: "lantern" }] });
    expect(single.totalWords).toBe(1);
    expect(single.rows).toEqual([]);
  });
});
