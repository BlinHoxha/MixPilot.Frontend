import { describe, expect, it } from "vitest";
import { live } from "../packages/shared/src";

const first = { trackId: "first", title: "Opening", artist: "Artist A", bpm: 120, musicalKey: "8A", energy: 5 };
const second = { trackId: "second", title: "Lift", artist: "Artist B", bpm: 121, energy: 6 };
describe("live direction fallback notice", () => {
  it.each([
    ["up", "No higher-energy track fits — showing the best transitions instead."],
    ["down", "No lower-energy track fits — showing the best transitions instead."],
  ])("explains the %s fallback", (direction, expected) => {
    expect(live.directionFallbackNotice(direction, true)).toBe(expected);
  });
  it.each(["up", "down", "hold", undefined])("has no notice without fallback for %s", (direction) => {
    expect(live.directionFallbackNotice(direction, false)).toBeUndefined();
    expect(live.directionFallbackNotice(direction, undefined)).toBeUndefined();
  });
  it.each(["hold", undefined, "unknown"])("has no directional notice for %s even if fallback is true", (direction) => {
    expect(live.directionFallbackNotice(direction, true)).toBeUndefined();
  });
});

describe("live session", () => {
  it("starts fresh with hold, window 6 and HU; starting another track clears history and retains preferences", () => {
    expect(live.reset()).toEqual({ played: [], direction: "hold", bpmWindow: 6, genre: "", territory: "HU" });
    const previous = live.playNext(live.setDirection(live.start(first), "up"), second);
    expect(live.start(first, previous)).toEqual({ ...live.reset(), current: first, direction: "up" });
    expect(previous.current).toEqual(second);
    expect(previous.played).toEqual([first]);
  });
  it("plays successive tracks and undoes in reverse order without mutating earlier states", () => {
    const initial = live.start(first);
    const middle = live.playNext(initial, second);
    const last = live.playNext(middle, { ...first, trackId: "third" });
    expect(last.played.map((track) => track.trackId)).toEqual(["first", "second"]);
    expect(live.undo(last)).toEqual(middle);
    expect(live.undo(live.undo(last))).toEqual(initial);
    expect(live.undo(initial)).toBe(initial);
    expect(initial.current).toEqual(first);
    expect(initial.played).toEqual([]);
    expect(live.playNext(live.reset(), first)).toEqual(initial);
  });
  it("resets current track, history and preferences", () => {
    const session = live.setWindow(live.playNext(live.start(first), second), 12);
    expect(session.played).toHaveLength(1);
    expect(live.reset().current).toBeUndefined();
    expect(live.toRequest(live.reset())).toBeUndefined();
  });
  it.each([[-1, 0], [0, 0], [2.5, 2.5], [20, 20], [99, 20], [NaN, 6], [Infinity, 6]])(
    "clamps window %s to %s", (value, expected) => {
      const state = live.start(first);
      expect(live.setWindow(state, value).bpmWindow).toBe(expected);
      expect(state.bpmWindow).toBe(6);
    });
  it("builds the full request, trims genre, and sends only the most recent 500 played ids", () => {
    const state = { ...live.setDirection(live.setWindow(live.start(first), 8), "down"), genre: " House ", territory: "DE",
      played: Array.from({ length: 503 }, (_, index) => ({ ...first, trackId: `played-${index}` })) };
    const request = live.toRequest(state, 10)!;
    expect(request).toEqual({ currentTrackId: "first", energyDirection: "down", bpmWindow: 8, genre: "House",
      territory: "DE", limit: 10, playedTrackIds: state.played.slice(3).map((track) => track.trackId) });
    expect(request.playedTrackIds).toHaveLength(500);
    expect(state.played).toHaveLength(503);
    expect(live.toRequest({ ...live.start(first), genre: "  " })).toMatchObject({ genre: null, limit: 5, playedTrackIds: [] });
  });
  it("restores metadata and history and discards malformed browser storage", () => {
    const state = live.playNext(live.start(first), second);
    expect(live.restoreLiveSession(JSON.parse(JSON.stringify(state)))).toEqual(state);
    for (const invalid of [null, [], { ...state, played: [null] }, { ...state, direction: "sideways" },
      { ...state, bpmWindow: -1 }, { ...state, current: { title: "Missing id" } }])
      expect(live.restoreLiveSession(invalid)).toEqual(live.reset());
  });
});
