import { useCallback, useRef, useState } from "react";
import type { EnergyPoint, EnergyProfile, SetRequirements } from "@mixpilot/api-client";
import { validateCurve } from "@mixpilot/shared";
import type { CurvePoint } from "@mixpilot/shared";

export type CurveSource = "preset" | "custom" | "profile";
export const defaultPoints: CurvePoint[] = [{ at: 0, energy: 3 }, { at: 1, energy: 9 }];
export const readPoints = (points?: EnergyPoint[] | null): CurvePoint[] =>
  (points ?? []).map((point) => ({ at: point.at ?? NaN, energy: point.energy ?? NaN }));

export function useCurveSource() {
  const [source, setSource] = useState<CurveSource>("preset");
  const [points, setPoints] = useState(defaultPoints);
  const [original, setOriginal] = useState(defaultPoints);
  const [profile, setProfile] = useState<EnergyProfile>();
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const hydratedSet = useRef<string | undefined>(undefined);
  const dirty = JSON.stringify(points) !== JSON.stringify(original);
  const confirmDiscard = () => !dirty || window.confirm("Discard unsaved curve changes?");
  const hydrate = useCallback((requirements: SetRequirements, id?: string) => {
    if (id && hydratedSet.current === id) return;
    hydratedSet.current = id;
    const next = requirements.energyTargets ? readPoints(requirements.energyTargets) : defaultPoints;
    setSource(requirements.energyTargets ? "custom" : "preset");
    setPoints(next); setOriginal(next); setProfile(undefined); setNotice("");
  }, []);
  const load = (value: EnergyProfile) => {
    const next = readPoints(value.points);
    if (!value.id || value.revision == null || validateCurve(next).length) {
      setProfile(undefined); setSource("profile");
      setNotice("This profile is unavailable or contains invalid points. Reload the list."); return;
    }
    setProfile(value); setPoints(next); setOriginal(next); setSource("profile"); setNotice("");
  };
  const clearProfile = () => {
    setProfile(undefined);
    setNotice("The selected profile was deleted or is unavailable. Choose another profile or use a custom curve.");
  };
  const error = source === "profile" ? !profile ? "Choose an available saved profile."
    : dirty ? "Save your profile changes, or choose Custom curve to generate with these edits." : ""
    : source === "custom" ? validateCurve(points).join(" ") : "";
  return {
    source, points, profile, dirty, notice, error, hydrate, load, clearProfile, confirmDiscard, pending, setPending,
    edit: setPoints,
    switchSource: (next: CurveSource) => {
      if (next === source) return;
      if (next === "custom") { setSource(next); setNotice(""); return; }
      if (!confirmDiscard()) return;
      setPoints(original); setSource(next); setNotice("");
    },
    reset: () => { if (confirmDiscard()) setPoints(original); },
    startPreset: (next: CurvePoint[]) => {
      if (validateCurve(next).length || !confirmDiscard()) return false;
      setPoints(next); setSource("custom");
      return true;
    },
    fields: source === "custom" ? { energyTargets: points } : source === "profile" && profile ? { energyProfileId: profile.id } : {},
    acceptDraft: () => setOriginal(points),
  };
}
export type CurveState = ReturnType<typeof useCurveSource>;
