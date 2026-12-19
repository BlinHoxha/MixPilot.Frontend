import { expect, it } from "vitest";
import type { SetRequirements } from "../packages/api-client/src/index";
import { energySparkline, sameRequirements, visibleJourneys } from "../apps/web/src/features/sets/journeys";

const requirements: SetRequirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126, genre: null,
  mood: null, hasVocals: null, territory: "HU", energyCurve: "gradualBuild", mode: "planning", excludedTrackIds: [] };

it("hides only drafts with Same as notes, retaining server order and meaningful notes", () => {
  const drafts = [
    { variant: "best", notes: [] }, { variant: "opening", notes: ["Same as Best match"] },
    { variant: "path", notes: ["Shares 70% of its tracks with Best match (small library)"] },
  ];
  expect(visibleJourneys(drafts)).toEqual({ drafts: [drafts[0], drafts[2]], hiddenText: "1 duplicate journey hidden" });
  expect(drafts).toHaveLength(3);
  expect(visibleJourneys([drafts[0]!, { notes: ["A note", "Same as Best match"] }, drafts[1]!]))
    .toEqual({ drafts: [drafts[0]], hiddenText: "2 duplicate journeys hidden" });
  expect(visibleJourneys([{ notes: ["Not Same as Best match"] }, {}]).hiddenText).toBe("");
  expect(visibleJourneys([])).toEqual({ drafts: [], hiddenText: "" });
});

it.each([
  { durationSeconds: 7200 }, { minBpm: 121 }, { maxBpm: 127 }, { genre: "House" }, { mood: "Deep" },
  { hasVocals: false }, { territory: "GB" }, { energyCurve: "wave" as const }, { mode: "mixable" as const },
  { excludedTrackIds: ["track-1"] },
])("detects changed requirements %j", (change) => {
  expect(sameRequirements(requirements, { ...requirements, ...change })).toBe(false);
});

it("compares requirement values independently of property and exclusion order", () => {
  expect(sameRequirements(requirements, { excludedTrackIds: [], mode: "planning", energyCurve: "gradualBuild",
    territory: "HU", hasVocals: null, mood: null, genre: null, maxBpm: 126, minBpm: 120, durationSeconds: 3600 })).toBe(true);
  const excluded = ["b", "a"];
  expect(sameRequirements({ ...requirements, excludedTrackIds: excluded },
    { ...requirements, excludedTrackIds: ["a", "b"] })).toBe(true);
  expect(excluded).toEqual(["b", "a"]);
});

it("plots energy on the 1–10 scale in track order and labels every value", () => {
  expect(energySparkline([{ energy: 1 }, { energy: 5.5 }, { energy: 10 }])).toEqual({
    label: "Energy 1, 5.5, 10", segments: ["4,44 100,24 196,4"],
  });
  expect(energySparkline([{ energy: 10 }])).toEqual({ label: "Energy 10", segments: ["4,4"] });
});

it("breaks the sparkline at missing metadata and handles empty drafts", () => {
  expect(energySparkline([{ energy: 1 }, { energy: null }, { energy: 10 }])).toEqual({
    label: "Energy 1, unknown, 10", segments: ["4,44", "196,4"],
  });
  expect(energySparkline([{}])).toEqual({ label: "Energy unknown", segments: [] });
  expect(energySparkline([])).toEqual({ label: "Energy unavailable", segments: [] });
});

it("treats a Rediscovery change as changed requirements, but not category order or an absent member", () => {
  const member = { categories: ["neverUsed" as const, "forgotten" as const], scope: "eligible" as const, forgottenDays: 90, recentImportDays: 30 };
  expect(sameRequirements(requirements, { ...requirements, rediscovery: null })).toBe(true);
  expect(sameRequirements(requirements, { ...requirements, rediscovery: member })).toBe(false);
  expect(sameRequirements({ ...requirements, rediscovery: member }, requirements)).toBe(false);
  expect(sameRequirements({ ...requirements, rediscovery: member }, { ...requirements, rediscovery: { ...member, categories: ["forgotten", "neverUsed"] } })).toBe(true);
  for (const change of [{ categories: ["neverUsed" as const] }, { scope: "approved" as const }, { forgottenDays: 120 }, { recentImportDays: 14 }])
    expect(sameRequirements({ ...requirements, rediscovery: member }, { ...requirements, rediscovery: { ...member, ...change } })).toBe(false);
});
