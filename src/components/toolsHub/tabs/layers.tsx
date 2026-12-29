/* ToolsHub binder tab: layers (family: word). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { REGISTER_TRIPLETS, STRATA_LAYER_INFO, profileStrata, profileStrataSections, tagText, tagWord, tripletFor } from "../../../engine/strata";
import type { StrataLayer, StrataLayerInfo, StrataTag } from "../../../engine/strata";
import { ETYMOLOGY_TABLES_REVIEW_DUE, ETYMOLOGY_TABLES_VERSION, FORMATION_KINDS, SEMANTIC_SHIFT_KINDS, etymologyReading, profileEtymology, wordsSharingRoot } from "../../../wordlab/etymologyDepth";
import { REGISTER_FAMILIES, REGISTER_TABLES_REVIEW_DUE, REGISTER_TABLES_VERSION, analyzeRegister, analyzeRegisterSegments, classifyRegisterTerm } from "../../../wordlab/registerDepth";
import type { RegisterLeaning } from "../../../wordlab/registerDepth";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { PercentBar, SectionHeading, StatCard, WAVE17_ROW_CAP, Wave17Chips, Wave17TextField, copyText, documentParts, formatNumber, harvestDocumentWords, percentText, wave16Copy } from "../shared";

/* ------------------------------------------------------------------ */
/* Word layers (strata profiler)                                       */
/* ------------------------------------------------------------------ */

/**
 * Word layers (src/engine/strata.ts): which historical layer of
 * English this piece's words entered through — Germanic core, Old
 * Norse, French, Latin, Greek, world borrowings, or honestly
 * unknown. Layers are textures, never ranks; suffix-heuristic tags
 * are labeled estimates, and unknown words are never guessed into a
 * layer. The profile caps at STRATA_CHAR_CAP characters so a novel
 * cannot stall the sheet, and says so when it caps.
 */

const STRATA_CHAR_CAP = 60_000;

const STRATA_SECTION_CAP = 12;

function layerInfo(layer: StrataLayer): StrataLayerInfo {
  return STRATA_LAYER_INFO.find((info) => info.id === layer)
    ?? STRATA_LAYER_INFO[STRATA_LAYER_INFO.length - 1];
}

function basisLabel(tag: StrataTag): string {
  if (tag.basis === "lexicon") {
    return tag.derivedFrom
      ? `Authored lexicon, via the base word “${tag.derivedFrom}”`
      : "Authored lexicon entry";
  }
  if (tag.basis === "suffix-heuristic") {
    return `Spelling estimate from the -${tag.matchedSuffix ?? ""} ending — not attested etymology`;
  }
  return "No authored entry and no spelling pattern matched";
}

function WordLayers(props: { documentText: string }): JSX.Element {
  const [lookup, setLookup] = useState("");
  const [status, setStatus] = useState("");

  const capped = props.documentText.length > STRATA_CHAR_CAP;
  const profileText = capped
    ? props.documentText.slice(0, STRATA_CHAR_CAP)
    : props.documentText;
  const profile = useMemo(() => profileStrata(profileText), [profileText]);
  const parts = useMemo(() => documentParts(profileText), [profileText]);
  const sectionProfiles = useMemo(
    () => (parts.length > 1
      ? profileStrataSections(
          parts.slice(0, STRATA_SECTION_CAP)
            .map((part) => ({ label: part.id, text: part.text })),
        )
      : []),
    [parts],
  );

  const lookupWord = lookup.trim().toLowerCase().split(/\s+/)[0] ?? "";
  const lookupTag = useMemo(
    () => (lookupWord === "" ? null : tagWord(lookupWord)),
    [lookupWord],
  );
  const lookupTriplet = useMemo(
    () => (lookupWord === "" ? undefined : tripletFor(lookupWord)),
    [lookupWord],
  );

  const documentWords = useMemo(
    () => harvestDocumentWords(profileText),
    [profileText],
  );
  const tripletsInPiece = useMemo(
    () => REGISTER_TRIPLETS
      .filter((triplet) => triplet.members.some((member) => documentWords.has(member.word)))
      .slice(0, 6),
    [documentWords],
  );

  const copyWithStatus = (text: string, done: string) => {
    void copyText(text).then((ok) =>
      setStatus(ok ? done : `Copy did not work on this device. Here it is to type: ${text}`));
  };

  if (profile.totalTokens === 0) {
    return (
      <div className="vp-tools-stack">
        <SectionHeading
          title="No words to layer yet"
          explanation="Write a few lines first. This tool then shows which historical layers of English your words came through — Germanic core, Norse, French, Latin, Greek, and world borrowings."
        />
      </div>
    );
  }

  const dominant = profile.dominantLayer
    ? layerInfo(profile.dominantLayer).label
    : "No single layer leads";

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="The layers in your words"
        explanation="English is layered, not pure. Each word is tagged by the layer it entered English through. A layer is a texture to choose between, never a rank of correctness or quality."
      />
      <p className="vp-tools-note" role="status">
        {profile.note}
        {capped
          ? ` This profile reads the first ${STRATA_CHAR_CAP.toLocaleString()} characters of the piece.`
          : ""}
      </p>

      <div className="vp-tools-stats">
        <StatCard
          name="Words read"
          value={String(profile.totalTokens)}
          explanation={`${profile.uniqueWords} different words in this piece.`}
        />
        <StatCard
          name="Layer identified"
          value={`${formatNumber(100 - (profile.byLayer.unknown.percent))}%`}
          explanation={`${profile.taggedTokens} of ${profile.totalTokens} words matched the authored lexicon or a spelling pattern.`}
        />
        <StatCard
          name="Unknown layer"
          value={`${formatNumber(profile.byLayer.unknown.percent)}%`}
          explanation={`${profile.unknownTokens} words shown as unknown rather than guessed.`}
        />
        <StatCard
          name="Largest layer"
          value={dominant}
          explanation={profile.dominantLayer
            ? "The most frequent identified layer. A balance reading, not a grade."
            : "The identified layers are tied, or none could be identified yet."}
        />
        <StatCard
          name="Spelling estimates"
          value={`${formatNumber(profile.estimatedPercent)}%`}
          explanation={`${profile.estimatedTokens} words tagged by word ending alone; each one is marked estimated.`}
        />
        <StatCard
          name="In the starter dictionary"
          value={`${formatNumber(profile.starter.percentInStarter)}%`}
          explanation={`${profile.starter.tokensInStarter} words also appear in the Dictionary tab's starter entries.`}
        />
      </div>

      <SectionHeading
        title="Layer by layer"
        explanation="Shares are of every word read, so they add to 100%. Tap a frequent word to look its layer up below."
      />
      <ul className="vp-tools-list">
        {profile.layersByCount.map((layer) => {
          const info = layerInfo(layer);
          const share = profile.byLayer[layer];
          return (
            <li key={layer} className="vp-tools-card">
              <div className="vp-tools-card__head">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">{info.label}</span>
                  <span className="vp-tools-row__text">Entered English: {info.era}</span>
                </div>
                <span className="vp-tools-row__name">
                  {formatNumber(share.percent)}% · {share.count}{" "}
                  {share.count === 1 ? "word" : "words"}
                </span>
              </div>
              <PercentBar
                percent={share.percent}
                label={`${info.label}: ${formatNumber(share.percent)} percent of words`}
              />
              <p className="vp-tools-card__text">{info.description}</p>
              {info.exampleWords.length > 0 && (
                <p className="vp-tools-card__text">
                  Familiar examples: {info.exampleWords.join(", ")}.
                </p>
              )}
              {share.topWords.length > 0 && (
                <>
                  <span className="vp-tools-label">
                    Most frequent in your piece — tap to look one up
                  </span>
                  <div className="vp-tools-actions">
                    {share.topWords.map((top) => (
                      <button
                        key={top.word}
                        type="button"
                        className="vp-tools-button"
                        aria-label={`Look up the layer of ${top.word}, used ${top.count} ${top.count === 1 ? "time" : "times"}`}
                        onClick={() => setLookup(top.word)}
                      >
                        {top.word} ×{top.count}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>

      <SectionHeading
        title="Look up one word's layer"
        explanation="Type any word — from this piece or not — to see its layer, where it came from, and same-idea words in other layers when there are some."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-strata-lookup">
          Word to check
        </label>
        <input
          id="vp-tools-strata-lookup"
          className="vp-tools-input"
          type="search"
          value={lookup}
          placeholder="Try “ask”, “question”, or “interrogate”"
          autoComplete="off"
          onChange={(event) => setLookup(event.target.value)}
        />
      </div>
      {lookupTag && (
        <div className="vp-tools-card" role="status">
          <h4 className="vp-tools-card__title">
            {lookupTag.normalized} — {layerInfo(lookupTag.layer).label}
          </h4>
          <p className="vp-tools-card__text">
            <strong>How this was decided:</strong> {basisLabel(lookupTag)}.
          </p>
          {(lookupTag.donor || lookupTag.root) && (
            <p className="vp-tools-card__text">
              {lookupTag.donor ? `Came into English from ${lookupTag.donor}. ` : ""}
              {lookupTag.root ? `Deeper root: ${lookupTag.root}.` : ""}
            </p>
          )}
          <p className="vp-tools-card__text">{lookupTag.note}</p>
          {lookupTag.basis !== "unknown" && (
            <p className="vp-tools-card__text">
              Confidence in this tag: {Math.round(lookupTag.confidence * 100)}%.
              That is confidence in the label, not a score for the word.
            </p>
          )}
          {lookupTriplet && (
            <>
              <p className="vp-tools-card__text">
                <strong>Same idea, other layers ({lookupTriplet.concept}):</strong>{" "}
                {lookupTriplet.note}
              </p>
              <div className="vp-tools-actions">
                {lookupTriplet.members.map((member) => (
                  <button
                    key={member.word}
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Copy ${member.word}, the ${layerInfo(member.layer).label} word for ${lookupTriplet.concept}: ${member.registerNote}`}
                    onClick={() => copyWithStatus(
                      member.word,
                      `Copied “${member.word}” (${layerInfo(member.layer).label} — ${member.registerNote}).`,
                    )}
                  >
                    Copy “{member.word}”
                  </button>
                ))}
              </div>
              <ul className="vp-tools-list">
                {lookupTriplet.members.map((member) => (
                  <li key={member.word} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {member.word} — {layerInfo(member.layer).label}
                      </span>
                      <span className="vp-tools-row__text">{member.registerNote}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}

      {tripletsInPiece.length > 0 && (
        <>
          <SectionHeading
            title="Same idea, other layers — already in your piece"
            explanation="Your piece already uses one of these words. The others say a similar thing from a different layer and register; none is the correct one."
          />
          <ul className="vp-tools-list">
            {tripletsInPiece.map((triplet) => (
              <li key={triplet.id} className="vp-tools-card">
                <h4 className="vp-tools-card__title">{triplet.concept}</h4>
                <p className="vp-tools-card__text">{triplet.note}</p>
                <div className="vp-tools-actions">
                  {triplet.members.map((member) => (
                    <button
                      key={member.word}
                      type="button"
                      className="vp-tools-button"
                      aria-pressed={lookupWord === member.word}
                      aria-label={`Look up ${member.word}, ${layerInfo(member.layer).label}${documentWords.has(member.word) ? ", already in your piece" : ""}`}
                      onClick={() => setLookup(member.word)}
                    >
                      {member.word}
                      {documentWords.has(member.word) ? " · in your piece" : ""}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {sectionProfiles.length > 1 && (
        <>
          <SectionHeading
            title="Balance part by part"
            explanation={
              `Each part's largest identified layer and its top shares` +
              (parts.length > STRATA_SECTION_CAP
                ? `, for the first ${STRATA_SECTION_CAP} of ${parts.length} parts.`
                : ".")
            }
          />
          <ol className="vp-tools-list">
            {sectionProfiles.map((section) => {
              const top = section.profile.layersByCount.slice(0, 3);
              return (
                <li key={section.label} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">{section.label}</span>
                  <span className="vp-tools-row__text">
                    {section.profile.totalTokens} words · largest identified layer:{" "}
                    {section.profile.dominantLayer
                      ? layerInfo(section.profile.dominantLayer).label
                      : "none leads"}
                  </span>
                  <span className="vp-tools-row__text">
                    {top.map((layer) =>
                      `${layerInfo(layer).label} ${formatNumber(section.profile.byLayer[layer].percent)}%`,
                    ).join(" · ")}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}

/* ---------------- Register profile (Word layers tab) ---------------- */

/**
 * Register depth (src/wordlab/registerDepth.ts): the surface
 * texture of the piece — formal-leaning connectors, contractions,
 * slang, literary forms, texting forms — counted as signals with
 * the evidence forms beside them. No formality verdict and no
 * suggested replacements: mixing registers is a craft choice the
 * segment view describes. Ambiguous forms (cool, fire, cap) are
 * excluded unless the writer opts in, and the share of words
 * carrying any signal is stated, because most words are unmarked.
 */

const REGISTER_SEGMENT_CAP = 12;

const REGISTER_FAMILY_ROW_CAP = 14;

const LEANING_LABELS: Record<RegisterLeaning, { name: string; explanation: string }> = {
  formal: { name: "Formal-leaning", explanation: "Connectors, vocabulary, and structures of official or academic prose." },
  conversational: { name: "Conversational", explanation: "Contractions, spoken markers, direct address, and questions — the rhythm of speech." },
  informal: { name: "Informal", explanation: "Everyday casual choices, phrasal verbs, emphasis, and texting forms." },
  slang: { name: "Slang", explanation: "In-group and current wording. Slang dates quickly; tags are guidance." },
  literary: { name: "Literary", explanation: "Older or poetic forms kept for voice and period." },
  technical: { name: "Technical", explanation: "Domain and scholarly vocabulary from a starter set." },
};

function RegisterSection(props: { documentText: string }): JSX.Element {
  const [includeAmbiguous, setIncludeAmbiguous] = useState(false);
  const [term, setTerm] = useState("");

  const profile = useMemo(
    () => analyzeRegister(props.documentText, { includeAmbiguous }),
    [props.documentText, includeAmbiguous],
  );
  const segments = useMemo(
    () => analyzeRegisterSegments(
      documentParts(props.documentText)
        .slice(0, REGISTER_SEGMENT_CAP)
        .map((part) => ({ id: part.id, label: part.id, text: part.text })),
      { includeAmbiguous },
    ),
    [props.documentText, includeAmbiguous],
  );
  const termReading = useMemo(
    () => (term.trim() === "" ? null : classifyRegisterTerm(term.trim())),
    [term],
  );

  const activeFamilies = profile.families
    .filter((family) => family.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const familyDescription = (familyId: string): string =>
    REGISTER_FAMILIES.find((family) => family.family === familyId)
      ?.description ?? "";

  return (
    <section
      className="vp-tools-stack vp-tools-wave14-section"
      aria-label="Register profile"
    >
      <SectionHeading
        title="Register: how formal or conversational it reads"
        explanation="Surface signals counted with their evidence — formal connectors, contractions, slang, literary and texting forms. A legal letter, a hook, and a grandmother's dialogue each legitimately live in a different register, so there is no verdict here."
      />
      {profile.wordCount === 0 ? (
        <p className="vp-tools-note">
          No words yet. As the piece grows, this section will count its
          register signals and state what share of words carries any
          signal at all — most words in any piece are unmarked.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Words read"
              value={String(profile.wordCount)}
              explanation={`${profile.sentenceCount} sentences, ${profile.lineCount} lines${profile.sampleStatus === "small-sample" ? "; a small sample, so readings are glimpses" : ""}${profile.truncatedByWordCap ? "; the analysis stopped at its word cap, and counts cover the part read" : ""}.`}
            />
            <StatCard
              name="Register signals"
              value={String(profile.signalCount)}
              explanation={
                profile.markedTokenShare === null
                  ? "No marked words yet."
                  : `${percentText(profile.markedTokenShare)} of words carry a signal; the rest is register-unmarked, which is ordinary.`
              }
            />
            <StatCard
              name="Most frequent leaning"
              value={
                profile.mostFrequentLeaning === null
                  ? "not named"
                  : LEANING_LABELS[profile.mostFrequentLeaning].name
              }
              explanation={
                profile.mostFrequentLeaning === null
                  ? "Too few signals, or no clear plurality, to name one — a handful of markers is not dressed up as the whole piece."
                  : "A description of the signal mix, not a classification of the piece. Context, speaker, and irony can reverse any single reading."
              }
            />
            <StatCard
              name="Sentence shape"
              value={
                profile.metrics.meanWordsPerSentence === null
                  ? "not measured"
                  : `${formatNumber(profile.metrics.meanWordsPerSentence)} words a sentence`
              }
              explanation={`Median ${formatNumber(profile.metrics.medianWordsPerSentence, 0)} words; short sentences ${profile.metrics.shortSentenceShare === null ? "not measured" : percentText(profile.metrics.shortSentenceShare)}, long ${profile.metrics.longSentenceShare === null ? "not measured" : percentText(profile.metrics.longSentenceShare)}; contractions ${formatNumber(profile.metrics.contractionRatePer100Words)} per 100 words.`}
            />
          </div>
          {profile.summary.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}

          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={includeAmbiguous}
            onClick={() => setIncludeAmbiguous((value) => !value)}
          >
            <span className="vp-tools-choice__name">
              Count ambiguous forms: {includeAmbiguous ? "on" : "off"}
            </span>
            <span className="vp-tools-choice__text">
              Words like “cool”, “fire”, and “cap” whose register depends
              on sense. Off keeps them out of the counts and lists them
              separately; on counts them as marked.
            </span>
          </button>
          {!includeAmbiguous && profile.excludedAmbiguousForms.length > 0 && (
            <p className="vp-tools-note">
              Ambiguous forms seen but not counted:{" "}
              {profile.excludedAmbiguousForms
                .map((form) => `${form.form} ×${form.count}`)
                .join(", ")}
              . Their ordinary sense is at least as common as the
              register-marked one.
            </p>
          )}

          <SectionHeading
            title="Leanings"
            explanation="Signals grouped by the direction they lean, with each leaning's share of all signals."
          />
          <ul className="vp-tools-list">
            {profile.leanings.map((leaning) => (
              <li key={leaning.leaning} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {LEANING_LABELS[leaning.leaning].name} — {leaning.count}{" "}
                  {leaning.count === 1 ? "signal" : "signals"}
                  {leaning.shareOfSignals !== null
                    ? ` (${percentText(leaning.shareOfSignals)})`
                    : ""}
                </span>
                <span className="vp-tools-row__text">
                  {LEANING_LABELS[leaning.leaning].explanation}
                  {leaning.per100Words !== null
                    ? ` ${formatNumber(leaning.per100Words)} per 100 words.`
                    : ""}
                </span>
                <PercentBar
                  percent={(leaning.shareOfSignals ?? 0) * 100}
                  label={`${LEANING_LABELS[leaning.leaning].name} holds ${leaning.shareOfSignals === null ? "no" : percentText(leaning.shareOfSignals)} of register signals`}
                />
              </li>
            ))}
          </ul>

          <SectionHeading
            title="Signal families present"
            explanation="Each family with its most frequent forms as evidence, so every count can be checked against the page."
          />
          {activeFamilies.length === 0 ? (
            <p className="vp-tools-note">
              No register signals from the built-in tables in this text.
              That describes the tables' reach, not the writing — most
              vocabulary is register-unmarked, and text in other
              languages mostly reads unmarked here.
            </p>
          ) : (
            <ul className="vp-tools-list">
              {activeFamilies.slice(0, REGISTER_FAMILY_ROW_CAP).map((family) => (
                <li key={family.family} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    {family.label} — {family.count}{" "}
                    {family.count === 1 ? "signal" : "signals"}
                    {family.per100Words !== null
                      ? ` (${formatNumber(family.per100Words)} per 100 words)`
                      : ""}
                  </span>
                  <span className="vp-tools-row__text">
                    {familyDescription(family.family)}{" "}
                    {family.examples.length > 0
                      ? `Seen: ${family.examples
                          .slice(0, 8)
                          .map((example) => `${example.form} ×${example.count}`)
                          .join(", ")}.`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {activeFamilies.length > REGISTER_FAMILY_ROW_CAP && (
            <p className="vp-tools-note">
              {activeFamilies.length - REGISTER_FAMILY_ROW_CAP} more signal
              families are present with smaller counts.
            </p>
          )}

          {segments.segments.length > 1 && (
            <>
              <SectionHeading
                title="Register movement across parts"
                explanation={`Your headed sections or paragraphs in order (first ${REGISTER_SEGMENT_CAP} parts). A shift can mark a new speaker, a scene change, or a deliberate code-switch — described, never faulted.`}
              />
              <ul className="vp-tools-list">
                {segments.segments.map((segment) => (
                  <li key={segment.id} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">{segment.label}</span>
                      <span className="vp-tools-row__text">
                        {segment.profile.wordCount} words ·{" "}
                        {segment.profile.signalCount} signals
                        {segment.profile.mostFrequentLeaning
                          ? ` · most frequent leaning: ${LEANING_LABELS[segment.profile.mostFrequentLeaning].name.toLowerCase()}`
                          : " · no leaning named"}
                        {segment.profile.sampleStatus === "small-sample"
                          ? " · small sample"
                          : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              {segments.shifts.map((shift) => (
                <p
                  key={`${shift.fromId}-${shift.toId}`}
                  className="vp-tools-note"
                >
                  {shift.note}
                  {shift.appearedFamilies.length > 0
                    ? ` Appearing: ${shift.appearedFamilies
                        .map((family) =>
                          REGISTER_FAMILIES.find((entry) => entry.family === family)
                            ?.label ?? family)
                        .join(", ")}.`
                    : ""}
                  {shift.disappearedFamilies.length > 0
                    ? ` Dropping away: ${shift.disappearedFamilies
                        .map((family) =>
                          REGISTER_FAMILIES.find((entry) => entry.family === family)
                            ?.label ?? family)
                        .join(", ")}.`
                    : ""}
                </p>
              ))}
            </>
          )}

          <SectionHeading
            title="Check one word or phrase"
            explanation="What register texture a single term carries in the built-in tables. Unknown stays unknown — absence from the tables is not evidence about the word."
          />
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-register-term">
              Word or phrase
            </label>
            <input
              id="vp-tools-register-term"
              className="vp-tools-input"
              type="text"
              value={term}
              placeholder="For example “utilize”, “gonna”, “lowkey”, “in accordance with”"
              autoComplete="off"
              onChange={(event) => setTerm(event.target.value)}
            />
          </div>
          {termReading !== null && (
            <div className="vp-tools-card">
              <span className="vp-tools-row__name">
                “{termReading.term}”
                {termReading.contextDependent
                  ? " — register depends on context"
                  : ""}
              </span>
              {termReading.matches.length > 0 ? (
                <ul className="vp-tools-list">
                  {termReading.matches.map((match, index) => (
                    <li
                      key={`${match.family}-${index}`}
                      className="vp-tools-row"
                    >
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">
                          {LEANING_LABELS[match.leaning].name} ·{" "}
                          {REGISTER_FAMILIES.find(
                            (family) => family.family === match.family,
                          )?.label ?? match.family}
                          {match.ambiguous ? " · ambiguous form" : ""}
                        </span>
                        <span className="vp-tools-row__text">{match.note}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="vp-tools-card__text">
                  Not in the built-in register tables, and no structural
                  reading applies.
                </p>
              )}
              {termReading.notes.map((note) => (
                <p key={note} className="vp-tools-card__text">{note}</p>
              ))}
            </div>
          )}

          {profile.caveats.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
          {segments.caveats.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
          <p className="vp-tools-note">
            Register tables {REGISTER_TABLES_VERSION}, hand-authored
            guidance with review due {REGISTER_TABLES_REVIEW_DUE}. Spoken
            reductions are systematic features of spoken varieties,
            counted as conversational texture, never as errors; dialect
            grammar itself is not detected or labeled here.
          </p>
        </>
      )}
    </section>
  );
}

/* ---------------- Etymology (etymologyDepth) ---------------- */

const ETYMOLOGY_EXAMPLES: readonly string[] = [
  "nice", "shirt", "salary", "crayfish", "house", "dictation", "tea", "jazz",
];

function EtymologySection(props: { documentText: string }): JSX.Element {
  const [word, setWord] = useState("");
  const [status, setStatus] = useState("");
  const trimmed = word.trim();
  const reading = useMemo(
    () => (trimmed === "" ? null : etymologyReading(trimmed)),
    [trimmed],
  );
  const sharing = useMemo(
    () => (trimmed === ""
      ? undefined
      : wordsSharingRoot(
          trimmed,
          [...harvestDocumentWords(props.documentText).keys()],
        )),
    [trimmed, props.documentText],
  );
  const profile = useMemo(
    () => profileEtymology(tagText(props.documentText.slice(0, 200000))),
    [props.documentText],
  );

  const countRows = (
    title: string,
    counts: readonly { value: string; count: number; percent: number }[],
  ): JSX.Element => (
    <>
      <SectionHeading title={title} explanation="Share of every word in this piece, unknowns included." />
      <ul className="vp-tools-list">
        {counts.slice(0, WAVE17_ROW_CAP).map((item) => (
          <li key={item.value} className="vp-tools-row vp-tools-row--stack">
            <span className="vp-tools-row__name">{item.value} — {item.count}</span>
            <span className="vp-tools-row__text">{formatNumber(item.percent)}% of words.</span>
            <PercentBar percent={item.percent} label={`${item.value}: ${formatNumber(item.percent)} percent`} />
          </li>
        ))}
      </ul>
    </>
  );

  return (
    <section className="vp-tools-stack vp-tools-wave17-section" aria-label="Etymology">
      <SectionHeading
        title="Etymology: where words travelled from"
        explanation="One word's route into English, plus this piece's word-history mix."
      />
      <p className="vp-tools-note">
        Tables are hand-authored, single-source guidance (
        {ETYMOLOGY_TABLES_VERSION}, review due {ETYMOLOGY_TABLES_REVIEW_DUE}).
        Absence from a table means “not in this table”, never that a
        word has no history. The oldest meaning is material to write
        with, not the “real” one, and no layer or route ranks above
        another.
      </p>
      <Wave17TextField
        id="vp-tools-etymology-word"
        label="Word to trace"
        value={word}
        placeholder="For example “nice”, “shirt”, or “crayfish”"
        onChange={setWord}
      />
      <div className="vp-tools-field">
        <span className="vp-tools-label">Try a word with a story</span>
        <div className="vp-tools-actions">
          {ETYMOLOGY_EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="vp-tools-button"
              aria-pressed={trimmed.toLowerCase() === example}
              onClick={() => setWord(example)}
            >
              {example}
            </button>
          ))}
        </div>
      </div>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {reading === null ? (
        <p className="vp-tools-note">
          Type a word above, or tap an example, to read its borrowing
          path, doublet, meaning shift, formation, and root candidates.
        </p>
      ) : (
        <div className="vp-tools-card">
          <h4 className="vp-tools-card__title">“{reading.normalized}”</h4>
          <p className="vp-tools-card__text">{reading.summary}</p>
          {reading.unknown && (
            <p className="vp-tools-card__text">
              No table here knows this word. That is a limit of the
              tables, not a claim that the word has a simple history.
            </p>
          )}
          {reading.multiHistoryNote && (
            <p className="vp-tools-card__text">
              <strong>More than one history:</strong> {reading.multiHistoryNote}
            </p>
          )}
          {reading.path && (
            <p className="vp-tools-card__text">
              <strong>Route:</strong>{" "}
              {reading.path.steps
                .map((step) => step.language + (step.form ? ` ${step.form}` : ""))
                .join(" → ")} → English
              {reading.path.disputed ? " (origin disputed)" : ""}.{" "}
              {reading.path.note}
            </p>
          )}
          {reading.doublet && (
            <p className="vp-tools-card__text">
              <strong>Same origin, arriving twice:</strong>{" "}
              {reading.doublet.members
                .map((member) => `${member.word} (${member.route})`).join(" · ")}.{" "}
              {reading.doublet.sharedOrigin} {reading.doublet.note}
            </p>
          )}
          {reading.shift && (
            <p className="vp-tools-card__text">
              <strong>Meaning moved</strong> (
              {SEMANTIC_SHIFT_KINDS.find((item) => item.kind === reading.shift?.kind)?.label
                ?? reading.shift.kind}): {reading.shift.from} → {reading.shift.to}.{" "}
              {reading.shift.note}
              {reading.shift.disputed ? " This account is disputed." : ""}
            </p>
          )}
          {reading.formation && (
            <p className="vp-tools-card__text">
              <strong>How it was made:</strong>{" "}
              {FORMATION_KINDS.find((item) => item.kind === reading.formation?.kind)?.label
                ?? reading.formation.kind}
              {reading.formation.from ? `, from ${reading.formation.from}` : ""}.{" "}
              {reading.formation.note}
            </p>
          )}
          {reading.folk && (
            <p className="vp-tools-card__text">
              <strong>Reshaped by a guess:</strong> looks like{" "}
              {reading.folk.looksLike}; actually {reading.folk.actual}.{" "}
              {reading.folk.note}
            </p>
          )}
          {reading.cognates && (
            <p className="vp-tools-card__text">
              <strong>Family resemblance:</strong> English{" "}
              {reading.cognates.english}, German {reading.cognates.german}
              {reading.cognates.dutch ? `, Dutch ${reading.cognates.dutch}` : ""}.{" "}
              {reading.cognates.note}
            </p>
          )}
          {reading.falseFriendRoots.length > 0 && (
            <p className="vp-tools-card__text">
              <strong>False friend:</strong> its letters suggest the root{" "}
              {reading.falseFriendRoots.join(", ")}, but its history is different.
            </p>
          )}
          {reading.rootCandidates.length > 0 && (
            <ul className="vp-tools-list">
              {reading.rootCandidates.slice(0, 6).map((candidate) => (
                <li key={candidate.root.id} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    Root {candidate.root.forms.join(" / ")} — {candidate.root.language},{" "}
                    “{candidate.root.gloss}”
                  </span>
                  <span className="vp-tools-row__text">
                    {candidate.basis === "listed-example"
                      ? "Listed example: the stronger claim."
                      : "Spelling candidate: a reading to check, not an etymology."}{" "}
                    {candidate.note} Kin: {candidate.root.examples.slice(0, 8).join(", ")}.
                  </span>
                </li>
              ))}
            </ul>
          )}
          {sharing && (
            <>
              <Wave17Chips
                label={`Words sharing the root ${sharing.root.id}`}
                items={sharing.words}
                emptyText="none listed."
              />
              <Wave17Chips
                label="From your piece, spelling candidates only"
                items={sharing.spellingCandidates}
                emptyText="none of this piece's words match by spelling."
              />
            </>
          )}
          <div className="vp-tools-actions">
            <button
              type="button"
              className="vp-tools-button"
              onClick={() => wave16Copy(
                reading.summary,
                `History of “${reading.normalized}” copied as plain text.`,
                setStatus,
              )}
            >
              Copy word history
            </button>
          </div>
        </div>
      )}

      <SectionHeading
        title="This piece's word-history mix"
        explanation="Layers, donors, roots, and eras from the word-layer tags."
      />
      <p className="vp-tools-note">{profile.note}</p>
      {props.documentText.length > 200000 && (
        <p className="vp-tools-note">
          Long piece: this profile covers the first 200,000 characters.
        </p>
      )}
      <div className="vp-tools-stats">
        <StatCard name="Words profiled" value={String(profile.totalTokens)} explanation={`${profile.uniqueWords} different words.`} />
        <StatCard name="Layer known" value={String(profile.taggedTokens)} explanation={`${formatNumber(profile.unknownPercent)}% unknown, stated not hidden.`} />
        <StatCard name="Estimated tags" value={`${formatNumber(profile.estimatedPercent)}%`} explanation="Spelling heuristics, labeled as estimates." />
        <StatCard name="Donor languages" value={String(profile.donorDiversity)} explanation={`${profile.rootDiversity} root origins among tagged words.`} />
      </div>
      <PercentBar
        percent={100 - profile.unknownPercent}
        label={`Words with a known layer: ${formatNumber(100 - profile.unknownPercent)} percent`}
      />
      {profile.smallSample && (
        <p className="vp-tools-note">
          Small sample: treat these shares as a handful of words, not
          a settled mix.
        </p>
      )}
      {profile.dominantLayer && (
        <p className="vp-tools-note">
          Most frequent tagged layer: {profile.dominantLayer}. A
          frequency, not a rank.
        </p>
      )}
      {profile.donorRootDivergencePercent !== null && (
        <p className="vp-tools-note">
          {formatNumber(profile.donorRootDivergencePercent)}% of words
          carrying both donor and root arrived through an intermediary
          language — the donor and the root differ.
        </p>
      )}
      {countRows("By layer", profile.byLayer)}
      {countRows("By donor language", profile.byDonor)}
      {countRows("By root origin", profile.byRoot)}
      {countRows("By entry era", profile.byEra)}
    </section>
  );
}

/** Binder panel: the layers tab, mounted only when visited. */
const LayersPanel = memo(function LayersPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--word">
      <WordLayers documentText={props.documentText} />
      <RegisterSection documentText={props.documentText} />
      <EtymologySection documentText={props.documentText} />
    </div>
  );
});
export default LayersPanel;
