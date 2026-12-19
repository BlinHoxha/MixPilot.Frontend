import type { SetRequirements, components } from "@mixpilot/api-client";
import { rediscovery } from "@mixpilot/shared";

export type Journey = components["schemas"]["SetJourneyResponse"];

export function visibleJourneys(drafts: Journey[]) {
  const visible = drafts.filter((draft) => !draft.notes?.some((note) => note.startsWith("Same as ")));
  const hidden = drafts.length - visible.length;
  return { drafts: visible, hiddenText: hidden ? `${hidden} duplicate journey${hidden === 1 ? "" : "s"} hidden` : "" };
}

export function sameRequirements(a: SetRequirements, b: SetRequirements): boolean {
  return a.durationSeconds === b.durationSeconds && a.minBpm === b.minBpm && a.maxBpm === b.maxBpm
    && a.genre === b.genre && a.mood === b.mood && a.hasVocals === b.hasVocals
    && a.territory === b.territory && a.energyCurve === b.energyCurve && a.mode === b.mode
    && rediscovery.sameMember(a.rediscovery, b.rediscovery)
    && JSON.stringify([...a.excludedTrackIds].sort()) === JSON.stringify([...b.excludedTrackIds].sort());
}

export function energySparkline(tracks: NonNullable<Journey["tracks"]>) {
  const values = tracks.map((track) => track.energy);
  return {
    label: `Energy ${values.length ? values.map((value) => value ?? "unknown").join(", ") : "unavailable"}`,
    // Missing values break the line rather than implying a measured zero.
    segments: values.reduce<string[]>((segments, value, index) => {
      if (value == null) segments.push("");
      else segments[segments.length - 1] += `${4 + index * 192 / Math.max(1, values.length - 1)},${44 - (value - 1) * 40 / 9} `;
      return segments;
    }, [""]).map((segment) => segment.trim()).filter(Boolean),
  };
}
