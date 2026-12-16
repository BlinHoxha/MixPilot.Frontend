import type { LibraryInsightsSummary } from "@mixpilot/api-client";
import { insights } from "@mixpilot/shared";
import { Empty } from "../../components/ui";
import { ClassificationBar, RankingBar, UtilizationMeter } from "./InsightCharts";
import { IntegrityNotice, ProvisionalBadge } from "./IntegrityNotice";

type Props = { data: LibraryInsightsSummary; openTracks: (status: insights.StatusFilter) => void };

type Ranking = LibraryInsightsSummary["topArtists"];
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function Caption({ data }: { data: LibraryInsightsSummary }) {
  const caption = insights.captionLines(data);
  return (
    <p className="insight-caption">
      <strong>{caption.scope}</strong> · {caption.period}
      {caption.instants && <> (<code>{caption.instants}</code>)</>} · {caption.thresholds} {caption.calculated}.
    </p>
  );
}

type Metrics = { appearances?: number; distinctSets?: number; distinctTracks?: number } | null | undefined;
const metrics = (value: Metrics) =>
  `${plural(value?.appearances ?? 0, "appearance")} · ${plural(value?.distinctSets ?? 0, "saved set")} · ${plural(value?.distinctTracks ?? 0, "track")}`;

function RankingBlock({ title, ranking, byPeriod, provisional }: { title: string; ranking: Ranking; byPeriod: boolean; provisional: boolean }) {
  const items = ranking?.items ?? [];
  const unspecified = ranking?.unspecified;
  const top = Math.max(1, ...items.map((item) => (byPeriod ? item.selectedPeriod : item.allTime)?.appearances ?? 0));
  const showUnspecified = (unspecified?.allTime?.appearances ?? 0) > 0 || (unspecified?.selectedPeriod?.appearances ?? 0) > 0;
  return (
    <section className="insight-card" aria-label={title}>
      <h3>{title} {provisional && <ProvisionalBadge />}</h3>
      {items.length === 0 && !showUnspecified ? <p className="muted">Nothing to rank yet.</p> : (
        <ol className="insight-ranking">
          {items.map((item) => {
            const basis = (byPeriod ? item.selectedPeriod : item.allTime) ?? item.allTime;
            return (
              <li key={item.value}>
                <RankingBar share={(basis?.appearances ?? 0) / top} />
                <strong>{item.value}</strong>
                <span>{metrics(basis)}</span>
                {byPeriod && item.allTime && <small>All time: {metrics(item.allTime)}</small>}
              </li>
            );
          })}
        </ol>
      )}
      {showUnspecified && (
        <p className="insight-unspecified">
          Unspecified: {metrics(byPeriod ? unspecified?.selectedPeriod : unspecified?.allTime)}
          {byPeriod && <small>All time: {metrics(unspecified?.allTime)}</small>}
        </p>
      )}
    </section>
  );
}

export function InsightsOverview({ data, openTracks }: Props) {
  const integrity = data.integrity;
  const prov = (group: string) => insights.isProvisional(integrity, group);
  const periodOn = data.period?.isSelected === true;
  const library = data.library;
  const trackCount = library?.trackCount ?? 0;
  const used = library?.allTime?.usedTrackCount ?? 0;
  const classification = data.classification;
  const forgottenDays = data.parameters?.forgottenDays ?? insights.defaults.forgottenDays;
  const sets = data.sets;
  const activity = data.activity;
  const neverUsed = classification?.neverUsedCount ?? 0;
  const recentNever = classification?.recentlyImportedNeverUsedCount ?? 0;
  const olderNever = classification?.olderNeverUsedCount ?? 0;
  const forgotten = classification?.forgottenCount ?? 0;
  const active = classification?.activeCount ?? 0;
  const byPeriod = data.ranking?.basis === "selectedPeriod";
  const classificationProvisional = prov("classification");

  // Saved-set history exists independently of the library, so these blocks are also shown when the library is empty.
  const noSets = (sets?.existingSetCount ?? 0) === 0;
  const approvedOnly = data.scope === "approved";
  const nextStep = approvedOnly ? (noSets ? "save and approve one" : "approve one") : "save one";
  const scopeNotice = (sets?.inScopeSetCount ?? 0) === 0 && (
    <p className="notice" role="status">
      {approvedOnly && !noSets ? "No approved saved sets yet." : "You have no saved sets yet."}
      {trackCount > 0 && ` Every track is shown as not in any saved set until you ${nextStep}.`}
    </p>
  );
  const savedSetCards = (
    <>
      <section className="insight-card" aria-label="Saved sets">
        <h3>Saved sets</h3>
        <strong className="insight-figure">{sets?.inScopeSetCount ?? 0}</strong>
        <p>{insights.scopeLabel(data.scope)}</p>
        <p className="muted">
          {sets?.existingSetCount ?? 0} saved sets in total · {sets?.approvedSetCount ?? 0} approved · {sets?.readableInScopeSetCount ?? 0} readable
          {periodOn && <> · {sets?.selectedPeriodSetCount ?? 0} counted in the selected period</>}
        </p>
      </section>
      <section className="insight-card" aria-label="Track references not found in your library">
        <h3>Track references not found {prov("unresolvedTrackReferences") && <ProvisionalBadge />}</h3>
        <strong className="insight-figure">{data.unresolvedTrackReferenceCount ?? 0}</strong>
        <p className="muted">Track references not found in your current library. These are not counted in the metrics shown.</p>
      </section>
    </>
  );
  const activitySection = (
    <section className="insight-block" aria-labelledby="insight-activity">
      <h3 id="insight-activity">Saved-set activity</h3>
      <div className="table-scroll">
        <table className="insight-table">
          <caption className="sr-only">Saved-set activity, all time and in the selected period</caption>
          <thead>
            <tr><th scope="col">Activity</th><th scope="col">All time</th>{periodOn && <th scope="col">Selected period</th>}</tr>
          </thead>
          <tbody>
            {([
              ["Saved sets created", "setsCreated"],
              ["Musical versions created", "musicalVersionsCreated"],
              ["Versions after the first", "subsequentMusicalVersionsCreated"],
              ["First approvals recorded", "firstApprovalsRecorded"],
            ] as const).map(([label, key]) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>{activity?.allTime?.[key] ?? 0}</td>
                {periodOn && <td>{activity?.selectedPeriod?.[key] ?? 0}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">
        Counts saved musical versions, not edits or renames. A first approval is recorded once per version, so this is not a complete approval history.
        {data.scope === "approved" && " Activity is not limited to approved sets."}
      </p>
    </section>
  );

  if (trackCount === 0)
    return (
      <>
        <Caption data={data} />
        <IntegrityNotice integrity={integrity} />
        <Empty title="Your library is empty">Import tracks in My Library to see how they appear in your saved sets.</Empty>
        {scopeNotice}
        <div className="insight-cards">{savedSetCards}</div>
        {activitySection}
      </>
    );

  const rows: { key: string; label: string; count: number; filter: insights.StatusFilter; sub?: boolean }[] = [
    { key: "neverUsed", label: "Not in any saved set", count: neverUsed, filter: "neverUsed" },
    { key: "recent", label: "Recently imported", count: recentNever, filter: "recentlyImportedNeverUsed", sub: true },
    { key: "older", label: "Older", count: olderNever, filter: "olderNeverUsed", sub: true },
    { key: "forgotten", label: `Not used recently (not in a saved set for over ${forgottenDays} days)`, count: forgotten, filter: "forgotten" },
    { key: "active", label: "In a recent saved set", count: active, filter: "active" },
  ];

  return (
    <>
      <Caption data={data} />
      <IntegrityNotice integrity={integrity} />
      {scopeNotice}
      <div className="insight-cards">
        <section className="insight-card" aria-label="Tracks in your library">
          <h3>Tracks in your library</h3>
          <strong className="insight-figure">{trackCount}</strong>
        </section>
        <section className="insight-card" aria-label="Tracks in saved sets">
          <h3>Tracks in saved sets {(prov("utilization") || prov("usageCounts")) && <ProvisionalBadge />}</h3>
          <strong className="insight-figure">{used}</strong>
          <UtilizationMeter used={used} total={trackCount} utilization={library?.allTime?.utilization ?? 0} />
          {periodOn && library?.selectedPeriod && (
            <p className="insight-period">
              In the selected period: {library.selectedPeriod.usedTrackCount ?? 0} tracks ({insights.percent(library.selectedPeriod.utilization)})
            </p>
          )}
          <button onClick={() => openTracks("used")}>See these tracks</button>
        </section>
        {savedSetCards}
      </div>

      <section className="insight-block" aria-labelledby="insight-classification">
        <h3 id="insight-classification">Your library by saved-set history {classificationProvisional && <ProvisionalBadge />}</h3>
        <p className="muted">
          This always uses all of your saved-set history in the chosen scope.{periodOn && " The selected period only adds the in-period counts elsewhere on this page; it never changes these groups."}
        </p>
        <ClassificationBar segments={[
          { key: "recent", label: "Not in any saved set, recently imported", count: recentNever },
          { key: "older", label: "Not in any saved set, older", count: olderNever },
          { key: "forgotten", label: "Not used recently", count: forgotten },
          { key: "active", label: "In a recent saved set", count: active },
        ]} />
        <div className="table-scroll">
          <table className="insight-table">
            <caption className="sr-only">Library classification by saved-set history</caption>
            <thead>
              <tr><th scope="col">Group</th><th scope="col">Tracks</th><th scope="col"><span className="sr-only">Open</span></th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className={row.sub ? "insight-sub" : undefined}>
                  <th scope="row">{row.sub ? "of which " : ""}{row.label}</th>
                  <td>{row.count}{classificationProvisional && <> <ProvisionalBadge /></>}</td>
                  <td><button onClick={() => openTracks(row.filter)} aria-label={`See tracks: ${row.label}`}>See tracks</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="insight-block" aria-labelledby="insight-most-used">
        <h3 id="insight-most-used">Most used tracks {prov("mostUsedTracks") && <ProvisionalBadge />}</h3>
        <p className="muted">
          Tracks in at least {data.ranking?.minimumSavedSets ?? 2} saved sets, ranked by{" "}
          {byPeriod ? "saved sets in the selected period" : "saved sets, all time"}.
        </p>
        {(data.mostUsedTracks ?? []).length === 0 ? <p className="muted">No track is in {data.ranking?.minimumSavedSets ?? 2} or more saved sets yet.</p> : (
          <ol className="insight-most-used">
            {(data.mostUsedTracks ?? []).map((track) => (
              <li key={track.trackId}>
                <strong>{track.title}</strong> <span>{insights.metadataText(track.artist)}</span>
                <small>
                  {track.allTimeSavedSetCount ?? 0} saved sets, all time
                  {periodOn && <> · {track.selectedPeriodSavedSetCount ?? 0} in the selected period</>}
                  {track.lastSavedSetAt && <> · last in a saved set {insights.formatLocalInstant(track.lastSavedSetAt)}</>}
                </small>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="insight-block" aria-labelledby="insight-rankings">
        <h3 id="insight-rankings">Artists, genres and subgenres {prov("metadataRankings") && <ProvisionalBadge />}</h3>
        <p className="muted">
          Ranked by track appearances across saved sets{byPeriod ? " in the selected period" : ", all time"}, using the metadata in your library today.
        </p>
        <div className="insight-columns">
          <RankingBlock title="Top artists" ranking={data.topArtists} byPeriod={byPeriod} provisional={prov("metadataRankings")} />
          <RankingBlock title="Top genres" ranking={data.topGenres} byPeriod={byPeriod} provisional={prov("metadataRankings")} />
          <RankingBlock title="Top subgenres" ranking={data.topSubgenres} byPeriod={byPeriod} provisional={prov("metadataRankings")} />
        </div>
      </section>

      {activitySection}
    </>
  );
}
