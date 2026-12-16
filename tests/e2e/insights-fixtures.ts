import type { Page, Route } from "@playwright/test";
import type { InsightIntegrity, InsightTrack, LibraryInsightTracks, LibraryInsightsSummary } from "@mixpilot/api-client";

// A small synthetic library and a model of the backend's saved-set usage rules (counted version, all-time classification,
// half-open period, ranking order). Every number the UI shows can be derived from this model, so specs assert against it.

export const now = new Date("2026-12-15T10:00:00Z");
export const day = 86_400_000;
export const ago = (days: number) => new Date(now.getTime() - days * day).toISOString();

export type FixtureTrack = { id: string; title: string; artist: string; genre: string; subgenre: string; importedDaysAgo: number };
export type FixtureSet = {
  id: string; approved: boolean; countedDaysAgo: number; trackIds: string[];
  versions: { createdDaysAgo: number; approvedDaysAgo?: number }[]; createdDaysAgo: number;
};

export const library: FixtureTrack[] = [
  { id: "t1", title: "Alpha", artist: "Aria Nova", genre: "House", subgenre: "Deep House", importedDaysAgo: 400 },
  { id: "t2", title: "Bravo", artist: "Aria Nova", genre: "House", subgenre: "Deep House", importedDaysAgo: 300 },
  { id: "t3", title: "Charlie", artist: "Kilo Beat", genre: "Techno", subgenre: "", importedDaysAgo: 200 },
  { id: "t4", title: "Delta", artist: "", genre: "Techno", subgenre: "Minimal", importedDaysAgo: 60 },
  { id: "t5", title: "Echo", artist: "Kilo Beat", genre: "House", subgenre: "Deep House", importedDaysAgo: 10 },
  { id: "t6", title: "Foxtrot", artist: "Luna", genre: "Disco", subgenre: "Nu-Disco", importedDaysAgo: 500 },
  { id: "t7", title: "Golf", artist: "Luna", genre: "", subgenre: "", importedDaysAgo: 15 },
];

export const sets: FixtureSet[] = [
  { id: "s1", approved: true, countedDaysAgo: 100, trackIds: ["t1", "t2"], createdDaysAgo: 120,
    versions: [{ createdDaysAgo: 120 }, { createdDaysAgo: 110 }, { createdDaysAgo: 100, approvedDaysAgo: 100 }] },
  { id: "s2", approved: false, countedDaysAgo: 20, trackIds: ["t1", "t3"], createdDaysAgo: 20, versions: [{ createdDaysAgo: 20 }] },
  { id: "s3", approved: true, countedDaysAgo: 10, trackIds: ["t1", "t3"], createdDaysAgo: 12,
    versions: [{ createdDaysAgo: 12 }, { createdDaysAgo: 10, approvedDaysAgo: 10 }] },
  { id: "s4", approved: false, countedDaysAgo: 5, trackIds: ["t3", "t4", "ghost"], createdDaysAgo: 5, versions: [{ createdDaysAgo: 5 }] },
];

export type Options = {
  features?: string[];
  library?: FixtureTrack[];
  sets?: FixtureSet[];
  integrity?: Partial<InsightIntegrity>;
  /** Replaces the whole integrity block. */
  integrityBlock?: InsightIntegrity;
  warnings?: string[];
  capabilitiesDelay?: Promise<void>;
  capabilitiesFailure?: boolean;
};

export type Query = Record<string, string>;
type Hold = { release: () => void; fail: (status: number, body?: unknown) => void };

const norm = (value: string) => value.trim().replace(/\s+/g, " ").toUpperCase();
const completeIntegrity: InsightIntegrity = { complete: true, unreadableCountedVersionCount: 0, unreadableSetIds: [], unreadableSetIdsTruncated: false,
  unreadableReasons: { invalidJson: 0, missingTracks: 0, invalidTrackId: 0, missingCountedVersion: 0 }, provisionalResults: [], warningCodes: [] };

export function incompleteIntegrity(extra: Partial<InsightIntegrity> = {}): InsightIntegrity {
  return { complete: false, unreadableCountedVersionCount: 2, unreadableSetIds: ["0f8fad5b-d9cb-469f-a165-70867728950e", "7c9e6679-7425-40de-944b-e07fc1f90ae7"],
    unreadableSetIdsTruncated: false, unreadableReasons: { invalidJson: 1, missingTracks: 0, invalidTrackId: 0, missingCountedVersion: 1 },
    provisionalResults: ["usageCounts", "utilization", "classification", "mostUsedTracks", "metadataRankings", "unresolvedTrackReferences"],
    warningCodes: ["unreadable_counted_plans", "provisional_results"], ...extra };
}

export function model(options: Options, query: Query) {
  const tracks = options.library ?? library;
  const allSets = options.sets ?? sets;
  const scope = query.Scope ?? "eligible";
  const forgottenDays = Number(query.ForgottenDays ?? 90);
  const recentDays = Number(query.RecentImportDays ?? 30);
  const from = query.From ? new Date(query.From).getTime() : undefined;
  const to = query.To ? new Date(query.To).getTime() : undefined;
  const periodOn = from !== undefined || to !== undefined;
  const asOf = now.getTime();
  const inScope = allSets.filter((set) => scope !== "approved" || set.approved);
  const inPeriod = (when: number) => (from === undefined || when >= from) && (to === undefined || when < to);
  const byId = new Map(tracks.map((track) => [track.id, track]));
  const usage = new Map(tracks.map((track) => [track.id, { all: 0, period: 0, last: undefined as number | undefined }]));
  const unresolved = new Set<string>();
  for (const set of inScope) {
    const when = asOf - set.countedDaysAgo * day;
    for (const id of new Set(set.trackIds)) {
      const entry = usage.get(id);
      if (!entry) { unresolved.add(id); continue; }
      entry.all++;
      if (periodOn && inPeriod(when)) entry.period++;
      if (entry.last === undefined || when > entry.last) entry.last = when;
    }
  }
  const rows = tracks.map((track) => {
    const entry = usage.get(track.id)!;
    const imported = asOf - track.importedDaysAgo * day;
    const status = entry.all === 0 ? "neverUsed" : entry.last! < asOf - forgottenDays * day ? "forgotten" : "active";
    return { track, entry, imported, status, recent: imported >= asOf - recentDays * day };
  });
  const count = (predicate: (row: (typeof rows)[number]) => boolean) => rows.filter(predicate).length;
  const used = count((row) => row.entry.all > 0);
  const usedPeriod = count((row) => row.entry.period > 0);
  const basis = (row: (typeof rows)[number]) => (periodOn ? row.entry.period : row.entry.all);

  const ranking = (field: "artist" | "genre" | "subgenre") => {
    type Tally = { value: string; app: number; sets: Set<number>; tracks: Set<string>; appP: number; setsP: Set<number>; tracksP: Set<string> };
    const tallies = new Map<string, Tally>();
    inScope.forEach((set, index) => {
      const selected = periodOn && inPeriod(asOf - set.countedDaysAgo * day);
      for (const id of new Set(set.trackIds)) {
        const track = byId.get(id);
        if (!track) continue;
        const key = norm(track[field]);
        const tally = tallies.get(key) ?? { value: track[field].trim(), app: 0, sets: new Set(), tracks: new Set(), appP: 0, setsP: new Set(), tracksP: new Set() };
        tallies.set(key, tally);
        tally.app++; tally.sets.add(index); tally.tracks.add(id);
        if (selected) { tally.appP++; tally.setsP.add(index); tally.tracksP.add(id); }
      }
    });
    const metric = (tally: Tally, period: boolean) => period
      ? { appearances: tally.appP, distinctSets: tally.setsP.size, distinctTracks: tally.tracksP.size }
      : { appearances: tally.app, distinctSets: tally.sets.size, distinctTracks: tally.tracks.size };
    const basisOf = (tally: Tally) => metric(tally, periodOn);
    const items = [...tallies.entries()].filter(([key, tally]) => key !== "" && basisOf(tally).appearances > 0)
      .sort(([ka, a], [kb, b]) => basisOf(b).appearances - basisOf(a).appearances || basisOf(b).distinctSets - basisOf(a).distinctSets
        || basisOf(b).distinctTracks - basisOf(a).distinctTracks || (ka < kb ? -1 : ka > kb ? 1 : 0))
      .map(([, tally]) => ({ value: tally.value, allTime: metric(tally, false), selectedPeriod: periodOn ? metric(tally, true) : null }));
    const blank = tallies.get("");
    const empty = { appearances: 0, distinctSets: 0, distinctTracks: 0 };
    return { items, unspecified: { allTime: blank ? metric(blank, false) : empty, selectedPeriod: periodOn ? (blank ? metric(blank, true) : empty) : null } };
  };

  const activity = (period: boolean) => {
    const within = (days: number | undefined) => days !== undefined && (!period || inPeriod(asOf - days * day));
    const sources = options.sets ?? sets;
    return {
      setsCreated: sources.filter((set) => within(set.createdDaysAgo)).length,
      musicalVersionsCreated: sources.flatMap((set) => set.versions).filter((version) => within(version.createdDaysAgo)).length,
      subsequentMusicalVersionsCreated: sources.flatMap((set) => set.versions.slice(1)).filter((version) => within(version.createdDaysAgo)).length,
      firstApprovalsRecorded: sources.flatMap((set) => set.versions).filter((version) => version.approvedDaysAgo !== undefined && within(version.approvedDaysAgo)).length,
    };
  };

  const integrity = options.integrityBlock ?? { ...completeIntegrity, ...options.integrity };
  const header = {
    asOf: now.toISOString(), basis: "savedSets", scope,
    period: { isSelected: periodOn, from: from === undefined ? null : new Date(from).toISOString(), to: to === undefined ? null : new Date(to).toISOString() },
  };
  const mostUsed = rows.filter((row) => basis(row) >= 2)
    .sort((a, b) => basis(b) - basis(a) || (b.entry.last ?? 0) - (a.entry.last ?? 0) || a.track.artist.localeCompare(b.track.artist) || a.track.title.localeCompare(b.track.title))
    .slice(0, Number(query.Top ?? 5))
    .map((row) => ({ trackId: row.track.id, artist: row.track.artist, title: row.track.title, genre: row.track.genre, subgenre: row.track.subgenre,
      allTimeSavedSetCount: row.entry.all, selectedPeriodSavedSetCount: periodOn ? row.entry.period : null,
      lastSavedSetAt: row.entry.last === undefined ? null : new Date(row.entry.last).toISOString() }));

  const summary = {
    ...header, parameters: { forgottenDays, recentImportDays: recentDays, top: Number(query.Top ?? 5) },
    sets: { existingSetCount: allSets.length, inScopeSetCount: inScope.length, readableInScopeSetCount: inScope.length,
      approvedSetCount: allSets.filter((set) => set.approved).length,
      selectedPeriodSetCount: periodOn ? inScope.filter((set) => inPeriod(asOf - set.countedDaysAgo * day)).length : null },
    library: { trackCount: tracks.length, allTime: { usedTrackCount: used, utilization: tracks.length ? used / tracks.length : 0 },
      selectedPeriod: periodOn ? { usedTrackCount: usedPeriod, utilization: tracks.length ? usedPeriod / tracks.length : 0 } : null },
    classification: { neverUsedCount: count((row) => row.status === "neverUsed"),
      recentlyImportedNeverUsedCount: count((row) => row.status === "neverUsed" && row.recent),
      olderNeverUsedCount: count((row) => row.status === "neverUsed" && !row.recent),
      forgottenCount: count((row) => row.status === "forgotten"), activeCount: count((row) => row.status === "active") },
    unresolvedTrackReferenceCount: unresolved.size,
    activity: { allTime: activity(false), selectedPeriod: periodOn ? activity(true) : null },
    ranking: { basis: periodOn ? "selectedPeriod" : "allTime", minimumSavedSets: 2 },
    mostUsedTracks: mostUsed, topArtists: ranking("artist"), topGenres: ranking("genre"), topSubgenres: ranking("subgenre"),
    integrity, warnings: options.warnings ?? [],
  } as unknown as LibraryInsightsSummary;

  const filter = (query.Status ?? "all");
  const matching = rows.filter((row) => filter === "all" || (filter === "neverUsed" && row.status === "neverUsed")
    || (filter === "recentlyImportedNeverUsed" && row.status === "neverUsed" && row.recent)
    || (filter === "olderNeverUsed" && row.status === "neverUsed" && !row.recent)
    || (filter === "forgotten" && row.status === "forgotten") || (filter === "active" && row.status === "active")
    || (filter === "used" && row.status !== "neverUsed"));
  const sortBy = query.SortBy;
  const direction = query.Direction ?? (sortBy === undefined ? "desc" : ["artist", "title", "lastSavedSetAt"].includes(sortBy) ? "asc" : "desc");
  const key = (row: (typeof rows)[number]): number | string => {
    switch (sortBy) {
      case "allTimeSavedSetCount": return row.entry.all;
      case "selectedPeriodSavedSetCount": return row.entry.period;
      case "lastSavedSetAt": return row.entry.last ?? -1;
      case "artist": return norm(row.track.artist);
      case "title": return norm(row.track.title);
      default: return row.imported;
    }
  };
  const sorted = [...matching].sort((a, b) => {
    const ka = key(a); const kb = key(b);
    const primary = ka < kb ? -1 : ka > kb ? 1 : 0;
    return (direction === "desc" ? -primary : primary) || norm(a.track.artist).localeCompare(norm(b.track.artist))
      || norm(a.track.title).localeCompare(norm(b.track.title)) || a.track.id.localeCompare(b.track.id);
  });
  const pageSize = Number(query.PageSize ?? 20);
  const pageNumber = Number(query.PageNumber ?? 1);
  const items = sorted.slice((pageNumber - 1) * pageSize, pageNumber * pageSize).map((row): InsightTrack => ({
    trackId: row.track.id, artist: row.track.artist, title: row.track.title, version: "", genre: row.track.genre, subgenre: row.track.subgenre,
    importedAt: new Date(row.imported).toISOString(), status: row.status as InsightTrack["status"], recentlyImported: row.recent,
    allTimeSavedSetCount: row.entry.all, selectedPeriodSavedSetCount: periodOn ? row.entry.period : null,
    lastSavedSetAt: row.entry.last === undefined ? null : new Date(row.entry.last).toISOString(),
  }));
  const tracksResponse = { ...header, parameters: { forgottenDays, recentImportDays: recentDays, top: null }, integrity, warnings: options.warnings ?? [],
    tracks: { items, pageNumber, pageSize, totalCount: sorted.length, totalPages: Math.max(1, Math.ceil(sorted.length / pageSize)) } } as unknown as LibraryInsightTracks;
  return { summary, tracks: tracksResponse, rows };
}

export type Mock = Awaited<ReturnType<typeof mockInsightsApi>>;

export async function mockInsightsApi(page: Page, options: Options = {}) {
  const state = {
    summary: [] as Query[], tracks: [] as Query[], capabilities: 0, other: [] as string[],
    pending: { summary: [] as ((hold: Hold) => void)[], tracks: [] as ((hold: Hold) => void)[] },
    failNext: { summary: [] as { status: number; body?: unknown }[], tracks: [] as { status: number; body?: unknown }[] },
    options,
  };
  /** Holds the next request of this kind until the returned handle releases (or fails) it. */
  function holdNext(kind: "summary" | "tracks"): Promise<Hold> {
    return new Promise((resolve) => state.pending[kind].push(resolve));
  }
  const respond = async (route: Route, kind: "summary" | "tracks", query: Query) => {
    const failure = state.failNext[kind].shift();
    const claim = state.pending[kind].shift();
    const send = async (answer?: { status: number; body?: unknown }) => {
      try {
        if (answer) await route.fulfill({ status: answer.status, contentType: "application/problem+json", json: answer.body ?? { code: "failed", detail: "failed" } });
        else await route.fulfill({ json: { succeeded: true, data: model(state.options, query)[kind] } });
      } catch { /* the page abandoned this request (superseded or navigated away) */ }
    };
    if (claim) {
      await new Promise<void>((resolve) => claim({
        release: () => { void send(failure).then(resolve); },
        fail: (status, body) => { void send({ status, body }).then(resolve); },
      }));
      return;
    }
    await send(failure);
  };
  await page.route("http://localhost:5290/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const query = Object.fromEntries(url.searchParams) as Query;
    if (url.pathname.endsWith("/capabilities")) {
      state.capabilities++;
      await options.capabilitiesDelay;
      if (options.capabilitiesFailure) return route.fulfill({ status: 500, json: { detail: "capabilities exploded" } });
      return route.fulfill({ json: { succeeded: true, data: { enabledFeatures: options.features ?? ["libraryInsights"] } } });
    }
    if (url.pathname.endsWith("/insights/library/summary")) { state.summary.push(query); return respond(route, "summary", query); }
    if (url.pathname.endsWith("/insights/library/tracks")) { state.tracks.push(query); return respond(route, "tracks", query); }
    state.other.push(url.pathname);
    return route.fulfill({ status: 404, json: { detail: "not mocked" } });
  });
  return { state, holdNext };
}
