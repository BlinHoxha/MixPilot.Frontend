import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { ApiError } from "@mixpilot/api-client";
import type { SetRequirements } from "@mixpilot/api-client";
import { useSession } from "../../core/session";
import { Failure, Loading } from "../../components/ui";

export function EligibilityPanel({ requirements, clear, profileUnavailable }: {
  requirements: SetRequirements;
  profileUnavailable?: () => void;
  clear: (filter: "genre" | "mood" | "vocals") => void;
}) {
  const { api, identity } = useSession();
  const query = useQuery({
    queryKey: [identity, "set-eligibility", requirements],
    queryFn: ({ signal }) => api.setEligibility(requirements, signal),
    staleTime: 0,
  });
  const data = query.data;
  const handled = useRef<unknown>(null);
  useEffect(() => {
    if (handled.current === query.error) return;
    handled.current = query.error;
    if (requirements.energyProfileId && query.error instanceof ApiError && query.error.status === 404) profileUnavailable?.();
  }, [query.error, requirements.energyProfileId, profileUnavailable]);
  const blocking = data?.blockingFilter;
  const clearable = blocking === "genre" || blocking === "mood" || blocking === "vocals" ? blocking : undefined;
  return <section className="eligibility-panel" aria-label="Why no tracks matched">
    <h2>Why no tracks matched</h2>
    {query.isPending && <Loading />}
    <Failure error={query.error} retry={() => void query.refetch()} />
    {data && <>
      <p>Library: {data.libraryCount} tracks · Eligible: {data.eligibleCount}</p>
      <ol>{data.steps?.map((step) => <li key={step.filter}
        className={step.filter === blocking ? "blocking-step" : undefined}>
        {step.filter === blocking ? <strong>{step.description}: {step.remainingCount}</strong>
          : <>{step.description}: {step.remainingCount}</>}
      </li>)}</ol>
      {clearable && <button onClick={() => clear(clearable)}>Clear {clearable}</button>}
      <p className="muted caption">Counts reflect your current library using the requirements you submitted. Adjust the fields above, then generate again.</p>
    </>}
  </section>;
}
