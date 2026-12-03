import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const setId = "33333333-3333-4333-8333-333333333333";
const setUrl = `/builder/${setId}`;
const first = { trackId: "11111111-1111-4111-8111-111111111111", position: 1,
  title: "Été", artist: "夜", durationSeconds: 300, bpm: 122, musicalKey: "8A",
  energy: 6, isLocked: false, reasons: [] };
const second = { ...first, trackId: "22222222-2222-4222-8222-222222222222",
  position: 2, title: "Missing", artist: "Other" };
const playlistContent = {
  m3u8: "#EXTM3U\n#EXTINF:300,夜 - Été\nC:\\Music\\Été.mp3\n",
  rekordbox: '<?xml version="1.0" encoding="utf-8"?><DJ_PLAYLISTS><COLLECTION Entries="1"><TRACK TrackID="1" Name="Été" Artist="夜" Location="file://localhost/C:/Music/%C3%89t%C3%A9.mp3" /></COLLECTION></DJ_PLAYLISTS>',
};

async function mockExportApi(page: Page, options: {
  enabled?: boolean; approvedVersion?: number; skipped?: boolean;
} = {}) {
  let set = { id: setId, revision: 1, version: 2, name: "Evening flow",
    approvedVersion: options.approvedVersion ?? null, status: "draft",
    requirements: { durationSeconds: 3600, minBpm: 120, maxBpm: 126, territory: "HU",
      energyCurve: "gradualBuild", mode: "planning", excludedTrackIds: [] },
    tracks: [first, second], warnings: [] };
  const state = { exports: [] as URLSearchParams[] };
  await page.route("http://localhost:5290/api/v1/**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const ok = (data: unknown) => route.fulfill({ json: { succeeded: true, data } });
    if (path.endsWith("/capabilities")) return ok({
      enabledFeatures: options.enabled === false ? ["personalLibrary"] : ["personalLibrary", "djSoftwareExport"],
    });
    if (path.endsWith("/export")) {
      state.exports.push(url.searchParams);
      const format = url.searchParams.get("format") as keyof typeof playlistContent;
      const version = Number(url.searchParams.get("version") ?? set.approvedVersion ?? set.version);
      return ok({ setId, version, format, content: playlistContent[format], includedCount: 1,
        mediaType: format === "m3u8" ? "audio/x-mpegurl" : "application/xml",
        fileName: `Evening flow v${version}.${format === "m3u8" ? "m3u8" : "xml"}`,
        skippedTracks: options.skipped ? [second] : [],
      });
    }
    if (path.endsWith("/versions")) return ok([
      { version: 1, status: options.approvedVersion === 1 ? "approved" : "draft" },
      { version: 2, status: options.approvedVersion === 2 ? "approved" : "draft" },
    ]);
    if (path.endsWith("/versions/1")) return ok({ ...set, version: 1 });
    if (path.endsWith("/approve")) {
      set = { ...set, revision: set.revision + 1, approvedVersion: 2, status: "approved" };
      return ok(set);
    }
    if (path.endsWith("/regenerate") || (path.endsWith("/tracks") && request.method() === "PUT")) {
      set = { ...set, version: set.version + 1, revision: set.revision + 1 };
      return ok(set);
    }
    if (path === `/api/v1/sets/${setId}`) return ok(set);
    return route.fulfill({ status: 404, json: { code: "not_found", detail: "Not found" } });
  });
  return state;
}

test("set export controls are hidden without the capability", async ({ page }) => {
  const state = await mockExportApi(page, { enabled: false });
  await page.goto(setUrl);
  await expect(page.getByRole("button", { name: "Approve this version", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Export set", exact: true })).toHaveCount(0);
  expect(state.exports).toEqual([]);
});

for (const format of ["m3u8", "rekordbox"] as const) {
  test(`set export downloads ${format} with the server filename and UTF-8 content`, async ({ page }, testInfo) => {
    const state = await mockExportApi(page);
    await page.goto(setUrl);
    const panel = page.getByRole("region", { name: "Export set", exact: true });
    await expect(panel).toContainText("Exports latest version 2");
    const downloadEvent = page.waitForEvent("download");
    await panel.getByRole("button", { name: format === "m3u8" ? "Export M3U8" : "Export Rekordbox XML", exact: true }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toBe(`Evening flow v2.${format === "m3u8" ? "m3u8" : "xml"}`);
    const path = testInfo.outputPath(download.suggestedFilename());
    await download.saveAs(path);
    expect(await readFile(path, "utf8")).toBe(playlistContent[format]);
    await expect(panel.getByRole("status")).toHaveText("Exported 1 tracks.");
    expect(state.exports.map((query) => Object.fromEntries(query))).toEqual([{ format }]);
    expect(await page.evaluate(() => document.querySelectorAll('a[download]').length)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("set export uses the approved default and the explicitly selected historical version", async ({ page }) => {
  const state = await mockExportApi(page, { approvedVersion: 2 });
  await page.goto(setUrl);
  const panel = page.getByRole("region", { name: "Export set", exact: true });
  await expect(panel).toContainText("Exports approved version 2");
  const approvedDownload = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export M3U8", exact: true }).click();
  expect((await approvedDownload).suggestedFilename()).toBe("Evening flow v2.m3u8");
  await expect(panel.getByRole("status")).toContainText("Exported 1 tracks.");
  expect(state.exports[0]?.has("version")).toBe(false);
  await page.getByLabel("Set version", { exact: true }).selectOption("1");
  await expect(panel).toContainText("Exports version 1");
  await expect(page.getByRole("button", { name: "Move Été down", exact: true })).toHaveCount(0);
  const historicalDownload = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export Rekordbox XML", exact: true }).click();
  expect((await historicalDownload).suggestedFilename()).toBe("Evening flow v1.xml");
  await expect(panel.getByRole("status")).toContainText("Exported 1 tracks.");
  expect(Object.fromEntries(state.exports[1]!)).toEqual({ format: "rekordbox", version: "1" });
  await page.getByLabel("Set version", { exact: true }).selectOption("");
  await expect(panel).toContainText("Exports approved version 2");
  await expect(panel.getByRole("status")).toHaveCount(0);
});

test("set export is disabled for unsaved edits and restored after discarding", async ({ page }) => {
  const state = await mockExportApi(page);
  await page.goto(setUrl);
  const panel = page.getByRole("region", { name: "Export set", exact: true });
  await expect(panel.getByRole("button", { name: "Export M3U8", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Move Été down", exact: true }).click();
  await expect(panel).toContainText("Save or discard changes to export");
  await expect(panel.getByRole("button", { name: "Export M3U8", exact: true })).toBeDisabled();
  await expect(panel.getByRole("button", { name: "Export Rekordbox XML", exact: true })).toBeDisabled();
  expect(state.exports).toEqual([]);
  await page.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Export M3U8", exact: true })).toBeEnabled();
  await expect(panel.getByRole("button", { name: "Export Rekordbox XML", exact: true })).toBeEnabled();
  await expect(panel).not.toContainText("Save or discard changes to export");
});

for (const action of ["save", "regenerate", "approve"] as const) {
  test(`set export waits while ${action} is pending`, async ({ page }) => {
    await mockExportApi(page);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const endpoint = action === "save" ? "tracks" : action === "regenerate" ? "regenerate" : "versions/2/approve";
    await page.route(`**/api/v1/sets/${setId}/${endpoint}`, async (route) => {
      await pending;
      await route.fallback();
    });
    await page.goto(setUrl);
    const panel = page.getByRole("region", { name: "Export set", exact: true });
    await expect(panel.getByRole("button", { name: "Export M3U8", exact: true })).toBeEnabled();
    if (action === "save") await page.getByRole("button", { name: "Lock Été", exact: true }).click();
    const button = action === "save" ? "Save changes" : action === "regenerate" ? "Regenerate unlocked" : "Approve this version";
    await page.getByRole("button", { name: button, exact: true }).click();
    try {
      await expect(page.getByRole("button", { name: action === "save" ? "Saving…" : action === "regenerate" ? "Regenerating…" : "Approving…", exact: true })).toBeVisible();
      await expect(panel.getByRole("button", { name: "Export M3U8", exact: true })).toBeDisabled();
      await expect(panel.getByRole("button", { name: "Export Rekordbox XML", exact: true })).toBeDisabled();
    } finally { release(); }
    await expect(panel.getByRole("button", { name: "Export M3U8", exact: true })).toBeEnabled();
    await expect(panel).toContainText(action === "approve" ? "Exports approved version 2" : "Exports latest version 3");
  });
}

test("set export reports the skipped positions, artists and titles", async ({ page }) => {
  await mockExportApi(page, { skipped: true });
  await page.goto(setUrl);
  const panel = page.getByRole("region", { name: "Export set", exact: true });
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export M3U8", exact: true }).click();
  await download;
  await expect(panel.getByRole("status")).toContainText("Exported 1 tracks.");
  await expect(panel.getByRole("status")).toContainText("1 tracks were not included because they have no file location:");
  await expect(panel.getByRole("listitem")).toHaveText("#2 Other – Missing");
});

for (const failure of [
  { status: 422, code: "export_no_file_locations", detail: "No locations.",
    message: "None of this set's tracks has a file location. Import your library from Rekordbox to export playlists." },
  { status: 404, code: "not_found", detail: "This saved version no longer exists.",
    message: "This saved version no longer exists." },
]) {
  test(`set export explains ${failure.status} ${failure.code}`, async ({ page }) => {
    await mockExportApi(page);
    let requests = 0;
    await page.route(`**/api/v1/sets/${setId}/export?*`, (route) => {
      requests++;
      return route.fulfill({ status: failure.status, contentType: "application/problem+json",
        body: JSON.stringify({ code: failure.code, detail: failure.detail }),
      });
    });
    await page.goto(setUrl);
    const panel = page.getByRole("region", { name: "Export set", exact: true });
    await panel.getByRole("button", { name: "Export M3U8", exact: true }).click();
    await expect(panel.getByRole("alert")).toHaveText(failure.message);
    await expect(panel.getByRole("status")).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Export M3U8", exact: true })).toBeEnabled();
    expect(requests).toBe(1);
  });
}
