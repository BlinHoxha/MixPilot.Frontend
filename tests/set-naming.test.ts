import { describe, expect, it, vi } from "vitest";
import { ApiError, createMixPilotApi } from "../packages/api-client/src/index";
import type { DjSet, SetRequirements } from "../packages/api-client/src/index";
import { generationName, setNameError } from "../packages/shared/src/setNaming";
import { setInput } from "../packages/shared/src/index";
import { patchSetName, reconcileSet, requirementsChanged } from "../apps/web/src/features/sets/reconcileSet";

const requirements: SetRequirements = { territory: "HU", mode: "planning", excludedTrackIds: [],
  durationSeconds: 3600, minBpm: 120, maxBpm: 126, genre: null, mood: null, hasVocals: null, energyCurve: "gradualBuild" };
const saved: DjSet = { id: "set-1", name: "Original", version: 2, revision: 4, status: "approved", approvedVersion: 2,
  requirements, tracks: [{ trackId: "a", isLocked: false }, { trackId: "b", isLocked: true }], updatedAt: "2026-12-01T10:00:00Z" };

describe("set names", () => {
  it.each(["", " ", "   \u2003  ", "\t\n"])("omits blank %j entirely", (name) => {
    expect(generationName(name, true)).toEqual({});
    expect(Object.hasOwn(generationName(name, true), "name")).toBe(false);
  });
  it("trims names and accepts the limit without changing mobile's required setInput", () => {
    expect(generationName("  Warm opening  ", true)).toEqual({ name: "Warm opening" });
    expect(generationName("x".repeat(150), true)).toEqual({ name: "x".repeat(150) });
    expect(() => generationName("", false)).toThrow("Enter a set name");
    expect(setInput.safeParse({ name: "", durationMinutes: 60, minBpm: 120, maxBpm: 126,
      genre: "", territory: "HU", energyCurve: "gradualBuild" }).success).toBe(false);
  });
  it.each(["a".repeat(151), "bad\nname", "bad\tname", "\u0000", "a\u007fb", "a\u0085b"])("rejects invalid %j", (name) => {
    expect(setNameError(name, true)).not.toBe("");
    expect(() => generationName(name, true)).toThrow();
  });
});

describe("one incoming-set reconciliation rule", () => {
  it.each([false, true])("adopts only metadata at the same version, dirty=%s", (dirty) => {
    const incoming = { ...saved, name: "Renamed", revision: 5, status: "draft", approvedVersion: 1,
      tracks: [], requirements: { ...requirements, minBpm: 80 }, updatedAt: "untrusted timestamp" };
    const result = reconcileSet(saved, incoming, dirty);
    expect(result).toEqual({ set: { ...saved, name: "Renamed", revision: 5, status: "draft", approvedVersion: 1 },
      hydrate: false, clearTracks: false, acceptCurve: false, conflict: false });
    expect(result.set.tracks).toBe(saved.tracks);
    expect(result.set.requirements).toBe(saved.requirements);
  });
  it.each(["track order", "locks", "curve", "requirements"])("blocks an external version with dirty %s", () => {
    const result = reconcileSet(saved, { ...saved, version: 3, revision: 5 }, true);
    expect(result.set).toBe(saved); expect(result.conflict).toBe(true); expect(result.hydrate).toBe(false);
  });
  it("cancelled reload leaves every state intact; confirmed reload rehydrates", () => {
    const latest = { ...saved, version: 3, revision: 5 };
    expect(reconcileSet(saved, latest, true, "reload").set).toBe(saved);
    expect(reconcileSet(saved, latest, true, "reload", true)).toMatchObject({ set: latest, hydrate: true, clearTracks: true });
    expect(reconcileSet(saved, latest, false)).toMatchObject({ set: latest, hydrate: true });
  });
  it("own save adopts and clears tracks/locks while keeping curve and requirements", () => {
    const incoming = { ...saved, version: 3, revision: 5 };
    expect(reconcileSet(saved, incoming, true, "save")).toEqual({ set: incoming, hydrate: false,
      clearTracks: true, acceptCurve: false, conflict: false });
    expect(reconcileSet(saved, { ...incoming, version: 2 }, true, "save").clearTracks).toBe(true);
  });
  it("own regenerate accepts the sent curve even while dirty", () => {
    expect(reconcileSet(saved, { ...saved, version: 3, revision: 5 }, true, "regenerate"))
      .toMatchObject({ clearTracks: true, acceptCurve: true, hydrate: false, conflict: false });
  });
  it("ignores older responses, opens another set and hydrates the first set", () => {
    expect(reconcileSet(saved, { ...saved, name: "Old", revision: 3 }, false).set).toBe(saved);
    expect(reconcileSet(saved, { ...saved, version: 1, revision: 7 }, false).set).toBe(saved);
    expect(reconcileSet(saved, { ...saved, id: "other" }, true).hydrate).toBe(true);
    expect(reconcileSet(undefined, saved, false).set).toBe(saved);
  });
  it.each([1, 2])("approval of version %s adopts set metadata without replacing the editor", (version) => {
    const response = { ...saved, version, revision: 5, approvedVersion: version, status: "approved",
      tracks: [], requirements: { ...requirements, mood: "Historical" } };
    const current = { ...saved, status: "draft" };
    const next = reconcileSet(current, response, true, "approve");
    expect(next).toEqual({ set: { ...current, revision: 5, approvedVersion: version,
      status: version === current.version ? "approved" : "draft" }, hydrate: false,
      clearTracks: false, acceptCurve: false, conflict: false });
    expect(next.set.tracks).toBe(current.tracks);
    expect(next.set.requirements).toBe(current.requirements);
    expect(reconcileSet(next.set, { ...response, revision: 4 }, true, "approve").set).toBe(next.set);
    const latest = { ...current, revision: 5, approvedVersion: version, status: version === 2 ? "approved" : "draft" };
    expect(reconcileSet(next.set, latest, true).set).toEqual(latest);
  });
  it("normalizes omitted optional requirements and exclusions without hiding real edits", () => {
    const omitted = { ...requirements, genre: undefined, mood: undefined, hasVocals: undefined,
      excludedTrackIds: undefined } as unknown as SetRequirements;
    expect(requirementsChanged(requirements, omitted)).toBe(false);
    expect(requirementsChanged(omitted, requirements)).toBe(false);
    expect(requirementsChanged({ ...requirements, mood: "Late" }, omitted)).toBe(true);
    expect(requirementsChanged({ ...requirements, excludedTrackIds: ["a"] }, omitted)).toBe(true);
    expect(requirementsChanged({ ...requirements, energyTargets: undefined }, { ...requirements, energyTargets: null })).toBe(false);
    expect(requirementsChanged({ ...requirements, energyProfileId: undefined }, { ...requirements, energyProfileId: null })).toBe(false);
  });
  it("detects every requirement and curve/source change, excluding a generation name", () => {
    expect(requirementsChanged({ ...requirements }, requirements)).toBe(false);
    for (const key of ["durationSeconds", "minBpm", "maxBpm", "genre", "mood", "territory", "energyCurve", "hasVocals"])
      expect(requirementsChanged({ ...requirements, [key]: "different" }, requirements)).toBe(true);
    expect(requirementsChanged({ ...requirements, energyTargets: [{ at: 0, energy: 4 }, { at: 1, energy: 8 }] }, requirements)).toBe(true);
    expect(requirementsChanged({ ...requirements, energyProfileId: "profile" }, requirements)).toBe(true);
  });
});

it("patches name and revision only, and refuses mismatched/missing cached revisions", () => {
  const response = { ...saved, name: "New", revision: 5, version: 30, tracks: [], status: "draft", updatedAt: "later" };
  expect(patchSetName(saved, 4, response)).toEqual({ ...saved, name: "New", revision: 5 });
  expect(patchSetName(saved, 3, response)).toBeUndefined();
  expect(patchSetName(undefined, 4, response)).toBeUndefined();
  expect(saved.revision).toBe(4);
});

it("renameSet sends PUT and expectedRevision and returns the server set", async () => {
  const transport = vi.fn<typeof fetch>(async (input) => {
    const request = input as Request;
    expect(request.method).toBe("PUT"); expect(new URL(request.url).pathname).toBe("/api/v1/sets/set-1/name");
    expect(await request.json()).toEqual({ name: "New", expectedRevision: 4 });
    return new Response(JSON.stringify({ succeeded: true, data: { ...saved, name: "New", revision: 5 } }),
      { headers: { "Content-Type": "application/json" } });
  });
  const result = await createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport })
    .renameSet("set-1", { name: "New", expectedRevision: 4 });
  expect(result.name).toBe("New"); expect(result.revision).toBe(5); expect(transport).toHaveBeenCalledOnce();
});

it.each([400, 404, 409, 500])("preserves rename ProblemDetails %s without retry", async (status) => {
  const transport = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ detail: "Server message", code: "revision_conflict",
    errors: { name: ["Invalid name"] }, traceId: "rename-trace" }), { status, headers: { "Content-Type": "application/json" } }));
  await expect(createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport })
    .renameSet("set-1", { name: "New", expectedRevision: 4 })).rejects.toMatchObject({
      status, message: "Server message", fields: { name: ["Invalid name"] }, traceId: "rename-trace", name: "ApiError",
    } satisfies Partial<ApiError>);
  expect(transport).toHaveBeenCalledOnce();
});
