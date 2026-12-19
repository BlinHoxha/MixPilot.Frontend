// Pure logic for the Rediscovery preference in the Set Builder (MP-FE-017). Everything here describes saved-set usage as reported
// by the backend (basis "savedSets"); appearing in a saved set is planned use, never evidence that a track was played.
import { defaults, validateThresholds } from "./insights";

export type Category = "neverUsed" | "recentlyImported" | "forgotten" | "underused";
export type Scope = "eligible" | "approved";
export type Reason = "unreadableHistory" | "noMatchingTracks" | "constraintsPreventIt" | "healthProtection";

/** The request member, exactly as the backend contract defines it. Absent (or null) means the preference is off. */
export type Member = { categories: Category[]; scope?: Scope; forgottenDays?: number; recentImportDays?: number };

/** Builder state. The day counts stay text while they are edited, like the Insights thresholds. */
export type Preference = { enabled: boolean; categories: Category[]; scope: Scope; forgottenDays: string; recentImportDays: string };

/** The response member (set or journey draft). Every field is optional in the generated contract. */
export type OutcomeLike = {
  status?: "applied" | "notApplied";
  reason?: Reason;
  message?: string;
  matchingEligibleTracks?: number;
  selectedTracks?: number;
  healthScore?: number | null;
  ordinaryHealthScore?: number | null;
};

// Labels use the Library Intelligence vocabulary ("Not in any saved set", "Not used recently"). Saved sets only: never "played".
export const categoryOptions: { value: Category; label: string }[] = [
  { value: "neverUsed", label: "Not in any saved set" },
  { value: "recentlyImported", label: "Recently imported, not in a saved set" },
  { value: "forgotten", label: "Not used recently" },
  { value: "underused", label: "In only one saved set" },
];
export const scopeOptions: { value: Scope; label: string }[] = [
  { value: "eligible", label: "All saved sets" },
  { value: "approved", label: "Approved sets only" },
];

export const text = {
  title: "Rediscover neglected tracks",
  help: "Prefer tracks your saved sets have neglected. This rests on your saved sets only: appearing in a saved set is planned use, not a record that a track was played. Musical rules, locked tracks and set health still come first.",
  performance: "Generation may take longer when you have many saved sets.",
  noExplanation: "No Rediscovery explanation for this version.",
  categoryError: "Choose at least one kind of track.",
  invalid: "Fix the Rediscovery settings first.",
};

const hints: Record<Reason, string> = {
  unreadableHistory: "Some saved sets could not be read, so your usual set was used.",
  noMatchingTracks: "No eligible track matched. Try other kinds of tracks or all saved sets.",
  constraintsPreventIt: "Your constraints left no room for it. Loosen BPM, genre or locked tracks to allow it.",
  healthProtection: "Your usual set flows better, so it was kept.",
};

/** Rediscovery stays off until the user turns it on. When it is turned on, these kinds of tracks are chosen. */
export const defaultCategories: Category[] = ["neverUsed", "forgotten"];

export function defaultPreference(): Preference {
  return {
    enabled: false,
    categories: [...defaultCategories],
    scope: defaults.scope,
    forgottenDays: String(defaults.forgottenDays),
    recentImportDays: String(defaults.recentImportDays),
  };
}

const canonical = (categories: readonly Category[]): Category[] =>
  categoryOptions.map((option) => option.value).filter((value) => categories.includes(value));

export type Errors = { categories?: string; forgottenDays?: string; recentImportDays?: string };

/** Errors of an enabled preference. A disabled preference never blocks anything. */
export function validate(preference: Preference): Errors {
  if (!preference.enabled) return {};
  const errors: Errors = {};
  if (canonical(preference.categories).length === 0) errors.categories = text.categoryError;
  const days = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value.trim()) : Number.NaN);
  Object.assign(errors, validateThresholds(days(preference.forgottenDays), days(preference.recentImportDays)));
  return errors;
}

export function hasErrors(errors: Errors): boolean {
  return Boolean(errors.categories || errors.forgottenDays || errors.recentImportDays);
}

/** The request member for a valid, enabled preference; undefined (member omitted) when it is off or not valid. */
export function toMember(preference: Preference): Member | undefined {
  if (!preference.enabled || hasErrors(validate(preference))) return undefined;
  return {
    categories: canonical(preference.categories),
    scope: preference.scope,
    forgottenDays: Number(preference.forgottenDays.trim()),
    recentImportDays: Number(preference.recentImportDays.trim()),
  };
}

/** Builder state from a stored or echoed member; a missing member gives the disabled default. */
export function fromMember(member: Member | null | undefined): Preference {
  if (!member) return defaultPreference();
  return {
    enabled: true,
    categories: canonical(member.categories ?? []),
    scope: member.scope === "approved" ? "approved" : "eligible",
    forgottenDays: String(member.forgottenDays ?? defaults.forgottenDays),
    recentImportDays: String(member.recentImportDays ?? defaults.recentImportDays),
  };
}

/** Value equality of two members, ignoring category order and treating the backend defaults as present. */
export function sameMember(a: Member | null | undefined, b: Member | null | undefined): boolean {
  const key = (member: Member | null | undefined) => !member ? "off" : JSON.stringify([
    canonical(member.categories ?? []), member.scope === "approved" ? "approved" : "eligible",
    member.forgottenDays ?? defaults.forgottenDays, member.recentImportDays ?? defaults.recentImportDays,
  ]);
  return key(a) === key(b);
}

/** Requirements without the Rediscovery member, for calls the backend does not apply it to (eligibility). */
export function withoutMember<T extends { rediscovery?: unknown }>(requirements: T): Omit<T, "rediscovery"> {
  const rest: Record<string, unknown> = { ...requirements };
  delete rest.rediscovery;
  return rest as Omit<T, "rediscovery">;
}

export function categoryLabel(category: Category | null | undefined): string | undefined {
  return categoryOptions.find((option) => option.value === category)?.label;
}

export type Outcome = {
  applied: boolean;
  /** The backend message, shown as returned (a fixed neutral sentence only when the backend sent none). */
  message: string;
  summary?: string;
  health?: string;
  hint?: string;
};

const tracks = (count: number) => `${count} ${count === 1 ? "track" : "tracks"}`;

/** What to show for a set or journey draft. Undefined when the response carries no outcome: nothing is invented. */
export function outcomeOf(outcome: OutcomeLike | null | undefined): Outcome | undefined {
  if (!outcome || (outcome.status !== "applied" && outcome.status !== "notApplied")) return undefined;
  const applied = outcome.status === "applied";
  const message = outcome.message?.trim() || (applied ? "Rediscovery was applied, based on your saved sets." : "Rediscovery was not applied.");
  const summary = applied && Number.isInteger(outcome.selectedTracks) && Number.isInteger(outcome.matchingEligibleTracks)
    ? `${tracks(outcome.selectedTracks!)} chosen from ${tracks(outcome.matchingEligibleTracks!)} that matched.` : undefined;
  const health = typeof outcome.healthScore === "number" && typeof outcome.ordinaryHealthScore === "number"
    ? `Set health ${outcome.healthScore}; ${outcome.ordinaryHealthScore} without Rediscovery.` : undefined;
  const hint = !applied && outcome.reason ? hints[outcome.reason] : undefined;
  return { applied, message, summary, health, hint };
}
