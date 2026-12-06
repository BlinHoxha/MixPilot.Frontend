import type { SetAlternative, components } from "@mixpilot/api-client";

type Transition = components["schemas"]["SetHealthTransitionResponse"];

export const energyCurveLabels = {
  gradualBuild: "Progressive build",
  wave: "Wave",
  peakAndCooldown: "Peak & cooldown",
  highEnergy: "High energy",
  warmUp: "Warm-up",
};

const flagLabels: Record<string, string> = {
  keyClash: "key clash", bpmJump: "BPM jump", energyDrop: "energy drop", unknownMetadata: "missing metadata",
};

export function transitionClass(transition: Transition): "bad" | "unknown" | "workable" | "good" {
  if (transition.flags?.some((flag) => ["keyClash", "bpmJump", "energyDrop"].includes(flag))) return "bad";
  if (transition.flags?.includes("unknownMetadata") || transition.harmonic == null) return "unknown";
  return transition.harmonic < 0.8 ? "workable" : "good";
}

export function transitionStatus(transition: Transition): string {
  if (transition.flags?.length) return transition.flags.map((flag) => flagLabels[flag] ?? flag).join(", ");
  const kind = transitionClass(transition);
  return kind === "unknown" ? "missing metadata" : kind === "workable" ? "workable key change" : "compatible";
}

export function healthDelta(value: number): string {
  return value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "±0";
}

export function bestHealthIndex(items: SetAlternative[]): number {
  let best = -1;
  items.forEach((item, index) => {
    if (item.healthScore != null && item.healthDelta != null && item.healthDelta > 0
      && (best < 0 || item.healthDelta > items[best]!.healthDelta!)) best = index;
  });
  return best;
}
