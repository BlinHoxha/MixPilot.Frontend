// MP-REL-001: the web app serves DM Sans and Manrope itself and never depends on an external font host.
// The API is mocked as in the other specs; no test here uses the real internet.
import { expect, test } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";

const fontHosts = ["fonts.googleapis.com", "fonts.gstatic.com"];
const local = ["127.0.0.1", "localhost"];
const paged = (items: unknown[]) => ({ items, pageNumber: 1, pageSize: 20, totalCount: items.length, totalPages: 1 });

// One representative sample for every subset the original Google stylesheet served (checked against the font files).
const samples = {
  "latin": "Ëçé Ñü ß € — Aa Zz 09",
  "latin-ext": "Ő ő Ű ű Ł ł Ą ę č š ž ğ ș",
  "cyrillic": "Жж Ыы Щщ Яя",
  "cyrillic-ext": "Үү Өө Һһ",
  "greek": "Ωω Λλ Δπ Σσ ά",
  "vietnamese": "Ạạ Ảả Ấầ Ưư Ơơ Đđ",
} as const;
const mixedNames = [samples.cyrillic, samples["cyrillic-ext"], samples.greek, samples.vietnamese, samples["latin-ext"], samples.latin];

async function mockApi(page: Page, names: string[] = ["Saved journey"]) {
  await page.route("http://localhost:5290/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const ok = (data: unknown) => route.fulfill({ json: { succeeded: true, data } });
    if (path.endsWith("/capabilities")) return ok({ enabledFeatures: [] });
    if (path === "/api/v1/sets") return ok(paged(names.map((name, index) => ({ id: `3333333${index}-3333-4333-8333-333333333333`, name,
      version: 1, revision: 1, status: "draft", trackCount: 3, updatedAt: "2026-12-01T10:00:00Z" }))));
    if (path === "/api/v1/tracks") return ok(paged(names.map((name, index) => ({ id: `track-${index}`, title: name, artist: name,
      bpm: 122, energy: 6, musicalKey: "8A", durationSeconds: 300 }))));
    return ok(paged([]));
  });
}

// Aborts every request that is not for the app or the mocked API, and records what was attempted.
async function blockExternal(context: BrowserContext) {
  const attempted: string[] = [];
  await context.route((url) => !local.includes(url.hostname), (route) => {
    attempted.push(route.request().url());
    return route.abort("internetdisconnected");
  });
  return attempted;
}

function watchFonts(page: Page) {
  const files: { file: string; status: number; type: string }[] = [];
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.pathname.startsWith("/fonts/") && url.pathname.endsWith(".woff2"))
      files.push({ file: url.pathname.slice("/fonts/".length), status: response.status(), type: response.headers()["content-type"] ?? "" });
  });
  return files;
}
const settled = (page: Page) => page.evaluate(() => document.fonts.ready.then(() => true));

test("font hosts that never answer do not delay loading", async ({ page, context }) => {
  test.setTimeout(30_000);
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const attempted: string[] = [];
  await context.route((url) => fontHosts.includes(url.hostname), async (route) => {
    attempted.push(route.request().url());
    await held;
    await route.abort();
  });
  try {
    await mockApi(page);
    await page.goto("/builder", { waitUntil: "load", timeout: 10_000 });
    await expect(page.getByRole("heading", { name: "AI Set Builder", exact: true })).toBeVisible();
    expect(attempted).toEqual([]);
  } finally {
    release();
  }
});

test("every page loads with all external hosts blocked", async ({ page, context }) => {
  const attempted = await blockExternal(context);
  await mockApi(page);
  for (const [path, heading] of [["/builder", /^AI Set Builder$/], ["/sets", /^Saved sets$/], ["/library", /^My Library/]] as const) {
    await page.goto(path, { waitUntil: "load", timeout: 10_000 });
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await settled(page);
  }
  expect(attempted).toEqual([]);
});

test("fonts come from the app's own origin, and a Latin page loads only the Latin subsets", async ({ page, context }) => {
  const attempted = await blockExternal(context);
  const files = watchFonts(page);
  await mockApi(page);
  await page.goto("/sets", { waitUntil: "load", timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Saved journey", exact: true })).toBeVisible();
  await settled(page);
  expect(attempted).toEqual([]);
  expect(files.length).toBeGreaterThan(0);
  for (const font of files) { expect(font.status).toBe(200); expect(font.type).toContain("font/woff2"); }
  expect(files.map((font) => font.file).sort()).toEqual(expect.arrayContaining(["dm-sans-latin.woff2", "manrope-latin.woff2"]));
  expect(files.map((font) => font.file).filter((file) => !file.endsWith("-latin.woff2"))).toEqual([]);
  expect(await page.evaluate(() => document.fonts.check('700 16px "Manrope"') && document.fonts.check('400 16px "DM Sans"'))).toBe(true);
});

test("unicode-range loads each script's subset, from the app origin, when the page needs it", async ({ page, context }) => {
  const attempted = await blockExternal(context);
  const files = watchFonts(page);
  await mockApi(page, mixedNames);
  await page.goto("/sets", { waitUntil: "load", timeout: 10_000 });
  await expect(page.getByRole("heading", { name: samples.cyrillic, exact: true })).toBeVisible();
  await settled(page);
  expect(attempted).toEqual([]);
  for (const font of files) { expect(font.status, font.file).toBe(200); expect(font.type, font.file).toContain("font/woff2"); }
  const requested = new Set(files.map((font) => font.file));
  for (const subset of ["cyrillic", "cyrillic-ext", "greek", "vietnamese", "latin-ext", "latin"]) expect(requested, subset).toContain(`manrope-${subset}.woff2`);
  await page.goto("/library", { waitUntil: "load", timeout: 10_000 });
  await expect(page.getByRole("heading", { name: /^My Library/ })).toBeVisible();
  await settled(page);
  for (const subset of ["latin-ext", "latin"]) expect(new Set(files.map((font) => font.file)), subset).toContain(`dm-sans-${subset}.woff2`);
  for (const font of files) { expect(font.status, font.file).toBe(200); expect(font.type, font.file).toContain("font/woff2"); }
  expect(attempted).toEqual([]);
});

test("every served subset has glyphs for its representative characters", async ({ page, context }) => {
  await blockExternal(context);
  await mockApi(page);
  await page.goto("/builder", { waitUntil: "load", timeout: 10_000 });
  const result = await page.evaluate(async (all) => {
    const out: Record<string, { loaded: number; status: string[] }> = {};
    for (const [family, subsets] of [["Manrope", ["latin", "latin-ext", "cyrillic", "cyrillic-ext", "greek", "vietnamese"]], ["DM Sans", ["latin", "latin-ext"]]] as const) {
      for (const subset of subsets) {
        const faces = await document.fonts.load(`700 16px "${family}"`, all[subset]);
        out[`${family} ${subset}`] = { loaded: faces.length, status: faces.map((face) => face.status) };
      }
    }
    return out;
  }, samples);
  for (const [key, value] of Object.entries(result)) {
    expect(value.loaded, key).toBeGreaterThan(0);
    expect(value.status.every((status) => status === "loaded"), key).toBe(true);
  }
});
