import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CircleDashed, CircleDot, Clock } from "lucide-react";
import type { InsightTrack } from "@mixpilot/api-client";
import { insights } from "@mixpilot/shared";
import { Empty, Pagination } from "../../components/ui";
import { useSession } from "../../core/session";
import { InsightsFailure } from "./InsightsFailure";
import { IntegrityNotice, ProvisionalBadge } from "./IntegrityNotice";
import { useInsightTracks } from "./useInsightQueries";

type Props = {
  selection: insights.Selection;
  view: insights.TrackView;
  page: number;
  setPage: (page: number) => void;
  setStatus: (status: insights.StatusFilter) => void;
  setSort: (sortBy: insights.SortKey | undefined, direction: insights.Direction | undefined) => void;
  describe: string;
};

function StatusIcon({ status }: { status: string | undefined }) {
  if (status === "neverUsed") return <CircleDashed size={14} aria-hidden="true" />;
  if (status === "forgotten") return <Clock size={14} aria-hidden="true" />;
  return <CircleDot size={14} aria-hidden="true" />;
}

function TrackRow({ track, periodOn, forgottenDays, provisional }: { track: InsightTrack; periodOn: boolean; forgottenDays: number; provisional: boolean }) {
  return (
    <tr>
      <td data-label="Track"><strong>{track.title}</strong>{track.version ? <small> {track.version}</small> : null}</td>
      <td data-label="Artist">{insights.metadataText(track.artist)}</td>
      <td data-label="Genre">{insights.metadataText(track.genre)}{track.subgenre?.trim() ? ` · ${track.subgenre.trim()}` : ""}</td>
      <td data-label="Saved-set history">
        <span className={`insight-status insight-status-${track.status}`}>
          <StatusIcon status={track.status} /> {insights.statusLabel(track.status, track.recentlyImported, forgottenDays)}
        </span>
        {provisional && <> <ProvisionalBadge /></>}
      </td>
      <td data-label="Saved sets, all time">{track.allTimeSavedSetCount ?? 0}{provisional && " (provisional)"}</td>
      {periodOn && <td data-label="Saved sets, selected period">{track.selectedPeriodSavedSetCount ?? 0}{provisional && " (provisional)"}</td>}
      <td data-label="Last in a saved set">{track.lastSavedSetAt ? insights.formatLocalInstant(track.lastSavedSetAt) : "Never"}</td>
      <td data-label="Imported">{track.importedAt ? insights.formatLocalInstant(track.importedAt) : "Unknown"}</td>
    </tr>
  );
}

export function InsightsTracks({ selection, view, page, setPage, setStatus, setSort, describe }: Props) {
  const result = useInsightTracks(selection, view, page, true);
  const periodOn = insights.periodSelected(selection.period);
  const effective = insights.effectiveView(view, selection);
  const data = result.data;
  const pageData = data?.tracks;
  const { identity } = useSession();
  const queryClient = useQueryClient();
  // The results can shrink while a later page is open. Such a response is never shown (no "Page 2 of 1"): the page moves to the
  // last one that exists. That page is bounded below by 1, so this settles after at most one further request per shrink.
  const lastPage = Math.max(1, pageData?.totalPages ?? 1);
  const outOfRange = pageData !== undefined && !result.isPlaceholderData && page > lastPage;
  const unshowable = outOfRange || (pageData?.pageNumber ?? 1) > lastPage;
  useEffect(() => {
    if (!outOfRange) return;
    // Pages cached before the results shrank would show rows that may no longer exist.
    queryClient.removeQueries({ queryKey: [identity, "insights", "tracks"], type: "inactive" });
    setPage(lastPage);
  }, [outOfRange, lastPage, identity, queryClient, setPage]);
  const provisional = (group: string) => insights.isProvisional(data?.integrity, group);
  const caption = data ? insights.captionLines(data) : undefined;
  const loadingPage = result.isPlaceholderData;

  return (
    <>
      <div className="insight-toolbar">
        <div role="group" aria-label="Show tracks" className="insight-chips">
          {insights.statusFilters.map((filter) => (
            <button key={filter.value} aria-pressed={effective.status === filter.value} onClick={() => setStatus(filter.value)}>{filter.label}</button>
          ))}
        </div>
        <div className="insight-sort">
          <label>
            Sort by
            <select value={effective.sortBy ?? ""} onChange={(event) => {
              const value = event.target.value as insights.SortKey | "";
              setSort(value === "" ? undefined : value, value === "" ? undefined : effective.direction);
            }}>
              <option value="">Newest import first (default)</option>
              {insights.sortOptions.filter((option) => !option.needsPeriod || periodOn).map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label>
            Order
            <select value={effective.direction ?? ""} disabled={effective.sortBy === undefined} onChange={(event) =>
              setSort(effective.sortBy, (event.target.value || undefined) as insights.Direction | undefined)}>
              <option value="">Default for this sort</option>
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </label>
        </div>
      </div>

      {(result.isPending || unshowable) && !result.isError && (
        <p role="status" className="loading" aria-busy="true">Updating for {describe}…</p>
      )}
      {result.isError && !data && <InsightsFailure error={result.error} retry={() => void result.refetch()} />}
      {result.isRefetchError && data && (
        <div role="alert" className="error insight-error">
          <strong>Could not refresh. Showing results calculated {caption?.calculated.replace("Calculated ", "")}.</strong>
          <button onClick={() => void result.refetch()}>Retry</button>
        </div>
      )}
      {data && caption && !unshowable && (
        <>
          <p className="insight-caption">
            <strong>{caption.scope}</strong> · {caption.period}
            {caption.instants && <> (<code>{caption.instants}</code>)</>} · {caption.thresholds} {caption.calculated}.
          </p>
          <IntegrityNotice integrity={data.integrity} />
          {loadingPage && <p role="status" className="insight-loading-page">Loading page {page}…</p>}
          <div aria-busy={loadingPage || result.isFetching} className={loadingPage ? "insight-dim" : undefined}>
            {(pageData?.items ?? []).length === 0 ? (
              <Empty title="No tracks match">No tracks match this filter. Try another group, or change the scope or thresholds.</Empty>
            ) : (
              <div className="table-scroll">
                <table className="insight-table insight-tracks">
                  <caption className="sr-only">Tracks and their saved-set history, {pageData?.totalCount ?? 0} in total</caption>
                  <thead>
                    <tr>
                      <th scope="col">Track</th><th scope="col">Artist</th><th scope="col">Genre</th><th scope="col">Saved-set history</th>
                      <th scope="col">Saved sets, all time</th>
                      {periodOn && <th scope="col">Saved sets, selected period</th>}
                      <th scope="col">Last in a saved set</th><th scope="col">Imported</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(pageData?.items ?? []).map((track) => (
                      <TrackRow key={track.trackId} track={track} periodOn={periodOn}
                        forgottenDays={data.parameters?.forgottenDays ?? insights.defaults.forgottenDays}
                        provisional={provisional("classification") || provisional("usageCounts")} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="muted">{pageData?.totalCount ?? 0} tracks</p>
          <Pagination page={pageData?.pageNumber ?? page} pages={pageData?.totalPages ?? 1} change={setPage} />
        </>
      )}
    </>
  );
}
