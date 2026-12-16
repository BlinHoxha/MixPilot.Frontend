import { ApiError } from "@mixpilot/api-client";
import { insights } from "@mixpilot/shared";

/** Fixed text by status. Never renders the backend's message, field errors, detail, URLs or other internals. */
export function InsightsFailure({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null;
  const status = error instanceof ApiError ? error.status : undefined;
  const reference = error instanceof ApiError && error.traceId && /^[A-Za-z0-9-]{1,64}$/.test(error.traceId) ? error.traceId : undefined;
  return (
    <div role="alert" className="error insight-error">
      <strong>{insights.insightErrorText(status)}</strong>
      {reference && <small> Reference: {reference}</small>}
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  );
}
