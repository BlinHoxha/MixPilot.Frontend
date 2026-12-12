import { useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { addCurvePoint, curveRound, keyboardCurvePoint, moveCurvePoint, pointsFromPreset, removeCurvePoint } from "@mixpilot/shared";
import type { CurvePoint } from "@mixpilot/shared";
import type { EnergyCurvePreset } from "@mixpilot/api-client";
import { useSession } from "../../../core/session";
import { Failure, Field } from "../../../components/ui";
import { readPoints } from "./useCurveSource";

function CurveNumberInput({ value, change, ...attributes }: {
  value: number; change: (value: number) => void; "aria-label": string;
  step: string; min: number | string; max: number | string; readOnly?: boolean;
}) {
  // Keep the draft separate from the rounded/clamped model until editing commits.
  const [draft, setDraft] = useState<string | null>(null);
  const apply = (text: string) => {
    if (text.trim() !== "" && Number.isFinite(Number(text))) change(Number(text));
  };
  const commit = (text: string) => { if (draft !== null) apply(text); setDraft(null); };
  return <input {...attributes} type="number" value={draft ?? String(value)}
    onChange={(event) => { setDraft(event.target.value); apply(event.target.value); }}
    onBlur={(event) => commit(event.currentTarget.value)}
    onKeyDown={(event) => {
      if (event.key === "Enter") { event.preventDefault(); commit(event.currentTarget.value); }
    }} />;
}

export function CurveEditor({ points, change, reset, startPreset, disabled = false }: {
  points: CurvePoint[]; change: (points: CurvePoint[]) => void; reset: () => void;
  startPreset: (points: CurvePoint[], curve: NonNullable<EnergyCurvePreset["curve"]>) => void; disabled?: boolean;
}) {
  const { api, identity } = useSession();
  const presets = useQuery({ queryKey: [identity, "energy-presets"], queryFn: ({ signal }) => api.energyCurvePresets(signal) });
  const [preset, setPreset] = useState("gradualBuild");
  const svg = useRef<SVGSVGElement>(null);
  const handles = useRef<(SVGCircleElement | null)[]>([]);
  const drag = useRef<{ index: number; pointer: number } | undefined>(undefined);
  const coordinates = (event: PointerEvent<SVGElement>) => {
    const rect = svg.current!.getBoundingClientRect();
    return { at: ((event.clientX - rect.left) * 600 / rect.width - 20) / 560,
      energy: 10 - ((event.clientY - rect.top) * 240 / rect.height - 20) * 9 / 200 };
  };
  const keyboard = (event: KeyboardEvent<SVGCircleElement>, index: number) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Delete", "Backspace", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home" || event.key === "End") {
      handles.current[event.key === "Home" ? 0 : points.length - 1]?.focus(); return;
    }
    const next = keyboardCurvePoint(points, index, event.key, event.shiftKey);
    change(next);
    if (next.length < points.length) handles.current[Math.min(index, next.length - 1)]?.focus();
  };
  const selectedPreset = presets.data?.find((value) => value.curve === preset);
  return <section className="curve-editor" aria-label="Energy curve editor">
    <h2>Shape your energy journey</h2>
    <p className="muted caption" id="curve-help">Drag points, or use arrows (5% position / 1 energy). Shift: 1% / 0.1 energy. Delete removes interior points. Home and End focus endpoints. Tap the line to add a point.</p>
    <fieldset disabled={disabled}>
      <div className="curve-toolbar">
        <Field label="Starting preset"><select value={preset} onChange={(event) => setPreset(event.target.value)}>
          {(presets.data ?? []).map((value) => <option key={value.curve} value={value.curve}>{value.label}</option>)}
        </select></Field>
        <button type="button" disabled={!selectedPreset} onClick={() => {
          if (selectedPreset?.curve) startPreset(pointsFromPreset({ points: readPoints(selectedPreset.points) }), selectedPreset.curve);
        }}>Start from preset</button>
        <button type="button" onClick={reset}>Reset curve</button>
        <button type="button" disabled={points.length >= 12} onClick={() => change(addCurvePoint(points))}>Add point</button>
      </div>
      {presets.isPending && <p role="status">Loading presets…</p>}
      <Failure error={presets.error} retry={() => void presets.refetch()} />
      {selectedPreset?.exact === false && <p>Wave points approximate the preset as a line between 12 samples.</p>}
      <svg ref={svg} className="curve-plot" viewBox="0 0 600 240" role="group" aria-label="Editable energy curve" aria-describedby="curve-help"
        onPointerMove={(event) => {
          if (disabled || drag.current?.pointer !== event.pointerId) return;
          const value = coordinates(event);
          change(moveCurvePoint(points, drag.current.index, value.at, value.energy));
        }}
        onPointerUp={(event) => {
          if (drag.current?.pointer === event.pointerId) {
            drag.current = undefined;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
          }
        }} onPointerCancel={() => { drag.current = undefined; }} onLostPointerCapture={() => { drag.current = undefined; }}>
        {[1, 5, 10].map((value) => <g key={value} aria-hidden="true"><line x1="20" x2="580" y1={20 + (10 - value) * 200 / 9} y2={20 + (10 - value) * 200 / 9} stroke="#334155" /><text x="0" y={25 + (10 - value) * 200 / 9}>{value}</text></g>)}
        <polyline points={points.map((point) => `${20 + point.at * 560},${20 + (10 - point.energy) * 200 / 9}`).join(" ")}
          fill="none" stroke="#9663ff" strokeWidth="4" />
        <polyline data-testid="curve-add-line" points={points.map((point) => `${20 + point.at * 560},${20 + (10 - point.energy) * 200 / 9}`).join(" ")}
          fill="none" stroke="transparent" strokeWidth="24" onPointerDown={(event) => {
            if (disabled || !event.isPrimary || event.button !== 0) return;
            event.preventDefault(); const value = coordinates(event); change(addCurvePoint(points, value.at, value.energy));
          }} />
        {points.map((point, index) => <circle key={index} ref={(element) => { handles.current[index] = element; }}
          cx={20 + point.at * 560} cy={20 + (10 - point.energy) * 200 / 9} r="13" fill="#c8acff" stroke="transparent" strokeWidth="44" vectorEffect="non-scaling-stroke"
          role="slider" tabIndex={disabled ? -1 : 0} aria-disabled={disabled} aria-label={`Point ${index + 1}`}
          aria-valuemin={1} aria-valuemax={10} aria-valuenow={point.energy}
          aria-valuetext={`Point ${index + 1}: position ${curveRound(point.at * 100)}%, energy ${point.energy}`}
          onKeyDown={(event) => { if (!disabled) keyboard(event, index); }} onPointerDown={(event) => {
            if (disabled || !event.isPrimary || event.button !== 0) return;
            event.preventDefault(); event.currentTarget.focus();
            drag.current = { index, pointer: event.pointerId }; svg.current!.setPointerCapture(event.pointerId);
          }} />)}
      </svg>
      <table className="curve-table"><caption>Exact energy points ({points.length} of 12)</caption>
        <thead><tr><th>Point</th><th>Position %</th><th>Energy</th><th>Action</th></tr></thead>
        <tbody>{points.map((point, index) => <tr key={index}><th scope="row">{index + 1}</th>
          <td><CurveNumberInput aria-label={`Point ${index + 1} position %`} step="1" min={index === 0 ? 0 : (points[index - 1]!.at * 100 + 1)}
            max={index === points.length - 1 ? 100 : (points[index + 1]!.at * 100 - 1)} readOnly={index === 0 || index === points.length - 1}
            value={curveRound(point.at * 100)} change={(value) => change(moveCurvePoint(points, index, value / 100, point.energy))} /></td>
          <td><CurveNumberInput aria-label={`Point ${index + 1} energy`} step="0.01" min="1" max="10" value={point.energy}
            change={(value) => change(moveCurvePoint(points, index, point.at, value))} /></td>
          <td><button type="button" aria-label={`Remove point ${index + 1}`} disabled={points.length <= 2 || index === 0 || index === points.length - 1}
            onClick={() => change(removeCurvePoint(points, index))}>Remove</button></td></tr>)}</tbody>
      </table>
    </fieldset>
  </section>;
}
