import { duration, rediscovery } from "@mixpilot/shared";
import { RediscoveryOutcome } from "./RediscoveryOutcome";
import { energySparkline, visibleJourneys } from "./journeys";
import type { Journey } from "./journeys";

const grades: Record<string, string> = { excellent: "Excellent", good: "Good", fair: "Fair", needsWork: "Needs work" };

export function JourneyOptions({ drafts, stale, busy, saving, save }: {
  drafts: Journey[];
  stale: boolean;
  busy: boolean;
  saving?: string | null;
  save: (variant: string) => void;
}) {
  const visible = visibleJourneys(drafts);
  return <section className="journey-options" aria-label="Journey options" aria-live="polite">
    <h2>Journey options</h2>
    <p className="muted caption">Planning scores from metadata. Saving uses your current library.</p>
    {drafts.some((draft) => draft.rediscovery) && <p className="muted caption">Saving recalculates with your current library and saved sets, so the result can differ from this preview.</p>}
    {stale && <p role="status">Requirements changed — compare again</p>}
    {visible.hiddenText && <p>{visible.hiddenText}</p>}
    <div className="journey-grid">
      {visible.drafts.map((draft) => {
        const tracks = draft.tracks ?? [];
        const first = tracks[0];
        const last = tracks[tracks.length - 1];
        const sparkline = energySparkline(tracks);
        return <article className="journey-card" key={draft.variant} aria-label={draft.label}>
          <h3>{draft.label}</h3>
          <p>{draft.description}</p>
          <p className="journey-health">Set health {draft.healthScore ?? "—"} · {draft.healthGrade ? grades[draft.healthGrade] ?? "—" : "—"}</p>
          <p>{tracks.length} tracks · {duration(draft.durationSeconds)}</p>
          {draft.variant !== "best" && <p>Shares {Math.round((draft.overlapWithBest ?? 0) * 100)}% with Best match</p>}
          <svg viewBox="0 0 200 48" role="img" aria-label={sparkline.label} className="journey-energy">
            {sparkline.segments.map((points, index) => <polyline key={index} points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />)}
          </svg>
          <RediscoveryOutcome outcome={rediscovery.outcomeOf(draft.rediscovery)} />
          {first && <p>Opens with {first.artist} — {first.title}</p>}
          {last && <p>Closes with {last.artist} — {last.title}</p>}
          {!!(draft.notes?.length || draft.warnings?.length) && <ul>
            {[...(draft.notes ?? []), ...(draft.warnings ?? [])].map((note, index) => <li key={index}>{note}</li>)}
          </ul>}
          <details>
            <summary>Show {tracks.length} tracks</summary>
            <ol>{tracks.map((track, index) => <li key={`${track.trackId}:${index}`}>
              {track.artist} — {track.title} · {duration(track.durationSeconds)} · Energy {track.energy ?? "—"}
              {rediscovery.categoryLabel(track.rediscovery) && <> · Rediscovery: {rediscovery.categoryLabel(track.rediscovery)}</>}
            </li>)}</ol>
          </details>
          <button className="primary" disabled={busy || stale || !draft.variant} onClick={() => save(draft.variant!)}>
            {saving === draft.variant ? "Saving…" : "Save this journey"}
          </button>
        </article>;
      })}
    </div>
  </section>;
}
