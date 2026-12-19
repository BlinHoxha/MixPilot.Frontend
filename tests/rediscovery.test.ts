import { describe, expect, it } from "vitest";
import type { SetRequirements } from "../packages/api-client/src/index";
import { rediscovery } from "../packages/shared/src/index";
import { requirementsChanged } from "../apps/web/src/features/sets/reconcileSet";

const on = (change: Partial<rediscovery.Preference> = {}): rediscovery.Preference => ({ ...rediscovery.defaultPreference(), enabled: true, ...change });

describe("preference state and request member", () => {
  it("is off by default and then sends no member at all", () => {
    const preference = rediscovery.defaultPreference();
    expect(preference).toEqual({ enabled: false, categories: ["neverUsed", "forgotten"], scope: "eligible", forgottenDays: "90", recentImportDays: "30" });
    expect(rediscovery.toMember(preference)).toBeUndefined();
    expect(rediscovery.validate(preference)).toEqual({});
    // Even invalid leftovers never block or send anything while it is off.
    expect(rediscovery.validate({ ...preference, categories: [], forgottenDays: "x" })).toEqual({});
  });

  it("starts with Not in any saved set and Not used recently when it is turned on", () => {
    expect(rediscovery.toMember(on())).toEqual({ categories: ["neverUsed", "forgotten"], scope: "eligible", forgottenDays: 90, recentImportDays: 30 });
  });

  it("sends categories in the contract order, however they were chosen, once each", () => {
    const member = rediscovery.toMember(on({ categories: ["underused", "forgotten", "recentlyImported", "neverUsed", "forgotten"] }));
    expect(member?.categories).toEqual(["neverUsed", "recentlyImported", "forgotten", "underused"]);
  });

  it("sends the chosen scope and day counts as numbers", () => {
    expect(rediscovery.toMember(on({ scope: "approved", forgottenDays: " 120 ", recentImportDays: "7" })))
      .toEqual({ categories: ["neverUsed", "forgotten"], scope: "approved", forgottenDays: 120, recentImportDays: 7 });
  });

  it.each([
    ["no category", { categories: [] }, "categories"],
    ["forgotten days below 7", { forgottenDays: "6" }, "forgottenDays"],
    ["forgotten days above 730", { forgottenDays: "731" }, "forgottenDays"],
    ["forgotten days empty", { forgottenDays: "" }, "forgottenDays"],
    ["forgotten days fractional", { forgottenDays: "9.5" }, "forgottenDays"],
    ["forgotten days text", { forgottenDays: "abc" }, "forgottenDays"],
    ["recent days zero", { recentImportDays: "0" }, "recentImportDays"],
    ["recent days above 365", { recentImportDays: "366" }, "recentImportDays"],
    ["recent days negative", { recentImportDays: "-3" }, "recentImportDays"],
  ] as const)("rejects %s and sends nothing", (_name, change, field) => {
    const preference = on(change as Partial<rediscovery.Preference>);
    expect(rediscovery.validate(preference)[field]).toBeTruthy();
    expect(rediscovery.hasErrors(rediscovery.validate(preference))).toBe(true);
    expect(rediscovery.toMember(preference)).toBeUndefined();
  });

  it.each([["7", "1"], ["730", "365"], ["90", "30"]])("accepts the limits %s and %s", (forgottenDays, recentImportDays) => {
    expect(rediscovery.validate(on({ forgottenDays, recentImportDays }))).toEqual({});
  });

  it("restores the controls from a stored member and treats a missing one as off", () => {
    expect(rediscovery.fromMember(undefined)).toEqual(rediscovery.defaultPreference());
    expect(rediscovery.fromMember(null)).toEqual(rediscovery.defaultPreference());
    expect(rediscovery.fromMember({ categories: ["underused", "neverUsed"], scope: "approved", forgottenDays: 200, recentImportDays: 14 }))
      .toEqual({ enabled: true, categories: ["neverUsed", "underused"], scope: "approved", forgottenDays: "200", recentImportDays: "14" });
    expect(rediscovery.fromMember({ categories: ["forgotten"] }))
      .toEqual({ enabled: true, categories: ["forgotten"], scope: "eligible", forgottenDays: "90", recentImportDays: "30" });
    const member = { categories: ["recentlyImported", "underused"] as rediscovery.Category[], scope: "approved" as const, forgottenDays: 45, recentImportDays: 9 };
    expect(rediscovery.toMember(rediscovery.fromMember(member))).toEqual(member);
  });
});

describe("comparison", () => {
  const member: rediscovery.Member = { categories: ["neverUsed", "forgotten"], scope: "eligible", forgottenDays: 90, recentImportDays: 30 };

  it("treats a missing and a null member as the same off state", () => {
    expect(rediscovery.sameMember(undefined, null)).toBe(true);
    expect(rediscovery.sameMember(undefined, member)).toBe(false);
    expect(rediscovery.sameMember(member, null)).toBe(false);
  });

  it("ignores category order and the backend defaults being present or absent", () => {
    expect(rediscovery.sameMember(member, { ...member, categories: ["forgotten", "neverUsed"] })).toBe(true);
    expect(rediscovery.sameMember(member, { categories: ["neverUsed", "forgotten"] })).toBe(true);
  });

  it.each([
    { categories: ["neverUsed"] }, { categories: ["neverUsed", "forgotten", "underused"] }, { scope: "approved" },
    { forgottenDays: 91 }, { recentImportDays: 31 },
  ] as Partial<rediscovery.Member>[])("detects the change %j", (change) => {
    expect(rediscovery.sameMember(member, { ...member, ...change })).toBe(false);
  });

  it("leaves the original requirements untouched when the member is removed", () => {
    const requirements = { durationSeconds: 3600, rediscovery: member };
    const stripped = rediscovery.withoutMember(requirements);
    expect(stripped).toEqual({ durationSeconds: 3600 });
    expect("rediscovery" in stripped).toBe(false);
    expect(requirements.rediscovery).toBe(member);
  });

  const base: SetRequirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126, genre: null, mood: null, hasVocals: null,
    territory: "HU", energyCurve: "gradualBuild", mode: "planning", excludedTrackIds: [] };

  it("counts a Rediscovery change as a changed requirement for unsaved-state checks", () => {
    expect(requirementsChanged(base, base)).toBe(false);
    expect(requirementsChanged({ ...base, rediscovery: member }, base)).toBe(true);
    expect(requirementsChanged(base, { ...base, rediscovery: member })).toBe(true);
    expect(requirementsChanged({ ...base, rediscovery: { ...member, scope: "approved" } }, { ...base, rediscovery: member })).toBe(true);
    expect(requirementsChanged({ ...base, rediscovery: { ...member, categories: ["forgotten", "neverUsed"] } }, { ...base, rediscovery: member })).toBe(false);
    expect(requirementsChanged({ ...base, rediscovery: null }, base)).toBe(false);
  });
});

describe("outcome presentation", () => {
  const applied = { status: "applied" as const, message: "Rediscovery was applied, based on your saved sets.", matchingEligibleTracks: 12, selectedTracks: 4,
    healthScore: 84, ordinaryHealthScore: 86 };

  it("shows nothing when the response carries no outcome", () => {
    expect(rediscovery.outcomeOf(undefined)).toBeUndefined();
    expect(rediscovery.outcomeOf(null)).toBeUndefined();
    expect(rediscovery.outcomeOf({})).toBeUndefined();
    expect(rediscovery.outcomeOf({ message: "orphan message", selectedTracks: 3 })).toBeUndefined();
  });

  it("describes an applied outcome with the backend message, the counts and the health pair", () => {
    expect(rediscovery.outcomeOf(applied)).toEqual({ applied: true, message: applied.message,
      summary: "4 tracks chosen from 12 tracks that matched.", health: "Set health 84; 86 without Rediscovery.", hint: undefined });
    expect(rediscovery.outcomeOf({ ...applied, selectedTracks: 1, matchingEligibleTracks: 1 })?.summary).toBe("1 track chosen from 1 track that matched.");
  });

  it("shows the health pair only when both scores exist", () => {
    expect(rediscovery.outcomeOf({ ...applied, healthScore: null })?.health).toBeUndefined();
    expect(rediscovery.outcomeOf({ ...applied, ordinaryHealthScore: null })?.health).toBeUndefined();
    expect(rediscovery.outcomeOf({ ...applied, healthScore: undefined, ordinaryHealthScore: undefined })?.health).toBeUndefined();
    expect(rediscovery.outcomeOf({ ...applied, healthScore: 0, ordinaryHealthScore: 0 })?.health).toBe("Set health 0; 0 without Rediscovery.");
  });

  it("leaves out counts it was not given", () => {
    expect(rediscovery.outcomeOf({ status: "applied", message: "ok" })).toEqual({ applied: true, message: "ok", summary: undefined, health: undefined, hint: undefined });
  });

  it.each([
    ["unreadableHistory", "Rediscovery was not applied: some saved sets could not be read.", "Some saved sets could not be read, so your usual set was used."],
    ["noMatchingTracks", "Rediscovery was not applied: no eligible track matches the selected categories.", "No eligible track matched. Try other kinds of tracks or all saved sets."],
    ["constraintsPreventIt", "Rediscovery was not applied: it could not meet the set's constraints.", "Your constraints left no room for it. Loosen BPM, genre or locked tracks to allow it."],
    ["healthProtection", "Rediscovery was not applied because musical quality would be reduced.", "Your usual set flows better, so it was kept."],
  ] as const)("describes not applied for %s with the backend message and one hint", (reason, message, hint) => {
    expect(rediscovery.outcomeOf({ status: "notApplied", reason, message, matchingEligibleTracks: 0, selectedTracks: 0, healthScore: 80, ordinaryHealthScore: 80 }))
      .toEqual({ applied: false, message, summary: undefined, health: "Set health 80; 80 without Rediscovery.", hint });
  });

  it("invents no hint for a missing or unknown reason and no text for a missing message beyond a neutral sentence", () => {
    expect(rediscovery.outcomeOf({ status: "notApplied" })).toEqual({ applied: false, message: "Rediscovery was not applied.", summary: undefined, health: undefined, hint: undefined });
    expect(rediscovery.outcomeOf({ status: "notApplied", reason: "somethingNew" as never, message: "m" })?.hint).toBeUndefined();
    expect(rediscovery.outcomeOf({ status: "applied", message: "   " })?.message).toBe("Rediscovery was applied, based on your saved sets.");
    expect(rediscovery.outcomeOf({ status: "applied", reason: "healthProtection", message: "m" })?.hint).toBeUndefined();
  });

  it("labels the four categories with the Library Intelligence vocabulary and nothing else", () => {
    expect(rediscovery.categoryLabel("neverUsed")).toBe("Not in any saved set");
    expect(rediscovery.categoryLabel("recentlyImported")).toBe("Recently imported, not in a saved set");
    expect(rediscovery.categoryLabel("forgotten")).toBe("Not used recently");
    expect(rediscovery.categoryLabel("underused")).toBe("In only one saved set");
    expect(rediscovery.categoryLabel(undefined)).toBeUndefined();
    expect(rediscovery.categoryLabel(null)).toBeUndefined();
    expect(rediscovery.categoryLabel("other" as never)).toBeUndefined();
    expect(rediscovery.categoryOptions.map((option) => option.value)).toEqual(["neverUsed", "recentlyImported", "forgotten", "underused"]);
    expect(rediscovery.scopeOptions.map((option) => option.label)).toEqual(["All saved sets", "Approved sets only"]);
  });

  it("never claims a track was played, performed or listened to", () => {
    const disclaimer = "not a record that a track was played";
    const strings = [...Object.values(rediscovery.text).map((value) => value.replace(disclaimer, "")), ...rediscovery.categoryOptions.map((option) => option.label),
      ...rediscovery.scopeOptions.map((option) => option.label),
      ...(["unreadableHistory", "noMatchingTracks", "constraintsPreventIt", "healthProtection"] as const)
        .map((reason) => rediscovery.outcomeOf({ status: "notApplied", reason, message: "m" })?.hint ?? ""),
      rediscovery.outcomeOf(applied)?.summary ?? "", rediscovery.outcomeOf(applied)?.health ?? ""];
    for (const value of strings) expect(value).not.toMatch(/\b(?:was|were|been|got|you)\s+(?:played|performed|listened)|listened to|performed live/i);
    expect(rediscovery.text.help).toContain("planned use, not a record that a track was played");
    expect(rediscovery.text.performance).toBe("Generation may take longer when you have many saved sets.");
    expect(rediscovery.text.noExplanation).toBe("No Rediscovery explanation for this version.");
  });
});
