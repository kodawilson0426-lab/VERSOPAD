/* ToolsHub rhetoric tab, section group c: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { analyzeAnaphoraDepth, renderAnaphoraDepthMarkdown } from "../../../engine/anaphoraDepth";
import { APOSTROPHE_KINDS, analyzeApostropheDepth, getApostropheKind, getApostropheShape, renderApostropheDepthMarkdown } from "../../../engine/apostropheDepth";
import type { ApostropheFramingStance, ApostropheSignalKind } from "../../../engine/apostropheDepth";
import { analyzeChiasmusDepth, renderChiasmusDepthMarkdown } from "../../../engine/chiasmusDepth";
import { EUPHEMISM_BANDS, EUPHEMISM_DOMAINS, EUPHEMISM_KINDS, analyzeEuphemismDepth, getEuphemismBand, getEuphemismDomain, getEuphemismKind, getEuphemismShape, renderEuphemismDepthMarkdown } from "../../../engine/euphemismDepth";
import type { EuphemismDirectnessBand, EuphemismDomainId, EuphemismMovement, EuphemismSignalKind } from "../../../engine/euphemismDepth";
import { PERSONIFICATION_KINDS, analyzePersonificationDepth, getPersonificationKind, getPersonificationShape, renderPersonificationDepthMarkdown } from "../../../engine/personificationDepth";
import type { PersonificationFramingStance, PersonificationSignalKind } from "../../../engine/personificationDepth";
import { SIMILE_KINDS, analyzeSimileDepth, getSimileKind, getSimileShape, renderSimileDepthMarkdown } from "../../../engine/simileDepth";
import type { SimileSignalKind, SimileStance } from "../../../engine/simileDepth";
import { SectionHeading, StatCard, WAVE18_LINE_CAP, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, Wave32Rows, snippetOf, wave15Copy, wave17Share, wave17Words, wave18Num } from "../shared";
import { memo, useMemo, useState } from "react";
import type { JSX } from "react";

/* Wave 28: euphemism / backstory / sleep / screenplay sound /     */
/* verse / abbreviation                                             */
/* ------------------------------------------------------------------ */

/* ---------------- Euphemism depth (euphemismDepth) ---------------- */

type EuphemismView = "all" | "inventory" | "instances" | "domains" | "directness" | "framing" | "declared" | "system";

const EUPHEMISM_VIEWS: readonly { id: EuphemismView; name: string; explanation: string }[] = [
  { id: "all", name: "All naming readings", explanation: "Signals, candidates, domains, directness, framing, declared, system." },
  { id: "inventory", name: "Signal inventory", explanation: "Naming signals present, their movement, domain, band, and forms." },
  { id: "instances", name: "Candidate instances", explanation: "Lines carrying naming wording, with the other account beside." },
  { id: "domains", name: "Subject domains", explanation: "Death, body, work, money, and other ground, movement by movement." },
  { id: "directness", name: "Directness bands", explanation: "Circling to hardened wording, counted and sequenced, never averaged." },
  { id: "framing", name: "Framing and voice", explanation: "How plainly telling is announced, and which voices soften or harden." },
  { id: "declared", name: "Declared instances", explanation: "Softenings and hardenings you declare, read against the page." },
  { id: "system", name: "System and shapes", explanation: "Kind meetings, thirds, crowded lines, and named shapes." },
];

interface EuphemismSignalDraft {
  name: string; kind: EuphemismSignalKind; domain: EuphemismDomainId;
  movement: "" | EuphemismMovement; band: string; forms: string; reading: string;
}

interface DeclaredEuphemismDraft {
  name: string; forms: string; counterpart: string; subject: string;
  movement: "" | EuphemismMovement; domain: "" | EuphemismDomainId;
}

const EUPHEMISM_MOVEMENT_OPTIONS: readonly {
  value: EuphemismMovement; label: string;
}[] = [
  { value: "softening", label: "Softening — cushions the name" },
  { value: "hardening", label: "Hardening — loads the name" },
  { value: "direct", label: "Direct — names it plainly" },
  { value: "either", label: "Either movement" },
];

function EuphemismSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<EuphemismView>("all");
  const [lineWindow, setLineWindow] = useState("");
  const [subjectWindow, setSubjectWindow] = useState("");
  const [excluded, setExcluded] = useState("");
  const [addedSignals, setAddedSignals] = useState<EuphemismSignalDraft[]>([]);
  const [signalName, setSignalName] = useState("");
  const [signalKind, setSignalKind] = useState<EuphemismSignalKind>("softened-naming");
  const [signalDomain, setSignalDomain] = useState<EuphemismDomainId>("general");
  const [signalMovement, setSignalMovement] = useState<"" | EuphemismMovement>("");
  const [signalBand, setSignalBand] = useState("");
  const [signalForms, setSignalForms] = useState("");
  const [signalReading, setSignalReading] = useState("");
  const [declared, setDeclared] = useState<DeclaredEuphemismDraft[]>([]);
  const [dName, setDName] = useState("");
  const [dForms, setDForms] = useState("");
  const [dCounterpart, setDCounterpart] = useState("");
  const [dSubject, setDSubject] = useState("");
  const [dMovement, setDMovement] = useState<"" | EuphemismMovement>("");
  const [dDomain, setDDomain] = useState<"" | EuphemismDomainId>("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<EuphemismView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => analyzeEuphemismDepth({
      lines: props.documentText.split(/\r\n|\r|\n/).slice(0, WAVE18_LINE_CAP),
      lineWindow: wave18Num(lineWindow),
      subjectWindowWords: wave18Num(subjectWindow),
      excludedSignals: wave17Words(excluded),
      additionalSignals: addedSignals.map((item) => ({
        name: item.name,
        kind: item.kind,
        domain: item.domain,
        movement: item.movement === "" ? undefined : item.movement,
        band: item.band === ""
          ? undefined
          : item.band === "none"
            ? null
            : (item.band as EuphemismDirectnessBand),
        forms: wave17Words(item.forms),
        reading: item.reading.trim() || undefined,
      })),
      declaredInstances: declared.map((item) => ({
        name: item.name,
        forms: wave17Words(item.forms),
        counterpartForms: wave17Words(item.counterpart),
        subject: item.subject.trim() || undefined,
        movement: item.movement === "" ? undefined : item.movement,
        domain: item.domain === "" ? undefined : item.domain,
      })),
    }),
    [props.documentText, lineWindow, subjectWindow, excluded, addedSignals, declared],
  );
  const { inventory, instances, domains, directness, framing, system } = report;
  const kindName = (id: string): string =>
    getEuphemismKind(id)?.name ?? id.replace(/-/g, " ");
  const domainName = (id: string): string =>
    getEuphemismDomain(id)?.name ?? id.replace(/-/g, " ");
  const bandName = (id: string | null): string =>
    id === null ? "no band (framing)" : (getEuphemismBand(id)?.name ?? id);
  const signalNameOf = (id: string): string =>
    inventory.signals.find((item) => item.signalId === id)?.name ?? id;
  const movementText = (counts: Record<EuphemismMovement, number>): string =>
    `${counts.softening} softening, ${counts.hardening} hardening, ` +
    `${counts.direct} direct, ${counts.either} either`;

  const addSignal = () => {
    if (signalName.trim() === "" || signalForms.trim() === "") {
      setStatus("Name the signal and give its wordings first.");
      return;
    }
    setAddedSignals((items) => [...items, {
      name: signalName.trim(), kind: signalKind, domain: signalDomain,
      movement: signalMovement, band: signalBand,
      forms: signalForms, reading: signalReading,
    }]);
    setStatus(`“${signalName.trim()}” added for this visit. The reading below counts it.`);
    setSignalName(""); setSignalForms(""); setSignalReading("");
  };
  const addDeclared = () => {
    if (dName.trim() === "" || dForms.trim() === "") {
      setStatus("Name the instance and give the wording as written first.");
      return;
    }
    setDeclared((items) => [...items, {
      name: dName.trim(), forms: dForms, counterpart: dCounterpart,
      subject: dSubject, movement: dMovement, domain: dDomain,
    }]);
    setStatus(`“${dName.trim()}” declared for this visit. It is read against the page below.`);
    setDName(""); setDForms(""); setDCounterpart(""); setDSubject("");
    setDMovement(""); setDDomain("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave28-section" aria-label="Euphemism depth">
      <SectionHeading
        title="Euphemisms: softer, plainer, and harder names"
        explanation="Naming signals, domains, directness bands, and the other account."
      />
      <p className="vp-tools-note">
        A starting catalog of softened, plain, and hardened
        naming is matched against your lines. Every instance is
        a candidate: “passed away” may be tenderness, habit, or
        ritual, and “croaked” may be contempt or gallows humour,
        so the other account stands beside each one. Bands name
        wording form only and are never averaged. A family&apos;s
        own wording stays invisible until you add it below.
        Lines past {WAVE18_LINE_CAP} are left out of this reading.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which naming reading to show" options={EUPHEMISM_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-euphemism-window" label="Neighbouring lines framing still counts across (optional)" value={lineWindow} placeholder="Default 1; 0 reads same-line company only" type="number" onChange={setLineWindow} />
      <Wave17TextField id="vp-tools-euphemism-subject" label="Words either side for subject wording (optional)" value={subjectWindow} placeholder="Default 6 words" type="number" onChange={setSubjectWindow} />
      <Wave17TextField id="vp-tools-euphemism-excluded" label="Leave these signals out (comma-separated, optional)" value={excluded} placeholder="A word used in a sense the catalog does not mean" onChange={setExcluded} />

      <SectionHeading title="Add your own signal" explanation="A softened or hardened name the catalog cannot know." />
      <Wave17TextField id="vp-tools-euphemism-signal-name" label="Signal name" value={signalName} placeholder="For example “gone to the farm”" onChange={setSignalName} />
      <Wave17Select id="vp-tools-euphemism-signal-kind" label="Signal kind" value={signalKind} options={EUPHEMISM_KINDS.map((def) => ({ value: def.id, label: def.name }))} onChange={setSignalKind} />
      <Wave17Select id="vp-tools-euphemism-signal-domain" label="Subject domain" value={signalDomain} options={EUPHEMISM_DOMAINS.map((def) => ({ value: def.id, label: def.name }))} onChange={setSignalDomain} />
      <Wave17Select id="vp-tools-euphemism-signal-movement" label="Movement it makes" value={signalMovement} options={[{ value: "" as const, label: "As its kind usually moves" }, ...EUPHEMISM_MOVEMENT_OPTIONS]} onChange={setSignalMovement} />
      <Wave17Select id="vp-tools-euphemism-signal-band" label="Directness band" value={signalBand} options={[{ value: "", label: "As its kind usually stands" }, { value: "none", label: "No band — it frames the telling" }, ...EUPHEMISM_BANDS.map((def) => ({ value: def.id, label: def.name }))]} onChange={setSignalBand} />
      <Wave17TextField id="vp-tools-euphemism-signal-forms" label="Wordings that carry it (comma-separated)" value={signalForms} placeholder="As you write them" onChange={setSignalForms} />
      <Wave17TextField id="vp-tools-euphemism-signal-reading" label="The naming move, in your words (optional)" value={signalReading} placeholder="What it cushions, states, or loads" onChange={setSignalReading} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addSignal}>
        Add this signal
      </button>
      {addedSignals.length > 0 && (
        <ul className="vp-tools-list">
          {addedSignals.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">{kindName(item.kind)}, {domainName(item.domain)}: {item.forms}</span>
              </div>
              <button type="button" className="vp-tools-button" onClick={() => setAddedSignals((items) => items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading title="Declare a softening or hardening" explanation="Wording as written, counterpart wording, and its subject." />
      <Wave17TextField id="vp-tools-euphemism-dname" label="Instance name" value={dName} placeholder="For example “how grandmother's death is named”" onChange={setDName} />
      <Wave17TextField id="vp-tools-euphemism-dforms" label="Wording as written (comma-separated)" value={dForms} placeholder="As it stands on the page" onChange={setDForms} />
      <Wave17TextField id="vp-tools-euphemism-dcounterpart" label="Counterpart wording (comma-separated, optional)" value={dCounterpart} placeholder="The plainer or harder name; it may never reach the page" onChange={setDCounterpart} />
      <Wave17TextField id="vp-tools-euphemism-dsubject" label="Whom or what it is about (optional)" value={dSubject} placeholder="For example “grandmother”" onChange={setDSubject} />
      <Wave17Select id="vp-tools-euphemism-dmovement" label="Movement you state" value={dMovement} options={[{ value: "" as const, label: "Movement not stated" }, ...EUPHEMISM_MOVEMENT_OPTIONS]} onChange={setDMovement} />
      <Wave17Select id="vp-tools-euphemism-ddomain" label="Domain you state" value={dDomain} options={[{ value: "" as const, label: "Domain not stated" }, ...EUPHEMISM_DOMAINS.map((def) => ({ value: def.id, label: def.name }))]} onChange={setDDomain} />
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
        <StatCard name="Candidate instances" value={String(instances.instanceCount)} explanation={`${instances.mixedMovementCount} mix movements in one line.`} />
        <StatCard name="Softening / hardening" value={`${inventory.movementCounts.softening} / ${inventory.movementCounts.hardening}`} explanation={`${inventory.movementCounts.direct} standings name directly.`} />
        <StatCard name="Domains present" value={String(domains.presentDomainCount)} explanation={`${directness.presentBandCount} of ${EUPHEMISM_BANDS.length} directness bands occupied.`} />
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
              text: `${kindName(item.kind)}, ${item.movement}, ${domainName(item.domain)}, ` +
                `${bandName(item.band)}${item.origin === "writer-added" ? ", your signal" : ""}; ` +
                `${item.occurrenceCount} standings (${item.negatedCount} negated, ` +
                `${item.quotedCount} quoted, ${item.emphasisedCount} emphasised); ` +
                `forms: ${item.forms.map((form) => `${form.form} ×${form.count}`).join(", ")}; ` +
                `reading: ${item.reading} Other account: ${item.counterReading}`,
            })),
            ...inventory.kindCounts.map((row) => ({
              name: `Kind: ${kindName(row.kind)}`,
              text: `${row.signalCount} signals, ${row.occurrenceCount} standings.`,
            })),
          ]}
        />
      )}
      {show("instances") && (
        <Wave19Rows
          title="Candidate instances, one by one"
          explanation="Movements, domains, bands, evidence, other accounts."
          emptyText="No line carries catalogued naming wording yet."
          rows={[
            ...instances.shapeCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Shape: ${row.label.replace(/-/g, " ")}`,
              text: `${row.count} counted.`,
            })),
            ...instances.instances.map((instance) => ({
              name: `${instance.shape.replace(/-/g, " ")}, line ${instance.writtenIndex + 1}`,
              text: `${instance.displayForms.map((form) => `“${form}”`).join(", ")}; ` +
                `movements ${instance.movements.join(", ") || "none unnegated"}; ` +
                `domains ${instance.domains.map(domainName).join(", ")}; ` +
                `bands ${instance.bands.map(bandName).join(", ") || "none"}; ` +
                `${instance.evidence} Other account: ` +
                `${instance.counterReadings.join(" ")} ` +
                `“${snippetOf(instance.lineText, 90)}”`,
            })),
          ]}
        />
      )}
      {show("domains") && (
        <Wave19Rows
          title="Subject ground, domain by domain"
          explanation="How each domain divides among movements and bands."
          emptyText="No naming domain stands in these lines yet."
          rows={[
            ...domains.rows.filter((row) => row.occurrenceCount > 0).map((row) => ({
              name: row.name,
              text: `${row.occurrenceCount} standings of ${row.signalCount} signals ` +
                `on ${row.lineCount} lines; ${movementText(row.movementCounts)}. ` +
                `Other account: ${row.counterReading}`,
            })),
            ...domains.meetings.filter((row) => row.lineCount > 0).map((row) => ({
              name: `${domainName(row.domains[0])} with ${domainName(row.domains[1])}`,
              text: `Together on ${row.lineCount} lines.`,
            })),
            ...(domains.absentDomains.length === 0 ? [] : [{
              name: "Domains not present",
              text: `${domains.absentDomains.map(domainName).join(", ")} — ` +
                "absence from the catalog reading, not from the piece.",
            }]),
          ]}
        />
      )}
      {show("directness") && (
        <Wave19Rows
          title="Directness bands, counted not averaged"
          explanation="Band standings, moves between bands, and meetings."
          emptyText="No banded naming wording stands in these lines yet."
          rows={[
            ...directness.rows.filter((row) => row.occurrenceCount > 0).map((row) => ({
              name: `Band: ${row.name}`,
              text: `${row.occurrenceCount} standings of ${row.signalCount} signals ` +
                `on ${row.lineCount} lines. ${row.description} ` +
                `Other account: ${row.counterReading}`,
            })),
            {
              name: "Moves between standings",
              text: `${directness.transitionCount} moves: ${directness.sameBandTransitionCount} stay ` +
                `in band, ${directness.towardCircumlocutoryCount} toward circling, ` +
                `${directness.towardHardenedCount} toward hardened; ` +
                `${directness.unbandedOccurrenceCount} framing standings carry no band.`,
            },
            ...directness.transitions.map((row) => ({
              name: `${bandName(row.from)} to ${bandName(row.to)}`,
              text: `${row.count} moves, ${row.bandSteps} band steps each.`,
            })),
            ...directness.meetings.filter((row) => row.lineCount > 0).map((row) => ({
              name: `${bandName(row.bands[0])} with ${bandName(row.bands[1])}`,
              text: `Together on ${row.lineCount} lines.`,
            })),
            ...directness.domainRows.map((row) => ({
              name: `Bands in ${domainName(row.domain)}`,
              text: `${row.bandedOccurrenceCount} banded standings: ` +
                EUPHEMISM_BANDS
                  .filter((band) => row.bandCounts[band.id] > 0)
                  .map((band) => `${band.name} ${row.bandCounts[band.id]}`)
                  .join(", ") + ".",
            })),
          ]}
        />
      )}
      {show("framing") && (
        <Wave19Rows
          title="Framing, voices, and subjects"
          explanation="Announced plainness, and who softens or hardens."
          emptyText="No framing wording stands near a signal yet."
          rows={[
            {
              name: "Framing standings",
              text: `${framing.framingCount} framing standings (${movementText(framing.framingMovementCounts)}); ` +
                `${framing.accompaniedCount} stand near a signal, ` +
                `${framing.unaccompaniedCount} stand alone in the window.`,
            },
            ...framing.standings.map((row) => ({
              name: `“${row.displayForm}”, line ${row.writtenIndex + 1}`,
              text: `Announces ${row.movement}; nearby movements ` +
                `${row.nearbyMovements.join(", ") || "none in the window"}; ` +
                `“${snippetOf(row.lineText, 90)}”`,
            })),
            ...framing.voices.map((row) => ({
              name: `Voice: ${row.label}`,
              text: `${row.occurrenceCount} standings, ${row.instanceCount} instances; ` +
                `${movementText(row.movementCounts)}.`,
            })),
            ...framing.sections.map((row) => ({
              name: `Section: ${row.label}`,
              text: `${row.occurrenceCount} standings, ${row.instanceCount} instances; ` +
                `${movementText(row.movementCounts)}.`,
            })),
            ...framing.subjectCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Subject near a signal: ${row.label.replace(/-/g, " ")}`,
              text: `${row.count} counted.`,
            })),
            {
              name: "Unlabelled lines",
              text: `${framing.unlabelledLineCount} lines carry no voice ` +
                "or section label here; none is guessed.",
            },
          ]}
        />
      )}
      {show("declared") && (
        <Wave19Rows
          title="Declared instances against the page"
          explanation="Where written, counterpart, and subject wording stand."
          emptyText="Declare a softening or hardening above to read it here."
          rows={[
            ...report.declared.readings.map((item) => ({
              name: item.name,
              text: `${item.status}; written wording ${item.standingCount} times; ` +
                `counterpart wording ${item.counterpartStatus.replace(/-/g, " ")}` +
                (item.subject
                  ? `; subject “${item.subject}” ${item.subjectStatus.replace(/-/g, " ")}`
                  : "") +
                (item.statedMovement ? `; stated movement ${item.statedMovement}` : "") +
                (item.statedDomain ? `; stated domain ${domainName(item.statedDomain)}` : "") +
                (item.nearbyMovements.length > 0
                  ? `; nearby movements ${item.nearbyMovements.join(", ")}` : "") + ".",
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
              text: `${row.instanceCount} instances, ${row.occurrenceCount} standings ` +
                `across ${row.lineCount} lines.`,
            })),
            ...system.returningSignals.map((row) => ({
              name: `Returning: ${signalNameOf(row.signalId)}`,
              text: `${row.occurrenceCount} standings, lines ` +
                `${row.firstWrittenIndex + 1} to ${row.lastWrittenIndex + 1}.`,
            })),
            ...(system.crowdedLine === null ? [] : [{
              name: `Most crowded line ${system.crowdedLine.writtenIndex + 1}`,
              text: `${system.crowdedLine.occurrenceCount} standings: ` +
                `${system.crowdedLine.signalIds.map(signalNameOf).join(", ")}.`,
            }]),
            ...(system.isolatedKinds.length === 0 ? [] : [{
              name: "Kinds standing alone",
              text: system.isolatedKinds.map(kindName).join(", ") + ".",
            }]),
            ...report.shapes.matches.map((row) => ({
              name: `Shape: ${getEuphemismShape(row.shapeId)?.name ?? row.shapeId.replace(/-/g, " ")}`,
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
          renderEuphemismDepthMarkdown(report),
          "Copied the naming reading.",
          setStatus,
        )}
      >
        Copy naming reading
      </button>
    </section>
  );
}

/* ---------------- Personification depth (personificationDepth) ---------------- */

type PersonificationView = "all" | "inventory" | "instances" | "animacy" | "framing" | "declared" | "system";

const PERSONIFICATION_VIEWS: readonly { id: PersonificationView; name: string; explanation: string }[] = [
  { id: "all", name: "All lending readings", explanation: "Signals, candidates, subjects and verbs, framing, declared, system." },
  { id: "inventory", name: "Signal inventory", explanation: "Lending signals present, their kind, stance, and forms." },
  { id: "instances", name: "Candidate instances", explanation: "Lines carrying lending wording, with the plain account beside." },
  { id: "animacy", name: "Subjects and verbs", explanation: "Nonhuman subjects standing near human verbs, pair by pair." },
  { id: "framing", name: "Framing and voice", explanation: "Hedged, stated, or addressed lending, and unlabelled lines." },
  { id: "declared", name: "Declared instances", explanation: "Lendings you declare, read against the page." },
  { id: "system", name: "System and shapes", explanation: "Kind meetings, thirds, returning subjects, named shapes." },
];

interface PersonificationSignalDraft {
  name: string; kind: PersonificationSignalKind;
  stance: PersonificationFramingStance; forms: string;
  reading: string; counterReading: string;
}

interface DeclaredPersonificationDraft {
  name: string; forms: string; plainForms: string; subject: string;
  kind: "" | PersonificationSignalKind;
}

const PERSONIFICATION_STANCE_OPTIONS: readonly {
  value: PersonificationFramingStance; label: string;
}[] = [
  { value: "none", label: "No stance — not framing wording" },
  { value: "hedge", label: "Hedge — as if, seemed to" },
  { value: "literalizing", label: "Stated — in human form, came alive" },
  { value: "address", label: "Address — dear moon, o road" },
];

function PersonificationSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<PersonificationView>("all");
  const [lineWindow, setLineWindow] = useState("");
  const [subjectWindow, setSubjectWindow] = useState("");
  const [excluded, setExcluded] = useState("");
  const [addedSignals, setAddedSignals] = useState<PersonificationSignalDraft[]>([]);
  const [signalName, setSignalName] = useState("");
  const [signalKind, setSignalKind] = useState<PersonificationSignalKind>("personification");
  const [signalStance, setSignalStance] = useState<PersonificationFramingStance>("none");
  const [signalForms, setSignalForms] = useState("");
  const [signalReading, setSignalReading] = useState("");
  const [signalCounter, setSignalCounter] = useState("");
  const [declared, setDeclared] = useState<DeclaredPersonificationDraft[]>([]);
  const [dName, setDName] = useState("");
  const [dForms, setDForms] = useState("");
  const [dPlainForms, setDPlainForms] = useState("");
  const [dSubject, setDSubject] = useState("");
  const [dKind, setDKind] = useState<"" | PersonificationSignalKind>("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<PersonificationView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => analyzePersonificationDepth({
      lines: props.documentText.split(/\r\n|\r|\n/).slice(0, WAVE18_LINE_CAP),
      lineWindow: wave18Num(lineWindow),
      subjectWindowWords: wave18Num(subjectWindow),
      excludedSignals: wave17Words(excluded),
      additionalSignals: addedSignals.map((item) => ({
        name: item.name,
        kind: item.kind,
        stance: item.stance,
        forms: wave17Words(item.forms),
        reading: item.reading.trim() || undefined,
        counterReading: item.counterReading.trim() || undefined,
      })),
      declaredInstances: declared.map((item) => ({
        name: item.name,
        forms: wave17Words(item.forms),
        plainForms: wave17Words(item.plainForms),
        subject: item.subject.trim() || undefined,
        kind: item.kind === "" ? undefined : item.kind,
      })),
    }),
    [props.documentText, lineWindow, subjectWindow, excluded, addedSignals, declared],
  );
  const { inventory, instances, animacy, framing, system } = report;
  const kindName = (id: string): string =>
    getPersonificationKind(id)?.name ?? id.replace(/-/g, " ");
  const signalNameOf = (id: string): string =>
    inventory.signals.find((item) => item.signalId === id)?.name ?? id;

  const addSignal = () => {
    if (signalName.trim() === "" || signalForms.trim() === "") {
      setStatus("Name the signal and give its wordings first.");
      return;
    }
    setAddedSignals((items) => [...items, {
      name: signalName.trim(), kind: signalKind, stance: signalStance,
      forms: signalForms, reading: signalReading,
      counterReading: signalCounter,
    }]);
    setStatus(`“${signalName.trim()}” added for this visit. The reading below counts it.`);
    setSignalName(""); setSignalForms(""); setSignalReading(""); setSignalCounter("");
  };
  const addDeclared = () => {
    if (dName.trim() === "" || dForms.trim() === "") {
      setStatus("Name the instance and give the wording as written first.");
      return;
    }
    setDeclared((items) => [...items, {
      name: dName.trim(), forms: dForms, plainForms: dPlainForms,
      subject: dSubject, kind: dKind,
    }]);
    setStatus(`“${dName.trim()}” declared for this visit. It is read against the page below.`);
    setDName(""); setDForms(""); setDPlainForms(""); setDSubject(""); setDKind("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave29-section" aria-label="Personification depth">
      <SectionHeading
        title="Personification: human traits lent to things"
        explanation="Signals, subjects and verbs, framing, and the plain account."
      />
      <p className="vp-tools-note">
        A starting catalog of lending wording is matched
        against your lines. Every instance is a candidate:
        “the wind whispered” may be a story where the wind
        speaks, a plain weather idiom, or a character&apos;s
        belief, so the plain account stands beside each one.
        Lines here carry no voice or section label, so none
        is guessed. Lines past {WAVE18_LINE_CAP} are left out.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which lending reading to show" options={PERSONIFICATION_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-personification-window" label="Neighbouring lines framing still counts across (optional)" value={lineWindow} placeholder="Default 1; 0 reads same-line company only" type="number" onChange={setLineWindow} />
      <Wave17TextField id="vp-tools-personification-subject" label="Words between subject and verb (optional)" value={subjectWindow} placeholder="Default 6 words" type="number" onChange={setSubjectWindow} />
      <Wave17TextField id="vp-tools-personification-excluded" label="Leave these signals out (comma-separated, optional)" value={excluded} placeholder="A word used in a sense the catalog does not mean" onChange={setExcluded} />

      <SectionHeading title="Add your own signal" explanation="Lending wording the catalog cannot know." />
      <Wave17TextField id="vp-tools-personification-signal-name" label="Signal name" value={signalName} placeholder="For example “the kettle muttered”" onChange={setSignalName} />
      <Wave17Select id="vp-tools-personification-signal-kind" label="Signal kind" value={signalKind} options={PERSONIFICATION_KINDS.map((def) => ({ value: def.id, label: def.name }))} onChange={setSignalKind} />
      <Wave17Select id="vp-tools-personification-signal-stance" label="Framing stance" value={signalStance} options={PERSONIFICATION_STANCE_OPTIONS} onChange={setSignalStance} />
      <Wave17TextField id="vp-tools-personification-signal-forms" label="Wordings that carry it (comma-separated)" value={signalForms} placeholder="As you write them" onChange={setSignalForms} />
      <Wave17TextField id="vp-tools-personification-signal-reading" label="The lending, in your words (optional)" value={signalReading} placeholder="What human trait is lent" onChange={setSignalReading} />
      <Wave17TextField id="vp-tools-personification-signal-counter" label="The plain account (optional)" value={signalCounter} placeholder="How the wording reads with no lending" onChange={setSignalCounter} />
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

      <SectionHeading title="Declare a lending" explanation="Wording as written, plainer wording, and its subject." />
      <Wave17TextField id="vp-tools-personification-dname" label="Instance name" value={dName} placeholder="For example “the wind in the opening”" onChange={setDName} />
      <Wave17TextField id="vp-tools-personification-dforms" label="Wording as written (comma-separated)" value={dForms} placeholder="As it stands on the page" onChange={setDForms} />
      <Wave17TextField id="vp-tools-personification-dplain" label="Plainer wording (comma-separated, optional)" value={dPlainForms} placeholder="For example “the wind blew”; it may never appear" onChange={setDPlainForms} />
      <Wave17TextField id="vp-tools-personification-dsubject" label="The thing lent the trait (optional)" value={dSubject} placeholder="For example “wind”" onChange={setDSubject} />
      <Wave17Select id="vp-tools-personification-dkind" label="Kind you state" value={dKind} options={[{ value: "" as const, label: "Kind not stated" }, ...PERSONIFICATION_KINDS.map((def) => ({ value: def.id, label: def.name }))]} onChange={setDKind} />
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
                  {item.subject.trim() !== "" ? ` · subject ${item.subject}` : ""}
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
        <StatCard name="Signals present" value={String(inventory.presentSignalCount)} explanation={`${inventory.occurrenceCount} standings in the lines.`} />
        <StatCard name="Candidate instances" value={String(instances.instanceCount)} explanation={`${instances.plainLineCount} plain lines beside them.`} />
        <StatCard name="Subject–verb pairings" value={String(animacy.pairingCount)} explanation={`Inside a ${animacy.subjectWindowWords}-word window.`} />
        <StatCard name="Framing standings" value={String(framing.framingOccurrenceCount)} explanation={`${framing.hedgeCount} hedged, ${framing.addressCount} addressed.`} />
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
              text: `${kindName(item.kind)}` +
                `${item.stance !== "none" ? `, ${item.stance}` : ""}` +
                `${item.origin === "writer-added" ? ", your signal" : ""}; ` +
                `${item.occurrenceCount} standings (${item.negatedCount} negated, ` +
                `${item.quotedCount} quoted, ${item.emphasisedCount} emphasised); ` +
                `forms: ${item.exactForms.join(", ")}; ` +
                `reading: ${item.reading} Plain account: ${item.counterReading}`,
            })),
            ...inventory.kindCounts.filter((row) => row.occurrenceCount > 0).map((row) => ({
              name: `Kind: ${kindName(row.kind)}`,
              text: `${row.signalCount} signals, ${row.occurrenceCount} standings ` +
                `on ${row.instanceCount} lines.`,
            })),
            ...inventory.stanceCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Stance: ${row.stance}`,
              text: `${row.count} standings.`,
            })),
          ]}
        />
      )}
      {show("instances") && (
        <Wave19Rows
          title="Candidate instances, one by one"
          explanation="Shapes, kinds, evidence, and plain accounts."
          emptyText="No line carries catalogued lending wording yet."
          rows={[
            ...instances.shapeCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Shape: ${row.shape.replace(/-/g, " ")}`,
              text: `${row.count} counted.`,
            })),
            ...instances.instances.map((instance) => ({
              name: `${instance.shape.replace(/-/g, " ")}, line ${instance.writtenIndex + 1}`,
              text: `${instance.displayForms.map((form) => `“${form}”`).join(", ")}; ` +
                `kinds ${instance.kinds.map(kindName).join(", ") || "pairing only"}; ` +
                `${instance.pairingCount} pairings` +
                `${instance.negated ? "; negated wording" : ""}` +
                `${instance.addressed ? "; addressed" : ""}; ` +
                `${instance.evidence} Plain account: ` +
                `${instance.counterReadings.join(" ")} ` +
                `“${snippetOf(instance.lineText, 90)}”`,
            })),
          ]}
        />
      )}
      {show("animacy") && (
        <Wave19Rows
          title="Subjects standing near human verbs"
          explanation="Pairings first, then subjects, verbs, and counts."
          emptyText="No subject stands near a human verb yet."
          rows={[
            {
              name: "Pairings counted",
              text: `${animacy.pairingCount} pairings: ${animacy.subjectBeforeVerbCount} ` +
                `subject first, ${animacy.verbBeforeSubjectCount} verb first, ` +
                `${animacy.negatedPairingCount} negated, ` +
                `${animacy.addressedSubjectCount} addressed; ` +
                `${animacy.unpairedSubjectCount} subjects stand unpaired. ` +
                "Nearness is not grammar; a verb may belong to another clause.",
            },
            ...animacy.pairings.map((pairing) => ({
              name: `${pairing.subjectWord} with ${pairing.verbWord}, line ${pairing.writtenIndex + 1}`,
              text: `${pairing.subjectCategory} subject, ${pairing.verbFamily} verb, ` +
                `${pairing.distanceWords} words apart, ` +
                `${pairing.order.replace(/-/g, " ")}` +
                `${pairing.addressed ? "; addressed" : ""}` +
                `${pairing.pronounsNear.length > 0 ? `; pronouns near: ${pairing.pronounsNear.join(", ")}` : ""}; ` +
                `${pairing.evidence} Plain account: ${pairing.counterReading}`,
            })),
            ...animacy.subjects.map((row) => ({
              name: `Subject: ${row.subjectId}`,
              text: `${row.category}; ${row.occurrenceCount} standings, ` +
                `${row.pairingCount} pairings, ${row.addressedCount} addressed; ` +
                `verbs: ${row.verbIds.join(", ") || "none paired"}.`,
            })),
            ...animacy.verbs.map((row) => ({
              name: `Verb: ${row.verbId}`,
              text: `${row.family}; ${row.occurrenceCount} standings, ` +
                `${row.pairingCount} pairings.`,
            })),
            ...animacy.categoryCounts.filter((row) => row.subjectCount > 0).map((row) => ({
              name: `Subject kind: ${row.category}`,
              text: `${row.subjectCount} subjects, ${row.pairingCount} pairings.`,
            })),
            ...animacy.familyCounts.filter((row) => row.verbCount > 0).map((row) => ({
              name: `Verb family: ${row.family}`,
              text: `${row.verbCount} verbs, ${row.pairingCount} pairings.`,
            })),
            ...animacy.pronounCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Pronoun near a subject: ${row.pronoun}`,
              text: `${row.count} counted.`,
            })),
          ]}
        />
      )}
      {show("framing") && (
        <Wave19Rows
          title="Framing, voices, and sections"
          explanation="How literally the lending is asked to be taken."
          emptyText="No framing wording stands in these lines yet."
          rows={[
            {
              name: "Framing standings",
              text: `${framing.framingOccurrenceCount} framing standings: ` +
                `${framing.hedgeCount} hedged, ${framing.literalizingCount} stated, ` +
                `${framing.addressCount} addressed; ` +
                `${framing.framingNearLendingCount} stand near a lending, ` +
                `${framing.framingAloneCount} stand alone in the window; ` +
                `${framing.quotedLendingCount} lendings stand quoted.`,
            },
            ...framing.voices.map((row) => ({
              name: `Voice: ${row.label}`,
              text: `${row.occurrenceCount} standings, ${row.pairingCount} pairings.`,
            })),
            ...framing.sections.map((row) => ({
              name: `Section: ${row.label}`,
              text: `${row.occurrenceCount} standings, ${row.pairingCount} pairings.`,
            })),
            {
              name: "Unlabelled standings",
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
          emptyText="Declare a lending above to read it here."
          rows={[
            ...report.declared.readings.map((item) => ({
              name: item.name,
              text: `${item.status} at its stated wording` +
                (item.writtenIndices.length > 0
                  ? `, lines ${item.writtenIndices.map((i) => i + 1).join(", ")}`
                  : "") +
                `; plainer wording ${item.plainStatus.replace(/-/g, " ")}` +
                `; subject ${item.subjectStatus.replace(/-/g, " ")}` +
                (item.statedKind
                  ? `; stated kind ${kindName(item.statedKind)}` +
                    `${item.statedKindPresent ? ", present near it" : ", not read near it"}`
                  : "") +
                `. ${item.evidence} Plain account: ${item.counterReading}`,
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
              text: `${row.instanceCount} instances, ${row.occurrenceCount} standings, ` +
                `${row.pairingCount} pairings across ${row.writtenLineCount} lines.`,
            })),
            ...system.returningSubjects.map((row) => ({
              name: `Returning subject: ${row.subjectId}`,
              text: `${row.pairingCount} pairings, lines ` +
                `${row.writtenIndices.map((i) => i + 1).join(", ")}.`,
            })),
            ...system.returningSignals.map((row) => ({
              name: `Returning signal: ${signalNameOf(row.signalId)}`,
              text: `${row.occurrenceCount} standings, lines ` +
                `${row.writtenIndices.map((i) => i + 1).join(", ")}.`,
            })),
            ...(system.crowdedLine === null ? [] : [{
              name: `Most crowded line ${system.crowdedLine.writtenIndex + 1}`,
              text: `${system.crowdedLine.occurrenceCount} standings and ` +
                `${system.crowdedLine.pairingCount} pairings: ` +
                `“${snippetOf(system.crowdedLine.lineText, 90)}”`,
            }]),
            ...(system.isolatedKinds.length === 0 ? [] : [{
              name: "Kinds standing alone",
              text: system.isolatedKinds.map(kindName).join(", ") + ".",
            }]),
            ...report.shapes.matches.map((row) => ({
              name: `Shape: ${getPersonificationShape(row.shapeId)?.name ?? row.name}`,
              text: `${row.definition} ${row.reasons.join(" ")}`,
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
          renderPersonificationDepthMarkdown(report),
          "Copied the lending reading.",
          setStatus,
        )}
      >
        Copy lending reading
      </button>
    </section>
  );
}

/* ---------------- Simile depth (simileDepth) ---------------- */

type SimileView = "all" | "inventory" | "instances" | "tenor" | "framing" | "declared" | "system";

const SIMILE_VIEWS: readonly { id: SimileView; name: string; explanation: string }[] = [
  { id: "all", name: "All simile readings", explanation: "Signals, candidates, tenor and vehicle, framing, declared, system." },
  { id: "inventory", name: "Signal inventory", explanation: "Comparison signals present, plus literal uses fenced off." },
  { id: "instances", name: "Candidate instances", explanation: "Lines carrying comparison wording, plain reading beside." },
  { id: "tenor", name: "Tenor and vehicle", explanation: "Wording either side of the marker, heads, fields, grounds." },
  { id: "framing", name: "Framing and voice", explanation: "Hedged, firmed, pictured, or negated likeness, and labels." },
  { id: "declared", name: "Declared instances", explanation: "Comparisons you declare, read against the page." },
  { id: "system", name: "System and shapes", explanation: "Kind meetings, thirds, returning words, named shapes." },
];

interface SimileSignalDraft {
  name: string; kind: SimileSignalKind;
  stance: SimileStance; forms: string;
  reading: string; counterReading: string;
}

interface DeclaredSimileDraft {
  name: string; forms: string; plainForms: string;
  tenor: string; vehicle: string;
  kind: "" | SimileSignalKind;
}

const SIMILE_STANCE_OPTIONS: readonly {
  value: SimileStance; label: string;
}[] = [
  { value: "none", label: "No stance — not framing wording" },
  { value: "hedge", label: "Hedge — almost like, sort of" },
  { value: "intensifying", label: "Firmed — exactly like, literally" },
  { value: "hypothetical", label: "Pictured — imagine, as if" },
  { value: "negating", label: "Negating — nothing like" },
];

function SimileSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<SimileView>("all");
  const [lineWindow, setLineWindow] = useState("");
  const [spanWindow, setSpanWindow] = useState("");
  const [excluded, setExcluded] = useState("");
  const [addedSignals, setAddedSignals] = useState<SimileSignalDraft[]>([]);
  const [signalName, setSignalName] = useState("");
  const [signalKind, setSignalKind] = useState<SimileSignalKind>("like-construction");
  const [signalStance, setSignalStance] = useState<SimileStance>("none");
  const [signalForms, setSignalForms] = useState("");
  const [signalReading, setSignalReading] = useState("");
  const [signalCounter, setSignalCounter] = useState("");
  const [declared, setDeclared] = useState<DeclaredSimileDraft[]>([]);
  const [dName, setDName] = useState("");
  const [dForms, setDForms] = useState("");
  const [dPlainForms, setDPlainForms] = useState("");
  const [dTenor, setDTenor] = useState("");
  const [dVehicle, setDVehicle] = useState("");
  const [dKind, setDKind] = useState<"" | SimileSignalKind>("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<SimileView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => analyzeSimileDepth({
      lines: props.documentText.split(/\r\n|\r|\n/).slice(0, WAVE18_LINE_CAP),
      lineWindow: wave18Num(lineWindow),
      spanWindowWords: wave18Num(spanWindow),
      excludedSignals: wave17Words(excluded),
      additionalSignals: addedSignals.map((item) => ({
        name: item.name,
        kind: item.kind,
        stance: item.stance,
        forms: wave17Words(item.forms),
        reading: item.reading.trim() || undefined,
        counterReading: item.counterReading.trim() || undefined,
      })),
      declaredInstances: declared.map((item) => ({
        name: item.name,
        forms: wave17Words(item.forms),
        plainForms: wave17Words(item.plainForms),
        tenor: item.tenor.trim() || undefined,
        vehicle: item.vehicle.trim() || undefined,
        kind: item.kind === "" ? undefined : item.kind,
      })),
    }),
    [props.documentText, lineWindow, spanWindow, excluded, addedSignals, declared],
  );
  const { inventory, instances, tenorVehicle, framing, system } = report;
  const kindName = (id: string): string =>
    getSimileKind(id)?.name ?? id.replace(/-/g, " ");
  const signalNameOf = (id: string): string =>
    inventory.signals.find((item) => item.signalId === id)?.name ?? id;

  const addSignal = () => {
    if (signalName.trim() === "" || signalForms.trim() === "") {
      setStatus("Name the signal and give its wordings first.");
      return;
    }
    setAddedSignals((items) => [...items, {
      name: signalName.trim(), kind: signalKind, stance: signalStance,
      forms: signalForms, reading: signalReading,
      counterReading: signalCounter,
    }]);
    setStatus(`“${signalName.trim()}” added for this visit. The reading below counts it.`);
    setSignalName(""); setSignalForms(""); setSignalReading(""); setSignalCounter("");
  };
  const addDeclared = () => {
    if (dName.trim() === "" || dForms.trim() === "") {
      setStatus("Name the instance and give the wording as written first.");
      return;
    }
    setDeclared((items) => [...items, {
      name: dName.trim(), forms: dForms, plainForms: dPlainForms,
      tenor: dTenor, vehicle: dVehicle, kind: dKind,
    }]);
    setStatus(`“${dName.trim()}” declared for this visit. It is read against the page below.`);
    setDName(""); setDForms(""); setDPlainForms("");
    setDTenor(""); setDVehicle(""); setDKind("");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave30-section" aria-label="Simile depth">
      <SectionHeading
        title="Similes: likeness stated with a marker"
        explanation="Signals, tenor and vehicle, framing, and the plain reading."
      />
      <p className="vp-tools-note">
        A starting catalog of comparison wording is matched
        against your lines. Every instance is a candidate:
        “her voice like a bell” may carry a picture across,
        or stand as a settled phrase or a plain resemblance
        report, so the plain reading stands beside each one.
        Literal uses of “like” and “as” are fenced off and
        named, never silently set aside. Lines here carry no
        voice or section label, so none is guessed. Lines
        past {WAVE18_LINE_CAP} are left out.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which simile reading to show" options={SIMILE_VIEWS} value={view} onPick={setView} />
      <Wave17TextField id="vp-tools-simile-window" label="Neighbouring lines framing still counts across (optional)" value={lineWindow} placeholder="Default 1; 0 reads same-line company only" type="number" onChange={setLineWindow} />
      <Wave17TextField id="vp-tools-simile-span" label="Words either side of the marker (optional)" value={spanWindow} placeholder="Default 7 words" type="number" onChange={setSpanWindow} />
      <Wave17TextField id="vp-tools-simile-excluded" label="Leave these signals out (comma-separated, optional)" value={excluded} placeholder="A word used in a sense the catalog does not mean" onChange={setExcluded} />

      <SectionHeading title="Add your own signal" explanation="Comparison wording the catalog cannot know." />
      <Wave17TextField id="vp-tools-simile-signal-name" label="Signal name" value={signalName} placeholder="For example “quiet as snowfall”" onChange={setSignalName} />
      <Wave17Select id="vp-tools-simile-signal-kind" label="Signal kind" value={signalKind} options={SIMILE_KINDS.map((def) => ({ value: def.id, label: def.name }))} onChange={setSignalKind} />
      <Wave17Select id="vp-tools-simile-signal-stance" label="Framing stance" value={signalStance} options={SIMILE_STANCE_OPTIONS} onChange={setSignalStance} />
      <Wave17TextField id="vp-tools-simile-signal-forms" label="Wordings that carry it (comma-separated)" value={signalForms} placeholder="As you write them" onChange={setSignalForms} />
      <Wave17TextField id="vp-tools-simile-signal-reading" label="The likeness, in your words (optional)" value={signalReading} placeholder="What is set beside what" onChange={setSignalReading} />
      <Wave17TextField id="vp-tools-simile-signal-counter" label="The plain reading (optional)" value={signalCounter} placeholder="How the wording reads with no likeness" onChange={setSignalCounter} />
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

      <SectionHeading title="Declare a comparison" explanation="Wording as written, plainer wording, tenor, vehicle." />
      <Wave17TextField id="vp-tools-simile-dname" label="Instance name" value={dName} placeholder="For example “the bell in the opening”" onChange={setDName} />
      <Wave17TextField id="vp-tools-simile-dforms" label="Wording as written (comma-separated)" value={dForms} placeholder="As it stands on the page" onChange={setDForms} />
      <Wave17TextField id="vp-tools-simile-dplain" label="Plainer wording (comma-separated, optional)" value={dPlainForms} placeholder="For example “her voice rang”; it may never appear" onChange={setDPlainForms} />
      <Wave17TextField id="vp-tools-simile-dtenor" label="The tenor, in your words (optional)" value={dTenor} placeholder="For example “voice”" onChange={setDTenor} />
      <Wave17TextField id="vp-tools-simile-dvehicle" label="The vehicle, in your words (optional)" value={dVehicle} placeholder="For example “bell”" onChange={setDVehicle} />
      <Wave17Select id="vp-tools-simile-dkind" label="Kind you state" value={dKind} options={[{ value: "" as const, label: "Kind not stated" }, ...SIMILE_KINDS.map((def) => ({ value: def.id, label: def.name }))]} onChange={setDKind} />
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
                  {item.tenor.trim() !== "" ? ` · tenor ${item.tenor}` : ""}
                  {item.vehicle.trim() !== "" ? ` · vehicle ${item.vehicle}` : ""}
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
        <StatCard name="Signals present" value={String(inventory.presentSignalCount)} explanation={`${inventory.occurrenceCount} standings in the lines.`} />
        <StatCard name="Candidate instances" value={String(instances.instanceCount)} explanation={`${instances.plainLineCount} plain lines beside them.`} />
        <StatCard name="Constructions" value={String(tenorVehicle.constructionCount)} explanation={`Inside a ${tenorVehicle.spanWindowWords}-word span either side.`} />
        <StatCard name="Literal uses fenced" value={String(inventory.literalUseCount)} explanation={`${framing.framingOccurrenceCount} framing standings beside them.`} />
      </div>
      {report.notes.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("inventory") && (
        <Wave19Rows
          title="Signals, kinds, and literal fences"
          explanation="Each signal with forms, negation, and its readings."
          emptyText="No catalog signal stands in these lines yet. Add your own above."
          rows={[
            ...inventory.signals.map((item) => ({
              name: item.name,
              text: `${kindName(item.kind)}` +
                `${item.stance !== "none" ? `, ${item.stance}` : ""}` +
                `${item.origin === "writer-added" ? ", your signal" : ""}; ` +
                `${item.occurrenceCount} standings (${item.negatedCount} negated, ` +
                `${item.quotedCount} quoted, ${item.emphasisedCount} emphasised); ` +
                `forms: ${item.exactForms.join(", ")}; ` +
                (item.vehicleHeadWords.length > 0
                  ? `vehicle heads: ${item.vehicleHeadWords.join(", ")}; ` : "") +
                `reading: ${item.reading} Plain reading: ${item.counterReading}`,
            })),
            ...inventory.kindCounts.filter((row) => row.occurrenceCount > 0).map((row) => ({
              name: `Kind: ${kindName(row.kind)}`,
              text: `${row.signalCount} signals, ${row.occurrenceCount} standings ` +
                `on ${row.instanceCount} lines.`,
            })),
            ...inventory.stanceCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Stance: ${row.stance}`,
              text: `${row.count} standings.`,
            })),
            ...inventory.fenceCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Literal fence: ${row.fence.replace(/-/g, " ")}`,
              text: `${row.count} literal uses kept apart from the comparison reading.`,
            })),
            ...inventory.literalUses.map((item) => ({
              name: `Literal “${item.displayForm}”, line ${item.writtenIndex + 1}`,
              text: `${item.fence.replace(/-/g, " ")}; ${item.evidence} ` +
                `Plain reading: ${item.counterReading} ` +
                `“${snippetOf(item.lineText, 90)}”`,
            })),
          ]}
        />
      )}
      {show("instances") && (
        <Wave19Rows
          title="Candidate instances, one by one"
          explanation="Shapes, kinds, heads, evidence, plain readings."
          emptyText="No line carries catalogued comparison wording yet."
          rows={[
            ...instances.shapeCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Shape: ${row.shape.replace(/-/g, " ")}`,
              text: `${row.count} counted.`,
            })),
            ...instances.instances.map((instance) => ({
              name: `${instance.shape.replace(/-/g, " ")}, line ${instance.writtenIndex + 1}`,
              text: `${instance.displayForms.map((form) => `“${form}”`).join(", ")}; ` +
                `kinds ${instance.kinds.map(kindName).join(", ") || "negated wording only"}; ` +
                `${instance.constructionCount} constructions` +
                (instance.tenorHeadWords.length > 0
                  ? `; tenor heads ${instance.tenorHeadWords.join(", ")}` : "") +
                (instance.vehicleHeadWords.length > 0
                  ? `; vehicle heads ${instance.vehicleHeadWords.join(", ")}` : "") +
                (instance.groundWordings.length > 0
                  ? `; grounds named ${instance.groundWordings.join(", ")}` : "") +
                `${instance.negated ? "; negated wording" : ""}` +
                `${instance.framed ? "; framed" : ""}` +
                `${instance.quoted ? "; quoted" : ""}; ` +
                `${instance.evidence} Plain reading: ` +
                `${instance.counterReadings.join(" ")} ` +
                `“${snippetOf(instance.lineText, 90)}”`,
            })),
          ]}
        />
      )}
      {show("tenor") && (
        <Wave19Rows
          title="Tenor, vehicle, and ground wording"
          explanation="Constructions first, then heads, pairs, and fields."
          emptyText="No comparison construction stands in these lines yet."
          rows={[
            {
              name: "Constructions counted",
              text: `${tenorVehicle.constructionCount} constructions: ` +
                `${tenorVehicle.withTenorCount} with tenor wording, ` +
                `${tenorVehicle.withVehicleCount} with vehicle wording, ` +
                `${tenorVehicle.withGroundCount} naming a ground, ` +
                `${tenorVehicle.negatedConstructionCount} negated. ` +
                "Spans stop at clause punctuation; heads follow the catalog.",
            },
            ...tenorVehicle.constructions.map((item) => ({
              name: `“${item.displayForm}”, line ${item.writtenIndex + 1}`,
              text: `${kindName(item.kind)}` +
                (item.tenorWording ? `; tenor “${item.tenorWording}”` : "") +
                (item.vehicleWording ? `; vehicle “${item.vehicleWording}”` : "") +
                (item.groundWording ? `; ground “${item.groundWording}”` : "") +
                `; fields ${item.fieldRelation.replace(/-/g, " ")}` +
                `${item.negated ? "; negated" : ""}; ` +
                `${item.evidence} Plain reading: ${item.counterReading}`,
            })),
            ...tenorVehicle.pairs.map((row) => ({
              name: `${row.tenorHeadWord} beside ${row.vehicleHeadWord}`,
              text: `${row.constructionCount} constructions, lines ` +
                `${row.writtenIndices.map((i) => i + 1).join(", ")}.`,
            })),
            ...tenorVehicle.tenors.map((row) => ({
              name: `Tenor head: ${row.headWord}`,
              text: `${row.field ?? "field not catalogued"}; ` +
                `${row.constructionCount} constructions; vehicles: ` +
                `${row.counterpartHeadWords.join(", ") || "none read"}.`,
            })),
            ...tenorVehicle.vehicles.map((row) => ({
              name: `Vehicle head: ${row.headWord}`,
              text: `${row.field ?? "field not catalogued"}; ` +
                `${row.constructionCount} constructions; tenors: ` +
                `${row.counterpartHeadWords.join(", ") || "none read"}.`,
            })),
            ...tenorVehicle.grounds.map((row) => ({
              name: `Ground: ${row.groundId.replace(/-/g, " ")}`,
              text: `${row.family} family; ${row.constructionCount} constructions; ` +
                `vehicles: ${row.vehicleHeadWords.join(", ") || "none read"}.`,
            })),
            ...tenorVehicle.relationCounts.filter((row) => row.count > 0).map((row) => ({
              name: `Field relation: ${row.relation.replace(/-/g, " ")}`,
              text: `${row.count} constructions.`,
            })),
          ]}
        />
      )}
      {show("framing") && (
        <Wave19Rows
          title="Framing, voices, and sections"
          explanation="How firmly the likeness is asked to be taken."
          emptyText="No framing wording stands in these lines yet."
          rows={[
            {
              name: "Framing standings",
              text: `${framing.framingOccurrenceCount} framing standings: ` +
                `${framing.hedgeCount} hedged, ${framing.intensifyingCount} firmed, ` +
                `${framing.hypotheticalCount} pictured, ${framing.negatingCount} negating; ` +
                `${framing.framingNearConstructionCount} stand near a comparison, ` +
                `${framing.framingAloneCount} stand alone in the window; ` +
                `${framing.quotedConstructionCount} constructions stand quoted.`,
            },
            ...framing.voices.map((row) => ({
              name: `Voice: ${row.label}`,
              text: `${row.constructionCount} constructions, ${row.framingCount} framing.`,
            })),
            ...framing.sections.map((row) => ({
              name: `Section: ${row.label}`,
              text: `${row.constructionCount} constructions, ${row.framingCount} framing.`,
            })),
            {
              name: "Unlabelled standings",
              text: `${framing.unlabelledOccurrenceCount} standings carry no voice ` +
                "or section label here; none is guessed.",
            },
          ]}
        />
      )}
      {show("declared") && (
        <Wave19Rows
          title="Declared instances against the page"
          explanation="Where written, plainer, tenor, vehicle wording stand."
          emptyText="Declare a comparison above to read it here."
          rows={[
            ...report.declared.readings.map((item) => ({
              name: item.name,
              text: `${item.status} at its stated wording` +
                (item.writtenIndices.length > 0
                  ? `, lines ${item.writtenIndices.map((i) => i + 1).join(", ")}`
                  : "") +
                `; plainer wording ${item.plainStatus}` +
                `; tenor ${item.tenorStatus}; vehicle ${item.vehicleStatus}` +
                (item.nearbyVehicleHeadWords.length > 0
                  ? `; vehicle heads near: ${item.nearbyVehicleHeadWords.join(", ")}` : "") +
                (item.statedKind
                  ? `; stated kind ${kindName(item.statedKind)}` +
                    `${item.statedKindPresent ? ", present near it" : ", not read near it"}`
                  : "") +
                `. ${item.evidence} Plain reading: ${item.counterReading}`,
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
              name: `${["Opening", "Middle", "Closing"][row.third]} third`,
              text: `${row.instanceCount} instances, ${row.constructionCount} constructions ` +
                `across ${row.writtenLineCount} lines.`,
            })),
            ...system.returningVehicles.map((row) => ({
              name: `Returning vehicle: ${row.id}`,
              text: `${row.occurrenceCount} standings, lines ` +
                `${row.firstWrittenIndex + 1} to ${row.lastWrittenIndex + 1}.`,
            })),
            ...system.returningTenors.map((row) => ({
              name: `Returning tenor: ${row.id}`,
              text: `${row.occurrenceCount} standings, lines ` +
                `${row.firstWrittenIndex + 1} to ${row.lastWrittenIndex + 1}.`,
            })),
            ...system.returningSignals.map((row) => ({
              name: `Returning signal: ${signalNameOf(row.id)}`,
              text: `${row.occurrenceCount} standings, lines ` +
                `${row.firstWrittenIndex + 1} to ${row.lastWrittenIndex + 1}.`,
            })),
            ...(system.crowdedLine === null ? [] : [{
              name: `Most crowded line ${system.crowdedLine.writtenIndex + 1}`,
              text: `${system.crowdedLine.constructionCount} constructions stand there.`,
            }]),
            ...(system.isolatedKinds.length === 0 ? [] : [{
              name: "Kinds standing alone",
              text: system.isolatedKinds.map(kindName).join(", ") + ".",
            }]),
            ...report.shapes.matches.map((row) => ({
              name: `Shape: ${getSimileShape(row.shapeId)?.name ?? row.name}`,
              text: `${row.definition} ${row.reasons.join(" ")}`,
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
          renderSimileDepthMarkdown(report),
          "Copied the simile reading.",
          setStatus,
        )}
      >
        Copy simile reading
      </button>
    </section>
  );
}

/* ---------------- Apostrophe depth (apostropheDepth) ---------------- */

type ApostropheView = "all" | "inventory" | "instances" | "turns"
  | "questions" | "framing" | "declared" | "system";

const APOSTROPHE_VIEWS: readonly {
  id: ApostropheView; name: string; explanation: string;
}[] = [
  { id: "all", name: "All apostrophe readings",
    explanation: "Signals, candidates, turns, questions, framing, declared, system." },
  { id: "inventory", name: "Signal inventory",
    explanation: "Address signals present, kinds, and framing stances." },
  { id: "instances", name: "Candidate instances",
    explanation: "Lines carrying a turn, with the plain reading beside." },
  { id: "turns", name: "Addressees and turns",
    explanation: "Who is turned toward, by which marker, how near." },
  { id: "questions", name: "Questions",
    explanation: "Question forms, chains, and what follows each one." },
  { id: "framing", name: "Framing and voice",
    explanation: "Absence named, presence pictured, letter, invocation." },
  { id: "declared", name: "Declared instances",
    explanation: "Addresses you declare, read against the page." },
  { id: "system", name: "System and shapes",
    explanation: "Kind meetings, thirds, returns, and named shapes." },
];

interface ApostropheSignalDraft {
  name: string; kind: ApostropheSignalKind;
  stance: ApostropheFramingStance; forms: string;
  reading: string; counterReading: string;
}

interface DeclaredApostropheDraft {
  name: string; forms: string; replyForms: string;
  addressee: string; kind: "" | ApostropheSignalKind;
}

const APOSTROPHE_STANCE_OPTIONS: readonly {
  value: ApostropheFramingStance; label: string;
}[] = [
  { value: "none", label: "No stance — not framing wording" },
  { value: "acknowledged-absence",
    label: "Absence named — I know you cannot hear me" },
  { value: "imagined-presence",
    label: "Presence pictured — as if you were here" },
  { value: "direct-turn", label: "Direct turn — o, listen, hear me" },
  { value: "letter", label: "Letter — dear reader, yours always" },
  { value: "invocation", label: "Invocation — hear my prayer" },
];

function ApostropheSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<ApostropheView>("all");
  const [lineWindow, setLineWindow] = useState("");
  const [addresseeWindow, setAddresseeWindow] = useState("");
  const [excluded, setExcluded] = useState("");
  const [addedSignals, setAddedSignals] =
    useState<ApostropheSignalDraft[]>([]);
  const [signalName, setSignalName] = useState("");
  const [signalKind, setSignalKind] =
    useState<ApostropheSignalKind>("absent-address");
  const [signalStance, setSignalStance] =
    useState<ApostropheFramingStance>("none");
  const [signalForms, setSignalForms] = useState("");
  const [signalReading, setSignalReading] = useState("");
  const [signalCounter, setSignalCounter] = useState("");
  const [declared, setDeclared] =
    useState<DeclaredApostropheDraft[]>([]);
  const [dName, setDName] = useState("");
  const [dForms, setDForms] = useState("");
  const [dReply, setDReply] = useState("");
  const [dAddressee, setDAddressee] = useState("");
  const [dKind, setDKind] = useState<"" | ApostropheSignalKind>("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<ApostropheView, "all">): boolean =>
    view === "all" || view === id;

  const report = useMemo(
    () => analyzeApostropheDepth({
      lines: props.documentText.split(/\r\n|\r|\n/)
        .slice(0, WAVE18_LINE_CAP),
      lineWindow: wave18Num(lineWindow),
      addresseeWindowWords: wave18Num(addresseeWindow),
      excludedSignals: wave17Words(excluded),
      additionalSignals: addedSignals.map((item) => ({
        name: item.name,
        kind: item.kind,
        stance: item.stance,
        forms: wave17Words(item.forms),
        reading: item.reading.trim() || undefined,
        counterReading: item.counterReading.trim() || undefined,
      })),
      declaredInstances: declared.map((item) => ({
        name: item.name,
        forms: wave17Words(item.forms),
        replyForms: wave17Words(item.replyForms),
        addressee: item.addressee.trim() || undefined,
        kind: item.kind === "" ? undefined : item.kind,
      })),
    }),
    [props.documentText, lineWindow, addresseeWindow, excluded,
      addedSignals, declared],
  );
  const { inventory, instances, turns, questions, framing, system } =
    report;
  const kindName = (id: string): string =>
    getApostropheKind(id)?.name ?? id.replace(/-/g, " ");
  const signalNameOf = (id: string): string =>
    inventory.signals.find((item) => item.signalId === id)?.name
    ?? id.replace(/-/g, " ");

  const addSignal = () => {
    if (signalName.trim() === "" || signalForms.trim() === "") {
      setStatus("Name the signal and give its wordings first.");
      return;
    }
    setAddedSignals((items) => [...items, {
      name: signalName.trim(), kind: signalKind,
      stance: signalStance, forms: signalForms,
      reading: signalReading, counterReading: signalCounter,
    }]);
    setStatus(
      `“${signalName.trim()}” added for this visit. ` +
      "The reading below counts it.");
    setSignalName(""); setSignalForms("");
    setSignalReading(""); setSignalCounter("");
  };
  const addDeclared = () => {
    if (dName.trim() === "" || dForms.trim() === "") {
      setStatus("Name the address and give the wording as written first.");
      return;
    }
    setDeclared((items) => [...items, {
      name: dName.trim(), forms: dForms, replyForms: dReply,
      addressee: dAddressee, kind: dKind,
    }]);
    setStatus(
      `“${dName.trim()}” declared for this visit. ` +
      "It is read against the page below.");
    setDName(""); setDForms(""); setDReply("");
    setDAddressee(""); setDKind("");
  };

  return (
    <section
      className="vp-tools-stack vp-tools-wave31-section"
      aria-label="Apostrophe depth"
    >
      <SectionHeading
        title="Apostrophes: turning toward who cannot answer"
        explanation="Signals, addressees, questions, and framing."
      />
      <p className="vp-tools-note">
        A starting catalog of address wording is matched
        against your lines. Every instance is a candidate:
        “Mother, where are you” may be elegy, a child calling
        through a house, or a world where the dead answer, so
        the plain reading stands beside each one. A question
        mark is on the page; expecting no answer is a reading,
        and its reasons are named. Lines here carry no voice
        or section label, so none is guessed. Lines past{" "}
        {WAVE18_LINE_CAP} are left out.
      </p>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      <Wave17Choices
        label="Which apostrophe reading to show"
        options={APOSTROPHE_VIEWS} value={view} onPick={setView}
      />
      <Wave17TextField
        id="vp-tools-apostrophe-window"
        label="Neighbouring lines framing still counts across (optional)"
        value={lineWindow}
        placeholder="Default 1; 0 reads same-line company only"
        type="number" onChange={setLineWindow}
      />
      <Wave17TextField
        id="vp-tools-apostrophe-addressee-window"
        label="Words between addressee and turn wording (optional)"
        value={addresseeWindow} placeholder="Default 4 words"
        type="number" onChange={setAddresseeWindow}
      />
      <Wave17TextField
        id="vp-tools-apostrophe-excluded"
        label="Leave these signals out (comma-separated, optional)"
        value={excluded}
        placeholder="A word used in a sense the catalog does not mean"
        onChange={setExcluded}
      />

      <SectionHeading
        title="Add your own signal"
        explanation="Address wording the catalog cannot know."
      />
      <Wave17TextField
        id="vp-tools-apostrophe-signal-name" label="Signal name"
        value={signalName} placeholder="For example “o harbour light”"
        onChange={setSignalName}
      />
      <Wave17Select
        id="vp-tools-apostrophe-signal-kind" label="Signal kind"
        value={signalKind}
        options={APOSTROPHE_KINDS.map((def) => ({
          value: def.id, label: def.name,
        }))}
        onChange={setSignalKind}
      />
      <Wave17Select
        id="vp-tools-apostrophe-signal-stance" label="Framing stance"
        value={signalStance} options={APOSTROPHE_STANCE_OPTIONS}
        onChange={setSignalStance}
      />
      <Wave17TextField
        id="vp-tools-apostrophe-signal-forms"
        label="Wordings that carry it (comma-separated)"
        value={signalForms} placeholder="As you write them"
        onChange={setSignalForms}
      />
      <Wave17TextField
        id="vp-tools-apostrophe-signal-reading"
        label="The turn, in your words (optional)"
        value={signalReading} placeholder="Who is turned toward"
        onChange={setSignalReading}
      />
      <Wave17TextField
        id="vp-tools-apostrophe-signal-counter"
        label="The plain reading (optional)"
        value={signalCounter}
        placeholder="How the wording reads with no turn"
        onChange={setSignalCounter}
      />
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addSignal}
      >
        Add this signal
      </button>
      {addedSignals.length > 0 && (
        <ul className="vp-tools-list">
          {addedSignals.map((item, index) => (
            <li key={`${item.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{item.name}</span>
                <span className="vp-tools-row__text">
                  {kindName(item.kind)}: {item.forms}
                </span>
              </div>
              <button
                type="button" className="vp-tools-button"
                onClick={() => setAddedSignals(
                  (items) => items.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Declare an address"
        explanation="Wording as written, addressee, imagined reply."
      />
      <Wave17TextField
        id="vp-tools-apostrophe-dname" label="Instance name"
        value={dName} placeholder="For example “the harbour address”"
        onChange={setDName}
      />
      <Wave17TextField
        id="vp-tools-apostrophe-dforms"
        label="Wording as written (comma-separated)"
        value={dForms} placeholder="As it stands on the page"
        onChange={setDForms}
      />
      <Wave17TextField
        id="vp-tools-apostrophe-dreply"
        label="Imagined reply wording (comma-separated, optional)"
        value={dReply}
        placeholder="Words the addressee is pictured answering with"
        onChange={setDReply}
      />
      <Wave17TextField
        id="vp-tools-apostrophe-daddressee"
        label="The addressee, in your words (optional)"
        value={dAddressee} placeholder="For example “the harbour light”"
        onChange={setDAddressee}
      />
      <Wave17Select
        id="vp-tools-apostrophe-dkind" label="Kind you state"
        value={dKind}
        options={[
          { value: "" as const, label: "Kind not stated" },
          ...APOSTROPHE_KINDS.map((def) => ({
            value: def.id, label: def.name,
          })),
        ]}
        onChange={setDKind}
      />
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={addDeclared}
      >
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
                  {item.addressee.trim() !== ""
                    ? ` · toward ${item.addressee}` : ""}
                </span>
              </div>
              <button
                type="button" className="vp-tools-button"
                onClick={() => setDeclared(
                  (items) => items.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="vp-tools-stats">
        <StatCard
          name="Signals present"
          value={String(inventory.presentSignalCount)}
          explanation={`${inventory.occurrenceCount} standings in the lines.`}
        />
        <StatCard
          name="Candidate instances"
          value={String(instances.instanceCount)}
          explanation={`${instances.plainLineCount} plain lines beside them.`}
        />
        <StatCard
          name="Addressee turns"
          value={String(turns.turnCount)}
          explanation={`Inside a ${turns.addresseeWindowWords}-word window.`}
        />
        <StatCard
          name="Question lines"
          value={String(questions.questionLineCount)}
          explanation={
            `${questions.rhetoricalCandidateCount} read as ` +
            "rhetorical candidates, reasons named."}
        />
      </div>
      {report.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}

      {show("inventory") && (
        <Wave19Rows
          title="Signals, kinds, and stances"
          explanation="Each signal with forms and its readings."
          emptyText="No catalog signal stands in these lines yet. Add your own above."
          rows={[
            ...inventory.signals.map((item) => ({
              name: item.name,
              text: `${kindName(item.kind)}` +
                `${item.stance !== "none"
                  ? `, ${item.stance.replace(/-/g, " ")}` : ""}` +
                `${item.origin === "writer-added"
                  ? ", your signal" : ""}; ` +
                `${item.occurrenceCount} standings ` +
                `(${item.negatedCount} negated, ` +
                `${item.quotedCount} quoted, ` +
                `${item.emphasisedCount} emphasised), lines ` +
                `${item.firstWrittenIndex + 1} to ` +
                `${item.lastWrittenIndex + 1}; ` +
                `forms: ${item.forms.join(", ")}; ` +
                `reading: ${item.reading} ` +
                `Plain reading: ${item.counterReading}`,
            })),
            ...inventory.kindCounts.map((row) => ({
              name: `Kind: ${kindName(row.kind)}`,
              text: `${row.signalCount} signals, ` +
                `${row.occurrenceCount} standings on ` +
                `${row.instanceCount} lines.`,
            })),
            ...inventory.stanceCounts.map((row) => ({
              name: `Stance: ${row.stance.replace(/-/g, " ")}`,
              text: `${row.count} standings.`,
            })),
          ]}
        />
      )}
      {show("instances") && (
        <Wave19Rows
          title="Candidate instances, one by one"
          explanation="Shapes, kinds, evidence, plain readings."
          emptyText="No line carries catalogued address wording yet."
          rows={[
            ...instances.shapeCounts
              .filter((row) => row.count > 0).map((row) => ({
                name: `Shape: ${row.shape.replace(/-/g, " ")}`,
                text: `${row.count} counted.`,
              })),
            ...instances.instances.map((instance) => ({
              name: `${instance.shape.replace(/-/g, " ")}, ` +
                `line ${instance.writtenIndex + 1}`,
              text: `kinds ${instance.kinds.map(kindName)
                .join(", ") || "question wording only"}; ` +
                `${instance.occurrenceCount} signal standings, ` +
                `${instance.turnCount} turns, ` +
                `${instance.questionMarkCount} question marks` +
                `${instance.framed ? "; framed" : ""}` +
                `${instance.quoted ? "; quoted" : ""}` +
                `${instance.negatedOnly
                  ? "; every address negated" : ""}; ` +
                `${instance.evidence} Plain reading: ` +
                `${instance.counterReadings.join(" ")} ` +
                `“${snippetOf(instance.text, 90)}”`,
            })),
          ]}
        />
      )}
      {show("turns") && (
        <Wave19Rows
          title="Addressees and the turns toward them"
          explanation="Marker, distance, and pronouns standing near."
          emptyText="No catalogued addressee stands near turn wording yet."
          rows={[
            {
              name: "Turns counted",
              text: `${turns.turnCount} turns from ` +
                `${turns.addresseeOccurrenceCount} addressee ` +
                `standings; ${turns.markerBeforeCount} marker ` +
                `first, ${turns.addresseeBeforeCount} addressee ` +
                `first, ${turns.vocativeCommaCount} by vocative ` +
                `comma, ${turns.questionTurnCount} inside a ` +
                `question line, ${turns.negatedTurnCount} negated.`,
            },
            ...turns.categoryCounts
              .filter((row) => row.turnCount > 0).map((row) => ({
                name: `Category: ${row.category.replace(/-/g, " ")}`,
                text: `${row.turnCount} turns toward ` +
                  `${row.addresseeCount} addressees.`,
              })),
            ...turns.addressees.map((row) => ({
              name: `Addressee: ${row.addresseeId.replace(/-/g, " ")}`,
              text: `${row.category.replace(/-/g, " ")}; ` +
                `${row.occurrenceCount} standings, ` +
                `${row.turnCount} turns on ` +
                `${row.addressedLineCount} lines, lines ` +
                `${row.firstWrittenIndex + 1} to ` +
                `${row.lastWrittenIndex + 1}; markers: ` +
                `${row.markerKinds.join(", ") || "none read"}. ` +
                `Plain reading: ${row.counterReading}`,
            })),
            ...turns.turns.map((row) => ({
              name: `“${row.displayForm}”, line ${row.writtenIndex + 1}`,
              text: `${row.addresseeCategory.replace(/-/g, " ")}; marker ` +
                `“${row.markerDisplayForm}” ` +
                `(${row.markerKind.replace(/-/g, " ")}) ` +
                `${row.distanceWords} words away` +
                (row.secondPersonNear.length > 0
                  ? `; second person near: ` +
                    row.secondPersonNear.join(", ") : "") +
                `${row.negated ? "; negated" : ""}` +
                `${row.quoted ? "; quoted" : ""}; ` +
                `${row.evidence} Plain reading: ${row.counterReading}`,
            })),
            ...turns.pronounCounts.map((row) => ({
              name: `Pronoun near a turn: ${row.pronoun}`,
              text: `${row.count} counted.`,
            })),
          ]}
        />
      )}
      {show("questions") && (
        <Wave19Rows
          title="Questions and what follows them"
          explanation="Forms, chains, reasons, genuine reading beside."
          emptyText="No question line stands in these lines yet."
          rows={[
            {
              name: "Question lines counted",
              text: `${questions.questionLineCount} lines, ` +
                `${questions.questionMarkCount} question marks; ` +
                `${questions.chainCount} chains, longest ` +
                `${questions.longestChain}; ` +
                `${questions.followedByDeclarativeCount} followed ` +
                `by a declarative line, ` +
                `${questions.leftOpenCount} left open.`,
            },
            ...questions.formCounts
              .filter((row) => row.count > 0).map((row) => ({
                name: `Form: ${row.form.replace(/-/g, " ")}`,
                text: `${row.count} counted.`,
              })),
            ...questions.reasonCounts
              .filter((row) => row.count > 0).map((row) => ({
                name: `Reason named: ${row.reason.replace(/-/g, " ")}`,
                text: `${row.count} question lines carry it.`,
              })),
            ...questions.questions.map((row) => ({
              name: `Question, line ${row.writtenIndex + 1}`,
              text: `forms ${row.forms.join(", ")}` +
                `${row.secondPerson ? "; second person in it" : ""}` +
                `; chain of ${row.chainLength}` +
                `${row.followedByDeclarative
                  ? "; a declarative line follows"
                  : "; no declarative line follows"}` +
                `${row.rhetoricalCandidate
                  ? "; rhetorical candidate" : ""}` +
                (row.reasons.length > 0
                  ? `; reasons: ${row.reasons.join(", ")}` : "") +
                `; ${row.evidence} Plain reading: ` +
                `${row.counterReading} ` +
                `“${snippetOf(row.text, 90)}”`,
            })),
          ]}
        />
      )}
      {show("framing") && (
        <Wave19Rows
          title="Framing, voices, and sections"
          explanation="How the turn asks to be taken."
          emptyText="No framing wording stands in these lines yet."
          rows={[
            {
              name: "Framing standings",
              text: `${framing.framingOccurrenceCount} framing ` +
                `standings: ${framing.acknowledgedAbsenceCount} ` +
                `absence named, ${framing.imaginedPresenceCount} ` +
                `presence pictured, ${framing.directTurnCount} ` +
                `direct turn, ${framing.letterCount} letter, ` +
                `${framing.invocationCount} invocation; ` +
                `${framing.framingNearAddressCount} stand near ` +
                `an address, ${framing.framingAloneCount} stand ` +
                `alone in the window; ` +
                `${framing.quotedAddressCount} address standings ` +
                "stand quoted.",
            },
            ...framing.voices.map((row) => ({
              name: `Voice: ${row.label}`,
              text: `${row.occurrenceCount} standings on ` +
                `${row.instanceCount} lines.`,
            })),
            ...framing.sections.map((row) => ({
              name: `Section: ${row.label}`,
              text: `${row.occurrenceCount} standings on ` +
                `${row.instanceCount} lines.`,
            })),
            {
              name: "Unlabelled standings",
              text: `${framing.unlabelledOccurrenceCount} standings ` +
                "carry no voice or section label here; " +
                "none is guessed.",
            },
          ]}
        />
      )}
      {show("declared") && (
        <Wave19Rows
          title="Declared instances against the page"
          explanation="Where written, reply, and addressee wording stand."
          emptyText="Declare an address above to read it here."
          rows={[
            ...report.declared.readings.map((item) => ({
              name: item.name,
              text: `${item.status} at its stated wording` +
                (item.writtenIndices.length > 0
                  ? `, lines ${item.writtenIndices
                    .map((i) => i + 1).join(", ")}` : "") +
                `; imagined reply ${item.replyStatus}` +
                `; addressee ${item.addresseeStatus}` +
                (item.nearbyAddresseeIds.length > 0
                  ? `; addressees near: ${item.nearbyAddresseeIds
                    .join(", ")}` : "") +
                (item.statedKind
                  ? `; stated kind ${kindName(item.statedKind)}` +
                    `${item.statedKindPresent
                      ? ", present near it"
                      : ", not read near it"}` : "") +
                `. ${item.evidence} Plain reading: ` +
                `${item.counterReading}`,
            })),
            {
              name: "Candidates nobody declared",
              text: report.declared.undeclaredInstanceCount === 0
                ? "Every candidate meets a declared wording, or none stands yet."
                : `${report.declared.undeclaredInstanceCount} ` +
                  "candidates meet no declared wording.",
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
            ...system.meetings
              .filter((row) => row.lineCount > 0).map((row) => ({
                name: `${kindName(row.kinds[0])} with ` +
                  `${kindName(row.kinds[1])}`,
                text: `Together on ${row.lineCount} lines.`,
              })),
            ...system.thirds.map((row) => ({
              name: `${row.third.replace(/-/g, " ")} third`,
              text: `${row.instanceCount} instances, ` +
                `${row.occurrenceCount} standings, ` +
                `${row.questionCount} question lines.`,
            })),
            ...system.returningSignals.map((row) => ({
              name: `Returning signal: ${signalNameOf(row.signalId)}`,
              text: `${row.occurrenceCount} standings on ` +
                `${row.lineCount} lines.`,
            })),
            ...system.returningAddressees.map((row) => ({
              name: `Returning addressee: ` +
                `${row.addresseeId.replace(/-/g, " ")}`,
              text: `${row.turnCount} turns on ${row.lineCount} lines.`,
            })),
            ...system.transitions.map((row) => ({
              name: `${kindName(row.from)} then ${kindName(row.to)}`,
              text: `${row.count} successions counted.`,
            })),
            ...(system.crowdedLine === null ? [] : [{
              name: `Most crowded line ` +
                `${system.crowdedLine.writtenIndex + 1}`,
              text: `${system.crowdedLine.occurrenceCount} ` +
                `standings, ${system.crowdedLine.turnCount} turns, ` +
                `${system.crowdedLine.questionMarkCount} ` +
                "question marks stand there.",
            }]),
            ...(system.isolatedKinds.length === 0 ? [] : [{
              name: "Kinds standing alone",
              text: system.isolatedKinds.map(kindName).join(", ") + ".",
            }]),
            ...report.shapes.matches.map((row) => ({
              name: `Shape: ${getApostropheShape(row.shapeId)?.name
                ?? row.name}`,
              text: `${row.definition} ${row.reasons.join(" ")}`,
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
          renderApostropheDepthMarkdown(report),
          "Copied the apostrophe reading.",
          setStatus,
        )}
      >
        Copy apostrophe reading
      </button>
    </section>
  );
}

function AnaphoraSection(props: { documentText: string }): JSX.Element {
  const [minRun, setMinRun] = useState("");
  const [declared, setDeclared] = useState("");
  const [status, setStatus] = useState("");
  const report = useMemo(
    () => analyzeAnaphoraDepth({
      lines: props.documentText.split(/\r\n|\r|\n/),
      minRunLength: wave18Num(minRun),
      declaredInstances: declared.trim() === "" ? []
        : [{ name: declared.trim(), forms: [declared.trim()] }],
    }),
    [props.documentText, minRun, declared],
  );
  const inv = report.inventory;
  return (
    <section className="vp-tools-stack vp-tools-wave32-section" aria-label="Anaphora depth">
      <SectionHeading
        title="Anaphora: repetition schemes and their anchors"
        explanation="Repeated openings, endings, handovers, and returns, read in depth."
      />
      <p className="vp-tools-note">
        A scheme here is an arrangement of exact normalized words over
        punctuation clauses, not proof of intent: the same opening may be
        grammar or a pasted draft, and each instance keeps that plain
        counter-reading beside it. Light anchors built only from function
        words need a third unit; runs set aside that way are counted
        ({inv.suppressedLightRunCount}), never silently dropped.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17TextField
        id="vp-tools-anaphora-min-run" label="Successive units a run needs (optional)"
        value={minRun} placeholder="Default 2" type="number" onChange={setMinRun}
      />
      <Wave17TextField
        id="vp-tools-anaphora-declared" label="Anchor you declare (optional)"
        value={declared} placeholder="For example “we carried” — read against the page"
        onChange={setDeclared}
      />
      <div className="vp-tools-stats">
        <StatCard name="Scheme instances" value={String(inv.instanceCount)}
          explanation={`${inv.presentSchemeCount} kinds across ${inv.writtenLineCount} written lines.`} />
        <StatCard name="Lines carrying a scheme" value={String(inv.schemeLineCount)}
          explanation={`${wave17Share(inv.schemeLineShare)} of written lines; ${inv.plainLineCount} plain.`} />
        <StatCard name="Longest run" value={String(inv.longestRun)}
          explanation={inv.longestRunAnchors.join("; ") || "No run yet."} />
      </div>
      <Wave32Rows label="Summary" empty="No written lines yet."
        rows={report.summary.map((text) => ({ name: "Reading", text }))} />
      <Wave32Rows label="Instances (evidence beside the plain reading)"
        empty="No catalogued scheme stands at the stated minimums."
        rows={inv.instances.map((item) => ({
          name: `${item.schemeName}: “${item.anchorText}” × ${item.runLength}`,
          text: `${item.evidence} Plain reading: ${item.counterReading}`,
        }))} />
      <Wave32Rows label="Assumptions" empty="None stated."
        rows={report.assumptions.map((text) => ({ name: "Assumption", text }))} />
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(renderAnaphoraDepthMarkdown(report),
          "Copied the anaphora reading.", setStatus)}>
        Copy anaphora reading
      </button>
    </section>
  );
}

/* ---------------- Wave 33: compact sections (each ≤110 lines) ---------------- */

function ChiasmusSection(props: { documentText: string }): JSX.Element {
  const [span, setSpan] = useState("");
  const [declared, setDeclared] = useState("");
  const [status, setStatus] = useState("");
  const report = useMemo(
    () => analyzeChiasmusDepth({
      lines: props.documentText.split(/\r\n|\r|\n/),
      maxMirrorSpanWords: wave18Num(span),
      declaredFigures: declared.trim() === "" ? []
        : [{ name: declared.trim(), forms: [declared.trim()] }],
    }),
    [props.documentText, span, declared],
  );
  const inv = report.inventory;
  return (
    <section className="vp-tools-stack vp-tools-wave33-section" aria-label="Chiasmus depth">
      <SectionHeading
        title="Chiasmus: mirrors, contrasts, and parallel frames"
        explanation="Reversed terms, opposed poles, and matched frames, read in depth."
      />
      <p className="vp-tools-note">
        A figure here is an arrangement of exact normalized words, not
        proof of intent: the same reversal may be grammar, habit, or a
        pasted draft, and each instance keeps that plain counter-reading
        beside it. Counts describe arrangement only; no score, rank, or
        grade exists in this reading.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17TextField
        id="vp-tools-chiasmus-span" label="Widest mirror span in words (optional)"
        value={span} placeholder="Default 8" type="number" onChange={setSpan}
      />
      <Wave17TextField
        id="vp-tools-chiasmus-declared" label="Figure you declare (optional)"
        value={declared} placeholder="For example “light and dark” — read against the page"
        onChange={setDeclared}
      />
      <div className="vp-tools-stats">
        <StatCard name="Figure instances" value={String(inv.instanceCount)}
          explanation={`${inv.presentFormIds.length} forms across ${inv.writtenLineCount} written lines.`} />
        <StatCard name="Families present" value={String(inv.presentFamilies.length)}
          explanation={inv.presentFamilies.join(", ") || "No family stands yet."} />
        <StatCard name="Exact repeats" value={String(inv.exactRepeatInstanceCount)}
          explanation="Parallel members repeated in full, counted as written." />
      </div>
      <Wave32Rows label="Summary" empty="No written lines yet."
        rows={report.summary.map((text) => ({ name: "Reading", text }))} />
      <Wave32Rows label="Instances (evidence beside the plain reading)"
        empty="No catalogued mirror, contrast, or frame stands here."
        rows={inv.instances.map((item) => ({
          name: `${item.label}: ${item.terms.join(" / ") || item.unitTexts.join(" · ")}`,
          text: `${item.reading} Plain reading: ${item.counterReading}`,
        }))} />
      <Wave32Rows label="Assumptions" empty="None stated."
        rows={report.assumptions.map((text) => ({ name: "Assumption", text }))} />
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(renderChiasmusDepthMarkdown(report),
          "Copied the chiasmus reading.", setStatus)}>
        Copy chiasmus reading
      </button>
    </section>
  );
}

const RhetoricCPanel = memo(function RhetoricCPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack">
      <EuphemismSection documentText={props.documentText} />
      <PersonificationSection documentText={props.documentText} />
      <SimileSection documentText={props.documentText} />
      <ApostropheSection documentText={props.documentText} />
      <AnaphoraSection documentText={props.documentText} />
      <ChiasmusSection documentText={props.documentText} />
    </div>
  );
});
export default RhetoricCPanel;
