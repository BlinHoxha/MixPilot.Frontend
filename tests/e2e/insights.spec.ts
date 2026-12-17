import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expectFocusRing, paintedRingSides } from "./focus-ring";
import { incompleteIntegrity, library, mockInsightsApi, model, now, sets } from "./insights-fixtures";
import type { FixtureTrack, Mock, Options } from "./insights-fixtures";

// Deterministic time zone and clock for every test in this file; no sleeps and no raised timeouts.
test.use({ timezoneId: "Europe/Budapest", locale: "en-US" });

const nav = (page: Page) => page.getByRole("navigation", { name: "Main navigation" });
const tab = (page: Page, name: string) => page.getByRole("tab", { name });
const region = (page: Page, name: string | RegExp) => page.getByRole("region", typeof name === "string" ? { name, exact: true } : { name });

async function start(page: Page, options: Options = {}, time: Date = now): Promise<Mock> {
  await page.clock.setFixedTime(time);
  const mock = await mockInsightsApi(page, options);
  await page.goto("/insights");
  return mock;
}
async function overviewReady(page: Page) {
  await expect(page.getByRole("heading", { name: "Insights", level: 1 })).toBeVisible();
  await expect(region(page, "Tracks in your library")).toBeVisible();
}
async function openFilters(page: Page) {
  const details = page.locator("details.insight-controls");
  if (!(await details.evaluate((element: HTMLDetailsElement) => element.open))) await details.locator("summary").first().click();
}
async function openThresholds(page: Page) {
  await openFilters(page);
  const details = page.locator("details.insight-thresholds");
  if (!(await details.evaluate((element: HTMLDetailsElement) => element.open))) await details.locator("summary").click();
}
async function choose(page: Page, name: string) {
  await openFilters(page);
  await page.getByRole("radio", { name }).check();
}
const classificationCount = (page: Page, label: RegExp) =>
  page.getByRole("table", { name: "Library classification by saved-set history" }).getByRole("row", { name: label }).getByRole("cell").first();
const bulk = (count: number): FixtureTrack[] => Array.from({ length: count }, (_, index) => ({
  id: `b${String(index + 1).padStart(3, "0")}`, title: `Track ${String(index + 1).padStart(3, "0")}`, artist: `Artist ${index % 7}`,
  genre: index % 2 ? "House" : "Techno", subgenre: "", importedDaysAgo: index + 1,
}));
const bodyText = (page: Page) => page.evaluate(() => document.body.innerText);
const forbiddenWords = /\b(played|plays|performed|performance|listened|playback)\b/i;

test.describe("capability and navigation", () => {
  test("shows Insights beside, and separate from, the Analysis placeholder", async ({ page }) => {
    await start(page);
    await overviewReady(page);
    if (await nav(page).isVisible()) {
      await expect(nav(page).getByRole("link", { name: "Insights" })).toBeVisible();
      await expect(nav(page).getByRole("link", { name: /Analysis/ })).toBeVisible();
      await expect(nav(page).getByRole("link", { name: "Insights" })).toHaveAttribute("href", "/insights");
    }
    await expect(page.getByRole("link", { name: "Open My Library" })).toHaveAttribute("href", "/library");
    await expect(page.getByRole("link", { name: "Open Saved sets" })).toHaveAttribute("href", "/sets");
  });

  test("without the capability there is no nav item, a clear message and no insights request", async ({ page }) => {
    const mock = await start(page, { features: ["setHealth"] });
    await expect(page.getByText("Library insights are not available on this server.")).toBeVisible();
    await expect(nav(page).getByRole("link", { name: "Insights" })).toHaveCount(0);
    expect(mock.state.summary).toHaveLength(0);
    expect(mock.state.tracks).toHaveLength(0);
  });

  test("shows loading while capabilities load, then the page", async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const mock = await start(page, { capabilitiesDelay: gate });
    await expect(page.getByRole("status").filter({ hasText: "Loading your workspace" })).toBeVisible();
    expect(mock.state.summary).toHaveLength(0);
    release();
    await overviewReady(page);
  });

  test("a failed capability request shows fixed text with Retry and no backend text", async ({ page }) => {
    const mock = await start(page, { capabilitiesFailure: true });
    // The shared client retries server errors twice (1 s and 2 s); the alert appears after those documented retries.
    await expect(page.getByRole("alert")).toContainText("Library insights could not be loaded right now.", { timeout: 15_000 });
    expect(await bodyText(page)).not.toContain("capabilities exploded");
    mock.state.options.capabilitiesFailure = false;
    await page.getByRole("button", { name: "Retry" }).click();
    await overviewReady(page);
    expect(mock.state.summary).toHaveLength(1);
  });
});

test.describe("overview figures follow the backend model", () => {
  test("shows exact library, classification, ranking and activity figures from one summary request", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    expect(mock.state.summary).toHaveLength(1);
    expect(mock.state.tracks).toHaveLength(0);
    expect(mock.state.summary[0]).toEqual({ Scope: "eligible", ForgottenDays: "90", RecentImportDays: "30", Top: "5" });

    await expect(region(page, "Tracks in your library")).toContainText("7");
    const inSets = region(page, "Tracks in saved sets");
    await expect(inSets).toContainText("4 of 7 tracks (57.1%)");
    await expect(inSets.getByRole("meter")).toHaveAccessibleName("Library in saved sets: 4 of 7 tracks (57.1%)");
    await expect(region(page, "Saved sets")).toContainText("4 saved sets in total · 2 approved · 4 readable");
    await expect(region(page, "Track references not found in your library")).toContainText("1");
    await expect(region(page, "Track references not found in your library")).toContainText("Track references not found in your current library");

    await expect(classificationCount(page, /^Not in any saved set/)).toHaveText("3");
    await expect(classificationCount(page, /Recently imported/)).toHaveText("2");
    await expect(classificationCount(page, /Older/)).toHaveText("1");
    await expect(classificationCount(page, /Not used recently/)).toHaveText("1");
    await expect(classificationCount(page, /In a recent saved set/)).toHaveText("3");

    const most = page.locator(".insight-most-used li");
    await expect(most).toHaveCount(2);
    await expect(most.nth(0)).toContainText("Charlie");
    await expect(most.nth(0)).toContainText("3 saved sets, all time");
    await expect(most.nth(1)).toContainText("Alpha");

    const artists = region(page, "Top artists");
    await expect(artists.locator("li").nth(0)).toContainText("Aria Nova");
    await expect(artists.locator("li").nth(0)).toContainText("4 appearances · 3 saved sets · 2 tracks");
    await expect(artists.locator("li").nth(1)).toContainText("Kilo Beat");
    await expect(artists).toContainText("Unspecified: 1 appearance · 1 saved set · 1 track");
    await expect(region(page, "Top subgenres")).toContainText("Deep House");
    await expect(region(page, "Top genres").locator("li").nth(0)).toContainText("House");

    const activity = page.getByRole("table", { name: /Saved-set activity/ });
    await expect(activity.getByRole("row", { name: /Saved sets created/ }).getByRole("cell")).toHaveText(["4"]);
    await expect(activity.getByRole("row", { name: /Musical versions created/ }).getByRole("cell")).toHaveText(["7"]);
    await expect(activity.getByRole("row", { name: /Versions after the first/ }).getByRole("cell")).toHaveText(["3"]);
    await expect(activity.getByRole("row", { name: /First approvals recorded/ }).getByRole("cell")).toHaveText(["2"]);
    await expect(page.getByText("so this is not a complete approval history")).toBeVisible();
    await expect(page.getByText(/Calculated Dec 15, 2026/)).toBeVisible();
  });

  test("states the empty library and the no-saved-sets case without hiding tracks", async ({ page }) => {
    await start(page, { library: [], sets: [] });
    await expect(page.getByRole("heading", { name: "Your library is empty" })).toBeVisible();
    await page.unrouteAll({ behavior: "ignoreErrors" });
    const second = await mockInsightsApi(page, { sets: [] });
    await page.goto("/insights");
    await overviewReady(page);
    await expect(page.getByText("You have no saved sets yet.")).toBeVisible();
    await expect(classificationCount(page, /^Not in any saved set/)).toHaveText("7");
    await expect(classificationCount(page, /In a recent saved set/)).toHaveText("0");
    await tab(page, "Tracks").click();
    await expect(page.locator("tbody tr")).toHaveCount(7);
    await expect(page.locator("tbody tr").filter({ hasText: "Not in any saved set" })).toHaveCount(7);
    expect(second.state.summary).toHaveLength(1);
  });

  test("uses the exact wording for track references not found and Unspecified metadata, without claiming a cause", async ({ page }) => {
    await start(page);
    await overviewReady(page);
    const text = await bodyText(page);
    expect(text).toContain("Track references not found in your current library");
    expect(text).not.toMatch(/deleted|removed/i);
    expect(text).toContain("Unspecified");
  });
});

test.describe("all-time classification versus selected period", () => {
  test("the period adds in-period counts and never changes the classification", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    const before = await page.getByRole("table", { name: "Library classification by saved-set history" }).textContent();
    await choose(page, "Last 30 days");
    await expect(page.getByText("In the selected period: 3 tracks (42.9%)")).toBeVisible();
    expect(mock.state.summary).toHaveLength(2);
    expect(mock.state.summary[1]).toEqual({ Scope: "eligible", From: "2026-11-14T23:00:00.000Z", ForgottenDays: "90", RecentImportDays: "30", Top: "5" });
    await expect(page.getByRole("table", { name: "Library classification by saved-set history" })).toHaveText(before ?? "");
    await expect(page.getByText("it never changes these groups")).toBeVisible();
    await expect(page.getByText("Ranked by appearances in the selected period").or(page.getByText(/ranked by saved sets in the selected period/))).toBeVisible();
    const activity = page.getByRole("table", { name: /Saved-set activity/ });
    await expect(activity.getByRole("columnheader", { name: "Selected period" })).toBeVisible();
    await expect(activity.getByRole("row", { name: /Saved sets created/ }).getByRole("cell")).toHaveText(["4", "3"]);
  });

  test("a track last in a saved set 100 days ago stays 'not used recently', with zero in the period, never 'not in any saved set'", async ({ page }) => {
    await start(page);
    await overviewReady(page);
    await choose(page, "Last 30 days");
    await tab(page, "Tracks").click();
    const bravo = page.locator("tbody tr").filter({ hasText: "Bravo" });
    await expect(bravo).toContainText("Not in a saved set for over 90 days");
    await expect(bravo).not.toContainText("Not in any saved set");
    await expect(bravo.locator("td").nth(4)).toHaveText("1");
    await expect(bravo.locator("td").nth(5)).toHaveText("0");
    const alpha = page.locator("tbody tr").filter({ hasText: "Alpha" });
    await expect(alpha).toContainText("In a recent saved set");
  });

  test("approved-only scope and the thresholds may change classifications, and the screen says so", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    await choose(page, "Approved sets only");
    await expect(page.getByText("Approved sets only").first()).toBeVisible();
    expect(mock.state.summary.at(-1)).toMatchObject({ Scope: "approved" });
    await expect(classificationCount(page, /^Not in any saved set/)).toHaveText("4");
    await expect(classificationCount(page, /In a recent saved set/)).toHaveText("2");
    await expect(page.getByText("Activity is not limited to approved sets.")).toBeVisible();
    await expect(page.getByRole("table", { name: /Saved-set activity/ }).getByRole("row", { name: /Saved sets created/ }).getByRole("cell")).toHaveText(["4"]);

    await choose(page, "All saved sets");
    await openThresholds(page);
    await page.getByLabel(/Not used recently after/).fill("7");
    await page.getByRole("button", { name: "Apply thresholds" }).click();
    expect(mock.state.summary.at(-1)).toMatchObject({ Scope: "eligible", ForgottenDays: "7" });
    await expect(classificationCount(page, /Not used recently/)).toHaveText("2");
    await expect(classificationCount(page, /In a recent saved set/)).toHaveText("2");
    await expect(page.getByText("Not used recently: 7 days.")).toBeVisible();
  });

  test("rejects thresholds outside the backend ranges before any request", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    await openThresholds(page);
    const forgotten = page.getByLabel(/Not used recently after/);
    const recent = page.getByLabel(/Recently imported within/);
    for (const [field, value, message] of [[forgotten, "6", /from 7 to 730/], [forgotten, "731", /from 7 to 730/], [recent, "0", /from 1 to 365/], [recent, "366", /from 1 to 365/]] as const) {
      await field.fill(value);
      await page.getByRole("button", { name: "Apply thresholds" }).click();
      await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
      await field.fill(field === forgotten ? "90" : "30");
    }
    expect(mock.state.summary).toHaveLength(1);
  });
});

test.describe("requests, refresh, tabs and paging", () => {
  test("loads tracks only when the Tracks tab opens and refreshes only the visible tab", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    expect([mock.state.summary.length, mock.state.tracks.length]).toEqual([1, 0]);
    await tab(page, "Tracks").click();
    await expect(page.locator("tbody tr")).toHaveCount(7);
    expect([mock.state.summary.length, mock.state.tracks.length]).toEqual([1, 1]);
    await tab(page, "Overview").click();
    await overviewReady(page);
    expect([mock.state.summary.length, mock.state.tracks.length]).toEqual([1, 1]);

    await page.getByRole("button", { name: "Refresh" }).click();
    await expect.poll(() => mock.state.summary.length).toBe(2);
    expect(mock.state.tracks).toHaveLength(1);
    await tab(page, "Tracks").click();
    await expect.poll(() => mock.state.tracks.length).toBe(2);
    expect(mock.state.summary).toHaveLength(2);
    await tab(page, "Overview").click();
    await overviewReady(page);
    expect([mock.state.summary.length, mock.state.tracks.length]).toEqual([2, 2]);
  });

  test("refresh cannot be started twice while one is running", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    const held = mock.holdNext("summary");
    await page.getByRole("button", { name: "Refresh" }).click();
    const hold = await held;
    await expect(page.getByRole("button", { name: "Refresh" })).toBeDisabled();
    hold.release();
    await expect(page.getByRole("button", { name: "Refresh" })).toBeEnabled();
    expect(mock.state.summary).toHaveLength(2);
  });

  test("paging, filtering and sorting follow the rules and never touch the summary", async ({ page }) => {
    const mock = await start(page, { library: bulk(45), sets: [] });
    await overviewReady(page);
    await tab(page, "Tracks").click();
    await expect(page.locator("tbody tr")).toHaveCount(20);
    await expect(page.getByText("45 tracks")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText("Page 2 of 3")).toBeVisible();
    expect(mock.state.tracks.at(-1)).toMatchObject({ PageNumber: "2", PageSize: "20", Status: "all" });
    expect(mock.state.summary).toHaveLength(1);

    await page.getByRole("button", { name: "Recently imported, not in a saved set" }).click();
    await expect(page.getByText("Page 1 of 2")).toBeVisible();
    expect(mock.state.tracks.at(-1)).toMatchObject({ PageNumber: "1", Status: "recentlyImportedNeverUsed" });
    await page.getByRole("button", { name: "All tracks" }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("Sort by").selectOption("artist");
    await expect(page.getByText("Page 1 of 3")).toBeVisible();
    expect(mock.state.tracks.at(-1)).toMatchObject({ PageNumber: "1", SortBy: "artist" });
    expect(mock.state.tracks.at(-1)).not.toHaveProperty("Direction");
    await page.getByLabel("Order").selectOption("desc");
    expect(mock.state.tracks.at(-1)).toMatchObject({ SortBy: "artist", Direction: "desc", PageNumber: "1" });
    expect(mock.state.summary).toHaveLength(1);
  });

  test("a period-only sort is offered only with a period and cannot survive removing it", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    await tab(page, "Tracks").click();
    await expect(page.getByLabel("Sort by").locator("option", { hasText: "Saved sets, selected period" })).toHaveCount(0);
    await choose(page, "Last 30 days");
    await expect(page.getByLabel("Sort by").locator("option", { hasText: "Saved sets, selected period" })).toHaveCount(1);
    await page.getByLabel("Sort by").selectOption("selectedPeriodSavedSetCount");
    expect(mock.state.tracks.at(-1)).toMatchObject({ SortBy: "selectedPeriodSavedSetCount", From: "2026-11-14T23:00:00.000Z" });
    const requests = mock.state.tracks.length;
    await choose(page, "All time");
    await expect(page.getByLabel("Sort by")).toHaveValue("");
    await expect(page.locator(".insight-caption").first()).toContainText("All time");
    // Back to the unchanged default filters: served from the cache, so no request, and in particular no invalid one.
    expect(mock.state.tracks).toHaveLength(requests);
    expect(mock.state.tracks.every((query) => query.SortBy !== "selectedPeriodSavedSetCount" || query.From !== undefined)).toBe(true);
  });

  test("tabs follow the keyboard tabs pattern and keep focus on the tab list", async ({ page }) => {
    await start(page);
    await overviewReady(page);
    await expect(tab(page, "Tracks")).toHaveAttribute("tabindex", "-1");
    await tab(page, "Overview").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Tracks")).toHaveAttribute("aria-selected", "true");
    await expect(tab(page, "Tracks")).toBeFocused();
    await expect(page.getByRole("tabpanel")).toBeVisible();
    await page.keyboard.press("Home");
    await expect(tab(page, "Overview")).toHaveAttribute("aria-selected", "true");
    await expect(tab(page, "Overview")).toBeFocused();
    await page.keyboard.press("End");
    await expect(tab(page, "Tracks")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(tab(page, "Overview")).toHaveAttribute("aria-selected", "true");
    await expect(tab(page, "Overview")).toBeFocused();
  });

  test("the keyboard focus ring is painted on all four sides of each tab, also after repeated arrows, and not after a click", async ({ page }) => {
    await start(page);
    await overviewReady(page);
    for (const width of [page.viewportSize()!.width, 360]) {
      await page.setViewportSize({ width, height: 800 });
      // Start each width from outside the tab list: clicking an already focused tab keeps its keyboard ring.
      await page.getByRole("heading", { name: "Insights", level: 1 }).click();
      await tab(page, "Overview").click();
      expect(await paintedRingSides(page, tab(page, "Overview"))).toEqual([]);
      for (const [key, name] of [["ArrowRight", "Tracks"], ["ArrowRight", "Overview"], ["ArrowLeft", "Tracks"], ["ArrowLeft", "Overview"],
        ["End", "Tracks"], ["Home", "Overview"]] as const) {
        await page.keyboard.press(key);
        await expectFocusRing(page, tab(page, name));
      }
    }
  });

  test("overview cards and classification rows open the Tracks tab with the matching group", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    await page.getByRole("button", { name: "See tracks: Not used recently (not in a saved set for over 90 days)" }).click();
    await expect(tab(page, "Tracks")).toHaveAttribute("aria-selected", "true");
    expect(mock.state.tracks.at(-1)).toMatchObject({ Status: "forgotten" });
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Not used recently" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { name: "Tracks", level: 2 })).toBeFocused();
  });
});

test.describe("results never belong to another selection", () => {
  test("old values are withheld while a changed selection loads, and a superseded response never replaces the newer one", async ({ page }) => {
    const failed: string[] = [];
    page.on("requestfailed", (request) => { if (request.url().includes("/insights/library/summary")) failed.push(request.url()); });
    const mock = await start(page);
    await overviewReady(page);

    const slow = mock.holdNext("summary");
    await choose(page, "Approved sets only");
    const held = await slow;
    await expect(page.getByText("Updating for approved sets only, all time…")).toBeVisible();
    await expect(region(page, "Tracks in saved sets")).toHaveCount(0);
    await expect(region(page, "Saved sets")).toHaveCount(0);

    await choose(page, "Last 30 days");
    await expect(region(page, "Tracks in your library")).toBeVisible();
    await expect(page.getByText("Approved sets only").first()).toBeVisible();
    await expect(page.getByText("In the selected period:")).toBeVisible();
    held.release();
    await expect.poll(() => failed.length).toBeGreaterThan(0);
    await expect(page.getByText("In the selected period:")).toBeVisible();
    await expect(page.locator(".insight-caption").first()).toContainText("From ");
    expect(mock.state.summary).toHaveLength(3);
  });

  test("the previous page stays visible, marked as loading, only while paging within unchanged filters", async ({ page }) => {
    const mock = await start(page, { library: bulk(45), sets: [] });
    await overviewReady(page);
    await tab(page, "Tracks").click();
    await expect(page.locator("tbody tr")).toHaveCount(20);
    const first = await page.locator("tbody tr").first().innerText();

    const heldPage = mock.holdNext("tracks");
    await page.getByRole("button", { name: "Next" }).click();
    const pageHold = await heldPage;
    await expect(page.getByText("Loading page 2…")).toBeVisible();
    expect(await page.locator("tbody tr").first().innerText()).toBe(first);
    await expect(page.locator("[aria-busy='true']").first()).toBeVisible();
    pageHold.release();
    await expect(page.getByText("Page 2 of 3")).toBeVisible();
    expect(await page.locator("tbody tr").first().innerText()).not.toBe(first);

    const heldFilter = mock.holdNext("tracks");
    await page.getByRole("button", { name: "Older, not in a saved set" }).click();
    const filterHold = await heldFilter;
    await expect(page.getByText(/Updating for all saved sets, all time…/)).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(0);
    filterHold.release();
    await expect(page.locator("tbody tr").first()).toBeVisible();
  });

  test("a failed Refresh keeps the same selection's results with a notice naming when they were calculated", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    mock.state.failNext.summary.push({ status: 400, body: { code: "validation_failed", detail: "SECRET-INTERNAL boom" } });
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(page.getByRole("alert")).toContainText("Could not refresh. Showing results calculated");
    await expect(region(page, "Tracks in your library")).toBeVisible();
    expect(await bodyText(page)).not.toContain("SECRET-INTERNAL");
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("a server-side validation error shows fixed text and no backend detail", async ({ page }) => {
    const mock = await mockInsightsApi(page);
    mock.state.failNext.summary.push({ status: 400, body: { code: "validation_failed", detail: "SECRET-INTERNAL Npgsql.PostgresException at Foo.Bar", errors: { from: ["secret field text"] }, traceId: "trace-abc-123" } });
    await page.clock.setFixedTime(now);
    await page.goto("/insights");
    await expect(page.getByRole("alert")).toContainText("The server did not accept these filters. Change them and try again.");
    await expect(page.getByRole("alert")).toContainText("Reference: trace-abc-123");
    const text = await bodyText(page);
    for (const secret of ["SECRET-INTERNAL", "Npgsql", "secret field text"]) expect(text).not.toContain(secret);
    await page.getByRole("button", { name: "Retry" }).click();
    await overviewReady(page);
  });
});

test.describe("incomplete results", () => {
  const hostile = ["<img src=x onerror=alert(1)>", 'RAW-PLAN {"Tracks":[{"Track":{"Id":"x"}}]}', "Npgsql.PostgresException: 23505"];
  const incomplete: Options = { integrityBlock: incompleteIntegrity({ warningCodes: ["unreadable_counted_plans", "provisional_results", "future_code", "<b>bad</b>"] }), warnings: hostile };

  test("is prominent and provisional in the Overview, with diagnostics collapsed and no backend text", async ({ page }) => {
    await start(page, incomplete);
    await overviewReady(page);
    const notice = region(page, "Some saved sets could not be read");
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("2 saved sets could not be read and were not counted.");
    await expect(notice).toContainText("Results marked Provisional may be incomplete.");
    await expect(notice).toContainText("The server reported an additional notice (code: future_code).");
    await expect(notice).toContainText("Provisional: usage counts, library utilization");
    for (const card of ["Tracks in saved sets", "Track references not found in your library"]) await expect(region(page, card).getByText("Provisional")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Your library by saved-set history/ }).getByText("Provisional")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Most used tracks/ }).getByText("Provisional")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Artists, genres and subgenres/ }).getByText("Provisional")).toBeVisible();
    await expect(classificationCount(page, /^Not in any saved set/)).toContainText("Provisional");
    await expect(classificationCount(page, /^Not in any saved set/)).toContainText("3");

    const id = page.getByText("0f8fad5b-d9cb-469f-a165-70867728950e");
    await expect(id).toBeHidden();
    await notice.getByText("Diagnostic details").click();
    await expect(id).toBeVisible();
    await expect(notice).toContainText("1 × stored plan could not be parsed");
    await expect(notice).toContainText("1 × counted version is missing");

    const text = await bodyText(page);
    const html = await page.content();
    for (const secret of ["onerror", "RAW-PLAN", "Npgsql", "<b>bad</b>", "23505"]) { expect(text).not.toContain(secret); expect(html).not.toContain(secret); }
  });

  test("stays visibly provisional in the Tracks tab and never presents the classification as authoritative", async ({ page }) => {
    await start(page, { integrityBlock: incompleteIntegrity({ provisionalResults: ["usageCounts", "classification"] }) });
    await overviewReady(page);
    await tab(page, "Tracks").click();
    await expect(region(page, "Some saved sets could not be read")).toBeVisible();
    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(7);
    const echo = rows.filter({ hasText: "Echo" });
    await expect(echo).toContainText("Not in any saved set");
    await expect(echo).toContainText("Provisional");
    await expect(echo).toContainText("(provisional)");
    for (let index = 0; index < 7; index++) await expect(rows.nth(index)).toContainText("Provisional");
  });

  test("a complete result shows no notice and no Provisional marking", async ({ page }) => {
    await start(page);
    await overviewReady(page);
    await expect(region(page, "Some saved sets could not be read")).toHaveCount(0);
    expect(await bodyText(page)).not.toContain("Provisional");
    await tab(page, "Tracks").click();
    await expect(page.locator("tbody tr")).toHaveCount(7);
    expect(await bodyText(page)).not.toContain("Provisional");
  });
});

test.describe("local calendar boundaries", () => {
  test("presets use calendar days across both daylight-saving changes", async ({ page }) => {
    const mock = await start(page, {}, new Date("2026-04-20T10:00:00Z"));
    await overviewReady(page);
    await choose(page, "Last 30 days");
    expect(mock.state.summary.at(-1)).toMatchObject({ From: "2026-03-20T23:00:00.000Z" });
    await page.clock.setFixedTime(new Date("2026-05-01T10:00:00Z"));
    await choose(page, "All time");
    await choose(page, "Last 30 days");
    expect(mock.state.summary.at(-1)).toMatchObject({ From: "2026-03-31T22:00:00.000Z" });
    await page.clock.setFixedTime(new Date("2026-11-20T12:00:00Z"));
    await choose(page, "Last 90 days");
    expect(mock.state.summary.at(-1)).toMatchObject({ From: "2026-08-21T22:00:00.000Z" });
    expect(mock.state.summary.every((query) => query.To === undefined)).toBe(true);
  });

  test("a preset rolls over local midnight only when applied or refreshed", async ({ page }) => {
    const mock = await start(page, {}, new Date("2026-04-10T21:59:59Z"));
    await overviewReady(page);
    await choose(page, "Last 30 days");
    expect(mock.state.summary.at(-1)).toMatchObject({ From: "2026-03-10T23:00:00.000Z" });
    const count = mock.state.summary.length;
    await page.clock.setFixedTime(new Date("2026-04-10T22:00:01Z"));
    expect(mock.state.summary).toHaveLength(count);
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect.poll(() => mock.state.summary.length).toBe(count + 1);
    expect(mock.state.summary.at(-1)).toMatchObject({ From: "2026-03-11T23:00:00.000Z" });
  });

  test("a custom range sends the end date as the start of the next local day and validates before any request", async ({ page }) => {
    const mock = await start(page);
    await overviewReady(page);
    await choose(page, "Custom range");
    await page.getByLabel("From (local date)").fill("2026-03-28");
    await page.getByLabel("Until and including (local date)").fill("2026-03-29");
    await page.getByRole("button", { name: "Apply range" }).click();
    await expect.poll(() => mock.state.summary.length).toBe(2);
    expect(mock.state.summary[1]).toMatchObject({ From: "2026-03-27T23:00:00.000Z", To: "2026-03-29T22:00:00.000Z" });
    await expect(page.locator(".insight-caption").first()).toContainText("2026-03-27T23:00:00.000Z");

    await page.getByLabel("From (local date)").fill("2027-01-01");
    await page.getByLabel("Until and including (local date)").fill("");
    await page.getByRole("button", { name: "Apply range" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "cannot be in the future" })).toBeVisible();
    await page.getByLabel("From (local date)").fill("2026-12-10");
    await page.getByLabel("Until and including (local date)").fill("2026-12-09");
    await page.getByRole("button", { name: "Apply range" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "on or before the end date" })).toBeVisible();
    expect(mock.state.summary).toHaveLength(2);
  });
});

test.describe("layout, accessibility and wording", () => {
  test("has no horizontal overflow at 360 px in either tab and keeps controls reachable", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await start(page, { integrityBlock: incompleteIntegrity() });
    await overviewReady(page);
    const overflow = () => page.evaluate(() => ({ page: document.documentElement.scrollWidth - window.innerWidth, main: (document.querySelector("main") as HTMLElement).scrollWidth - (document.querySelector("main") as HTMLElement).clientWidth }));
    expect(await overflow()).toEqual({ page: 0, main: 0 });
    await testInfo.attach("overview-360", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
    await openFilters(page);
    await expect(page.getByRole("radio", { name: "All time" })).toBeVisible();
    await tab(page, "Tracks").click();
    await expect(page.locator("tbody tr")).toHaveCount(7);
    expect(await overflow()).toEqual({ page: 0, main: 0 });
    await testInfo.attach("tracks-360", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  });

  test("names every control and chart alternative", async ({ page }) => {
    await start(page);
    await overviewReady(page);
    await expect(page.getByRole("tablist", { name: "Insights views" })).toBeVisible();
    await expect(page.getByRole("img", { name: /Library classification: .*Not used recently 1/ })).toBeVisible();
    await expect(page.getByRole("table", { name: "Library classification by saved-set history" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Refresh" })).toBeVisible();
    await openFilters(page);
    await expect(page.getByRole("group", { name: "Saved sets to include" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Period" })).toBeVisible();
    await tab(page, "Tracks").click();
    await expect(page.getByRole("group", { name: "Show tracks" })).toBeVisible();
    await expect(page.getByLabel("Sort by")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Pagination" })).toBeVisible();
  });

  test("never describes saved-set usage as playback in any state", async ({ page }) => {
    await start(page, { integrityBlock: incompleteIntegrity() });
    await overviewReady(page);
    expect(await bodyText(page)).not.toMatch(forbiddenWords);
    await choose(page, "Last 30 days");
    await expect(page.getByText("In the selected period:")).toBeVisible();
    expect(await bodyText(page)).not.toMatch(forbiddenWords);
    await tab(page, "Tracks").click();
    await expect(page.locator("tbody tr").first()).toBeVisible();
    expect(await bodyText(page)).not.toMatch(forbiddenWords);
    expect(model({}, {}).summary.basis).toBe("savedSets");
  });

  test("makes no external font or analytics request", async ({ page }) => {
    const external: string[] = [];
    page.on("request", (request) => { const url = new URL(request.url()); if (!["127.0.0.1", "localhost"].includes(url.hostname)) external.push(request.url()); });
    await start(page);
    await overviewReady(page);
    await tab(page, "Tracks").click();
    await expect(page.locator("tbody tr").first()).toBeVisible();
    expect(external).toEqual([]);
    expect(library.length).toBe(7);
  });
});

test.describe("review rework regressions", () => {
  const row = (page: Page, title: string) => page.locator("tbody tr").filter({ hasText: title });
  const card = (page: Page, name: string) => region(page, name).locator(".insight-figure");
  const focusVisible = (page: Page) => page.evaluate(() => document.activeElement?.matches(":focus-visible"));

  for (const opener of ["See these tracks", "See tracks: In a recent saved set"]) {
    test(`after "${opener}" the arrow, Home and End keys keep focus on the tab list`, async ({ page }) => {
      await start(page);
      await overviewReady(page);
      await page.getByRole("button", { name: opener, exact: true }).click();
      await expect(page.getByRole("heading", { name: "Tracks", level: 2 })).toBeFocused();
      await tab(page, "Tracks").focus();
      for (const [key, name] of [["ArrowLeft", "Overview"], ["ArrowLeft", "Tracks"], ["ArrowRight", "Overview"], ["ArrowRight", "Tracks"],
        ["Home", "Overview"], ["End", "Tracks"]] as const) {
        await page.keyboard.press(key);
        await expect(tab(page, name)).toHaveAttribute("aria-selected", "true");
        await expect(tab(page, name)).toBeFocused();
        expect(await focusVisible(page)).toBe(true);
      }
      await tab(page, "Overview").click();
      await expect(tab(page, "Overview")).toBeFocused();
      await page.getByRole("button", { name: opener, exact: true }).click();
      await expect(page.getByRole("heading", { name: "Tracks", level: 2 })).toBeFocused();
    });
  }

  test("shows Recently imported independently of the classification", async ({ page }) => {
    const track = (id: string, title: string, importedDaysAgo: number) => ({ id, title, artist: "Luna", genre: "House", subgenre: "", importedDaysAgo });
    const set = (id: string, countedDaysAgo: number, trackIds: string[]) =>
      ({ id, approved: false, countedDaysAgo, trackIds, createdDaysAgo: countedDaysAgo, versions: [{ createdDaysAgo: countedDaysAgo }] });
    await start(page, { library: [track("n1", "New Active", 10), track("n2", "New Stale", 20), track("n3", "Old Active", 200), track("n4", "New Unused", 5)],
      sets: [set("a", 5, ["n1", "n3"]), set("b", 100, ["n2"])] });
    await overviewReady(page);
    await tab(page, "Tracks").click();
    await expect(row(page, "New Active")).toContainText("In a recent saved set, recently imported");
    await expect(row(page, "New Stale")).toContainText("Not in a saved set for over 90 days, recently imported");
    await expect(row(page, "New Unused")).toContainText("Not in any saved set, recently imported");
    await expect(row(page, "Old Active")).toContainText("In a recent saved set");
    await expect(row(page, "Old Active")).not.toContainText("recently imported");
  });

  test("shows a blank or whitespace-only artist as Unspecified", async ({ page }) => {
    const track = (id: string, title: string, artist: string) => ({ id, title, artist, genre: "  ", subgenre: "  ", importedDaysAgo: 100 });
    const set = (id: string) => ({ id, approved: false, countedDaysAgo: 5, trackIds: ["e1", "e2"], createdDaysAgo: 5, versions: [{ createdDaysAgo: 5 }] });
    await start(page, { library: [track("e1", "Empty Artist", ""), track("e2", "Space Artist", "   ")], sets: [set("a"), set("b")] });
    await overviewReady(page);
    const most = page.locator(".insight-most-used li");
    await expect(most).toHaveCount(2);
    for (const index of [0, 1]) await expect(most.nth(index).locator("span")).toHaveText("Unspecified");
    await tab(page, "Tracks").click();
    for (const title of ["Empty Artist", "Space Artist"]) {
      await expect(row(page, title).locator('td[data-label="Artist"]')).toHaveText("Unspecified");
      await expect(row(page, title).locator('td[data-label="Genre"]')).toHaveText("Unspecified");
    }
  });

  test("keeps saved-set, missing-reference and activity information when the library is empty", async ({ page }) => {
    await start(page, { library: [] });
    await expect(page.getByRole("heading", { name: "Your library is empty" })).toBeVisible();
    await expect(card(page, "Saved sets")).toHaveText("4");
    await expect(card(page, "Track references not found in your library")).toHaveText("5");
    await expect(page.getByRole("table", { name: /Saved-set activity/ }).getByRole("row", { name: /Saved sets created/ }).getByRole("cell")).toHaveText(["4"]);
    expect(await bodyText(page)).not.toContain("You have no saved sets yet.");
  });

  test("keeps incomplete results prominent and provisional when the library is empty", async ({ page }) => {
    await start(page, { library: [], integrityBlock: incompleteIntegrity() });
    await expect(page.getByRole("heading", { name: "Your library is empty" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Some saved sets could not be read" })).toBeVisible();
    await expect(region(page, "Track references not found in your library").getByText("Provisional")).toBeVisible();
  });

  test("tells an empty approved scope apart from an empty saved-set history", async ({ page }) => {
    const unapproved = sets.map((set) => ({ ...set, approved: false }));
    await start(page, { sets: unapproved });
    await overviewReady(page);
    await choose(page, "Approved sets only");
    await expect(page.getByText("No approved saved sets yet. Every track is shown as not in any saved set until you approve one.")).toBeVisible();
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await mockInsightsApi(page, { sets: [] });
    await page.goto("/insights");
    await overviewReady(page);
    await expect(page.getByText("You have no saved sets yet. Every track is shown as not in any saved set until you save one.")).toBeVisible();
    await choose(page, "Approved sets only");
    await expect(page.getByText("You have no saved sets yet. Every track is shown as not in any saved set until you save and approve one.")).toBeVisible();
  });

  test("counts saved sets in the Unspecified ranking row, with and without a period", async ({ page }) => {
    await start(page);
    await overviewReady(page);
    const rest = region(page, "Top artists").locator(".insight-unspecified");
    await expect(rest).toHaveText("Unspecified: 1 appearance · 1 saved set · 1 track");
    await choose(page, "Last 30 days");
    await expect(rest).toHaveText("Unspecified: 1 appearance · 1 saved set · 1 trackAll time: 1 appearance · 1 saved set · 1 track");
  });

  async function watchPagination(page: Page) {
    await page.evaluate(() => {
      const seen: string[] = [];
      (window as unknown as { pages: string[] }).pages = seen;
      new MutationObserver(() => { const text = document.querySelector("nav.pagination span")?.textContent; if (text) seen.push(text); })
        .observe(document.body, { subtree: true, childList: true, characterData: true });
    });
  }
  const invalidPages = (page: Page) => page.evaluate(() => (window as unknown as { pages: string[] }).pages.filter((text) => {
    const [, current, total] = /Page (\d+) of (\d+)/.exec(text) ?? [];
    return Number(current) > Number(total);
  }));
  const renamed = (count: number) => bulk(count).map((track) => ({ ...track, title: `Now ${track.title}` }));

  for (const [remaining, expected, rows] of [[25, "Page 2 of 2", 5], [5, "Page 1 of 1", 5], [0, "Page 1 of 1", 0]] as const) {
    test(`moves to a valid page when results shrink to ${remaining} while on page 3`, async ({ page }) => {
      const mock = await start(page, { library: bulk(45), sets: [] });
      await overviewReady(page);
      await tab(page, "Tracks").click();
      await page.getByRole("button", { name: "Next" }).click();
      await expect(page.getByText("Page 2 of 3")).toBeVisible();
      await page.getByRole("button", { name: "Next" }).click();
      await expect(page.getByText("Page 3 of 3")).toBeVisible();
      const before = mock.state.tracks.length;
      mock.state.options.library = renamed(remaining);
      await watchPagination(page);
      await page.getByRole("button", { name: "Refresh" }).click();
      await expect(page.getByText(expected)).toBeVisible();
      await expect(page.getByText(`${remaining} tracks`, { exact: true })).toBeVisible();
      if (rows === 0) await expect(page.getByRole("heading", { name: "No tracks match" })).toBeVisible();
      else {
        await expect(page.locator("tbody tr")).toHaveCount(rows);
        await expect(page.locator("tbody tr").filter({ hasText: "Now Track" })).toHaveCount(rows);
      }
      expect(await invalidPages(page)).toEqual([]);
      await expect(page.getByRole("button", { name: "Refresh" })).toBeEnabled();
      expect(mock.state.tracks.slice(before).map((query) => query.PageNumber)).toEqual(["3", expected.split(" ")[1]]);
    });
  }
});
