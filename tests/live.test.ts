import { describe, expect, it } from "vitest";
import { playNext, reset, restoreLiveSession, setDirection, setWindow, start, toRequest, undo } from "../packages/shared/src/live";

const first = { trackId: "first", title: "Opening", artist: "Artist A", bpm: 120, musicalKey: "8A", energy: 5 };
const second = { trackId: "second", title: "Lift", artist: "Artist B", bpm: 121, energy: 6 };
describe("live session", () => {
  it("starts fresh with hold, window 6 and HU; starting another track clears history and retains preferences", () => {
    expect(reset()).toEqual({ played: [], direction: "hold", bpmWindow: 6, genre: "", territory: "HU" });
    const previous = playNext(setDirection(start(first), "up"), second);
    expect(start(first, previous)).toEqual({ ...reset(), current: first, direction: "up" });
    expect(previous.current).toEqual(second);
    expect(previous.played).toEqual([first]);
  });
  it("plays successive tracks and undoes in reverse order without mutating earlier states", () => {
    const initial = start(first);
    const middle = playNext(initial, second);
    const last = playNext(middle, { ...first, trackId: "third" });
    expect(last.played.map((track) => track.trackId)).toEqual(["first", "second"]);
    expect(undo(last)).toEqual(middle);
    expect(undo(undo(last))).toEqual(initial);
    expect(undo(initial)).toBe(initial);
    expect(initial.current).toEqual(first);
    expect(initial.played).toEqual([]);
    expect(playNext(reset(), first)).toEqual(initial);
  });
  it("resets current track, history and preferences", () => {
    const session = setWindow(playNext(start(first), second), 12);
    expect(session.played).toHaveLength(1);
    expect(reset().current).toBeUndefined();
    expect(toRequest(reset())).toBeUndefined();
  });
  it.each([[-1, 0], [0, 0], [2.5, 2.5], [20, 20], [99, 20], [NaN, 6], [Infinity, 6]])(
    "clamps window %s to %s", (value, expected) => {
      const state = start(first);
      expect(setWindow(state, value).bpmWindow).toBe(expected);
      expect(state.bpmWindow).toBe(6);
    });
  it("builds the full request, trims genre, and sends only the most recent 500 played ids", () => {
    const state = { ...setDirection(setWindow(start(first), 8), "down"), genre: " House ", territory: "DE",
      played: Array.from({ length: 503 }, (_, index) => ({ ...first, trackId: `played-${index}` })) };
    const request = toRequest(state, 10)!;
    expect(request).toEqual({ currentTrackId: "first", energyDirection: "down", bpmWindow: 8, genre: "House",
      territory: "DE", limit: 10, playedTrackIds: state.played.slice(3).map((track) => track.trackId) });
    expect(request.playedTrackIds).toHaveLength(500);
    expect(state.played).toHaveLength(503);
    expect(toRequest({ ...start(first), genre: "  " })).toMatchObject({ genre: null, limit: 5, playedTrackIds: [] });
  });
  it("restores metadata and history and discards malformed browser storage", () => {
    const state = playNext(start(first), second);
    expect(restoreLiveSession(JSON.parse(JSON.stringify(state)))).toEqual(state);
    for (const invalid of [null, [], { ...state, played: [null] }, { ...state, direction: "sideways" },
      { ...state, bpmWindow: -1 }, { ...state, current: { title: "Missing id" } }])
      expect(restoreLiveSession(invalid)).toEqual(reset());
  });
});
