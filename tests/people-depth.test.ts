/*
 * Wave 25 lane 4 tests: people depth (peopleDepth.ts).
 * Anchors: a person exists only when the writer marked them (fields
 * or namespaced tags, `person:` matching the memory/dream/timeline
 * spelling) — titles and body text are never scanned for names, no
 * contact details are read, labels are never merged on suspicion,
 * relation/presence/contact/context are declared words with custom
 * values kept as written and nothing inferred from the label,
 * private entries count by existence and sit in no trace with
 * exclusions stated, the primary-name sequence describes the order
 * of marks rather than contact, quiet stretches subtract nothing
 * and returns are counted as returns, and there is no score,
 * ranking, closeness measure, schedule pressure, or efficacy claim
 * anywhere in the result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  PEOPLE_CONTACTS,
  PEOPLE_CONTEXTS,
  PEOPLE_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  PEOPLE_DEPTH_DEFAULT_WINDOW_DAYS,
  PEOPLE_DEPTH_DISCLAIMER,
  PEOPLE_PRESENCES,
  PEOPLE_PROMPTS,
  PEOPLE_RELATIONS,
  displayPersonLabel,
  extractPeopleMarks,
  filterPeopleEntries,
  isPeopleMarkedEntry,
  normalizePeopleContact,
  normalizePeopleContext,
  normalizePeoplePresence,
  normalizePeopleRelation,
  normalizePersonLabel,
  peopleContactTagFor,
  peopleContextTagFor,
  peopleDepth,
  peopleDepthChart,
  peopleDepthText,
  peopleGroupTagFor,
  peopleHourBandForHour,
  peopleLocalHour,
  peopleMarkerTagFor,
  peoplePresenceTagFor,
  peoplePromptForDate,
  peopleRelationTagFor,
  peopleWeekdayOf,
  personTagFor,
  profilePeopleEntry,
  profilePeopleText,
  type PeopleEntry,
} from "../src/journal/peopleDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
/** Epoch ms for a local EST wall-clock time (fixtures avoid DST days
 *  for hour assertions; dates hold in EDT too at these hours). */
const at = (date: string, hour = 12, minute = 0): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5, minute);
};
let seq = 0;
const entry = (
  date: string,
  hour: number,
  extra: Partial<PeopleEntry> = {},
): PeopleEntry => ({
  id: `people-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: PeopleEntry[], options = {}) =>
  peopleDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Ten marked readable entries (nine naming someone), one unmarked
 * readable entry full of names, and one private entry carrying
 * people tags. Primary sequence: sam, sam, aunt-r, aunt-r, mara,
 * sam, sam, mara, the-night-nurse.
 */
const mainFixture = (): PeopleEntry[] => [
  entry("2026-09-01", 7, {
    people: "Sam",
    peopleRelation: "friend",
    peoplePresence: "present",
    peopleContact: "in person",
    peopleContext: "home",
    peopleGroup: "porch crew",
    peopleMarker: "brought soup",
    mood: "quiet",
    energy: 2,
    methodId: "freewrite",
    bodyText: "- kettle\n- window light",
  }),
  entry("2026-09-03", 7, {
    tags: [
      "person:sam",
      "person-relation:friend",
      "person-presence:present",
      "mood:quiet",
    ],
  }),
  entry("2026-10-05", 9, {
    people: ["Aunt R", "Sam"],
    peopleRelation: "family",
    peoplePresence: "present",
    peopleContext: "gathering",
    peopleGroup: "cousins",
    peopleMarker: "birthday",
    mood: "hopeful",
    energy: 4,
  }),
  entry("2026-10-06", 12, {
    tags: ["people:aunt-r", "person-presence:remote", "person-contact:call"],
  }),
  entry("2026-11-02", 18, {
    people: "Mara",
    peopleRelation: "colleague",
    peoplePresence: "present",
    peopleContext: "work",
    mood: "hopeful",
    energy: "wired",
  }),
  entry("2026-11-15", 12, { tags: ["person-presence:remembered"] }),
  entry("2026-11-20", 7, {
    people: "sam",
    peopleRelation: "friend",
    peoplePresence: "remote",
    peopleContact: "message",
    mood: "quiet",
  }),
  entry("2026-12-01", 7, {
    tags: [
      "person:sam",
      "person-relation:friend",
      "person-presence:present",
      "person-contact:in-person",
      "mood:quiet",
    ],
  }),
  entry("2026-12-03", 12, { people: ["mara", "sam"] }),
  entry("2026-12-10", 22, {
    people: "the night nurse",
    peopleRelation: "acquaintance",
    peoplePresence: "mentioned",
    peopleMarker: "kind voice",
    energy: 5,
    methodId: "freewrite",
    bodyText: "Sam and Mara and Aunt R in the story, names on the page",
  }),
  entry("2026-12-10", 9, {
    title: "Sam and Mara at Aunt R",
    bodyText: "friend family colleague neighbor, no marks declared",
  }),
  entry("2026-12-02", 7, {
    private: true,
    tags: ["person:secret-person", "person-marker:secret-marker", "mood:secret"],
  }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|works|effective|heals|improves|boosts|score|ranked|best person|worst person|favorite person|closest|closeness/i;

// ---------------------------------------------------------------------------
// labels + vocabularies
// ---------------------------------------------------------------------------

describe("people labels and vocabularies", () => {
  it("normalizes labels lightly and keeps the writer's words", () => {
    expect(normalizePersonLabel(" Aunt R ")).toBe("aunt-r");
    expect(normalizePersonLabel("@the_night nurse")).toBe("the-night-nurse");
    expect(normalizePersonLabel("#Mx  Lee")).toBe("mx-lee");
    expect(normalizePersonLabel("Renée")).toBe("renée");
    expect(normalizePersonLabel("")).toBeNull();
    expect(normalizePersonLabel("!!!")).toBeNull();
    expect(normalizePersonLabel("x".repeat(61))).toBeNull();
    expect(normalizePersonLabel(42)).toBeNull();
    expect(normalizePersonLabel(undefined)).toBeNull();
    // Near-miss labels are never merged on suspicion.
    expect(normalizePersonLabel("sam")).not.toBe(
      normalizePersonLabel("sam rivera"),
    );
    expect(normalizePersonLabel("mom")).not.toBe(normalizePersonLabel("mother"));
  });

  it("displays a label without pretending to recover a fuller name", () => {
    expect(displayPersonLabel("aunt-r")).toBe("Aunt r");
    expect(displayPersonLabel("the-night-nurse")).toBe("The night nurse");
    expect(displayPersonLabel("!!!")).toBe("");
  });

  it("folds relation aliases and leaves unknown relations custom", () => {
    expect(normalizePeopleRelation("coworker")).toBe("colleague");
    expect(normalizePeopleRelation("Co-Worker")).toBe("colleague");
    expect(normalizePeopleRelation("spouse")).toBe("partner");
    expect(normalizePeopleRelation("neighbour")).toBe("neighbor");
    expect(normalizePeopleRelation("chosen family")).toBeNull();
    expect(PEOPLE_RELATIONS).toContain("family");
    expect(new Set(PEOPLE_RELATIONS).size).toBe(PEOPLE_RELATIONS.length);
  });

  it("folds presence, contact, and context aliases", () => {
    expect(normalizePeoplePresence("with me")).toBe("present");
    expect(normalizePeoplePresence("in touch")).toBe("remote");
    expect(normalizePeoplePresence("in dreams")).toBeNull();
    expect(normalizePeopleContact("texting")).toBe("message");
    expect(normalizePeopleContact("face to face")).toBe("in-person");
    expect(normalizePeopleContact("postcard")).toBeNull();
    expect(normalizePeopleContext("party")).toBe("gathering");
    expect(normalizePeopleContext("rooftop")).toBeNull();
    expect(PEOPLE_PRESENCES).toEqual([
      "present",
      "remote",
      "remembered",
      "mentioned",
      "imagined",
    ]);
    expect(PEOPLE_CONTACTS).toContain("letter");
    expect(PEOPLE_CONTEXTS).toContain("neighborhood");
  });

  it("builds tags the extractor reads back", () => {
    expect(personTagFor()).toBe("people");
    expect(personTagFor("Aunt R")).toBe("person:aunt-r");
    expect(personTagFor("!!!")).toBeNull();
    expect(peopleRelationTagFor("coworker")).toBe("person-relation:colleague");
    expect(peopleRelationTagFor("chosen family")).toBe(
      "person-relation:chosen-family",
    );
    expect(peoplePresenceTagFor("with me")).toBe("person-presence:present");
    expect(peopleContactTagFor("texting")).toBe("person-contact:message");
    expect(peopleContextTagFor("party")).toBe("person-context:gathering");
    expect(peopleGroupTagFor("Book Club")).toBe("person-group:book-club");
    expect(peopleMarkerTagFor("brought soup")).toBe("person-marker:brought-soup");

    const marks = extractPeopleMarks(
      entry("2026-12-01", 7, {
        tags: [
          personTagFor("Aunt R") as string,
          peopleRelationTagFor("family") as string,
          peoplePresenceTagFor("present") as string,
          peopleContactTagFor("call") as string,
          peopleContextTagFor("home") as string,
          peopleGroupTagFor("cousins") as string,
          peopleMarkerTagFor("birthday") as string,
        ],
      }),
    );
    expect(marks.people).toEqual(["aunt-r"]);
    expect(marks.relation).toBe("family");
    expect(marks.presence).toBe("present");
    expect(marks.contact).toBe("call");
    expect(marks.context).toBe("home");
    expect(marks.groups).toEqual(["cousins"]);
    expect(marks.markers).toEqual(["birthday"]);
    expect(marks.source).toBe("tag");
  });
});

// ---------------------------------------------------------------------------
// mark extraction
// ---------------------------------------------------------------------------

describe("extractPeopleMarks", () => {
  it("merges fields and tags, first name primary, duplicates folded", () => {
    const marks = extractPeopleMarks(
      entry("2026-12-01", 7, {
        people: ["Sam", "Mara"],
        tags: ["person:sam", "people:aunt-r", "person-name:mara"],
      }),
    );
    expect(marks.people).toEqual(["sam", "mara", "aunt-r"]);
    expect(marks.primaryPerson).toBe("sam");
    expect(marks.isMarked).toBe(true);
    expect(marks.source).toBe("field-and-tag");
  });

  it("accepts every field spelling for named people", () => {
    const marks = extractPeopleMarks(
      entry("2026-12-01", 7, {
        declaredPerson: "sam",
        declaredPeople: ["mara"],
        personName: "aunt-r",
        personNames: ["mx-lee"],
      }),
    );
    expect(marks.people).toEqual(["sam", "mara", "aunt-r", "mx-lee"]);
    expect(marks.source).toBe("field");
  });

  it("reads the shared person: spelling other depth modules use", () => {
    // memoryDepth / dreamDepth / timelineDepth all write person:<label>;
    // the same writer declaration counts here.
    const marks = extractPeopleMarks(
      entry("2026-12-01", 7, { tags: ["person:sam", "people-relation:friend"] }),
    );
    expect(marks.people).toEqual(["sam"]);
    expect(marks.relation).toBe("friend");
  });

  it("keeps custom dimension words and reports extras, first wins", () => {
    const marks = extractPeopleMarks(
      entry("2026-12-01", 7, {
        people: "mx-lee",
        peopleRelation: "chosen family",
        peoplePresence: "in dreams",
        tags: [
          "person-relation:friend",
          "person-presence:present",
          "person-contact:postcard",
        ],
      }),
    );
    expect(marks.relation).toBeNull();
    expect(marks.customRelation).toBe("chosen-family");
    expect(marks.extraRelations).toEqual(["friend"]);
    expect(marks.customPresence).toBe("in-dreams");
    expect(marks.extraPresences).toEqual(["present"]);
    expect(marks.customContact).toBe("postcard");
  });

  it("infers nothing from the label itself", () => {
    const marks = extractPeopleMarks(
      entry("2026-12-01", 7, { people: "Dr Sam Friend Present" }),
    );
    expect(marks.people).toEqual(["dr-sam-friend-present"]);
    expect(marks.relation).toBeNull();
    expect(marks.presence).toBeNull();
    expect(marks.contact).toBeNull();
    expect(marks.context).toBeNull();
  });

  it("never scans title or body text for names", () => {
    const e = entry("2026-12-01", 7, {
      title: "Sam and Mara",
      bodyText: "person:sam people:mara, my friend and my brother called",
    });
    expect(extractPeopleMarks(e).isMarked).toBe(false);
    expect(isPeopleMarkedEntry(e)).toBe(false);
  });

  it("ignores contact details a caller passes along", () => {
    const e = {
      ...entry("2026-12-01", 7, { people: "sam" }),
      email: "sam@example.com",
      phone: "555-0100",
      address: "123 Example Street",
    } as PeopleEntry;
    const marks = extractPeopleMarks(e);
    expect(marks.people).toEqual(["sam"]);
    const depth = depthOf([e]);
    const serialized = JSON.stringify(depth);
    expect(serialized).not.toContain("example.com");
    expect(serialized).not.toContain("555-0100");
    expect(serialized).not.toContain("Example Street");
    expect(serialized).not.toContain("email");
  });

  it("bare marks count as marked without naming anyone", () => {
    expect(extractPeopleMarks(entry("2026-12-01", 7, { people: true })).isMarked).toBe(true);
    const tagged = extractPeopleMarks(entry("2026-12-01", 7, { tags: ["people"] }));
    expect(tagged.isMarked).toBe(true);
    expect(tagged.people).toEqual([]);
    expect(tagged.primaryPerson).toBeNull();
  });

  it("explicit people:false overrides every other mark", () => {
    const marks = extractPeopleMarks(
      entry("2026-12-01", 7, {
        people: false,
        peopleRelation: "friend",
        tags: ["person:sam", "person-marker:soup"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.source).toBe("explicit-off");
    expect(marks.people).toEqual([]);
    expect(marks.markers).toEqual([]);
  });

  it("private entries return empty marks, fields and tags unread", () => {
    const marks = extractPeopleMarks(
      entry("2026-12-01", 7, {
        private: true,
        people: "secret person",
        tags: ["person:secret-person"],
      }),
    );
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.source).toBe("private");
    expect(marks.isMarked).toBe(false);
    expect(marks.people).toEqual([]);
    const locked = extractPeopleMarks(
      entry("2026-12-01", 7, { locked: true, people: "secret person" }),
    );
    expect(locked.withheldPrivate).toBe(true);
  });

  it("invalid marks are stated, and an invalid-only entry is unmarked", () => {
    const marks = extractPeopleMarks(
      entry("2026-12-01", 7, { tags: ["person:!!!", "person-relation:"] }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.invalidMarks).toEqual(["person", "person-relation"]);
    expect(marks.source).toBe("tag");
  });

  it("per-entry caps truncate loudly, never silently", () => {
    const many = Array.from({ length: 14 }, (_, i) => `person-${i}`);
    const marks = extractPeopleMarks(entry("2026-12-01", 7, { people: many }));
    expect(marks.people).toHaveLength(12);
    expect(marks.truncatedMarks).toBe(2);
    const groups = extractPeopleMarks(
      entry("2026-12-01", 7, {
        peopleGroups: Array.from({ length: 10 }, (_, i) => `group-${i}`),
      }),
    );
    expect(groups.groups).toHaveLength(8);
    expect(groups.truncatedMarks).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// text profile, entry profile, prompts
// ---------------------------------------------------------------------------

describe("people text and entry profiles", () => {
  it("profiles structure by counts only", () => {
    const list = profilePeopleText("- kettle\n- window light");
    expect(list.shape).toBe("list");
    expect(list.words).toBe(5);
    expect(list.listLines).toBe(2);
    expect(list.lengthBand).toBe("note");
    expect(profilePeopleText("").shape).toBe("empty");
    expect(profilePeopleText("one line").shape).toBe("single-line");
    expect(profilePeopleText("first para\n\nsecond para").shape).toBe("paragraphs");
    expect(profilePeopleText("intro\n- item\nmore text").shape).toBe("mixed");
    const long = profilePeopleText(Array.from({ length: 500 }, () => "word").join(" "));
    expect(long.lengthBand).toBe("long");
    expect(profilePeopleText(undefined).words).toBe(0);
  });

  it("profiles clock facts in the stated time zone", () => {
    const profile = profilePeopleEntry(
      entry("2026-12-01", 7, { people: "sam", mood: "quiet", energy: 2 }),
      { timeZone: TZ },
    );
    expect(profile?.dateKey).toBe("2026-12-01");
    expect(profile?.monthKey).toBe("2026-12");
    expect(profile?.year).toBe(2026);
    expect(profile?.weekday).toBe(2); // Tuesday, 2026-12-01
    expect(peopleWeekdayOf("2026-09-01")).toBe(2);
    expect(profile?.hour).toBe(7);
    expect(profile?.hourBand).toBe("early-morning");
    expect(peopleHourBandForHour(0)).toBe("overnight");
    expect(peopleHourBandForHour(23)).toBe("late-evening");
    expect(peopleHourBandForHour(25)).toBe("overnight");
    expect(peopleLocalHour(at("2026-12-10", 22), TZ)).toBe(22);
    expect(profile?.moods).toEqual(["quiet"]);
    expect(profile?.energyRating).toBe(2);
  });

  it("returns null for private and bad-timestamp entries", () => {
    expect(
      profilePeopleEntry(entry("2026-12-01", 7, { private: true, people: "sam" })),
    ).toBeNull();
    const bad = { ...entry("2026-12-01", 7), createdAt: Number.NaN };
    expect(profilePeopleEntry(bad)).toBeNull();
  });

  it("filterPeopleEntries finds a person by any spelling, private excluded", () => {
    const found = filterPeopleEntries(mainFixture(), "SAM", { timeZone: TZ });
    expect(found.map((p) => p.dateKey)).toEqual([
      "2026-09-01",
      "2026-09-03",
      "2026-10-05",
      "2026-11-20",
      "2026-12-01",
      "2026-12-03",
    ]);
    expect(filterPeopleEntries(mainFixture(), "secret-person", { timeZone: TZ })).toEqual([]);
    expect(filterPeopleEntries(mainFixture(), "!!!")).toEqual([]);
  });

  it("prompts are deterministic per day and authored once each", () => {
    expect(peoplePromptForDate("2026-12-10")).toEqual(peoplePromptForDate("2026-12-10"));
    expect(peoplePromptForDate("not-a-date")).toBeNull();
    expect(peoplePromptForDate("2026-02-30")).toBeNull();
    expect(new Set(PEOPLE_PROMPTS.map((p) => p.id)).size).toBe(PEOPLE_PROMPTS.length);
    for (const prompt of PEOPLE_PROMPTS) {
      expect(prompt.text).not.toMatch(BANNED_COPY);
    }
  });
});

// ---------------------------------------------------------------------------
// aggregate: totals, traces, dimensions
// ---------------------------------------------------------------------------

describe("peopleDepth totals and traces", () => {
  it("counts marked, named, unmarked, and private plainly", () => {
    const depth = depthOf(mainFixture());
    expect(depth.today).toBe(TODAY);
    expect(depth.totalEntries).toBe(12);
    expect(depth.validEntries).toBe(12);
    expect(depth.invalidEntries).toBe(0);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.readableEntries).toBe(11);
    expect(depth.futureEntries).toBe(0);
    expect(depth.markedEntries).toBe(10);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.namedEntries).toBe(9);
    expect(depth.unnamedMarkedEntries).toBe(1);
    expect(depth.markedShare).toBe(0.9091);
    expect(depth.distinctPeople).toBe(4);
    expect(depth.writingDays).toBe(10);
    expect(depth.markedDays).toBe(10);
    expect(depth.firstDay).toBe("2026-09-01");
    expect(depth.lastDay).toBe("2026-12-10");
    expect(depth.firstMarkedDay).toBe("2026-09-01");
    expect(depth.lastMarkedDay).toBe("2026-12-10");
    expect(depth.markedSpanDays).toBe(100);
    expect(depth.totalWords).toBe(49);
    expect(depth.markedWords).toBe(42);
    expect(depth.medianMarkedWords).toBe(3);
    expect(depth.label).toContain("10 of 11 readable entries carry a people mark");
    expect(depth.label).toContain("naming 4 people across 9 entries");
    expect(depth.label).toContain("1 private entry is counted by existence only");
    expect(depth.disclaimer).toBe(PEOPLE_DEPTH_DISCLAIMER);
  });

  it("never leaks the private entry's marks into any result", () => {
    const depth = depthOf(mainFixture());
    const serialized = JSON.stringify(depth) + peopleDepthText(depth);
    expect(serialized).not.toContain("secret-person");
    expect(serialized).not.toContain("secret-marker");
    expect(serialized).not.toContain("secret");
  });

  it("traces the most-named person across days, words, and clock", () => {
    const depth = depthOf(mainFixture());
    expect(depth.people.map((p) => p.label)).toEqual([
      "sam",
      "aunt-r",
      "mara",
      "the-night-nurse",
    ]);
    const sam = depth.people[0];
    expect(sam.displayLabel).toBe("Sam");
    expect(sam.entries).toBe(6);
    expect(sam.primaryEntries).toBe(4);
    expect(sam.days).toBe(6);
    expect(sam.words).toBe(20);
    expect(sam.primaryWords).toBe(14);
    expect(sam.medianWords).toBe(3);
    expect(sam.shareOfMarked).toBe(0.6);
    expect(sam.shareOfNamed).toBe(0.6667);
    expect(sam.firstDay).toBe("2026-09-01");
    expect(sam.lastDay).toBe("2026-12-03");
    expect(sam.spanDays).toBe(93);
    expect(sam.daysSinceLast).toBe(7);
    expect(sam.activeMonths).toBe(4);
    expect(sam.years).toEqual([2026]);
    expect(sam.weekdayCounts).toEqual([0, 1, 2, 0, 2, 1, 0]);
    expect(sam.relations).toEqual([
      { label: "friend", entries: 4 },
      { label: "family", entries: 1 },
    ]);
    expect(sam.presences).toEqual([
      { label: "present", entries: 4 },
      { label: "remote", entries: 1 },
    ]);
    expect(sam.contacts).toEqual([
      { label: "in-person", entries: 2 },
      { label: "message", entries: 1 },
    ]);
    expect(sam.coNamed).toEqual([
      { label: "aunt-r", entries: 1 },
      { label: "mara", entries: 1 },
    ]);
    expect(sam.moods).toEqual([
      { label: "quiet", entries: 4 },
      { label: "hopeful", entries: 1 },
    ]);
    expect(sam.returns).toBe(2);
    expect(sam.longestQuietDays).toBe(46);
    const mara = depth.people[2];
    expect(mara.entries).toBe(2);
    expect(mara.primaryEntries).toBe(2);
    expect(mara.spanDays).toBe(31);
    expect(mara.returns).toBe(1);
    expect(mara.longestQuietDays).toBe(31);
    const nurse = depth.people[3];
    expect(nurse.entries).toBe(1);
    expect(nurse.primaryEntries).toBe(1);
    expect(nurse.longestQuietDays).toBeNull();
  });

  it("describes breadth without grading it", () => {
    const depth = depthOf(mainFixture());
    expect(depth.breadth.distinctPeople).toBe(4);
    expect(depth.breadth.mentions).toBe(11);
    expect(depth.breadth.mentionsPerNamedEntry).toBe(1.22);
    expect(depth.breadth.topPerson).toEqual({
      label: "sam",
      entries: 6,
      shareOfMentions: 0.5455,
    });
    expect(depth.breadth.breadthEquivalentPeople).toBe(2.69);
    expect(depth.breadth.singleEntryPeople).toBe(1);
    expect(depth.breadth.multiDayPeople).toBe(3);
  });

  it("keeps near-miss labels as separate people", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, { people: "sam" }),
      entry("2026-12-02", 7, { people: "Sam Rivera" }),
      entry("2026-12-03", 7, { people: "SAM" }),
    ]);
    expect(depth.distinctPeople).toBe(2);
    expect(depth.people.map((p) => [p.label, p.entries])).toEqual([
      ["sam", 2],
      ["sam-rivera", 1],
    ]);
  });

  it("reports declared dimensions with zero rows visible", () => {
    const depth = depthOf(mainFixture());
    const relation = Object.fromEntries(depth.relations.map((r) => [r.value, r]));
    expect(depth.relations).toHaveLength(PEOPLE_RELATIONS.length);
    expect(relation.friend.entries).toBe(4);
    expect(relation.friend.distinctPeople).toBe(1);
    expect(relation.friend.share).toBe(0.4);
    expect(relation.family.entries).toBe(1);
    expect(relation.colleague.entries).toBe(1);
    expect(relation.acquaintance.entries).toBe(1);
    expect(relation.partner.entries).toBe(0);
    expect(relation.partner.firstDay).toBeNull();
    const presence = Object.fromEntries(depth.presences.map((p) => [p.value, p]));
    expect(presence.present.entries).toBe(5);
    expect(presence.remote.entries).toBe(2);
    expect(presence.remembered.entries).toBe(1);
    expect(presence.mentioned.entries).toBe(1);
    expect(presence.imagined.entries).toBe(0);
    const contact = Object.fromEntries(depth.contacts.map((c) => [c.value, c]));
    expect(contact["in-person"].entries).toBe(2);
    expect(contact.call.entries).toBe(1);
    expect(contact.message.entries).toBe(1);
    expect(contact.letter.entries).toBe(0);
    const context = Object.fromEntries(depth.contexts.map((c) => [c.value, c]));
    expect(context.home.entries).toBe(1);
    expect(context.gathering.entries).toBe(1);
    expect(context.work.entries).toBe(1);
    expect(context.school.entries).toBe(0);
  });

  it("keeps custom dimension values as their own rows", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, {
        people: "mx-lee",
        peopleRelation: "chosen family",
        peoplePresence: "in dreams",
        peopleContact: "postcard",
        peopleContext: "rooftop",
      }),
      entry("2026-12-02", 7, { people: "mx-lee", peopleRelation: "chosen family" }),
    ]);
    const custom = depth.relations.find((r) => r.value === "chosen-family");
    expect(custom?.isCustom).toBe(true);
    expect(custom?.entries).toBe(2);
    expect(custom?.label).toBe("Chosen family");
    // Canonical rows keep vocabulary order, customs follow.
    expect(depth.relations[0].value).toBe("family");
    expect(depth.relations[depth.relations.length - 1].value).toBe("chosen-family");
    expect(depth.presences.find((p) => p.value === "in-dreams")?.entries).toBe(1);
    expect(depth.contacts.find((c) => c.value === "postcard")?.isCustom).toBe(true);
    expect(depth.contexts.find((c) => c.value === "rooftop")?.entries).toBe(1);
  });

  it("counts groups, markers, moods, energy, and methods as co-tags", () => {
    const depth = depthOf(mainFixture());
    expect(depth.groups.map((g) => g.label)).toEqual(["porch-crew", "cousins"]);
    expect(depth.groups[0]).toMatchObject({ entries: 1, days: 1, share: 0.1 });
    expect(depth.markers.map((m) => m.label)).toEqual([
      "brought-soup",
      "birthday",
      "kind-voice",
    ]);
    expect(depth.moodCoTags[0]).toMatchObject({ label: "quiet", entries: 4 });
    expect(depth.moodCoTags[1]).toMatchObject({ label: "hopeful", entries: 2 });
    expect(depth.energyLabels).toEqual([
      expect.objectContaining({ label: "wired", entries: 1 }),
    ]);
    expect(depth.energyRatings).toEqual({ entries: 3, mean: 3.67, median: 4 });
    expect(depth.methods).toEqual([
      expect.objectContaining({ label: "freewrite", entries: 2 }),
    ]);
  });
});

// ---------------------------------------------------------------------------
// focus, pairs, returns, periods, windows
// ---------------------------------------------------------------------------

describe("peopleDepth focus and time", () => {
  it("follows the primary name through entry order", () => {
    const depth = depthOf(mainFixture());
    const focus = depth.focus;
    expect(focus.sequenceEntries).toBe(9);
    expect(focus.steps).toBe(8);
    expect(focus.stays).toBe(3);
    expect(focus.turns).toBe(5);
    expect(focus.sameDayTurns).toBe(0);
    expect(focus.returnsAfterElsewhere).toBe(2);
    expect(focus.distinctPrimaryPeople).toBe(4);
    expect(focus.turnsTaken).toHaveLength(5);
    expect(focus.turnsTaken).toContainEqual({
      from: "mara",
      to: "sam",
      steps: 1,
      sameDaySteps: 0,
      firstDay: "2026-11-20",
      lastDay: "2026-11-20",
    });
    expect(focus.longestRun).toEqual({
      person: "sam",
      entries: 2,
      firstDay: "2026-09-01",
      lastDay: "2026-09-03",
    });
    expect(focus.currentRun).toEqual({
      person: "the-night-nurse",
      entries: 1,
      firstDay: "2026-12-10",
      lastDay: "2026-12-10",
    });
  });

  it("counts people named together as pairs", () => {
    const depth = depthOf(mainFixture());
    expect(depth.focus.coNamedEntries).toBe(2);
    expect(depth.focus.pairs).toEqual([
      {
        people: ["aunt-r", "sam"],
        entries: 1,
        days: 1,
        firstDay: "2026-10-05",
        lastDay: "2026-10-05",
      },
      {
        people: ["mara", "sam"],
        entries: 1,
        days: 1,
        firstDay: "2026-12-03",
        lastDay: "2026-12-03",
      },
    ]);
  });

  it("counts same-day turns and runs in a small sequence", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, { people: "sam" }),
      entry("2026-12-01", 12, { people: "mara" }),
      entry("2026-12-01", 18, { people: "mara" }),
      entry("2026-12-02", 7, { people: "sam" }),
    ]);
    expect(depth.focus.steps).toBe(3);
    expect(depth.focus.stays).toBe(1);
    expect(depth.focus.turns).toBe(2);
    expect(depth.focus.sameDayTurns).toBe(1);
    expect(depth.focus.returnsAfterElsewhere).toBe(1);
    expect(depth.focus.turnsTaken).toContainEqual(
      expect.objectContaining({ from: "sam", to: "mara", sameDaySteps: 1 }),
    );
    expect(depth.focus.longestRun?.person).toBe("mara");
    expect(depth.focus.currentRun?.person).toBe("sam");
  });

  it("counts returns after quiet stretches, threshold honored", () => {
    const depth = depthOf(mainFixture());
    expect(depth.returnAfterQuietDays).toBe(PEOPLE_DEPTH_DEFAULT_RETURN_QUIET_DAYS);
    expect(depth.returnCount).toBe(3);
    expect(depth.returns).toEqual([
      {
        person: "mara",
        returnedOn: "2026-12-03",
        previousDay: "2026-11-02",
        quietDays: 31,
      },
      {
        person: "sam",
        returnedOn: "2026-11-20",
        previousDay: "2026-10-05",
        quietDays: 46,
      },
      {
        person: "sam",
        returnedOn: "2026-10-05",
        previousDay: "2026-09-03",
        quietDays: 32,
      },
    ]);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 47 }).returnCount).toBe(0);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 46 }).returnCount).toBe(1);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 0 }).returnCount).toBe(0);
  });

  it("lays naming across months and years with first-named people", () => {
    const depth = depthOf(mainFixture());
    expect(depth.months.map((m) => m.monthKey)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(depth.months[0]).toMatchObject({
      markedEntries: 2,
      namedEntries: 2,
      distinctPeople: 1,
      newPeople: ["sam"],
    });
    expect(depth.months[1].newPeople).toEqual(["aunt-r"]);
    expect(depth.months[2]).toMatchObject({
      markedEntries: 3,
      namedEntries: 2,
      newPeople: ["mara"],
    });
    expect(depth.months[3].newPeople).toEqual(["the-night-nurse"]);
    expect(depth.years).toHaveLength(1);
    expect(depth.years[0]).toMatchObject({
      year: 2026,
      markedEntries: 10,
      namedEntries: 9,
      distinctPeople: 4,
    });
    expect(depth.years[0].newPeople).toEqual([
      "sam",
      "aunt-r",
      "mara",
      "the-night-nurse",
    ]);
  });

  it("compares the recent window with the window before it", () => {
    const depth = depthOf(mainFixture());
    expect(depth.windowDays).toBe(PEOPLE_DEPTH_DEFAULT_WINDOW_DAYS);
    expect(depth.recentWindow).toMatchObject({
      startDay: "2026-11-11",
      endDay: "2026-12-10",
      markedEntries: 5,
      namedEntries: 4,
      distinctPeople: 3,
      newPeople: ["the-night-nurse"],
    });
    expect(depth.recentWindow.topPeople[0]).toEqual({ label: "sam", entries: 3 });
    expect(depth.priorWindow).toMatchObject({
      startDay: "2026-10-12",
      endDay: "2026-11-10",
      markedEntries: 1,
      namedEntries: 1,
      distinctPeople: 1,
      newPeople: ["mara"],
    });
    const week = depthOf(mainFixture(), { windowDays: 7 });
    expect(week.recentWindow.startDay).toBe("2026-12-04");
    expect(week.recentWindow.namedEntries).toBe(1);
    expect(week.priorWindow.startDay).toBe("2026-11-27");
    expect(week.priorWindow.namedEntries).toBe(2);
  });

  it("counts marked entries by weekday, hour band, shape, and length", () => {
    const depth = depthOf(mainFixture());
    const weekday = Object.fromEntries(depth.weekdays.map((w) => [w.label, w]));
    expect(weekday.Sunday.markedEntries).toBe(1);
    expect(weekday.Monday.markedEntries).toBe(2);
    expect(weekday.Tuesday.markedEntries).toBe(3);
    expect(weekday.Wednesday.markedEntries).toBe(0);
    expect(weekday.Thursday.markedEntries).toBe(3);
    expect(weekday.Friday.markedEntries).toBe(1);
    expect(weekday.Saturday.markedEntries).toBe(0);
    const band = Object.fromEntries(depth.hourBands.map((b) => [b.band, b]));
    expect(band["early-morning"].markedEntries).toBe(2);
    expect(band.morning.markedEntries).toBe(3);
    expect(band.midday.markedEntries).toBe(3);
    expect(band.evening.markedEntries).toBe(1);
    expect(band["late-evening"].markedEntries).toBe(1);
    expect(band.overnight.markedEntries).toBe(0);
    const shape = Object.fromEntries(depth.shapes.map((s) => [s.shape, s]));
    expect(shape.list.entries).toBe(1);
    expect(shape["single-line"].entries).toBe(9);
    const length = Object.fromEntries(depth.lengthBands.map((l) => [l.id, l]));
    expect(length.note.entries).toBe(10);
    expect(length.long.entries).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// edges: caps, order, invalid, future, empty, copy
// ---------------------------------------------------------------------------

describe("peopleDepth edges", () => {
  it("is order-independent", () => {
    const fixture = mainFixture();
    const shuffled = [...fixture].reverse();
    expect(depthOf(shuffled)).toEqual(depthOf(fixture));
  });

  it("caps people, profiles, and labels with omissions stated", () => {
    const depth = depthOf(mainFixture(), { maxPeople: 2, maxProfiles: 3, maxLabels: 1 });
    expect(depth.people.map((p) => p.label)).toEqual(["sam", "aunt-r"]);
    expect(depth.peopleOmitted).toBe(2);
    expect(depth.profiles).toHaveLength(3);
    expect(depth.profilesOmitted).toBe(8);
    // Most recent profiles kept, still in timestamp order.
    expect(depth.profiles.map((p) => p.dateKey)).toEqual([
      "2026-12-03",
      "2026-12-10",
      "2026-12-10",
    ]);
    expect(depth.markers).toHaveLength(1);
    expect(depth.markersOmitted).toBe(2);
    expect(depth.groups).toHaveLength(1);
    expect(depth.groupsOmitted).toBe(1);
    expect(depthOf(mainFixture(), { maxProfiles: 0 }).profiles).toEqual([]);
  });

  it("counts invalid and future entries and states them", () => {
    const bad = { ...entry("2026-12-01", 7, { people: "sam" }), createdAt: Number.NaN };
    const depth = depthOf([
      entry("2026-12-01", 7, { people: "sam" }),
      entry("2027-01-15", 7, { people: "sam" }),
      bad,
    ]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.futureEntries).toBe(1);
    expect(depth.readableEntries).toBe(2);
    expect(depth.namedEntries).toBe(2);
    // Future entries sit outside both windows.
    expect(depth.recentWindow.namedEntries).toBe(1);
    expect(depth.label).toContain("dated after today");
    expect(depth.label).toContain("unusable date");
    const sam = depth.people[0];
    expect(sam.daysSinceLast).toBeLessThan(0);
  });

  it("falls back on a bad today and a bad time zone instead of throwing", () => {
    const depth = peopleDepth(mainFixture(), { today: "not-a-date", timeZone: TZ });
    expect(depth.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const zoned = peopleDepth(mainFixture(), { today: TODAY, timeZone: "Not/AZone" });
    expect(zoned.readableEntries).toBe(11);
    expect(zoned.today).toBe(TODAY);
  });

  it("describes empty, private-only, and unmarked-only ranges plainly", () => {
    const empty = depthOf([]);
    expect(empty.readableEntries).toBe(0);
    expect(empty.markedEntries).toBe(0);
    expect(empty.people).toEqual([]);
    expect(empty.breadth.topPerson).toBeNull();
    expect(empty.breadth.breadthEquivalentPeople).toBeNull();
    expect(empty.focus.steps).toBe(0);
    expect(empty.focus.longestRun).toBeNull();
    expect(empty.observations).toEqual([]);
    expect(empty.label).toContain("No readable entries");

    const privateOnly = depthOf([
      entry("2026-12-01", 7, { private: true, people: "secret person" }),
    ]);
    expect(privateOnly.privateExcluded).toBe(1);
    expect(privateOnly.label).toContain("counted by existence only");
    expect(JSON.stringify(privateOnly)).not.toContain("secret");

    const unmarked = depthOf([
      entry("2026-12-01", 7, { bodyText: "Sam and Mara all day long" }),
    ]);
    expect(unmarked.markedEntries).toBe(0);
    expect(unmarked.label).toContain("none with a people mark yet");
    expect(unmarked.observations).toEqual([]);
  });

  it("gates observations until the sample can carry them", () => {
    const thin = depthOf([
      entry("2026-12-01", 7, { people: "sam" }),
      entry("2026-12-02", 7, { people: "mara" }),
    ]);
    expect(thin.observations).toEqual([]);
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThanOrEqual(3);
    expect(depth.observations.join(" ")).toContain("most-named person");
    expect(depth.observations.join(" ")).toContain("Coming back counts here");
    const onePerson = depthOf(
      Array.from({ length: 6 }, (_, i) =>
        entry(`2026-12-0${i + 1}`, 7, { people: "sam" }),
      ),
    );
    expect(onePerson.observations.join(" ")).toContain("name one person");
    expect(onePerson.breadth.breadthEquivalentPeople).toBe(1);
  });

  it("aggregates invalid, truncated, and extra marks", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, {
        people: Array.from({ length: 14 }, (_, i) => `person-${i}`),
        peopleRelation: "friend",
        tags: ["person-relation:family", "person:!!!"],
      }),
    ]);
    expect(depth.truncatedMarks).toBe(2);
    expect(depth.extraMarks).toBe(1);
    expect(depth.invalidMarks).toEqual([{ mark: "person", count: 1 }]);
  });

  it("renders chart and text with the disclaimer, no banned copy", () => {
    const depth = depthOf(mainFixture());
    const chart = peopleDepthChart(depth);
    expect(chart.maxEntries).toBe(6);
    expect(chart.bars[0]).toMatchObject({
      label: "sam",
      entries: 6,
      days: 6,
      width: 1,
    });
    expect(chart.bars[1].width).toBe(0.3333);
    expect(chart.label).toContain("9 named entries");
    expect(peopleDepthChart(depthOf([])).bars).toEqual([]);

    const text = peopleDepthText(depth);
    expect(text).toContain("Sam (sam): 6 entries on 6 days");
    expect(text).toContain("Primary name in entry order: stayed on 3 of 8 steps");
    expect(text).toContain(PEOPLE_DEPTH_DISCLAIMER);
    expect(text).not.toMatch(BANNED_COPY);
    expect(JSON.stringify(depth)).not.toMatch(BANNED_COPY);
    expect(depth.label).not.toMatch(BANNED_COPY);
    for (const observation of depth.observations) {
      expect(observation).not.toMatch(BANNED_COPY);
    }
  });
});
