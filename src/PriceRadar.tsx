import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Pause, Play } from "lucide-react";
import { type Item, effectiveType } from "./lib";
import { cat6Of } from "./categories";
import { compassWord } from "./radar";
import { planRadar } from "./radarMap";
import { shortTitle } from "./priceTag";
import { timeLine } from "./timeLine";
import type { Light, Lights } from "./season";

const STAY = 4600;
const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const guess = () => (typeof innerWidth === "undefined" ? 360 : innerWidth >= 760 ? 430 : Math.min(innerWidth - 32, 400));

// The bezel: 120 fine marks, a longer one every 30 degrees, and the four compass points, gold for north.
export function Dial({ rings }: { rings: { mi: number; r: number }[] }) {
  return (
    <svg className="rxDial" viewBox="0 0 100 100" aria-hidden="true">
      {Array.from({ length: 120 }, (_, k) => k % 30 === 0 ? null : <line key={k} className={k % 10 === 0 ? "T" : "t"} x1="50" x2="50" y1="3.6" y2={k % 10 === 0 ? 7 : 5.2} transform={`rotate(${k * 3} 50 50)`} />)}
      {rings.map(g => <circle key={g.mi} className="g" cx="50" cy="50" r={g.r * 50} />)}
      <text className="n" x="50" y="5.6">N</text><text x="94.4" y="50">E</text><text x="50" y="94.6">S</text><text x="5.6" y="50">W</text>
    </svg>
  );
}

/** The radar itself: real prices at their true direction and distance. The beam turns to one after another and the strip below says what it is. */
/** The sky over the scope at the chosen hour: real daylight for this place, and rain or snow when the forecast says so. The rim carries the season. */
export type Scene = { light: Light; fall: "rain" | "snow" | null; lights: Lights };
export function SceneLayer({ s }: { s: Scene }) {
  return <>
    {s.light === "night" && <i className="rxStars" />}
    {s.fall && <i className={"rxFall " + s.fall} />}
    <svg className={"rxLights l-" + s.lights} viewBox="0 0 100 100" aria-hidden="true">{Array.from({ length: 24 }, (_, k) => <circle key={k} cx={50 + Math.sin(k * 15 * Math.PI / 180) * 48.1} cy={50 - Math.cos(k * 15 * Math.PI / 180) * 48.1} r={0.95} style={{ animationDelay: `${(k % 3) * 1.1}s` }} />)}</svg>
  </>;
}

export function PriceRadar({ scene, items, why, unsure, asked, lat, lng, me, now, onOpen }: { scene: Scene; items: Item[]; why: Map<number, string[]>; unsure: Set<number>; /** a question was asked: then many of one kind is the answer, not clutter */ asked: boolean; lat: number; lng: number; me: string; now: number; onOpen: (i: Item) => void }) {
  // The room for stickers is measured, not guessed: on a tablet the radar shares the row with the search.
  const disc = useRef<HTMLDivElement>(null), [size, setSize] = useState(guess);
  useLayoutEffect(() => {
    const el = disc.current; if (!el) return;
    const on = () => { const w = Math.round(el.clientWidth); if (w > 100) setSize(p => (Math.abs(p - w) > 3 ? w : p)); };
    on(); const o = new ResizeObserver(on); o.observe(el); return () => o.disconnect();
  }, []);
  const plan = useMemo(() => planRadar(items, lat, lng, size, 8, asked), [items, lat, lng, size, asked]);
  const { blips } = plan, n = blips.length;
  const first = useMemo(() => { const s = (i: Item) => (i.ogImageUrl || i.imageUrl ? 2 : 0) - (cat6Of(i) === "food" ? 3 : 0); return blips.reduce((b, x, k) => (s(x.item) > s(blips[b].item) ? k : b), 0); }, [blips]);
  const [at, setAt] = useState(first);
  const [stopped, setStopped] = useState(calm), [held, setHeld] = useState(false), [bad, setBad] = useState<number[]>([]);
  const k = n ? at % n : 0, cur = blips[k];
  // The beam always turns clockwise, like a real one.
  const turn = useRef(0);
  if (cur) { const d = (cur.deg - (turn.current % 360) + 360) % 360; if (d > 0.01 && d < 359.99) turn.current += d; }
  const paused = stopped || held || n < 2;
  useEffect(() => { if (paused) return; const t = setTimeout(() => setAt(v => (v + 1) % Math.max(1, n)), STAY); return () => clearTimeout(t); }, [paused, at, n]);
  if (!cur) return null;
  const i = cur.item, url = bad.includes(i.id) ? null : i.ogImageUrl || i.imageUrl;
  return (
    <section className={"rx scan" + (paused ? " still" : "")} aria-label="Radar: prices around you"
      onPointerEnter={e => { if (e.pointerType === "mouse") setHeld(true); }} onPointerLeave={() => setHeld(false)} onFocus={e => { if (e.target.matches(":focus-visible")) setHeld(true); }} onBlur={() => setHeld(false)}>
      <div className={"rxDisc s-" + scene.light} ref={disc}>
        <span className="rxFace" aria-hidden="true">
          <SceneLayer s={scene} />
          <span className="rxBeam" style={{ transform: `rotate(${turn.current}deg)` }} />
          <Dial rings={plan.rings} />
          <i className="rxWave" /><i className="rxSweep" />
        </span>
        {plan.rings.filter(g => !blips.some(b => Math.abs(Math.sin(2.72) * g.r - b.x) * size / 2 < b.w / 2 + 22 && Math.abs(-Math.cos(2.72) * g.r - b.y) * size / 2 < 28)).map(g => <small key={g.mi} className="rxMi" aria-hidden="true" style={{ left: `${50 + Math.sin(2.72) * g.r * 50}%`, top: `${50 - Math.cos(2.72) * g.r * 50}%` }}>{g.mi === 0.1 ? "0.1" : g.mi === 0.25 ? "¼" : g.mi === 0.5 ? "½" : g.mi} mi</small>)}
        <span className="rxMe"><i aria-hidden="true" />{me}</span>
        {blips.map((b, j) => (
          <button key={b.item.id} type="button" className={"rxTag k-" + effectiveType(b.item) + (j === k ? " on" : "") + (unsure.has(b.item.id) ? " soft" : "")} style={{ left: `${50 + b.x * 50}%`, top: `${50 + b.y * 50}%`, animationDelay: `${Math.round(b.r * 380)}ms` }}
            aria-label={`${b.item.valueLabel}: ${b.item.title}, ${b.item.distanceMiles?.toFixed(1)} miles ${compassWord(b.deg)}`} onClick={() => { setAt(j); onOpen(b.item); }}>
            <span>{b.small && <i>{b.small}</i>}{b.big}{b.after && <i>{b.after}</i>}</span>
          </button>
        ))}
        {n > 1 && <button type="button" className="rxStop" aria-label={stopped ? "Play" : "Pause"} onClick={() => setStopped(s => !s)}>{stopped ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}</button>}
      </div>
      <button type="button" className={"rxSay k-" + effectiveType(i)} onClick={() => onOpen(i)}>
        <span className="rxIn" key={i.id}>
          {url && <img src={url} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(b => [...b, i.id])} />}
          <span className="rxTxt"><b>{shortTitle(i)}</b>{shortTitle(i) === i.title && <span>{i.placeName}</span>}<span className="rxWhy"><small>{i.distanceMiles?.toFixed(1)} mi {compassWord(cur.deg)}</small>{(why.get(i.id)?.length ? why.get(i.id)! : [timeLine(i, now)]).slice(0, 2).map(w => <i key={w}>{w}</i>)}</span></span>
          <ChevronRight size={20} aria-hidden="true" />
        </span>
      </button>
    </section>
  );
}
