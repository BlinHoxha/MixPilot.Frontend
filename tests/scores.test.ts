import { expect, it } from "vitest";
import { scoreDifference } from "../apps/web/src/features/sets/scores";

it.each([
  [0.923, 0.89, "+3"], [0.87, 0.89, "−2"], [0.89, 0.89, "0"],
  [0.889, 0.89, "0"], [0.891, 0.89, "0"], [0, 1, "−100"],
  [1, 0, "+100"], [undefined, 0.89, "—"],
] as const)("formats score %s against baseline %s as %s percentage points", (score, current, expected) => {
  expect(scoreDifference(score, current)).toBe(expected);
});
