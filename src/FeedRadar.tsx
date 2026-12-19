import type { Radar } from "./radar";
import { milesText } from "./radar";

const C = 50, R = 42;
const ringLabel = (m: number) => (m === 0.25 ? "¼" : m === 0.5 ? "½" : String(m)) + " mi";

// Mini radar: rings, you in the centre, the place as a dot in its direction, north at the top. Drawn here, no map tiles, no network.
export function FeedRadar({ radar }: { radar: Radar }) {
  const a = (radar.bearing * Math.PI) / 180;
  const d = radar.frac * R;
  const x = C + d * Math.sin(a), y = C - d * Math.cos(a);
  return (
    <div className="fdRadar" role="group" aria-label={radar.label}>
      <svg viewBox="0 0 100 100" width="92" height="92" aria-hidden="true" focusable="false">
        <circle className="rg out" cx={C} cy={C} r={R} />
        <circle className="rg mid" cx={C} cy={C} r={R / 2} />
        <line className="rg ax" x1={C} y1={C - R - 3} x2={C} y2={C + R + 3} />
        <line className="rg ax" x1={C - R - 3} y1={C} x2={C + R + 3} y2={C} />
        <line className="rg way" x1={C} y1={C} x2={x} y2={y} />
        <circle className="rg you" cx={C} cy={C} r="3.2" />
        <circle className="rg pin halo" cx={x} cy={y} r="8" />
        <circle className="rg pin" cx={x} cy={y} r="4.6" />
        <text className="rg n" x={C} y="7.5" textAnchor="middle">N</text>
      </svg>
      <div className="fdRadarTxt">
        <b>{radar.walkText}</b>
        <span>{milesText(radar.miles)} {radar.dirText} of you</span>
        <small>Outer ring {ringLabel(radar.scaleMiles)} · estimate</small>
      </div>
    </div>
  );
}
