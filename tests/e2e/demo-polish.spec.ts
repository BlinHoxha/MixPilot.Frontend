import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const track = {
  id: "11111111-1111-4111-8111-111111111111", revision: 3,
  title: "Lost in Motion", artist: "KLTR", version: "Extended", durationSeconds: 438,
  bpm: 122, musicalKey: "8A", energy: 6 as number | null, genre: "House", mood: "Late", hasVocals: false,
  album: "Night Drive", label: "After Dark", releaseDate: "2024-03-15", subgenre: "Deep House", tags: ["Warm up"],
};
const second = { ...track, id: "22222222-2222-4222-8222-222222222222", title: "Midnight Call" };
const setId = "33333333-3333-4333-8333-333333333333";
const builderUrl = `/builder/${setId}`;
const requirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126,
  genre: null, mood: null, hasVocals: null, territory: "HU", energyCurve: "gradualBuild", mode: "planning", excludedTrackIds: [] };
const saved = { id: setId, revision: 4, version: 1, name: "Evening flow", requirements,
  tracks: [track, second].map((value, index) => ({ ...value, trackId: value.id, position: index + 1,
    isLocked: false, compatibility: 0.9, reasons: [] })), warnings: [] };
const paged = (items: unknown[]) => ({ items, pageNumber: 1, pageSize: 20, totalCount: items.length, totalPages: 1 });
const features = ["personalLibrary", "setDeletion", "setEligibility", "setAlternatives", "promptInterpretation"];

async function mockApi(page: Page, enabledFeatures = features) {
  const state = { tracks: [{ ...track }, { ...second }], deleted: false, deletes: [] as number[],
    updates: [] as Record<string, unknown>[], imports: 0 };
  await page.route("http://localhost:5290/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const ok = (data: unknown) => route.fulfill({ json: { succeeded: true, data } });
    if (path.endsWith("/capabilities")) return ok({ enabledFeatures });
    if (path === "/api/v1/tracks") return ok(paged(state.tracks.filter((value) =>
      url.searchParams.get("Missing") !== "energy" || value.energy == null)));
    if (path.startsWith("/api/v1/tracks/")) {
      const value = state.tracks.find((item) => path.endsWith(item.id))!;
      if (request.method() === "PUT") {
        const body = request.postDataJSON();
        state.updates.push(body);
        Object.assign(value, body, { revision: value.revision + 1 });
      }
      return ok(value);
    }
    if (path === "/api/v1/imports/csv") {
      state.imports++;
      return ok({ createdCount: 1, skippedDuplicateCount: 0 });
    }
    if (path === "/api/v1/sets") return ok(paged(state.deleted ? [] : [saved]));
    if (path.endsWith("/versions")) return ok([{ version: 1, status: "draft" }]);
    if (path.endsWith("/tracks") && request.method() === "PUT")
      return ok({ ...saved, revision: 5, version: 2 });
    if (path === `/api/v1/sets/${setId}`) {
      if (request.method() === "DELETE") {
        state.deletes.push(Number(url.searchParams.get("expectedRevision")));
        state.deleted = true;
        return route.fulfill({ status: 204 });
      }
      return ok(saved);
    }
    return route.fulfill({ status: 404, json: { code: "not_found", detail: "Not found" } });
  });
  return state;
}

test("quick energy saves base fields, preserves metadata, disables during save and shows Saved", async ({ page }) => {
  const state = await mockApi(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**/api/v1/tracks/${track.id}`, async (route) => {
    if (route.request().method() === "PUT") await pending;
    await route.fallback();
  });
  await page.goto("/library");
  const picker = page.getByRole("combobox", { name: `Set energy for ${track.title}`, exact: true });
  await expect(picker).toHaveValue("6");
  await picker.selectOption("8");
  try { await expect(picker).toBeDisabled(); } finally { release(); }
  const row = page.getByRole("row").filter({ has: picker });
  await expect(row.getByRole("status")).toHaveText("Saved");
  await expect(picker).toHaveValue("8");
  await expect(picker).toBeEnabled();
  expect(state.updates).toEqual([{ title: track.title, artist: track.artist, version: track.version,
    durationSeconds: track.durationSeconds, bpm: track.bpm, musicalKey: track.musicalKey, energy: 8,
    genre: track.genre, mood: track.mood, hasVocals: false, expectedRevision: 3 }]);
  await page.getByRole("button", { name: new RegExp(track.title) }).click();
  const detail = page.getByRole("dialog", { name: "Track details", exact: true });
  await expect(detail).toContainText("Night Drive · After Dark · 2024-03-15");
  await expect(detail.getByRole("button", { name: "Filter by tag Warm up", exact: true })).toBeVisible();
});

test("quick energy removes a completed row from Missing energy and supports unknown energy", async ({ page }) => {
  const state = await mockApi(page);
  state.tracks[0]!.energy = null;
  await page.goto("/library");
  await page.getByLabel("Missing metadata filter", { exact: true }).selectOption("energy");
  await expect(page.getByRole("row")).toHaveCount(2);
  const picker = page.getByLabel(`Set energy for ${track.title}`, { exact: true });
  await expect(picker).toHaveValue("");
  await picker.selectOption("7");
  await expect(picker).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "No matching tracks", exact: true })).toBeVisible();
  await page.getByLabel("Missing metadata filter", { exact: true }).selectOption("");
  await expect(picker).toHaveValue("7");
  await picker.selectOption("");
  await expect(picker).toBeEnabled();
  await expect(picker).toHaveValue("");
  expect(state.updates.map((value) => value.energy)).toEqual([7, null]);
});

test("quick energy explains a 409, refreshes the row and retries only with the fresh revision", async ({ page }) => {
  const state = await mockApi(page);
  let conflicts = 0;
  await page.route(`**/api/v1/tracks/${track.id}`, async (route) => {
    if (route.request().method() === "PUT" && conflicts++ === 0) {
      state.tracks[0]!.energy = 9;
      state.tracks[0]!.revision = 4;
      return route.fulfill({ status: 409, json: { code: "revision_conflict", detail: "The track changed." } });
    }
    await route.fallback();
  });
  await page.goto("/library");
  const picker = page.getByLabel(`Set energy for ${track.title}`, { exact: true });
  await picker.selectOption("8");
  await expect(page.getByRole("alert")).toContainText("Reload the latest data before trying again.");
  await expect(picker).toHaveValue("9");
  await expect(picker).toBeEnabled();
  expect(conflicts).toBe(1);
  await picker.selectOption("8");
  await expect(page.getByRole("row").filter({ has: picker }).getByRole("status")).toHaveText("Saved");
  expect(state.updates[0]).toMatchObject({ energy: 8, expectedRevision: 4 });
});

for (const filter of ["genre", "mood", "vocals"] as const) {
  test(`eligibility explains a synchronous failure and Clear ${filter} resets the field before retry`, async ({ page }) => {
    await mockApi(page);
    const submissions: Record<string, unknown>[] = [];
    const diagnostics: Record<string, unknown>[] = [];
    await page.route("**/api/v1/sets/generate", (route) => {
      submissions.push(route.request().postDataJSON().requirements);
      return route.fulfill({ status: 422, json: { code: "no_eligible_tracks", detail: "No eligible tracks." } });
    });
    const description = filter === "vocals" ? "Instrumental" : `${filter === "genre" ? "Genre" : "Mood"} 'Deep'`;
    await page.route("**/api/v1/sets/eligibility", (route) => {
      diagnostics.push(route.request().postDataJSON());
      return route.fulfill({ json: { succeeded: true, data: { libraryCount: 20, eligibleCount: 0, blockingFilter: filter,
        steps: [{ filter: "metadata", description: "Known metadata", remainingCount: 20 },
          { filter, description, remainingCount: 0 }] } } });
    });
    await page.goto("/builder");
    const field = filter === "vocals"
      ? page.getByRole("combobox", { name: "Vocals", exact: true })
      : page.getByLabel(filter === "genre" ? "Genre" : "Mood", { exact: true });
    if (filter === "vocals") await field.selectOption("false");
    else await field.fill("Deep");
    await page.getByRole("button", { name: "Generate set", exact: true }).click();
    const panel = page.getByRole("region", { name: "Why no tracks matched", exact: true });
    await expect(panel).toContainText("Library: 20 tracks · Eligible: 0");
    await expect(panel.getByRole("listitem").filter({ hasText: `${description}: 0` })).toHaveClass("blocking-step");
    expect(diagnostics[0]).toEqual(submissions[0]);
    await panel.getByRole("button", { name: `Clear ${filter}`, exact: true }).click();
    await expect(field).toHaveValue("");
    await page.getByRole("button", { name: "Generate set", exact: true }).click();
    await expect(panel.getByRole("button", { name: `Clear ${filter}`, exact: true })).toBeVisible();
    await expect.poll(() => submissions.length).toBe(2);
    expect(submissions[1]![filter === "vocals" ? "hasVocals" : filter]).toBeNull();
  });
}

test("eligibility uses submitted job requirements even when the form is edited while running", async ({ page }) => {
  await mockApi(page, ["setEligibility", "setGenerationJobs"]);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  let checked: unknown;
  await page.route("**/api/v1/set-generation-jobs", (route) => route.fulfill({ status: 202, json: {
    succeeded: true, data: { id: "job-failed", status: "queued" },
  } }));
  await page.route("**/api/v1/jobs/job-failed", async (route) => {
    await pending;
    await route.fulfill({ json: { succeeded: true, data: { id: "job-failed", status: "failed", errorCode: "no_eligible_tracks" } } });
  });
  await page.route("**/api/v1/sets/eligibility", (route) => {
    checked = route.request().postDataJSON();
    return route.fulfill({ json: { succeeded: true, data: { libraryCount: 20, eligibleCount: 0, blockingFilter: "mood",
      steps: [{ filter: "mood", description: "Mood 'Deep'", remainingCount: 0 }] } } });
  });
  await page.goto("/builder");
  await page.getByLabel("Mood", { exact: true }).fill("Deep");
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  try {
    await expect(page.getByRole("button", { name: "Building your set…", exact: true })).toBeDisabled();
    await page.getByLabel("Mood", { exact: true }).fill("Late");
  } finally { release(); }
  const panel = page.getByRole("region", { name: "Why no tracks matched", exact: true });
  await expect(panel).toContainText("Mood 'Deep': 0");
  expect(checked).toMatchObject({ mood: "Deep" });
  await panel.getByRole("button", { name: "Clear mood", exact: true }).click();
  await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("");
});

test("eligibility is capability gated and unrelated generation failures do not request diagnostics", async ({ page }) => {
  await mockApi(page, []);
  let checks = 0;
  let code = "no_eligible_tracks";
  await page.route("**/api/v1/sets/eligibility", (route) => { checks++; return route.abort(); });
  await page.route("**/api/v1/sets/generate", (route) => route.fulfill({ status: 422, json: { code, detail: "Generation failed." } }));
  await page.goto("/builder");
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Generation failed.");
  await expect(page.getByRole("region", { name: "Why no tracks matched", exact: true })).toHaveCount(0);
  expect(checks).toBe(0);
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["setEligibility"] },
  } }));
  code = "track_ineligible";
  await page.reload();
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Generation failed.");
  await expect(page.getByRole("region", { name: "Why no tracks matched", exact: true })).toHaveCount(0);
  expect(checks).toBe(0);
});

for (const kind of ["better", "none-higher", "empty", "absent"] as const) {
  test(`suggestion baseline handles ${kind} alternatives`, async ({ page }) => {
    await mockApi(page);
    const current = { ...saved.tracks[0], score: 0.89, transition: 0.8, energyFit: 0.9, durationFit: 1 };
    await page.route(`**/api/v1/sets/${setId}/positions/1/alternatives?*`, (route) => route.fulfill({ json: {
      succeeded: true, data: { setId, position: 1, version: 1, currentTrackId: track.id,
        ...(kind === "absent" ? {} : { current }),
        items: kind === "empty" ? [] : [
          { ...current, trackId: "replacement-1", title: "New horizon", score: kind === "better" ? 0.923 : 0.87 },
          { ...current, trackId: "replacement-2", title: "Equal fit", score: 0.89 },
        ],
      },
    } }));
    await page.goto(builderUrl);
    await page.getByRole("button", { name: `Suggest alternatives for ${track.title}`, exact: true }).click();
    const panel = page.getByRole("region", { name: "Suggested alternatives", exact: true });
    if (kind === "absent") {
      await expect(panel.getByRole("heading", { name: "KLTR — New horizon", exact: true })).toBeVisible();
      await expect(panel.getByText(/^Current:/)).toHaveCount(0);
      await expect(panel.getByText(/percentage points vs current/)).toHaveCount(0);
    } else {
      await expect(panel.getByRole("heading", { name: "Current: KLTR — Lost in Motion · 89%", exact: true })).toBeVisible();
      const baseline = panel.locator(".current-alternative");
      await expect(baseline.getByText("80%", { exact: true })).toBeVisible();
      await expect(baseline.getByText("90%", { exact: true })).toBeVisible();
      await expect(baseline.getByText("100%", { exact: true })).toBeVisible();
      const note = panel.getByText("None of these scores higher than the current track.", { exact: true });
      if (kind === "better") await expect(note).toHaveCount(0);
      else await expect(note).toBeVisible();
      if (kind === "empty") await expect(panel).toContainText("No eligible alternatives");
      else await expect(panel.getByText(kind === "better" ? "+3 percentage points vs current" : "−2 percentage points vs current", { exact: true })).toBeVisible();
    }
  });
}

for (const view of ["builder", "saved"] as const) {
  test(`delete set from ${view} confirms its name, sends a revision and refreshes the saved list`, async ({ page }) => {
    const state = await mockApi(page);
    await page.goto(view === "builder" ? builderUrl : "/sets");
    const remove = page.getByRole("button", { name: "Delete set", exact: true });
    await expect(remove).toBeEnabled();
    page.once("dialog", async (dialog) => { expect(dialog.message()).toContain("Evening flow"); await dialog.dismiss(); });
    await remove.click();
    await expect(remove).toBeEnabled();
    expect(state.deletes).toEqual([]);
    page.once("dialog", async (dialog) => { expect(dialog.message()).toContain("all its saved versions"); await dialog.accept(); });
    await remove.click();
    await expect(page).toHaveURL(/\/sets$/);
    await expect(page.getByRole("heading", { name: "Your first set is waiting", exact: true })).toBeVisible();
    expect(state.deletes).toEqual([4]);
  });

  test(`delete set in ${view} explains a 409 and reloads the revision before retry`, async ({ page }) => {
    const state = await mockApi(page);
    let attempts = 0;
    const revisions: number[] = [];
    await page.route(`**/api/v1/sets/${setId}**`, async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname !== `/api/v1/sets/${setId}`) return route.fallback();
      if (request.method() === "DELETE") {
        revisions.push(Number(url.searchParams.get("expectedRevision")));
        if (attempts++ === 0) return route.fulfill({ status: 409, json: { code: "revision_conflict", detail: "The set changed." } });
        state.deleted = true;
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({ json: { succeeded: true, data: { ...saved, revision: attempts ? 5 : 4 } } });
    });
    await page.route("**/api/v1/sets?*", (route) => route.fulfill({ json: { succeeded: true,
      data: paged(state.deleted ? [] : [{ ...saved, revision: attempts ? 5 : 4 }]),
    } }));
    await page.goto(view === "builder" ? builderUrl : "/sets");
    page.on("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete set", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Reload the latest data before trying again.");
    expect(attempts).toBe(1);
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    if (view === "builder") await expect(page.getByRole("alert")).toHaveCount(0);
    else await expect(page.getByText("Revision 5", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Delete set", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Your first set is waiting", exact: true })).toBeVisible();
    expect(revisions).toEqual([4, 5]);
  });
}

test("set deletion is hidden in both views without the capability", async ({ page }) => {
  const state = await mockApi(page, []);
  await page.goto(builderUrl);
  await expect(page.getByRole("button", { name: "Approve this version", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete set", exact: true })).toHaveCount(0);
  await page.goto("/sets");
  await expect(page.getByRole("heading", { name: "Evening flow", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete set", exact: true })).toHaveCount(0);
  expect(state.deletes).toEqual([]);
});

test("set deletion waits for unsaved edits and saving", async ({ page }) => {
  await mockApi(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**/api/v1/sets/${setId}/tracks`, async (route) => { await pending; await route.fallback(); });
  await page.goto(builderUrl);
  const remove = page.getByRole("button", { name: "Delete set", exact: true });
  await expect(remove).toBeEnabled();
  await page.getByRole("button", { name: `Lock ${track.title}`, exact: true }).click();
  await expect(remove).toBeDisabled();
  await page.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(remove).toBeEnabled();
  await page.getByRole("button", { name: `Lock ${track.title}`, exact: true }).click();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  try {
    await expect(page.getByRole("button", { name: "Saving…", exact: true })).toBeVisible();
    await expect(remove).toBeDisabled();
  } finally { release(); }
  await expect(remove).toBeEnabled();
});

for (const outcome of ["success", "error"] as const) {
  test(`prompt progress shows elapsed seconds and clears after ${outcome}`, async ({ page }) => {
    await page.clock.install();
    await mockApi(page);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/api/v1/set-intents", async (route) => {
      await pending;
      await route.fulfill(outcome === "success" ? { json: { succeeded: true, data: { requirements, assumptions: [] } } }
        : { status: 503, json: { code: "ai_provider_unavailable", detail: "Provider unavailable" } });
    });
    await page.goto("/builder");
    await page.getByLabel("Describe your set", { exact: true }).fill("One hour of house");
    await page.getByRole("button", { name: "Preview prompt", exact: true }).click();
    const panel = page.getByRole("region", { name: "Prompt preview", exact: true });
    try {
      await expect(panel.getByRole("button", { name: "Previewing…", exact: true })).toBeDisabled();
      await expect(panel.getByRole("status")).toHaveText("Interpreting your prompt with the local model… this can take up to a minute · 0s elapsed");
      await page.clock.runFor(3000);
      await expect(panel.getByRole("status")).toContainText("3s elapsed");
    } finally { release(); }
    await expect(panel.getByRole("button", { name: "Preview prompt", exact: true })).toBeEnabled();
    await expect(panel.getByText(/Interpreting your prompt with the local model/)).toHaveCount(0);
    if (outcome === "success") await expect(panel.getByRole("status")).toContainText("Preview filled the requirements");
    else await expect(panel.getByRole("alert")).toContainText("The AI provider is unavailable");
  });
}

test("CSV import becomes Done, prevents another import and starts fresh when reopened", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/library");
  await page.getByRole("button", { name: "Import CSV", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Import library metadata", exact: true });
  const choose = dialog.getByLabel("Choose CSV file", { exact: true });
  await choose.setInputFiles({ name: "library.csv", mimeType: "text/csv",
    buffer: Buffer.from("Artist,Title,DurationSeconds\nKLTR,Lost in Motion,438") });
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Import tracks", exact: true }).click();
  await expect(dialog.getByRole("status")).toHaveText("Imported 1 tracks. Skipped 0 duplicates.");
  await expect(choose).toBeDisabled();
  await expect(dialog.getByRole("checkbox")).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Import tracks", exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(state.imports).toBe(1);
  await page.getByRole("button", { name: "Import CSV", exact: true }).click();
  await expect(choose).toBeEnabled();
  await expect(choose).toHaveValue("");
  await expect(dialog.getByRole("checkbox")).not.toBeChecked();
  await expect(dialog.getByRole("button", { name: "Import tracks", exact: true })).toBeDisabled();
});
