import { insights } from "@mixpilot/shared";

/** Utilization as a native meter plus text, so the figure never depends on the graphic. */
export function UtilizationMeter({ used, total, utilization }: { used: number; total: number; utilization: number }) {
  const text = `${used} of ${total} tracks (${insights.percent(utilization)})`;
  return (
    <div className="insight-meter">
      <meter min={0} max={100} value={Math.round(Math.min(1, Math.max(0, utilization)) * 1000) / 10} aria-label={`Library in saved sets: ${text}`} />
      <span>{text}</span>
    </div>
  );
}

type Segment = { key: string; label: string; count: number };

/** A stacked bar with distinct patterns (not only colours). The table next to it carries the same numbers. */
export function ClassificationBar({ segments }: { segments: Segment[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);
  const summary = segments.map((segment) => `${segment.label} ${segment.count}`).join(", ");
  if (total === 0) return null;
  return (
    <div className="insight-bar" role="img" aria-label={`Library classification: ${summary}`}>
      {segments.filter((segment) => segment.count > 0).map((segment) => (
        <span key={segment.key} className={`insight-seg insight-seg-${segment.key}`} style={{ flexGrow: segment.count }} title={`${segment.label}: ${segment.count}`} />
      ))}
    </div>
  );
}

export function RankingBar({ share }: { share: number }) {
  return <span className="insight-rank-bar" aria-hidden="true" style={{ width: `${Math.max(2, Math.min(100, share * 100))}%` }} />;
}
