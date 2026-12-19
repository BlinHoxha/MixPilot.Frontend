import type { Page } from "@playwright/test";
import type { DjSet, SetRequirements, components } from "@mixpilot/api-client";

// Mocked API for the Rediscovery specs (MP-FE-017). Shapes follow the generated contract; nothing here is a real backend response.
type Outcome = components["schemas"]["RediscoveryResponse"];
type Member = components["schemas"]["RediscoveryRequest"];
type Journey = components["schemas"]["SetJourneyResponse"];
type Category = components["schemas"]["RediscoveryCategoryType"];

export const setId = "33333333-3333-4333-8333-333333333333";
export const baseline: SetRequirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126, genre: null,
  mood: null, hasVocals: null, territory: "HU", energyCurve: "gradualBuild", mode: "planning", excludedTrackIds: [] };
export const defaultMember: Member = { categories: ["neverUsed", "forgotten"], scope: "eligible", forgottenDays: 90, recentImportDays: 30 };
export const applied: Outcome = { status: "applied", basis: "savedSets", message: "Rediscovery was applied, based on your saved sets.",
  matchingEligibleTracks: 12, selectedTracks: 2, healthScore: 84, ordinaryHealthScore: 86 };
export const notApplied = (reason: NonNullable<Outcome["reason"]>, message: string): Outcome => ({ status: "notApplied", reason, basis: "savedSets",
  message, matchingEligibleTracks: 0, selectedTracks: 0, healthScore: 80, ordinaryHealthScore: 80 });

export const track = (index: number, category?: Category) => ({ trackId: `track-${index}`, position: index, artist: `Artist ${index}`,
  title: ["Opening", "Lift", "Closing"][index - 1] ?? `Track ${index}`, durationSeconds: 300, energy: 1 + (index - 1) * 4.5, bpm: 122,
  musicalKey: "8A", reasons: category ? ["Rediscovery: not in any saved set."] : [], isLocked: false, ...(category ? { rediscovery: category } : {}) });

export const features = ["setJourneys", "setEligibility", "rediscovery"];

export const to = (state: { requests: Request[] }, path: string) => state.requests.filter((request) => request.path === path);
export type Request = { path: string; method: string; body: Record<string, unknown>; requirements: SetRequirements };

export async function rediscoveryApi(page: Page, enabled: string[] = features) {
  const state = {
    requests: [] as Request[],
    noEligible: false,
    drafts: [
      { variant: "best", label: "Best match", description: "Closest match to your requirements.", tracks: [track(1, "neverUsed"), track(2), track(3, "forgotten")],
        durationSeconds: 900, healthScore: 88, healthGrade: "excellent", overlapWithBest: 1, notes: [], warnings: [], rediscovery: applied },
      { variant: "opening", label: "Different opening", description: "Starts with a different track.", tracks: [track(2), track(1), track(3)],
        durationSeconds: 900, healthScore: 71, healthGrade: "good", overlapWithBest: 0.67, notes: [], warnings: [],
        rediscovery: notApplied("healthProtection", "Rediscovery was not applied because musical quality would be reduced.") },
      { variant: "path", label: "Different path", description: "Favors a different selection.", tracks: [track(3), track(2)],
        durationSeconds: 600, healthScore: 70, healthGrade: "good", overlapWithBest: 0.5, notes: [], warnings: [] },
    ] as Journey[],
    // What the next generate, job result or regenerate returns.
    outcome: applied as Outcome | undefined,
    categories: ["neverUsed", undefined, "forgotten"] as (Category | undefined)[],
    saved: { id: setId, name: "Evening flow", revision: 1, version: 1, requirements: baseline,
      tracks: [track(1), track(2), track(3)], warnings: [] } as DjSet,
  };
  await page.route("http://localhost:5290/api/v1/**", async (route) => {
    const request = route.request(), path = new URL(request.url()).pathname, method = request.method();
    const ok = (data: unknown, status = 200) => route.fulfill({ status, json: { succeeded: true, data } });
    const problem = (status: number, code: string, detail: string) => route.fulfill({ status, json: { code, detail } });
    if (path.endsWith("/capabilities")) return ok({ enabledFeatures: enabled });
    const operations = ["/api/v1/sets/generate", "/api/v1/sets/journeys", "/api/v1/sets/eligibility", "/api/v1/set-generation-jobs", `/api/v1/sets/${setId}/regenerate`];
    if (operations.includes(path)) {
      const body = request.postDataJSON() as Record<string, unknown>;
      const requirements = (body.requirements ?? body) as SetRequirements;
      state.requests.push({ path, method, body, requirements });
      if (path.endsWith("/eligibility")) return ok({ libraryCount: 20, eligibleCount: 0, blockingFilter: "genre",
        steps: [{ filter: "genre", description: "Genre filter", remainingCount: 0 }] });
      if (state.noEligible) return problem(422, "no_eligible_tracks", "No eligible tracks.");
      if (path.endsWith("/journeys")) return ok({ drafts: state.drafts });
      if (path.endsWith("set-generation-jobs")) return ok({ id: "job-1", status: "queued", progress: 0 });
      state.saved = { ...state.saved, name: (body.name as string | undefined) ?? state.saved.name, revision: state.saved.revision! + 1, requirements,
        tracks: [1, 2, 3].map((index) => track(index, state.categories[index - 1])),
        ...(state.outcome ? { rediscovery: state.outcome } : {}) };
      return ok(state.saved);
    }
    if (path === "/api/v1/jobs/job-1") return ok({ id: "job-1", status: "running", progress: 10 });
    if (path === `/api/v1/sets/${setId}`) return ok(state.saved);
    if (path.endsWith("/versions")) return ok([{ version: 1, status: "draft" }]);
    return problem(404, "not_found", "Unknown fixture route.");
  });
  return state;
}

/** A stored set, as the backend returns it after a generation that used the preference. */
export const storedSet = (member: Member, outcome?: Outcome, withCategories = true): DjSet => ({ id: setId, name: "Evening flow", revision: 1, version: 1,
  requirements: { ...baseline, rediscovery: member }, warnings: [], ...(outcome ? { rediscovery: outcome } : {}),
  tracks: [track(1, withCategories ? "neverUsed" : undefined), track(2), track(3, withCategories ? "forgotten" : undefined)] });
