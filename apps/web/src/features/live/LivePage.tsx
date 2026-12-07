import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { live } from "@mixpilot/shared";
import type { LiveSession, TrackRef } from "@mixpilot/shared";
import { useSession } from "../../core/session";
import { Failure, Field, Loading } from "../../components/ui";
import { useCapabilities } from "../sets/useCapabilities";

function metadata(track: TrackRef) {
  return `${track.bpm ?? "—"} BPM · ${track.musicalKey ?? "Unknown key"} · Energy ${track.energy ?? "—"}`;
}
function readSession(key: string) {
  try { return live.restoreLiveSession(JSON.parse(sessionStorage.getItem(key) ?? "null")); }
  catch { return live.reset(); }
}
export function LivePage() {
  const capabilities = useCapabilities();
  if (capabilities.isPending) return <Loading />;
  if (capabilities.error) return <Failure error={capabilities.error} retry={() => void capabilities.refetch()} />;
  if (!capabilities.data?.enabledFeatures?.includes("liveNextTrack"))
    return <p>Live next-track suggestions are not available.</p>;
  return <LiveSessionPage />;
}
function LiveSessionPage() {
  const { api, identity } = useSession();
  const storageKey = `mixpilot-live:${identity}`;
  const [state, setState] = useState<LiveSession>(() => readSession(storageKey));
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    try {
      if (state.current) sessionStorage.setItem(storageKey, JSON.stringify(state));
      else sessionStorage.removeItem(storageKey);
    } catch { /* The session remains usable when browser storage is unavailable. */ }
  }, [state, storageKey]);
  const tracks = useQuery({
    queryKey: [identity, "live-search", debounced],
    queryFn: ({ signal }) => api.tracks({ search: debounced, pageSize: 20 }, signal),
    enabled: !!debounced.trim() && search === debounced,
  });
  const request = live.toRequest(state);
  const validTerritory = /^[A-Z]{2}$/.test(state.territory);
  const suggestions = useQuery({
    queryKey: [identity, "live-next", request],
    queryFn: ({ signal }) => api.liveNext(request!, signal),
    enabled: !!request && validTerritory,
    staleTime: 0,
  });
  const fallbackNotice = live.directionFallbackNotice(suggestions.data?.energyDirection, suggestions.data?.directionFallback);
  const choose = (track: TrackRef) => {
    setState((previous) => live.start(track, previous));
    setSearch("");
  };
  return <div className="live-page">
    <p className="eyebrow">YOUR NEXT MOVE</p><h1>Live</h1>
    <p className="muted">Pick what is playing and find your next track.</p>
    <section aria-label="Now playing" className="live-card">
      <h2>Now playing</h2>
      <Field label="Search now playing"><input type="search" maxLength={200} value={search}
        placeholder="Search tracks or artists" onChange={(event) => setSearch(event.target.value)} /></Field>
      {search.trim() && <>
        {(search !== debounced || tracks.isFetching) && <Loading />}
        <Failure error={tracks.error} retry={() => void tracks.refetch()} />
        {search === debounced && <ul className="live-picker" aria-label="Matching tracks">
          {tracks.data?.items?.map((track) => <li key={track.id}><button onClick={() => choose({
            trackId: track.id!, title: track.title ?? "Untitled", artist: track.artist ?? "Unknown artist",
            bpm: track.bpm, musicalKey: track.musicalKey, energy: track.energy,
          })}>{track.artist} — {track.title}</button></li>)}
        </ul>}
        {search === debounced && tracks.isSuccess && !tracks.data.items?.length && <p>No matching tracks.</p>}
      </>}
      {state.current && <div className="live-current">
        <h3>{state.current.title}</h3><p>{state.current.artist}</p><p>{metadata(state.current)}</p>
      </div>}
      <button onClick={() => { setState(live.reset()); setSearch(""); }}>Start over</button>
    </section>
    <section aria-label="Live preferences" className="live-card">
      <h2>Shape the next move</h2>
      <div className="live-directions" role="group" aria-label="Energy direction">
        {([["up", "Energy up"], ["hold", "Hold energy"], ["down", "Energy down"]] as const).map(([direction, label]) =>
          <button key={direction} aria-pressed={state.direction === direction}
            onClick={() => setState((previous) => live.setDirection(previous, direction))}>{label}</button>)}
      </div>
      <div className="live-fields">
        <Field label="BPM window"><input type="number" min={0} max={20} step="any" value={state.bpmWindow}
          onChange={(event) => setState((previous) => live.setWindow(previous, event.target.valueAsNumber))} /></Field>
        <Field label="Genre"><input value={state.genre} maxLength={100}
          onChange={(event) => setState((previous) => ({ ...previous, genre: event.target.value }))} /></Field>
        <Field label="Territory"><input value={state.territory} maxLength={2}
          onChange={(event) => setState((previous) => ({ ...previous, territory: event.target.value.toUpperCase() }))} /></Field>
      </div>
      {!validTerritory && <p role="alert">Territory must be two uppercase letters.</p>}
    </section>
    {state.current && <section aria-label="Next tracks">
      <h2>Next tracks</h2>
      {suggestions.isFetching && <Loading />}
      <Failure error={suggestions.error} retry={() => void suggestions.refetch()} />
      {validTerritory && !suggestions.error && suggestions.data && <>
        {fallbackNotice && <p role="status">{fallbackNotice}</p>}
        <p>{suggestions.data.eligibleCount ?? 0} eligible tracks</p>
        {!suggestions.data.items?.length && <p>No tracks fit. Widen the BPM window or clear the genre.</p>}
        <div className="live-suggestions">{suggestions.data.items?.map((item) => <article className="live-card"
          key={item.trackId} aria-label={item.title ?? "Untitled"}>
          <h3>{item.title}</h3><p>{item.artist}</p><p>{metadata({ ...item, trackId: item.trackId!,
            title: item.title ?? "Untitled", artist: item.artist ?? "Unknown artist" })}</p>
          <ul>{item.reasons?.map((reason, index) => <li key={index}>{reason}</li>)}</ul>
          <button className="primary" disabled={suggestions.isFetching} onClick={() => setState((previous) => live.playNext(previous, {
            ...item, trackId: item.trackId!, title: item.title ?? "Untitled", artist: item.artist ?? "Unknown artist",
          }))}>Play next</button>
        </article>)}</div>
      </>}
    </section>}
    <section aria-label="Played tracks" className="live-card">
      <h2>Played</h2><ol>{state.played.map((track, index) => <li key={`${track.trackId}-${index}`}>{track.artist} — {track.title}</li>)}</ol>
      <button disabled={!state.played.length} onClick={() => setState(live.undo)}>Undo last</button>
    </section>
  </div>;
}
