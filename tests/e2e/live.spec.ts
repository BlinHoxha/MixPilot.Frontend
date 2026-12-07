import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { LiveNextItem, LiveNextRequest, Track } from "@mixpilot/api-client";

const current: Track = { id: "11111111-1111-4111-8111-111111111111", title: "Opening", artist: "Artist A", bpm: 120, musicalKey: "8A", energy: 5 };
const next: LiveNextItem = { trackId: "22222222-2222-4222-8222-222222222222", title: "Lift", artist: "Artist B", bpm: 121,
  musicalKey: "8A", energy: 6, reasons: ["BPM +1", "Harmonic key match", "Energy 5 → 6"] };
const now = (page: Page) => page.getByRole("region", { name: "Now playing", exact: true });
const played = (page: Page) => page.getByRole("region", { name: "Played tracks", exact: true });
const card = (page: Page) => page.getByRole("article", { name: "Lift", exact: true });
async function mockApi(page: Page, features = ["liveNextTrack"]) {
  const state = { requests: [] as LiveNextRequest[], searches: [] as string[], empty: false, missing: false, directionFallback: false };
  await page.route("http://localhost:5290/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const ok = (data: unknown) => route.fulfill({ json: { succeeded: true, data } });
    if (url.pathname.endsWith("/capabilities")) return ok({ enabledFeatures: features });
    if (url.pathname === "/api/v1/tracks") {
      state.searches.push(url.searchParams.get("Search") ?? "");
      return ok({ items: [current], totalPages: 1, totalCount: 1 });
    }
    if (url.pathname === "/api/v1/live/next") {
      const body: LiveNextRequest = request.postDataJSON();
      state.requests.push(body);
      if (state.missing) return route.fulfill({ status: 404, json: { code: "not_found", detail: "Current track no longer exists." } });
      return ok({ currentTrackId: body.currentTrackId, energyDirection: body.energyDirection, eligibleCount: state.empty ? 0 : 1,
        directionFallback: state.directionFallback,
        items: state.empty || body.currentTrackId === next.trackId ? [] : [next] });
    }
    return route.fulfill({ status: 404, json: { detail: "Unknown fixture route." } });
  });
  return state;
}
async function pick(page: Page) {
  await page.goto("/live");
  await now(page).getByRole("searchbox", { name: "Search now playing", exact: true }).fill("Opening");
  const result = now(page).getByRole("button", { name: "Artist A — Opening", exact: true });
  await expect(result).toBeVisible();
  await result.click();
  await expect(now(page).getByRole("heading", { name: "Opening", exact: true })).toBeVisible();
}
test("live capability off hides menu and explains the direct route", async ({ page }) => {
  const state = await mockApi(page, []);
  await page.goto("/live");
  await expect(page.getByText("Live next-track suggestions are not available.", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation", exact: true }).getByRole("link", { name: "Live", exact: true })).toHaveCount(0);
  expect(state.requests).toEqual([]);
  expect(state.searches).toEqual([]);
});
test("pick a track, show metadata and reasons, play next and undo", async ({ page }) => {
  const state = await mockApi(page);
  await pick(page);
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toContainText("Artist B");
  await expect(card(page)).toContainText("121 BPM · 8A · Energy 6");
  await expect(card(page).getByRole("listitem")).toHaveText(next.reasons!);
  await expect(played(page).getByRole("button", { name: "Undo last", exact: true })).toBeDisabled();
  expect(state.requests[0]).toEqual({ currentTrackId: current.id, playedTrackIds: [], energyDirection: "hold", bpmWindow: 6,
    genre: null, territory: "HU", limit: 5 });
  await card(page).getByRole("button", { name: "Play next", exact: true }).click();
  await expect(now(page).getByRole("heading", { name: "Lift", exact: true })).toBeVisible();
  await expect(played(page).getByRole("listitem")).toHaveText(["Artist A — Opening"]);
  await expect(page.getByText("No tracks fit. Widen the BPM window or clear the genre.", { exact: true })).toBeVisible();
  expect(state.requests.at(-1)).toMatchObject({ currentTrackId: next.trackId, playedTrackIds: [current.id] });
  await played(page).getByRole("button", { name: "Undo last", exact: true }).click();
  await expect(now(page).getByRole("heading", { name: "Opening", exact: true })).toBeVisible();
  await expect(played(page).getByRole("listitem")).toHaveCount(0);
  await expect(card(page)).toBeVisible();
  await expect(played(page).getByRole("button", { name: "Undo last", exact: true })).toBeDisabled();
});
test("energy, window, genre and territory change the full request", async ({ page }) => {
  const state = await mockApi(page);
  await pick(page);
  await expect(card(page)).toBeVisible();
  for (const [name, direction] of [["Energy up", "up"], ["Energy down", "down"], ["Hold energy", "hold"]] as const) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => state.requests.at(-1)?.energyDirection).toBe(direction);
    await expect(card(page).getByRole("button", { name: "Play next", exact: true })).toBeEnabled();
  }
  await page.getByRole("spinbutton", { name: "BPM window", exact: true }).fill("12");
  await expect(page.getByRole("spinbutton", { name: "BPM window", exact: true })).toHaveValue("12");
  await expect.poll(() => state.requests.at(-1)?.bpmWindow).toBe(12);
  await page.getByRole("textbox", { name: "Genre", exact: true }).fill(" House ");
  await expect.poll(() => state.requests.at(-1)?.genre).toBe("House");
  await page.getByRole("textbox", { name: "Territory", exact: true }).fill("de");
  await expect(page.getByRole("textbox", { name: "Territory", exact: true })).toHaveValue("DE");
  await expect.poll(() => state.requests.at(-1)?.territory).toBe("DE");
});
for (const [direction, button, fallback, notice] of [
  ["up", "Energy up", true, "No higher-energy track fits — showing the best transitions instead."],
  ["down", "Energy down", true, "No lower-energy track fits — showing the best transitions instead."],
  ["up", "Energy up", false, undefined],
  ["down", "Energy down", false, undefined],
  ["hold", "Hold energy", true, undefined],
  ["hold", "Hold energy", false, undefined],
] as const) {
  test(`live ${direction} with directionFallback ${fallback} ${notice ? "shows" : "hides"} the fallback notice`, async ({ page }) => {
    const state = await mockApi(page);
    state.directionFallback = fallback;
    await pick(page);
    await expect(card(page)).toBeVisible();
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect.poll(() => state.requests.at(-1)?.energyDirection).toBe(direction);
    await expect(card(page).getByRole("button", { name: "Play next", exact: true })).toBeEnabled();
    const status = page.getByRole("status").filter({ hasText: /No (higher|lower)-energy track fits/ });
    if (notice) await expect(status).toHaveText(notice);
    else await expect(status).toHaveCount(0);
    await expect(card(page)).toBeVisible();
  });
}

test("live fallback notice follows refreshed suggestions and clears on hold and start over", async ({ page }) => {
  const state = await mockApi(page);
  state.directionFallback = true;
  await pick(page);
  await expect(card(page)).toBeVisible();
  await page.getByRole("button", { name: "Energy up", exact: true }).click();
  const status = page.getByRole("status").filter({ hasText: /No (higher|lower)-energy track fits/ });
  await expect(status).toHaveText("No higher-energy track fits — showing the best transitions instead.");

  state.directionFallback = false;
  await page.getByRole("spinbutton", { name: "BPM window", exact: true }).fill("7");
  await expect.poll(() => state.requests.at(-1)?.bpmWindow).toBe(7);
  await expect(card(page).getByRole("button", { name: "Play next", exact: true })).toBeEnabled();
  await expect(status).toHaveCount(0);

  state.directionFallback = true;
  state.empty = true;
  await page.getByRole("button", { name: "Energy down", exact: true }).click();
  await expect(status).toHaveText("No lower-energy track fits — showing the best transitions instead.");
  await expect(page.getByText("No tracks fit. Widen the BPM window or clear the genre.", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Hold energy", exact: true }).click();
  await expect.poll(() => state.requests.at(-1)?.energyDirection).toBe("hold");
  await expect(status).toHaveCount(0);
  await page.getByRole("button", { name: "Energy down", exact: true }).click();
  await expect(status).toBeVisible();
  await now(page).getByRole("button", { name: "Start over", exact: true }).click();
  await expect(status).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Next tracks", exact: true })).toHaveCount(0);
});

test("empty live results show advice and eligible count", async ({ page }) => {
  const state = await mockApi(page);
  state.empty = true;
  await pick(page);
  await expect(page.getByText("No tracks fit. Widen the BPM window or clear the genre.", { exact: true })).toBeVisible();
  await expect(page.getByText("0 eligible tracks", { exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
});
test("reload restores history and preferences; start over removes the saved session", async ({ page }) => {
  const state = await mockApi(page);
  await pick(page);
  await expect(card(page)).toBeVisible();
  await page.getByRole("button", { name: "Energy up", exact: true }).click();
  await expect.poll(() => state.requests.at(-1)?.energyDirection).toBe("up");
  await expect(card(page).getByRole("button", { name: "Play next", exact: true })).toBeEnabled();
  await card(page).getByRole("button", { name: "Play next", exact: true }).click();
  await expect(now(page).getByRole("heading", { name: "Lift", exact: true })).toBeVisible();
  await expect(played(page).getByRole("listitem")).toHaveCount(1);
  await page.reload();
  await expect(now(page).getByRole("heading", { name: "Lift", exact: true })).toBeVisible();
  await expect(played(page).getByRole("listitem")).toHaveText(["Artist A — Opening"]);
  await expect(page.getByRole("button", { name: "Energy up", exact: true })).toHaveAttribute("aria-pressed", "true");
  await now(page).getByRole("button", { name: "Start over", exact: true }).click();
  await expect(now(page).getByRole("heading", { level: 3 })).toHaveCount(0);
  await expect(played(page).getByRole("listitem")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hold energy", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(now(page).getByRole("heading", { name: "Now playing", exact: true })).toBeVisible();
  await expect(now(page).getByRole("heading", { level: 3 })).toHaveCount(0);
});
test("deleted current track shows error and preserves the session for undo", async ({ page }) => {
  const state = await mockApi(page);
  await pick(page);
  await expect(card(page)).toBeVisible();
  state.missing = true;
  await card(page).getByRole("button", { name: "Play next", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Current track no longer exists.");
  await expect(now(page).getByRole("heading", { name: "Lift", exact: true })).toBeVisible();
  await expect(played(page).getByRole("listitem")).toHaveText(["Artist A — Opening"]);
  state.missing = false;
  await played(page).getByRole("button", { name: "Undo last", exact: true }).click();
  await expect(now(page).getByRole("heading", { name: "Opening", exact: true })).toBeVisible();
  await expect(card(page)).toBeVisible();
});
