// Pure logic for the Library Intelligence dashboard (MP-FE-016). Everything here describes saved-set usage as reported by
// the backend (basis "savedSets"); appearing in a saved set is planned usage, never evidence that a track was played.

export type Scope = "eligible" | "approved";
export type PeriodKind = "all" | "last30" | "last90" | "custom";
export type StatusFilter =
  | "all"
  | "neverUsed"
  | "recentlyImportedNeverUsed"
  | "olderNeverUsed"
  | "forgotten"
  | "active"
  | "used";
export type TrackStatus = "neverUsed" | "forgotten" | "active";
export type SortKey =
  | "importedAt"
  | "allTimeSavedSetCount"
  | "selectedPeriodSavedSetCount"
  | "lastSavedSetAt"
  | "artist"
  | "title";
export type Direction = "asc" | "desc";

/** The applied period. `from` is inclusive and `to` exclusive, both ISO 8601 UTC instants; the dates are the local days shown. */
export type AppliedPeriod = { kind: PeriodKind; from?: string; to?: string; fromDate?: string; toDate?: string };
export type Selection = { scope: Scope; period: AppliedPeriod; forgottenDays: number; recentImportDays: number };
export type TrackView = { status: StatusFilter; sortBy?: SortKey; direction?: Direction };

export const defaults = { scope: "eligible" as Scope, forgottenDays: 90, recentImportDays: 30, top: 5, pageSize: 20 };
export const limits = { forgottenDays: [7, 730] as const, recentImportDays: [1, 365] as const, maximumSpanDays: 3650 };
export const allTime: AppliedPeriod = { kind: "all" };

export function defaultSelection(): Selection {
  return { scope: defaults.scope, period: allTime, forgottenDays: defaults.forgottenDays, recentImportDays: defaults.recentImportDays };
}

export function periodSelected(period: AppliedPeriod): boolean {
  return period.from !== undefined || period.to !== undefined;
}

// ---------------------------------------------------------------------------------------------------------------------
// Dates. Local calendar arithmetic only (never 24 h x N), so daylight-saving changes cannot shift a boundary by a day.

/** A calendar zone: which local day an instant falls on, and the instant at which a local day starts. */
export type Zone = {
  dayOf: (date: Date) => { year: number; month: number; day: number };
  startOfDay: (year: number, month: number, day: number) => Date;
};
export const localZone: Zone = {
  dayOf: (date) => ({ year: date.getFullYear(), month: date.getMonth(), day: date.getDate() }),
  startOfDay: (year, month, day) => new Date(year, month, day),
};

const pad = (value: number) => String(value).padStart(2, "0");
export function dayString(zone: Zone, date: Date): string {
  const { year, month, day } = zone.dayOf(date);
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

/** "Last N days": the local midnight that starts the day N days before today, open-ended. Resolved when it is applied. */
export function resolvePreset(kind: "last30" | "last90", now: Date, zone: Zone = localZone): AppliedPeriod {
  const days = kind === "last30" ? 30 : 90;
  const today = zone.dayOf(now);
  const from = zone.startOfDay(today.year, today.month, today.day - days);
  return { kind, from: from.toISOString(), fromDate: dayString(zone, from) };
}

export type RangeError = "missing" | "invalidDate" | "fromInFuture" | "fromNotBeforeTo" | "spanTooLong";
export type RangeResult = { ok: true; period: AppliedPeriod } | { ok: false; error: RangeError; field: "from" | "to" | "range" };

function parseDay(text: string): { year: number; month: number; day: number } | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month && check.getUTCDate() === day
    ? { year, month, day }
    : undefined;
}

/**
 * A custom range is entered as local dates. The end date is inclusive in the interface and is sent as the local midnight that
 * starts the next day, because the backend's `to` is exclusive. At least one date is required; a future `to` is allowed.
 */
export function resolveCustomRange(fromDate: string, toDate: string, now: Date, zone: Zone = localZone): RangeResult {
  const hasFrom = fromDate.trim() !== "";
  const hasTo = toDate.trim() !== "";
  if (!hasFrom && !hasTo) return { ok: false, error: "missing", field: "range" };
  const first = hasFrom ? parseDay(fromDate) : undefined;
  const last = hasTo ? parseDay(toDate) : undefined;
  if (hasFrom && !first) return { ok: false, error: "invalidDate", field: "from" };
  if (hasTo && !last) return { ok: false, error: "invalidDate", field: "to" };
  const from = first ? zone.startOfDay(first.year, first.month, first.day) : undefined;
  const to = last ? zone.startOfDay(last.year, last.month, last.day + 1) : undefined;
  if (from && from.getTime() > now.getTime()) return { ok: false, error: "fromInFuture", field: "from" };
  if (from && to) {
    if (from.getTime() >= to.getTime()) return { ok: false, error: "fromNotBeforeTo", field: "range" };
    if ((to.getTime() - from.getTime()) / 86_400_000 > limits.maximumSpanDays) return { ok: false, error: "spanTooLong", field: "range" };
  }
  return {
    ok: true,
    period: {
      kind: "custom",
      ...(from ? { from: from.toISOString(), fromDate: dayString(zone, from) } : {}),
      ...(to && last ? { to: to.toISOString(), toDate: `${last.year}-${pad(last.month + 1)}-${pad(last.day)}` } : {}),
    },
  };
}
export function rangeErrorText(error: RangeError): string {
  switch (error) {
    case "missing": return "Enter a start date, an end date, or both.";
    case "invalidDate": return "Enter a valid date as yyyy-mm-dd.";
    case "fromInFuture": return "The start date cannot be in the future.";
    case "fromNotBeforeTo": return "The start date must be on or before the end date.";
    case "spanTooLong": return `The period cannot be longer than ${limits.maximumSpanDays} days.`;
  }
}

export function validateThresholds(forgottenDays: number, recentImportDays: number): { forgottenDays?: string; recentImportDays?: string } {
  const errors: { forgottenDays?: string; recentImportDays?: string } = {};
  if (!Number.isInteger(forgottenDays) || forgottenDays < limits.forgottenDays[0] || forgottenDays > limits.forgottenDays[1])
    errors.forgottenDays = `Enter a whole number from ${limits.forgottenDays[0]} to ${limits.forgottenDays[1]}.`;
  if (!Number.isInteger(recentImportDays) || recentImportDays < limits.recentImportDays[0] || recentImportDays > limits.recentImportDays[1])
    errors.recentImportDays = `Enter a whole number from ${limits.recentImportDays[0]} to ${limits.recentImportDays[1]}.`;
  return errors;
}

// ---------------------------------------------------------------------------------------------------------------------
// Query parameters and keys. Keys start with the identity, so one account's analytics can never be read for another.

export function queryOf(selection: Selection) {
  return {
    scope: selection.scope,
    ...(selection.period.from !== undefined ? { from: selection.period.from } : {}),
    ...(selection.period.to !== undefined ? { to: selection.period.to } : {}),
    forgottenDays: selection.forgottenDays,
    recentImportDays: selection.recentImportDays,
  };
}

/** A period-only sort cannot survive removal of the period: it is dropped before any request is built. */
export function effectiveView(view: TrackView, selection: Selection): TrackView {
  if (view.sortBy === "selectedPeriodSavedSetCount" && !periodSelected(selection.period))
    return { status: view.status };
  return view.sortBy === undefined ? { status: view.status } : view;
}

export function trackFilters(selection: Selection, view: TrackView) {
  const effective = effectiveView(view, selection);
  return {
    query: queryOf(selection),
    status: effective.status,
    sortBy: effective.sortBy ?? null,
    direction: effective.sortBy === undefined ? null : effective.direction ?? null,
  };
}

export const insightKeys = {
  all: (identity: string) => [identity, "insights"] as const,
  summary: (identity: string, selection: Selection, top: number = defaults.top) =>
    [identity, "insights", "summary", queryOf(selection), top] as const,
  tracks: (identity: string, selection: Selection, view: TrackView, pageNumber: number, pageSize: number = defaults.pageSize) =>
    [identity, "insights", "tracks", trackFilters(selection, view), pageNumber, pageSize] as const,
};

/** Two track results belong to the same filter set when everything except the page number is equal. */
export function sameTrackFilters(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ---------------------------------------------------------------------------------------------------------------------
// Labels. Saved sets only: never "played" or "performed".

export const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All tracks" },
  { value: "neverUsed", label: "Not in any saved set" },
  { value: "recentlyImportedNeverUsed", label: "Recently imported, not in a saved set" },
  { value: "olderNeverUsed", label: "Older, not in a saved set" },
  { value: "forgotten", label: "Not used recently" },
  { value: "active", label: "In a recent saved set" },
  { value: "used", label: "In any saved set" },
];

export const sortOptions: { value: SortKey; label: string; needsPeriod: boolean }[] = [
  { value: "importedAt", label: "Imported date", needsPeriod: false },
  { value: "allTimeSavedSetCount", label: "Saved sets, all time", needsPeriod: false },
  { value: "selectedPeriodSavedSetCount", label: "Saved sets, selected period", needsPeriod: true },
  { value: "lastSavedSetAt", label: "Last in a saved set", needsPeriod: false },
  { value: "artist", label: "Artist", needsPeriod: false },
  { value: "title", label: "Title", needsPeriod: false },
];

export function statusLabel(status: string | undefined, recentlyImported: boolean | undefined, forgottenDays: number): string {
  const label = status === "neverUsed" ? "Not in any saved set"
    : status === "forgotten" ? `Not in a saved set for over ${forgottenDays} days`
    : status === "active" ? "In a recent saved set" : undefined;
  if (label === undefined) return "Unknown status";
  return recentlyImported ? `${label}, recently imported` : label;
}

/** Artist, genre and subgenre are optional metadata: a missing or blank value is named, never shown as an empty cell. */
export function metadataText(value: string | null | undefined): string {
  return value?.trim() || "Unspecified";
}

export function scopeLabel(scope: string | undefined): string {
  return scope === "approved" ? "Approved sets only" : "All saved sets";
}

export function percent(utilization: number | undefined): string {
  const value = Math.min(1, Math.max(0, utilization ?? 0));
  return `${Math.round(value * 1000) / 10}%`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Integrity. Only fixed frontend text is ever shown; backend warning text, plan content and exception text never are.

export type IntegrityLike = {
  complete?: boolean;
  unreadableCountedVersionCount?: number;
  unreadableSetIds?: string[];
  unreadableSetIdsTruncated?: boolean;
  unreadableReasons?: { invalidJson?: number; missingTracks?: number; invalidTrackId?: number; missingCountedVersion?: number };
  provisionalResults?: string[];
  warningCodes?: string[];
};

const provisionalNames: Record<string, string> = {
  usageCounts: "usage counts",
  utilization: "library utilization",
  classification: "the not-in-a-saved-set and not-used-recently classification",
  mostUsedTracks: "most-used tracks",
  metadataRankings: "artist, genre and subgenre rankings",
  unresolvedTrackReferences: "track references not found in the library",
};

const reasonText: Record<string, string> = {
  invalidJson: "stored plan could not be parsed",
  missingTracks: "stored plan has no track list",
  invalidTrackId: "stored plan has an invalid track id",
  missingCountedVersion: "counted version is missing",
};

/** Authoritative only when the backend says so explicitly; a missing or false flag is treated as incomplete. */
export function isComplete(integrity: IntegrityLike | undefined): boolean {
  return integrity?.complete === true;
}

/** A group is provisional when the result is incomplete and the backend names it (or names nothing we know, to fail safe). */
export function isProvisional(integrity: IntegrityLike | undefined, group: string): boolean {
  if (isComplete(integrity)) return false;
  const named = integrity?.provisionalResults ?? [];
  return named.includes(group) || !named.some((name) => name in provisionalNames);
}

const safeCodePattern = /^[a-z0-9_]{1,64}$/;
const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function safeGuid(value: unknown): string | undefined {
  return typeof value === "string" && guidPattern.test(value) ? value : undefined;
}

export type IntegrityView = {
  complete: boolean;
  count: number;
  lines: string[];
  provisional: string[];
  reasons: { key: string; label: string; count: number }[];
  setIds: string[];
  moreSetIds: boolean;
};

export function integrityView(integrity: IntegrityLike | undefined): IntegrityView {
  const complete = isComplete(integrity);
  const count = Math.max(0, integrity?.unreadableCountedVersionCount ?? 0);
  const lines: string[] = [];
  const known = new Set(["unreadable_counted_plans", "provisional_results"]);
  for (const code of integrity?.warningCodes ?? []) {
    if (code === "unreadable_counted_plans")
      lines.push(`${count} saved set${count === 1 ? "" : "s"} could not be read and ${count === 1 ? "was" : "were"} not counted.`);
    else if (code === "provisional_results") lines.push("Results marked Provisional may be incomplete.");
    else if (!known.has(code))
      lines.push(typeof code === "string" && safeCodePattern.test(code)
        ? `The server reported an additional notice (code: ${code}).`
        : "The server reported an additional notice.");
  }
  if (!complete && count > 0 && !lines.some((line) => line.includes("could not be read")))
    lines.unshift(`${count} saved set${count === 1 ? "" : "s"} could not be read and ${count === 1 ? "was" : "were"} not counted.`);
  const named = integrity?.provisionalResults ?? [];
  const provisional = named.filter((name) => name in provisionalNames).map((name) => provisionalNames[name]!);
  if (named.some((name) => !(name in provisionalNames))) lines.push("Some other results are also provisional.");
  const reasons = Object.keys(reasonText)
    .map((key) => ({ key, label: reasonText[key]!, count: Math.max(0, (integrity?.unreadableReasons as Record<string, number | undefined> | undefined)?.[key] ?? 0) }))
    .filter((reason) => reason.count > 0);
  const setIds = (integrity?.unreadableSetIds ?? []).map(safeGuid).filter((id): id is string => id !== undefined);
  return { complete, count, lines, provisional, reasons, setIds, moreSetIds: integrity?.unreadableSetIdsTruncated === true };
}

// ---------------------------------------------------------------------------------------------------------------------
// Captions come only from the response being shown, never from the controls.

type CaptionSource = {
  asOf?: string;
  scope?: string;
  period?: { isSelected?: boolean; from?: string | null; to?: string | null };
  parameters?: { forgottenDays?: number; recentImportDays?: number };
};

export function formatLocalInstant(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "unknown time"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function captionLines(source: CaptionSource, format: (iso: string) => string = formatLocalInstant) {
  const period = source.period;
  const periodText = !period?.isSelected
    ? "All time"
    : `${period.from ? `From ${format(period.from)}` : "Until now"}${period.to ? `, until ${format(period.to)} (not included)` : ""}`;
  return {
    scope: scopeLabel(source.scope),
    period: periodText,
    instants: period?.isSelected ? [period.from ? `from ${period.from}` : "", period.to ? `to ${period.to}` : ""].filter(Boolean).join(" ") : "",
    thresholds: `Not used recently: ${source.parameters?.forgottenDays ?? defaults.forgottenDays} days. Recently imported: ${source.parameters?.recentImportDays ?? defaults.recentImportDays} days.`,
    calculated: source.asOf ? `Calculated ${format(source.asOf)}` : "",
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Errors: fixed text by status, never the backend's message, fields or detail.

export function insightErrorText(status: number | undefined): string {
  switch (status) {
    case 400: return "The server did not accept these filters. Change them and try again.";
    case 401: return "Your session has expired. Sign in again.";
    case 403: return "You do not have permission to view library insights.";
    case 404:
    case 405: return "Library insights are not available on this server.";
    default: return "Library insights could not be loaded right now.";
  }
}
