import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
const track = {
  id: "11111111-1111-4111-8111-111111111111",
  revision: 1,
  title: "Lost in Motion",
  artist: "KLTR",
  version: "",
  durationSeconds: 438,
  bpm: 122,
  musicalKey: "8A",
  energy: 6,
  genre: "Deep House",
  mood: "",
  hasVocals: null,
  album: "Night Drive",
  label: "After Dark",
  releaseDate: "2024-03-15" as string | null,
  subgenre: "Melodic House",
  tags: ["Warm up", "Late night"],
  source: "myLibrary",
  availability: "registeredMetadata",
  rights: { canReference: true, canStream: false },
  createdAt: "2026-10-08T10:00:00Z",
  updatedAt: "2026-10-08T10:00:00Z",
};
const second = {
  ...track,
  id: "22222222-2222-4222-8222-222222222222",
  title: "Midnight Call",
  artist: "Solee",
  bpm: 123,
  musicalKey: "9A",
  album: "",
  label: "",
  releaseDate: null,
  subgenre: "",
  tags: [],
};
async function mockApi(page: Page) {
  let tracks = [track, second];
  let set = {
    id: "33333333-3333-4333-8333-333333333333",
    revision: 1,
    version: 1,
    name: "Evening flow",
    requirements: {
      durationSeconds: 3600,
      minBpm: 120,
      maxBpm: 126,
      genre: null,
      territory: "HU",
      energyCurve: "gradualBuild",
      mode: "planning",
      excludedTrackIds: [],
    },
    durationSeconds: 876,
    tracks: tracks.map((t, i) => ({
      ...t,
      trackId: t.id,
      position: i + 1,
      isLocked: false,
      compatibility: 0.9,
      reasons: ["Fits the requested BPM range."],
    })),
    warnings: ["Your library did not fill the requested duration."],
  };
  await page.route("http://localhost:5290/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    const ok = (data: unknown, status = 200) =>
      route.fulfill({ status, json: { succeeded: true, data, error: null } });
    const paged = (items: unknown[]) => ({
      items,
      pageNumber: 1,
      pageSize: 20,
      totalCount: items.length,
      totalPages: 1,
    });
    if (path.endsWith("/capabilities"))
      return ok({ enabledFeatures: ["personalLibrary", "setExplanations"] });
    if (path.endsWith("/explanation"))
      return ok({
        setId: set.id,
        version: set.version,
        explanation: {
          answer: "This set moves through compatible tempos.",
          provider: "Local",
          grounded: true,
        },
      });
    if (path === "/api/v1/imports/csv")
      return ok({ createdCount: 1, skippedDuplicateCount: 0 });
    if (path === "/api/v1/tracks" && method === "GET") {
      const search = url.searchParams.get("Search")?.toLowerCase() ?? "";
      const genre = url.searchParams.get("Genre")?.toLowerCase();
      const subgenre = url.searchParams.get("Subgenre")?.toLowerCase();
      const tag = url.searchParams.get("Tag")?.toLowerCase();
      return ok(
        paged(
          tracks.filter((t) =>
            `${t.title} ${t.artist} ${t.album} ${t.label}`.toLowerCase().includes(search) &&
            (!genre || t.genre.toLowerCase() === genre) &&
            (!subgenre || t.subgenre.toLowerCase() === subgenre) &&
            (!tag || t.tags.some((value) => value.toLowerCase() === tag)),
          ),
        ),
      );
    }
    if (path === "/api/v1/tracks" && method === "POST") {
      const added = {
        ...track,
        album: "", label: "", releaseDate: null, subgenre: "", tags: [],
        ...request.postDataJSON(),
        id: "44444444-4444-4444-8444-444444444444",
      };
      tracks = [...tracks, added];
      return ok(added, 201);
    }
    if (path.startsWith("/api/v1/tracks/")) {
      const found = tracks.find((t) => path.endsWith(t.id));
      if (method === "DELETE") {
        tracks = tracks.filter((t) => t !== found);
        return route.fulfill({ status: 204 });
      }
      if (method === "PUT") {
        const body = request.postDataJSON();
        const updated = { ...found, ...body, revision: found!.revision + 1,
          releaseDate: body.clearReleaseDate ? null : body.releaseDate ?? found!.releaseDate };
        tracks = tracks.map((t) => (t === found ? updated : t));
        return ok(updated);
      }
      return ok(found);
    }
    if (path === "/api/v1/collections" && method === "POST")
      return ok(
        { ...request.postDataJSON(), id: "collection-1", revision: 1 },
        201,
      );
    if (path === "/api/v1/collections") return ok(paged([]));
    if (path === "/api/v1/sets") return ok(paged([set]));
    if (path.endsWith("/sets/generate")) {
      set = { ...set, ...request.postDataJSON() };
      return ok(set, 201);
    }
    if (path.endsWith("/regenerate")) {
      set = { ...set, version: set.version + 1, revision: set.revision + 1 };
      return ok(set);
    }
    if (path.endsWith("/versions")) return ok([{ version: 1 }]);
    if (path.endsWith("/tracks") && method === "PUT") {
      const body = request.postDataJSON();
      set = {
        ...set,
        version: set.version + 1,
        revision: set.revision + 1,
        tracks: body.orderedTrackIds.map((id: string, i: number) => ({
          ...set.tracks.find((t) => t.trackId === id),
          position: i + 1,
          isLocked: body.lockedTrackIds.includes(id),
        })),
      };
      return ok(set);
    }
    if (path.startsWith("/api/v1/sets/")) return ok(set);
    if (path.endsWith("/me/profile"))
      return route.fulfill({ status: 404, json: { title: "Not found" } });
    return route.fulfill({
      status: 404,
      json: { title: "Unknown mock route" },
    });
  });
}
test.beforeEach(async ({ page }) => mockApi(page));

const alternativesSetId = "33333333-3333-4333-8333-333333333333";
const replacement = {
  ...track, id: "66666666-6666-4666-8666-666666666666", title: "New horizon", artist: "Test Artist",
  bpm: 124, musicalKey: "10A", energy: 7,
};
const alternativeItem = {
  trackId: replacement.id, artist: replacement.artist, title: replacement.title, version: "",
  durationSeconds: replacement.durationSeconds, bpm: replacement.bpm,
  musicalKey: replacement.musicalKey, energy: replacement.energy,
  score: 0.923, transition: 0.9, energyFit: 0.95, durationFit: 1,
  reasons: ["Compatible with neighbouring keys.", "Fits the requested energy curve."],
};
async function mockAlternatives(page: Page, locked = false) {
  const library = [track, second, replacement];
  const setTrack = (id: string, i: number, isLocked: boolean) => ({
    ...library.find((item) => item.id === id)!, trackId: id, position: i + 1,
    isLocked, compatibility: 0.9, reasons: ["Fits the requested BPM range."],
  });
  let saved = {
    id: alternativesSetId, name: "Evening flow", revision: 1, version: 1,
    requirements: { durationSeconds: 3600, territory: "HU", minBpm: 120, maxBpm: 126,
      energyCurve: "gradualBuild", mode: "planning", excludedTrackIds: [] },
    tracks: [setTrack(track.id, 0, locked), setTrack(second.id, 1, false)],
  };
  const state = { requests: [] as number[], writes: [] as {
    expectedRevision: number; orderedTrackIds: string[]; lockedTrackIds: string[];
  }[] };
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["personalLibrary", "setAlternatives"] },
  } }));
  await page.route(`**/api/v1/sets/${alternativesSetId}**`, (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const ok = (data: unknown) => route.fulfill({ json: { succeeded: true, data } });
    if (url.pathname.endsWith("/alternatives")) {
      expect(request.method()).toBe("GET");
      expect(url.searchParams.get("limit")).toBe("10");
      const position = Number(url.pathname.split("/").at(-2));
      state.requests.push(position);
      return ok({ setId: saved.id, version: saved.version, position,
        currentTrackId: saved.tracks[position - 1]!.trackId, items: [alternativeItem] });
    }
    if (url.pathname.endsWith("/versions")) return ok([{ version: 1 }]);
    if (url.pathname.endsWith("/versions/1")) return ok({ ...saved, version: 1 });
    if (url.pathname.endsWith("/tracks") && request.method() === "PUT") {
      const body = request.postDataJSON();
      state.writes.push(body);
      expect(body.expectedRevision).toBe(saved.revision);
      saved = { ...saved, version: saved.version + 1, revision: saved.revision + 1,
        tracks: body.orderedTrackIds.map((id: string, i: number) => setTrack(id, i, body.lockedTrackIds.includes(id))),
      };
      return ok(saved);
    }
    return ok(saved);
  });
  return state;
}

test("suggestions show scores and replace only the chosen position through Save changes", async ({ page }) => {
  const state = await mockAlternatives(page, true);
  await page.goto(`/builder/${alternativesSetId}`);
  await page.getByRole("button", { name: "Suggest alternatives for Midnight Call", exact: true }).click();
  const panel = page.getByRole("region", { name: "Suggested alternatives" });
  await expect(panel.getByText("Test Artist — New horizon")).toBeVisible();
  await expect(panel).toContainText("Position 2");
  await expect(panel).toContainText("124 BPM · Key 10A · Energy 7");
  await expect(panel).toContainText("Overall score: 92%");
  await expect(panel.locator(".alternative-components")).toHaveText(/Transition90%Energy fit95%Duration fit100%/);
  await expect(panel).toContainText("Compatible with neighbouring keys.");
  await expect(panel).toContainText("Fits the requested energy curve.");
  expect(state.requests).toEqual([2]);
  expect(state.writes).toEqual([]);
  await panel.getByRole("button", { name: "Use this track" }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByText(/Unsaved changes/)).toBeVisible();
  await expect(page.getByRole("table")).toContainText("New horizon");
  await expect(page.getByRole("table")).not.toContainText("Midnight Call");
  expect(state.writes).toEqual([]);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled();
  expect(state.writes).toEqual([{
    expectedRevision: 1, orderedTrackIds: [track.id, replacement.id], lockedTrackIds: [track.id],
  }]);
  await expect(page.getByText(/Version 2/).first()).toBeVisible();
});

test("suggestions require an unlocked track, saved edits and the latest version", async ({ page }) => {
  const state = await mockAlternatives(page, true);
  await page.goto(`/builder/${alternativesSetId}`);
  const locked = page.getByRole("button", { name: "Suggest alternatives for Lost in Motion", exact: true });
  const unlocked = page.getByRole("button", { name: "Suggest alternatives for Midnight Call", exact: true });
  await expect(locked).toBeDisabled();
  await expect(locked).toHaveAttribute("title", "Unlock this track to get suggestions");
  await expect(unlocked).toBeEnabled();
  await page.getByRole("button", { name: "Move Midnight Call up" }).click();
  await expect(unlocked).toBeDisabled();
  await expect(unlocked).toHaveAttribute("title", "Save or discard changes to get suggestions");
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(unlocked).toBeEnabled();
  await page.getByLabel("Set version", { exact: true }).selectOption("1");
  await expect(unlocked).toBeDisabled();
  await expect(unlocked).toHaveAttribute("title", "View the latest version to get suggestions");
  await page.getByLabel("Set version", { exact: true }).selectOption("");
  await expect(unlocked).toBeEnabled();
  expect(state.requests).toEqual([]);
});

test("suggestions are absent without the capability", async ({ page }) => {
  await page.goto(`/builder/${alternativesSetId}`);
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Suggest alternatives for/ })).toHaveCount(0);
});

test("suggestions show loading and an empty library result", async ({ page }) => {
  await mockAlternatives(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/positions/*/alternatives?*", async (route) => {
    await pending;
    return route.fulfill({ json: { succeeded: true, data: {
      setId: alternativesSetId, version: 1, position: 1, currentTrackId: track.id, items: [],
    } } });
  });
  await page.goto(`/builder/${alternativesSetId}`);
  await page.getByRole("button", { name: "Suggest alternatives for Lost in Motion", exact: true }).click();
  const panel = page.getByRole("region", { name: "Suggested alternatives" });
  try { await expect(panel.getByRole("status")).toBeVisible(); } finally { release(); }
  await expect(panel).toContainText("No eligible alternatives in your library for this position.");
  await expect(panel.getByRole("button", { name: "Use this track" })).toHaveCount(0);
});

test("suggestion errors offer a retry and refuse a stale saved version", async ({ page }) => {
  await mockAlternatives(page);
  let attempts = 0;
  await page.route("**/positions/*/alternatives?*", (route) => {
    attempts++;
    if (attempts === 1) return route.fulfill({ status: 422, json: {
      code: "position_locked", detail: "Unlock the position to get replacement suggestions.",
    } });
    return route.fulfill({ json: { succeeded: true, data: {
      setId: alternativesSetId, version: 2, position: 1, currentTrackId: track.id, items: [alternativeItem],
    } } });
  });
  await page.goto(`/builder/${alternativesSetId}`);
  await page.getByRole("button", { name: "Suggest alternatives for Lost in Motion", exact: true }).click();
  const panel = page.getByRole("region", { name: "Suggested alternatives" });
  await expect(panel.getByRole("alert")).toContainText("Unlock the position");
  await panel.getByRole("button", { name: "Retry" }).click();
  await expect(panel.getByRole("alert")).toContainText("The saved set has changed");
  await expect(panel.getByRole("button", { name: "Use this track" })).toHaveCount(0);
  expect(attempts).toBe(2);
});

test("editing a set closes suggestions and discarding edits does not reopen them", async ({ page }) => {
  await mockAlternatives(page);
  await page.goto(`/builder/${alternativesSetId}`);
  await page.getByRole("button", { name: "Suggest alternatives for Lost in Motion", exact: true }).click();
  const panel = page.getByRole("region", { name: "Suggested alternatives" });
  await expect(panel.getByRole("button", { name: "Use this track" })).toBeVisible();
  await page.getByRole("button", { name: "Move Lost in Motion down" }).click();
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(panel).toHaveCount(0);
});
test("library search, detail, metadata creation and collection selection", async ({
  page,
}) => {
  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "My Library" })).toBeVisible();
  await page.getByRole("textbox", { name: "Search library" }).fill("Midnight");
  await expect(
    page.getByRole("button", { name: "Midnight Call Solee" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Lost in Motion KLTR" }),
  ).toHaveCount(0);
  await page.getByRole("textbox", { name: "Search library" }).fill("");
  await page.getByRole("button", { name: "Lost in Motion KLTR" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Audio playback and analysis are not available yet",
  );
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Add track", exact: true }).click();
  await page.getByLabel("Track title", { exact: true }).fill("New horizon");
  await page.getByLabel("Artist", { exact: true }).fill("Test Artist");
  await page.getByLabel("Duration (seconds)").fill("300");
  await page.getByLabel("I am authorized to register this track").check();
  await page.getByRole("button", { name: "Save track" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "New horizon Test Artist" }),
  ).toBeVisible();
  await page.getByRole("checkbox", { name: "Select New horizon" }).check();
  await page.getByRole("button", { name: "Create playlist" }).click();
  await page.getByLabel("Playlist name").fill("Warm-up");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create playlist" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
for (const withMetadata of [true, false]) {
  test(`creating a track sends ${withMetadata ? "normalized metadata" : "empty metadata and no date"}`, async ({ page }) => {
    const writes: Record<string, unknown>[] = [];
    await page.route("**/api/v1/tracks", async (route) => {
      if (route.request().method() === "POST") writes.push(route.request().postDataJSON());
      await route.fallback();
    });
    await page.goto("/library");
    await page.getByRole("button", { name: "Add track", exact: true }).click();
    const form = page.getByRole("dialog", { name: "Add a track" });
    await form.getByLabel("Track title", { exact: true }).fill("Metadata test");
    await form.getByLabel("Artist", { exact: true }).fill("Test Artist");
    await form.getByLabel("Duration (seconds)").fill("300");
    await form.getByLabel("I am authorized to register this track").check();
    await expect(form.getByText("Comma-separated, up to 20")).toBeVisible();
    if (withMetadata) {
      await form.getByLabel("Album", { exact: true }).fill("  New Album  ");
      await form.getByLabel("Label", { exact: true }).fill("New Label");
      await form.getByLabel("Release date").fill("2024-06-01");
      await form.getByLabel("Subgenre", { exact: true }).fill("Melodic House");
      await form.getByLabel("Tags").fill("bad|tag");
      await form.getByRole("button", { name: "Save track" }).click();
      await expect(form.getByRole("alert")).toContainText('Tags cannot contain "|".');
      expect(writes).toHaveLength(0);
      await form.getByLabel("Tags").fill(" Deep   House, , WARM up, deep house ");
    }
    await form.getByRole("button", { name: "Save track" }).click();
    await expect(form).toHaveCount(0);
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject(withMetadata ? {
      album: "New Album", label: "New Label", releaseDate: "2024-06-01",
      subgenre: "Melodic House", tags: ["Deep House", "WARM up"],
    } : { album: "", label: "", subgenre: "", tags: [] });
    expect(writes[0]).not.toHaveProperty("clearReleaseDate");
    if (!withMetadata) expect(writes[0]).not.toHaveProperty("releaseDate");
  });
}

test("metadata editing pre-fills, preserves and explicitly clears values, then omits an unchanged empty date", async ({ page }) => {
  const writes: Record<string, unknown>[] = [];
  await page.route(`**/api/v1/tracks/${track.id}`, async (route) => {
    if (route.request().method() === "PUT") writes.push(route.request().postDataJSON());
    await route.fallback();
  });
  await page.goto("/library");
  await page.getByRole("button", { name: "Lost in Motion KLTR" }).click();
  await page.getByRole("button", { name: "Edit metadata" }).click();
  const form = page.getByRole("dialog", { name: "Edit track metadata" });
  await expect(form.getByLabel("Album", { exact: true })).toHaveValue(track.album);
  await expect(form.getByLabel("Label", { exact: true })).toHaveValue(track.label);
  await expect(form.getByLabel("Release date")).toHaveValue(track.releaseDate!);
  await expect(form.getByLabel("Subgenre", { exact: true })).toHaveValue(track.subgenre);
  await expect(form.getByLabel("Tags")).toHaveValue("Warm up, Late night");
  await form.getByRole("button", { name: "Save track" }).click();
  await expect(form).toHaveCount(0);
  expect(writes[0]).toMatchObject({ expectedRevision: 1, releaseDate: track.releaseDate,
    album: track.album, label: track.label, subgenre: track.subgenre, tags: track.tags });
  expect(writes[0]).not.toHaveProperty("clearReleaseDate");
  await page.getByRole("button", { name: "Edit metadata" }).click();
  for (const label of ["Album", "Label", "Release date", "Subgenre"])
    await form.getByLabel(label, { exact: true }).fill("");
  await form.getByLabel("Tags").fill("");
  await form.getByRole("button", { name: "Save track" }).click();
  await expect(form).toHaveCount(0);
  expect(writes[1]).toMatchObject({ expectedRevision: 2, album: "", label: "", subgenre: "", tags: [], clearReleaseDate: true });
  expect(writes[1]).not.toHaveProperty("releaseDate");
  const detail = page.getByRole("dialog", { name: "Track details" });
  await expect(detail).toContainText("No album or label recorded.");
  await expect(detail.getByRole("button", { name: /^Filter by tag/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Edit metadata" }).click();
  await expect(form.getByLabel("Release date")).toHaveValue("");
  await form.getByRole("button", { name: "Save track" }).click();
  await expect(form).toHaveCount(0);
  expect(writes).toHaveLength(3);
  expect(writes[2]).toMatchObject({ expectedRevision: 3, album: "", label: "", subgenre: "", tags: [] });
  expect(writes[2]).not.toHaveProperty("releaseDate");
  expect(writes[2]).not.toHaveProperty("clearReleaseDate");
});

test("metadata details show release information and tag chips apply a filter", async ({ page }) => {
  await page.goto("/library");
  await page.getByRole("button", { name: "Lost in Motion KLTR" }).click();
  const detail = page.getByRole("dialog", { name: "Track details" });
  await expect(detail).toContainText("Night Drive · After Dark · 2024-03-15");
  await expect(detail).toContainText("Deep House · Melodic House");
  await expect(detail.getByRole("button", { name: "Filter by tag Late night" })).toBeVisible();
  const filtered = page.waitForRequest((request) =>
    new URL(request.url()).searchParams.get("Tag") === "Warm up");
  await detail.getByRole("button", { name: "Filter by tag Warm up" }).click();
  const url = new URL((await filtered).url());
  expect(url.searchParams.get("PageNumber")).toBe("1");
  await expect(detail).toHaveCount(0);
  await expect(page.getByLabel("Tag filter")).toHaveValue("Warm up");
  await expect(page.getByRole("button", { name: "Lost in Motion KLTR" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Midnight Call Solee" })).toHaveCount(0);
});

test("metadata filters and sort reset paging, retain each other and explain empty results", async ({ page }) => {
  const queries: URLSearchParams[] = [];
  await page.route("**/api/v1/tracks?*", (route) => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(query);
    const items = query.get("Subgenre") === "Missing" ? [] : [track];
    return route.fulfill({ json: { succeeded: true, data: {
      items, pageNumber: Number(query.get("PageNumber")), pageSize: 20, totalCount: 40, totalPages: 2,
    } } });
  });
  await page.goto("/library");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await page.getByLabel("Subgenre filter").fill("Melodic House");
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  await expect.poll(() => queries.at(-1)?.get("Subgenre")).toBe("Melodic House");
  expect(queries.at(-1)?.get("PageNumber")).toBe("1");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await page.getByLabel("Tag filter").fill("Warm up");
  await expect.poll(() => queries.at(-1)?.get("Tag")).toBe("Warm up");
  expect(queries.at(-1)?.get("PageNumber")).toBe("1");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await page.getByLabel("Sort tracks").selectOption("releaseDate");
  await expect.poll(() => queries.at(-1)?.get("SortBy")).toBe("releaseDate");
  expect(Object.fromEntries(queries.at(-1)!)).toMatchObject({
    Subgenre: "Melodic House", Tag: "Warm up", PageNumber: "1", Direction: "desc",
  });
  await expect(page.getByLabel("Search library")).toHaveAttribute("placeholder", "Search tracks, artists, albums or labels…");
  await page.getByLabel("Subgenre filter").fill("Missing");
  await expect(page.getByText("Try a different search or filter.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "No matching tracks" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("album and label searches return matching library tracks", async ({ page }) => {
  await page.goto("/library");
  for (const search of ["Night Drive", "After Dark"]) {
    await page.getByLabel("Search library").fill(search);
    await expect(page.getByRole("button", { name: "Midnight Call Solee" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Lost in Motion KLTR" })).toBeVisible();
  }
});

test("playlist detail renames, reorders, removes and deletes without blocking library removal", async ({ page }) => {
  const playlistId = "55555555-5555-4555-8555-555555555555";
  let playlist: { id: string; name: string; revision: number; trackIds: string[] } | null = {
    id: playlistId, name: "Warm-up", revision: 1, trackIds: [track.id, second.id],
  };
  let libraryDelete = false;
  await page.route("**/api/v1/collections**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const ok = (data: unknown) => route.fulfill({ json: { succeeded: true, data } });
    if (url.pathname === "/api/v1/collections") return ok({
      items: playlist ? [playlist] : [], pageNumber: 1, pageSize: 20,
      totalCount: playlist ? 1 : 0, totalPages: 1,
    });
    if (request.method() === "GET") return ok(playlist);
    expect(playlist).not.toBeNull();
    if (request.method() === "PUT") {
      const body = request.postDataJSON();
      expect(body.expectedRevision).toBe(playlist!.revision);
      playlist = { ...playlist!, name: body.name, trackIds: body.trackIds, revision: playlist!.revision + 1 };
      return ok(playlist);
    }
    expect(url.searchParams.get("expectedRevision")).toBe(String(playlist!.revision));
    playlist = null;
    return route.fulfill({ status: 204 });
  });
  await page.route(`**/api/v1/tracks/${track.id}**`, (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    expect(playlist?.trackIds.includes(track.id)).toBe(false);
    libraryDelete = true;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/playlists");
  await page.getByRole("link", { name: /Warm-up/ }).click();
  await expect(page).toHaveURL(new RegExp(`/playlists/${playlistId}$`));
  await expect(page.getByText("Lost in Motion — KLTR")).toBeVisible();
  await page.getByLabel("Playlist name").fill("Evening picks");
  await page.getByRole("button", { name: "Rename playlist" }).click();
  await expect(page.getByRole("heading", { name: "Evening picks" })).toBeVisible();
  await page.getByRole("button", { name: "Move Lost in Motion down" }).click();
  await expect.poll(() => playlist?.trackIds[0]).toBe(second.id);
  await page.getByRole("button", { name: "Remove Lost in Motion from playlist" }).click();
  await expect.poll(() => playlist?.trackIds).toEqual([second.id]);
  await page.goto("/library");
  await page.getByRole("button", { name: "Lost in Motion KLTR" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Remove track" }).click();
  await expect.poll(() => libraryDelete).toBe(true);
  await page.goto(`/playlists/${playlistId}`);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete playlist" }).click();
  await expect(page).toHaveURL(/\/playlists$/);
  await expect(page.getByText("A place for every mood")).toBeVisible();
});
async function openRekordboxImport(page: Page) {
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["personalLibrary", "rekordboxImport"] },
  } }));
  await page.goto("/library");
  await page.getByRole("button", { name: "Import Rekordbox", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Import Rekordbox collection" });
  await expect(dialog).toBeVisible();
  return dialog;
}
const rekordboxFile = {
  name: "collection.xml", mimeType: "application/xml",
  buffer: Buffer.from('<DJ_PLAYLISTS><COLLECTION Entries="1"><TRACK Name="Test" Artist="Artist" TotalTime="300" /></COLLECTION></DJ_PLAYLISTS>'),
};

test("Rekordbox import is absent without its capability", async ({ page }) => {
  const capabilities = page.waitForResponse("**/api/v1/capabilities");
  await page.goto("/library");
  await capabilities;
  await expect(page.getByRole("button", { name: "Lost in Motion KLTR" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Import CSV", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Import Rekordbox", exact: true })).toHaveCount(0);
});

test("Rekordbox import reports counts, refreshes the library and shows tracks missing energy", async ({ page }) => {
  let imported = false;
  const queries: URLSearchParams[] = [];
  await page.route("**/api/v1/tracks?*", (route) => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(query);
    const items = imported ? [{ ...track, title: "Imported track", energy: null }] : [track];
    return route.fulfill({ json: { succeeded: true, data: {
      items, pageNumber: Number(query.get("PageNumber")), pageSize: 20, totalCount: items.length, totalPages: 1,
    } } });
  });
  await page.route("**/api/v1/imports/rekordbox?*", async (route) => {
    expect(new URL(route.request().url()).searchParams.get("authorizationConfirmed")).toBe("true");
    expect(route.request().headers()["content-type"]).toBe("application/xml");
    expect(route.request().headers()["idempotency-key"]).toMatch(/^[a-f0-9-]{36}$/);
    expect(route.request().postDataBuffer()).toEqual(rekordboxFile.buffer);
    imported = true;
    return route.fulfill({ json: { succeeded: true, data: {
      createdCount: 10, skippedDuplicateCount: 1, skippedInvalidCount: 2,
      missingEnergyCount: 4, missingBpmCount: 3, missingKeyCount: 1, createdTrackIds: [track.id],
    } } });
  });
  const dialog = await openRekordboxImport(page);
  await expect(dialog).toContainText("In Rekordbox: File > Export Collection in xml format");
  await dialog.getByLabel("Choose Rekordbox XML file").setInputFiles(rekordboxFile);
  await dialog.getByLabel("I am authorized to register these").check();
  await dialog.getByRole("button", { name: "Import", exact: true }).click();
  const result = dialog.getByRole("status");
  await expect(result).toContainText("Imported 10 tracks. Skipped 1 duplicates and 2 invalid tracks.");
  await expect(result).toContainText("Missing energy: 4. Missing BPM: 3. Missing key: 1.");
  await expect.poll(() => queries.length).toBeGreaterThan(1);
  await expect(dialog.getByRole("button", { name: "Import", exact: true })).toBeDisabled();
  await result.getByRole("button", { name: "Show tracks missing energy" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Missing metadata filter")).toHaveValue("energy");
  await expect.poll(() => queries.at(-1)?.get("Missing")).toBe("energy");
  expect(queries.at(-1)?.get("PageNumber")).toBe("1");
  await expect(page.getByRole("button", { name: "Imported track KLTR" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("Rekordbox upload requires authorization and rejects oversized files without a request", async ({ page }) => {
  let uploads = 0;
  await page.route("**/api/v1/imports/rekordbox?*", (route) => {
    uploads++;
    return route.fulfill({ json: { succeeded: true, data: {
      createdCount: 0, skippedDuplicateCount: 1, skippedInvalidCount: 0,
      missingEnergyCount: 0, missingBpmCount: 0, missingKeyCount: 0,
    } } });
  });
  const dialog = await openRekordboxImport(page);
  const submit = dialog.getByRole("button", { name: "Import", exact: true });
  await expect(submit).toBeDisabled();
  await dialog.getByLabel("Choose Rekordbox XML file").setInputFiles(rekordboxFile);
  await expect(submit).toBeDisabled();
  expect(uploads).toBe(0);
  await dialog.getByLabel("I am authorized to register these").check();
  await expect(submit).toBeEnabled();
  await dialog.getByLabel("Choose Rekordbox XML file").setInputFiles({
    ...rekordboxFile, buffer: Buffer.alloc(16 * 1024 * 1024 + 1, "x"),
  });
  await expect(dialog.getByRole("alert")).toHaveText("Choose an XML file no larger than 16 MiB.");
  await expect(submit).toBeDisabled();
  expect(uploads).toBe(0);
  await dialog.getByLabel("Choose Rekordbox XML file").setInputFiles(rekordboxFile);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await submit.click();
  await expect(dialog.getByRole("status")).toContainText("Imported 0 tracks.");
  await expect(dialog.getByRole("button", { name: "Show tracks missing energy" })).toHaveCount(0);
  expect(uploads).toBe(1);
});

for (const failure of [
  { status: 400, code: "rekordbox_invalid", message: "not a valid Rekordbox collection XML export" },
  { status: 413, code: "request_too_large", message: "exceeds the 16 MiB upload limit" },
  { status: 422, code: "library_limit", message: "5,000-track limit" },
  { status: 422, code: "authorization_required", message: "Confirm that you are authorized" },
]) {
  test(`Rekordbox import explains ${failure.status} ${failure.code}`, async ({ page }) => {
    let uploads = 0;
    await page.route("**/api/v1/imports/rekordbox?*", (route) => {
      uploads++;
      return route.fulfill({ status: failure.status, contentType: "application/problem+json",
        body: JSON.stringify({ code: failure.code, title: "Request failed", traceId: "xml-trace" }),
      });
    });
    const dialog = await openRekordboxImport(page);
    await dialog.getByLabel("Choose Rekordbox XML file").setInputFiles(rekordboxFile);
    await dialog.getByLabel("I am authorized to register these").check();
    await dialog.getByRole("button", { name: "Import", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText(failure.message);
    await expect(dialog.getByRole("status")).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Import", exact: true })).toBeEnabled();
    expect(uploads).toBe(1);
  });
}

test("missing metadata filters reset paging, combine with other filters and explain empty results", async ({ page }) => {
  const queries: URLSearchParams[] = [];
  await page.route("**/api/v1/tracks?*", (route) => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(query);
    return route.fulfill({ json: { succeeded: true, data: {
      items: query.has("Missing") ? [] : [track], pageNumber: Number(query.get("PageNumber")),
      pageSize: 20, totalCount: 40, totalPages: 2,
    } } });
  });
  await page.goto("/library");
  for (const missing of ["energy", "bpm", "key", ""]) {
    // Each combination is new so the 15-second query cache cannot hide a request.
    const genre = `House ${missing || "any"}`;
    await page.getByLabel("Genre filter", { exact: true }).fill(genre);
    await expect.poll(() => queries.at(-1)?.get("Genre")).toBe(genre);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("Page 2 of 2")).toBeVisible();
    await expect.poll(() => queries.at(-1)?.get("PageNumber")).toBe("2");
    await page.getByLabel("Missing metadata filter").selectOption(missing);
    await expect(page.getByText("Page 1 of 2")).toBeVisible();
    await expect.poll(() => queries.at(-1)?.get("Missing")).toBe(missing || null);
    expect(queries.at(-1)?.get("PageNumber")).toBe("1");
    expect(queries.at(-1)?.get("Genre")).toBe(genre);
    if (missing) await expect(page.getByRole("heading", { name: "No matching tracks" })).toBeVisible();
    else await expect(page.getByRole("button", { name: "Lost in Motion KLTR" })).toBeVisible();
  }
  await page.goto("/library");
  await expect(page.getByRole("button", { name: "Lost in Motion KLTR" })).toBeVisible();
  await page.getByLabel("Missing metadata filter").selectOption("energy");
  await expect(page.getByRole("heading", { name: "No matching tracks" })).toBeVisible();
  await expect(page.getByText("Try a different search or filter.")).toBeVisible();
});

test("CSV import reports the actual result", async ({ page }) => {
  await page.goto("/library");
  await page.getByRole("button", { name: "Import CSV" }).click();
  const help = page.getByRole("dialog", { name: "Import library metadata" });
  await expect(help).toContainText("Album, Label, ReleaseDate, Subgenre, Tags.");
  await expect(help).toContainText("Dates use yyyy-MM-dd; separate tags with ;.");
  await page.getByLabel("Choose CSV file").setInputFiles({
    name: "tracks.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("artist,title,durationSeconds\nTest,New,300"),
  });
  await page.getByLabel("I am authorized to register these").check();
  await page
    .getByRole("button", { name: "Import tracks", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Imported 1 tracks");
});
test("generates, reorders, locks and saves a versioned set", async ({
  page,
}) => {
  await page.goto("/builder");
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Move Lost in Motion down" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Move Lost in Motion down" }).click();
  await page
    .getByRole("button", { name: "Lock Lost in Motion", exact: true })
    .click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/Version 2/).first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save changes" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Regenerate unlocked" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Regenerate unlocked" }).click();
  await expect(page.getByText(/Version 3/).first()).toBeVisible();
  await page.getByRole("button", { name: "Explain set", exact: true }).click();
  await expect(
    page.getByText("This set moves through compatible tempos."),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Energy flow" }).click();
  await expect(
    page.getByRole("img", { name: /energy across the set/ }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/builder-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("surfaces revision conflicts and keeps the editor open", async ({
  page,
}) => {
  await page.route("**/api/v1/tracks/*", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({
          status: 409,
          json: {
            detail: "The track was changed elsewhere.",
            code: "revision_conflict",
          },
        })
      : route.fallback(),
  );
  await page.goto("/library");
  await page.getByRole("button", { name: "Lost in Motion KLTR" }).click();
  await page.getByRole("button", { name: "Edit metadata" }).click();
  await page.getByRole("button", { name: "Save track" }).click();
  await expect(page.getByRole("alert")).toContainText("Reload the latest data");
  await expect(page.getByLabel("Track title", { exact: true })).toHaveValue(
    "Lost in Motion",
  );
});
test("renders a new profile form and contains no viewport overflow", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page.getByLabel("Display name")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("prompt preview fills editable fields and a job navigates to its result", async ({ page }) => {
  const resultId = "33333333-3333-4333-8333-333333333333";
  let polls = 0;
  let submitted: Record<string, unknown> | undefined;
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["personalLibrary", "promptInterpretation", "setGenerationJobs"] },
  } }));
  await page.route("**/api/v1/set-intents", (route) => route.fulfill({ json: {
    succeeded: true, data: { requirements: {
      durationSeconds: 3600, minBpm: 120, maxBpm: 130, genre: "House", mood: "Late",
      hasVocals: false, energyCurve: "wave", territory: "HU", mode: "planning", excludedTrackIds: [],
    }, assumptions: ["Duration inferred"], unresolved: ["sunset"] },
  } }));
  await page.route("**/api/v1/set-generation-jobs", (route) => {
    submitted = route.request().postDataJSON();
    expect(route.request().headers()["idempotency-key"]).toBeTruthy();
    return route.fulfill({ status: 202, json: { succeeded: true, data: { id: "job-1", status: "queued", progress: 0 } } });
  });
  await page.route("**/api/v1/jobs/job-1", (route) => {
    polls++;
    const status = polls === 1 ? "running" : "succeeded";
    return route.fulfill({ json: { succeeded: true, data: {
      id: "job-1", status, progress: status === "running" ? 50 : 100,
      resultSetId: status === "succeeded" ? resultId : null,
    } } });
  });
  await page.goto("/builder");
  await page.getByLabel("Describe your set").fill("A one hour house set");
  await page.getByRole("button", { name: "Preview prompt" }).click();
  await expect(page.getByText("Duration inferred")).toBeVisible();
  await expect(page.getByText("sunset")).toBeVisible();
  await expect(page.getByLabel("Genre")).toHaveValue("House");
  await page.getByLabel("Genre").fill("Deep House");
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/builder/${resultId}$`));
  expect(submitted).toMatchObject({ name: "Evening flow", requirements: { genre: "Deep House", mood: "Late", hasVocals: false,
    durationSeconds: 3600, minBpm: 120, maxBpm: 130 } });
  const posted = submitted?.requirements as Record<string, unknown>;
  expect(typeof posted.durationSeconds).toBe("number");
  expect(typeof posted.minBpm).toBe("number");
  expect(polls).toBeGreaterThanOrEqual(2);
});

test("prompt preview is hidden when its capability is absent", async ({ page }) => {
  await page.goto("/builder");
  await expect(page.getByRole("region", { name: "Prompt preview" })).toHaveCount(0);
});

test("prompt preview shows a specific client timeout message", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const request = new Request(input, init);
      if (new URL(request.url).pathname !== "/api/v1/set-intents") return original(input, init);
      return new Promise((_resolve, reject) => {
        request.signal.addEventListener("abort", () => reject(new DOMException("Timed out", "AbortError")), { once: true });
      });
    };
  });
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["promptInterpretation"] },
  } }));
  await page.goto("/builder");
  await page.getByLabel("Describe your set").fill("A house set");
  await page.getByRole("button", { name: "Preview prompt" }).click();
  await expect(page.getByRole("button", { name: "Previewing…" })).toBeVisible();
  await page.clock.fastForward(150_001);
  await expect(page.getByRole("alert")).toContainText("The AI model took too long to respond");
});

test("prompt preview rounds minutes and falls back to synchronous generation", async ({ page }) => {
  let synchronous = 0;
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["promptInterpretation"] },
  } }));
  await page.route("**/api/v1/set-intents", (route) => route.fulfill({ json: {
    succeeded: true, data: { requirements: {
      durationSeconds: 3630, minBpm: 120, maxBpm: 130, territory: "HU", excludedTrackIds: [],
    }, assumptions: [], unresolved: [] },
  } }));
  await page.route("**/api/v1/sets/generate", async (route) => {
    synchronous++;
    expect(route.request().postDataJSON().requirements.durationSeconds).toBe(3660);
    await route.fulfill({ json: { succeeded: true, data: {
      id: "33333333-3333-4333-8333-333333333333", name: "Evening flow", revision: 1,
      requirements: { durationSeconds: 3660, territory: "HU", excludedTrackIds: [] }, tracks: [],
    } } });
  });
  await page.goto("/builder");
  await page.getByLabel("Describe your set").fill("A house set");
  await page.getByRole("button", { name: "Preview prompt" }).click();
  await expect(page.getByLabel("Duration (minutes)")).toHaveValue("61");
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(page).toHaveURL(/\/builder\//);
  expect(synchronous).toBe(1);
});

test("job polling stops at its five minute cap", async ({ page }) => {
  await page.clock.install();
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["setGenerationJobs"] },
  } }));
  await page.route("**/api/v1/set-generation-jobs", (route) => route.fulfill({ status: 202, json: {
    succeeded: true, data: { id: "job-cap", status: "queued" },
  } }));
  let polls = 0;
  await page.route("**/api/v1/jobs/job-cap", (route) => {
    polls++;
    return route.fulfill({ json: { succeeded: true, data: { id: "job-cap", status: "running", progress: 25 } } });
  });
  await page.goto("/builder");
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(page.getByText("Status: running", { exact: false })).toBeVisible();
  await page.clock.fastForward(300_001);
  await expect(page.getByText("Still running; check Recent jobs on the dashboard.")).toBeVisible();
  const stoppedAt = polls;
  await page.clock.fastForward(10_000);
  expect(polls).toBe(stoppedAt);
});

test("a failed job shows its code and a running job can be cancelled", async ({ page }) => {
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["setGenerationJobs"] },
  } }));
  let submissions = 0;
  await page.route("**/api/v1/set-generation-jobs", (route) => {
    submissions++;
    return route.fulfill({ status: 202, json: { succeeded: true, data: { id: `job-${submissions}`, status: "queued" } } });
  });
  await page.route("**/api/v1/jobs/job-*", (route) => {
    const id = new URL(route.request().url()).pathname.split("/").at(-1);
    return route.fulfill({ json: { succeeded: true, data: id === "job-1"
      ? { id, status: "failed", errorCode: "no_eligible_tracks" }
      : { id, status: "running", progress: 25 } } });
  });
  await page.route("**/api/v1/jobs/job-2/cancel", (route) => route.fulfill({ json: {
    succeeded: true, data: { id: "job-2", status: "cancelled", progress: 25 },
  } }));
  await page.goto("/builder");
  await expect(page.getByLabel("Describe your set")).toHaveCount(0);
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("No eligible tracks");
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cancel job" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel job" }).click();
  await expect(page.getByText("Status: cancelled")).toBeVisible();
});

test("version approval handles an ineligible track then shows approved status", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/v1/sets/*/versions/*/approve", (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ expectedRevision: 1 });
    attempts++;
    if (attempts === 1) return route.fulfill({ status: 422, json: {
      code: "track_ineligible", detail: "A track is no longer eligible.",
    } });
    return route.fulfill({ json: { succeeded: true, data: {
      id: "33333333-3333-4333-8333-333333333333", name: "Evening flow", revision: 2,
      version: 1, status: "approved", approvedVersion: 1, tracks: [],
      requirements: { durationSeconds: 3600, territory: "HU", excludedTrackIds: [] },
    } } });
  });
  await page.goto("/builder/33333333-3333-4333-8333-333333333333");
  await page.getByRole("button", { name: "Approve this version" }).click();
  await expect(page.getByRole("alert")).toContainText("A track is no longer eligible.");
  await page.getByRole("button", { name: "Approve this version" }).click();
  await expect(page.getByText("Approved version: 1")).toBeVisible();
  await expect(page.getByText("approved", { exact: true })).toBeVisible();
});

test("dashboard shows recent job status and a result link", async ({ page }) => {
  let setRequests = 0;
  await page.route("**/api/v1/sets/33333333-3333-4333-8333-333333333333", (route) => {
    setRequests++;
    return route.fallback();
  });
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["setGenerationJobs"] },
  } }));
  await page.route("**/api/v1/jobs?*", (route) => route.fulfill({ json: { succeeded: true, data: {
    items: [{ id: "job-1", status: "succeeded", progress: 100,
      createdAt: "2026-11-15T10:00:00Z", resultSetId: "33333333-3333-4333-8333-333333333333" }],
    pageNumber: 1, pageSize: 10, totalCount: 1, totalPages: 1,
  } } }));
  await page.goto("/");
  const panel = page.getByRole("region", { name: "Recent jobs" });
  await expect(panel).toContainText("succeeded");
  await expect(panel).toContainText("100%");
  await expect(panel).toContainText(/100%.*Evening flow.*Open set/);
  await expect(panel.getByRole("link", { name: "Open set" })).toHaveAttribute("href", "/builder/33333333-3333-4333-8333-333333333333");
  expect(setRequests).toBe(1);
});

test("recent jobs refreshes after a generated job succeeds", async ({ page }) => {
  await page.route("**/api/v1/capabilities", (route) => route.fulfill({ json: {
    succeeded: true, data: { enabledFeatures: ["setGenerationJobs"] },
  } }));
  let completed = false;
  await page.route("**/api/v1/jobs?*", (route) => route.fulfill({ json: { succeeded: true, data: {
    items: [{ id: "job-1", status: completed ? "succeeded" : "queued", progress: completed ? 100 : 0,
      createdAt: "2026-11-15T10:00:00Z", resultSetId: completed ? "33333333-3333-4333-8333-333333333333" : null }],
    pageNumber: 1, pageSize: 10, totalCount: 1, totalPages: 1,
  } } }));
  await page.route("**/api/v1/set-generation-jobs", (route) => route.fulfill({ status: 202, json: {
    succeeded: true, data: { id: "job-1", status: "queued", progress: 0 },
  } }));
  await page.route("**/api/v1/jobs/job-1", (route) => {
    completed = true;
    return route.fulfill({ json: { succeeded: true, data: {
      id: "job-1", status: "succeeded", progress: 100,
      resultSetId: "33333333-3333-4333-8333-333333333333",
    } } });
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Recent jobs" })).toContainText("queued");
  await page.getByRole("link", { name: "Set Builder" }).click();
  await page.getByRole("button", { name: "Generate set", exact: true }).click();
  await expect(page).toHaveURL(/\/builder\//);
  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("region", { name: "Recent jobs" })).toContainText("succeeded");
});
