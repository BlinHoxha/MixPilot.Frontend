import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { DjSet, SetRequirements } from "@mixpilot/api-client";

const id = "33333333-3333-4333-8333-333333333333";
const generatedId = "44444444-4444-4444-8444-444444444444";
const requirements: SetRequirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126, territory: "HU",
  energyCurve: "gradualBuild", genre: null, mood: null, hasVocals: null, mode: "planning", excludedTrackIds: [] };
const tracks = ["Opening", "Lift", "Closing"].map((title, index) => ({ title, trackId: `track-${index}`,
  position: index + 1, artist: "Artist", energy: 4 + index, bpm: 122, musicalKey: "8A", durationSeconds: 300,
  isLocked: false, reasons: [], compatibility: 0.9 }));
const initial: DjSet = { id, name: "Saved journey", version: 1, revision: 4, status: "approved", approvedVersion: 1,
  updatedAt: "2026-12-01T10:00:00Z", requirements, tracks, warnings: [] };
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const nextName = (page: Page) => page.getByLabel("Set name", { exact: true });
const renameName = (page: Page) => page.getByLabel("New set name", { exact: true });
const paged = (items: unknown[]) => ({ items, pageNumber: 1, pageSize: 20, totalCount: items.length, totalPages: 1 });

async function mockNaming(page: Page, features = ["setNaming", "setDeletion", "setJourneys", "customEnergyCurves", "setHealth", "setAlternatives"]) {
  let release: (() => void) | undefined;
  const state = {
    saved: structuredClone(initial), generated: undefined as DjSet | undefined,
    writes: [] as { path: string; body: Record<string, unknown>; method: string }[],
    reads: 0, lists: 0, healthReads: 0, alternatives: 0, capabilityStatus: 200, capabilityReads: 0, features,
    jobStatus: "succeeded", jobCreates: 0, jobReads: 0,
    renameStatus: 200, actionStatus: 200, networkError: false, held: false, deleted: false,
    release: () => { state.held = false; release?.(); },
  };
  await page.route("http://localhost:5290/api/v1/**", async (route) => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname, method = request.method();
    const ok = (data: unknown) => route.fulfill({ json: { succeeded: true, data } });
    const problem = (status: number) => route.fulfill({ status, json: { code: status === 409 ? "revision_conflict" : "not_found",
      detail: status === 400 ? "Server says this name is invalid." : status === 404 ? "Set not found." : "This set changed elsewhere.",
      ...(status === 400 ? { errors: { name: ["Server says this name is invalid."] } } : {}) } });
    if (path.endsWith("/capabilities")) {
      state.capabilityReads++;
      return state.capabilityStatus === 200 ? ok({ enabledFeatures: state.features }) : problem(state.capabilityStatus);
    }
    if (path === "/api/v1/sets") { state.lists++; return ok(paged(state.deleted ? [] : [state.saved, ...(state.generated ? [state.generated] : [])])); }
    if (path === "/api/v1/tracks") return ok(paged([{ id: "extra", title: "Extra", artist: "Artist", bpm: 122, energy: 6 }]));
    if (path.endsWith("/energy-curves/presets")) return ok([{ curve: "gradualBuild", label: "Progressive build", exact: true,
      points: [{ at: 0, energy: 3 }, { at: 1, energy: 9 }] }]);
    if (path.endsWith("/versions")) return ok(Array.from({ length: state.saved.version! }, (_, index) => ({
      version: index + 1, status: index + 1 === state.saved.version ? state.saved.status
        : index + 1 === state.saved.approvedVersion ? "approved" : "draft", approvedAt: "2026-12-01T11:00:00Z" })));
    if (path.includes("/versions/") && method === "GET") {
      const version = Number(path.split("/").at(-1));
      return ok({ ...state.saved, version, tracks: version === state.saved.version ? state.saved.tracks : [...tracks].reverse() });
    }
    if (path.endsWith("/health")) { state.healthReads++; return ok({ setId: id, version: state.saved.version, tracks: [], transitions: [], warnings: [] }); }
    if (path.includes("/alternatives")) { state.alternatives++; return ok({ setId: id, version: state.saved.version,
      position: 1, currentTrackId: state.saved.tracks?.[0]?.trackId, items: [] }); }
    if (path === "/api/v1/jobs") return ok(paged([{ id: "job-1", status: "succeeded", resultSetId: state.generated?.id ?? id, progress: 100 }]));
    if (/\/jobs\/job-\d+$/.test(path)) {
      state.jobReads++;
      return ok({ id: path.split("/").at(-1), status: state.jobStatus,
        ...(state.jobStatus === "succeeded" ? { resultSetId: generatedId } : {}), progress: 100 });
    }
    if (path === `/api/v1/sets/${id}` && method === "GET") { state.reads++; return state.deleted ? problem(404) : ok(state.saved); }
    if (path === `/api/v1/sets/${generatedId}` && method === "GET") return ok(state.generated);
    if (method !== "GET") {
      const body = method === "DELETE" ? { expectedRevision: Number(url.searchParams.get("expectedRevision")) }
        : (request.postDataJSON() ?? {}) as Record<string, unknown>;
      state.writes.push({ path, body, method });
      if (state.held) await new Promise<void>((resolve) => { release = resolve; });
      if (path.endsWith("/cancel")) {
        state.jobStatus = "cancelled";
        return ok({ id: path.split("/").at(-2), status: "cancelled" });
      }
      if (path.endsWith("/name")) {
        if (state.networkError) return route.abort("failed");
        if (state.renameStatus !== 200) return problem(state.renameStatus);
        if (body.expectedRevision !== state.saved.revision) return problem(409);
        state.saved = { ...state.saved, name: body.name as string, revision: state.saved.revision! + 1 };
        return ok(state.saved);
      }
      if (path.endsWith("/journeys")) return ok({ drafts: [{ variant: "best", label: "Best match", tracks }] });
      if (path.endsWith("/generate") || path.endsWith("/set-generation-jobs")) {
        state.generated = { ...initial, id: generatedId, name: body.name as string | undefined ?? "House - Build - 60 min",
          requirements: body.requirements as SetRequirements };
        return path.endsWith("/set-generation-jobs") ? ok({ id: `job-${++state.jobCreates}`, status: "queued" }) : ok(state.generated);
      }
      if (state.actionStatus !== 200) return problem(state.actionStatus);
      if (body.expectedRevision !== state.saved.revision) return problem(409);
      if (method === "DELETE") { state.deleted = true; return route.fulfill({ status: 204 }); }
      if (path.endsWith("/tracks")) {
        state.saved = { ...state.saved, version: state.saved.version! + 1, revision: state.saved.revision! + 1,
          tracks: (body.orderedTrackIds as string[]).map((trackId, index) => ({
            ...state.saved.tracks!.find((track) => track.trackId === trackId)!, position: index + 1,
            isLocked: (body.lockedTrackIds as string[]).includes(trackId),
          })) };
      } else if (path.endsWith("/regenerate")) {
        state.saved = { ...state.saved, version: state.saved.version! + 1, revision: state.saved.revision! + 1,
          requirements: body.requirements as SetRequirements };
      } else if (path.endsWith("/approve")) {
        const version = Number(path.split("/").at(-2));
        state.saved = { ...state.saved, revision: state.saved.revision! + 1,
          status: version === state.saved.version ? "approved" : "draft", approvedVersion: version };
        // The backend returns the approved version, not the latest musical content.
        return ok({ ...state.saved, version, status: "approved",
          tracks: version === state.saved.version ? state.saved.tracks : [...tracks].reverse() });
      }
      return ok(state.saved);
    }
    return problem(404);
  });
  return state;
}

// Registers before the action and resolves only once that one dialog has been answered.
async function answerDialog(page: Page, action: () => Promise<unknown>, accept: boolean) {
  const answered = page.waitForEvent("dialog").then(async (dialog) => {
    const message = dialog.message();
    if (accept) await dialog.accept(); else await dialog.dismiss();
    return message;
  });
  await action();
  return answered;
}

async function openRename(page: Page, name = "Saved journey") {
  await button(page, `Rename ${name}`).click();
  await expect(renameName(page)).toBeFocused();
  await expect(renameName(page)).toHaveValue(name);
}
async function rename(page: Page, name: string) {
  await openRename(page); await renameName(page).fill(name); await renameName(page).press("Enter");
  await expect(heading(page, name)).toBeVisible();
  await expect(renameName(page)).toHaveCount(0);
}
async function refresh(page: Page, reconnect = false) {
  await page.clock.fastForward(16000);
  const response = page.waitForResponse((res) => new URL(res.url()).pathname === `/api/v1/sets/${id}` && res.request().method() === "GET");
  if (reconnect) {
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
  } else await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await response;
}

for (const draft of ["", "   ", "  My next journey  "]) {
  for (const flow of ["instant", "job", "journey"]) {
    test(`${flow} generation trims or omits ${JSON.stringify(draft)} and shows the server name`, async ({ page }) => {
      const state = await mockNaming(page, ["setNaming", "setJourneys", ...(flow === "job" ? ["setGenerationJobs"] : [])]);
      await page.goto("/builder");
      await expect(nextName(page)).toHaveValue("");
      await expect(page.getByText("Leave blank to name automatically", { exact: true })).toBeVisible();
      await nextName(page).fill(draft);
      if (flow === "journey") {
        await button(page, "Compare 3 journeys").click();
        await page.getByRole("article", { name: "Best match", exact: true }).getByRole("button", { name: "Save this journey", exact: true }).click();
      } else await button(page, "Generate set").click();
      const name = draft.trim() || "House - Build - 60 min";
      await expect(heading(page, name)).toBeVisible(); await expect(nextName(page)).toHaveValue("");
      const write = state.writes.find((item) => item.path.endsWith(flow === "job" ? "/set-generation-jobs" : "/generate"))!;
      expect(write.body).toEqual({ ...(draft.trim() ? { name: draft.trim() } : {}), requirements, ...(flow === "journey" ? { variant: "best" } : {}) });
      await page.goto("/sets"); await expect(heading(page, name)).toBeVisible();
      if (flow === "job") { await page.goto("/"); await expect(page.getByRole("region", { name: "Recent jobs", exact: true })).toContainText(name); }
    });
  }
}

test("legacy capability absence/loading/failure keeps required names and hides rename", async ({ page }) => {
  const state = await mockNaming(page, []);
  await page.goto("/builder"); await expect(nextName(page)).toHaveValue("Evening flow");
  await nextName(page).fill(""); await button(page, "Generate set").click(); expect(state.writes).toHaveLength(0);
  await nextName(page).fill("Evening flow"); await button(page, "Generate set").click();
  await expect(heading(page, "Evening flow")).toBeVisible();
  expect(state.writes[0]!.body).toEqual({ name: "Evening flow", requirements });
  await page.goto(`/builder/${id}`); await expect(nextName(page)).toHaveValue("Saved journey");
  await expect(button(page, "Rename Saved journey")).toHaveCount(0);
  await page.goto("/sets"); await expect(button(page, "Rename Saved journey")).toHaveCount(0);
  let releaseCapabilities!: () => void;
  const capabilitiesReady = new Promise<void>((resolve) => { releaseCapabilities = resolve; });
  await page.route("**/api/v1/capabilities", async (route) => {
    await capabilitiesReady; await route.fulfill({ json: { succeeded: true, data: { enabledFeatures: [] } } });
  });
  await page.goto("/builder"); await expect(nextName(page)).toHaveValue("Evening flow");
  await expect(nextName(page)).toHaveAttribute("required", "");
  const completed = page.waitForResponse("**/api/v1/capabilities"); releaseCapabilities(); await completed;
  await page.unroute("**/api/v1/capabilities");
  state.capabilityStatus = 404; await page.goto(`/builder/${id}`);
  await expect(nextName(page)).toHaveValue("Saved journey"); await expect(button(page, "Rename Saved journey")).toHaveCount(0);
});

for (const dirty of ["order", "curve", "locks", "requirements", "add/remove"]) {
  test(`rename preserves dirty ${dirty}, tab/search, next name and navigation protection`, async ({ page }) => {
    const state = await mockNaming(page);
    await page.goto(`/builder/${id}`); await expect(heading(page, "Saved journey")).toBeVisible();
    await expect(nextName(page)).toHaveValue(""); await nextName(page).fill("Next generation");
    if (dirty === "order") await button(page, "Move Opening down").click();
    if (dirty === "locks") await button(page, "Lock Opening").click();
    if (dirty === "requirements") await page.getByLabel("Mood", { exact: true }).fill("Late");
    if (dirty === "curve") {
      await page.getByRole("combobox", { name: "Curve source", exact: true }).selectOption("custom");
      await page.getByRole("spinbutton", { name: "Point 1 energy", exact: true }).fill("5");
    }
    if (dirty === "add/remove") {
      await button(page, "Remove Closing from set").click();
      await page.getByLabel("Add or replace a track", { exact: true }).fill("Extra");
      await button(page, "Artist — Extra · Add").click();
    }
    await page.getByLabel("Add or replace a track", { exact: true }).fill("Keep search");
    await page.getByRole("tab", { name: "Energy flow", exact: true }).click();
    const before = structuredClone(state.saved);
    await rename(page, "New title");
    expect(state.saved).toEqual({ ...before, name: "New title", revision: 5 });
    await expect(button(page, "Rename New title")).toBeFocused();
    await expect(nextName(page)).toHaveValue("Next generation");
    await expect(page.getByLabel("Add or replace a track", { exact: true })).toHaveValue("Keep search");
    await expect(page.getByRole("tab", { name: "Energy flow", exact: true })).toHaveAttribute("aria-selected", "true");
    if (dirty === "curve") await expect(page.getByRole("spinbutton", { name: "Point 1 energy", exact: true })).toHaveValue("5");
    if (dirty === "requirements") await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Late");
    await page.getByRole("tab", { name: "Set preview", exact: true }).click();
    if (dirty === "order") await expect(page.locator(".table-scroll tbody tr").first()).toContainText("Lift");
    if (dirty === "locks") await expect(button(page, "Unlock Opening")).toBeVisible();
    if (dirty === "add/remove") { await expect(button(page, "Remove Extra from set")).toBeVisible(); await expect(button(page, "Remove Closing from set")).toHaveCount(0); }
    const leave = () => savedSetsLink(page).click();
    if (dirty === "requirements") {
      page.on("dialog", () => { throw new Error("Form-only edits must not prompt on leaving"); });
      await leave();
    } else expect(await answerDialog(page, leave, false)).toContain("Leave this builder");
    await expect(page).toHaveURL(dirty === "requirements" ? "/sets" : `/builder/${id}`);
  });
}

test("rename then own save sends the new revision, clears tracks/locks and keeps curve/requirements", async ({ page }) => {
  const state = await mockNaming(page); await page.goto(`/builder/${id}`);
  await button(page, "Move Opening down").click(); await button(page, "Lock Opening").click();
  await page.getByLabel("Mood", { exact: true }).fill("Late");
  await page.getByRole("combobox", { name: "Curve source", exact: true }).selectOption("custom");
  await page.getByRole("spinbutton", { name: "Point 1 energy", exact: true }).fill("5");
  await rename(page, "New title"); await button(page, "Save changes").click();
  await expect(button(page, "Save changes")).toBeDisabled();
  await expect(button(page, "Discard changes")).toHaveCount(0);
  expect(state.writes[1]!.body).toEqual({ expectedRevision: 5, orderedTrackIds: ["track-1", "track-0", "track-2"], lockedTrackIds: ["track-0"] });
  await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Late");
  await expect(page.getByRole("spinbutton", { name: "Point 1 energy", exact: true })).toHaveValue("5");
  await button(page, "Regenerate unlocked").click();
  await expect(page.getByText("Unsaved curve changes", { exact: true })).toHaveCount(0);
  await expect(page.locator(".set-main p").filter({ hasText: /Version 3/ })).toBeVisible();
  expect(state.writes[2]!.body.expectedRevision).toBe(6);
  expect((state.writes[2]!.body.requirements as SetRequirements).mood).toBe("Late");
});

test("metadata-only background refresh keeps every edit and typed next-generation name", async ({ page }) => {
  await page.clock.install(); const state = await mockNaming(page); await page.goto(`/builder/${id}`);
  await button(page, "Move Opening down").click(); await button(page, "Lock Opening").click();
  await nextName(page).fill("Typed next name"); await page.getByLabel("Mood", { exact: true }).fill("Late");
  await page.getByRole("combobox", { name: "Curve source", exact: true }).selectOption("custom");
  await page.getByRole("spinbutton", { name: "Point 1 energy", exact: true }).fill("5");
  state.saved = { ...state.saved, name: "Remote name", revision: 5, status: "draft", approvedVersion: 1 };
  await refresh(page); await expect(heading(page, "Remote name")).toBeVisible();
  await expect(nextName(page)).toHaveValue("Typed next name"); await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Late");
  await expect(page.getByRole("spinbutton", { name: "Point 1 energy", exact: true })).toHaveValue("5");
  await expect(button(page, "Unlock Opening")).toBeVisible(); await expect(page.locator(".table-scroll tbody tr").first()).toContainText("Lift");
  await expect(page.getByText("This set changed elsewhere.", { exact: true })).toHaveCount(0);
  await button(page, "Save changes").click(); await expect(button(page, "Save changes")).toBeDisabled();
  expect(state.writes[0]!.body.expectedRevision).toBe(5);
});

for (const action of ["rename", "save", "regenerate", "approve", "background"]) {
  test(`${action} conflict with a newer musical version requires explicit reload confirmation`, async ({ page }) => {
    await page.clock.install(); const state = await mockNaming(page);
    state.saved.status = "draft";
    await page.goto(`/builder/${id}`); await expect(heading(page, "Saved journey")).toBeVisible();
    await nextName(page).fill("Next draft"); await page.getByLabel("Mood", { exact: true }).fill("Late");
    if (action === "rename" || action === "save" || action === "background") await button(page, "Move Opening down").click();
    if (action === "rename") { await openRename(page); await renameName(page).fill("My rename draft"); }
    state.saved = { ...state.saved, name: "Changed elsewhere", revision: 5, version: 2,
      tracks: [...state.saved.tracks!].reverse(), requirements: { ...requirements, mood: "Remote" } };
    if (action === "background") await refresh(page);
    else {
      await button(page, action === "rename" ? "Save name" : action === "save" ? "Save changes" : action === "approve" ? "Approve this version" : "Regenerate unlocked").click();
      await expect(page.getByRole("alert").first()).toContainText("changed elsewhere");
      expect(state.writes).toHaveLength(1);
    }
    await expect(heading(page, "Saved journey")).toBeVisible();
    const reload = () => button(page, "Reload latest data").first().click();
    expect(await answerDialog(page, reload, false)).toContain("discard unsaved track, lock, curve and requirement");
    await expect(heading(page, "Saved journey")).toBeVisible(); await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Late");
    await expect(nextName(page)).toHaveValue("Next draft");
    if (action === "rename") await expect(renameName(page)).toHaveValue("My rename draft");
    await answerDialog(page, reload, true);
    await expect(heading(page, "Changed elsewhere")).toBeVisible(); await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Remote");
    await expect(nextName(page)).toHaveValue("Next draft"); await expect(button(page, "Discard changes")).toHaveCount(0);
    if (action === "rename") await expect(renameName(page)).toHaveValue("My rename draft");
  });
}

test("rename conflict reload at the same version keeps edits and allows explicit retry", async ({ page }) => {
  const state = await mockNaming(page); await page.goto(`/builder/${id}`);
  await button(page, "Lock Opening").click(); await openRename(page); await renameName(page).fill("My title");
  state.saved = { ...state.saved, name: "Remote title", revision: 5 };
  await button(page, "Save name").click(); await expect(page.getByRole("alert")).toContainText("changed elsewhere");
  page.on("dialog", () => { throw new Error("Same-version reload must not confirm"); });
  await button(page, "Reload latest data").click(); await expect(heading(page, "Remote title")).toBeVisible();
  await expect(renameName(page)).toHaveValue("My title"); await expect(button(page, "Unlock Opening")).toBeVisible();
  expect(state.writes).toHaveLength(1); await renameName(page).press("Enter");
  await expect(heading(page, "My title")).toBeVisible(); expect(state.writes[1]!.body.expectedRevision).toBe(5);
});

for (const failure of [400, 404, 500, "network"] as const) {
  test(`rename ${failure} preserves the draft and dirty editor and never retries`, async ({ page }) => {
    const state = await mockNaming(page); await page.goto(`/builder/${id}`);
    await button(page, "Move Opening down").click(); await openRename(page); await renameName(page).fill("Keep this draft");
    if (failure === "network") state.networkError = true; else state.renameStatus = failure;
    await renameName(page).press("Enter");
    await expect(page.getByRole("alert")).toContainText(failure === 404 ? "This set no longer exists" : failure === 400 ? "Server says this name is invalid" : failure === "network" ? "Cannot reach MixPilot" : "changed elsewhere");
    await expect(renameName(page)).toHaveValue("Keep this draft"); await expect(page.locator(".table-scroll tbody tr").first()).toContainText("Lift");
    expect(state.writes).toHaveLength(1);
    if (failure === 404) { await expect(page.getByRole("alert").getByRole("link", { name: "Saved sets", exact: true })).toBeVisible(); }
    else {
      state.renameStatus = 200; state.networkError = false; await renameName(page).press("Enter");
      await expect(heading(page, "Keep this draft")).toBeVisible(); expect(state.writes).toHaveLength(2);
    }
  });
}

test("card rename patches cached/opened detail and conflict reload keeps its draft", async ({ page }) => {
  const state = await mockNaming(page); await page.goto(`/builder/${id}`); await expect(heading(page, "Saved journey")).toBeVisible();
  await page.getByRole("navigation", { name: "Main navigation", exact: true }).getByRole("link", { name: "Saved sets", exact: true }).click();
  await openRename(page); await renameName(page).fill("Card draft");
  state.saved = { ...state.saved, revision: 5, name: "Remote card" };
  await renameName(page).press("Enter"); await expect(page.getByRole("article").getByRole("alert")).toContainText("changed elsewhere");
  await button(page, "Reload latest data").click(); await expect(heading(page, "Remote card")).toBeVisible();
  await expect(renameName(page)).toHaveValue("Card draft");
  await renameName(page).press("Enter"); await expect(heading(page, "Card draft")).toBeVisible();
  await page.getByRole("link").filter({ has: heading(page, "Card draft") }).click();
  await expect(heading(page, "Card draft")).toBeVisible(); await expect(nextName(page)).toHaveValue("");
  await button(page, "Lock Opening").click(); await button(page, "Save changes").click();
  await expect(button(page, "Save changes")).toBeDisabled(); expect(state.writes.at(-1)!.body.expectedRevision).toBe(6);
});

test("successful card rename updates matching cached detail before it is opened again", async ({ page }) => {
  const state = await mockNaming(page); await page.goto(`/builder/${id}`);
  await expect(heading(page, "Saved journey")).toBeVisible(); expect(state.reads).toBe(1);
  await page.getByRole("navigation", { name: "Main navigation", exact: true }).getByRole("link", { name: "Saved sets", exact: true }).click();
  await rename(page, "Card title");
  // This client-side navigation uses the patched, fresh detail cache.
  await page.getByRole("link").filter({ has: heading(page, "Card title") }).click();
  await expect(heading(page, "Card title")).toBeVisible(); expect(state.reads).toBe(1);
  await button(page, "Lock Opening").click(); await button(page, "Save changes").click();
  await expect(button(page, "Save changes")).toBeDisabled(); expect(state.writes.at(-1)!.body.expectedRevision).toBe(5);
});

test("keyboard cancel/unchanged/validation, duplicate submission, serialization and 360px touch layout", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const state = await mockNaming(page); await page.goto(`/builder/${id}`);
  await button(page, "Rename Saved journey").focus(); await page.keyboard.press("Enter");
  await expect(renameName(page)).toBeFocused(); await page.keyboard.press("Escape");
  await expect(button(page, "Rename Saved journey")).toBeFocused(); expect(state.writes).toHaveLength(0);
  await openRename(page); await renameName(page).fill("  Saved journey  "); await renameName(page).press("Enter");
  await expect(renameName(page)).toHaveCount(0); expect(state.writes).toHaveLength(0);
  await openRename(page); await renameName(page).fill("   "); await renameName(page).press("Enter");
  await expect(page.getByRole("alert")).toContainText("Enter a set name"); expect(state.writes).toHaveLength(0);
  await expect(renameName(page)).toHaveAttribute("maxlength", "150");
  await renameName(page).fill("x".repeat(150)); state.held = true;
  await page.getByRole("form", { name: "Rename set", exact: true }).evaluate((form) => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  await expect.poll(() => state.writes.length).toBe(1);
  await expect(button(page, "Generate new set")).toBeDisabled(); await expect(button(page, "Regenerate unlocked")).toBeDisabled();
  await expect(button(page, "Delete set")).toBeDisabled(); await expect(button(page, "Approve this version")).toBeDisabled();
  state.release(); await expect(heading(page, "x".repeat(150))).toBeVisible();
  await expect(button(page, `Rename ${"x".repeat(150)}`)).toBeFocused();
  expect(state.saved.version).toBe(1); expect(state.saved.approvedVersion).toBe(1); expect(state.saved.status).toBe("approved");
  expect(state.saved.updatedAt).toBe(initial.updatedAt);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const target = button(page, `Rename ${"x".repeat(150)}`); const box = await target.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44); expect(box!.height).toBeGreaterThanOrEqual(44);
  if (info.project.name === "mobile-web") await target.tap(); else await target.click();
  await expect(renameName(page)).toBeFocused();
});

for (const action of ["save", "regenerate", "approve", "delete"]) {
  test(`rename then ${action} uses the new revision and blocks rename while pending`, async ({ page }) => {
    const state = await mockNaming(page); state.saved.status = "draft";
    await page.goto(`/builder/${id}`);
    if (action === "save") await button(page, "Lock Opening").click();
    await rename(page, "New title");
    state.held = true;
    if (action === "delete") page.once("dialog", (dialog) => dialog.accept());
    await button(page, action === "save" ? "Save changes" : action === "delete" ? "Delete set" : action === "approve" ? "Approve this version" : "Regenerate unlocked").click();
    await expect.poll(() => state.writes.length).toBe(2);
    await expect(button(page, "Rename New title")).toBeDisabled();
    expect(state.writes[1]!.body.expectedRevision).toBe(5); state.release();
    if (action === "delete") await expect(page).toHaveURL("/sets");
    else await expect(button(page, "Rename New title")).toBeEnabled();
  });
}

test("clean newer version rehydrates on reconnect, retaining only the next generation name", async ({ page }) => {
  await page.clock.install(); const state = await mockNaming(page); await page.goto(`/builder/${id}`);
  await expect(heading(page, "Saved journey")).toBeVisible(); await nextName(page).fill("Next journey");
  state.saved = { ...state.saved, revision: 5, version: 2, name: "External version",
    requirements: { ...requirements, mood: "Remote" }, tracks: [...tracks].reverse() };
  page.on("dialog", () => { throw new Error("Clean version refresh must not confirm"); });
  await refresh(page, true); await expect(heading(page, "External version")).toBeVisible();
  await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Remote");
  await expect(page.locator(".table-scroll tbody tr").first()).toContainText("Closing");
  await expect(nextName(page)).toHaveValue("Next journey");
});

test("renaming refreshes health and open suggestions without a false conflict and preserves history", async ({ page }) => {
  const state = await mockNaming(page); await page.goto(`/builder/${id}`);
  await button(page, "Suggest alternatives for Opening").click();
  await expect(page.getByRole("region", { name: "Suggested alternatives", exact: true })).toBeVisible();
  const approvalTime = await page.getByText(/^Approved /).innerText();
  const healthReads = state.healthReads, alternatives = state.alternatives;
  await rename(page, "New title");
  await expect.poll(() => state.healthReads).toBeGreaterThan(healthReads);
  await expect.poll(() => state.alternatives).toBeGreaterThan(alternatives);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Set version", exact: true }).selectOption("1");
  await button(page, "Rename New title").click(); await renameName(page).fill("History title");
  await renameName(page).press("Enter"); await expect(heading(page, "History title")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Set version", exact: true })).toHaveValue("1");
  await expect(page.getByText(/^Approved /)).toHaveText(approvalTime);
  expect(state.saved.updatedAt).toBe(initial.updatedAt); expect(state.saved.version).toBe(1);
});

test("invalid generation and rename names are refused; comparing journeys needs no name", async ({ page }) => {
  const state = await mockNaming(page); await page.goto(`/builder/${id}`);
  for (const invalid of ["x".repeat(151), "bad\u007fname"]) {
    await nextName(page).evaluate((input: HTMLInputElement) => { input.maxLength = 1000; });
    await nextName(page).fill(invalid); await button(page, "Generate new set").click();
    await expect(page.getByRole("alert")).toContainText(invalid.length > 150 ? "at most 150" : "control characters");
    expect(state.writes).toHaveLength(0);
  }
  await button(page, "Compare 3 journeys").click();
  await expect(page.getByRole("article", { name: "Best match", exact: true })).toBeVisible();
  expect(state.writes).toHaveLength(1); expect(state.writes[0]!.body).toEqual(requirements);
  await openRename(page);
  await renameName(page).evaluate((input: HTMLInputElement) => { input.maxLength = 1000; });
  await renameName(page).fill("x".repeat(151)); await button(page, "Save name").click();
  await expect(page.getByRole("alert")).toContainText("at most 150"); expect(state.writes).toHaveLength(1);
});

const savedSetsLink = (page: Page) => page.getByRole("navigation", { name: "Main navigation", exact: true })
  .getByRole("link", { name: "Saved sets", exact: true });
const generationWrites = (state: Awaited<ReturnType<typeof mockNaming>>) => state.writes.filter((write) =>
  write.path.endsWith("/generate") || write.path.endsWith("/set-generation-jobs"));

for (const naming of [false, true]) {
  for (const dirty of ["order", "locks"]) {
    for (const flow of ["instant", "job", "journey"]) {
      test(`${flow}, naming=${naming}, dirty ${dirty}: cancel keeps edits; accept sends once and prompts once`, async ({ page }) => {
        const state = await mockNaming(page, ["customEnergyCurves", "setJourneys",
          ...(naming ? ["setNaming"] : []), ...(flow === "job" ? ["setGenerationJobs"] : [])]);
        await page.goto(`/builder/${id}`); await expect(heading(page, "Saved journey")).toBeVisible();
        await expect(nextName(page)).toHaveValue(naming ? "" : "Saved journey");
        await nextName(page).fill("My generated set");
        await page.getByLabel("Mood", { exact: true }).fill("Keep requirements");
        await page.getByRole("combobox", { name: "Curve source", exact: true }).selectOption("custom");
        await page.getByLabel("Point 1 energy", { exact: true }).fill("5");
        await button(page, dirty === "order" ? "Move Opening down" : "Lock Opening").click();
        let prompts = 0;
        let accept = false;
        page.on("dialog", async (dialog) => {
          prompts++;
          expect(dialog.message()).toContain("discard unsaved track and lock changes");
          expect(generationWrites(state)).toHaveLength(0); // The confirmation precedes every generation request.
          if (accept) await dialog.accept(); else await dialog.dismiss();
        });
        if (flow === "journey") {
          await button(page, "Compare 3 journeys").click();
          await expect(page.getByRole("article", { name: "Best match", exact: true })).toBeVisible();
          expect(prompts).toBe(0); // Comparing never discards anything.
        }
        const submit = flow === "journey"
          ? page.getByRole("article", { name: "Best match", exact: true }).getByRole("button", { name: "Save this journey", exact: true })
          : button(page, "Generate new set");
        await submit.click();
        await expect(page).toHaveURL(`/builder/${id}`);
        expect(prompts).toBe(1); expect(generationWrites(state)).toHaveLength(0);
        await expect(nextName(page)).toHaveValue("My generated set");
        await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Keep requirements");
        await expect(page.getByLabel("Point 1 energy", { exact: true })).toHaveValue("5");
        if (dirty === "order") await expect(page.locator(".table-scroll tbody tr").first()).toContainText("Lift");
        else await expect(button(page, "Unlock Opening")).toBeVisible();
        await expect(button(page, "Discard changes")).toBeVisible();
        accept = true;
        if (flow === "journey") await submit.evaluate((element: HTMLButtonElement) => { element.click(); element.click(); });
        else await page.locator("form.builder-controls").evaluate((form) => {
          form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
          form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        });
        await expect(page).toHaveURL(`/builder/${generatedId}`);
        await expect(heading(page, "My generated set")).toBeVisible();
        expect(prompts).toBe(2); expect(generationWrites(state)).toHaveLength(1);
        expect(generationWrites(state)[0]!.body).toMatchObject({ name: "My generated set" });
      });
    }
  }
}

test("invalid generation validates before discard; curve-only generation has no prompt", async ({ page }) => {
  const state = await mockNaming(page);
  await page.goto(`/builder/${id}`); await button(page, "Lock Opening").click();
  page.on("dialog", () => { throw new Error("Validation and curve-only generation must not confirm"); });
  await nextName(page).fill("bad\u007fname"); await button(page, "Generate new set").click();
  await expect(page.getByRole("alert")).toContainText("control characters");
  expect(generationWrites(state)).toHaveLength(0); await expect(button(page, "Unlock Opening")).toBeVisible();
  await button(page, "Discard changes").click(); await nextName(page).fill("");
  await page.getByRole("combobox", { name: "Curve source", exact: true }).selectOption("custom");
  await page.getByLabel("Point 1 energy", { exact: true }).fill("5");
  await button(page, "Generate new set").click(); await expect(page).toHaveURL(`/builder/${generatedId}`);
  expect(generationWrites(state)).toHaveLength(1);
});

test("dirty tracks still guard leaving during an active job and after its polling cap", async ({ page }) => {
  await page.clock.install();
  const state = await mockNaming(page, ["setNaming", "setGenerationJobs"]); state.jobStatus = "running";
  await page.goto(`/builder/${id}`); await button(page, "Lock Opening").click();
  page.once("dialog", (dialog) => dialog.accept()); await button(page, "Generate new set").click();
  await expect(page.getByText("Status: running", { exact: false })).toBeVisible();
  let prompts = 0;
  page.on("dialog", async (dialog) => { prompts++; expect(dialog.message()).toContain("Leave this builder"); await dialog.dismiss(); });
  await savedSetsLink(page).click(); await expect.poll(() => prompts).toBe(1); await expect(page).toHaveURL(`/builder/${id}`);
  // After the cap editing resumes. A new edit revokes the earlier discard confirmation.
  await page.clock.fastForward(300_001);
  await expect(page.getByText("Still running; check Recent jobs on the dashboard.")).toBeVisible();
  await button(page, "Move Opening down").click();
  await savedSetsLink(page).click(); await expect.poll(() => prompts).toBe(2);
  await expect(page).toHaveURL(`/builder/${id}`); await expect(button(page, "Unlock Opening")).toBeVisible();
});

for (const dirty of ["order", "locks", "curve", "none"]) {
  test(`running job then success, dirty ${dirty}: opens the set without a second prompt and guards it again`, async ({ page }) => {
    await page.clock.install();
    const state = await mockNaming(page, ["customEnergyCurves", "setNaming", "setGenerationJobs"]); state.jobStatus = "running";
    await page.goto(`/builder/${id}`); await expect(heading(page, "Saved journey")).toBeVisible();
    if (dirty === "order") await button(page, "Move Opening down").click();
    if (dirty === "locks") await button(page, "Lock Opening").click();
    if (dirty === "curve") {
      await page.getByRole("combobox", { name: "Curve source", exact: true }).selectOption("custom");
      await page.getByRole("spinbutton", { name: "Point 1 energy", exact: true }).fill("5");
    }
    const prompts: string[] = [];
    page.on("dialog", async (dialog) => {
      prompts.push(dialog.message());
      if (dialog.message().startsWith("Generate a new set")) await dialog.accept(); else await dialog.dismiss();
    });
    await button(page, "Generate new set").click();
    await expect(page.getByText("Status: running", { exact: false })).toBeVisible();
    state.jobStatus = "succeeded"; await page.clock.fastForward(2_000);
    await expect(page).toHaveURL(`/builder/${generatedId}`);
    await expect(heading(page, "House - Build - 60 min")).toBeVisible();
    const confirmed = dirty === "order" || dirty === "locks" ? ["Generate a new set and discard unsaved track and lock changes?"] : [];
    expect(prompts).toEqual(confirmed);
    expect(generationWrites(state)).toHaveLength(1);
    // The confirmation covered that one navigation only.
    await button(page, "Lock Opening").click();
    await savedSetsLink(page).click();
    await expect.poll(() => prompts).toEqual([...confirmed, "Leave this builder and discard unsaved changes?"]);
    await expect(page).toHaveURL(`/builder/${generatedId}`);
  });
}

for (const outcome of ["failed", "cancelled"]) {
  test(`${outcome} job leaves no navigation bypass for unsaved edits`, async ({ page }) => {
    await page.clock.install();
    const state = await mockNaming(page, ["setNaming", "setGenerationJobs"]); state.jobStatus = "running";
    await page.goto(`/builder/${id}`); await button(page, "Lock Opening").click();
    await answerDialog(page, () => button(page, "Generate new set").click(), true);
    await expect(page.getByText("Status: running", { exact: false })).toBeVisible();
    if (outcome === "failed") { state.jobStatus = "failed"; await page.clock.fastForward(2_000); }
    else await button(page, "Cancel job").click();
    await expect(page.getByText(`Status: ${outcome}`, { exact: false })).toBeVisible();
    expect(await answerDialog(page, () => savedSetsLink(page).click(), false)).toContain("Leave this builder");
    await expect(page).toHaveURL(`/builder/${id}`);
    await expect(button(page, "Unlock Opening")).toBeVisible();
    expect(generationWrites(state)).toHaveLength(1);
  });
}

for (const outcome of ["timeout", "failed", "cancelled", "succeeded"]) {
  test(`job ${outcome} permits a new submission; active/submitting jobs refuse duplicates`, async ({ page }) => {
    await page.clock.install();
    const state = await mockNaming(page, ["setNaming", "setGenerationJobs"]);
    state.jobStatus = outcome === "failed" ? "failed" : outcome === "succeeded" ? "succeeded" : "running";
    await page.goto("/builder"); await expect(nextName(page)).toHaveValue("");
    state.held = true;
    const submitTwice = () => page.locator("form.builder-controls").evaluate((form) => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await submitTwice(); await expect.poll(() => generationWrites(state).length).toBe(1);
    await expect(button(page, "Building your set…")).toBeDisabled();
    state.release();
    if (outcome === "succeeded") await expect(page).toHaveURL(`/builder/${generatedId}`);
    else if (outcome === "failed") await expect(page.getByText("Status: failed", { exact: false })).toBeVisible();
    else {
      await expect(page.getByText("Status: running", { exact: false })).toBeVisible();
      await submitTwice(); expect(generationWrites(state)).toHaveLength(1);
      if (outcome === "timeout") {
        await page.clock.fastForward(300_001);
        await expect(page.getByText("Still running; check Recent jobs on the dashboard.")).toBeVisible();
        const polls = state.jobReads; await page.clock.fastForward(10_000); expect(state.jobReads).toBe(polls);
      } else {
        await button(page, "Cancel job").click(); await expect(page.getByText("Status: cancelled", { exact: false })).toBeVisible();
      }
    }
    expect(generationWrites(state)).toHaveLength(1); // Terminal/capped states do not automatically retry.
    state.jobStatus = "running";
    await button(page, outcome === "succeeded" ? "Generate new set" : "Generate set").click();
    await expect.poll(() => generationWrites(state).length).toBe(2);
    await expect(page.getByText("Status: running", { exact: false })).toBeVisible();
    await submitTwice(); expect(generationWrites(state)).toHaveLength(2);
  });
}

for (const action of ["save", "regenerate", "rename", "delete", "approve-latest"]) {
  test(`approve older version keeps latest content and dirty curve; ${action} uses its new revision`, async ({ page }) => {
    const state = await mockNaming(page);
    state.saved = { ...state.saved, version: 3, revision: 6, approvedVersion: 3 };
    await page.goto(`/builder/${id}`); await expect(heading(page, "Saved journey")).toBeVisible();
    await page.getByLabel("Mood", { exact: true }).fill("Keep requirement");
    await page.getByRole("combobox", { name: "Curve source", exact: true }).selectOption("custom");
    await page.getByLabel("Point 1 energy", { exact: true }).fill("5");
    await page.getByLabel("Set version", { exact: true }).selectOption("1");
    await expect(page.locator(".set-main p").filter({ hasText: /Version 1/ })).toContainText("Approved version: 3");
    const reads = state.reads;
    await button(page, "Approve this version").click();
    await expect(page.locator(".set-main p").filter({ hasText: /Version 1/ })).toContainText("Approved version: 1");
    await expect(button(page, "Approve this version")).toBeDisabled();
    await expect.poll(() => state.reads).toBeGreaterThan(reads);
    await expect(page.getByLabel("Set version", { exact: true })).toHaveValue("1");
    await expect(page.getByLabel("Point 1 energy", { exact: true })).toHaveValue("5");
    await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Keep requirement");
    await page.getByLabel("Set version", { exact: true }).selectOption("");
    await expect(page.locator(".set-main p").filter({ hasText: /Version 3/ })).toContainText("draft");
    await expect(page.locator(".table-scroll tbody tr").first()).toContainText("Opening");
    await expect(page.locator(".table-scroll tbody tr").last()).toContainText("Closing");
    expect(state.saved.tracks).toEqual(tracks);
    if (action === "save") { await button(page, "Lock Opening").click(); await button(page, "Save changes").click(); }
    else if (action === "regenerate") await button(page, "Regenerate unlocked").click();
    else if (action === "rename") await rename(page, "Approved earlier");
    else if (action === "approve-latest") {
      await button(page, "Approve this version").click();
      await expect(page.locator(".set-main p").filter({ hasText: /Version 3/ })).toContainText("Approved version: 3");
      await expect(button(page, "Approve this version")).toBeDisabled();
    } else {
      page.on("dialog", (dialog) => dialog.accept()); await button(page, "Delete set").click();
      await expect(page).toHaveURL("/sets");
    }
    await expect.poll(() => state.writes.length).toBe(2);
    expect(state.writes[0]!.path).toContain("/versions/1/approve");
    expect(state.writes[0]!.body.expectedRevision).toBe(6);
    expect(state.writes[1]!.body.expectedRevision).toBe(7);
    if (action !== "regenerate" && action !== "delete") await expect(page.getByLabel("Point 1 energy", { exact: true })).toHaveValue("5");
  });
}

for (const location of ["builder", "sets"]) {
  test(`${location}: failed and repeated capability refreshes preserve naming drafts`, async ({ page }) => {
    await page.clock.install(); const state = await mockNaming(page);
    await page.goto(location === "builder" ? `/builder/${id}` : "/sets");
    await expect(button(page, "Rename Saved journey")).toBeVisible();
    if (location === "builder") await nextName(page).fill("Typed generation");
    await openRename(page); await renameName(page).fill("Typed rename");
    for (const status of [403, 200, 200]) {
      state.capabilityStatus = status; const reads = state.capabilityReads;
      await page.clock.fastForward(16000);
      const response = page.waitForResponse("**/api/v1/capabilities");
      await page.evaluate(() => { window.dispatchEvent(new Event("offline")); window.dispatchEvent(new Event("online")); });
      await response; await expect.poll(() => state.capabilityReads).toBeGreaterThan(reads);
      await expect(renameName(page)).toHaveValue("Typed rename");
      if (location === "builder") await expect(nextName(page)).toHaveValue("Typed generation");
    }
  });
}

for (const firstResponse of ["failure", "no-naming"]) {
  test(`capabilities ${firstResponse}: legacy until a successful naming response, typed name retained`, async ({ page }) => {
    await page.clock.install(); const state = await mockNaming(page, []);
    if (firstResponse === "failure") state.capabilityStatus = 403;
    await page.goto(`/builder/${id}`); await expect(nextName(page)).toHaveValue("Saved journey");
    await expect(nextName(page)).toHaveAttribute("required", "");
    await expect(button(page, "Rename Saved journey")).toHaveCount(0);
    await nextName(page).fill("Keep typed name");
    state.capabilityStatus = 200; state.features = ["setNaming"];
    await refresh(page, true);
    await expect(button(page, "Rename Saved journey")).toBeVisible();
    await expect(nextName(page)).toHaveValue("Keep typed name");
    state.features = []; await refresh(page);
    await expect(button(page, "Rename Saved journey")).toHaveCount(0);
    await expect(nextName(page)).toHaveValue("Keep typed name");
    await expect(nextName(page)).toHaveAttribute("required", "");
    await savedSetsLink(page).click(); await expect(button(page, "Rename Saved journey")).toHaveCount(0);
  });
}

for (const blank of [false, true]) {
  test(`form-only edits have no leave/unload guard, blank builder=${blank}`, async ({ page }) => {
    const state = await mockNaming(page);
    // Match the unchanged workflows fixture: absent optional fields are equivalent to null.
    delete state.saved.requirements!.mood; delete state.saved.requirements!.hasVocals;
    await page.goto(`/builder/${id}`); await expect(heading(page, "Saved journey")).toBeVisible();
    page.on("dialog", () => { throw new Error("Form-only changes must not prompt"); });
    if (blank) {
      await page.getByRole("navigation", { name: "Main navigation", exact: true })
        .getByRole("link", { name: "AI Set Builder", exact: true }).click();
      await expect(page).toHaveURL("/builder");
    }
    await page.getByLabel("Mood", { exact: true }).fill("Next requirements");
    const blocked = await page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented;
    });
    expect(blocked).toBe(false);
    await savedSetsLink(page).click(); await expect(page).toHaveURL("/sets");
  });
}

test("form-only edits still protect against an external newer version", async ({ page }) => {
  await page.clock.install(); const state = await mockNaming(page); await page.goto(`/builder/${id}`);
  await page.getByLabel("Mood", { exact: true }).fill("Keep local mood");
  state.saved = { ...state.saved, version: 2, revision: 5, tracks: [...tracks].reverse() };
  await refresh(page); await expect(page.getByRole("alert")).toContainText("This set changed elsewhere");
  await expect(page.locator(".set-main p").filter({ hasText: /Version 1/ })).toBeVisible();
  await expect(page.locator(".table-scroll tbody tr").first()).toContainText("Opening");
  await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Keep local mood");
  const reload = () => button(page, "Reload latest data").click();
  await answerDialog(page, reload, false);
  await expect(page.getByLabel("Mood", { exact: true })).toHaveValue("Keep local mood");
  await answerDialog(page, reload, true);
  await expect(page.locator(".set-main p").filter({ hasText: /Version 2/ })).toBeVisible();
  await expect(page.locator(".table-scroll tbody tr").first()).toContainText("Closing");
});

test("Set name has the exact accessible name and a separate linked description; rename announces only success", async ({ page }) => {
  await mockNaming(page); await page.goto(`/builder/${id}`);
  await expect(nextName(page)).toHaveAccessibleName("Set name");
  await expect(nextName(page)).toHaveAccessibleDescription("Leave blank to name automatically");
  const hintId = await nextName(page).getAttribute("aria-describedby"); expect(hintId).toBeTruthy();
  expect(await nextName(page).evaluate((input) => input.closest("label")?.contains(document.getElementById(input.getAttribute("aria-describedby")!)!))).toBe(false);
  const announcement = page.locator(".set-rename [role=status]");
  await expect(announcement).toHaveCount(1); await expect(announcement).toBeEmpty();
  await expect(page.locator(".set-rename .success")).toHaveCount(0);
  await rename(page, "Announced title"); await expect(announcement).toHaveClass("success");
  await expect(announcement).toHaveText("Set renamed to Announced title.");
});

test("card rename of an externally deleted set removes the card and keeps a page-level explanation", async ({ page }) => {
  const state = await mockNaming(page); await page.goto("/sets"); await openRename(page);
  await renameName(page).fill("Deleted elsewhere"); state.deleted = true; state.renameStatus = 404;
  const lists = state.lists; await renameName(page).press("Enter");
  await expect.poll(() => state.lists).toBeGreaterThan(lists);
  await expect(page.locator("article.saved-set")).toHaveCount(0);
  await expect(heading(page, "Saved journey")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveText("This set no longer exists.");
});
