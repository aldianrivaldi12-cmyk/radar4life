import { useId } from "react";
import { type Moment, type SkyHour, clockText, dayText, isWet, momentText, skyAt, skyText } from "./engine";

/** Turn the radar to another hour. The bars show how much can be used at each hour, so the good moments are visible before you get there. */
export function TimeDial({ ms, counts, step, sky, onStep }: { ms: Moment[]; counts: number[] | null; step: number; sky: SkyHour[] | null; onStep: (k: number) => void }) {
  const id = useId(), m = ms[step] ?? ms[0], top = Math.max(1, ...(counts ?? [])), w = skyText(skyAt(sky, m.at));
  const days = [...new Map(ms.map((x, k) => [x.day, k] as const).reverse()).entries()].sort((a, b) => a[0] - b[0]); // first hour of each day
  const noon = (day: number) => { const k = ms.findIndex(x => x.day === day && !x.now && Number(clockText(x.at).slice(0, 2)) >= 11); return day === 0 ? 0 : k; };
  return (
    <div className="td">
      <div className="tdTop">
        <label htmlFor={id}><b>{momentText(m)}</b>{w && <span>{w}</span>}</label>
        {step > 0 && <button type="button" onClick={() => onStep(0)}>Back to now</button>}
      </div>
      <div className="tdTrack">
        <span className="tdBars" aria-hidden="true">{ms.map((x, k) => <i key={x.at} className={(k === step ? "on" : "") + (isWet(skyAt(sky, x.at)) ? " wet" : "")} style={{ height: `${counts ? 10 + Math.round((counts[k] / top) * 90) : 10}%` }} />)}</span>
        <input id={id} type="range" min={0} max={ms.length - 1} step={1} value={step} aria-valuetext={`${momentText(m)}${counts ? `, ${counts[step]} to use` : ""}${w ? `, ${w}` : ""}`} onChange={e => onStep(Number(e.target.value))} />
      </div>
      <div className="tdDays">{days.filter(([d]) => d > 0 || (days[1]?.[1] ?? 99) / ms.length > 0.12).map(([d, k]) => <button key={d} type="button" aria-pressed={m.day === d} style={{ left: `calc(10px + (100% - 26px) * ${(k / (ms.length - 1)).toFixed(4)})` }} onClick={() => onStep(Math.max(0, noon(d)))}>{d === 0 ? "Now" : d === 1 ? "Tomorrow" : dayText(ms[k]).slice(0, 3)}</button>)}</div>
    </div>
  );
}
