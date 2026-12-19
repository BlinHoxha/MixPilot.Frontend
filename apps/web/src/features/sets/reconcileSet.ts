import type { DjSet, SetRequirements } from "@mixpilot/api-client";
import { rediscovery } from "@mixpilot/shared";

export type SetSource = "external" | "reload" | "save" | "regenerate" | "approve";

// All incoming detail responses pass through this rule before reaching the editor.
export function reconcileSet(current: DjSet | undefined, incoming: DjSet, unsaved: boolean,
  source: SetSource = "external", confirmed = false) {
  const keep = { set: current!, hydrate: false, clearTracks: false, acceptCurve: false, conflict: false };
  if (!current || current.id !== incoming.id)
    return { ...keep, set: incoming, hydrate: true, clearTracks: true };
  if ((incoming.revision ?? 0) < (current.revision ?? 0)) return keep;
  // Approval returns the selected version, but revision and approvedVersion belong to the set.
  if (source === "approve") return { ...keep, set: { ...current,
    revision: incoming.revision, approvedVersion: incoming.approvedVersion,
    status: current.version === incoming.version ? incoming.status : current.status } };
  if ((incoming.version ?? 0) < (current.version ?? 0)) return keep;
  if (source === "save") return { ...keep, set: incoming, clearTracks: true };
  if (source === "regenerate") return { ...keep, set: incoming, clearTracks: true, acceptCurve: true };
  if (current.version === incoming.version)
    return { ...keep, set: { ...current, name: incoming.name, revision: incoming.revision,
      status: incoming.status, approvedVersion: incoming.approvedVersion } };
  if (unsaved && !confirmed) return { ...keep, conflict: true };
  return { ...keep, set: incoming, hydrate: true, clearTracks: true };
}

export function requirementsChanged(current: SetRequirements, saved?: SetRequirements) {
  const fields = ["durationSeconds", "minBpm", "maxBpm", "genre", "mood", "hasVocals", "territory", "energyCurve", "mode"] as const;
  return !!saved && (fields.some((key) => (current[key] ?? null) !== (saved[key] ?? null))
    || JSON.stringify([...(current.excludedTrackIds ?? [])].sort()) !== JSON.stringify([...(saved.excludedTrackIds ?? [])].sort())
    || JSON.stringify(current.energyTargets ?? null) !== JSON.stringify(saved.energyTargets ?? null)
    || (current.energyProfileId ?? null) !== (saved.energyProfileId ?? null)
    || !rediscovery.sameMember(current.rediscovery, saved.rediscovery));
}

// Never apply a rename response's tracks, version, status or timestamps to a cache entry.
export function patchSetName<T extends Pick<DjSet, "revision" | "name">>(cached: T | undefined,
  expectedRevision: number, renamed: DjSet): T | undefined {
  return cached?.revision === expectedRevision
    ? { ...cached, name: renamed.name, revision: renamed.revision } : undefined;
}
