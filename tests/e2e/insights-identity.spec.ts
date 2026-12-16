import { expect, test } from "@playwright/test";
import type { Page, Route } from "@playwright/test";
import { model, now } from "./insights-fixtures";
import type { FixtureSet, FixtureTrack } from "./insights-fixtures";
import { mockIdentityProvider } from "./insights-oidc-mock";
import type { Account } from "./insights-oidc-mock";

// A real OIDC sign-in, sign-out and second sign-in in the browser (identity project, port 5174, no development identity).
// Each account has a distinctive library so any cross-account rendering is detectable.

const accounts: Record<string, Account> = {
  A: { key: "A", sub: "account-a", name: "Account A", accessToken: "token-account-a" },
  B: { key: "B", sub: "account-b", name: "Account B", accessToken: "token-account-b" },
};
const track = (id: string, artist: string, title: string, importedDaysAgo: number): FixtureTrack =>
  ({ id, artist, title, genre: "House", subgenre: "", importedDaysAgo });
const libraries: Record<string, { library: FixtureTrack[]; sets: FixtureSet[] }> = {
  A: { library: [track("a1", "ALPHA-ONLY-ARTIST", "Alpha Only Title", 40), track("a2", "ALPHA-ONLY-ARTIST", "Alpha Two", 50)],
    sets: [{ id: "sa", approved: true, countedDaysAgo: 5, trackIds: ["a1", "a2"], createdDaysAgo: 5, versions: [{ createdDaysAgo: 5, approvedDaysAgo: 5 }] }] },
  B: { library: [track("b1", "BRAVO-ONLY-ARTIST", "Bravo Only Title", 40), track("b2", "BRAVO-ONLY-ARTIST", "Bravo Two", 50), track("b3", "BRAVO-ONLY-ARTIST", "Bravo Three", 60)],
    sets: [{ id: "sb", approved: false, countedDaysAgo: 3, trackIds: ["b1"], createdDaysAgo: 3, versions: [{ createdDaysAgo: 3 }] }] },
};

type Held = { release: () => void };

async function mockApi(page: Page) {
  const state = {
    requests: [] as { path: string; token: string | null; query: Record<string, string> }[],
    holds: [] as ((hold: Held) => void)[],
  };
  await page.route("http://localhost:5290/api/v1/**", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const token = request.headers().authorization ?? null;
    const query = Object.fromEntries(url.searchParams);
    state.requests.push({ path: url.pathname, token, query });
    const account = token === `Bearer ${accounts.A!.accessToken}` ? "A" : token === `Bearer ${accounts.B!.accessToken}` ? "B" : undefined;
    if (url.pathname.endsWith("/capabilities")) return route.fulfill({ json: { succeeded: true, data: { enabledFeatures: ["libraryInsights"] } } });
    if (!account) return route.fulfill({ status: 401, json: { code: "unauthorized", detail: "no token" } });
    if (url.pathname.endsWith("/insights/library/summary")) {
      const claim = state.holds.shift();
      const send = async () => {
        try { await route.fulfill({ json: { succeeded: true, data: model(libraries[account]!, query as never).summary } }); }
        catch { /* the page abandoned the request */ }
      };
      if (!claim) return send();
      await new Promise<void>((resolve) => claim({ release: () => { void send().then(resolve); } }));
      return;
    }
    return route.fulfill({ json: { succeeded: true, data: { items: [], pageNumber: 1, pageSize: 20, totalCount: 0, totalPages: 1 } } });
  });
  return {
    state,
    holdNext: () => new Promise<Held>((resolve) => state.holds.push(resolve)),
  };
}

const signIn = async (page: Page) => {
  await page.getByRole("button", { name: "Sign in to MixPilot" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
};
const openInsights = async (page: Page) => {
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Insights" }).click();
  await expect(page.getByRole("heading", { name: "Insights", level: 1 })).toBeVisible();
};

test("switching accounts with an outstanding analytics request never shows the previous account's data", async ({ page }) => {
  await page.clock.setFixedTime(now);
  const idp = await mockIdentityProvider(page, accounts, "A");
  const api = await mockApi(page);

  // Analytics requests the browser reports as aborted. Sign-out does not navigate, so only the app's own cancellation aborts one.
  const aborted: string[] = [];
  page.on("requestfailed", (request) => {
    if (request.url().includes("/insights/library/")) aborted.push(`${request.headers().authorization} ${request.failure()?.errorText}`);
  });

  // Account A signs in and sees A's analytics.
  await page.goto("/");
  await signIn(page);
  await openInsights(page);
  await expect(page.getByRole("region", { name: "Top artists", exact: true })).toContainText("ALPHA-ONLY-ARTIST");

  // A starts a second analytics request that stays outstanding.
  const heldA = api.holdNext();
  await page.getByRole("radio", { name: "Last 30 days" }).check();
  const heldRequestA = await heldA;
  await expect(page.getByText(/Updating for all saved sets, from /)).toBeVisible();

  // A signs out while the request is outstanding: nothing of A remains on screen.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in to MixPilot" })).toBeVisible();
  expect(await page.evaluate(() => document.body.innerText)).not.toContain("ALPHA-ONLY");

  // The outstanding request is aborted by the sign-out, before any response arrives.
  await expect.poll(() => aborted).toEqual(["Bearer token-account-a net::ERR_ABORTED"]);

  // A's late response arrives after sign-out and still cannot appear.
  heldRequestA.release();
  await expect(page.getByRole("button", { name: "Sign in to MixPilot" })).toBeVisible();
  expect(await page.evaluate(() => document.body.innerText)).not.toContain("ALPHA-ONLY");

  // B signs in. While B's first analytics request is outstanding, no placeholder or cached result of A is shown.
  idp.use("B");
  await signIn(page);
  const heldB = api.holdNext();
  await openInsights(page);
  const heldRequestB = await heldB;
  await expect(page.getByRole("status").filter({ hasText: "Updating for all saved sets, all time" })).toBeVisible();
  expect(await page.evaluate(() => document.body.innerText)).not.toContain("ALPHA-ONLY");
  await expect(page.getByRole("region", { name: "Tracks in your library", exact: true })).toHaveCount(0);
  heldRequestB.release();

  // B receives B's own analytics, with B's token only.
  const artists = page.getByRole("region", { name: "Top artists", exact: true });
  await expect(artists).toContainText("BRAVO-ONLY-ARTIST");
  await expect(page.getByRole("region", { name: "Tracks in your library", exact: true })).toContainText("3");
  expect(await page.evaluate(() => document.body.innerText)).not.toContain("ALPHA-ONLY");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain("ALPHA-ONLY");

  const summaries = api.state.requests.filter((request) => request.path.endsWith("/insights/library/summary"));
  const firstB = summaries.findIndex((request) => request.token === `Bearer ${accounts.B!.accessToken}`);
  expect(firstB).toBeGreaterThan(0);
  expect(summaries.slice(firstB).every((request) => request.token === `Bearer ${accounts.B!.accessToken}`)).toBe(true);
  expect(summaries.slice(0, firstB).every((request) => request.token === `Bearer ${accounts.A!.accessToken}`)).toBe(true);
  expect(idp.state.signIns).toEqual(["A", "B"]);
});
