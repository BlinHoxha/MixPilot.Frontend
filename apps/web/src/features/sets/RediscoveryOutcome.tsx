import { rediscovery } from "@mixpilot/shared";

// What Rediscovery did for a set or a journey draft (MP-FE-017). Only what the response carries is shown: without an outcome
// nothing is rendered, and no category or result is ever inferred.
export function RediscoveryOutcome({ outcome }: { outcome?: rediscovery.Outcome }) {
  if (!outcome) return null;
  return <div className={`rediscovery-outcome ${outcome.applied ? "applied" : "not-applied"}`}>
    <strong>{outcome.applied ? "Rediscovery applied" : "Rediscovery not applied"}</strong>
    <p>{outcome.message}</p>
    {outcome.summary && <p>{outcome.summary}</p>}
    {outcome.health && <p>{outcome.health}</p>}
    {outcome.hint && <p>{outcome.hint}</p>}
  </div>;
}

/** A manually edited version keeps the stored preference but carries no outcome; say so instead of inventing one. */
export function RediscoveryNoExplanation() {
  return <p className="rediscovery-outcome muted">{rediscovery.text.noExplanation}</p>;
}

/** Visible text for the category of a chosen track, or nothing when the response gives none. */
export function RediscoveryBadge({ category }: { category?: rediscovery.Category | null }) {
  const label = rediscovery.categoryLabel(category);
  return label ? <small className="rediscovery-badge">Rediscovery: {label}</small> : null;
}
