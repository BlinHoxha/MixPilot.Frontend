import { useRef } from "react";
import type { FocusEvent, KeyboardEvent } from "react";

export const analysisTabs = [
  { key: "preview", label: "Set preview" },
  { key: "energy", label: "Energy flow" },
  { key: "bpm", label: "BPM analysis" },
  { key: "key", label: "Key analysis" },
] as const;
export type AnalysisTab = (typeof analysisTabs)[number]["key"];

/**
 * The set analysis tab list, following the tabs pattern used by Insights: one tab stop, Left, Right, Home and End move and
 * select, and the caller renders the one labelled panel. The strip scrolls sideways on narrow screens.
 */
export function AnalysisTabs({ tab, select, idBase }: { tab: AnalysisTab; select: (next: AnalysisTab) => void; idBase: string }) {
  const refs = useRef<Partial<Record<AnalysisTab, HTMLButtonElement | null>>>({});
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const order = analysisTabs.map((item) => item.key);
    const index = order.indexOf(tab);
    const next = event.key === "ArrowRight" ? order[(index + 1) % order.length]
      : event.key === "ArrowLeft" ? order[(index + order.length - 1) % order.length]
      : event.key === "Home" ? order[0] : event.key === "End" ? order[order.length - 1] : undefined;
    if (!next) return;
    event.preventDefault();
    select(next);
    refs.current[next]?.focus();
  };
  // Browsers leave a partly visible control where it is when it takes focus. Only keyboard focus scrolls it in: moving the strip
  // on a mouse press or a tap would take the tab away from the pointer before the click lands.
  const reveal = (event: FocusEvent<HTMLButtonElement>) => {
    if (event.currentTarget.matches(":focus-visible")) event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  return (
    <div className="tabs" role="tablist" aria-label="Set analysis">
      {analysisTabs.map((item) => (
        <button key={item.key} type="button" id={`${idBase}-${item.key}`} role="tab" aria-selected={tab === item.key}
          aria-controls={`${idBase}-panel`} tabIndex={tab === item.key ? 0 : -1}
          ref={(element) => { refs.current[item.key] = element; }}
          onClick={() => select(item.key)} onKeyDown={keyDown} onFocus={reveal}>
          {item.label}
        </button>
      ))}
    </div>
  );
}
