import { expect, it, vi } from "vitest";
import { duration, normalizeTags, parseTags, setInput, trackInput } from "../packages/shared/src/index";
const track = {
  title: "Midnight",
  artist: "Test Artist",
  version: "",
  durationSeconds: 300,
  bpm: null,
  musicalKey: null,
  energy: null,
  genre: "",
  mood: "",
  hasVocals: null,
};
it("preserves unknown analysis values instead of inventing zeroes", () => {
  expect(trackInput.parse(track).bpm).toBeNull();
  expect(duration(undefined)).toBe("Unknown");
});
it("rejects invalid Camelot keys and fractional energy", () => {
  expect(trackInput.safeParse({ ...track, musicalKey: "13A" }).success).toBe(
    false,
  );
  expect(trackInput.safeParse({ ...track, energy: 4.5 }).success).toBe(false);
});
it("rejects inverted BPM constraints before submission", () => {
  expect(
    setInput.safeParse({
      name: "My set",
      durationMinutes: 60,
      minBpm: 130,
      maxBpm: 120,
      genre: "",
      territory: "HU",
      energyCurve: "gradualBuild",
    }).success,
  ).toBe(false);
});
it("formats seconds consistently for both clients", () => {
  expect(duration(438)).toBe("7:18");
  expect(duration(0)).toBe("0:00");
});

it("normalizes comma-separated tags, dropping empties and keeping the first spelling", () => {
  expect(parseTags("  Deep   House, , WARM\tup,deep house, warm up, "))
    .toEqual(["Deep House", "WARM up"]);
  expect(normalizeTags(["  a\n b  ", "A B", "", "   ", "C"]))
    .toEqual(["a b", "C"]);
  expect(parseTags("")).toEqual([]);
  expect(trackInput.parse({ ...track, tags: ["  Deep   House", "deep house", ""] }).tags)
    .toEqual(["Deep House"]);
});

it.each([
  ["a|b"],
  ["x".repeat(41)],
  Array.from({ length: 21 }, (_, i) => `tag ${i}`),
])("rejects invalid tags: %j", (...tags) => {
  expect(trackInput.safeParse({ ...track, tags }).success).toBe(false);
});

it("applies tag count and length limits after normalization", () => {
  const tags = Array.from({ length: 20 }, (_, i) => `tag ${i}`);
  expect(trackInput.parse({ ...track, tags: [...tags, " TAG  0 ", ""] }).tags).toEqual(tags);
  expect(trackInput.parse({ ...track, tags: [`  ${"x".repeat(40)}  `] }).tags)
    .toEqual(["x".repeat(40)]);
});

it("trims optional metadata and enforces its text limits", () => {
  expect(trackInput.parse({ ...track, album: " Album ", label: " Label ", subgenre: " House " }))
    .toMatchObject({ album: "Album", label: "Label", subgenre: "House" });
  for (const [field, limit] of [["album", 200], ["label", 200], ["subgenre", 100]] as const) {
    expect(trackInput.safeParse({ ...track, [field]: "x".repeat(limit) }).success).toBe(true);
    expect(trackInput.safeParse({ ...track, [field]: "x".repeat(limit + 1) }).success).toBe(false);
  }
  expect(trackInput.parse({ ...track, album: "", label: "", subgenre: "", tags: [], releaseDate: null }))
    .toMatchObject({ album: "", label: "", subgenre: "", tags: [], releaseDate: null });
});

it("checks full calendar dates and inclusive UTC release-date bounds", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-12-01T00:01:00Z"));
    for (const date of ["1900-01-01", "2024-02-29", "2027-12-01"])
      expect(trackInput.safeParse({ ...track, releaseDate: date }).success).toBe(true);
    for (const date of ["1899-12-31", "2027-12-02", "2026-02-29", "2024-02-30",
      "2026-13-01", "2026-1-01", "12/01/2026", "2026-12-01T00:00:00Z", ""])
      expect(trackInput.safeParse({ ...track, releaseDate: date }).success).toBe(false);
    expect(trackInput.safeParse({ ...track, releaseDate: null }).success).toBe(true);
    expect(trackInput.safeParse(track).success).toBe(true);
    // DateOnly.AddYears clamps February 29 to February 28 the following year.
    vi.setSystemTime(new Date("2024-02-29T23:59:00Z"));
    expect(trackInput.safeParse({ ...track, releaseDate: "2025-02-28" }).success).toBe(true);
    expect(trackInput.safeParse({ ...track, releaseDate: "2025-03-01" }).success).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});
