import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { SetAlternative, SetHealth } from "@mixpilot/api-client";
import { expectFocusRing, paintedRingSides } from "./focus-ring";

const setId = "33333333-3333-4333-8333-333333333333";
const builderUrl = `/builder/${setId}`;
const requirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126, territory: "HU",
  energyCurve: "gradualBuild", mode: "planning", excludedTrackIds: [] };
const tracks = ["Opening", "Lift", "Clash", "Unknown", "Workable"].map((title, index) => ({
  trackId: `track-${index + 1}`, position: index + 1, title, artist: `Artist ${index + 1}`,
  durationSeconds: 300, bpm: 122, musicalKey: "8A", energy: 5, isLocked: false, reasons: [], compatibility: 0.9,
}));
const badName = "Transition 2 to 3: key clash, BPM jump, energy drop";
const workableName = "Transition 4 to 5: workable key change";
const panelFor = (page: Page) => page.getByRole("region", { name: "Set health", exact: true });
const suggestionsFor = (page: Page) => page.getByRole("region", { name: "Suggested alternatives", exact: true });

async function mockApi(page: Page, options: {
  features?: string[]; locked?: boolean; health?: Partial<SetHealth>; items?: SetAlternative[];
  currentHealth?: Partial<SetAlternative>;
} = {}) {
  const state = {
    saved: { id: setId, revision: 4, version: 2, name: "Health demo", status: "draft", approvedVersion: null as number | null,
      requirements, tracks: tracks.map((track) => ({ ...track, isLocked: !!options.locked && track.position === 3 })), warnings: [] },
    healthRequests: [] as { version: number; revision: number; explicit: boolean }[],
    suggestionRequests: [] as number[],
    healthFailure: false,
    score: 72,
  };
  const items: SetAlternative[] = options.items ?? [
    { ...tracks[2], trackId: "replacement-1", title: "First ranked", score: 0.95, healthScore: 70, healthDelta: -2 },
    { ...tracks[2], trackId: "replacement-2", title: "Health winner", score: 0.9, healthScore: 80, healthDelta: 8 },
    { ...tracks[2], trackId: "replacement-3", title: "Tied winner", score: 0.85, healthScore: 80, healthDelta: 8 },
    { ...tracks[2], trackId: "replacement-4", title: "Same health", score: 0.8, healthScore: 72, healthDelta: 0 },
  ];
  await page.route("http://localhost:5290/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const ok = (data: unknown) => route.fulfill({ json: { succeeded: true, data } });
    if (path.endsWith("/capabilities")) return ok({ enabledFeatures: options.features ?? ["setHealth", "setAlternatives"] });
    if (path.endsWith("/health")) {
      if (state.healthFailure) return route.fulfill({ status: 404, json: { code: "not_found", detail: "Health unavailable." } });
      const version = Number(url.searchParams.get("version") ?? state.saved.version);
      state.healthRequests.push({ version, revision: state.saved.revision, explicit: url.searchParams.has("version") });
      const health: SetHealth = {
        setId, version, score: version === 1 ? 60 : state.score, grade: version === 1 ? "fair" : "good",
        weights: { harmonic: 35, energy: 30, bpm: 20, diversity: 15 },
        subScores: [
          { name: "harmonic", score: 87, weight: 35, explanation: "Keys work well together." },
          { name: "energy", score: 75, weight: 30, explanation: "Energy follows the target curve." },
          { name: "bpm", score: null, weight: 20, explanation: "Not enough known BPM values." },
          { name: "diversity", score: 100, weight: 15, explanation: "All artists are distinct." },
        ],
        warnings: ["1 track excluded from BPM coverage."],
        tracks: state.saved.tracks.map((track, index) => ({ position: track.position, trackId: track.trackId,
          energy: track.energy, targetEnergy: version === 1 ? 8 - index : 3 + index })),
        transitions: state.saved.tracks.slice(1).map((track, index) => ({ position: track.position,
          fromTrackId: state.saved.tracks[index]!.trackId, toTrackId: track.trackId,
          harmonic: index === 2 ? null : index === 3 ? 0.65 : 0.85,
          flags: index === 1 ? ["keyClash", "bpmJump", "energyDrop"] : index === 2 ? ["unknownMetadata"] : [],
        })),
        ...options.health,
      };
      return ok(health);
    }
    if (path.endsWith("/alternatives")) {
      const position = Number(path.split("/").at(-2));
      state.suggestionRequests.push(position);
      return ok({ setId, position, version: state.saved.version,
        currentTrackId: state.saved.tracks[position - 1]!.trackId,
        current: { ...state.saved.tracks[position - 1], score: 0.89, healthScore: 72, healthDelta: 0, ...options.currentHealth }, items });
    }
    if (path.endsWith("/versions")) return ok([
      { version: 1, status: "draft" }, { version: state.saved.version, status: state.saved.status },
    ]);
    if (path.endsWith("/versions/1")) return ok({ ...state.saved, version: 1,
      requirements: { ...requirements, energyCurve: "wave" } });
    if (path.endsWith("/approve")) {
      expect(request.postDataJSON().expectedRevision).toBe(state.saved.revision);
      state.saved = { ...state.saved, revision: state.saved.revision + 1, approvedVersion: state.saved.version, status: "approved" };
      return ok(state.saved);
    }
    if (path.endsWith("/regenerate") || (path.endsWith("/tracks") && request.method() === "PUT")) {
      const body = request.postDataJSON();
      expect(body.expectedRevision).toBe(state.saved.revision);
      const ordered = body.orderedTrackIds as string[] | undefined;
      state.saved = { ...state.saved, revision: state.saved.revision + 1, version: state.saved.version + 1,
        tracks: ordered ? ordered.map((id, index) => ({ ...state.saved.tracks.find((track) => track.trackId === id)!, position: index + 1 })) : state.saved.tracks };
      state.score++;
      return ok(state.saved);
    }
    if (path === `/api/v1/sets/${setId}`) return ok(state.saved);
    return route.fulfill({ status: 404, json: { code: "not_found", detail: "Unknown fixture route." } });
  });
  return state;
}

test("health capability off hides the panel and target overlay without requesting health", async ({ page }) => {
  const state = await mockApi(page, { features: ["setAlternatives"] });
  await page.goto(builderUrl);
  await expect(page.getByRole("heading", { name: "Health demo", exact: true })).toBeVisible();
  await expect(panelFor(page)).toHaveCount(0);
  await page.getByRole("tab", { name: "Energy flow", exact: true }).click();
  await expect(page.getByRole("img", { name: "energy across the set; exact values are listed below", exact: true })).toBeVisible();
  await expect(page.locator(".target-energy")).toHaveCount(0);
  expect(state.healthRequests).toEqual([]);
});

test("health panel shows grade, weighted meters, null coverage, warnings and transition statuses", async ({ page }) => {
  await mockApi(page);
  await page.goto(builderUrl);
  const panel = panelFor(page);
  await expect(panel.getByText("72", { exact: true })).toBeVisible();
  await expect(panel).toContainText("/ 100 · Good");
  for (const name of ["Harmonic 87 of 100", "Energy 75 of 100", "Diversity 100 of 100"])
    await expect(panel.getByRole("meter", { name, exact: true })).toBeVisible();
  await expect(panel.getByText("Not available", { exact: true })).toBeVisible();
  for (const weight of [35, 30, 20, 15]) await expect(panel.getByText(`weight ${weight}%`, { exact: true })).toBeVisible();
  await expect(panel).toContainText("Not enough known BPM values.");
  await expect(panel).toContainText("Keys work well together.");
  await expect(panel).toContainText("Energy follows the target curve.");
  await expect(panel).toContainText("All artists are distinct.");
  await expect(panel).toContainText("1 track excluded from BPM coverage.");
  for (const [name, kind, disabled] of [
    ["Transition 1 to 2: compatible", "good", true], [badName, "bad", false],
    ["Transition 3 to 4: missing metadata", "unknown", true], [workableName, "workable", false],
  ] as const) {
    const button = panel.getByRole("button", { name, exact: true });
    await expect(button).toHaveClass(`transition-segment ${kind}`);
    if (disabled) await expect(button).toBeDisabled();
    else await expect(button).toBeEnabled();
  }
});

test("bad and workable transition clicks select the later track and open its suggestions", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto(builderUrl);
  await panelFor(page).getByRole("button", { name: badName, exact: true }).click();
  await expect(suggestionsFor(page).getByRole("heading", { name: "Suggested alternatives · Position 3", exact: true })).toBeVisible();
  await expect(page.locator(".track-panel").getByRole("heading", { name: "Clash", exact: true })).toBeVisible();
  await suggestionsFor(page).getByRole("button", { name: "Close suggestions", exact: true }).click();
  await expect(suggestionsFor(page)).toHaveCount(0);
  await panelFor(page).getByRole("button", { name: workableName, exact: true }).click();
  await expect(suggestionsFor(page).getByRole("heading", { name: "Suggested alternatives · Position 5", exact: true })).toBeVisible();
  expect(state.suggestionRequests).toEqual([3, 5]);
});

test("the keyboard focus ring is painted on all four sides of every analysis tab, and not after a click", async ({ page }) => {
  await mockApi(page);
  await page.goto(builderUrl);
  await expect(panelFor(page)).toContainText("/ 100 · Good");
  for (const width of [page.viewportSize()!.width, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await analysisTab(page, "Set preview").click();
    expect(await paintedRingSides(page, analysisTab(page, "Set preview"))).toEqual([]);
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expectFocusRing(page, analysisTab(page, "Set preview"));
    for (const name of analysisNames.slice(1)) {
      await page.keyboard.press("ArrowRight");
      await expectFocusRing(page, analysisTab(page, name));
    }
    await page.keyboard.press("Enter");
    await expect(analysisTab(page, "Key analysis")).toHaveAttribute("aria-selected", "true");
    await expectFocusRing(page, analysisTab(page, "Key analysis"));
    await page.keyboard.press("ArrowLeft");
    await expectFocusRing(page, analysisTab(page, "BPM analysis"));
  }
});

const analysisNames = ["Set preview", "Energy flow", "BPM analysis", "Key analysis"];
const analysisTab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });

// Natural visibility only: nothing here scrolls. boundingBox, toBeFocused and toBeInViewport leave every scroll position alone.
async function expectFullyShown(page: Page, name: string) {
  const tab = analysisTab(page, name);
  await expect(tab).toBeFocused();
  await expect(tab).toHaveAttribute("aria-selected", "true");
  const box = (await tab.boundingBox())!;
  const strip = (await page.getByRole("tablist", { name: "Set analysis" }).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(strip.x - 0.5);
  expect(box.x + box.width).toBeLessThanOrEqual(strip.x + strip.width + 0.5);
  await expect(tab).toBeInViewport({ ratio: 0.99 });
  await expectFocusRing(page, tab);
}

async function openAnalysisTabs(page: Page, width?: number) {
  if (width) await page.setViewportSize({ width, height: 800 });
  await mockApi(page);
  await page.goto(builderUrl);
  await expect(panelFor(page)).toContainText("/ 100 · Good");
}

test.describe("set analysis tabs", () => {
  test.use({ hasTouch: true });

  for (const width of [1440, 412, 390, 360, 320]) {
    test(`arrow, Home and End keys select a tab and bring all of it into view at ${width}px`, async ({ page }) => {
      await openAnalysisTabs(page, width);
      await analysisTab(page, "Set preview").click();
      const before = await page.evaluate(() => window.scrollY);
      for (const [key, name] of [["End", "Key analysis"], ["ArrowRight", "Set preview"], ["ArrowLeft", "Key analysis"],
        ["ArrowLeft", "BPM analysis"], ["ArrowLeft", "Energy flow"], ["ArrowRight", "BPM analysis"], ["ArrowRight", "Key analysis"],
        ["Home", "Set preview"]] as const) {
        await page.keyboard.press(key);
        await expectFullyShown(page, name);
      }
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }

  test("the tab list is one tab stop and Tab returns to the selected tab, in view", async ({ page }) => {
    await openAnalysisTabs(page, 1440);
    await analysisTab(page, "Set preview").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator('[role="tab"]:focus')).toHaveCount(0);
    // The selected tab does not fit once the screen narrows; returning with Tab has to bring it in.
    await page.setViewportSize({ width: 320, height: 800 });
    await page.keyboard.press("Tab");
    await expectFullyShown(page, "Key analysis");
    await page.keyboard.press("Tab");
    await expect(page.locator('[role="tab"]:focus')).toHaveCount(0);
  });

  test("exposes one labelled panel and a single tabbable tab", async ({ page }) => {
    await openAnalysisTabs(page);
    for (const name of analysisNames) {
      await analysisTab(page, name).click();
      const panel = page.getByRole("tabpanel", { name, exact: true });
      await expect(panel).toBeVisible();
      for (const other of analysisNames) {
        await expect(analysisTab(page, other)).toHaveAttribute("aria-controls", (await panel.getAttribute("id"))!);
        await expect(analysisTab(page, other)).toHaveAttribute("tabindex", other === name ? "0" : "-1");
      }
    }
  });

  for (const pointer of ["mouse", "touch"] as const) {
    test(`a ${pointer} press on a partly visible tab selects it without moving the strip first`, async ({ page }) => {
      await openAnalysisTabs(page, 320);
      const tab = analysisTab(page, "Key analysis");
      await analysisTab(page, "Set preview").click();
      const strip = (await page.getByRole("tablist", { name: "Set analysis" }).boundingBox())!;
      const box = (await tab.boundingBox())!;
      expect(box.x + box.width).toBeGreaterThan(strip.x + strip.width);
      const x = (box.x + strip.x + strip.width) / 2, y = box.y + box.height / 2;
      if (pointer === "mouse") await page.mouse.click(x, y);
      else await page.touchscreen.tap(x, y);
      await expect(tab).toHaveAttribute("aria-selected", "true");
      expect((await tab.boundingBox())!.x).toBe(box.x);
    });
  }
});

test("energy targets use bar coordinates, hide during unsaved changes, and stay off other tabs", async ({ page }) => {
  await mockApi(page);
  await page.goto(builderUrl);
  await expect(panelFor(page)).toContainText("/ 100 · Good");
  await page.getByRole("tab", { name: "Energy flow", exact: true }).click();
  await expect(page.getByText("Target: Progressive build", { exact: true })).toBeVisible();
  await expect(page.locator("polyline.target-energy")).toHaveAttribute("points", "20,135 160,120 300,105 440,90 580,75");
  await expect(page.getByRole("img", { name: "energy across the set; exact values and target energies are listed below", exact: true })).toBeVisible();
  await expect(page.getByText("Opening: 5 · Target energy 3", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "BPM analysis", exact: true }).click();
  await expect(page.getByRole("img", { name: "bpm across the set; exact values are listed below", exact: true })).toBeVisible();
  await expect(page.locator(".target-energy")).toHaveCount(0);
  await page.getByRole("tab", { name: "Key analysis", exact: true }).click();
  await expect(page.locator(".key-flow")).toBeVisible();
  await expect(page.getByText(/^Target:/)).toHaveCount(0);
  await page.getByRole("tab", { name: "Set preview", exact: true }).click();
  await page.getByRole("button", { name: "Move Opening down", exact: true }).click();
  await expect(panelFor(page).getByRole("status")).toHaveText("Save changes to update health");
  const segment = panelFor(page).getByRole("button", { name: badName, exact: true });
  await expect(segment).toBeDisabled();
  await expect(segment).toHaveAttribute("title", "Save or discard changes to get suggestions");
  await page.getByRole("tab", { name: "Energy flow", exact: true }).click();
  await expect(page.locator(".chart")).toBeVisible();
  await expect(page.locator(".target-energy")).toHaveCount(0);
  await expect(page.getByText(/^Target:/)).toHaveCount(0);
  await page.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(page.locator(".target-energy")).toBeVisible();
  await expect(panelFor(page).getByText("Save changes to update health", { exact: true })).toHaveCount(0);
});

test("history refetches health and the saved curve while disabling suggestion segments", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto(builderUrl);
  await expect(panelFor(page)).toContainText("/ 100 · Good");
  const version = page.getByRole("combobox", { name: "Set version", exact: true });
  await expect(version.locator('option[value="1"]')).toHaveCount(1);
  await version.selectOption("1");
  await expect(panelFor(page)).toContainText("60 / 100 · Fair");
  const segment = panelFor(page).getByRole("button", { name: badName, exact: true });
  await expect(segment).toBeDisabled();
  await expect(segment).toHaveAttribute("title", "View the latest version to get suggestions");
  await page.getByRole("tab", { name: "Energy flow", exact: true }).click();
  await expect(page.getByText("Target: Wave", { exact: true })).toBeVisible();
  await expect(page.locator(".target-energy")).toHaveAttribute("points", "20,60 160,75 300,90 440,105 580,120");
  expect(state.healthRequests.some((request) => request.version === 1 && request.explicit)).toBe(true);
  await version.selectOption("");
  await expect(panelFor(page)).toContainText("72 / 100 · Good");
  await expect(page.getByText("Target: Progressive build", { exact: true })).toBeVisible();
});

for (const locked of [true, false]) {
  test(`transition suggestions respect ${locked ? "saved locks" : "alternatives capability"}`, async ({ page }) => {
    const state = await mockApi(page, { locked, features: locked ? ["setHealth", "setAlternatives"] : ["setHealth"] });
    await page.goto(builderUrl);
    const segment = panelFor(page).getByRole("button", { name: badName, exact: true });
    await expect(segment).toBeDisabled();
    await expect(segment).toHaveAttribute("title", locked ? "Unlock this track to get suggestions" : "Suggestions are not available");
    expect(state.suggestionRequests).toEqual([]);
  });
}

test("suggestions keep ranking, show health delta signs, and badge only the first best improvement", async ({ page }) => {
  await mockApi(page);
  await page.goto(builderUrl);
  await panelFor(page).getByRole("button", { name: badName, exact: true }).click();
  const panel = suggestionsFor(page);
  await expect(panel.locator(".current-alternative").getByText("Set health 72", { exact: true })).toBeVisible();
  const items = panel.locator(".alternative-list > li");
  await expect(items.locator("h4")).toHaveText([
    "Artist 3 — First ranked", "Artist 3 — Health winner", "Artist 3 — Tied winner", "Artist 3 — Same health",
  ]);
  await expect(items.nth(0).getByText("Set health 70 (−2)", { exact: true })).toHaveClass("health-prediction negative");
  await expect(items.nth(1).getByText("Set health 80 (+8)", { exact: true })).toHaveClass("health-prediction positive");
  await expect(items.nth(3).getByText("Set health 72 (±0)", { exact: true })).toHaveClass("health-prediction neutral");
  await expect(panel.getByText("Best for set health", { exact: true })).toHaveCount(1);
  await expect(items.nth(1).getByText("Best for set health", { exact: true })).toBeVisible();
});

for (const missing of ["nonpositive", "null", "absent"] as const) {
  test(`suggestions omit the best badge for ${missing} health predictions`, async ({ page }) => {
    const items = [
      { ...tracks[2], trackId: "replacement", score: 0.9,
        ...(missing === "absent" ? {} : { healthScore: missing === "null" ? null : 72, healthDelta: missing === "null" ? null : 0 }) },
    ];
    await mockApi(page, { items, currentHealth: missing === "nonpositive" ? {} : {
      healthScore: missing === "null" ? null : undefined, healthDelta: missing === "null" ? null : undefined,
    } });
    await page.goto(builderUrl);
    await panelFor(page).getByRole("button", { name: badName, exact: true }).click();
    const panel = suggestionsFor(page);
    await expect(panel.getByRole("heading", { name: "Artist 3 — Clash", exact: true })).toBeVisible();
    await expect(panel.getByText("Best for set health", { exact: true })).toHaveCount(0);
    if (missing === "nonpositive") await expect(panel.getByText("Set health 72 (±0)", { exact: true })).toBeVisible();
    else await expect(panel.getByText(/^Set health /)).toHaveCount(0);
  });
}

test("transition suggestions wait for regeneration to finish", async ({ page }) => {
  await mockApi(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**/api/v1/sets/${setId}/regenerate`, async (route) => {
    await pending;
    await route.fallback();
  });
  await page.goto(builderUrl);
  await expect(panelFor(page).getByRole("button", { name: badName, exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Regenerate unlocked", exact: true }).click();
  try {
    const segment = panelFor(page).getByRole("button", { name: badName, exact: true });
    await expect(segment).toBeDisabled();
    await expect(segment).toHaveAttribute("title", "Wait for the set to finish saving or regenerating");
    await expect(page.getByRole("button", { name: "Suggest alternatives for Clash", exact: true })).toBeDisabled();
  } finally { release(); }
  await expect(panelFor(page)).toContainText("73 / 100 · Good");
  await expect(panelFor(page).getByRole("button", { name: badName, exact: true })).toBeEnabled();
});

test("health refreshes after save, regeneration and approval revision changes", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto(builderUrl);
  await expect(panelFor(page)).toContainText("72 / 100 · Good");
  await page.getByRole("button", { name: "Move Opening down", exact: true }).click();
  await expect(panelFor(page).getByRole("status")).toHaveText("Save changes to update health");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(panelFor(page)).toContainText("73 / 100 · Good");
  await expect(page.getByRole("button", { name: "Regenerate unlocked", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Regenerate unlocked", exact: true }).click();
  await expect(panelFor(page)).toContainText("74 / 100 · Good");
  await expect(page.getByRole("button", { name: "Approve this version", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Approve this version", exact: true }).click();
  await expect(page.getByRole("button", { name: "Approve this version", exact: true })).toBeDisabled();
  await expect.poll(() => state.healthRequests.map((request) => request.revision)).toEqual([4, 5, 6, 7]);
  await expect(panelFor(page)).toContainText("74 / 100 · Good");
});

test("unavailable health reports an error, hides the overlay, and supports retry", async ({ page }) => {
  const state = await mockApi(page);
  state.healthFailure = true;
  await page.goto(builderUrl);
  await expect(panelFor(page).getByRole("alert")).toContainText("Health unavailable.");
  await page.getByRole("tab", { name: "Energy flow", exact: true }).click();
  await expect(page.locator(".chart")).toBeVisible();
  await expect(page.locator(".target-energy")).toHaveCount(0);
  state.healthFailure = false;
  await panelFor(page).getByRole("button", { name: "Retry", exact: true }).click();
  await expect(panelFor(page)).toContainText("72 / 100 · Good");
  await expect(page.locator(".target-energy")).toBeVisible();
});

for (const [score, grade, label] of [[null, null, "—"], [90, "excellent", "Excellent"], [0, "needsWork", "Needs work"]] as const) {
  test(`health overall displays ${label} with score ${score}`, async ({ page }) => {
    await mockApi(page, { health: { score, grade } });
    await page.goto(builderUrl);
    await expect(panelFor(page).locator(".health-overall")).toHaveText(`${score ?? "—"} / 100 · ${label}`);
  });
}
