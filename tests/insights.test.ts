import { describe, expect, it } from "vitest";
import { insights } from "../packages/shared/src/index";

// A deterministic Europe/Budapest zone built with Intl, so DST behaviour does not depend on the machine's time zone.
const tz = "Europe/Budapest";
function offsetMinutes(timestamp: number) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(timestamp)).map((part) => [part.type, part.value]));
  return (Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second)) - timestamp) / 60000;
}
const budapest: insights.Zone = {
  dayOf: (date) => {
    const shifted = new Date(date.getTime() + offsetMinutes(date.getTime()) * 60000);
    return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth(), day: shifted.getUTCDate() };
  },
  startOfDay: (year, month, day) => {
    const wall = Date.UTC(year, month, day);
    const first = wall - offsetMinutes(wall) * 60000;
    return new Date(wall - offsetMinutes(first) * 60000);
  },
};
const at = (iso: string) => new Date(iso);

describe("period presets use calendar days in the local zone", () => {
  it.each([
    ["before the spring change, both sides in CET", "2026-02-20T11:00:00Z", "last30", "2026-01-21", "2026-01-20T23:00:00.000Z"],
    ["window starting in CET and ending after the spring change", "2026-04-20T10:00:00Z", "last30", "2026-03-21", "2026-03-20T23:00:00.000Z"],
    ["window starting in CEST", "2026-05-01T10:00:00Z", "last30", "2026-04-01", "2026-03-31T22:00:00.000Z"],
    ["90 days across the spring change", "2026-04-10T10:00:00Z", "last90", "2026-01-10", "2026-01-09T23:00:00.000Z"],
    ["window starting in CEST before the autumn change", "2026-10-30T12:00:00Z", "last30", "2026-09-30", "2026-09-29T22:00:00.000Z"],
    ["90 days across the autumn change", "2026-11-20T12:00:00Z", "last90", "2026-08-22", "2026-08-21T22:00:00.000Z"],
  ])("%s", (_name, now, kind, day, instant) => {
    const period = insights.resolvePreset(kind as "last30" | "last90", at(now), budapest);
    expect(period).toEqual({ kind, from: instant, fromDate: day });
    expect(period.to).toBeUndefined();
  });
  it("rolls over exactly at local midnight, in both directions around a DST change", () => {
    expect(insights.resolvePreset("last30", at("2026-04-10T21:59:59Z"), budapest).fromDate).toBe("2026-03-11");
    expect(insights.resolvePreset("last30", at("2026-04-10T22:00:00Z"), budapest).fromDate).toBe("2026-03-12");
    expect(insights.resolvePreset("last30", at("2026-03-28T22:59:59Z"), budapest).fromDate).toBe("2026-02-26");
    expect(insights.resolvePreset("last30", at("2026-03-28T23:00:00Z"), budapest).fromDate).toBe("2026-02-27");
    expect(insights.resolvePreset("last30", at("2026-10-24T21:59:59Z"), budapest).fromDate).toBe("2026-09-24");
    expect(insights.resolvePreset("last30", at("2026-10-24T22:00:00Z"), budapest).fromDate).toBe("2026-09-25");
  });
});

describe("custom ranges", () => {
  const now = at("2026-12-15T12:00:00Z");
  it("sends the inclusive end date as the start of the next local day (exclusive)", () => {
    expect(insights.resolveCustomRange("2026-03-01", "2026-03-10", now, budapest)).toEqual({ ok: true, period: {
      kind: "custom", from: "2026-02-28T23:00:00.000Z", fromDate: "2026-03-01", to: "2026-03-10T23:00:00.000Z", toDate: "2026-03-10" } });
  });
  it("handles the 23-hour and 25-hour days", () => {
    const spring = insights.resolveCustomRange("2026-03-28", "2026-03-29", now, budapest);
    expect(spring).toMatchObject({ ok: true, period: { from: "2026-03-27T23:00:00.000Z", to: "2026-03-29T22:00:00.000Z" } });
    const autumn = insights.resolveCustomRange("2026-10-25", "2026-10-25", now, budapest);
    expect(autumn).toMatchObject({ ok: true, period: { from: "2026-10-24T22:00:00.000Z", to: "2026-10-25T23:00:00.000Z" } });
  });
  it("accepts one-sided ranges and a future end date", () => {
    expect(insights.resolveCustomRange("2026-11-01", "", now, budapest)).toMatchObject({ ok: true, period: { from: "2026-10-31T23:00:00.000Z" } });
    expect(insights.resolveCustomRange("", "2026-11-01", now, budapest)).toMatchObject({ ok: true, period: { to: "2026-11-01T23:00:00.000Z" } });
    expect(insights.resolveCustomRange("2026-12-01", "2027-01-31", now, budapest).ok).toBe(true);
  });
  it.each([
    ["", "", "missing"],
    ["2026-02-30", "", "invalidDate"],
    ["", "20261201", "invalidDate"],
    ["2026-12-16", "", "fromInFuture"],
    ["2026-12-10", "2026-12-09", "fromNotBeforeTo"],
    ["2010-01-01", "2026-01-01", "spanTooLong"],
  ])("rejects %j to %j as %s", (from, to, error) => {
    expect(insights.resolveCustomRange(from, to, now, budapest)).toMatchObject({ ok: false, error });
  });
  it("accepts a start on the same local day as now and a span of exactly the limit", () => {
    expect(insights.resolveCustomRange("2026-12-15", "", at("2026-12-15T00:00:01Z"), budapest).ok).toBe(true);
    expect(insights.resolveCustomRange("2016-01-02", "2025-12-29", now, budapest).ok).toBe(true);
    expect(insights.resolveCustomRange("2016-01-02", "2025-12-30", now, budapest)).toMatchObject({ ok: false, error: "spanTooLong" });
  });
});

describe("thresholds follow the backend ranges", () => {
  it.each([[7, 1, true], [730, 365, true], [6, 1, false], [731, 1, false], [90, 0, false], [90, 366, false], [90.5, 30, false], [Number.NaN, 30, false]])(
    "forgotten %s recent %s valid=%s", (forgotten, recent, valid) => {
      const errors = insights.validateThresholds(forgotten, recent);
      expect(Object.keys(errors).length === 0).toBe(valid);
    });
});

describe("query parameters, effective sort and keys", () => {
  const all = insights.defaultSelection();
  const period = { ...all, period: insights.resolvePreset("last30", at("2026-12-15T12:00:00Z"), budapest) };
  it("omits an absent period and sends scope and thresholds explicitly", () => {
    expect(insights.queryOf(all)).toEqual({ scope: "eligible", forgottenDays: 90, recentImportDays: 30 });
    expect(insights.queryOf(period)).toEqual({ scope: "eligible", from: "2026-11-14T23:00:00.000Z", forgottenDays: 90, recentImportDays: 30 });
  });
  it("drops a period-only sort when no period is applied and keeps it otherwise", () => {
    const view: insights.TrackView = { status: "used", sortBy: "selectedPeriodSavedSetCount", direction: "desc" };
    expect(insights.effectiveView(view, all)).toEqual({ status: "used" });
    expect(insights.effectiveView(view, period)).toEqual(view);
    expect(insights.trackFilters(all, view)).toMatchObject({ status: "used", sortBy: null, direction: null });
  });
  it("starts every key with the identity and keeps different accounts apart", () => {
    const a = insights.insightKeys.summary("issuer:account-a", all);
    const b = insights.insightKeys.summary("issuer:account-b", all);
    expect(a.slice(0, 2)).toEqual(["issuer:account-a", "insights"]);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
    const tracks = insights.insightKeys.tracks("issuer:account-a", all, { status: "all" }, 3);
    expect(tracks.slice(0, 3)).toEqual(["issuer:account-a", "insights", "tracks"]);
    expect(tracks[4]).toBe(3);
  });
  it("treats pages of one filter set as the same filters and any filter change as different", () => {
    const view: insights.TrackView = { status: "forgotten", sortBy: "artist", direction: "asc" };
    const page1 = insights.insightKeys.tracks("x", all, view, 1);
    const page2 = insights.insightKeys.tracks("x", all, view, 2);
    expect(insights.sameTrackFilters(page1[3], page2[3])).toBe(true);
    for (const other of [
      insights.insightKeys.tracks("x", { ...all, scope: "approved" }, view, 1),
      insights.insightKeys.tracks("x", { ...all, forgottenDays: 91 }, view, 1),
      insights.insightKeys.tracks("x", { ...all, recentImportDays: 31 }, view, 1),
      insights.insightKeys.tracks("x", period, view, 1),
      insights.insightKeys.tracks("x", all, { ...view, status: "active" }, 1),
      insights.insightKeys.tracks("x", all, { ...view, sortBy: "title" }, 1),
      insights.insightKeys.tracks("x", all, { ...view, direction: "desc" }, 1),
    ]) expect(insights.sameTrackFilters(page1[3], other[3])).toBe(false);
  });
});

describe("labels use saved-set wording only", () => {
  it("labels statuses without claiming playback", () => {
    const labels = [
      insights.statusLabel("neverUsed", false, 90), insights.statusLabel("neverUsed", true, 90),
      insights.statusLabel("forgotten", false, 45), insights.statusLabel("active", false, 90),
      ...insights.statusFilters.map((filter) => filter.label), ...insights.sortOptions.map((option) => option.label),
    ];
    expect(labels).toContain("Not in a saved set for over 45 days");
    for (const label of labels) expect(label).not.toMatch(/play|perform|listen/i);
  });
  it("adds Recently imported whatever the classification", () => {
    expect(insights.statusLabel("forgotten", true, 45)).toBe("Not in a saved set for over 45 days, recently imported");
    expect(insights.statusLabel("active", true, 90)).toBe("In a recent saved set, recently imported");
    expect(insights.statusLabel("neverUsed", true, 90)).toBe("Not in any saved set, recently imported");
    expect(insights.statusLabel("forgotten", false, 45)).toBe("Not in a saved set for over 45 days");
    expect(insights.statusLabel("active", undefined, 90)).toBe("In a recent saved set");
  });
  it("shows missing metadata as Unspecified", () => {
    for (const value of [undefined, null, "", "   "]) expect(insights.metadataText(value)).toBe("Unspecified");
    expect(insights.metadataText(" Aria Nova ")).toBe("Aria Nova");
  });
  it("formats utilization", () => {
    expect(insights.percent(0.4567)).toBe("45.7%");
    expect(insights.percent(2)).toBe("100%");
    expect(insights.percent(undefined)).toBe("0%");
  });
});

describe("integrity is explicit, fixed-vocabulary and safe", () => {
  const complete = { complete: true, unreadableCountedVersionCount: 0, unreadableSetIds: [], unreadableSetIdsTruncated: false, unreadableReasons: {}, provisionalResults: [], warningCodes: [] };
  const incomplete = { complete: false, unreadableCountedVersionCount: 2, unreadableSetIds: ["0f8fad5b-d9cb-469f-a165-70867728950e", "<script>alert(1)</script>", "not-a-guid"],
    unreadableSetIdsTruncated: true, unreadableReasons: { invalidJson: 1, missingTracks: 0, invalidTrackId: 0, missingCountedVersion: 1 },
    provisionalResults: ["usageCounts", "classification", "somethingNew"], warningCodes: ["unreadable_counted_plans", "provisional_results", "future_code", "Bad Code <b>"] };
  it("is authoritative only when the backend says complete", () => {
    expect(insights.isComplete(complete)).toBe(true);
    expect(insights.isComplete({ ...complete, complete: false })).toBe(false);
    expect(insights.isComplete(undefined)).toBe(false);
    expect(insights.isProvisional(complete, "classification")).toBe(false);
  });
  it("marks only the named groups provisional, and everything when none is recognised", () => {
    expect(insights.isProvisional(incomplete, "classification")).toBe(true);
    expect(insights.isProvisional(incomplete, "usageCounts")).toBe(true);
    expect(insights.isProvisional(incomplete, "mostUsedTracks")).toBe(false);
    expect(insights.isProvisional({ ...incomplete, provisionalResults: [] }, "mostUsedTracks")).toBe(true);
    expect(insights.isProvisional({ complete: false, provisionalResults: ["onlyUnknown"] }, "classification")).toBe(true);
    expect(insights.isProvisional(undefined, "classification")).toBe(true);
  });
  it("renders known codes from fixed text and unknown codes generically", () => {
    const view = insights.integrityView(incomplete);
    expect(view.complete).toBe(false);
    expect(view.lines).toEqual([
      "2 saved sets could not be read and were not counted.",
      "Results marked Provisional may be incomplete.",
      "The server reported an additional notice (code: future_code).",
      "The server reported an additional notice.",
      "Some other results are also provisional.",
    ]);
    expect(view.provisional).toEqual(["usage counts", "the not-in-a-saved-set and not-used-recently classification"]);
    expect(view.reasons.map((reason) => `${reason.count} ${reason.label}`)).toEqual(["1 stored plan could not be parsed", "1 counted version is missing"]);
    expect(view.setIds).toEqual(["0f8fad5b-d9cb-469f-a165-70867728950e"]);
    expect(view.moreSetIds).toBe(true);
    expect(JSON.stringify(view)).not.toContain("<script>");
    expect(JSON.stringify(view)).not.toContain("Bad Code");
  });
  it("states the count even when the backend sent no warning codes", () => {
    expect(insights.integrityView({ complete: false, unreadableCountedVersionCount: 1 }).lines).toEqual(["1 saved set could not be read and was not counted."]);
  });
});

describe("captions come from the response", () => {
  it("describes scope, period, thresholds and calculation time", () => {
    const format = (iso: string) => `<${iso}>`;
    const caption = insights.captionLines({ asOf: "2026-12-15T10:00:00Z", scope: "approved",
      period: { isSelected: true, from: "2026-11-15T00:00:00Z", to: null }, parameters: { forgottenDays: 45, recentImportDays: 10 } }, format);
    expect(caption).toMatchObject({ scope: "Approved sets only", period: "From <2026-11-15T00:00:00Z>", instants: "from 2026-11-15T00:00:00Z",
      thresholds: "Not used recently: 45 days. Recently imported: 10 days.", calculated: "Calculated <2026-12-15T10:00:00Z>" });
    expect(insights.captionLines({ scope: "eligible", period: { isSelected: false } }, format).period).toBe("All time");
  });
});

describe("error text is fixed by status", () => {
  it.each([[400, /did not accept these filters/], [401, /session has expired/], [403, /permission/], [404, /not available on this server/],
    [405, /not available on this server/], [500, /could not be loaded/], [undefined, /could not be loaded/]])("%s", (status, pattern) => {
    expect(insights.insightErrorText(status)).toMatch(pattern);
  });
});
