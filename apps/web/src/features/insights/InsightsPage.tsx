import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { insights } from "@mixpilot/shared";
import { Loading } from "../../components/ui";
import { useSession } from "../../core/session";
import { useCapabilities } from "../sets/useCapabilities";
import { InsightsControls } from "./InsightsControls";
import { InsightsFailure } from "./InsightsFailure";
import { InsightsOverview } from "./InsightsOverview";
import { InsightsTracks } from "./InsightsTracks";
import { useInsightSummary } from "./useInsightQueries";

type Tab = "overview" | "tracks";
const tabs: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "tracks", label: "Tracks" },
];

export function InsightsPage() {
  const capabilities = useCapabilities();
  if (capabilities.isPending) return <Loading />;
  if (capabilities.error) return <InsightsFailure error={capabilities.error} retry={() => void capabilities.refetch()} />;
  if (!capabilities.data?.enabledFeatures?.includes("libraryInsights"))
    return (
      <div className="empty">
        <h1>Insights</h1>
        <p>Library insights are not available on this server.</p>
      </div>
    );
  return <InsightsWorkspace />;
}

function describeSelection(selection: insights.Selection) {
  const period = insights.periodSelected(selection.period)
    ? `${selection.period.fromDate ? `from ${selection.period.fromDate}` : "until now"}${selection.period.toDate ? ` until ${selection.period.toDate}` : ""}`
    : "all time";
  return `${insights.scopeLabel(selection.scope).toLowerCase()}, ${period}`;
}

function InsightsWorkspace() {
  const { identity } = useSession();
  const queryClient = useQueryClient();
  const [applied, setApplied] = useState<insights.Selection>(() => insights.defaultSelection());
  const [tab, setTab] = useState<Tab>("overview");
  const [view, setView] = useState<insights.TrackView>({ status: "all" });
  const [page, setPage] = useState(1);
  const summary = useInsightSummary(applied, tab === "overview");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ overview: null, tracks: null });
  const focusHeading = useRef(false);

  // Focus moves to the panel heading only when a card or row opens the Tracks tab (the activating button disappears); clicking or
  // arrowing between tabs keeps focus on the tab list, as in the tabs pattern. The first render never steals focus.
  useEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    headingRef.current?.focus();
  }, [tab]);

  const select = (next: Tab) => setTab(next);
  const applySelection = (next: insights.Selection) => {
    setApplied(next);
    setPage(1);
    setView((current) => insights.effectiveView(current, next));
  };
  const openTracks = (status: insights.StatusFilter) => {
    setView((current) => ({ ...current, status }));
    setPage(1);
    focusHeading.current = true;
    select("tracks");
  };
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const order = tabs.map((item) => item.key);
    const index = order.indexOf(tab);
    const next = event.key === "ArrowRight" ? order[(index + 1) % order.length]
      : event.key === "ArrowLeft" ? order[(index + order.length - 1) % order.length]
      : event.key === "Home" ? order[0] : event.key === "End" ? order[order.length - 1] : undefined;
    if (!next) return;
    event.preventDefault();
    select(next);
    tabRefs.current[next]?.focus();
  };

  // Refresh updates the visible tab only. Presets are resolved again now (so a preset rolls over local midnight here, never
  // silently); the other tab is only marked stale and loads when it is next opened.
  const refresh = () => {
    const period = applied.period;
    const resolved: insights.Selection = period.kind === "last30" || period.kind === "last90"
      ? { ...applied, period: insights.resolvePreset(period.kind, new Date()) }
      : applied;
    const other = tab === "overview" ? "tracks" : "summary";
    const mine = tab === "overview" ? "summary" : "tracks";
    void queryClient.invalidateQueries({ queryKey: [identity, "insights", other], refetchType: "none" });
    if (resolved.period.from !== applied.period.from) {
      void queryClient.invalidateQueries({ queryKey: [identity, "insights", mine], refetchType: "none" });
      applySelection(resolved);
      return;
    }
    void queryClient.invalidateQueries({ queryKey: [identity, "insights", mine], refetchType: "active" });
  };

  const tabId = (key: Tab) => `insight-tab-${key}`;
  const refreshing = useIsFetching({ queryKey: [identity, "insights"] }) > 0;
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">LIBRARY INTELLIGENCE</p>
          <h1>Insights</h1>
          <p>
            How your library appears in your saved sets. Saved sets are plans: this is not a record of what you used in a live set.
          </p>
        </div>
        <div className="actions">
          <Link to="/library">Open My Library</Link>
          <Link to="/sets">Open Saved sets</Link>
        </div>
      </div>
      <InsightsControls applied={applied} apply={applySelection} refresh={refresh} refreshing={refreshing} />
      <div className="tabs" role="tablist" aria-label="Insights views">
        {tabs.map((item) => (
          <button key={item.key} id={tabId(item.key)} role="tab" aria-selected={tab === item.key} aria-controls="insight-panel"
            tabIndex={tab === item.key ? 0 : -1} ref={(element) => { tabRefs.current[item.key] = element; }}
            onClick={() => select(item.key)} onKeyDown={keyDown}>
            {item.label}
          </button>
        ))}
      </div>
      <div id="insight-panel" role="tabpanel" aria-labelledby={tabId(tab)} className="insight-panel">
        <h2 ref={headingRef} tabIndex={-1} className="insight-panel-heading">{tab === "overview" ? "Overview" : "Tracks"}</h2>
        {tab === "overview" ? (
          <>
            {summary.isPending && summary.fetchStatus !== "idle" && (
              <p role="status" className="loading" aria-busy="true">Updating for {describeSelection(applied)}…</p>
            )}
            {summary.isError && !summary.data && <InsightsFailure error={summary.error} retry={() => void summary.refetch()} />}
            {summary.isRefetchError && summary.data && (
              <div role="alert" className="error insight-error">
                <strong>Could not refresh. Showing results calculated {insights.formatLocalInstant(summary.data.asOf ?? "")}.</strong>
                <button onClick={() => void summary.refetch()}>Retry</button>
              </div>
            )}
            {summary.data && (
              <div aria-busy={summary.isFetching}>
                {summary.isFetching && <p role="status" className="insight-refreshing">Refreshing…</p>}
                <InsightsOverview data={summary.data} openTracks={openTracks} />
              </div>
            )}
          </>
        ) : (
          <InsightsTracks selection={applied} view={view} page={page} setPage={setPage} describe={describeSelection(applied)}
            setStatus={(status) => { setView((current) => ({ ...current, status })); setPage(1); }}
            setSort={(sortBy, direction) => { setView((current) => ({ status: current.status, sortBy, direction })); setPage(1); }} />
        )}
      </div>
    </>
  );
}
