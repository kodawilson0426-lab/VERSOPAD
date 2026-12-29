/* ToolsHub words tab, section group b: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { ANTONYM_AXES, ANTONYM_KINDS, ANTONYM_TABLES_REVIEW_DUE, ANTONYM_TABLES_VERSION, analyzeAntonymSegments, analyzeAntonyms, annotateAntonymCandidates, antonymReading, antonymsFor, assessAntonymSwap, compareAntonyms, searchAntonymAxes } from "../../../wordlab/antonymDepth";
import type { AntonymKind, AntonymLexiconEntry, AntonymPole } from "../../../wordlab/antonymDepth";
import { HOMOPHONE_KINDS, HOMOPHONE_POSES, HOMOPHONE_REGISTERS, HOMOPHONE_TABLES_REVIEW_DUE, HOMOPHONE_TABLES_VERSION, analyzeHomophones, assessHomophoneSwap, compareHomophones, homophoneReading, homophonesFor, searchHomophoneSets } from "../../../wordlab/homophoneDepth";
import type { HomophoneKind, HomophoneLexiconEntry, HomophonePos, HomophoneRegister, HomophoneSortBy } from "../../../wordlab/homophoneDepth";
import { IDIOM_FORMS, IDIOM_REGISTERS, IDIOM_TABLES_REVIEW_DUE, IDIOM_TABLES_VERSION, IDIOM_THEMES, IDIOM_TRANSPARENCIES, analyzeIdiomSegments, analyzeIdioms, classifyIdiom, compareIdioms, searchIdioms } from "../../../wordlab/idiomDepth";
import type { IdiomForm, IdiomLexiconEntry, IdiomRegister, IdiomTheme, IdiomTransparency } from "../../../wordlab/idiomDepth";
import { SUFFIX_FUNCTION_INFO, SUFFIX_TABLES_REVIEW_DUE, SUFFIX_TABLES_VERSION, analyzeSuffixProfile, analyzeSuffixes, describeSuffixReading, findSuffixMates, suggestSuffixForms } from "../../../wordlab/suffixDepth";
import { SYNONYM_DIMENSIONS, SYNONYM_TABLES_REVIEW_DUE, SYNONYM_TABLES_VERSION, analyzeSynonyms, assessSubstitution, compareSynonyms, searchSynonymClusters, synonymReading, synonymsFor } from "../../../wordlab/synonymDepth";
import { SectionHeading, StatCard, WAVE18_ROW_CAP, Wave17Chips, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, copyText, documentParts, formatNumber, harvestDocumentWords, snippetOf, wave15Copy, wave17Share, wave17Words, wave18Num, wave18Toggle, wave19NumText } from "../shared";
import { memo, useMemo, useState } from "react";
import type { JSX } from "react";

/* ---------------- Idioms (idiomDepth) ---------------- */

type IdiomView = "all" | "matches" | "families" | "echoes" | "lookup" | "segments";

const IDIOM_VIEWS: readonly { id: IdiomView; name: string; explanation: string }[] = [
  { id: "all", name: "All readings", explanation: "Matches, families, echoes, lookup, and parts together." },
  { id: "matches", name: "Idioms in this piece", explanation: "Table matches with glosses, forms seen, and line spread." },
  { id: "families", name: "Image families", explanation: "Themes, shapes, transparency, and register of the matches." },
  { id: "echoes", name: "Altered echoes", explanation: "Candidates one content word away from a listed idiom." },
  { id: "lookup", name: "Look one up", explanation: "Read a phrase against the table and search by word or theme." },
  { id: "segments", name: "Parts & comparison", explanation: "Idioms part by part, and this piece beside a pasted passage." },
];

const IDIOM_TRANSPARENCY_LABELS: Record<IdiomTransparency, string> = {
  transparent: "Transparent — meaning guessable from the image",
  "semi-transparent": "Semi-transparent — a hint helps",
  opaque: "Opaque — meaning not guessable from the words",
};

function IdiomSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<IdiomView>("all");
  const [themeFilter, setThemeFilter] = useState<IdiomTheme | "all">("all");
  const [formFilter, setFormFilter] = useState<IdiomForm | "all">("all");
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);
  const [includeEchoes, setIncludeEchoes] = useState(true);
  const [ownLexicon, setOwnLexicon] = useState<IdiomLexiconEntry[]>([]);
  const [ownPhrase, setOwnPhrase] = useState("");
  const [ownMeaning, setOwnMeaning] = useState("");
  const [ownTheme, setOwnTheme] = useState<IdiomTheme>("unclassified");
  const [ownTransparency, setOwnTransparency] =
    useState<IdiomTransparency>("semi-transparent");
  const [ownRegister, setOwnRegister] = useState<IdiomRegister>("neutral");
  const [lookup, setLookup] = useState("");
  const [compareText, setCompareText] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<IdiomView, "all">): boolean =>
    view === "all" || view === id;

  const options = useMemo(
    () => ({
      lexicon: ownLexicon,
      themes: themeFilter === "all" ? undefined : [themeFilter],
      forms: formFilter === "all" ? undefined : [formFilter],
      excludeAmbiguous,
      includeAlteredEchoes: includeEchoes,
      maxResults: 50,
    }),
    [ownLexicon, themeFilter, formFilter, excludeAmbiguous, includeEchoes],
  );
  const profile = useMemo(
    () => analyzeIdioms(props.documentText, options),
    [props.documentText, options],
  );
  const segments = useMemo(
    () => analyzeIdiomSegments(
      documentParts(props.documentText).map((part) => ({
        label: part.id,
        text: part.text,
      })),
      options,
    ),
    [props.documentText, options],
  );
  const termReading = useMemo(
    () => (lookup.trim() === "" ? null : classifyIdiom(lookup, options)),
    [lookup, options],
  );
  const searchResults = useMemo(
    () => (lookup.trim() === ""
      ? []
      : searchIdioms(lookup, { ...options, maxResults: 12 })),
    [lookup, options],
  );
  const comparison = useMemo(
    () => (compareText.trim() === ""
      ? null
      : compareIdioms(props.documentText, compareText, options)),
    [props.documentText, compareText, options],
  );
  const themeLabel = (theme: IdiomTheme): string =>
    IDIOM_THEMES.find((item) => item.theme === theme)?.label ?? theme;
  const formLabel = (form: IdiomForm): string =>
    IDIOM_FORMS.find((item) => item.form === form)?.label ?? form;

  const addOwnIdiom = () => {
    const words = ownPhrase.trim().split(/\s+/).filter(Boolean);
    if (words.length < 2 || words.length > 8) {
      setStatus("An idiom entry is a phrase of two to eight words.");
      return;
    }
    setOwnLexicon((current) => [
      ...current.filter((entry) =>
        entry.phrase.toLowerCase() !== ownPhrase.trim().toLowerCase()),
      {
        phrase: ownPhrase.trim(),
        meaning: ownMeaning.trim() || undefined,
        theme: ownTheme,
        transparency: ownTransparency,
        register: ownRegister,
      },
    ]);
    setStatus(
      `“${ownPhrase.trim()}” added to your lexicon for this visit. ` +
      "Your entry wins over the built-in table phrase for phrase.",
    );
    setOwnPhrase("");
    setOwnMeaning("");
  };

  const copyIdiom = (phrase: string, meaning: string) => {
    void copyText(`${phrase} — ${meaning}`).then((ok) =>
      setStatus(ok
        ? `Copied “${phrase}” with its gloss.`
        : `Copy did not work on this device. Here it is to type: ${phrase}`));
  };

  return (
    <section className="vp-tools-stack vp-tools-wave18-section" aria-label="Idioms">
      <SectionHeading
        title="Idioms: familiar phrases, described"
        explanation="Matches, image families, glosses, and candidate altered echoes."
      />
      <p className="vp-tools-note">
        The built-in table ({IDIOM_TABLES_VERSION}, review due{" "}
        {IDIOM_TABLES_REVIEW_DUE}) is finite and hand-authored:
        absence means “not in this table”, never that a phrase is
        novel or not an idiom. Many idioms also allow a literal
        reading; those stay flagged and context decides. Glosses
        are starting points, and density is a count, not a grade —
        no freshness verdict and no suggested replacements.
      </p>
      {profile.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which idiom reading to show"
        options={IDIOM_VIEWS}
        value={view}
        onPick={setView}
      />
      <Wave17Select
        id="vp-tools-idiom-theme-filter"
        label="Image family filter"
        value={themeFilter}
        options={[
          { value: "all" as const, label: "All image families" },
          ...IDIOM_THEMES.map((item) => ({ value: item.theme, label: item.label })),
        ]}
        onChange={setThemeFilter}
      />
      <Wave17Select
        id="vp-tools-idiom-form-filter"
        label="Shape filter"
        value={formFilter}
        options={[
          { value: "all" as const, label: "All shapes" },
          ...IDIOM_FORMS.map((item) => ({ value: item.form, label: item.label })),
        ]}
        onChange={setFormFilter}
      />
      {wave18Toggle({
        label: "Leave literal-possible idioms out",
        text: "Off counts them and flags the literal reading instead.",
        pressed: excludeAmbiguous,
        onToggle: () => setExcludeAmbiguous((value) => !value),
      })}
      {wave18Toggle({
        label: "Show altered-echo candidates",
        text: "Spans one content word away from a listed idiom.",
        pressed: includeEchoes,
        onToggle: () => setIncludeEchoes((value) => !value),
      })}

      <SectionHeading
        title="Add an idiom of your own"
        explanation="Your lexicon for this visit; your gloss wins over the table."
      />
      <Wave17TextField id="vp-tools-idiom-own-phrase" label="Phrase, two to eight words" value={ownPhrase} placeholder="For example a family saying" onChange={setOwnPhrase} />
      <Wave17TextField id="vp-tools-idiom-own-meaning" label="Meaning in your words (optional)" value={ownMeaning} placeholder="A starting gloss, in your words" onChange={setOwnMeaning} />
      <Wave17Select
        id="vp-tools-idiom-own-theme"
        label="Image family"
        value={ownTheme}
        options={IDIOM_THEMES.map((item) => ({ value: item.theme, label: item.label }))}
        onChange={setOwnTheme}
      />
      <Wave17Select
        id="vp-tools-idiom-own-transparency"
        label="How guessable the meaning is"
        value={ownTransparency}
        options={IDIOM_TRANSPARENCIES.map((value) => ({
          value,
          label: IDIOM_TRANSPARENCY_LABELS[value],
        }))}
        onChange={setOwnTransparency}
      />
      <Wave17Select
        id="vp-tools-idiom-own-register"
        label="Register lean"
        value={ownRegister}
        options={IDIOM_REGISTERS.map((value) => ({ value, label: value }))}
        onChange={setOwnRegister}
      />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addOwnIdiom}>
        Add to my lexicon for this visit
      </button>
      {ownLexicon.length > 0 && (
        <ul className="vp-tools-list">
          {ownLexicon.map((entry) => (
            <li key={entry.phrase} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.phrase}</span>
                <span className="vp-tools-row__text">
                  {entry.meaning ? `${entry.meaning} · ` : ""}
                  {themeLabel(entry.theme ?? "unclassified")} · your lexicon
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                aria-label={`Remove ${entry.phrase} from my lexicon`}
                onClick={() => setOwnLexicon((current) =>
                  current.filter((item) => item.phrase !== entry.phrase))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Idiom matches" value={String(profile.idiomMatchCount)} explanation={`${profile.idiomUniqueCount} distinct idioms in ${profile.wordCount} words.`} />
        <StatCard name="Density" value={profile.densityPer1000Words === null ? "not measured" : `${formatNumber(profile.densityPer1000Words)} per 1000`} explanation="A count per thousand words, never a grade." />
        <StatCard name="Words inside idioms" value={profile.markedTokenShare === null ? "not measured" : wave17Share(profile.markedTokenShare)} explanation={`${profile.markedTokenCount} words sit inside a match.`} />
        <StatCard name="Literal-possible" value={String(profile.ambiguousMatchCount)} explanation="Matches that also allow a literal reading." />
      </div>
      {profile.sampleStatus === "small-sample" && (
        <p className="vp-tools-note">
          Small sample: under fifty words, so treat density as a
          handful of words, not a settled rate.
        </p>
      )}
      {profile.truncatedByWordCap && (
        <p className="vp-tools-note">
          Reading the first {profile.wordCount} of{" "}
          {profile.totalWordCount} words.
        </p>
      )}

      {show("matches") && (
        <>
          <SectionHeading
            title="Idioms in this piece"
            explanation="Each match with its gloss, family, shape, and spread."
          />
          {profile.matches.length === 0 ? (
            <p className="vp-tools-note">
              No table-listed idioms matched. That means unlisted
              here, not unused in the language — your own lexicon
              above can teach this reading your phrases.
            </p>
          ) : (
            <ul className="vp-tools-list">
              {profile.matches.slice(0, WAVE18_ROW_CAP).map((match) => (
                <li key={match.phrase} className="vp-tools-card">
                  <div className="vp-tools-card__head">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-word__name">{match.phrase}</span>
                      <span className="vp-tools-row__text">
                        ×{match.count} · {themeLabel(match.theme)} ·{" "}
                        {formLabel(match.form)} · {match.register} register
                        {match.source === "caller" ? " · your lexicon" : ""}
                        {match.ambiguous ? " · literal reading also possible" : ""}
                      </span>
                    </div>
                  </div>
                  <p className="vp-tools-definition">
                    <strong>Gloss:</strong> {match.meaning}
                  </p>
                  <p className="vp-tools-card__text">
                    {IDIOM_TRANSPARENCY_LABELS[match.transparency]}.
                    Forms seen:{" "}
                    {match.formsSeen.map((form) => `${form.form} ×${form.count}`).join(", ")}.
                    Spread over {match.lineSpread} lines.
                  </p>
                  {match.occurrences.length > 0 && (
                    <p className="vp-tools-evidence">
                      “{snippetOf(match.occurrences[0].text)}” — line{" "}
                      {match.occurrences[0].lineIndex + 1}
                    </p>
                  )}
                  <div className="vp-tools-actions">
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-label={`Copy ${match.phrase} with its gloss`}
                      onClick={() => copyIdiom(match.phrase, match.meaning)}
                    >
                      Copy with gloss
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {profile.matchesTruncated && (
            <p className="vp-tools-note">
              More distinct idioms matched than are listed; counts
              above still cover the whole piece.
            </p>
          )}
        </>
      )}

      {show("families") && (
        <>
          <SectionHeading
            title="Image families and shapes"
            explanation="Where the matched idioms draw their pictures from."
          />
          <Wave17Chips
            label="By image family"
            items={profile.byTheme.filter((row) => row.count > 0).map((row) =>
              `${row.label} ×${row.count} (${row.uniqueCount} distinct)`)}
            emptyText="no matches yet."
          />
          <Wave17Chips
            label="By shape"
            items={profile.byForm.filter((row) => row.count > 0).map((row) =>
              `${row.label} ×${row.count}`)}
            emptyText="no matches yet."
          />
          <Wave17Chips
            label="By transparency"
            items={profile.byTransparency.filter((row) => row.count > 0).map((row) =>
              `${row.transparency} ×${row.count}`)}
            emptyText="no matches yet."
          />
          <Wave17Chips
            label="By register"
            items={profile.byRegister.filter((row) => row.count > 0).map((row) =>
              `${row.register} ×${row.count}`)}
            emptyText="no matches yet."
          />
          <p className="vp-tools-note">
            Transparency is a table reading of how guessable a
            meaning is from its literal words; it varies with the
            reader's first language and experience.
          </p>
        </>
      )}

      {show("echoes") && includeEchoes && (
        <>
          <SectionHeading
            title="Altered echoes"
            explanation="Candidates one content word away; intent is your call."
          />
          {profile.alteredEchoes.length === 0 ? (
            <p className="vp-tools-note">
              No altered-echo candidates read. Coincidence produces
              these too, so an empty list is unremarkable.
            </p>
          ) : (
            <ul className="vp-tools-list">
              {profile.alteredEchoes.slice(0, WAVE18_ROW_CAP).map((echo) => (
                <li key={`${echo.candidate}-${echo.idiom.phrase}`} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">“{echo.candidate}” ×{echo.count}</span>
                    <span className="vp-tools-row__text">
                      Beside listed “{echo.idiom.phrase}” — {echo.seenWord}{" "}
                      where the table has {echo.expectedWord}. A
                      candidate for you to judge, never a detected
                      intention or a mistake.
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {profile.alteredEchoesTruncated && (
            <p className="vp-tools-note">
              Showing some of {profile.alteredEchoTotal} candidates.
            </p>
          )}
        </>
      )}

      {show("lookup") && (
        <>
          <SectionHeading
            title="Look one up"
            explanation="Read a phrase against the table, or search by word."
          />
          <Wave17TextField
            id="vp-tools-idiom-lookup"
            label="Word or phrase"
            value={lookup}
            placeholder="Try “break the ice” or “weather”"
            onChange={setLookup}
          />
          {termReading && (
            <div className="vp-tools-card">
              <h4 className="vp-tools-card__title">
                {termReading.known ? termReading.known.phrase : termReading.term}
              </h4>
              <p className="vp-tools-card__text">{termReading.structuralReading}</p>
              {termReading.known && (
                <p className="vp-tools-card__text">
                  {themeLabel(termReading.known.theme)} ·{" "}
                  {formLabel(termReading.known.form)} ·{" "}
                  {IDIOM_TRANSPARENCY_LABELS[termReading.known.transparency]}
                  {termReading.matchedForm
                    ? ` · matched as “${termReading.matchedForm}”`
                    : ""}.
                </p>
              )}
              {termReading.related.length > 0 && (
                <Wave17Chips
                  label="Listed idioms sharing its image words"
                  items={termReading.related.map((item) => item.phrase)}
                  emptyText="none share an image word."
                />
              )}
            </div>
          )}
          {searchResults.length > 0 && (
            <ul className="vp-tools-list">
              {searchResults.map((result) => (
                <li key={result.idiom.phrase} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">{result.idiom.phrase}</span>
                    <span className="vp-tools-row__text">
                      {result.idiom.meaning} · matched in{" "}
                      {result.matchedIn.join(", ")} ·{" "}
                      {themeLabel(result.idiom.theme)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Copy ${result.idiom.phrase} with its gloss`}
                    onClick={() => copyIdiom(result.idiom.phrase, result.idiom.meaning)}
                  >
                    Copy
                  </button>
                </li>
              ))}
            </ul>
          )}
          {lookup.trim() !== "" && searchResults.length === 0 && (
            <p className="vp-tools-note">
              Nothing in the table matched that search. Unlisted,
              not unused.
            </p>
          )}
        </>
      )}

      {show("segments") && (
        <>
          <SectionHeading
            title="Parts and comparison"
            explanation="Idioms part by part, and beside a passage you paste."
          />
          {segments.segments.length === 0 ? (
            <p className="vp-tools-note">No parts read yet.</p>
          ) : (
            <ul className="vp-tools-list">
              {segments.segments.slice(0, WAVE18_ROW_CAP).map((segment) => (
                <li key={segment.label} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">{segment.label}</span>
                    <span className="vp-tools-row__text">
                      {segment.idiomMatchCount} matches,{" "}
                      {segment.idiomUniqueCount} distinct, in{" "}
                      {segment.wordCount} words
                      {segment.densityPer1000Words !== null
                        ? ` (${formatNumber(segment.densityPer1000Words)} per 1000)`
                        : ""}
                      {segment.matches.length > 0
                        ? `: ${segment.matches.slice(0, 6).map((match) => match.phrase).join(", ")}`
                        : ""}.
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {segments.sharedAcrossSegments.length > 0 && (
            <Wave17Chips
              label="Idioms recurring across parts"
              items={segments.sharedAcrossSegments.map((item) =>
                `${item.phrase} in ${item.segmentLabels.length} parts ×${item.totalCount}`)}
              emptyText="no idiom recurs across parts yet."
            />
          )}
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-idiom-compare">
              Passage to compare beside this piece (optional)
            </label>
            <textarea
              id="vp-tools-idiom-compare"
              className="vp-tools-input vp-tools-textarea"
              value={compareText}
              placeholder="Paste another passage; overlap is described, not judged."
              onChange={(event) => setCompareText(event.target.value)}
            />
          </div>
          {comparison && (
            <>
              <div className="vp-tools-stats">
                <StatCard name="This piece" value={`${comparison.idiomMatchCountA} matches`} explanation={`${comparison.wordCountA} words.`} />
                <StatCard name="Pasted passage" value={`${comparison.idiomMatchCountB} matches`} explanation={`${comparison.wordCountB} words.`} />
                <StatCard name="Shared idioms" value={String(comparison.sharedCount)} explanation={`${comparison.onlyACount} only here, ${comparison.onlyBCount} only there.`} />
                <StatCard name="Overlap" value={comparison.idiomJaccard === null ? "not measured" : wave17Share(comparison.idiomJaccard)} explanation="Shared over combined distinct idioms." />
              </div>
              {comparison.shared.length > 0 && (
                <Wave17Chips
                  label="Shared idioms"
                  items={comparison.shared.map((item) =>
                    `${item.phrase} ×${item.countA} / ×${item.countB}`)}
                  emptyText="no shared idioms."
                />
              )}
            </>
          )}
        </>
      )}
      {profile.caveats.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
    </section>
  );
}

/* ---------------- Synonym shades (synonymDepth) ---------------- */

function synonymShadeText(member: {
  intensity: number; formality: number; valence: number;
  specificity: number; register: string;
}): string {
  return `intensity ${member.intensity}, formality ${member.formality}, ` +
    `valence ${member.valence}, specificity ${member.specificity}, ${member.register}`;
}

function SynonymSection(props: { documentText: string }): JSX.Element {
  const [word, setWord] = useState("");
  const [compareWord, setCompareWord] = useState("");
  const [context, setContext] = useState("");
  const [targetIntensity, setTargetIntensity] = useState("");
  const [targetFormality, setTargetFormality] = useState("");
  const [targetValence, setTargetValence] = useState("");
  const [targetSpecificity, setTargetSpecificity] = useState("");
  const [clusterQuery, setClusterQuery] = useState("");
  const [status, setStatus] = useState("");

  const reading = useMemo(
    () => (word.trim() === "" ? null : synonymReading(word.trim())),
    [word],
  );
  const candidates = useMemo(
    () => (word.trim() === "" ? [] : synonymsFor(word.trim(), {
      targetIntensity: wave18Num(targetIntensity),
      targetFormality: wave18Num(targetFormality),
      targetValence: wave18Num(targetValence),
      targetSpecificity: wave18Num(targetSpecificity),
      maxResults: 24,
    })),
    [word, targetIntensity, targetFormality, targetValence, targetSpecificity],
  );
  const comparison = useMemo(
    () => (word.trim() !== "" && compareWord.trim() !== ""
      ? compareSynonyms(word.trim(), compareWord.trim())
      : null),
    [word, compareWord],
  );
  const substitution = useMemo(
    () => (word.trim() !== "" && compareWord.trim() !== ""
      ? assessSubstitution(
          word.trim(),
          compareWord.trim(),
          context.trim() === "" ? undefined : context,
        )
      : null),
    [word, compareWord, context],
  );
  const profile = useMemo(
    () => analyzeSynonyms(props.documentText),
    [props.documentText],
  );
  const clusters = useMemo(
    () => (clusterQuery.trim() === ""
      ? []
      : searchSynonymClusters(clusterQuery.trim(), { maxResults: 12 })),
    [clusterQuery],
  );

  return (
    <section className="vp-tools-stack vp-tools-wave19-section" aria-label="Synonym shades">
      <SectionHeading
        title="Synonym shades: how near-synonyms differ"
        explanation="Intensity, formality, valence, and specificity within each cluster."
      />
      <p className="vp-tools-note">
        True synonyms barely exist: every member differs somewhere,
        and the notes say where. Shade readings are hand-authored
        guidance relative within a cluster, not measurements of
        English. A word missing here means only “not in this table”.
        Table {SYNONYM_TABLES_VERSION}, review due {SYNONYM_TABLES_REVIEW_DUE}.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Chips
        label="Shade dimensions"
        items={SYNONYM_DIMENSIONS.map(
          (dim) => `${dim.label}: ${dim.lowLabel} to ${dim.highLabel}`,
        )}
        emptyText="none."
      />

      <Wave17TextField
        id="vp-tools-synonym-word"
        label="Word to explore"
        value={word}
        placeholder="Try “angry”, “walk”, or “bright”"
        onChange={setWord}
      />
      {reading && !reading.known && (
        <p className="vp-tools-note">
          “{reading.term}” is not in this table. That says nothing
          about the word itself — try a cluster search below.
        </p>
      )}
      {reading?.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {reading && reading.memberships.length > 0 && (
        <Wave19Rows
          title="Clusters this word belongs to"
          explanation="Sense-specific clusters; a word can sit in several senses."
          emptyText="No clusters for this word in the table."
          rows={reading.memberships.map((membership) => ({
            name: `${membership.clusterLabel} (${membership.pos})`,
            text: `${membership.sense} This word: ${synonymShadeText(membership.member)}. ` +
              membership.member.note +
              (membership.member.caution ? ` Caution: ${membership.member.caution}` : ""),
          }))}
        />
      )}
      {reading && reading.confusables.length > 0 && (
        <Wave19Rows
          title="Confusable pairs"
          explanation="Near neighbours whose distinction is easy to blur."
          emptyText="No confusable pair names this word."
          rows={reading.confusables.map((pair) => ({
            name: `${pair.a} / ${pair.b}`,
            text: pair.distinction,
          }))}
        />
      )}

      <SectionHeading
        title="Aim at a shade (optional)"
        explanation="Set target readings; candidates sort toward the shade you name."
      />
      <Wave17TextField id="vp-tools-synonym-target-intensity" label="Target intensity, 1–5" value={targetIntensity} placeholder="Mild to extreme" type="number" onChange={setTargetIntensity} />
      <Wave17TextField id="vp-tools-synonym-target-formality" label="Target formality, −2 to 2" value={targetFormality} placeholder="Casual to formal" type="number" onChange={setTargetFormality} />
      <Wave17TextField id="vp-tools-synonym-target-valence" label="Target valence, −2 to 2" value={targetValence} placeholder="Negative to positive colouring" type="number" onChange={setTargetValence} />
      <Wave17TextField id="vp-tools-synonym-target-specificity" label="Target specificity, 1–5" value={targetSpecificity} placeholder="Broad to narrow" type="number" onChange={setTargetSpecificity} />
      {word.trim() !== "" && (
        <Wave19Rows
          title="Near-synonyms by shade"
          explanation="Closest shades first; each note names the distinction kept."
          emptyText="No candidates in the table for this word."
          rows={candidates.map((candidate) => ({
            name: candidate.term,
            text: `${candidate.clusterLabel}: ${synonymShadeText(candidate.member)}. ` +
              candidate.member.note +
              (candidate.reasons.length > 0
                ? ` ${candidate.reasons.join(" ")}`
                : ""),
          }))}
        />
      )}

      <SectionHeading
        title="Compare or substitute"
        explanation="Set a second word beside the first, in a sentence if you give one."
      />
      <Wave17TextField id="vp-tools-synonym-compare" label="Second word" value={compareWord} placeholder="The word you are weighing against the first" onChange={setCompareWord} />
      <Wave17TextField id="vp-tools-synonym-context" label="Sentence it would sit in (optional)" value={context} placeholder="Paste the line to check the swap in place" onChange={setContext} />
      {comparison?.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {substitution && (
        <div className="vp-tools-card">
          <p className="vp-tools-card__text">
            <strong>Swap reading:</strong> {substitution.fit.replace(/-/g, " ")}.
          </p>
          {substitution.shifts.map((line, index) => (
            <p key={index} className="vp-tools-card__text">{line}</p>
          ))}
          {substitution.formChecks.map((line, index) => (
            <p key={`form-${index}`} className="vp-tools-card__text">{line}</p>
          ))}
        </div>
      )}

      <SectionHeading
        title="This piece's clusters"
        explanation="Which synonym clusters the piece draws on, and how it varies."
      />
      <div className="vp-tools-stats">
        <StatCard name="Cluster hits" value={String(profile.hitCount)} explanation={`In ${profile.wordCount} words; ${profile.distinctClusters} clusters touched.`} />
        <StatCard name="Marked share" value={profile.markedTokenShare === null ? "not measured" : wave17Share(profile.markedTokenShare)} explanation="Share of words the table knows; the rest stay unlisted." />
        <StatCard name="Mean intensity" value={wave19NumText(profile.meanIntensity)} explanation="Of the table's readings for this piece's hits." />
        <StatCard name="Varied clusters" value={profile.variedClusterShare === null ? "not measured" : wave17Share(profile.variedClusterShare)} explanation="Clusters where the piece uses more than one member." />
      </div>
      {profile.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <Wave19Rows
        title="Clusters in this piece"
        explanation="Hits per cluster, with the forms the piece actually uses."
        emptyText="No table words read in this piece yet."
        rows={profile.clusters.map((cluster) => ({
          name: `${cluster.clusterLabel} (${cluster.pos})`,
          text: `${cluster.count} hits, ${cluster.distinctTerms} distinct forms: ` +
            cluster.forms.map((form) => `${form.term} ×${form.count}`).join(", ") + ".",
        }))}
      />
      <Wave17Chips
        label="Registers among hits"
        items={profile.registers.map((item) => `${item.register} ×${item.count}`)}
        emptyText="no hits yet."
      />
      {profile.caveats.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      <Wave17TextField
        id="vp-tools-synonym-cluster-search"
        label="Search clusters by sense or member"
        value={clusterQuery}
        placeholder="Try “anger”, “house”, or a member word"
        onChange={setClusterQuery}
      />
      {clusterQuery.trim() !== "" && (
        <Wave19Rows
          title="Matching clusters"
          explanation="Clusters whose sense or members match every word you typed."
          emptyText="No cluster matches that search in this table."
          rows={clusters.map((cluster) => ({
            name: `${cluster.label} (${cluster.pos})`,
            text: `${cluster.sense} Members: ` +
              cluster.members.map((member) => member.term).join(", ") + ".",
          }))}
        />
      )}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          profile.summary.join("\n"),
          "Copied the synonym profile summary.",
          setStatus,
        )}
      >
        Copy synonym summary
      </button>
    </section>
  );
}

/* ---------------- Antonym axes (antonymDepth) ---------------- */

function antonymMemberText(member: {
  strength: number; formality: number; valence: number; register: string;
}): string {
  return `strength ${member.strength}/5, formality ${member.formality}, ` +
    `valence ${member.valence}, ${member.register}`;
}

function AntonymSection(props: { documentText: string }): JSX.Element {
  const [word, setWord] = useState("");
  const [targetStrength, setTargetStrength] = useState("");
  const [includeMidpoints, setIncludeMidpoints] = useState(false);
  const [kindFilter, setKindFilter] = useState<string>("");
  const [compareWord, setCompareWord] = useState("");
  const [context, setContext] = useState("");
  const [candidateWords, setCandidateWords] = useState("");
  const [axisQuery, setAxisQuery] = useState("");
  const [ownTerm, setOwnTerm] = useState("");
  const [ownAxis, setOwnAxis] = useState<string>(ANTONYM_AXES[0].id);
  const [ownPole, setOwnPole] = useState<AntonymPole>("a");
  const [ownStrength, setOwnStrength] = useState("");
  const [ownLexicon, setOwnLexicon] = useState<AntonymLexiconEntry[]>([]);
  const [status, setStatus] = useState("");

  const options = useMemo(
    () => ({
      lexicon: ownLexicon,
      kinds: kindFilter === "" ? undefined : [kindFilter as AntonymKind],
    }),
    [ownLexicon, kindFilter],
  );
  const reading = useMemo(
    () => (word.trim() === "" ? null : antonymReading(word.trim(), options)),
    [word, options],
  );
  const candidates = useMemo(
    () => (word.trim() === "" ? [] : antonymsFor(word.trim(), {
      ...options,
      targetStrength: wave18Num(targetStrength),
      includeMidpoints,
      maxResults: 24,
    })),
    [word, options, targetStrength, includeMidpoints],
  );
  const comparison = useMemo(
    () => (word.trim() !== "" && compareWord.trim() !== ""
      ? compareAntonyms(word.trim(), compareWord.trim(), options)
      : null),
    [word, compareWord, options],
  );
  const swap = useMemo(
    () => (word.trim() !== "" && compareWord.trim() !== ""
      ? assessAntonymSwap(
          word.trim(),
          compareWord.trim(),
          context.trim() === "" ? undefined : context,
          options,
        )
      : null),
    [word, compareWord, context, options],
  );
  const annotated = useMemo(
    () => (word.trim() === "" || candidateWords.trim() === ""
      ? []
      : annotateAntonymCandidates(
          word.trim(),
          wave17Words(candidateWords).map((candidate) => ({ word: candidate })),
          { ...options, maxResults: 24 },
        )),
    [word, candidateWords, options],
  );
  const profile = useMemo(
    () => analyzeAntonyms(props.documentText, options),
    [props.documentText, options],
  );
  const segments = useMemo(
    () => analyzeAntonymSegments(
      documentParts(props.documentText).slice(0, 60)
        .map((part) => ({ label: part.id, text: part.text })),
      options,
    ),
    [props.documentText, options],
  );
  const axes = useMemo(
    () => (axisQuery.trim() === ""
      ? []
      : searchAntonymAxes(axisQuery.trim(), { ...options, maxResults: 12 })),
    [axisQuery, options],
  );

  const addOwnWord = () => {
    if (ownTerm.trim() === "") {
      setStatus("Type your own word first; your pole reading is the authority here.");
      return;
    }
    const entry: AntonymLexiconEntry = {
      axisId: ownAxis,
      term: ownTerm.trim(),
      pole: ownPole,
      strength: wave18Num(ownStrength),
    };
    setOwnLexicon((current) => [
      ...current.filter((item) =>
        !(item.axisId === entry.axisId &&
          item.term.toLowerCase() === entry.term.toLowerCase())),
      entry,
    ]);
    setStatus(
      `“${ownTerm.trim()}” added to this sheet's table on the ` +
      `${ownPole === "midpoint" ? "midpoint" : `${ownPole.toUpperCase()} pole`}. ` +
      "It wins over the built-in reading for this visit.",
    );
    setOwnTerm("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave20-section" aria-label="Antonym axes">
      <SectionHeading
        title="Antonym axes: oppose how, and how strongly"
        explanation="Poles, midpoints, matched flips, traps, and pole balance."
      />
      <p className="vp-tools-note">
        Oppositions sit on axes with two poles and, where English
        keeps one, a named midpoint. Strength, formality, and
        valence are hand-authored guidance relative within an
        axis, not measurements. Negation is not opposition:
        “not hot” does not land on cold. A word missing here
        means only “not in this table”. Table{" "}
        {ANTONYM_TABLES_VERSION}, review due {ANTONYM_TABLES_REVIEW_DUE}.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave19Rows
        title="Kinds of opposition"
        explanation="The kind decides what negation, comparison, and a flip do."
        emptyText="No kinds listed."
        rows={ANTONYM_KINDS.map((kind) => ({
          name: `${kind.label} — ${kind.example}`,
          text: kind.description,
        }))}
      />

      <Wave17TextField
        id="vp-tools-antonym-word"
        label="Word to explore"
        value={word}
        placeholder="Try “hot”, “light”, or “buy”"
        onChange={setWord}
      />
      {reading && !reading.known && (
        <p className="vp-tools-note">
          “{reading.term}” is not in this table. That says nothing
          about the word itself — annotate a thesaurus list below,
          or add your own reading.
        </p>
      )}
      {reading?.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {reading && reading.memberships.length > 0 && (
        <Wave19Rows
          title="Axes this word sits on"
          explanation="One axis per sense; a word can oppose two ways at once."
          emptyText="No axes for this word in the table."
          rows={reading.memberships.map((membership) => ({
            name: `${membership.axisLabel} (${membership.pos})`,
            text: `${membership.dimension} This word: ${antonymMemberText(membership.member)}. ` +
              membership.member.note +
              (membership.member.caution
                ? ` Caution: ${membership.member.caution}`
                : "") +
              (membership.midpoints.length > 0
                ? ` Between the poles: ${membership.midpoints.map((item) => item.term).join(", ")}.`
                : "") +
              (membership.samePole.length > 0
                ? ` Same pole: ${membership.samePole.map((item) => item.term).join(", ")}.`
                : ""),
          }))}
        />
      )}

      <SectionHeading
        title="Aim the flip (optional)"
        explanation="Matched strength by default; set a target to flip gently."
      />
      <Wave17TextField id="vp-tools-antonym-target" label="Target strength, 0–5" value={targetStrength} placeholder="Blank matches the word's own strength" type="number" onChange={setTargetStrength} />
      <Wave17Select
        id="vp-tools-antonym-kind"
        label="Opposition kind"
        value={kindFilter}
        options={[
          { value: "", label: "Every kind" },
          ...ANTONYM_KINDS.map((kind) => ({ value: kind.kind, label: kind.label })),
        ]}
        onChange={setKindFilter}
      />
      {wave18Toggle({
        label: "Include midpoint landings",
        text: "Off flips pole to pole; on also lists named midpoints.",
        pressed: includeMidpoints,
        onToggle: () => setIncludeMidpoints((value) => !value),
      })}
      {word.trim() !== "" && (
        <Wave19Rows
          title="Opposites by strength match"
          explanation="Balanced flips first; each note names what the word keeps."
          emptyText="No opposite-pole candidates in the table for this word."
          rows={candidates.map((candidate) => ({
            name: candidate.term,
            text: `${candidate.axisLabel}: ${antonymMemberText(candidate.member)}. ` +
              candidate.member.note +
              (candidate.reasons.length > 0
                ? ` ${candidate.reasons.join(", ")}.`
                : ""),
          }))}
        />
      )}

      <SectionHeading
        title="Compare or flip in a sentence"
        explanation="Set a second word beside the first, in context if you give one."
      />
      <Wave17TextField id="vp-tools-antonym-compare" label="Second word" value={compareWord} placeholder="The word you are weighing against the first" onChange={setCompareWord} />
      <Wave17TextField id="vp-tools-antonym-context" label="Sentence it would sit in (optional)" value={context} placeholder="Paste the line to check the flip in place" onChange={setContext} />
      {comparison?.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {swap && (
        <div className="vp-tools-card">
          <p className="vp-tools-card__text">
            <strong>Flip reading:</strong> {swap.fit.replace(/-/g, " ")}.
          </p>
          {swap.shifts.map((line, index) => (
            <p key={index} className="vp-tools-card__text">{line}</p>
          ))}
          {swap.formChecks.map((line, index) => (
            <p key={`form-${index}`} className="vp-tools-card__text">{line}</p>
          ))}
        </div>
      )}
      <Wave17TextField
        id="vp-tools-antonym-candidates"
        label="Thesaurus candidates to annotate (comma-separated, optional)"
        value={candidateWords}
        placeholder="A flat opposite list, checked against the axes"
        onChange={setCandidateWords}
      />
      {annotated.length > 0 && (
        <Wave19Rows
          title="Candidates annotated"
          explanation="True flips, midpoints, same-pole words, and unknowns kept."
          emptyText="No candidates to annotate yet."
          rows={annotated.map((item) => ({
            name: item.term,
            text: `${item.status.replace(/-/g, " ")}. ${item.note}`,
          }))}
        />
      )}

      <SectionHeading
        title="Add your own word (optional)"
        explanation="Your pole and strength reading wins for this visit only."
      />
      <Wave17TextField id="vp-tools-antonym-own-term" label="Your word" value={ownTerm} placeholder="A word from your own vocabulary" onChange={setOwnTerm} />
      <Wave17Select
        id="vp-tools-antonym-own-axis"
        label="Axis it sits on"
        value={ownAxis}
        options={ANTONYM_AXES.map((axis) => ({ value: axis.id, label: axis.label }))}
        onChange={setOwnAxis}
      />
      <Wave17Select
        id="vp-tools-antonym-own-pole"
        label="Pole it sits on"
        value={ownPole}
        options={[
          { value: "a", label: "A pole (first named side)" },
          { value: "b", label: "B pole (second named side)" },
          { value: "midpoint", label: "Midpoint" },
        ]}
        onChange={setOwnPole}
      />
      <Wave17TextField id="vp-tools-antonym-own-strength" label="Strength, 0–5 (optional)" value={ownStrength} placeholder="Distance from the centre, your reading" type="number" onChange={setOwnStrength} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addOwnWord}>
        Add my word to this sheet
      </button>
      {ownLexicon.length > 0 && (
        <ul className="vp-tools-list">
          {ownLexicon.map((entry) => (
            <li key={`${entry.axisId}-${entry.term}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{entry.term}</span>
                <span className="vp-tools-row__text">
                  {ANTONYM_AXES.find((axis) => axis.id === entry.axisId)?.label ?? entry.axisId}
                  {" · "}
                  {entry.pole === "midpoint" ? "midpoint" : `${entry.pole.toUpperCase()} pole`}
                  {entry.strength !== undefined ? ` · strength ${entry.strength}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => setOwnLexicon((current) =>
                  current.filter((item) => item !== entry))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="This piece's axes"
        explanation="Which oppositions the piece draws on, and pole balance."
      />
      <div className="vp-tools-stats">
        <StatCard name="Axis hits" value={String(profile.hitCount)} explanation={`In ${profile.wordCount} words; ${profile.distinctAxes} axes touched.`} />
        <StatCard name="Marked share" value={profile.markedTokenShare === null ? "not measured" : wave17Share(profile.markedTokenShare)} explanation="Share of words the table knows; the rest stay unlisted." />
        <StatCard name="Both poles present" value={String(profile.bothPoleAxisCount)} explanation={`${profile.oneSidedAxisCount} axes one-sided or midpoint-only.`} />
        <StatCard name="Contrast sentences" value={String(profile.contrastSentenceCount)} explanation="Sentences holding both poles of one axis." />
      </div>
      {profile.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <Wave19Rows
        title="Axes in this piece"
        explanation="Hits per axis, split by pole, with the forms used."
        emptyText="No table words read in this piece yet."
        rows={profile.axes.map((axis) => ({
          name: `${axis.axisLabel} (${axis.pos})`,
          text: `${axis.count} hits: ${axis.aCount} A pole, ${axis.bCount} B pole, ` +
            `${axis.midpointCount} midpoint; forms: ` +
            axis.forms.map((form) => `${form.term} ×${form.count}`).join(", ") + ".",
        }))}
      />
      {profile.sentenceContrasts.length > 0 && (
        <Wave19Rows
          title="Both poles in one sentence"
          explanation="Antithesis material: opposite poles meeting in a sentence."
          emptyText="No sentence holds both poles of an axis yet."
          rows={profile.sentenceContrasts.map((contrast) => ({
            name: `${contrast.axisLabel} · sentence ${contrast.sentenceIndex + 1}`,
            text: `${contrast.aTerms.join(", ")} against ${contrast.bTerms.join(", ")}.`,
          }))}
        />
      )}
      {segments.poleFlips.length > 0 && (
        <Wave19Rows
          title="Pole flips across parts"
          explanation="Axes whose dominant pole changes from part to part."
          emptyText="No axis flips its dominant pole across parts."
          rows={segments.poleFlips.map((flip) => ({
            name: flip.axisLabel,
            text: flip.segmentPoles
              .map((part) =>
                `${part.label}: ${part.dominantPole.toUpperCase()} pole ` +
                `(${part.aCount} A, ${part.bCount} B)`)
              .join("; ") + ".",
          }))}
        />
      )}
      {segments.sharedAxes.length > 0 && (
        <Wave17Chips
          label="Axes recurring across parts"
          items={segments.sharedAxes.map((axis) =>
            `${axis.axisLabel} in ${axis.segmentLabels.length} parts`)}
          emptyText="none recurring yet."
        />
      )}
      <Wave17Chips
        label="Registers among hits"
        items={profile.registers
          .filter((item) => item.count > 0)
          .map((item) => `${item.register} ×${item.count}`)}
        emptyText="no hits yet."
      />
      {profile.caveats.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      <Wave17TextField
        id="vp-tools-antonym-axis-search"
        label="Search axes by dimension or member"
        value={axisQuery}
        placeholder="Try “temperature”, “buy”, or a member word"
        onChange={setAxisQuery}
      />
      {axisQuery.trim() !== "" && (
        <Wave19Rows
          title="Matching axes"
          explanation="Axes whose dimension or members match every word typed."
          emptyText="No axis matches that search in this table."
          rows={axes.map((axis) => ({
            name: `${axis.label} (${axis.pos})`,
            text: `${axis.dimension} Members: ` +
              axis.members.map((member) => member.term).join(", ") + ".",
          }))}
        />
      )}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          profile.summary.join("\n"),
          "Copied the antonym profile summary.",
          setStatus,
        )}
      >
        Copy antonym summary
      </button>
    </section>
  );
}

/* ---------------- Homophone sets (homophoneDepth) ---------------- */

function HomophoneSection(props: { documentText: string }): JSX.Element {
  const [word, setWord] = useState("");
  const [sortBy, setSortBy] = useState<HomophoneSortBy>("pun");
  const [kindFilter, setKindFilter] = useState<string>("");
  const [compareWord, setCompareWord] = useState("");
  const [context, setContext] = useState("");
  const [setQuery, setSetQuery] = useState("");
  const [ownTerm, setOwnTerm] = useState("");
  const [ownSet, setOwnSet] = useState("");
  const [ownPos, setOwnPos] = useState<HomophonePos>("noun");
  const [ownRegister, setOwnRegister] = useState<HomophoneRegister>("neutral");
  const [ownGloss, setOwnGloss] = useState("");
  const [ownLexicon, setOwnLexicon] = useState<HomophoneLexiconEntry[]>([]);
  const [status, setStatus] = useState("");

  const options = useMemo(
    () => ({
      lexicon: ownLexicon,
      kinds: kindFilter === "" ? undefined : [kindFilter as HomophoneKind],
    }),
    [ownLexicon, kindFilter],
  );
  const reading = useMemo(
    () => (word.trim() === "" ? null : homophoneReading(word.trim(), options)),
    [word, options],
  );
  const mates = useMemo(
    () => (word.trim() === "" ? [] : homophonesFor(word.trim(), {
      ...options,
      sortBy,
      maxResults: 24,
    })),
    [word, options, sortBy],
  );
  const comparison = useMemo(
    () => (word.trim() !== "" && compareWord.trim() !== ""
      ? compareHomophones(word.trim(), compareWord.trim(), options)
      : null),
    [word, compareWord, options],
  );
  const swap = useMemo(
    () => (word.trim() !== "" && compareWord.trim() !== ""
      ? assessHomophoneSwap(
          word.trim(),
          compareWord.trim(),
          context.trim() === "" ? undefined : context,
          options,
        )
      : null),
    [word, compareWord, context, options],
  );
  const profile = useMemo(
    () => analyzeHomophones(props.documentText, options),
    [props.documentText, options],
  );
  const sets = useMemo(
    () => (setQuery.trim() === ""
      ? []
      : searchHomophoneSets(setQuery.trim(), { ...options, maxResults: 12 })),
    [setQuery, options],
  );
  const kindLabel = (kind: HomophoneKind): string =>
    HOMOPHONE_KINDS.find((info) => info.kind === kind)?.label ?? kind;

  const addOwnWord = () => {
    if (ownTerm.trim() === "" || ownSet.trim() === "") {
      setStatus("Type your word and the set label it joins, in your own words.");
      return;
    }
    const entry: HomophoneLexiconEntry = {
      setId: ownSet.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      term: ownTerm.trim(),
      pos: ownPos,
      register: ownRegister,
      gloss: ownGloss.trim() || undefined,
      label: ownSet.trim(),
    };
    setOwnLexicon((current) => [
      ...current.filter((item) =>
        !(item.setId === entry.setId &&
          item.term.toLowerCase() === entry.term.toLowerCase())),
      entry,
    ]);
    setStatus(
      `“${ownTerm.trim()}” added to this sheet's table in “${ownSet.trim()}”. ` +
      "Add its sound-mate the same way to complete the set.",
    );
    setOwnTerm("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave21-section" aria-label="Homophone sets">
      <SectionHeading
        title="Homophones: same sound, different spelling"
        explanation="Sound-mates, accent traps, swaps, and echoes in your piece."
      />
      <p className="vp-tools-note">
        Same sound is accent-relative: exact sets match in most
        varieties, dialect sets need the merger their note names,
        and near sets differ in careful speech. Pun and confusion
        scores are hand-authored ranking guidance, not
        measurements. A swapped spelling is reported as a meaning
        and grammar change, never as an error — in a hook it may
        be the whole point. A word missing here means only “not
        in this table”. Table {HOMOPHONE_TABLES_VERSION}, review
        due {HOMOPHONE_TABLES_REVIEW_DUE}.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave19Rows
        title="Kinds of same-sound set"
        explanation="The kind decides where the sound-match actually holds."
        emptyText="No kinds listed."
        rows={HOMOPHONE_KINDS.map((info) => ({
          name: `${info.label} — ${info.example}`,
          text: info.description,
        }))}
      />

      <Wave17TextField
        id="vp-tools-homophone-word"
        label="Word to explore"
        value={word}
        placeholder="Try “their”, “right”, or “read”"
        onChange={setWord}
      />
      {reading && !reading.known && (
        <p className="vp-tools-note">
          “{reading.term}” is not in this table. That says nothing
          about the word itself — add your own set below.
        </p>
      )}
      {reading?.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {reading && reading.memberships.length > 0 && (
        <Wave19Rows
          title="Sets this word sits in"
          explanation="One set per sound; a word can sit in several at once."
          emptyText="No sets for this word in the table."
          rows={reading.memberships.map((membership) => ({
            name: `${membership.setLabel} (${kindLabel(membership.kind).toLowerCase()})`,
            text: `${membership.respelling ? `${membership.respelling}. ` : ""}` +
              `This spelling: ${membership.member.pos}, ${membership.member.gloss} ` +
              `Example: ${membership.member.example} ${membership.note}` +
              (membership.member.caution
                ? ` Caution: ${membership.member.caution}` : ""),
          }))}
        />
      )}
      {reading?.heteronym && (
        <Wave19Rows
          title="Same spelling, two sounds"
          explanation="A heteronym trap: only one reading joins the set above."
          emptyText="No heteronym trap listed for this spelling."
          rows={reading.heteronym.readings.map((trapReading) => ({
            name: `${reading.heteronym?.term} — ${trapReading.respelling}`,
            text: `${trapReading.pos}: ${trapReading.gloss}`,
          }))}
        />
      )}

      <SectionHeading
        title="Rank the mates (optional)"
        explanation="By pun potential, confusion risk, commonness, or A–Z."
      />
      <Wave17Select
        id="vp-tools-homophone-sort"
        label="Rank sound-mates by"
        value={sortBy}
        options={[
          { value: "pun", label: "Pun potential" },
          { value: "confusion", label: "Confusion risk" },
          { value: "commonness", label: "Commonness" },
          { value: "alpha", label: "A–Z" },
        ]}
        onChange={setSortBy}
      />
      <Wave17Select
        id="vp-tools-homophone-kind"
        label="Set kind"
        value={kindFilter}
        options={[
          { value: "", label: "Every kind" },
          ...HOMOPHONE_KINDS.map((info) => ({ value: info.kind, label: info.label })),
        ]}
        onChange={setKindFilter}
      />
      {word.trim() !== "" && (
        <Wave19Rows
          title="Sound-mates"
          explanation="Each mate with its grammar, gloss, and ranking reasons."
          emptyText="No sound-mates in the table for this word."
          rows={mates.map((mate) => ({
            name: mate.term,
            text: `${mate.setLabel}; ${mate.member.pos}, ${mate.member.gloss} ` +
              `Pun ${mate.punScore}/10, confusion ${mate.confusionScore}/10, ` +
              `spellings ${mate.spellingDistance} edits apart` +
              (mate.samePos ? "; same part of speech" : "; grammar flips") +
              (mate.reasons.length > 0 ? `. ${mate.reasons.join(" ")}` : "."),
          }))}
        />
      )}

      <SectionHeading
        title="Compare and swap (optional)"
        explanation="What flipping one spelling for the other would change."
      />
      <Wave17TextField id="vp-tools-homophone-compare" label="Second spelling" value={compareWord} placeholder="The mate you might swap in" onChange={setCompareWord} />
      <Wave17TextField id="vp-tools-homophone-context" label="Sentence to test the swap in (optional)" value={context} placeholder="Paste the line as written" onChange={setContext} />
      {comparison?.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {swap && (
        <Wave19Rows
          title="Swap reading"
          explanation="Meaning and grammar shifts, described — never a verdict."
          emptyText="No swap shifts read for this pair."
          rows={[
            {
              name: `${swap.original} → ${swap.replacement}`,
              text: `Fit: ${swap.fit.replace(/-/g, " ")}.`,
            },
            ...swap.shifts.map((shift) => ({ name: "Shift", text: shift })),
            ...swap.formChecks.map((check) => ({ name: "Form check", text: check })),
          ]}
        />
      )}

      <SectionHeading
        title="Find a set"
        explanation="Search set labels, members, and notes in the table."
      />
      <Wave17TextField id="vp-tools-homophone-set-query" label="Set search" value={setQuery} placeholder="Try “there” or “merger”" onChange={setSetQuery} />
      {setQuery.trim() !== "" && (
        <Wave19Rows
          title="Matching sets"
          explanation="Members in table order, with the trap each set carries."
          emptyText="No set matches that search in this table."
          rows={sets.map((set) => ({
            name: `${set.label} (${kindLabel(set.kind).toLowerCase()})`,
            text: `${set.respelling ? `${set.respelling}. ` : ""}${set.note} ` +
              `Members: ${set.members.map((member) => member.term).join(", ")}.`,
          }))}
        />
      )}

      <SectionHeading
        title="Add your own set member"
        explanation="Your reading wins over the table for this visit."
      />
      <Wave17TextField id="vp-tools-homophone-own-term" label="Your word" value={ownTerm} placeholder="The spelling you use" onChange={setOwnTerm} />
      <Wave17TextField id="vp-tools-homophone-own-set" label="Set label it joins" value={ownSet} placeholder="For example “sail / sale”" onChange={setOwnSet} />
      <Wave17Select id="vp-tools-homophone-own-pos" label="Part of speech" value={ownPos} options={HOMOPHONE_POSES.map((pos) => ({ value: pos, label: pos }))} onChange={setOwnPos} />
      <Wave17Select id="vp-tools-homophone-own-register" label="Register" value={ownRegister} options={HOMOPHONE_REGISTERS.map((register) => ({ value: register, label: register }))} onChange={setOwnRegister} />
      <Wave17TextField id="vp-tools-homophone-own-gloss" label="Gloss, in your words (optional)" value={ownGloss} placeholder="What this spelling means here" onChange={setOwnGloss} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addOwnWord}>
        Add to this sheet's table
      </button>
      {ownLexicon.length > 0 && (
        <Wave17Chips
          label="Your added members"
          items={ownLexicon.map((entry) => `${entry.term} (${entry.label ?? entry.setId})`)}
          emptyText="none added yet."
        />
      )}

      <SectionHeading
        title="Same-sound sets in this piece"
        explanation="Which sets the piece draws on, and where mates meet."
      />
      <div className="vp-tools-stats">
        <StatCard name="Set hits" value={String(profile.hitCount)} explanation={`${profile.distinctTerms} spellings across ${profile.distinctSets} sets.`} />
        <StatCard name="Mates meeting" value={String(profile.coPresentSetCount)} explanation={`${profile.echoSentenceCount} sentences hold two mates.`} />
        <StatCard name="Ambiguous hits" value={String(profile.ambiguousHitCount)} explanation="Spellings in several sets; intended sound is yours to say." />
        <StatCard name="Sample" value={profile.sampleStatus.replace(/-/g, " ")} explanation={`${profile.wordCount} words read in this piece.`} />
      </div>
      {profile.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <Wave19Rows
        title="Sets drawn on"
        explanation="Hits per set, with the spellings actually used."
        emptyText="No table set appears in this piece yet."
        rows={profile.sets.map((set) => ({
          name: `${set.setLabel} (${kindLabel(set.kind).toLowerCase()})`,
          text: `${set.count} hits, ${set.distinctTerms} spellings: ` +
            set.forms.map((form) => `${form.term} ×${form.count}`).join(", ") +
            (set.matesPresent ? "; mates meet in this piece." : "."),
        }))}
      />
      <Wave19Rows
        title="Echoes inside one sentence"
        explanation="Two mates in one sentence: pun material or a proofreading catch."
        emptyText="No sentence holds two mates of one set yet."
        rows={profile.sentenceEchoes.map((echo) => ({
          name: echo.setLabel,
          text: `Sentence ${echo.sentenceIndex + 1}: ${echo.terms.join(" + ")}.`,
        }))}
      />
      {profile.caveats.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [...profile.summary, ...profile.caveats].join("\n"),
          "Copied the homophone reading.",
          setStatus,
        )}
      >
        Copy homophone reading
      </button>
    </section>
  );
}

/* ---------------- Suffix depth (suffixDepth) ---------------- */

type SuffixView = "all" | "profile" | "functions" | "evidence" | "word" | "build";

const SUFFIX_VIEWS: readonly { id: SuffixView; name: string; explanation: string }[] = [
  { id: "all", name: "All suffix readings", explanation: "Profile, functions, evidence, one word, and building." },
  { id: "profile", name: "Passage profile", explanation: "Endings counted across this piece, with sample size." },
  { id: "functions", name: "What endings do", explanation: "Function, productivity, layer, and stacking counts." },
  { id: "evidence", name: "Evidence words", explanation: "Words carrying each ending, as they stand in lines." },
  { id: "word", name: "One word", explanation: "Stem, layers, spelling at the seam, and open readings." },
  { id: "build", name: "Build from a stem", explanation: "Candidate forms from a stem, attested ones marked." },
];

function SuffixSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<SuffixView>("all");
  const [word, setWord] = useState("");
  const [stem, setStem] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<SuffixView, "all">): boolean => view === "all" || view === id;

  const profile = useMemo(
    () => analyzeSuffixProfile(props.documentText, {
      maxWords: wave18Num(maxWords),
    }),
    [props.documentText, maxWords],
  );
  const documentWords = useMemo(
    () => [...harvestDocumentWords(props.documentText).keys()].slice(0, 2000),
    [props.documentText],
  );
  const reading = useMemo(
    () => (word.trim() === "" ? null : analyzeSuffixes(word.trim(), {
      knownWords: documentWords,
    })),
    [word, documentWords],
  );
  const mates = useMemo(
    () => (word.trim() === "" ? [] : findSuffixMates(word.trim(), documentWords)),
    [word, documentWords],
  );
  const built = useMemo(
    () => (stem.trim() === "" ? [] : suggestSuffixForms(stem.trim(), {
      knownWords: documentWords, limit: 24,
    })),
    [stem, documentWords],
  );
  const functionLabel = (value: string): string =>
    SUFFIX_FUNCTION_INFO.find((info) => info.fn === value)?.label ?? value.replace(/-/g, " ");
  const countRows = (
    rows: readonly { value: string; count: number; per100Words: number | null }[],
    label: (value: string) => string,
  ) => rows.filter((row) => row.count > 0).map((row) => ({
    name: label(row.value),
    text: `${row.count} words` +
      (row.per100Words === null ? "." : `, ${formatNumber(row.per100Words, 2)} per hundred words.`),
  }));

  return (
    <section className="vp-tools-stack vp-tools-wave23-section" aria-label="Suffix depth">
      <SectionHeading
        title="Suffixes: endings and what they do"
        explanation="Counted endings, their functions, and stacked layers."
      />
      <p className="vp-tools-note">
        Endings are read from spelling against a hand-authored
        catalog ({SUFFIX_TABLES_VERSION}, review due{" "}
        {SUFFIX_TABLES_REVIEW_DUE}). An ending that could read
        two ways stays counted as unresolved, and a word whose
        ending only looks like a suffix is left opaque.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which suffix reading to show" options={SUFFIX_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-suffix-max" label="Read at most this many words (optional)" value={maxWords} placeholder="A cap is stated when it bites" type="number" onChange={setMaxWords} />
      <Wave17TextField id="vp-tools-suffix-word" label="One word to read" value={word} placeholder="For example “carelessness”" onChange={setWord} />
      <Wave17TextField id="vp-tools-suffix-stem" label="Stem to build candidate forms from" value={stem} placeholder="For example “care”" onChange={setStem} />

      <div className="vp-tools-stats">
        <StatCard name="Words read" value={String(profile.wordCount)} explanation={`${profile.uniqueWords} distinct words; sample: ${profile.sampleStatus.replace(/-/g, " ")}.`} />
        <StatCard name="With an ending" value={profile.suffixedShare === null ? "not stated" : wave17Share(profile.suffixedShare)} explanation={`${profile.suffixedTokenCount} words carry a read ending.`} />
        <StatCard name="Derived" value={profile.derivedShare === null ? "not stated" : wave17Share(profile.derivedShare)} explanation={`${profile.inflectedOnlyCount} words carry inflection only.`} />
        <StatCard name="Unresolved" value={String(profile.ambiguousTokenCount)} explanation={`${profile.opaqueTokenCount} opaque, ${profile.irregularTokenCount} irregular.`} />
      </div>
      {profile.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("profile") && (
        <Wave19Rows
          title="Endings across this piece"
          explanation="Each ending with its count per hundred words."
          emptyText="No catalog endings read in this piece yet."
          rows={countRows(profile.bySuffix, (value) => value)}
        />
      )}
      {show("functions") && (
        <Wave19Rows
          title="Functions, layers, and stacking"
          explanation="What the endings do, and how deep they stack."
          emptyText="No ending functions counted yet."
          rows={[
            ...countRows(profile.byOutermostFunction, (value) => `Outermost: ${functionLabel(value)}`),
            ...countRows(profile.byProductivity, (value) => `Productivity: ${value.replace(/-/g, " ")}`),
            ...countRows(profile.byStratum, (value) => `Layer: ${value.replace(/-/g, " ")}`),
            ...countRows(profile.stackingDistribution, (value) => `Stacking depth ${value}`),
            {
              name: "Rates per hundred words",
              text: `Nominalizations ${wave19NumText(profile.nominalizationPer100Words)}; ` +
                `-ly adverbs ${wave19NumText(profile.adverbLyPer100Words)}; ` +
                `agentive endings ${wave19NumText(profile.agentivePer100Words)}.`,
            },
          ]}
        />
      )}
      {show("evidence") && (
        <Wave19Rows
          title="Evidence words in lines"
          explanation="Words as written, with the ending read on each."
          emptyText="No evidence words yet; endings appear as words arrive."
          rows={profile.evidence.map((row) => ({
            name: `${row.word} — ${row.outermostDisplay}`,
            text: `Line ${row.lineIndex + 1}, stacking depth ${row.stackingDepth}; ` +
              `signature ${row.signature}.`,
          }))}
        />
      )}
      {show("word") && (
        <Wave19Rows
          title="One word, layer by layer"
          explanation="Stem, layers in order, and readings left open."
          emptyText="Type a word above to read its ending here."
          rows={reading === null ? [] : [
            {
              name: reading.word,
              text: describeSuffixReading(reading),
            },
            ...reading.layers.map((layer) => ({
              name: layer.display,
              text: `${functionLabel(layer.fn)}; ${layer.gloss} ` +
                `Attaches to ${layer.attachesTo.join(", ")}; yields ${layer.yields}.`,
            })),
            ...reading.ambiguities.map((row) => ({
              name: `Open reading: ${row.display}`,
              text: row.candidates.map((item) => `${item.reading}: ${item.reason}`).join(" "),
            })),
            {
              name: "Same-ending words in this piece",
              text: mates.length === 0
                ? "None found among this piece's words."
                : mates.slice(0, 24).join(", ") + ".",
            },
          ]}
        />
      )}
      {show("build") && (
        <Wave19Rows
          title="Candidate forms from your stem"
          explanation="Built forms with their function; attested ones marked."
          emptyText="Type a stem above to build candidate forms here."
          rows={built.map((row) => ({
            name: row.form,
            text: `${row.display}, ${functionLabel(row.fn)}; ${row.gloss} ` +
              (row.attested ? "Attested among known words." : "Not attested among known words."),
          }))}
        />
      )}
      {profile.caveats.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [...profile.summary, ...profile.caveats].join("\n"),
          "Copied the suffix reading.",
          setStatus,
        )}
      >
        Copy suffix reading
      </button>
    </section>
  );
}

const WordsBPanel = memo(function WordsBPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack">
      <IdiomSection documentText={props.documentText} />
      <SynonymSection documentText={props.documentText} />
      <AntonymSection documentText={props.documentText} />
      <HomophoneSection documentText={props.documentText} />
      <SuffixSection documentText={props.documentText} />
    </div>
  );
});
export default WordsBPanel;
