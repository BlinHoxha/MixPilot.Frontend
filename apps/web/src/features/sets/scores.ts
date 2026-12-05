export function scoreDifference(score: number | undefined, current: number): string {
  if (score == null) return "—";
  const difference = Math.round((score - current) * 100);
  return difference > 0 ? `+${difference}` : difference < 0 ? `−${Math.abs(difference)}` : "0";
}
