import { z } from "zod";

const trackRef = z.object({
  trackId: z.string().min(1), artist: z.string(), title: z.string(),
  bpm: z.number().nullable().optional(), musicalKey: z.string().nullable().optional(),
  energy: z.number().nullable().optional(),
});
const sessionSchema = z.object({
  current: trackRef.optional(), played: z.array(trackRef),
  direction: z.enum(["up", "hold", "down"]), bpmWindow: z.number().min(0).max(20),
  genre: z.string().max(100), territory: z.string().max(2),
});
export type TrackRef = z.infer<typeof trackRef>;
export type LiveSession = Readonly<Omit<z.infer<typeof sessionSchema>, "played">> & {
  readonly played: readonly TrackRef[];
};

export function directionFallbackNotice(direction: string | undefined, fallback: boolean | undefined) {
  if (!fallback) return undefined;
  if (direction === "up") return "No higher-energy track fits — showing the best transitions instead.";
  if (direction === "down") return "No lower-energy track fits — showing the best transitions instead.";
  return undefined;
}

export function reset(): LiveSession {
  return { played: [], direction: "hold", bpmWindow: 6, genre: "", territory: "HU" };
}
export function start(track: TrackRef, state: LiveSession = reset()): LiveSession {
  return { ...state, current: { ...track }, played: [] };
}
export function playNext(state: LiveSession, track: TrackRef): LiveSession {
  if (!state.current) return start(track, state);
  return { ...state, current: { ...track }, played: [...state.played, state.current] };
}
export function undo(state: LiveSession): LiveSession {
  const previous = state.played.at(-1);
  return previous ? { ...state, current: previous, played: state.played.slice(0, -1) } : state;
}
export function setDirection(state: LiveSession, direction: LiveSession["direction"]): LiveSession {
  return { ...state, direction };
}
export function setWindow(state: LiveSession, value: number): LiveSession {
  return { ...state, bpmWindow: Number.isFinite(value) ? Math.min(20, Math.max(0, value)) : 6 };
}
export function toRequest(state: LiveSession, limit = 5) {
  if (!state.current) return undefined;
  return { currentTrackId: state.current.trackId, playedTrackIds: state.played.slice(-500).map((track) => track.trackId),
    energyDirection: state.direction, bpmWindow: state.bpmWindow, genre: state.genre.trim() || null,
    territory: state.territory, limit };
}
export function restoreLiveSession(value: unknown): LiveSession {
  const parsed = sessionSchema.safeParse(value);
  return parsed.success ? parsed.data : reset();
}
