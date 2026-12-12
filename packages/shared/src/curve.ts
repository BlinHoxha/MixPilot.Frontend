export type CurvePoint = { at: number; energy: number };

// Do calculations in hundredths; convert to decimal only at the boundary.
const ticks = (value: number) => Math.round((value + Number.EPSILON) * 100);
export const curveRound = (value: number) => ticks(value) / 100;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function validateCurve(points: readonly (CurvePoint | null)[], field: "EnergyTargets" | "Points" = "EnergyTargets"): string[] {
  if (points.length < 2 || points.length > 12) return [`${field} must contain 2 to 12 points.`];
  return points.flatMap((point, index) => {
    const previous = points[index - 1];
    const invalid = !point || !Number.isFinite(point.at) || !Number.isFinite(point.energy)
      || point.at < 0 || point.at > 1 || point.energy < 1 || point.energy > 10
      || point.at !== curveRound(point.at) || point.energy !== curveRound(point.energy)
      || (index === 0 && point.at !== 0) || (index === points.length - 1 && point.at !== 1)
      || (index > 0 && (!previous || point.at <= previous.at));
    return invalid ? [`${field} must have increasing positions from 0 to 1 and energy from 1 to 10, with at most 2 decimals.`] : [];
  });
}

export function pointsFromPreset(preset: { points?: readonly CurvePoint[] }): CurvePoint[] {
  return (preset.points ?? []).map((point) => ({ ...point }));
}

export function moveCurvePoint(points: readonly CurvePoint[], index: number, at: number, energy: number): CurvePoint[] {
  if (!points[index] || !Number.isFinite(at) || !Number.isFinite(energy)) return [...points];
  const position = index === 0 ? 0 : index === points.length - 1 ? 100
    : clamp(ticks(at), ticks(points[index - 1]!.at) + 1, ticks(points[index + 1]!.at) - 1);
  return points.map((point, i) => i === index ? { at: position / 100, energy: clamp(ticks(energy), 100, 1000) / 100 } : { ...point });
}

export function curveEnergyAt(points: readonly CurvePoint[], at: number): number {
  if (!points.length) return 3;
  const right = points.findIndex((point) => point.at >= at);
  if (right <= 0) return points[right === 0 ? 0 : points.length - 1]!.energy;
  const a = points[right - 1]!, b = points[right]!;
  return a.energy + (b.energy - a.energy) * (at - a.at) / (b.at - a.at);
}

export function addCurvePoint(points: readonly CurvePoint[], at?: number, energy?: number): CurvePoint[] {
  if (points.length >= 12 || points.length < 2) return [...points];
  let index = 1;
  if (at == null) {
    for (let i = 2; i < points.length; i++)
      if (ticks(points[i]!.at) - ticks(points[i - 1]!.at) > ticks(points[index]!.at) - ticks(points[index - 1]!.at)) index = i;
  } else {
    if (!Number.isFinite(at)) return [...points];
    index = points.findIndex((point) => point.at >= at);
    if (index < 0) index = points.length - 1;
    if (index <= 0) index = 1;
  }
  const min = ticks(points[index - 1]!.at) + 1, max = ticks(points[index]!.at) - 1;
  if (min > max || (energy != null && !Number.isFinite(energy))) return [...points];
  const position = clamp(at == null ? Math.round((min + max) / 2) : ticks(at), min, max) / 100;
  const point = { at: position, energy: clamp(ticks(energy ?? curveEnergyAt(points, position)), 100, 1000) / 100 };
  return [...points.slice(0, index), point, ...points.slice(index)];
}

export function removeCurvePoint(points: readonly CurvePoint[], index: number): CurvePoint[] {
  return points.length <= 2 || index <= 0 || index >= points.length - 1 ? [...points] : points.filter((_, i) => i !== index);
}

export function keyboardCurvePoint(points: readonly CurvePoint[], index: number, key: string, shift = false): CurvePoint[] {
  const point = points[index];
  if (!point) return [...points];
  if (key === "Delete" || key === "Backspace") return removeCurvePoint(points, index);
  const dx = shift ? 1 : 5, dy = shift ? 10 : 100;
  return moveCurvePoint(points, index,
    (ticks(point.at) + (key === "ArrowRight" ? dx : key === "ArrowLeft" ? -dx : 0)) / 100,
    (ticks(point.energy) + (key === "ArrowUp" ? dy : key === "ArrowDown" ? -dy : 0)) / 100);
}
