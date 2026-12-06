import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { DjSet, SetRequirements, components } from "@mixpilot/api-client";

type Journey = components["schemas"]["SetJourneyResponse"];
type Generate = components["schemas"]["GenerateSetRequest"];
const setId = "33333333-3333-4333-8333-333333333333";
const requirements: SetRequirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126, genre: null,
  mood: null, hasVocals: null, territory: "HU", energyCurve: "gradualBuild", mode: "planning", excludedTrackIds: [] };
const tracks = ["Opening", "Lift", "Closing"].map((title, index) => ({ trackId: `track-${index + 1}`,
  position: index + 1, artist: `Artist ${index + 1}`, title, durationSeconds: 300, energy: 1 + index * 4.5,
  bpm: 122, musicalKey: "8A", reasons: [], isLocked: false }));
const drafts: Journey[] = [
  { variant: "best", label: "Best match", description: "Closest match to your requirements.", tracks,
    durationSeconds: 900, healthScore: 88, healthGrade: "excellent", overlapWithBest: 1, notes: [], warnings: [] },
  { variant: "opening", label: "Different opening", description: "Starts with a different track.", tracks: [tracks[1]!, tracks[0]!, tracks[2]!],
    durationSeconds: 900, healthScore: 71, healthGrade: "good", overlapWithBest: 0.67,
    notes: ["Scores 17 points below Best match"], warnings: ["Duration below target."] },
  { variant: "path", label: "Different path", description: "Favors a different selection.", tracks: [tracks[2]!, tracks[1]!],
    durationSeconds: 600, healthScore: null, healthGrade: null, overlapWithBest: 0.5, notes: [], warnings: [] },
];
const optionsFor = (page: Page) => page.getByRole("region", { name: "Journey options", exact: true });
const compareFor = (page: Page) => page.getByRole("button", { name: "Compare 3 journeys", exact: true });
const cardFor = (page: Page, name: string) => optionsFor(page).getByRole("article", { name, exact: true });

async function mockApi(page: Page, features = ["setJourneys", "setEligibility", "setGenerationJobs"]) {
  const state = { drafts: drafts.map((draft) => ({ ...draft })), previews: [] as SetRequirements[],
    saves: [] as Generate[], diagnostics: [] as SetRequirements[], jobs: [] as Generate[],
    previewFailure: false, saveFailure: false,
    saved: { id: setId, name: "Chosen journey", revision: 1, version: 1, requirements, tracks, warnings: [] } as DjSet };
  await page.route("http://localhost:5290/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const ok = (data: unknown) => route.fulfill({ json: { succeeded: true, data } });
    const noTracks = () => route.fulfill({ status: 422, json: { code: "no_eligible_tracks", detail: "No eligible tracks." } });
    if (path.endsWith("/capabilities")) return ok({ enabledFeatures: features });
    if (path === "/api/v1/sets/journeys") {
      state.previews.push(request.postDataJSON());
      return state.previewFailure ? noTracks() : ok({ drafts: state.drafts });
    }
    if (path === "/api/v1/sets/generate") {
      const body: Generate = request.postDataJSON();
      state.saves.push(body);
      if (state.saveFailure) return noTracks();
      state.saved = { ...state.saved, name: body.name, requirements: body.requirements,
        tracks: state.drafts.find((draft) => draft.variant === (body.variant ?? "best"))?.tracks ?? [] };
      return ok(state.saved);
    }
    if (path === "/api/v1/set-generation-jobs") {
      state.jobs.push(request.postDataJSON());
      return ok({ id: "job-1", status: "queued", progress: 0 });
    }
    if (path === "/api/v1/jobs/job-1") return ok({ id: "job-1", status: "running", progress: 10 });
    if (path === "/api/v1/sets/eligibility") {
      state.diagnostics.push(request.postDataJSON());
      return ok({ libraryCount: 20, eligibleCount: 0, blockingFilter: "genre",
        steps: [{ filter: "genre", description: "Genre filter", remainingCount: 0 }] });
    }
    if (path.endsWith("/versions")) return ok([{ version: 1, status: "draft" }]);
    if (path === `/api/v1/sets/${setId}`) return ok(state.saved);
    return route.fulfill({ status: 404, json: { code: "not_found", detail: "Unknown fixture route." } });
  });
  return state;
}

async function compare(page: Page) {
  await compareFor(page).click();
  await expect(cardFor(page, "Best match")).toBeVisible();
}

test("journeys capability off hides comparison controls", async ({ page }) => {
  const state = await mockApi(page, ["setGenerationJobs"]);
  await page.goto("/builder");
  await expect(page.getByRole("button", { name: "Generate set", exact: true })).toBeVisible();
  await expect(compareFor(page)).toHaveCount(0);
  await expect(optionsFor(page)).toHaveCount(0);
  expect(state.previews).toEqual([]);
});

test("three journey cards show health, overlap, notes, warnings, energy and expandable tracks", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/builder");
  await compare(page);
  const options = optionsFor(page);
  await expect(options.getByRole("article")).toHaveCount(3);
  await expect(options.getByRole("heading", { level: 3 })).toHaveText(["Best match", "Different opening", "Different path"]);
  const best = cardFor(page, "Best match");
  await expect(best).toContainText("Closest match to your requirements.");
  await expect(best).toContainText("Set health 88 · Excellent");
  await expect(best).toContainText("3 tracks · 15:00");
  await expect(best.getByText(/^Shares /)).toHaveCount(0);
  await expect(best.getByRole("img", { name: "Energy 1, 5.5, 10", exact: true })).toBeVisible();
  await expect(best.locator("polyline")).toHaveAttribute("points", "4,44 100,24 196,4");
  await expect(best).toContainText("Opens with Artist 1 — Opening");
  await expect(best).toContainText("Closes with Artist 3 — Closing");
  const opening = cardFor(page, "Different opening");
  await expect(opening).toContainText("Set health 71 · Good");
  await expect(opening).toContainText("Shares 67% with Best match");
  await expect(opening.getByRole("listitem").filter({ hasText: "Scores 17 points below Best match" })).toBeVisible();
  await expect(opening.getByRole("listitem").filter({ hasText: "Duration below target." })).toBeVisible();
  await expect(cardFor(page, "Different path")).toContainText("Set health — · —");
  await best.getByText("Show 3 tracks", { exact: true }).click();
  await expect(best.getByRole("listitem")).toHaveText([
    "Artist 1 — Opening · 5:00 · Energy 1", "Artist 2 — Lift · 5:00 · Energy 5.5", "Artist 3 — Closing · 5:00 · Energy 10",
  ]);
  expect(state.previews).toEqual([requirements]);
  expect(state.saves).toEqual([]);
  expect(state.jobs).toEqual([]);
});

test("duplicate journeys are hidden with a count while distinct small-library notes remain", async ({ page }) => {
  const state = await mockApi(page);
  state.drafts[1]!.notes = ["Same as Best match"];
  state.drafts[2]!.notes = ["Shares 70% of its tracks with Best match (small library)"];
  await page.goto("/builder");
  await compare(page);
  await expect(optionsFor(page).getByRole("article")).toHaveCount(2);
  await expect(cardFor(page, "Different opening")).toHaveCount(0);
  await expect(optionsFor(page).getByText("1 duplicate journey hidden", { exact: true })).toBeVisible();
  await expect(cardFor(page, "Different path")).toContainText("Shares 70% of its tracks with Best match (small library)");
  state.drafts[2]!.notes = ["Same as Best match"];
  await compare(page);
  await expect(optionsFor(page).getByRole("article")).toHaveCount(1);
  await expect(optionsFor(page).getByText("2 duplicate journeys hidden", { exact: true })).toBeVisible();
});

test("save a previewed variant synchronously with jobs enabled and the current set name", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/builder");
  await page.getByRole("textbox", { name: "Genre", exact: true }).fill(" House ");
  await expect(page.getByRole("textbox", { name: "Genre", exact: true })).toHaveValue(" House ");
  await compare(page);
  await expect(optionsFor(page).getByRole("status")).toHaveCount(0);
  await page.getByRole("textbox", { name: "Set name", exact: true }).fill("Chosen journey");
  await expect(page.getByRole("textbox", { name: "Set name", exact: true })).toHaveValue("Chosen journey");
  await expect(cardFor(page, "Different opening").getByRole("button", { name: "Save this journey", exact: true })).toBeEnabled();
  await cardFor(page, "Different opening").getByRole("button", { name: "Save this journey", exact: true }).click();
  await expect(page).toHaveURL(`/builder/${setId}`);
  await expect(page.getByRole("heading", { name: "Chosen journey", exact: true })).toBeVisible();
  expect(state.saves).toEqual([{ name: "Chosen journey", requirements: { ...requirements, genre: "House" }, variant: "opening" }]);
  expect(state.jobs).toEqual([]);
  await expect(optionsFor(page)).toHaveCount(0);
});

test("editing requirements disables saving until a new successful comparison", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/builder");
  await compare(page);
  await page.getByRole("spinbutton", { name: "Minimum BPM", exact: true }).fill("121");
  await expect(optionsFor(page).getByRole("status")).toHaveText("Requirements changed — compare again");
  for (const name of ["Best match", "Different opening", "Different path"])
    await expect(cardFor(page, name).getByRole("button", { name: "Save this journey", exact: true })).toBeDisabled();
  await compare(page);
  await expect(optionsFor(page).getByRole("status")).toHaveCount(0);
  await expect(cardFor(page, "Best match").getByRole("button", { name: "Save this journey", exact: true })).toBeEnabled();
  expect(state.previews).toEqual([requirements, { ...requirements, minBpm: 121 }]);
});

for (const phase of ["preview", "save"] as const) {
  test(`journey ${phase} 422 shows eligibility for submitted requirements even with jobs enabled`, async ({ page }) => {
    const state = await mockApi(page);
    await page.goto("/builder");
    await compare(page);
    state.previewFailure = phase === "preview";
    state.saveFailure = phase === "save";
    if (phase === "preview") {
      await page.getByRole("textbox", { name: "Genre", exact: true }).fill("Deep");
      await expect(optionsFor(page).getByRole("status")).toBeVisible();
      await compareFor(page).click();
    } else await cardFor(page, "Different opening").getByRole("button", { name: "Save this journey", exact: true }).click();
    const eligibility = page.getByRole("region", { name: "Why no tracks matched", exact: true });
    await expect(eligibility).toContainText("Genre filter: 0");
    await expect(page.getByRole("alert")).toContainText("No eligible tracks.");
    expect(state.diagnostics).toEqual([{ ...requirements, genre: phase === "preview" ? "Deep" : null }]);
    if (phase === "preview") await expect(optionsFor(page)).toHaveCount(0);
    else await expect(cardFor(page, "Different opening").getByRole("button", { name: "Save this journey", exact: true })).toBeEnabled();
  });
}

test("invalid BPM requirements block preview with the same validation message as generation", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/builder");
  await page.getByRole("spinbutton", { name: "Minimum BPM", exact: true }).fill("130");
  await expect(page.getByRole("spinbutton", { name: "Minimum BPM", exact: true })).toHaveValue("130");
  await compareFor(page).click();
  await expect(page.getByRole("alert")).toHaveText("Maximum BPM must be at least the minimum.");
  expect(state.previews).toEqual([]);
  await expect(optionsFor(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Maximum BPM must be at least the minimum.");
  expect(state.jobs).toEqual([]);
});

test("pending preview disables generation and compares against requirements captured before field edits", async ({ page }) => {
  const state = await mockApi(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/v1/sets/journeys", async (route) => { await pending; await route.fallback(); });
  await page.goto("/builder");
  await compareFor(page).click();
  try {
    await expect(page.getByRole("button", { name: "Comparing…", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Generate set", exact: true })).toBeDisabled();
    await page.getByRole("textbox", { name: "Mood", exact: true }).fill("Deep");
    await expect(page.getByRole("textbox", { name: "Mood", exact: true })).toHaveValue("Deep");
  } finally { release(); }
  await expect(optionsFor(page).getByRole("status")).toHaveText("Requirements changed — compare again");
  expect(state.previews).toEqual([requirements]);
});

test("saving disables every journey save and comparison while marking only the chosen card", async ({ page }) => {
  const state = await mockApi(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/v1/sets/generate", async (route) => { await pending; await route.fallback(); });
  await page.goto("/builder");
  await compare(page);
  await cardFor(page, "Different path").getByRole("button", { name: "Save this journey", exact: true }).click();
  try {
    await expect(cardFor(page, "Different path").getByRole("button", { name: "Saving…", exact: true })).toBeDisabled();
    for (const name of ["Best match", "Different opening"])
      await expect(cardFor(page, name).getByRole("button", { name: "Save this journey", exact: true })).toBeDisabled();
    await expect(compareFor(page)).toBeDisabled();
    await expect(page.getByRole("button", { name: "Building your set…", exact: true })).toBeDisabled();
  } finally { release(); }
  await expect(page).toHaveURL(`/builder/${setId}`);
  expect(state.saves[0]?.variant).toBe("path");
});

test("main generation clears comparison and active jobs disable new comparisons", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/builder");
  await compare(page);
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(optionsFor(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Cancel job", exact: true })).toBeVisible();
  await expect(compareFor(page)).toBeDisabled();
  expect(state.jobs).toEqual([{ name: "Evening flow", requirements }]);
  expect(state.saves).toEqual([]);
});
