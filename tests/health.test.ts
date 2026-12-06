import { expect, it } from "vitest";
import { bestHealthIndex, healthDelta, transitionClass, transitionStatus } from "../apps/web/src/features/sets/health";

it.each([
  [{ harmonic: 1, flags: [] }, "good", "compatible"],
  [{ harmonic: 0.8 }, "good", "compatible"],
  [{ harmonic: 0.799 }, "workable", "workable key change"],
  [{ harmonic: null, flags: ["unknownMetadata"] }, "unknown", "missing metadata"],
  [{ harmonic: null }, "unknown", "missing metadata"],
  [{ harmonic: 0.85, flags: ["bpmJump"] }, "bad", "BPM jump"],
  [{ harmonic: 0.85, flags: ["energyDrop"] }, "bad", "energy drop"],
  [{ harmonic: 0.3, flags: ["keyClash", "bpmJump", "energyDrop", "unknownMetadata"] }, "bad", "key clash, BPM jump, energy drop, missing metadata"],
  [{ harmonic: 0.65, flags: ["unknownMetadata"] }, "unknown", "missing metadata"],
] as const)("classifies and describes transition %j", (transition, kind, status) => {
  const value = { ...transition, ...("flags" in transition ? { flags: [...transition.flags] } : {}) };
  expect(transitionClass(value)).toBe(kind);
  expect(transitionStatus(value)).toBe(status);
});

it.each([[8, "+8"], [-3, "−3"], [0, "±0"], [-0, "±0"]] as const)("formats health delta %s", (value, expected) => {
  expect(healthDelta(value)).toBe(expected);
});

it("chooses the first largest positive health improvement without changing rank order", () => {
  const items = [
    { trackId: "ranked-first", healthScore: 70, healthDelta: -2 },
    { trackId: "small", healthScore: 73, healthDelta: 1 },
    { trackId: "best", healthScore: 80, healthDelta: 8 },
    { trackId: "tied", healthScore: 80, healthDelta: 8 },
  ];
  expect(bestHealthIndex(items)).toBe(2);
  expect(items.map((item) => item.trackId)).toEqual(["ranked-first", "small", "best", "tied"]);
});

it.each([
  { items: [] },
  { items: [{ healthScore: 70, healthDelta: 0 }, { healthScore: 69, healthDelta: -1 }] },
  { items: [{}, { healthScore: null, healthDelta: 5 }, { healthScore: 80, healthDelta: null }] },
])("omits the best badge without a scored positive prediction: %j", ({ items }) => {
  expect(bestHealthIndex(items)).toBe(-1);
});
