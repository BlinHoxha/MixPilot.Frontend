import { describe, expect, it } from "vitest";
import { addCurvePoint, curveEnergyAt, curveRound, keyboardCurvePoint, moveCurvePoint, pointsFromPreset, removeCurvePoint, validateCurve } from "../packages/shared/src/curve";
import type { CurvePoint } from "../packages/shared/src/curve";
import { createMixPilotApi } from "../packages/api-client/src/index";

const endpoints = [{ at: 0, energy: 3 }, { at: 1, energy: 9 }];
const peak = [{ at: 0, energy: 4 }, { at: 0.5, energy: 9 }, { at: 1, energy: 4 }];
// In the order of EnergyCurveApiTests.InvalidPoints, including its null entry.
const invalid: (CurvePoint | null)[][] = [
  [], [{ at: 0, energy: 5 }], Array.from({ length: 13 }, (_, i) => ({ at: curveRound(i / 12), energy: 5 })),
  [{ at: 0, energy: 5 }, { at: 0, energy: 6 }, { at: 1, energy: 7 }],
  [{ at: 0, energy: 5 }, { at: 0.6, energy: 6 }, { at: 0.5, energy: 7 }, { at: 1, energy: 5 }],
  [{ at: 0.01, energy: 5 }, { at: 1, energy: 6 }],
  [{ at: 0, energy: 5 }, { at: 0.99, energy: 6 }],
  [{ at: 0, energy: 0.99 }, { at: 1, energy: 6 }],
  [{ at: 0, energy: 5 }, { at: 1, energy: 10.01 }],
  [{ at: 0, energy: 5 }, { at: 1.01, energy: 6 }, { at: 1, energy: 5 }],
  [{ at: 0, energy: 5 }, { at: 0.001, energy: 6 }, { at: 1, energy: 5 }],
  [{ at: 0, energy: 5.001 }, { at: 1, energy: 6 }], [null, { at: 1, energy: 6 }],
];

describe.each(["EnergyTargets", "Points"] as const)("validator parity for %s", (field) => {
  it.each(invalid.map((points, index) => ({ points, index })))("rejects backend InvalidPoints case $index with its server message", ({ points, index }) => {
    const message = index < 3 ? `${field} must contain 2 to 12 points.`
      : `${field} must have increasing positions from 0 to 1 and energy from 1 to 10, with at most 2 decimals.`;
    expect(validateCurve(points, field)).toEqual(Array(index === 9 || index === 12 ? 2 : 1).fill(message));
  });
  it.each([2, 12])("accepts %s boundary points and two decimals", (count) => {
    const points = Array.from({ length: count }, (_, i) => ({ at: curveRound(i / (count - 1)), energy: i === 0 ? 1 : i === count - 1 ? 10 : 4.29 }));
    expect(validateCurve(points, field)).toEqual([]);
  });
  it.each([NaN, Infinity, -Infinity])("rejects nonfinite values %s", (value) => {
    expect(validateCurve([{ at: 0, energy: value }, { at: 1, energy: 5 }], field)).toHaveLength(1);
    expect(validateCurve([{ at: 0, energy: 5 }, { at: value, energy: 5 }], field).length).toBeGreaterThan(0);
  });
});

it("adds in the largest gap, interpolates energy, refuses beyond 12, and never mutates inputs", () => {
  let points = endpoints;
  for (let i = 2; i < 12; i++) {
    points = addCurvePoint(points);
    expect(points).toHaveLength(i + 1);
    expect(validateCurve(points)).toEqual([]);
  }
  expect(addCurvePoint(points)).toEqual(points);
  expect(addCurvePoint(endpoints)).toEqual([{ at: 0, energy: 3 }, { at: 0.5, energy: 6 }, { at: 1, energy: 9 }]);
  expect(endpoints).toEqual([{ at: 0, energy: 3 }, { at: 1, energy: 9 }]);
});
it("pins endpoints, clamps bounds and keeps the neighbouring 0.01 gap", () => {
  expect(moveCurvePoint(peak, 0, 0.9, -5)[0]).toEqual({ at: 0, energy: 1 });
  expect(moveCurvePoint(peak, 2, 0.1, 40)[2]).toEqual({ at: 1, energy: 10 });
  expect(moveCurvePoint(peak, 1, -2, 6)[1]!.at).toBe(0.01);
  expect(moveCurvePoint(peak, 1, 3, 6)[1]!.at).toBe(0.99);
  const tight = [{ at: 0, energy: 1 }, { at: 0.01, energy: 2 }, { at: 0.02, energy: 3 }, { at: 1, energy: 4 }];
  expect(moveCurvePoint(tight, 1, 0.5, 2)).toEqual(tight);
  expect(addCurvePoint(tight, 0.005)).toEqual(tight);
  expect(addCurvePoint(peak, 0.5, 11)[1]).toEqual({ at: 0.49, energy: 10 });
  expect(addCurvePoint(peak, 3, 11)[2]).toEqual({ at: 0.99, energy: 10 });
  expect(addCurvePoint(peak, -3, -1)[1]).toEqual({ at: 0.01, energy: 1 });
});
it("removes only interior points and refuses fewer than 2", () => {
  expect(removeCurvePoint(peak, 1)).toEqual([{ at: 0, energy: 4 }, { at: 1, energy: 4 }]);
  expect(removeCurvePoint(peak, 0)).toEqual(peak);
  expect(removeCurvePoint(peak, 2)).toEqual(peak);
  expect(removeCurvePoint(endpoints, 1)).toEqual(endpoints);
});
it("rounds numeric and pointer changes and has no repeated-key floating point drift", () => {
  expect(curveRound(1.005)).toBe(1.01);
  expect(moveCurvePoint(peak, 1, 0.5555, 6.5555)[1]).toEqual({ at: 0.56, energy: 6.56 });
  let points = peak;
  for (let i = 0; i < 30; i++) points = keyboardCurvePoint(points, 1, "ArrowLeft", true);
  for (let i = 0; i < 30; i++) points = keyboardCurvePoint(points, 1, "ArrowRight", true);
  expect(points).toEqual(peak);
  points = [{ at: 0, energy: 1 }, { at: 1, energy: 1 }];
  for (let i = 0; i < 50; i++) points = keyboardCurvePoint(points, 0, "ArrowUp", true);
  expect(points[0]!.energy).toBe(6);
  expect(validateCurve(points)).toEqual([]);
});
it.each([
  ["ArrowLeft", false, 0.45, 9], ["ArrowRight", false, 0.55, 9], ["ArrowDown", false, 0.5, 8],
  ["ArrowUp", false, 0.5, 10], ["ArrowLeft", true, 0.49, 9], ["ArrowRight", true, 0.51, 9],
  ["ArrowDown", true, 0.5, 8.9], ["ArrowUp", true, 0.5, 9.1],
] as const)("keyboard %s shift %s", (key, shift, at, energy) => {
  expect(keyboardCurvePoint(peak, 1, key, shift)[1]).toEqual({ at, energy });
});
it.each(["Delete", "Backspace"])("keyboard %s respects endpoint removal constraints", (key) => {
  expect(keyboardCurvePoint(peak, 1, key)).toHaveLength(2);
  expect(keyboardCurvePoint(peak, 0, key)).toEqual(peak);
});
it("converts all published presets by copying points exactly, including sampled wave", () => {
  const presets = [endpoints, peak, [{ at: 0, energy: 8.5 }, { at: 1, energy: 8.5 }], [{ at: 0, energy: 2 }, { at: 1, energy: 5 }],
    Array.from({ length: 12 }, (_, i) => ({ at: curveRound(i / 11), energy: curveRound(5 + Math.sin(i) * 2) }))];
  for (const points of presets) {
    const converted = pointsFromPreset({ points });
    expect(converted).toEqual(points);
    expect(validateCurve(converted)).toEqual([]);
    converted[0]!.energy = 10;
    expect(points[0]!.energy).not.toBe(10);
  }
  expect(curveEnergyAt(peak, 0.25)).toBe(6.5);
  expect(curveEnergyAt(peak, -1)).toBe(4);
  expect(curveEnergyAt(peak, 2)).toBe(4);
});

it("uses every profile endpoint with paging, revisions, idempotency, envelopes and 204 deletes", async () => {
  const requests: Request[] = [];
  const profile = { id: "profile-1", name: "Peak", revision: 2, points: peak };
  const api = createMixPilotApi({ baseUrl: "https://fixture.test", fetch: async (input) => {
    const request = input as Request; requests.push(request);
    const url = new URL(request.url);
    if (request.method === "DELETE") return new Response(null, { status: 204 });
    const data = url.pathname.endsWith("presets") ? [{ points: peak }]
      : url.pathname.endsWith("energy-profiles") && request.method === "GET" ? { items: [profile] } : profile;
    return new Response(JSON.stringify({ succeeded: true, data }), { headers: { "Content-Type": "application/json" } });
  } });
  expect(await api.energyCurvePresets()).toEqual([{ points: peak }]);
  expect(await api.energyProfiles(2)).toEqual({ items: [profile] });
  expect(await api.energyProfile("profile-1")).toEqual(profile);
  await api.createEnergyProfile({ name: "Peak", points: peak, expectedRevision: 0 }, "create-key");
  await api.updateEnergyProfile("profile-1", { name: "Renamed", points: peak, expectedRevision: 2 });
  await api.duplicateEnergyProfile("profile-1", { name: "Copy" }, "copy-key");
  await api.deleteEnergyProfile("profile-1", 2);
  expect(requests.map((request) => [request.method, new URL(request.url).pathname])).toEqual([
    ["GET", "/api/v1/energy-curves/presets"], ["GET", "/api/v1/energy-profiles"], ["GET", "/api/v1/energy-profiles/profile-1"],
    ["POST", "/api/v1/energy-profiles"], ["PUT", "/api/v1/energy-profiles/profile-1"],
    ["POST", "/api/v1/energy-profiles/profile-1/duplicate"], ["DELETE", "/api/v1/energy-profiles/profile-1"],
  ]);
  expect(new URL(requests[1]!.url).searchParams.toString()).toBe("PageNumber=2&PageSize=20");
  expect(new URL(requests[6]!.url).searchParams.get("expectedRevision")).toBe("2");
  expect(requests[3]!.headers.get("Idempotency-Key")).toBe("create-key");
  expect(await requests[3]!.json()).toEqual({ name: "Peak", points: peak, expectedRevision: 0 });
  expect(await requests[4]!.json()).toEqual({ name: "Renamed", points: peak, expectedRevision: 2 });
  expect(requests[5]!.headers.get("Idempotency-Key")).toBe("copy-key");
  expect(await requests[5]!.json()).toEqual({ name: "Copy" });
});
