/* ToolsHub rhetoric tab, section group b: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { analyzeAllusionDepth, getAllusionCue, getAllusionDomain } from "../../../engine/allusionDepth";
import { HYPERBOLE_KINDS, analyzeHyperboleDepth, getHyperboleKind, getHyperboleShape, renderHyperboleDepthMarkdown } from "../../../engine/hyperboleDepth";
import type { HyperboleDirection, HyperboleSignalKind } from "../../../engine/hyperboleDepth";
import { IRONY_KINDS, analyzeIronyDepth, getIronyKind, getIronyShape } from "../../../engine/ironyDepth";
import type { IronySignalKind } from "../../../engine/ironyDepth";
import { analyzeParadoxDepth, getParadoxDomain, getParadoxShape } from "../../../engine/paradoxDepth";
import { SectionHeading, StatCard, WAVE18_LINE_CAP, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, formatNumber, snippetOf, wave15Copy, wave17Share, wave17Words, wave18Num } from "../shared";
import { memo, useMemo, useState } from "react";
import type { JSX } from "react";

/* ------------------------------------------------------------------ */
/* Wave 24: allusion / ending / energy / opening / bridge / root       */
/* ------------------------------------------------------------------ */

/* ---------------- Allusion depth (allusionDepth) ---------------- */

type AllusionView = "all" | "inventory" | "framing" | "declared" | "development" | "system";

const ALLUSION_VIEWS: readonly { id: AllusionView; name: string; explanation: string }[] = [
  { id: "all", name: "All allusion readings", explanation: "Inventory, framing, declared borrowings, development, and system." },
  { id: "inventory", name: "Reference inventory", explanation: "Borrowed stories present, possible mentions, and their domains." },
  { id: "framing", name: "Signal and framing", explanation: "How openly each appearance points at its borrowed story." },
  { id: "declared", name: "Declared borrowings", explanation: "What you say is borrowed, read against where it stands." },
  { id: "development", name: "Development", explanation: "Framing changes, gaps, returns, thirds, and stanzas." },
  { id: "system", name: "Reference system", explanation: "Meetings, domains together, crowded lines, and shapes." },
];

interface DeclaredAllusionDraft { name: string; forms: string; associations: string }

function AllusionSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<AllusionView>("all");
  const [minOcc, setMinOcc] = useState("");
  const [windowWords, setWindowWords] = useState("");
  const [added, setAdded] = useState("");
  const [excluded, setExcluded] = useState("");
  const [declared, setDeclared] = useState<DeclaredAllusionDraft[]>([]);
  const [dName, setDName] = useState("");
  const [dForms, setDForms] = useState("");
  const [dAssociations, setDAssociations] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<AllusionView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => analyzeAllusionDepth({
      lines: props.documentText.split(/\r\n|\r|\n/).slice(0, WAVE18_LINE_CAP),
      minOccurrences: wave18Num(minOcc),
      contextWindowWords: wave18Num(windowWords),
      additionalAllusions: wave17Words(added).map((name) => ({ name })),
      excludedAllusions: wave17Words(excluded),
      declaredAllusions: declared.map((item) => ({
        name: item.name,
        forms: wave17Words(item.forms),
        associations: wave17Words(item.associations),
      })),
    }),
    [props.documentText, minOcc, windowWords, added, excluded, declared],
  );
  const { inventory, contexts, system } = report;
  const nameOf = (id: string): string =>
    inventory.presentReferences.find((item) => item.id === id)?.name ?? id;

  const addDeclared = () => {
    if (dName.trim() === "") {
      setStatus("Name the borrowed reference first, in your own words.");
      return;
    }
    setDeclared((items) => [...items, { name: dName.trim(), forms: dForms, associations: dAssociations }]);
    setStatus(`“${dName.trim()}” declared for this visit. It is read against the page below.`);
    setDName(""); setDForms(""); setDAssociations("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave24-section" aria-label="Allusion depth">
      <SectionHeading
        title="Allusions: borrowed stories behind a line"
        explanation="References present, how openly they point, and where they meet."
      />
      <p className="vp-tools-note">
        A starting catalog of widely carried stories is matched
        against your lines. A candidate is a name standing on
        the page, not proof of intent: a shared word like
        “atlas” can mean the book of maps. Associations are
        starting points from the traditions that carried each
        story; only a borrowing you declare says what it is
        for in this piece. Lines past {WAVE18_LINE_CAP} are
        left out of this reading.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which allusion reading to show" options={ALLUSION_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-allusion-min" label="Returns for a shared word to count (optional)" value={minOcc} placeholder="Default 2; a distinctive name counts once" type="number" onChange={setMinOcc} />
      <Wave17TextField id="vp-tools-allusion-window" label="Company window, words each side (optional)" value={windowWords} placeholder="Default 4 words" type="number" onChange={setWindowWords} />
      <Wave17TextField id="vp-tools-allusion-added" label="Your own references (comma-separated, optional)" value={added} placeholder="Shared stories the catalog cannot know" onChange={setAdded} />
      <Wave17TextField id="vp-tools-allusion-excluded" label="Leave these out of this reading (comma-separated, optional)" value={excluded} placeholder="A word used in another sense here" onChange={setExcluded} />

      <SectionHeading title="Declare a borrowing" explanation="Name a reference and what you say it is borrowed for." />
      <Wave17TextField id="vp-tools-allusion-dname" label="Reference name" value={dName} placeholder="For example “Icarus”" onChange={setDName} />
      <Wave17TextField id="vp-tools-allusion-dforms" label="Wordings it appears under (comma-separated, optional)" value={dForms} placeholder="Blank reads the name itself" onChange={setDForms} />
      <Wave17TextField id="vp-tools-allusion-dassoc" label="Borrowed for (comma-separated, optional)" value={dAssociations} placeholder="In your words, for this piece" onChange={setDAssociations} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDeclared}>
        Declare this borrowing
      </button>
      {declared.length > 0 && (
        <ul className="vp-tools-list">
          {declared.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {item.associations.trim() !== "" ? `Borrowed for: ${item.associations}` : "No associations stated yet."}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDeclared((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Candidates" value={String(inventory.candidateCount)} explanation={`${inventory.presentCount} catalog references present in all.`} />
        <StatCard name="Appearances" value={String(inventory.candidateOccurrenceCount)} explanation={`${inventory.linesWithCandidate} lines carry a candidate.`} />
        <StatCard name="Framed openly" value={String(contexts.framedCount)} explanation={`${wave17Share(contexts.framedShare)} of candidate appearances.`} />
        <StatCard name="Plain-named" value={String(contexts.plainCount)} explanation={`${contexts.invertedCount} inverted, ${contexts.associationCompanyCount} in association company.`} />
      </div>
      {report.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("inventory") && (
        <Wave19Rows
          title="Candidates, possible mentions, and domains"
          explanation="Each reference with its source and associations."
          emptyText="No catalog reference stands in these lines yet. Add your own above."
          rows={[
            ...inventory.candidates.map((item) => ({
              name: item.name,
              text: `${item.count} appearances on ${item.lineCount} lines, ` +
                `${item.framedCount} framed, ${item.invertedCount} inverted, ${item.plainCount} plain; ` +
                `${getAllusionDomain(item.domain)?.name ?? item.domain}` +
                (item.source ? `, from ${item.source}` : "") +
                (item.associations.length > 0 ? `; associations: ${item.associations.join(", ")}` : "") +
                (item.counterReadings.length > 0 ? `; counter-readings: ${item.counterReadings.join(", ")}` : "") + ".",
            })),
            ...inventory.possibleMentions.map((item) => ({
              name: `Possible mention: ${item.name}`,
              text: "Stands once, plainly, in lower case, where the ordinary sense reads as readily.",
            })),
            ...inventory.domainCounts.map((row) => ({
              name: `Domain: ${getAllusionDomain(row.domain)?.name ?? row.domain}`,
              text: `${row.referenceCount} references, ${row.candidateCount} candidates, ` +
                `${row.occurrenceCount} appearances (${wave17Share(row.occurrenceShare)}).`,
            })),
          ]}
        />
      )}
      {show("framing") && (
        <Wave19Rows
          title="Framing cues"
          explanation="Observable cues beside candidate appearances."
          emptyText="No candidate appearances to frame yet."
          rows={[
            ...contexts.cueCounts.filter((row) => row.count > 0).map((row) => ({
              name: getAllusionCue(row.cueId)?.name ?? row.cueId,
              text: `${row.count} appearances (${wave17Share(row.shareOfOccurrences)} of candidates).`,
            })),
            ...contexts.framedOccurrences.map((row) => ({
              name: `Framed: ${nameOf(row.allusionId)}, line ${row.writtenIndex + 1}`,
              text: `“${snippetOf(row.lineText, 90)}” Markers: ${row.markers.join(", ")}.`,
            })),
            ...contexts.invertedOccurrences.map((row) => ({
              name: `Inverted: ${nameOf(row.allusionId)}, line ${row.writtenIndex + 1}`,
              text: `“${snippetOf(row.lineText, 90)}” Markers: ${row.markers.join(", ")}.`,
            })),
          ]}
        />
      )}
      {show("declared") && (
        <Wave19Rows
          title="Declared borrowings against the page"
          explanation="Where declared forms stand, and what stands near."
          emptyText="Declare a borrowing above to read it here."
          rows={[
            ...report.declared.declared.map((item) => ({
              name: item.name,
              text: item.present
                ? `${item.count} appearances; ${item.associationsNearCount} stated associations stood near` +
                  (item.associationsNeverNear.length > 0 ? `; never near: ${item.associationsNeverNear.join(", ")}` : "") +
                  (item.addedAssociations.length > 0 ? `; near only later: ${item.addedAssociations.join(", ")}` : "") + "."
                : "Absent at the stated wording in these lines.",
            })),
            {
              name: "Candidates nobody declared",
              text: report.declared.undeclaredCandidateCount === 0
                ? "Every candidate is declared, or there are no candidates yet."
                : `${report.declared.undeclaredCandidateCount} candidates carry no declaration.`,
            },
          ]}
        />
      )}
      {show("development") && (
        <Wave19Rows
          title="Development through the piece"
          explanation="Framing sequence, gaps, returns, and placement."
          emptyText="No candidate to follow through the piece yet."
          rows={report.development.references.map((item) => ({
            name: item.name,
            text: `${item.count} appearances across ${item.stanzaCount} stanzas; ` +
              `framing ${item.contextKindSequence.map((kind) => kind.replace(/-/g, " ")).join(", ")}; ` +
              `longest absence ${item.longestAbsenceLines} lines, ` +
              `${item.returnsAfterAbsence} returns after absence` +
              (item.frameReference ? "; stands near the opening and the close" : "") + ".",
          }))}
        />
      )}
      {show("system") && (
        <Wave19Rows
          title="Meetings, domains, and shapes"
          explanation="Which candidates meet, and shapes the piece traces."
          emptyText="No candidate meetings or shapes read yet."
          rows={[
            ...system.pairs.filter((pair) => pair.lineMeetingCount > 0).map((pair) => ({
              name: `${nameOf(pair.firstId)} with ${nameOf(pair.secondId)}`,
              text: `Together on ${pair.lineMeetingCount} lines, in ${pair.stanzaMeetingCount} stanzas` +
                (pair.sameDomain ? ", same domain." : ", across domains."),
            })),
            ...system.domainMeetings.map((row) => ({
              name: `${getAllusionDomain(row.firstDomain)?.name ?? row.firstDomain} with ${getAllusionDomain(row.secondDomain)?.name ?? row.secondDomain}`,
              text: `Candidates of both domains share ${row.lineCount} lines.`,
            })),
            ...(system.crowdedLine === null ? [] : [{
              name: `Most crowded line ${system.crowdedLine.writtenIndex + 1}`,
              text: `${system.crowdedLine.candidateCount} candidates: ${system.crowdedLine.candidateIds.map(nameOf).join(", ")}.`,
            }]),
            ...report.shapes.matches.map((match) => ({
              name: `Shape: ${match.name}`,
              text: match.evidence,
            })),
            {
              name: "Never meeting",
              text: `${system.neverMeetingPairCount} candidate pairs never share a line; ` +
                `${system.isolatedCandidateIds.length} candidates meet no other candidate.`,
            },
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [...report.summary, ...report.notes].join("\n"),
          "Copied the allusion reading.",
          setStatus,
        )}
      >
        Copy allusion reading
      </button>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Wave 25: paradox / reveal / place / transition / intro / compound  */
/* ------------------------------------------------------------------ */

/* ---------------- Paradox depth (paradoxDepth) ---------------- */

type ParadoxView = "all" | "inventory" | "assertions" | "self" | "framing" | "declared" | "system";

const PARADOX_VIEWS: readonly { id: ParadoxView; name: string; explanation: string }[] = [
  { id: "all", name: "All paradox readings", explanation: "Pairs, both-poles events, self-negation, framing, declared, system." },
  { id: "inventory", name: "Opposition inventory", explanation: "Contrary pairs present, one pole only, and their domains." },
  { id: "assertions", name: "Both poles asserted", explanation: "Where both poles stand together, and how they are joined." },
  { id: "self", name: "Self-negation", explanation: "Words affirmed and negated, set phrases, and pole reversals." },
  { id: "framing", name: "Framing", explanation: "Explained, held both, mystery named, conceded, left standing." },
  { id: "declared", name: "Declared paradoxes", explanation: "Oppositions you declare, read against where poles stand." },
  { id: "system", name: "System and shapes", explanation: "Meetings, thirds, voices, sections, and named shapes." },
];

interface ParadoxPairDraft { name: string; poleA: string; poleB: string; tension: string }

interface DeclaredParadoxDraft { name: string; poleA: string; poleB: string; subject: string }

function ParadoxSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<ParadoxView>("all");
  const [lineWindow, setLineWindow] = useState("");
  const [resolutionWindow, setResolutionWindow] = useState("");
  const [excluded, setExcluded] = useState("");
  const [addedPairs, setAddedPairs] = useState<ParadoxPairDraft[]>([]);
  const [pairName, setPairName] = useState("");
  const [pairA, setPairA] = useState("");
  const [pairB, setPairB] = useState("");
  const [pairTension, setPairTension] = useState("");
  const [declared, setDeclared] = useState<DeclaredParadoxDraft[]>([]);
  const [dName, setDName] = useState("");
  const [dA, setDA] = useState("");
  const [dB, setDB] = useState("");
  const [dSubject, setDSubject] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<ParadoxView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => analyzeParadoxDepth({
      lines: props.documentText.split(/\r\n|\r|\n/).slice(0, WAVE18_LINE_CAP),
      lineWindow: wave18Num(lineWindow),
      resolutionWindow: wave18Num(resolutionWindow),
      excludedPairs: wave17Words(excluded),
      additionalPairs: addedPairs.map((item) => ({
        name: item.name,
        poleAForms: wave17Words(item.poleA),
        poleBForms: wave17Words(item.poleB),
        tension: item.tension,
      })),
      declaredParadoxes: declared.map((item) => ({
        name: item.name,
        poleAForms: wave17Words(item.poleA),
        poleBForms: wave17Words(item.poleB),
        subject: item.subject.trim() || undefined,
      })),
    }),
    [props.documentText, lineWindow, resolutionWindow, excluded, addedPairs, declared],
  );
  const { inventory, assertions, selfNegation, framing, system } = report;
  const nameOf = (id: string): string =>
    inventory.pairs.find((item) => item.pairId === id)?.name ?? id;
  const labelRows = (rows: readonly { label: string; count: number }[], prefix: string) =>
    rows.filter((row) => row.count > 0).map((row) => ({
      name: `${prefix}: ${row.label.replace(/-/g, " ")}`,
      text: `${row.count} events.`,
    }));

  const addPair = () => {
    if (pairName.trim() === "" || pairA.trim() === "" || pairB.trim() === "") {
      setStatus("Name the pair and give wordings for both poles first.");
      return;
    }
    setAddedPairs((items) => [...items, {
      name: pairName.trim(), poleA: pairA, poleB: pairB, tension: pairTension,
    }]);
    setStatus(`“${pairName.trim()}” added for this visit. The reading below counts it.`);
    setPairName(""); setPairA(""); setPairB(""); setPairTension("");
  };
  const addDeclared = () => {
    if (dName.trim() === "" || dA.trim() === "" || dB.trim() === "") {
      setStatus("Name the paradox and give wordings for both poles first.");
      return;
    }
    setDeclared((items) => [...items, {
      name: dName.trim(), poleA: dA, poleB: dB, subject: dSubject,
    }]);
    setStatus(`“${dName.trim()}” declared for this visit. It is read against the page below.`);
    setDName(""); setDA(""); setDB(""); setDSubject("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave25-section" aria-label="Paradox depth">
      <SectionHeading
        title="Paradoxes: both poles standing at once"
        explanation="Contrary pairs, both-poles events, and what the page does next."
      />
      <p className="vp-tools-note">
        A starting catalog of contrary pairs is matched against
        your lines. Both poles on the page is a surface reading:
        a shared word can carry another sense here, and only a
        paradox you declare says what the tension belongs to.
        Lines past {WAVE18_LINE_CAP} are left out of this reading.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which paradox reading to show" options={PARADOX_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-paradox-window" label="Neighbouring lines for one event (optional)" value={lineWindow} placeholder="Default 1; 0 reads same-line events only" type="number" onChange={setLineWindow} />
      <Wave17TextField id="vp-tools-paradox-resolution" label="Lines after an event for explanation (optional)" value={resolutionWindow} placeholder="Default 2 lines" type="number" onChange={setResolutionWindow} />
      <Wave17TextField id="vp-tools-paradox-excluded" label="Leave these pairs out (comma-separated, optional)" value={excluded} placeholder="A word used in another sense here" onChange={setExcluded} />

      <SectionHeading title="Add your own contrary pair" explanation="A pair the catalog cannot know, in your wording." />
      <Wave17TextField id="vp-tools-paradox-pair-name" label="Pair name" value={pairName} placeholder="For example “shelter / cage”" onChange={setPairName} />
      <Wave17TextField id="vp-tools-paradox-pair-a" label="First pole wordings (comma-separated)" value={pairA} placeholder="For example “shelter, refuge”" onChange={setPairA} />
      <Wave17TextField id="vp-tools-paradox-pair-b" label="Second pole wordings (comma-separated)" value={pairB} placeholder="For example “cage, trap”" onChange={setPairB} />
      <Wave17TextField id="vp-tools-paradox-pair-tension" label="The tension, in your words (optional)" value={pairTension} placeholder="What pulls against what here" onChange={setPairTension} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addPair}>
        Add this pair
      </button>
      {addedPairs.length > 0 && (
        <ul className="vp-tools-list">
          {addedPairs.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">{item.poleA} against {item.poleB}</span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setAddedPairs((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading title="Declare a paradox" explanation="Name a tension and the subject it belongs to." />
      <Wave17TextField id="vp-tools-paradox-dname" label="Paradox name" value={dName} placeholder="For example “the open cage”" onChange={setDName} />
      <Wave17TextField id="vp-tools-paradox-da" label="First pole wordings (comma-separated)" value={dA} placeholder="As you state them" onChange={setDA} />
      <Wave17TextField id="vp-tools-paradox-db" label="Second pole wordings (comma-separated)" value={dB} placeholder="As you state them" onChange={setDB} />
      <Wave17TextField id="vp-tools-paradox-dsubject" label="Subject it belongs to (optional)" value={dSubject} placeholder="For example “the house”" onChange={setDSubject} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDeclared}>
        Declare this paradox
      </button>
      {declared.length > 0 && (
        <ul className="vp-tools-list">
          {declared.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {item.subject.trim() !== "" ? `Belongs to: ${item.subject}` : "No subject stated yet."}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDeclared((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Both poles present" value={String(inventory.bothPolesPairCount)} explanation={`${inventory.singlePolePairCount} pairs carry one pole only.`} />
        <StatCard name="Both-poles events" value={String(assertions.eventCount)} explanation={`${assertions.sameLineEventCount} in one line, ${assertions.neighbouringEventCount} across neighbours.`} />
        <StatCard name="Left standing" value={String(framing.leftStandingEventCount)} explanation={`${wave17Share(framing.leftStandingShare)} of events carry no explanation nearby.`} />
        <StatCard name="Self-negations" value={String(selfNegation.wordContradictionCount)} explanation={`${selfNegation.setPhraseOccurrenceCount} set paradox phrases stand here.`} />
      </div>
      {report.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("inventory") && (
        <Wave19Rows
          title="Pairs, poles, and domains"
          explanation="Each pair with pole counts, forms, and tension."
          emptyText="No catalog pair stands in these lines yet. Add your own above."
          rows={[
            ...inventory.pairs.map((item) => ({
              name: item.name,
              text: `${item.occurrenceCount} appearances; first pole ${item.poleA.count} ` +
                `(${item.poleA.affirmedCount} affirmed, ${item.poleA.negatedCount} negated), ` +
                `second pole ${item.poleB.count} (${item.poleB.affirmedCount} affirmed, ` +
                `${item.poleB.negatedCount} negated); ${item.eventCount} both-poles events; ` +
                `${getParadoxDomain(item.domain)?.name ?? item.domain}` +
                (item.tension ? `; tension: ${item.tension}` : "") +
                (item.counterReading ? `; plain reading: ${item.counterReading}` : "") + ".",
            })),
            ...inventory.singlePolePairs.map((item) => ({
              name: `One pole only: ${item.name}`,
              text: `${item.count} appearances of the ${item.polePresent === "a" ? "first" : "second"} pole.`,
            })),
            ...inventory.domainCounts.filter((row) => row.occurrenceCount > 0).map((row) => ({
              name: `Domain: ${getParadoxDomain(row.domain)?.name ?? row.domain}`,
              text: `${row.bothPolesPairCount} pairs with both poles, ${row.occurrenceCount} appearances, ${row.eventCount} events.`,
            })),
          ]}
        />
      )}
      {show("assertions") && (
        <Wave19Rows
          title="Both-poles events"
          explanation="Polarity, connector, shared words, and framing per event."
          emptyText="No both-poles event stands in these lines yet."
          rows={[
            ...labelRows(assertions.polarityCounts, "Polarity"),
            ...labelRows(assertions.connectorCounts, "Connector"),
            ...assertions.events.map((event) => ({
              name: `${nameOf(event.pairId)}, line ${event.writtenIndices[0] + 1}`,
              text: `${event.kind.replace(/-/g, " ")}; ${event.polarity.replace(/-/g, " ")}; ` +
                `joined by ${event.connectorKind.replace(/-/g, " ")}` +
                (event.sharedContentWords.length > 0
                  ? `; shared words: ${event.sharedContentWords.join(", ")}` : "") +
                (event.question ? "; asked as a question" : "") +
                `; framing ${event.framingKind.replace(/-/g, " ")}` +
                (event.leftStanding ? "; left standing" : "") +
                `; “${snippetOf(event.lineTexts.join(" / "), 90)}”`,
            })),
          ]}
        />
      )}
      {show("self") && (
        <Wave19Rows
          title="Self-negation and reversals"
          explanation="Affirmed-and-negated words, set phrases, pole order."
          emptyText="No self-negation or reversal reads here yet."
          rows={[
            ...selfNegation.wordContradictions.map((row) => ({
              name: `“${row.word}” affirmed and negated`,
              text: `${row.affirmedCount} affirmed, ${row.negatedCount} negated` +
                (row.sameLine ? ", in the same line." : `, nearest ${row.closestLineDistance} lines apart.`),
            })),
            ...selfNegation.setPhraseOccurrences.map((row) => ({
              name: `Set phrase: ${row.phrase}`,
              text: `Line ${row.writtenIndex + 1}: “${snippetOf(row.lineText, 90)}”`,
            })),
            ...selfNegation.pairReversals.filter((row) => row.poleSequence.length > 1).map((row) => ({
              name: `Pole order: ${nameOf(row.pairId)}`,
              text: `Runs ${row.poleSequence.join(", ")}; ${row.orderTransitionCount} order changes, ` +
                `${row.poleReturnCount} returns to a pole; ${row.transformationEventCount} ` +
                `transformation wordings, ${row.throughEventCount} gain-through-loss wordings.`,
            })),
          ]}
        />
      )}
      {show("framing") && (
        <Wave19Rows
          title="Framing around the tension"
          explanation="Explanation, held-both, mystery, and concession wording."
          emptyText="No both-poles event to frame yet."
          rows={[
            ...labelRows(framing.framingCounts, "Framing"),
            ...labelRows(framing.explanationMarkerCounts, "Explanation wording"),
            ...labelRows(framing.heldBothMarkerCounts, "Held-both wording"),
            ...labelRows(framing.mysteryMarkerCounts, "Mystery wording"),
            ...labelRows(framing.concessionMarkerCounts, "Concession wording"),
            {
              name: "Explanation timing",
              text: `${framing.explainedInEventCount} events carry explanation in their lines, ` +
                `${framing.explanationAfterEventCount} gain it after, ` +
                `${framing.explanationBeforeEventCount} had it before; ` +
                `${framing.questionedEventCount} stand as questions.`,
            },
          ]}
        />
      )}
      {show("declared") && (
        <Wave19Rows
          title="Declared paradoxes against the page"
          explanation="Where declared poles stand, and whether they meet."
          emptyText="Declare a paradox above to read it here."
          rows={[
            ...report.declared.readings.map((item) => ({
              name: item.name,
              text: `${item.status.replace(/-/g, " ")}; first pole ${item.poleACount}, ` +
                `second pole ${item.poleBCount}; ${item.meetingCount} meetings ` +
                `(${item.sameLineMeetingCount} same line, ${item.neighbouringMeetingCount} neighbouring)` +
                (item.subject
                  ? `; subject “${item.subject}” stands ${item.subjectOccurrenceCount} times, ` +
                    `${item.subjectNearMeetingCount} near a meeting`
                  : "") + ".",
            })),
            {
              name: "Both-poles pairs nobody declared",
              text: report.declared.undeclaredCandidateCount === 0
                ? "Every both-poles pair is declared, or none stands yet."
                : `${report.declared.undeclaredCandidateCount} pairs meet no declared wording.`,
            },
          ]}
        />
      )}
      {show("system") && (
        <Wave19Rows
          title="Meetings, thirds, and shapes"
          explanation="Which pairs meet, where events fall, named shapes."
          emptyText="No pair meetings or shapes read yet."
          rows={[
            ...system.meetings.filter((row) => row.count > 0).map((row) => ({
              name: `${nameOf(row.pairIds[0])} with ${nameOf(row.pairIds[1])}`,
              text: `Together on ${row.count} lines.`,
            })),
            ...system.thirds.map((row) => ({
              name: `${row.third} third`,
              text: `${row.eventCount} events, ${row.pairCount} pairs, ${row.occurrenceCount} appearances.`,
            })),
            ...(system.crowdedLine === null ? [] : [{
              name: `Most crowded line ${system.crowdedLine.writtenIndex + 1}`,
              text: `${system.crowdedLine.pairCount} pairs: ${system.crowdedLine.pairIds.map(nameOf).join(", ")}.`,
            }]),
            ...report.shapes.matches.map((row) => ({
              name: `Shape: ${getParadoxShape(row.shapeId)?.name ?? row.shapeId.replace(/-/g, " ")}`,
              text: row.evidence,
            })),
          ]}
        />
      )}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          report.summary.join("\n") ||
            `${inventory.bothPolesPairCount} pairs with both poles, ${assertions.eventCount} both-poles events.`,
          "Copied the paradox reading.",
          setStatus,
        )}
      >
        Copy paradox reading
      </button>
    </section>
  );
}

/* ---------------- Irony depth (ironyDepth) ---------------- */

type IronyView = "all" | "inventory" | "moments" | "voice" | "echo" | "declared" | "system";

const IRONY_VIEWS: readonly { id: IronyView; name: string; explanation: string }[] = [
  { id: "all", name: "All irony readings", explanation: "Signals, candidate moments, voice, echo, declared, system." },
  { id: "inventory", name: "Signal inventory", explanation: "Praise, mishap, certainty, fate, and set formulas present." },
  { id: "moments", name: "Candidate moments", explanation: "Where an anchor stands beside a complement, with reasons." },
  { id: "voice", name: "Voice and target", explanation: "Voices, sections, and whom the wording points at." },
  { id: "echo", name: "Echo and return", explanation: "Signals that return, and praise whose company changes." },
  { id: "declared", name: "Declared irony", explanation: "Gaps you declare, read against where the wording stands." },
  { id: "system", name: "System and shapes", explanation: "Kind meetings, thirds, crowded lines, and named shapes." },
];

interface IronySignalDraft { name: string; kind: IronySignalKind; forms: string; reading: string }

interface DeclaredIronyDraft { name: string; said: string; meant: string; target: string }

function IronySection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<IronyView>("all");
  const [lineWindow, setLineWindow] = useState("");
  const [targetWindow, setTargetWindow] = useState("");
  const [excluded, setExcluded] = useState("");
  const [addedSignals, setAddedSignals] = useState<IronySignalDraft[]>([]);
  const [signalName, setSignalName] = useState("");
  const [signalKind, setSignalKind] = useState<IronySignalKind>("praise");
  const [signalForms, setSignalForms] = useState("");
  const [signalReading, setSignalReading] = useState("");
  const [declared, setDeclared] = useState<DeclaredIronyDraft[]>([]);
  const [dName, setDName] = useState("");
  const [dSaid, setDSaid] = useState("");
  const [dMeant, setDMeant] = useState("");
  const [dTarget, setDTarget] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<IronyView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => analyzeIronyDepth({
      lines: props.documentText.split(/\r\n|\r|\n/).slice(0, WAVE18_LINE_CAP),
      lineWindow: wave18Num(lineWindow),
      targetWindowWords: wave18Num(targetWindow),
      excludedSignals: wave17Words(excluded),
      additionalSignals: addedSignals.map((item) => ({
        name: item.name,
        kind: item.kind,
        forms: wave17Words(item.forms),
        reading: item.reading.trim() || undefined,
      })),
      declaredIronies: declared.map((item) => ({
        name: item.name,
        saidForms: wave17Words(item.said),
        meantForms: wave17Words(item.meant),
        target: item.target.trim() || undefined,
      })),
    }),
    [props.documentText, lineWindow, targetWindow, excluded, addedSignals, declared],
  );
  const { inventory, moments, voiceTarget, echo, system } = report;
  const kindName = (id: string): string =>
    getIronyKind(id)?.name ?? id.replace(/-/g, " ");
  const signalNameOf = (id: string): string =>
    inventory.signals.find((item) => item.signalId === id)?.name ?? id;
  const labelRows = (rows: readonly { label: string; count: number }[], prefix: string) =>
    rows.filter((row) => row.count > 0).map((row) => ({
      name: `${prefix}: ${row.label.replace(/-/g, " ")}`,
      text: `${row.count} counted.`,
    }));

  const addSignal = () => {
    if (signalName.trim() === "" || signalForms.trim() === "") {
      setStatus("Name the signal and give its wordings first.");
      return;
    }
    setAddedSignals((items) => [...items, {
      name: signalName.trim(), kind: signalKind,
      forms: signalForms, reading: signalReading,
    }]);
    setStatus(`“${signalName.trim()}” added for this visit. The reading below counts it.`);
    setSignalName(""); setSignalForms(""); setSignalReading("");
  };
  const addDeclared = () => {
    if (dName.trim() === "" || dSaid.trim() === "") {
      setStatus("Name the gap and give the wording as said first.");
      return;
    }
    setDeclared((items) => [...items, {
      name: dName.trim(), said: dSaid, meant: dMeant, target: dTarget,
    }]);
    setStatus(`“${dName.trim()}” declared for this visit. It is read against the page below.`);
    setDName(""); setDSaid(""); setDMeant(""); setDTarget("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave26-section" aria-label="Irony depth">
      <SectionHeading
        title="Irony: praise beside what undoes it"
        explanation="Signals, candidate moments, and the plain reading beside each."
      />
      <p className="vp-tools-note">
        A starting catalog of irony signals is matched against
        your lines. Every moment is a candidate: praise beside
        a mishap may be dry, sincere, or a character speaking,
        so the plain reading stands beside each one. Negated
        wording is counted but never anchors a moment. Lines
        past {WAVE18_LINE_CAP} are left out of this reading.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which irony reading to show" options={IRONY_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-irony-window" label="Neighbouring lines for one moment (optional)" value={lineWindow} placeholder="Default 1; 0 reads same-line moments only" type="number" onChange={setLineWindow} />
      <Wave17TextField id="vp-tools-irony-target" label="Words either side for target wording (optional)" value={targetWindow} placeholder="Default 6 words" type="number" onChange={setTargetWindow} />
      <Wave17TextField id="vp-tools-irony-excluded" label="Leave these signals out (comma-separated, optional)" value={excluded} placeholder="A word used in another sense here" onChange={setExcluded} />

      <SectionHeading title="Add your own signal" explanation="A dry phrase the catalog cannot know, in your wording." />
      <Wave17TextField id="vp-tools-irony-signal-name" label="Signal name" value={signalName} placeholder="For example “bless his heart”" onChange={setSignalName} />
      <Wave17Select id="vp-tools-irony-signal-kind" label="Signal kind" value={signalKind} options={IRONY_KINDS.map((def) => ({ value: def.id, label: def.name }))} onChange={setSignalKind} />
      <Wave17TextField id="vp-tools-irony-signal-forms" label="Wordings that carry it (comma-separated)" value={signalForms} placeholder="As you write them" onChange={setSignalForms} />
      <Wave17TextField id="vp-tools-irony-signal-reading" label="The gap, in your words (optional)" value={signalReading} placeholder="What stands against what here" onChange={setSignalReading} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addSignal}>
        Add this signal
      </button>
      {addedSignals.length > 0 && (
        <ul className="vp-tools-list">
          {addedSignals.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">{kindName(item.kind)}: {item.forms}</span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setAddedSignals((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading title="Declare an irony" explanation="The wording as said, as meant, and its target." />
      <Wave17TextField id="vp-tools-irony-dname" label="Gap name" value={dName} placeholder="For example “the perfect plan”" onChange={setDName} />
      <Wave17TextField id="vp-tools-irony-dsaid" label="Wording as said (comma-separated)" value={dSaid} placeholder="As it stands on the page" onChange={setDSaid} />
      <Wave17TextField id="vp-tools-irony-dmeant" label="Wording as meant (comma-separated, optional)" value={dMeant} placeholder="It may never reach the page" onChange={setDMeant} />
      <Wave17TextField id="vp-tools-irony-dtarget" label="Whom or what it aims at (optional)" value={dTarget} placeholder="For example “the garden”" onChange={setDTarget} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDeclared}>
        Declare this irony
      </button>
      {declared.length > 0 && (
        <ul className="vp-tools-list">
          {declared.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  Said: {item.said}
                  {item.target.trim() !== "" ? ` · aims at ${item.target}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDeclared((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Signals present" value={String(inventory.presentSignalCount)} explanation={`${inventory.occurrenceCount} standings across ${system.presentKindCount} kinds.`} />
        <StatCard name="Candidate moments" value={String(moments.momentCount)} explanation={`${moments.sameLineMomentCount} in one line, ${moments.soloFormulaCount} set formulas alone.`} />
        <StatCard name="Anchor first" value={String(moments.anchorFirstCount)} explanation={`${moments.complementFirstCount} moments put the complement first.`} />
        <StatCard name="Turned echoes" value={String(echo.turnedEchoCount)} explanation={`${echo.returningSignalCount} signals return at all.`} />
      </div>
      {report.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("inventory") && (
        <Wave19Rows
          title="Signals, kinds, and standings"
          explanation="Each signal with forms, negation, and its readings."
          emptyText="No catalog signal stands in these lines yet. Add your own above."
          rows={[
            ...inventory.signals.map((item) => ({
              name: item.name,
              text: `${kindName(item.kind)}; ${item.occurrenceCount} standings ` +
                `(${item.negatedCount} negated, ${item.quotedCount} quoted); ` +
                `${item.momentCount} candidate moments; forms: ` +
                `${item.forms.map((form) => `${form.form} ×${form.count}`).join(", ")}; ` +
                `reading: ${item.reading} Plain reading: ${item.counterReading}`,
            })),
            ...inventory.kindCounts.map((row) => ({
              name: `Kind: ${kindName(row.kind)}`,
              text: `${row.signalCount} signals, ${row.occurrenceCount} standings, ${row.momentCount} moments.`,
            })),
          ]}
        />
      )}
      {show("moments") && (
        <Wave19Rows
          title="Candidate moments, one by one"
          explanation="Both wordings, distance, evidence, and plain reading."
          emptyText="No anchor stands beside a complement yet."
          rows={[
            ...labelRows(moments.shapeCounts, "Shape"),
            ...labelRows(moments.cueCounts, "Punctuation cue"),
            ...moments.moments.map((moment) => ({
              name: `${moment.shape.replace(/-/g, " ")}, line ${moment.writtenIndices[0] + 1}`,
              text: `“${moment.anchorDisplayForm}”` +
                (moment.complementDisplayForm
                  ? ` beside “${moment.complementDisplayForm}”, ${moment.lineDistance} lines apart, ${moment.order.replace(/-/g, " ")}`
                  : " standing alone as a set formula") +
                `; ${moment.evidence} Plain reading: ${moment.counterReading} ` +
                `“${snippetOf(moment.lineTexts.join(" / "), 90)}”`,
            })),
          ]}
        />
      )}
      {show("voice") && (
        <Wave19Rows
          title="Voices, sections, and targets"
          explanation="Who carries the signals and whom they point at."
          emptyText="No target wording reads near an anchor yet."
          rows={[
            ...voiceTarget.voiceProfiles.map((row) => ({
              name: `Voice: ${row.label}`,
              text: `${row.writtenLineCount} lines, ${row.occurrenceCount} standings, ${row.momentCount} moments.`,
            })),
            ...voiceTarget.sectionProfiles.map((row) => ({
              name: `Section: ${row.label}`,
              text: `${row.writtenLineCount} lines, ${row.occurrenceCount} standings, ${row.momentCount} moments.`,
            })),
            ...labelRows(voiceTarget.targetCounts, "Target near a signal"),
            ...labelRows(voiceTarget.momentTargetCounts, "Target in a moment"),
            {
              name: "Voices across a moment",
              text: `${voiceTarget.sameVoiceMomentCount} moments share a voice, ` +
                `${voiceTarget.differentVoiceMomentCount} split voices, ` +
                `${voiceTarget.unlabelledVoiceLineCount} lines carry no voice label here.`,
            },
          ]}
        />
      )}
      {show("echo") && (
        <Wave19Rows
          title="Returning signals and turned echoes"
          explanation="Company kept or changed between standings."
          emptyText="No signal returns in these lines yet."
          rows={[
            ...echo.returningSignals.map((row) => ({
              name: signalNameOf(row.signalId),
              text: `${row.occurrenceCount} standings over ${row.spanLines} lines; ` +
                `${row.withMishapNearCount} with mishap wording near, ` +
                `${row.withoutMishapNearCount} without` +
                (row.turnedEcho
                  ? `; company changed: ${row.turnedEcho.replace(/-/g, " ")}.`
                  : "."),
            })),
            ...echo.repeatedLines.map((row) => ({
              name: `Repeated line ×${row.count}`,
              text: `“${snippetOf(row.text, 90)}”`,
            })),
            ...echo.kindTransitions.map((row) => ({
              name: `${kindName(row.from)} then ${kindName(row.to)}`,
              text: `${row.count} successions across the piece.`,
            })),
          ]}
        />
      )}
      {show("declared") && (
        <Wave19Rows
          title="Declared gaps against the page"
          explanation="Where said, meant, and target wording stand."
          emptyText="Declare an irony above to read it here."
          rows={[
            ...report.declared.readings.map((item) => ({
              name: item.name,
              text: `${item.status.replace(/-/g, " ")}; said wording ${item.saidCount} times, ` +
                `${item.saidWithComplementCount} beside a complement; meant wording ` +
                `${item.meantCount} times (${item.meantStatus.replace(/-/g, " ")})` +
                (item.target
                  ? `; target “${item.target}” stands ${item.targetOccurrenceCount} times, ` +
                    `${item.targetNearSaidCount} near a said standing`
                  : "") + ".",
            })),
            {
              name: "Candidates nobody declared",
              text: report.declared.undeclaredCandidateCount === 0
                ? "Every candidate meets a declared wording, or none stands yet."
                : `${report.declared.undeclaredCandidateCount} candidates meet no declared said wording.`,
            },
          ]}
        />
      )}
      {show("system") && (
        <Wave19Rows
          title="Meetings, thirds, and shapes"
          explanation="Which kinds meet, where moments fall, named shapes."
          emptyText="No kind meetings or shapes read yet."
          rows={[
            ...system.meetings.filter((row) => row.count > 0).map((row) => ({
              name: `${kindName(row.kinds[0])} with ${kindName(row.kinds[1])}`,
              text: `Together on ${row.count} lines.`,
            })),
            ...system.thirds.map((row) => ({
              name: `${row.third} third`,
              text: `${row.momentCount} moments, ${row.signalCount} signals, ${row.occurrenceCount} standings.`,
            })),
            ...(system.crowdedLine === null ? [] : [{
              name: `Most crowded line ${system.crowdedLine.writtenIndex + 1}`,
              text: `${system.crowdedLine.kindCount} kinds: ${system.crowdedLine.kinds.map(kindName).join(", ")}.`,
            }]),
            ...report.shapes.matches.map((row) => ({
              name: `Shape: ${getIronyShape(row.shapeId)?.name ?? row.shapeId.replace(/-/g, " ")}`,
              text: row.evidence,
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [...report.summary, ...report.assumptions].join("\n") ||
            `${inventory.presentSignalCount} signals, ${moments.momentCount} candidate moments.`,
          "Copied the irony reading.",
          setStatus,
        )}
      >
        Copy irony reading
      </button>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Wave 27: hyperbole / climax / weather / camera / chorus / prefix   */
/* ------------------------------------------------------------------ */

/* ---------------- Hyperbole depth (hyperboleDepth) ---------------- */

type HyperboleView = "all" | "inventory" | "instances" | "scale" | "understatement" | "framing" | "declared" | "system";

const HYPERBOLE_VIEWS: readonly { id: HyperboleView; name: string; explanation: string }[] = [
  { id: "all", name: "All scale readings", explanation: "Signals, candidates, numbers, shrinking, framing, declared, system." },
  { id: "inventory", name: "Signal inventory", explanation: "Scale signals present, their direction, forms, and readings." },
  { id: "instances", name: "Candidate instances", explanation: "Lines carrying scale wording, with the plain reading beside." },
  { id: "scale", name: "Scale and numbers", explanation: "Stated numbers by value and band, and how they move." },
  { id: "understatement", name: "Shrinking wording", explanation: "Understatement, litotes, and meiosis on their own." },
  { id: "framing", name: "Framing and voice", explanation: "How literally wording asks to be taken, and who stretches." },
  { id: "declared", name: "Declared stretches", explanation: "Stretches you declare, read against where wording stands." },
  { id: "system", name: "System and shapes", explanation: "Kind meetings, thirds, crowded lines, and named shapes." },
];

interface HyperboleSignalDraft {
  name: string; kind: HyperboleSignalKind;
  direction: HyperboleDirection; forms: string; reading: string;
}

interface DeclaredHyperboleDraft {
  name: string; forms: string; plain: string;
  subject: string; direction: "" | HyperboleDirection;
}

const HYPERBOLE_DIRECTION_OPTIONS: readonly {
  value: HyperboleDirection; label: string;
}[] = [
  { value: "up", label: "Pushes up — stretches" },
  { value: "down", label: "Pushes down — shrinks" },
  { value: "either", label: "Either direction" },
];

function HyperboleSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<HyperboleView>("all");
  const [lineWindow, setLineWindow] = useState("");
  const [subjectWindow, setSubjectWindow] = useState("");
  const [excluded, setExcluded] = useState("");
  const [addedSignals, setAddedSignals] = useState<HyperboleSignalDraft[]>([]);
  const [signalName, setSignalName] = useState("");
  const [signalKind, setSignalKind] = useState<HyperboleSignalKind>("amplification");
  const [signalDirection, setSignalDirection] = useState<HyperboleDirection>("up");
  const [signalForms, setSignalForms] = useState("");
  const [signalReading, setSignalReading] = useState("");
  const [declared, setDeclared] = useState<DeclaredHyperboleDraft[]>([]);
  const [dName, setDName] = useState("");
  const [dForms, setDForms] = useState("");
  const [dPlain, setDPlain] = useState("");
  const [dSubject, setDSubject] = useState("");
  const [dDirection, setDDirection] = useState<"" | HyperboleDirection>("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<HyperboleView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => analyzeHyperboleDepth({
      lines: props.documentText.split(/\r\n|\r|\n/).slice(0, WAVE18_LINE_CAP),
      lineWindow: wave18Num(lineWindow),
      subjectWindowWords: wave18Num(subjectWindow),
      excludedSignals: wave17Words(excluded),
      additionalSignals: addedSignals.map((item) => ({
        name: item.name,
        kind: item.kind,
        direction: item.direction,
        forms: wave17Words(item.forms),
        reading: item.reading.trim() || undefined,
      })),
      declaredInstances: declared.map((item) => ({
        name: item.name,
        forms: wave17Words(item.forms),
        plainForms: wave17Words(item.plain),
        subject: item.subject.trim() || undefined,
        direction: item.direction === "" ? undefined : item.direction,
      })),
    }),
    [props.documentText, lineWindow, subjectWindow, excluded, addedSignals, declared],
  );
  const { inventory, instances, scale, understatement, framing, system } = report;
  const kindName = (id: string): string =>
    getHyperboleKind(id)?.name ?? id.replace(/-/g, " ");
  const signalNameOf = (id: string): string =>
    inventory.signals.find((item) => item.signalId === id)?.name ?? id;

  const addSignal = () => {
    if (signalName.trim() === "" || signalForms.trim() === "") {
      setStatus("Name the signal and give its wordings first.");
      return;
    }
    setAddedSignals((items) => [...items, {
      name: signalName.trim(), kind: signalKind,
      direction: signalDirection, forms: signalForms, reading: signalReading,
    }]);
    setStatus(`“${signalName.trim()}” added for this visit. The reading below counts it.`);
    setSignalName(""); setSignalForms(""); setSignalReading("");
  };
  const addDeclared = () => {
    if (dName.trim() === "" || dForms.trim() === "") {
      setStatus("Name the stretch and give the wording as written first.");
      return;
    }
    setDeclared((items) => [...items, {
      name: dName.trim(), forms: dForms, plain: dPlain,
      subject: dSubject, direction: dDirection,
    }]);
    setStatus(`“${dName.trim()}” declared for this visit. It is read against the page below.`);
    setDName(""); setDForms(""); setDPlain(""); setDSubject(""); setDDirection("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave27-section" aria-label="Hyperbole depth">
      <SectionHeading
        title="Hyperbole: wording that stretches or shrinks"
        explanation="Scale signals, stated numbers, and the plain reading beside each."
      />
      <p className="vp-tools-note">
        A starting catalog of scale wording is matched against
        your lines. Every instance is a candidate: “forever”
        may be complaint, comedy, or plain report, so the plain
        reading stands beside each one. A stated number is named
        by value and band only, never settled as boast or count.
        Lines past {WAVE18_LINE_CAP} are left out of this reading.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which scale reading to show" options={HYPERBOLE_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-hyperbole-window" label="Neighbouring lines framing still counts across (optional)" value={lineWindow} placeholder="Default 1; 0 reads same-line company only" type="number" onChange={setLineWindow} />
      <Wave17TextField id="vp-tools-hyperbole-subject" label="Words either side for subject wording (optional)" value={subjectWindow} placeholder="Default 6 words" type="number" onChange={setSubjectWindow} />
      <Wave17TextField id="vp-tools-hyperbole-excluded" label="Leave these signals out (comma-separated, optional)" value={excluded} placeholder="A word used at plain size here" onChange={setExcluded} />

      <SectionHeading title="Add your own signal" explanation="A vast or tiny phrase the catalog cannot know." />
      <Wave17TextField id="vp-tools-hyperbole-signal-name" label="Signal name" value={signalName} placeholder="For example “a country mile”" onChange={setSignalName} />
      <Wave17Select id="vp-tools-hyperbole-signal-kind" label="Signal kind" value={signalKind} options={HYPERBOLE_KINDS.map((def) => ({ value: def.id, label: def.name }))} onChange={setSignalKind} />
      <Wave17Select id="vp-tools-hyperbole-signal-direction" label="Direction it pushes" value={signalDirection} options={HYPERBOLE_DIRECTION_OPTIONS} onChange={setSignalDirection} />
      <Wave17TextField id="vp-tools-hyperbole-signal-forms" label="Wordings that carry it (comma-separated)" value={signalForms} placeholder="As you write them" onChange={setSignalForms} />
      <Wave17TextField id="vp-tools-hyperbole-signal-reading" label="The scale move, in your words (optional)" value={signalReading} placeholder="What it stretches or shrinks" onChange={setSignalReading} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addSignal}>
        Add this signal
      </button>
      {addedSignals.length > 0 && (
        <ul className="vp-tools-list">
          {addedSignals.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">{kindName(item.kind)}, pushes {item.direction}: {item.forms}</span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setAddedSignals((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading title="Declare a stretch or shrinking" explanation="Wording as written, plainer wording, and its subject." />
      <Wave17TextField id="vp-tools-hyperbole-dname" label="Instance name" value={dName} placeholder="For example “the endless wait”" onChange={setDName} />
      <Wave17TextField id="vp-tools-hyperbole-dforms" label="Wording as written (comma-separated)" value={dForms} placeholder="As it stands on the page" onChange={setDForms} />
      <Wave17TextField id="vp-tools-hyperbole-dplain" label="Plainer wording (comma-separated, optional)" value={dPlain} placeholder="It may never reach the page" onChange={setDPlain} />
      <Wave17TextField id="vp-tools-hyperbole-dsubject" label="Whom or what it is about (optional)" value={dSubject} placeholder="For example “the wait”" onChange={setDSubject} />
      <Wave17Select id="vp-tools-hyperbole-ddirection" label="Direction you state" value={dDirection} options={[{ value: "" as const, label: "Direction not stated" }, ...HYPERBOLE_DIRECTION_OPTIONS]} onChange={setDDirection} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addDeclared}>
        Declare this instance
      </button>
      {declared.length > 0 && (
        <ul className="vp-tools-list">
          {declared.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  Written: {item.forms}
                  {item.subject.trim() !== "" ? ` · about ${item.subject}` : ""}
                </span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setDeclared((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard name="Signals present" value={String(inventory.presentSignalCount)} explanation={`${inventory.occurrenceCount} standings across ${system.presentKindCount} kinds.`} />
        <StatCard name="Candidate instances" value={String(instances.instanceCount)} explanation={`${instances.mixedDirectionCount} stretch and shrink in one line.`} />
        <StatCard name="Pushes up / down" value={`${inventory.directionCounts.up} / ${inventory.directionCounts.down}`} explanation={`${inventory.directionCounts.either} standings push either way.`} />
        <StatCard name="Stated numbers" value={String(scale.numericReadingCount)} explanation={scale.largestStatedValue === null ? "No number stated yet." : `Largest stated value ${formatNumber(scale.largestStatedValue, 2)}.`} />
      </div>
      {report.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("inventory") && (
        <Wave19Rows
          title="Signals, kinds, and standings"
          explanation="Each signal with forms, negation, and its readings."
          emptyText="No catalog signal stands in these lines yet. Add your own above."
          rows={[
            ...inventory.signals.map((item) => ({
              name: item.name,
              text: `${kindName(item.kind)}, pushes ${item.direction}; ` +
                `${item.occurrenceCount} standings (${item.negatedCount} negated, ` +
                `${item.quotedCount} quoted, ${item.emphasisedCount} emphasised); ` +
                `${item.instanceCount} candidate instances; forms: ` +
                `${item.forms.map((form) => `${form.form} ×${form.count}`).join(", ")}; ` +
                `reading: ${item.reading} Plain reading: ${item.counterReading}`,
            })),
            ...inventory.kindCounts.map((row) => ({
              name: `Kind: ${kindName(row.kind)}`,
              text: `Pushes ${row.direction}; ${row.signalCount} signals, ` +
                `${row.occurrenceCount} standings, ${row.instanceCount} instances.`,
            })),
          ]}
        />
      )}
      {show("instances") && (
        <Wave19Rows
          title="Candidate instances, one by one"
          explanation="Directions, kinds, evidence, and plain readings."
          emptyText="No line carries catalogued scale wording yet."
          rows={[
            ...instances.shapeCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Shape: ${row.shape.replace(/-/g, " ")}`,
              text: `${row.count} counted.`,
            })),
            ...instances.instances.map((instance) => ({
              name: `${instance.shape.replace(/-/g, " ")}, line ${instance.writtenIndex + 1}`,
              text: `${instance.displayForms.map((form) => `“${form}”`).join(", ")}; ` +
                `pushes ${instance.directions.join(", ") || "nowhere unnegated"}; ` +
                `${instance.evidence} Plain reading: ` +
                `${instance.counterReadings.join(" ")} ` +
                `“${snippetOf(instance.lineText, 90)}”`,
            })),
          ]}
        />
      )}
      {show("scale") && (
        <Wave19Rows
          title="Stated numbers, value and band"
          explanation="Digit or spelled, round or not, unit wording beside."
          emptyText="No stated number stands in these lines yet."
          rows={[
            ...scale.bandCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Band: ${row.band.replace(/-/g, " ")}`,
              text: `${row.count} stated numbers.`,
            })),
            {
              name: "How stated values move",
              text: `${scale.riseCount} rises, ${scale.fallCount} falls, ` +
                `${scale.holdCount} holds between standings; ` +
                `${scale.digitCount} in digits, ${scale.spelledCount} spelled, ` +
                `${scale.roundShapeCount} round in shape.`,
            },
            ...scale.unitCounts.map((row) => ({
              name: `Unit wording: ${row.form}`,
              text: `${row.count} stated numbers carry it.`,
            })),
            ...scale.readings.map((row) => ({
              name: `“${row.displayForm}”, line ${row.writtenIndex + 1}`,
              text: `Value ${formatNumber(row.value, 2)}, ${row.band.replace(/-/g, " ")} band, ` +
                `${row.source}${row.percent ? ", percent" : ""}` +
                `${row.roundShape ? ", round in shape" : ""}` +
                `${row.unit ? `, beside “${row.unit}”` : ""}; ` +
                `“${snippetOf(row.lineText, 90)}”`,
            })),
          ]}
        />
      )}
      {show("understatement") && (
        <Wave19Rows
          title="Shrinking wording on its own"
          explanation="Downward signals, litotes patterns, upward company."
          emptyText="No downward wording stands in these lines yet."
          rows={[
            {
              name: "Downward beside upward",
              text: `${understatement.downwardOccurrenceCount} downward standings ` +
                `(${wave17Share(understatement.downwardShare)} of directed) beside ` +
                `${understatement.upwardOccurrenceCount} upward; ` +
                `${understatement.mixedLineCount} lines carry both.`,
            },
            {
              name: "Kinds of shrinking",
              text: `${understatement.understatementCount} understatement, ` +
                `${understatement.litotesCount} litotes, ` +
                `${understatement.meiosisCount} meiosis standings.`,
            },
            ...understatement.litotesPatterns.map((row) => ({
              name: `Negated opposite, line ${row.writtenIndex + 1}`,
              text: `“${row.displayForm}” — ${row.evidence} ` +
                `Plain reading: ${row.counterReading}`,
            })),
          ]}
        />
      )}
      {show("framing") && (
        <Wave19Rows
          title="Framing, voices, and subjects"
          explanation="Toward or away from the literal, and who stretches."
          emptyText="No framing wording stands near a signal yet."
          rows={[
            {
              name: "Framing standings",
              text: `${framing.framingOccurrenceCount} framing standings: ` +
                `${framing.towardLiteralCount} toward the literal, ` +
                `${framing.hedgingCount} hedging away from it, ` +
                `${framing.framingAloneCount} standing alone.`,
            },
            ...framing.voices.map((row) => ({
              name: `Voice: ${row.label}`,
              text: `${row.occurrenceCount} standings, ${row.instanceCount} instances; ` +
                `${row.upCount} up, ${row.downCount} down, ${row.framingCount} framing.`,
            })),
            ...framing.sections.map((row) => ({
              name: `Section: ${row.label}`,
              text: `${row.occurrenceCount} standings, ${row.instanceCount} instances; ` +
                `${row.upCount} up, ${row.downCount} down.`,
            })),
            ...framing.subjectCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Subject near a signal: ${row.subjectKind.replace(/-/g, " ")}`,
              text: `${row.count} counted.`,
            })),
            {
              name: "Unlabelled lines",
              text: `${framing.unlabelledOccurrenceCount} standings carry no voice ` +
                "or section label here; none is guessed.",
            },
          ]}
        />
      )}
      {show("declared") && (
        <Wave19Rows
          title="Declared instances against the page"
          explanation="Where written, plainer, and subject wording stand."
          emptyText="Declare a stretch above to read it here."
          rows={[
            ...report.declared.readings.map((item) => ({
              name: item.name,
              text: `${item.status}; written wording ${item.occurrenceCount} times; ` +
                `plainer wording ${item.plainStatus.replace(/-/g, " ")}` +
                (item.subject
                  ? `; subject “${item.subject}” ${item.subjectStatus.replace(/-/g, " ")}`
                  : "") +
                (item.statedDirection
                  ? `; stated direction ${item.statedDirection}` +
                    `${item.statedDirectionPresent ? " present" : " not present"}`
                  : "") +
                `; ${item.evidence}`,
            })),
            {
              name: "Candidates nobody declared",
              text: report.declared.undeclaredInstanceCount === 0
                ? "Every candidate meets a declared wording, or none stands yet."
                : `${report.declared.undeclaredInstanceCount} candidates meet no declared wording.`,
            },
          ]}
        />
      )}
      {show("system") && (
        <Wave19Rows
          title="Meetings, thirds, and shapes"
          explanation="Which kinds meet, where instances fall, named shapes."
          emptyText="No kind meetings or shapes read yet."
          rows={[
            ...system.meetings.filter((row) => row.lineCount > 0).map((row) => ({
              name: `${kindName(row.kinds[0])} with ${kindName(row.kinds[1])}`,
              text: `Together on ${row.lineCount} lines.`,
            })),
            ...system.thirds.map((row) => ({
              name: `${row.third} third`,
              text: `${row.instanceCount} instances, ${row.occurrenceCount} standings; ` +
                `${row.upCount} up, ${row.downCount} down.`,
            })),
            ...system.returningSignals.map((row) => ({
              name: `Returning: ${signalNameOf(row.signalId)}`,
              text: `${row.occurrenceCount} standings over ${row.spanLines} lines.`,
            })),
            ...(system.crowdedLine === null ? [] : [{
              name: `Most crowded line ${system.crowdedLine.writtenIndex + 1}`,
              text: `${system.crowdedLine.occurrenceCount} standings: ` +
                `${system.crowdedLine.kinds.map(kindName).join(", ")}.`,
            }]),
            ...report.shapes.matches.map((row) => ({
              name: `Shape: ${getHyperboleShape(row.shapeId)?.name ?? row.shapeId.replace(/-/g, " ")}`,
              text: row.reasons.join(" "),
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          renderHyperboleDepthMarkdown(report),
          "Copied the scale reading.",
          setStatus,
        )}
      >
        Copy scale reading
      </button>
    </section>
  );
}

const RhetoricBPanel = memo(function RhetoricBPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack">
      <AllusionSection documentText={props.documentText} />
      <ParadoxSection documentText={props.documentText} />
      <IronySection documentText={props.documentText} />
      <HyperboleSection documentText={props.documentText} />
    </div>
  );
});
export default RhetoricBPanel;
