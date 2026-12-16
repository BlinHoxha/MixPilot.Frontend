import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { insights } from "@mixpilot/shared";

type Props = {
  applied: insights.Selection;
  apply: (next: insights.Selection) => void;
  refresh: () => void;
  refreshing: boolean;
};

type Mode = insights.PeriodKind;

export function InsightsControls({ applied, apply, refresh, refreshing }: Props) {
  const [mode, setMode] = useState<Mode>(applied.period.kind);
  const [fromDate, setFromDate] = useState(applied.period.kind === "custom" ? applied.period.fromDate ?? "" : "");
  const [toDate, setToDate] = useState(applied.period.kind === "custom" ? applied.period.toDate ?? "" : "");
  const [rangeError, setRangeError] = useState<{ error: insights.RangeError; field: string } | undefined>();
  const [forgotten, setForgotten] = useState(String(applied.forgottenDays));
  const [recent, setRecent] = useState(String(applied.recentImportDays));
  const [thresholdErrors, setThresholdErrors] = useState<{ forgottenDays?: string; recentImportDays?: string }>({});
  const [open, setOpen] = useState(() => window.matchMedia?.("(min-width: 701px)").matches ?? true);

  const choose = (kind: Mode) => {
    setMode(kind);
    setRangeError(undefined);
    if (kind === "all") apply({ ...applied, period: insights.allTime });
    else if (kind === "last30" || kind === "last90") apply({ ...applied, period: insights.resolvePreset(kind, new Date()) });
  };
  const applyRange = () => {
    const result = insights.resolveCustomRange(fromDate, toDate, new Date());
    if (!result.ok) return setRangeError({ error: result.error, field: result.field });
    setRangeError(undefined);
    apply({ ...applied, period: result.period });
  };
  const applyThresholds = () => {
    const forgottenDays = Number(forgotten);
    const recentImportDays = Number(recent);
    const errors = insights.validateThresholds(forgottenDays, recentImportDays);
    setThresholdErrors(errors);
    if (errors.forgottenDays || errors.recentImportDays) return;
    apply({ ...applied, forgottenDays, recentImportDays });
  };

  return (
    <div className="insight-controls-bar">
    <details className="insight-controls" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Filters</summary>
      <div className="insight-control-grid">
        <fieldset>
          <legend>Saved sets to include</legend>
          <div className="insight-radios">
            {([["eligible", "All saved sets"], ["approved", "Approved sets only"]] as const).map(([value, label]) => (
              <label key={value} className="insight-radio">
                <input type="radio" name="insight-scope" checked={applied.scope === value} onChange={() => apply({ ...applied, scope: value })} /> {label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Period</legend>
          <div className="insight-radios">
            {([["all", "All time"], ["last30", "Last 30 days"], ["last90", "Last 90 days"], ["custom", "Custom range"]] as const).map(([value, label]) => (
              <label key={value} className="insight-radio">
                <input type="radio" name="insight-period" checked={mode === value} onChange={() => choose(value)} /> {label}
              </label>
            ))}
          </div>
          {mode === "custom" && (
            <div className="insight-range">
              <label>
                From (local date)
                <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)}
                  aria-invalid={rangeError?.field === "from" || undefined} />
              </label>
              <label>
                Until and including (local date)
                <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)}
                  aria-invalid={rangeError?.field === "to" || undefined} />
              </label>
              <button className="primary" onClick={applyRange}>Apply range</button>
              {rangeError && <p role="alert" className="insight-field-error">{insights.rangeErrorText(rangeError.error)}</p>}
            </div>
          )}
        </fieldset>
        <details className="insight-thresholds">
          <summary>Thresholds</summary>
          <label>
            Not used recently after (days, 7 to 730)
            <input inputMode="numeric" value={forgotten} onChange={(event) => setForgotten(event.target.value)}
              aria-invalid={thresholdErrors.forgottenDays ? true : undefined} aria-describedby={thresholdErrors.forgottenDays ? "insight-forgotten-error" : undefined} />
          </label>
          {thresholdErrors.forgottenDays && <p role="alert" id="insight-forgotten-error" className="insight-field-error">{thresholdErrors.forgottenDays}</p>}
          <label>
            Recently imported within (days, 1 to 365)
            <input inputMode="numeric" value={recent} onChange={(event) => setRecent(event.target.value)}
              aria-invalid={thresholdErrors.recentImportDays ? true : undefined} aria-describedby={thresholdErrors.recentImportDays ? "insight-recent-error" : undefined} />
          </label>
          {thresholdErrors.recentImportDays && <p role="alert" id="insight-recent-error" className="insight-field-error">{thresholdErrors.recentImportDays}</p>}
          <button className="primary" onClick={applyThresholds}>Apply thresholds</button>
        </details>
      </div>
    </details>
    <button onClick={refresh} disabled={refreshing} className="insight-refresh">
      <RefreshCw size={14} aria-hidden="true" /> Refresh
    </button>
    </div>
  );
}
