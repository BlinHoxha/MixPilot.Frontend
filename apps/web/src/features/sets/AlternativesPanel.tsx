import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@mixpilot/api-client";
import type { SetAlternative } from "@mixpilot/api-client";
import { useSession } from "../../core/session";
import { scoreDifference } from "./scores";
import { bestHealthIndex, healthDelta } from "./health";
import { Failure, Loading } from "../../components/ui";

const percentage = (value?: number) => value == null ? "—" : `${Math.round(value * 100)}%`;

export function AlternativesPanel({ id, revision, version, position, currentTrackId, useTrack, close }: {
  id: string;
  revision?: number;
  version?: number;
  position: number;
  currentTrackId?: string;
  useTrack: (track: SetAlternative) => void;
  close: () => void;
}) {
  const { api, identity } = useSession();
  const suggestions = useQuery({
    queryKey: [identity, "set-alternatives", id, revision, version, position, currentTrackId],
    queryFn: ({ signal }) => api.setAlternatives(id, position, 10, signal),
  });
  const data = suggestions.data;
  const items = data?.items?.slice(0, 10) ?? [];
  const best = bestHealthIndex(items);
  const stale = data && (data.version !== version || data.currentTrackId !== currentTrackId || data.position !== position);
  const error = suggestions.error || (stale
    ? new ApiError(409, "The saved set has changed. Close suggestions and reload the latest set.", "revision_conflict")
    : null);
  return <section className="alternatives" aria-label="Suggested alternatives" aria-live="polite">
    <h3>Suggested alternatives · Position {position}</h3>
    <button onClick={close}>Close suggestions</button>
    {suggestions.isFetching || suggestions.isPending ? <Loading /> : <>
      <Failure error={error} retry={() => void suggestions.refetch()} />
      {!error && data && <>
        {data.current && <div className="current-alternative">
          <h4>Current: {data.current.artist} — {data.current.title} · {percentage(data.current.score)}</h4>
          {data.current.healthScore != null && <p>Set health {data.current.healthScore}</p>}
          <ScoreComponents item={data.current} />
          {data.current.score != null && !data.items?.some((item) => item.score != null && item.score > data.current!.score!) &&
            <p>None of these scores higher than the current track.</p>}
        </div>}
        {data.items?.length ? <ul className="alternative-list">
        {items.map((item, index) => <li key={item.trackId}>
          <h4>{item.artist} — {item.title}</h4>
          <p>{item.bpm ?? "—"} BPM · Key {item.musicalKey ?? "—"} · Energy {item.energy ?? "—"}</p>
          <p className="alternative-score">Overall score: {percentage(item.score)}</p>
          {item.healthScore != null && item.healthDelta != null && <p
            className={`health-prediction ${item.healthDelta > 0 ? "positive" : item.healthDelta < 0 ? "negative" : "neutral"}`}>
            Set health {item.healthScore} ({healthDelta(item.healthDelta)})
          </p>}
          {index === best && <span className="pill health-best">Best for set health</span>}
          {data.current?.score != null && <p className="score-difference">{scoreDifference(item.score, data.current.score)} percentage points vs current</p>}
          <ScoreComponents item={item} />
          <ul className="reasons">{item.reasons?.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          <button disabled={!item.trackId} onClick={() => useTrack(item)}>Use this track</button>
        </li>)}
      </ul> : <p>No eligible alternatives in your library for this position.</p>}
      </>}
    </>}
  </section>;
}

function ScoreComponents({ item }: { item: SetAlternative }) {
  return <dl className="alternative-components">
    <div><dt>Transition</dt><dd>{percentage(item.transition)}</dd></div>
    <div><dt>Energy fit</dt><dd>{percentage(item.energyFit)}</dd></div>
    <div><dt>Duration fit</dt><dd>{percentage(item.durationFit)}</dd></div>
  </dl>;
}
