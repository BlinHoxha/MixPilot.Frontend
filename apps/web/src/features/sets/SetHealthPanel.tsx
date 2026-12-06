import type { SetHealth, components } from "@mixpilot/api-client";
import { Failure, Loading } from "../../components/ui";
import { transitionClass, transitionStatus } from "./health";

type SetTrack = components["schemas"]["SetTrackResponse"];
const grades: Record<string, string> = { excellent: "Excellent", good: "Good", fair: "Fair", needsWork: "Needs work" };
const rows = [["harmonic", "Harmonic"], ["energy", "Energy"], ["bpm", "BPM continuity"], ["diversity", "Diversity"]] as const;

export function SetHealthPanel({ data, error, pending, retry, changed, tracks, suggestionsHint, alternativesEnabled, suggest }: {
  data?: SetHealth;
  error: unknown;
  pending: boolean;
  retry: () => void;
  changed: boolean;
  tracks: SetTrack[];
  suggestionsHint: string;
  alternativesEnabled: boolean;
  suggest: (index: number) => void;
}) {
  return <section className="set-health" aria-label="Set health" aria-live="polite">
    <h3>Set health</h3>
    <p className="muted caption">Planning score from metadata, not audio analysis.</p>
    {changed && <p role="status">Save changes to update health</p>}
    {pending && <Loading />}
    <Failure error={error} retry={retry} />
    {!error && data && <>
      <p className="health-overall"><strong>{data.score ?? "—"}</strong> / 100 · {data.grade ? grades[data.grade] ?? "—" : "—"}</p>
      <dl className="health-scores">
        {rows.map(([name, label]) => {
          const row = data.subScores?.find((value) => value.name === name);
          return <div key={name}>
            <dt>{label}</dt>
            <dd>
              {row?.score == null ? <span>Not available</span> : <>
                <meter min={0} max={100} value={row.score} aria-label={`${label} ${row.score} of 100`} />
                <span>{row.score} / 100</span>
              </>}
              <span className="muted">weight {row?.weight ?? data.weights?.[name] ?? "—"}%</span>
              <p>{row?.explanation}</p>
            </dd>
          </div>;
        })}
      </dl>
      {!!data.warnings?.length && <ul className="health-warnings">{data.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
      {!!data.transitions?.length && <>
        <h4>Transitions</h4>
        <div className="transition-strip" role="group" aria-label="Set transitions">
          {data.transitions.map((transition) => {
            const kind = transitionClass(transition);
            const status = transitionStatus(transition);
            const index = tracks.findIndex((track) => track.position === transition.position && track.trackId === transition.toTrackId);
            const target = tracks[index];
            const hint = suggestionsHint || (target?.isLocked ? "Unlock this track to get suggestions" : "")
              || (!alternativesEnabled ? "Suggestions are not available" : "");
            const disabled = kind === "good" || kind === "unknown" || !!hint || index < 0;
            return <button key={transition.position} className={`transition-segment ${kind}`}
              aria-label={`Transition ${(transition.position ?? 1) - 1} to ${transition.position}: ${status}`}
              title={hint || status} disabled={disabled} onClick={() => suggest(index)}>
              {(transition.position ?? 1) - 1}→{transition.position}
            </button>;
          })}
        </div>
      </>}
    </>}
  </section>;
}
