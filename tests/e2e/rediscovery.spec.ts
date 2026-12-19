import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { applied, baseline, defaultMember, features, notApplied, rediscoveryApi, setId, storedSet, to, track } from "./rediscovery-fixtures";

const switchFor = (page: Page) => page.getByRole("checkbox", { name: "Rediscover neglected tracks", exact: true });
const controls = (page: Page) => page.getByRole("region", { name: "Rediscovery", exact: true });
const kinds = (page: Page) => page.getByRole("group", { name: "Which tracks", exact: true });
const scopes = (page: Page) => page.getByRole("group", { name: "Saved sets used", exact: true });
const compare = (page: Page) => page.getByRole("button", { name: "Compare 3 journeys", exact: true });
const generate = (page: Page) => page.getByRole("button", { name: "Generate set", exact: true });
const regenerate = (page: Page) => page.getByRole("button", { name: "Regenerate unlocked", exact: true });
const options = (page: Page) => page.getByRole("region", { name: "Journey options", exact: true });
const card = (page: Page, name: string) => options(page).getByRole("article", { name, exact: true });
const days = (page: Page) => page.getByRole("textbox", { name: /^Not used recently after/ });
const recent = (page: Page) => page.getByRole("textbox", { name: /^Recently imported within/ });
const played = /\b(?:was|were|been|got|you)\s+(?:played|performed|listened)|listened to|performed live/i;
const disclaimer = "not a record that a track was played";
const bodyText = async (page: Page) => (await page.locator("body").innerText()).replace(disclaimer, "");
const stored = { categories: ["recentlyImported", "underused"] as ("recentlyImported" | "underused")[], scope: "approved" as const, forgottenDays: 45, recentImportDays: 9 };

test("capability not advertised: no control, no text and no request member", async ({ page }) => {
  const state = await rediscoveryApi(page, ["setJourneys", "setEligibility"]);
  await page.goto("/builder");
  await expect(generate(page)).toBeVisible();
  await expect(controls(page)).toHaveCount(0);
  await expect(page.getByText(/Rediscover/)).toHaveCount(0);
  await compare(page).click();
  await expect(card(page, "Best match")).toBeVisible();
  await generate(page).click();
  await expect(page).toHaveURL(`/builder/${setId}`);
  expect(to(state, "/api/v1/sets/journeys")[0]!.body).toEqual(baseline);
  expect(to(state, "/api/v1/sets/generate")[0]!.body).toEqual({ name: "Evening flow", requirements: baseline });
});

test("capability not advertised: a stored preference is neither shown nor sent, and is not an unsaved change", async ({ page }) => {
  const state = await rediscoveryApi(page, ["setJourneys"]);
  state.saved = storedSet(defaultMember, applied);
  await page.goto(`/builder/${setId}`);
  await expect(page.getByRole("heading", { name: "Evening flow", exact: true })).toBeVisible();
  await expect(controls(page)).toHaveCount(0);
  await regenerate(page).click();
  await expect.poll(() => to(state, `/api/v1/sets/${setId}/regenerate`).length).toBe(1);
  expect(to(state, `/api/v1/sets/${setId}/regenerate`)[0]!.body).toEqual({ expectedRevision: 1, requirements: baseline });
});

test("available but off by default: nothing extra is sent to journeys, generation or regeneration", async ({ page }) => {
  const state = await rediscoveryApi(page);
  await page.goto("/builder");
  await expect(controls(page)).toBeVisible();
  await expect(switchFor(page)).not.toBeChecked();
  await expect(kinds(page)).toHaveCount(0);
  await expect(scopes(page)).toHaveCount(0);
  await compare(page).click();
  await expect(card(page, "Best match")).toBeVisible();
  await generate(page).click();
  await expect(page).toHaveURL(`/builder/${setId}`);
  await regenerate(page).click();
  await expect.poll(() => state.requests.length).toBe(3);
  for (const request of state.requests) expect(Object.keys(request.requirements)).not.toContain("rediscovery");
  expect(state.requests.map((request) => request.requirements)).toEqual([baseline, baseline, baseline]);
});

test("turning it on starts with Not in any saved set and Not used recently, all saved sets, and sends exactly that", async ({ page }) => {
  const state = await rediscoveryApi(page);
  await page.goto("/builder");
  await switchFor(page).check();
  const group = kinds(page);
  await expect(group.getByRole("checkbox", { name: "Not in any saved set", exact: true })).toBeChecked();
  await expect(group.getByRole("checkbox", { name: "Not used recently", exact: true })).toBeChecked();
  await expect(group.getByRole("checkbox", { name: "Recently imported, not in a saved set", exact: true })).not.toBeChecked();
  await expect(group.getByRole("checkbox", { name: "In only one saved set", exact: true })).not.toBeChecked();
  await expect(scopes(page).getByRole("radio", { name: "All saved sets", exact: true })).toBeChecked();
  await expect(scopes(page).getByRole("radio", { name: "Approved sets only", exact: true })).not.toBeChecked();
  await expect(controls(page)).toContainText("not used recently after 90 days · recently imported within 30 days");
  await expect(controls(page)).toContainText("Generation may take longer when you have many saved sets.");
  await expect(controls(page)).toContainText("planned use, not a record that a track was played");
  await compare(page).click();
  await expect(card(page, "Best match")).toBeVisible();
  expect(to(state, "/api/v1/sets/journeys")[0]!.body).toEqual({ ...baseline, rediscovery: defaultMember });
});

test("every category, the scope and both thresholds reach the backend in contract order", async ({ page }) => {
  const state = await rediscoveryApi(page);
  await page.goto("/builder");
  await switchFor(page).check();
  await kinds(page).getByRole("checkbox", { name: "In only one saved set", exact: true }).check();
  await kinds(page).getByRole("checkbox", { name: "Recently imported, not in a saved set", exact: true }).check();
  await scopes(page).getByRole("radio", { name: "Approved sets only", exact: true }).check();
  await controls(page).getByText(/^Adjust thresholds/).click();
  await days(page).fill("120");
  await recent(page).fill("7");
  await expect(controls(page)).toContainText("not used recently after 120 days · recently imported within 7 days");
  await compare(page).click();
  await expect(card(page, "Best match")).toBeVisible();
  expect(to(state, "/api/v1/sets/journeys")[0]!.requirements.rediscovery)
    .toEqual({ categories: ["neverUsed", "recentlyImported", "forgotten", "underused"], scope: "approved", forgottenDays: 120, recentImportDays: 7 });
});

test("choosing no kind of track, or a bad day count, blocks every action with an accessible message", async ({ page }) => {
  const state = await rediscoveryApi(page);
  await page.goto("/builder");
  await switchFor(page).check();
  await kinds(page).getByRole("checkbox", { name: "Not in any saved set", exact: true }).uncheck();
  await kinds(page).getByRole("checkbox", { name: "Not used recently", exact: true }).uncheck();
  await expect(kinds(page).getByRole("alert")).toHaveText("Choose at least one kind of track.");
  await expect(kinds(page)).toHaveAccessibleDescription("Choose at least one kind of track.");
  await compare(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Fix the Rediscovery settings first." })).toBeVisible();
  await generate(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Fix the Rediscovery settings first." })).toBeVisible();
  await kinds(page).getByRole("checkbox", { name: "In only one saved set", exact: true }).check();
  await expect(kinds(page).getByRole("alert")).toHaveCount(0);
  await controls(page).getByText(/^Adjust thresholds/).click();
  for (const [value, message] of [["6", "Enter a whole number from 7 to 730."], ["731", "Enter a whole number from 7 to 730."], ["", "Enter a whole number from 7 to 730."],
    ["9.5", "Enter a whole number from 7 to 730."]] as const) {
    await days(page).fill(value);
    await expect(days(page)).toHaveAttribute("aria-invalid", "true");
    await expect(days(page)).toHaveAccessibleDescription(message);
    await expect(controls(page).getByRole("alert")).toHaveText(message);
  }
  await days(page).fill("90");
  await recent(page).fill("366");
  await expect(controls(page).getByRole("alert")).toHaveText("Enter a whole number from 1 to 365.");
  await expect(recent(page)).toBeVisible();
  await compare(page).click();
  expect(state.requests).toEqual([]);
  await recent(page).fill("365");
  await expect(controls(page).getByRole("alert")).toHaveCount(0);
  await compare(page).click();
  await expect(card(page, "Best match")).toBeVisible();
  expect(to(state, "/api/v1/sets/journeys")[0]!.requirements.rediscovery)
    .toEqual({ categories: ["underused"], scope: "eligible", forgottenDays: 90, recentImportDays: 365 });
});

test("journey cards show their own outcome, mark chosen tracks and go stale when a Rediscovery choice changes", async ({ page }) => {
  const state = await rediscoveryApi(page);
  await page.goto("/builder");
  await switchFor(page).check();
  await compare(page).click();
  await expect(card(page, "Best match")).toBeVisible();
  const best = card(page, "Best match"), opening = card(page, "Different opening"), path = card(page, "Different path");
  await expect(best).toContainText("Rediscovery applied");
  await expect(best).toContainText("2 tracks chosen from 12 tracks that matched.");
  await expect(best).toContainText("Set health 84; 86 without Rediscovery.");
  await expect(opening).toContainText("Rediscovery not applied");
  await expect(opening).toContainText("Rediscovery was not applied because musical quality would be reduced.");
  await expect(opening).toContainText("Your usual set flows better, so it was kept.");
  await expect(path).not.toContainText("Rediscovery");
  await best.getByText("Show 3 tracks", { exact: true }).click();
  await expect(best.getByRole("listitem")).toHaveText([
    "Artist 1 — Opening · 5:00 · Energy 1 · Rediscovery: Not in any saved set", "Artist 2 — Lift · 5:00 · Energy 5.5",
    "Artist 3 — Closing · 5:00 · Energy 10 · Rediscovery: Not used recently",
  ]);
  await expect(options(page)).toContainText("Saving recalculates with your current library and saved sets, so the result can differ from this preview.");
  await expect(options(page).getByRole("status")).toHaveCount(0);
  await kinds(page).getByRole("checkbox", { name: "Recently imported, not in a saved set", exact: true }).check();
  await expect(options(page).getByRole("status")).toHaveText("Requirements changed — compare again");
  await expect(best.getByRole("button", { name: "Save this journey", exact: true })).toBeDisabled();
  await compare(page).click();
  await expect(options(page).getByRole("status")).toHaveCount(0);
  await scopes(page).getByRole("radio", { name: "Approved sets only", exact: true }).check();
  await expect(options(page).getByRole("status")).toHaveText("Requirements changed — compare again");
  expect(to(state, "/api/v1/sets/journeys")).toHaveLength(2);
});

test("a journey comparison without any outcome shows no Rediscovery text and no recalculation note", async ({ page }) => {
  const state = await rediscoveryApi(page);
  for (const draft of state.drafts) { delete draft.rediscovery; draft.tracks = [track(1), track(2)]; }
  await page.goto("/builder");
  await compare(page).click();
  await expect(card(page, "Best match")).toBeVisible();
  await expect(options(page)).not.toContainText("Rediscovery");
  await expect(options(page)).not.toContainText("recalculates");
});

test("saving a compared journey sends the compared preference with the variant", async ({ page }) => {
  const state = await rediscoveryApi(page);
  await page.goto("/builder");
  await switchFor(page).check();
  await scopes(page).getByRole("radio", { name: "Approved sets only", exact: true }).check();
  await compare(page).click();
  await card(page, "Different opening").getByRole("button", { name: "Save this journey", exact: true }).click();
  await expect(page).toHaveURL(`/builder/${setId}`);
  expect(to(state, "/api/v1/sets/generate")[0]!.body)
    .toEqual({ name: "Evening flow", requirements: { ...baseline, rediscovery: { ...defaultMember, scope: "approved" } }, variant: "opening" });
});

test("synchronous generation sends the preference and explains the result: notice, counts, health and track categories", async ({ page }) => {
  const state = await rediscoveryApi(page);
  await page.goto("/builder");
  await switchFor(page).check();
  await generate(page).click();
  await expect(page).toHaveURL(`/builder/${setId}`);
  expect(to(state, "/api/v1/sets/generate")[0]!.body).toEqual({ name: "Evening flow", requirements: { ...baseline, rediscovery: defaultMember } });
  await expect(page.getByText("Rediscovery applied", { exact: true })).toBeVisible();
  await expect(page.getByText("Rediscovery was applied, based on your saved sets.", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("2 tracks chosen from 12 tracks that matched.", { exact: true })).toBeVisible();
  await expect(page.getByText("Set health 84; 86 without Rediscovery.", { exact: true })).toBeVisible();
  const rows = page.getByRole("table").getByRole("row");
  await expect(rows.filter({ hasText: "Opening" })).toContainText("Rediscovery: Not in any saved set");
  await expect(rows.filter({ hasText: "Closing" })).toContainText("Rediscovery: Not used recently");
  await expect(rows.filter({ hasText: "Lift" })).not.toContainText("Rediscovery:");
  expect(await bodyText(page)).not.toMatch(played);
  // The controls and the stored preference agree after the set loads.
  await expect(switchFor(page)).toBeChecked();
});

test("a job submits the preference as structured requirements", async ({ page }) => {
  const state = await rediscoveryApi(page, [...features, "setGenerationJobs"]);
  await page.goto("/builder");
  await switchFor(page).check();
  await kinds(page).getByRole("checkbox", { name: "In only one saved set", exact: true }).check();
  await generate(page).click();
  await expect(page.getByRole("heading", { name: "Generation job", exact: true })).toBeVisible();
  expect(to(state, "/api/v1/set-generation-jobs")[0]!.body)
    .toEqual({ name: "Evening flow", requirements: { ...baseline, rediscovery: { ...defaultMember, categories: ["neverUsed", "forgotten", "underused"] } } });
});

test("opening a saved set restores the controls, and regeneration keeps the preference until it is switched off", async ({ page }) => {
  const state = await rediscoveryApi(page);
  state.saved = storedSet(stored, applied);
  await page.goto(`/builder/${setId}`);
  await expect(page.getByRole("heading", { name: "Evening flow", exact: true })).toBeVisible();
  await expect(switchFor(page)).toBeChecked();
  await expect(kinds(page).getByRole("checkbox", { name: "Recently imported, not in a saved set", exact: true })).toBeChecked();
  await expect(kinds(page).getByRole("checkbox", { name: "In only one saved set", exact: true })).toBeChecked();
  await expect(kinds(page).getByRole("checkbox", { name: "Not in any saved set", exact: true })).not.toBeChecked();
  await expect(scopes(page).getByRole("radio", { name: "Approved sets only", exact: true })).toBeChecked();
  await expect(controls(page)).toContainText("not used recently after 45 days · recently imported within 9 days");
  await regenerate(page).click();
  await expect.poll(() => to(state, `/api/v1/sets/${setId}/regenerate`).length).toBe(1);
  expect(to(state, `/api/v1/sets/${setId}/regenerate`)[0]!.body).toEqual({ expectedRevision: 1, requirements: { ...baseline, rediscovery: stored } });
  await expect(regenerate(page)).toBeEnabled();
  await expect(switchFor(page)).toBeChecked();
  await switchFor(page).uncheck();
  await regenerate(page).click();
  await expect.poll(() => to(state, `/api/v1/sets/${setId}/regenerate`).length).toBe(2);
  expect(to(state, `/api/v1/sets/${setId}/regenerate`)[1]!.body).toEqual({ expectedRevision: 2, requirements: baseline });
});

test("regeneration with an invalid Rediscovery choice is disabled, not silently sent without it", async ({ page }) => {
  const state = await rediscoveryApi(page);
  state.saved = storedSet(defaultMember, applied);
  await page.goto(`/builder/${setId}`);
  await expect(regenerate(page)).toBeEnabled();
  await kinds(page).getByRole("checkbox", { name: "Not in any saved set", exact: true }).uncheck();
  await kinds(page).getByRole("checkbox", { name: "Not used recently", exact: true }).uncheck();
  await expect(regenerate(page)).toBeDisabled();
  await kinds(page).getByRole("checkbox", { name: "Not used recently", exact: true }).check();
  await expect(regenerate(page)).toBeEnabled();
  expect(state.requests).toEqual([]);
});

for (const [reason, message, hint] of [
  ["unreadableHistory", "Rediscovery was not applied: some saved sets could not be read.", "Some saved sets could not be read, so your usual set was used."],
  ["noMatchingTracks", "Rediscovery was not applied: no eligible track matches the selected categories.", "No eligible track matched. Try other kinds of tracks or all saved sets."],
  ["constraintsPreventIt", "Rediscovery was not applied: it could not meet the set's constraints.", "Your constraints left no room for it. Loosen BPM, genre or locked tracks to allow it."],
  ["healthProtection", "Rediscovery was not applied because musical quality would be reduced.", "Your usual set flows better, so it was kept."],
] as const) {
  test(`not applied (${reason}): the backend message and one hint are shown and the set stays usable`, async ({ page }) => {
    const state = await rediscoveryApi(page);
    state.saved = storedSet(defaultMember, notApplied(reason, message), false);
    await page.goto(`/builder/${setId}`);
    await expect(page.getByRole("heading", { name: "Evening flow", exact: true })).toBeVisible();
    await expect(page.getByText("Rediscovery not applied", { exact: true })).toBeVisible();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(page.getByText(hint, { exact: true })).toBeVisible();
    await expect(page.getByText("Rediscovery applied", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("table").getByText(/Rediscovery:/)).toHaveCount(0);
    await expect(regenerate(page)).toBeEnabled();
    await expect(page.getByRole("button", { name: "Save changes", exact: true })).toBeDisabled();
    expect(await bodyText(page)).not.toMatch(played);
  });
}

test("a manually edited version keeps the preference but shows no invented outcome or categories", async ({ page }) => {
  const state = await rediscoveryApi(page);
  state.saved = storedSet(defaultMember, undefined, false);
  await page.goto(`/builder/${setId}`);
  await expect(page.getByRole("heading", { name: "Evening flow", exact: true })).toBeVisible();
  await expect(page.getByText("No Rediscovery explanation for this version.", { exact: true })).toBeVisible();
  await expect(page.getByText(/Rediscovery (not )?applied/)).toHaveCount(0);
  await expect(page.getByRole("table").getByText(/Rediscovery:/)).toHaveCount(0);
  await expect(switchFor(page)).toBeChecked();
});

test("a set generated without the preference shows nothing about Rediscovery", async ({ page }) => {
  const state = await rediscoveryApi(page);
  state.saved = { ...storedSet(defaultMember), requirements: baseline };
  await page.goto(`/builder/${setId}`);
  await expect(page.getByRole("heading", { name: "Evening flow", exact: true })).toBeVisible();
  await expect(switchFor(page)).not.toBeChecked();
  await expect(page.getByText("No Rediscovery explanation for this version.", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Rediscovery (not )?applied/)).toHaveCount(0);
});

test("a prompt preview that fills the form leaves the Rediscovery choice in place", async ({ page }) => {
  const state = await rediscoveryApi(page, [...features, "promptInterpretation"]);
  await page.route("**/api/v1/set-intents", (route) => route.fulfill({ json: { succeeded: true, data: { requirements: {
    durationSeconds: 3600, minBpm: 120, maxBpm: 130, genre: "House", mood: "Late", hasVocals: false, energyCurve: "wave", territory: "HU",
    mode: "planning", excludedTrackIds: [] }, assumptions: [], unresolved: [] } } }));
  await page.goto("/builder");
  await switchFor(page).check();
  await scopes(page).getByRole("radio", { name: "Approved sets only", exact: true }).check();
  await page.getByLabel("Describe your set").fill("A one hour house set");
  await page.getByRole("button", { name: "Preview prompt", exact: true }).click();
  await expect(page.getByLabel("Genre")).toHaveValue("House");
  await expect(switchFor(page)).toBeChecked();
  await expect(scopes(page).getByRole("radio", { name: "Approved sets only", exact: true })).toBeChecked();
  await compare(page).click();
  await expect(card(page, "Best match")).toBeVisible();
  expect(to(state, "/api/v1/sets/journeys")[0]!.requirements)
    .toEqual({ ...baseline, maxBpm: 130, genre: "House", mood: "Late", hasVocals: false, energyCurve: "wave", rediscovery: { ...defaultMember, scope: "approved" } });
});

test("the eligibility diagnosis never receives the Rediscovery member", async ({ page }) => {
  const state = await rediscoveryApi(page);
  state.noEligible = true;
  await page.goto("/builder");
  await switchFor(page).check();
  await generate(page).click();
  await expect(page.getByRole("region", { name: "Why no tracks matched", exact: true })).toBeVisible();
  expect(to(state, "/api/v1/sets/generate")[0]!.requirements.rediscovery).toEqual(defaultMember);
  expect(to(state, "/api/v1/sets/eligibility")).toHaveLength(1);
  expect(Object.keys(to(state, "/api/v1/sets/eligibility")[0]!.requirements)).not.toContain("rediscovery");
});

test("keyboard: the switch, kinds, scope and thresholds are reachable and operable, with real group names", async ({ page }) => {
  await rediscoveryApi(page);
  await page.goto("/builder");
  await switchFor(page).focus();
  await page.keyboard.press("Space");
  await expect(switchFor(page)).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(kinds(page).getByRole("checkbox", { name: "Not in any saved set", exact: true })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(kinds(page).getByRole("checkbox", { name: "Not in any saved set", exact: true })).not.toBeChecked();
  await page.keyboard.press("Space");
  await expect(kinds(page).getByRole("checkbox", { name: "Not in any saved set", exact: true })).toBeChecked();
  await expect(kinds(page).getByRole("checkbox")).toHaveCount(4);
  await expect(scopes(page).getByRole("radio")).toHaveCount(2);
  const summary = controls(page).getByText(/^Adjust thresholds/);
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(days(page)).toBeVisible();
  await days(page).focus();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("200");
  await expect(days(page)).toHaveValue("200");
});

test("360 px: the controls, an error and the outcome do not overflow horizontally", async ({ page }) => {
  const state = await rediscoveryApi(page);
  state.saved = storedSet(defaultMember, applied);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/builder/${setId}`);
  await expect(page.getByText("Rediscovery applied", { exact: true })).toBeVisible();
  await controls(page).getByText(/^Adjust thresholds/).click();
  await days(page).fill("5");
  await expect(controls(page).getByRole("alert")).toBeVisible();
  const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.client);
  for (const locator of [controls(page), page.locator(".rediscovery-outcome")]) {
    const box = (await locator.first().boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(361);
  }
});
