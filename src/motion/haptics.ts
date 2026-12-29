/**
 * Pad haptics (identity build LANE 1, BUILD-PAPER §6.7).
 *
 * Haptics fire at commit only — card dropped, stamp landed, detent
 * settled, take kept — never on scroll, hover, or press. One
 * vocabulary: light tick (detent), medium thock (stamp/drop),
 * milestone double, and the existing reject/handle signals.
 *
 * The five-signal controller already exists in src/design/haptics.ts
 * (capability-checked, visual twin on every fire, global off switch)
 * and is re-exported unchanged. This module adds the commit-event
 * map so lanes name the writer's act, not the vibration pattern —
 * and so press/scroll/hover haptics are unrepresentable: there is
 * deliberately no event for them.
 */

import {
  haptics as defaultHaptics,
  type HapticFireResult,
  type HapticSignal,
  type HapticsController,
} from "../design/haptics";

export {
  HAPTIC_DEFINITIONS,
  HAPTIC_SIGNALS,
  createHaptics,
  detectHapticCapability,
  fireHaptic,
  hapticDefinition,
  hapticPatternTotalMs,
  haptics,
} from "../design/haptics";
export type {
  HapticCapability,
  HapticDefinition,
  HapticFireReason,
  HapticFireResult,
  HapticIntensity,
  HapticSignal,
  HapticVisualTwin,
  HapticsController,
  HapticsOptions,
  VibrateFn,
} from "../design/haptics";

/**
 * Commit events: the only moments a haptic may fire. Each maps to
 * exactly one signal from the five-signal vocabulary; the visual
 * twin (stamp ink, detent highlight, settle) always renders too.
 */
export const PAD_HAPTIC_COMMITS = Object.freeze({
  /** Sheet landed on peek/dock/full, tab/section snapped. Light tick. */
  "detent-settled": "tick",
  /** Selection changed by a committed act (scheme letter, tool). */
  "selection-committed": "tick",
  /** Stamp landed on a card/row (status, mode, kept). Medium thock. */
  "stamp-landed": "click",
  /** Index card dropped into its new place. Medium thock. */
  "card-dropped": "click",
  /** Take kept / save confirmed / item filed. Medium thock. */
  "take-kept": "click",
  "filed": "click",
  /** Goal reached, export done. Milestone double. */
  "milestone": "double",
  /** Reject / destructive action armed. Heavy, with reason text. */
  "rejected": "heavy",
  /** Selection handle moved. */
  "handle-moved": "text-handle",
} as const satisfies Record<string, HapticSignal>);

export type PadHapticCommit = keyof typeof PAD_HAPTIC_COMMITS;

/** The signal a commit event fires. Throws on unknown events. */
export function padHapticSignal(commit: PadHapticCommit): HapticSignal {
  const signal = PAD_HAPTIC_COMMITS[commit];
  if (!signal) throw new RangeError(`unknown haptic commit: ${String(commit)}`);
  return signal;
}

/**
 * Fire the haptic for a commit event. Defaults to the app-wide
 * controller (settings owns its enabled switch + visual-twin
 * handler); pass a controller in tests. The result always carries
 * the visual twin — render it whether or not vibration happened.
 */
export function firePadCommit(
  commit: PadHapticCommit,
  controller: HapticsController = defaultHaptics,
): HapticFireResult {
  return controller.fire(padHapticSignal(commit));
}
