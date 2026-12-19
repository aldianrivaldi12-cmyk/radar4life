import type { Radar } from "./radar";
import { milesText } from "./radar";

const C = 60, R = 46;
const ringLabel = (m: number) => (m === 0.25 ? "¼" : m === 0.5 ? "½" : String(m)) + " mi";
const SHORT: Record<string, string> = { north: "N", "north-east": "NE", east: "E", "south-east": "SE", south: "S", "south-west": "SW", west: "W", "north-west": "NW" };
const TICKS = Array.from({ length: 24 }, (_, i) => i * 15);
const pt = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return [C + r * Math.sin(a), C - r * Math.cos(a)] as const; };

// Mini radar: four rings, a tick every 15 degrees, N/E/S/W (ring size is in the numbers beside it), you in the centre, the place as a dot in its direction with a faint beam, north at the top.
// The text beside it gives the same facts as numbers (walk, distance, direction in degrees, ring size). Drawn here, no map tiles, no network.
export function FeedRadar({ radar }: { radar: Radar }) {
  const a = (radar.bearing * Math.PI) / 180;
  const d = radar.frac * R;
  const x = C + d * Math.sin(a), y = C - d * Math.cos(a);
  const [b1x, b1y] = pt(radar.bearing - 18, R), [b2x, b2y] = pt(radar.bearing + 18, R);
  return (
    <div className="fdRadar" role="group" aria-label={radar.label}>
      <svg viewBox="0 0 120 120" width="112" height="112" aria-hidden="true" focusable="false">
        <path className="rg beam" d={`M${C} ${C} L${b1x.toFixed(2)} ${b1y.toFixed(2)} A${R} ${R} 0 0 1 ${b2x.toFixed(2)} ${b2y.toFixed(2)} Z`} />
        {[0.25, 0.5, 0.75].map(f => <circle key={f} className={"rg ring" + (f === 0.5 ? " mid" : "")} cx={C} cy={C} r={R * f} />)}
        <circle className="rg out" cx={C} cy={C} r={R} />
        {TICKS.map(t => {
          if (t % 90 === 0) return null; // the axes mark N, E, S and W
          const [x1, y1] = pt(t, R), [x2, y2] = pt(t, R + (t % 45 === 0 ? 3.5 : 2));
          return <line key={t} className="rg tick" x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
        <line className="rg ax" x1={C} y1={C - R} x2={C} y2={C + R} />
        <line className="rg ax" x1={C - R} y1={C} x2={C + R} y2={C} />
        <line className="rg way" x1={C} y1={C} x2={x} y2={y} />
        <circle className="rg you" cx={C} cy={C} r="3" />
        <circle className="rg pin halo" cx={x} cy={y} r="8" />
        <circle className="rg pin" cx={x} cy={y} r="4.4" />
        <text className="rg n" x={C} y="9" textAnchor="middle">N</text>
        <text className="rg n" x={C + R + 8} y={C + 3} textAnchor="middle">E</text>
        <text className="rg n" x={C} y={C + R + 12} textAnchor="middle">S</text>
        <text className="rg n" x={C - R - 8} y={C + 3} textAnchor="middle">W</text>
      </svg>
      <div className="fdRadarTxt">
        <b>{radar.walkText}</b>
        <dl className="fdRadarStats">
          <div><dt>Distance</dt><dd>{milesText(radar.miles)}</dd></div>
          <div><dt>Direction</dt><dd>{SHORT[radar.dirText] ?? radar.dirText} · {Math.round(radar.bearing)}°</dd></div>
          <div><dt>Outer ring</dt><dd>{ringLabel(radar.scaleMiles)}</dd></div>
        </dl>
        <small>{radar.dirText[0].toUpperCase() + radar.dirText.slice(1)} of you · straight line at an easy pace · estimate</small>
      </div>
    </div>
  );
}
