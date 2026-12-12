import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { DjSet, EnergyProfile, SetRequirements } from "@mixpilot/api-client";

export const profileId = "11111111-1111-4111-8111-111111111111";
export const setId = "33333333-3333-4333-8333-333333333333";
export const peak = [{ at: 0, energy: 4 }, { at: 0.5, energy: 9 }, { at: 1, energy: 4 }];
export const baseline: SetRequirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126, genre: null,
  mood: null, hasVocals: null, territory: "HU", energyCurve: "gradualBuild", mode: "planning", excludedTrackIds: [] };
const track = { trackId: "track-1", title: "Opening", artist: "Artist", position: 1, energy: 4, bpm: 122, musicalKey: "8A", durationSeconds: 300, isLocked: false, reasons: [] };
export const source = (page: Page) => page.getByRole("combobox", { name: "Curve source", exact: true });
export const editor = (page: Page) => page.getByRole("region", { name: "Energy curve editor", exact: true });
export const manager = (page: Page) => page.getByRole("region", { name: "Saved energy profiles", exact: true });
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const point = (page: Page, index: number) => page.getByRole("slider", { name: `Point ${index}`, exact: true });

export async function curveApi(page: Page, features: string[] = []) {
  let releaseList: (() => void) | undefined;
  const state = {
    profiles: [{ id: profileId, name: "Club peak", revision: 1, points: peak, createdAt: "2026-12-09T10:00:00Z" },
      { id: "22222222-2222-4222-8222-222222222222", name: "Warm opening", revision: 1, points: [{ at: 0, energy: 2 }, { at: 1, energy: 5 }] }] as EnergyProfile[],
    listStatus: 200, getStatus: 200, writeStatus: "", nextWriteNetworkError: false, noEligible: false, holdList: false, pageNumbers: [] as number[],
    requests: [] as { path: string; body: Record<string, unknown>; requirements: SetRequirements }[],
    writes: [] as { method: string; path: string; body: Record<string, unknown> | null; revision: string | null; key: string | null }[],
    saved: { id: setId, name: "Evening flow", revision: 1, version: 1, requirements: baseline, tracks: [track], warnings: [] } as DjSet,
    releaseList: () => { state.holdList = false; releaseList?.(); },
  };
  await page.route("http://localhost:5290/api/v1/**", async (route) => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname, method = request.method();
    const ok = (data: unknown, status = 200) => route.fulfill({ status, json: { succeeded: true, data } });
    const problem = (status: number, code: string, detail: string) => route.fulfill({ status, json: { code, detail } });
    if (path.endsWith("/capabilities")) return ok({ enabledFeatures: ["customEnergyCurves", "energyProfiles", "setJourneys", "setEligibility", ...features] });
    if (path.endsWith("/energy-curves/presets")) return ok([
      { curve: "gradualBuild", label: "Progressive build", exact: true, points: [{ at: 0, energy: 3 }, { at: 1, energy: 9 }] },
      { curve: "peakAndCooldown", label: "Peak & cooldown", exact: true, points: [{ at: 0, energy: 3 }, { at: 0.7, energy: 9 }, { at: 1, energy: 4 }] },
      { curve: "highEnergy", label: "High energy", exact: true, points: [{ at: 0, energy: 8.5 }, { at: 1, energy: 8.5 }] },
      { curve: "warmUp", label: "Warm-up", exact: true, points: [{ at: 0, energy: 2 }, { at: 1, energy: 5 }] },
      { curve: "wave", label: "Wave", exact: false, points: Array.from({ length: 12 }, (_, i) => ({ at: Math.round(i / 11 * 100) / 100, energy: 5 })) },
    ]);
    if (path.startsWith("/api/v1/energy-profiles")) {
      const id = path.split("/")[4], current = state.profiles.find((profile) => profile.id === id);
      if (method === "GET") {
        if (!id) {
          state.pageNumbers.push(Number(url.searchParams.get("PageNumber")));
          if (state.holdList) await new Promise<void>((resolve) => { releaseList = resolve; });
          if (state.listStatus !== 200) return problem(state.listStatus, "unavailable", "Profiles unavailable.");
          return ok({ items: state.profiles, totalPages: 2, pageNumber: Number(url.searchParams.get("PageNumber")), totalCount: state.profiles.length });
        }
        if (state.getStatus !== 200 || !current) return problem(state.getStatus !== 200 ? state.getStatus : 404, "not_found", "Profile unavailable.");
        return ok(current);
      }
      const body = method === "DELETE" ? null : request.postDataJSON() as Record<string, unknown>;
      state.writes.push({ method, path, body, revision: url.searchParams.get("expectedRevision"), key: request.headers()["idempotency-key"] ?? null });
      if (state.nextWriteNetworkError) { state.nextWriteNetworkError = false; return route.abort("failed"); }
      if (state.writeStatus) return problem(state.writeStatus === "not_found" ? 404 : 409, state.writeStatus,
        state.writeStatus === "energy_profile_name_conflict" ? "An energy profile with this name already exists." : "The energy profile changed elsewhere.");
      if (id && !current) return problem(404, "not_found", "Profile unavailable.");
      if (method === "DELETE") { state.profiles = state.profiles.filter((profile) => profile.id !== id); return route.fulfill({ status: 204 }); }
      if (method === "PUT") {
        Object.assign(current!, body, { revision: current!.revision! + 1 }); return ok(current);
      }
      const created: EnergyProfile = { id: `44444444-4444-4444-8444-${String(state.profiles.length).padStart(12, "0")}`,
        name: body!.name as string, points: path.endsWith("duplicate") ? current!.points : body!.points as EnergyProfile["points"], revision: 1 };
      state.profiles.unshift(created); return ok(created, 201);
    }
    if (["/api/v1/sets/generate", "/api/v1/sets/journeys", "/api/v1/sets/eligibility", "/api/v1/set-generation-jobs", `/api/v1/sets/${setId}/regenerate`].includes(path)) {
      const body = request.postDataJSON() as Record<string, unknown>;
      const requirements = (body.requirements ?? body) as SetRequirements;
      state.requests.push({ path, body, requirements });
      expect(requirements.energyTargets != null && requirements.energyProfileId != null).toBe(false);
      if (requirements.energyProfileId && !state.profiles.some((profile) => profile.id === requirements.energyProfileId)) return problem(404, "not_found", "Profile unavailable.");
      if (path.endsWith("/eligibility")) return ok({ libraryCount: 1, eligibleCount: 0, blockingFilter: "genre", steps: [] });
      if (state.noEligible) return problem(422, "no_eligible_tracks", "No eligible tracks.");
      if (path.endsWith("/journeys")) return ok({ drafts: [{ variant: "best", label: "Best match", tracks: [track] }] });
      if (path.endsWith("set-generation-jobs")) return ok({ id: "job-1", status: "queued", progress: 0 });
      const { energyProfileId, ...resolved } = requirements;
      state.saved = { ...state.saved, name: (body.name as string | undefined) ?? state.saved.name,
        revision: state.saved.revision! + 1, requirements: energyProfileId ? { ...resolved, energyTargets: state.profiles.find((profile) => profile.id === energyProfileId)!.points } : requirements };
      return ok(state.saved);
    }
    if (path === "/api/v1/jobs/job-1") return ok({ id: "job-1", status: "running", progress: 10 });
    if (path === `/api/v1/sets/${setId}/tracks` && method === "PUT") {
      const body = request.postDataJSON() as { lockedTrackIds: string[] };
      state.saved = { ...state.saved, revision: state.saved.revision! + 1,
        tracks: state.saved.tracks?.map((value) => ({ ...value, isLocked: body.lockedTrackIds.includes(value.trackId!) })) };
      return ok(state.saved);
    }
    if (path === `/api/v1/sets/${setId}`) return ok(state.saved);
    if (path.endsWith("/versions")) return ok([{ version: 1, status: "draft" }]);
    return problem(404, "not_found", "Unknown fixture route.");
  });
  return state;
}

export async function custom(page: Page) {
  await source(page).selectOption("custom");
  await expect(button(page, "Start from preset")).toBeEnabled();
}
export async function loadPeak(page: Page) {
  await source(page).selectOption("profile");
  await manager(page).getByRole("button", { name: "Club peak", exact: true }).click();
  await expect(manager(page)).toContainText("Selected: Club peak · Revision 1");
  await expect(point(page, 2)).toHaveAttribute("aria-valuenow", "9");
}
