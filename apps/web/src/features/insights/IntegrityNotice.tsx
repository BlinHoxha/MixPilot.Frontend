import { useId } from "react";
import { AlertTriangle } from "lucide-react";
import type { InsightIntegrity } from "@mixpilot/api-client";
import { insights } from "@mixpilot/shared";

export function ProvisionalBadge() {
  return (
    <span className="insight-badge">
      <AlertTriangle size={12} aria-hidden="true" /> Provisional
    </span>
  );
}

/** Rendered from the integrity block of the response being shown, never from another query. */
export function IntegrityNotice({ integrity }: { integrity: InsightIntegrity | undefined }) {
  const headingId = useId();
  const view = insights.integrityView(integrity);
  if (view.complete) return null;
  return (
    <section className="insight-integrity" aria-labelledby={headingId}>
      <h3 id={headingId}>
        <AlertTriangle size={18} aria-hidden="true" /> Some saved sets could not be read
      </h3>
      <p>
        Results marked Provisional may be incomplete. Tracks that appear only in saved sets that could not be read can be shown
        as not in any saved set or not used recently.
      </p>
      {view.lines.length > 0 && (
        <ul>
          {view.lines.map((line) => <li key={line}>{line}</li>)}
        </ul>
      )}
      {view.provisional.length > 0 && <p>Provisional: {view.provisional.join(", ")}.</p>}
      <details>
        <summary>Diagnostic details</summary>
        {view.reasons.length > 0 ? (
          <ul>
            {view.reasons.map((reason) => <li key={reason.key}>{reason.count} × {reason.label}</li>)}
          </ul>
        ) : (
          <p>No further detail was reported.</p>
        )}
        {view.setIds.length > 0 && (
          <>
            <p>Saved sets that could not be read{view.moreSetIds ? " (the first ones only)" : ""}:</p>
            <ul className="insight-ids">
              {view.setIds.map((id) => <li key={id}><code>{id}</code></li>)}
            </ul>
          </>
        )}
      </details>
    </section>
  );
}
