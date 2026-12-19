import { z } from "zod";
export * from "./curve";
export * from "./setNaming";
export * as live from "./live";
export * as insights from "./insights";
export * as rediscovery from "./rediscovery";
export type { LiveSession, TrackRef } from "./live";

export function duration(seconds: number | null | undefined) {
  if (seconds == null) return "Unknown";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  return tags.map((tag) => tag.trim().replace(/\s+/g, " ")).filter((tag) => {
    const key = tag.toUpperCase();
    if (!tag || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function parseTags(text: string): string[] {
  return normalizeTags(text.split(","));
}

const releaseDate = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Release date must use yyyy-MM-dd.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Release date must be a valid calendar date.")
  .refine((value) => {
    const today = new Date();
    const year = today.getUTCFullYear() + 1;
    const month = today.getUTCMonth();
    const day = Math.min(today.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
    const latest = new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
    return value >= "1900-01-01" && value <= latest;
  }, "Release date must be between 1900-01-01 and today's UTC date plus one year.");

export const trackInput = z.object({
  title: z.string().trim().min(1).max(300),
  artist: z.string().trim().min(1).max(200),
  version: z.string().trim().max(200),
  durationSeconds: z.number().int().min(1).max(7200),
  bpm: z.number().min(20).max(300).nullable(),
  musicalKey: z
    .string()
    .regex(/^(?:[1-9]|1[0-2])[AB]$/)
    .nullable(),
  energy: z.number().int().min(1).max(10).nullable(),
  genre: z.string().trim().max(100),
  mood: z.string().trim().max(100),
  hasVocals: z.boolean().nullable(),
  album: z.string().trim().max(200).optional(),
  label: z.string().trim().max(200).optional(),
  releaseDate: releaseDate.nullable().optional(),
  subgenre: z.string().trim().max(100).optional(),
  tags: z.array(z.string()).transform(normalizeTags).pipe(
    z.array(z.string()
      .max(40, "Each tag must be at most 40 characters.")
      .refine((tag) => !tag.includes("|"), 'Tags cannot contain "|".'))
      .max(20, "Use at most 20 tags."),
  ).optional(),
});
export const setInput = z
  .object({
    name: z.string().trim().min(1).max(150),
    durationMinutes: z.number().int().min(1).max(480),
    minBpm: z.number().min(20).max(300),
    maxBpm: z.number().min(20).max(300),
    genre: z.string().trim().max(100),
    territory: z.string().regex(/^[A-Z]{2}$/),
    energyCurve: z.enum([
      "gradualBuild",
      "wave",
      "peakAndCooldown",
      "highEnergy",
      "warmUp",
    ]),
  })
  .refine((v) => v.minBpm <= v.maxBpm, {
    path: ["maxBpm"],
    message: "Maximum BPM must be at least the minimum.",
  });

export const tokens = {
  background: "#090e19",
  surface: "#111827",
  border: "#293449",
  text: "#eef2ff",
  muted: "#a5b3cd",
  accent: "#9663ff",
} as const;
