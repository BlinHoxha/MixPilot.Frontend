import { useQuery } from "@tanstack/react-query";
import { insights } from "@mixpilot/shared";
import { useSession } from "../../core/session";

// One summary request feeds every card. Nothing here polls, prefetches or refetches on focus or reconnect; the page offers an
// explicit Refresh. A track page may be shown as a placeholder only while the filters are unchanged (see sameTrackFilters).
const behaviour = { staleTime: 60_000, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;

export function useInsightSummary(selection: insights.Selection, enabled: boolean) {
  const { api, identity } = useSession();
  return useQuery({
    queryKey: insights.insightKeys.summary(identity, selection),
    queryFn: ({ signal }) => api.insightsSummary({ ...insights.queryOf(selection), top: insights.defaults.top }, signal),
    enabled,
    ...behaviour,
  });
}

export function useInsightTracks(selection: insights.Selection, view: insights.TrackView, pageNumber: number, enabled: boolean) {
  const { api, identity } = useSession();
  const queryKey = insights.insightKeys.tracks(identity, selection, view, pageNumber);
  const effective = insights.effectiveView(view, selection);
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => api.insightsTracks({
      ...insights.queryOf(selection),
      pageNumber,
      pageSize: insights.defaults.pageSize,
      status: effective.status,
      sortBy: effective.sortBy,
      direction: effective.sortBy ? effective.direction : undefined,
    }, signal),
    enabled,
    placeholderData: (previous, previousQuery) =>
      previousQuery && insights.sameTrackFilters(previousQuery.queryKey[3], queryKey[3]) ? previous : undefined,
    ...behaviour,
  });
}
