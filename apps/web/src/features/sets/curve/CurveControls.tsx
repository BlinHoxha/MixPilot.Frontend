import { Field } from "../../../components/ui";
import { CurveEditor } from "./CurveEditor";
import { ProfileManager } from "./ProfileManager";
import type { CurveSource, CurveState } from "./useCurveSource";
import type { EnergyCurvePreset } from "@mixpilot/api-client";

export function CurveControls({ curve, customEnabled, profilesEnabled, busy, presetChanged }: {
  curve: CurveState; customEnabled: boolean; profilesEnabled: boolean; busy: boolean;
  presetChanged: (preset: NonNullable<EnergyCurvePreset["curve"]>) => void;
}) {
  if (!customEnabled && !profilesEnabled) return null;
  return <div className="curve-controls">
    <Field label="Curve source"><select value={curve.source} disabled={busy} onChange={(event) => curve.switchSource(event.target.value as CurveSource)}>
      <option value="preset">Preset</option>
      {customEnabled && <option value="custom">Custom curve</option>}
      {profilesEnabled && <option value="profile">Saved profile</option>}
    </select></Field>
    {curve.notice && <p role="status">{curve.notice}</p>}
    {curve.source !== "preset" && <>
      <CurveEditor points={curve.points} change={curve.edit} reset={curve.reset} startPreset={(points, preset) => {
        if (curve.startPreset(points)) presetChanged(preset);
      }} disabled={busy} />
      {curve.dirty && <p role="status">Unsaved curve changes{curve.source === "profile" ? ". Save the profile or choose Custom curve to use these edits." : ""}</p>}
      {profilesEnabled && <ProfileManager curve={curve} disabled={busy} />}
    </>}
  </div>;
}
