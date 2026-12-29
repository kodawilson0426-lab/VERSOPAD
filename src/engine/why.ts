// Why-inspector explanation builder (M11, plan §4.8).
//
// Every color, flag, suggestion, and template can explain itself: what
// tradition it comes from, what it assumes, where it does not apply, and
// how to turn it off — in original wording, with provenance fields so
// LICENSES.md / in-app notices can be generated from the same data.

import type { EngineFlag, Lens, LensRule, WhyExplanation } from "./types";

export interface BuildWhyArgs {
  lens: Lens;
  rule: LensRule;
  /** The observation being explained, in original wording. */
  observation: string;
  /** 0..1 confidence in the measurement behind the observation. */
  confidence?: number;
  /** True when a heuristic or estimated pronunciation fed the result. */
  estimated?: boolean;
  /** Extra assumption specific to this observation (e.g. key assumed). */
  extraAssumptions?: readonly string[];
}

export function buildWhy(args: BuildWhyArgs): WhyExplanation {
  const { lens, rule } = args;
  const confidence = Math.min(1, Math.max(0, args.confidence ?? 1));
  return {
    headline: args.observation,
    lensId: lens.id,
    lensName: lens.name,
    tradition: lens.tradition,
    layer: lens.layer,
    era: lens.era,
    ruleId: rule.id,
    ruleLabel: rule.label,
    assumptions: [...lens.assumptions, ...(args.extraAssumptions ?? [])],
    limits: [...lens.limits],
    howToDisable:
      `Disable the "${lens.name}" lens in the lens picker and this ` +
      `observation disappears; your text is never changed by a lens.`,
    provenance: lens.provenance,
    confidence,
    estimated: args.estimated ?? false,
  };
}

/** Render a Why explanation as plain-language lines for a sheet/popover. */
export function explainWhy(why: WhyExplanation): string[] {
  const lines: string[] = [
    why.headline,
    `Lens: ${why.lensName} — tradition: ${why.tradition} (${why.layer}, ${why.era}).`,
  ];
  if (why.assumptions.length > 0) {
    lines.push(`Assumes: ${why.assumptions.join("; ")}.`);
  }
  if (why.limits.length > 0) {
    lines.push(`Where it does not apply: ${why.limits.join("; ")}.`);
  }
  if (why.estimated) {
    lines.push("Based on an estimate (spelling/heuristic), not a settled measurement.");
  }
  if (why.confidence < 1) {
    lines.push(`Measurement confidence: ${Math.round(why.confidence * 100)}%.`);
  }
  lines.push(
    `Source: ${why.provenance.source} [${why.provenance.licenseLane}, ${why.provenance.version}].`,
  );
  lines.push(why.howToDisable);
  return lines;
}

export function explainFlag(flag: EngineFlag): string[] {
  return explainWhy(flag.why);
}
