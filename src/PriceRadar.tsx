import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Navigation, Pause, Play, RotateCw } from "lucide-react";
import { type Item, effectiveType, trackOut } from "./lib";
import { compassWord } from "./radar";
import { echoes, planRadar } from "./radarMap";
import { shortTitle } from "./priceTag";
import { timeLine } from "./timeLine";
import type { Light, Vibe } from "./season";

const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** One turn of the arm. Slow enough to read a price, quick enough to see at once that it runs. */
const TURN = 5200;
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

/** The radar itself: real prices at their true direction and distance. The beam points at one answer; the card says what, where and until when, and takes you there. */
/** The sky over the scope at the chosen hour: real daylight for this place, and rain or snow when the forecast says so. The rim carries the season. */
export type Scene = { light: Light; fall: "rain" | "snow" | null; lights: Vibe };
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
  const base = useMemo(() => planRadar(items, lat, lng, size, 8, asked), [items, lat, lng, size, asked]);
  // The radar rests on its best answer and stays there: a choice that changes by itself is no help. "Another" walks down the whole list,
  // also past the prices that had no room: then the radar is drawn again around that one.
  const list = useMemo(() => items.filter(i => base.blips.some(b => b.item === i) || planRadar([i], lat, lng, size, 1, true).blips.length > 0).slice(0, 12), [items, base, lat, lng, size]);
  const [place, setPlace] = useState(0);
  const n = list.length, want = n ? list[place % n] : undefined;
  const plan = useMemo(() => (!want || base.blips.some(b => b.item === want) ? base : planRadar(items, lat, lng, size, 8, asked, want)), [base, want, items, lat, lng, size, asked]);
  const { blips } = plan;
  const [stopped, setStopped] = useState(calm), [bad, setBad] = useState<number[]>([]);
  const k = Math.max(0, blips.findIndex(b => b.item === want)), cur = blips[k];
  // Everything else the radar sees nearby, as small lights at their true place: they glow up when the arm passes, like on a real scope.
  const dots = useMemo(() => echoes(items, blips, lat, lng, plan.reach, size), [items, blips, lat, lng, plan.reach, size]);
  // The arm turns for as long as the radar is in sight. Arm, prices and lights hang on one clock (startTime), so a price answers exactly when the arm is over it.
  useEffect(() => {
    const el = disc.current; if (!el || stopped || !el.animate || !("IntersectionObserver" in window)) return;
    let on: Animation[] = [];
    const add = (e: Element | null, f: Keyframe[], deg: number) => { if (!e) return; const a = e.animate(f, { duration: TURN, iterations: Infinity }); a.startTime = (deg / 360 - 1) * TURN; on.push(a); };
    const rest = () => { on.forEach(a => a.cancel()); on = []; };
    const run = () => {
      if (on.length) return;
      add(el.querySelector(".rxArm"), [{ opacity: 1, transform: "rotate(0deg)" }, { opacity: 1, transform: "rotate(360deg)" }], 0);
      el.querySelectorAll<HTMLElement>("[data-deg]").forEach(e => {
        const deg = Number(e.dataset.deg);
        if (e.classList.contains("rxEcho")) return add(e, [{ opacity: 1, scale: "1.9" }, { opacity: 0.75, scale: "1.15", offset: 0.12 }, { opacity: 0.22, scale: "1", offset: 0.7 }, { opacity: 0.22, scale: "1" }], deg);
        add(e.querySelector("span"), [{ scale: "1", easing: "ease-out" }, { scale: "1.1", offset: 0.035, easing: "ease-in-out" }, { scale: "1", offset: 0.13 }, { scale: "1" }], deg);
        add(e.querySelector(".rxPing"), [{ opacity: 0.95, scale: "1", easing: "ease-out" }, { opacity: 0, scale: "1.32 1.75", offset: 0.24 }, { opacity: 0, scale: "1.32 1.75" }], deg);
      });
    };
    const io = new IntersectionObserver(([x]) => (x.isIntersecting ? run() : rest()), { threshold: 0.15 }); io.observe(el);
    return () => { io.disconnect(); rest(); };
  }, [stopped, blips, dots]);
  // The beam always turns clockwise, like a real one.
  const turn = useRef(0);
  if (cur) { const d = (cur.deg - (turn.current % 360) + 360) % 360; if (d > 0.01 && d < 359.99) turn.current += d; }
  if (!cur) return null;
  const i = cur.item, url = bad.includes(i.id) ? null : i.ogImageUrl || i.imageUrl;
  return (
    <section className={"rx scan" + (stopped ? " still" : "")} aria-label="Radar: prices around you">
      <div className={"rxDisc s-" + scene.light} ref={disc}>
        <span className="rxFace" aria-hidden="true">
          <SceneLayer s={scene} />
          <span className="rxBeam" style={{ transform: `rotate(${turn.current}deg)` }} />
          <Dial rings={plan.rings} />
          <i className="rxWave" /><i className="rxArm" />
          {dots.map(d => <i key={d.id} className="rxEcho" data-deg={d.deg.toFixed(1)} style={{ left: `${50 + d.x * 50}%`, top: `${50 + d.y * 50}%` }} />)}
        </span>
        {plan.rings.filter(g => !blips.some(b => Math.abs(Math.sin(2.72) * g.r - b.x) * size / 2 < b.w / 2 + 22 && Math.abs(-Math.cos(2.72) * g.r - b.y) * size / 2 < 28)).map(g => <small key={g.mi} className="rxMi" aria-hidden="true" style={{ left: `${50 + Math.sin(2.72) * g.r * 50}%`, top: `${50 - Math.cos(2.72) * g.r * 50}%` }}>{g.mi === 0.1 ? "0.1" : g.mi === 0.25 ? "¼" : g.mi === 0.5 ? "½" : g.mi} mi</small>)}
        <span className="rxMe"><i aria-hidden="true" />{me}</span>
        {blips.map((b, j) => (
          <button key={b.item.id} type="button" data-deg={b.deg.toFixed(1)} className={"rxTag k-" + effectiveType(b.item) + (j === k ? " on" : "") + (unsure.has(b.item.id) ? " soft" : "")} style={{ left: `${50 + b.x * 50}%`, top: `${50 + b.y * 50}%`, animationDelay: `${Math.round(b.r * 380)}ms` }}
            aria-label={`${b.item.valueLabel}: ${b.item.title}, ${b.item.distanceMiles?.toFixed(1)} miles ${compassWord(b.deg)}`} aria-pressed={j === k} onClick={() => { const p = list.indexOf(b.item); if (p >= 0) setPlace(p); }}>
            <em className="rxPing" aria-hidden="true" /><span>{b.small && <i>{b.small}</i>}{b.big}{b.after && <i>{b.after}</i>}</span>
          </button>
        ))}
        {<button type="button" className="rxStop" aria-label={stopped ? "Start the movement" : "Stop the movement"} onClick={() => setStopped(s => !s)}>{stopped ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}</button>}
      </div>
      <div className={"rxSay k-" + effectiveType(i)}>
        <button type="button" className="rxIn" key={i.id} onClick={() => onOpen(i)}>
          {url && <img src={url} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(b => [...b, i.id])} />}
          <span className="rxTxt"><b>{shortTitle(i)}</b>{shortTitle(i) === i.title && <span>{i.placeName}</span>}
            <span className="rxWhy">{(why.get(i.id)?.length ? why.get(i.id)! : [timeLine(i, now)]).slice(0, 2).map(w => <i key={w} className={/^Check/.test(w) ? "ask" : ""}>{w}</i>)}<small>{i.distanceMiles?.toFixed(1)} mi {compassWord(cur.deg)}</small></span></span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
        <div className="rxDo">
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`} target="_blank" rel="noopener noreferrer" onClick={() => trackOut("radar-go")}><Navigation size={17} aria-hidden="true" />Take me there</a>
          {n > 1 && <button type="button" onClick={() => setPlace(p => (p + 1) % n)}><RotateCw size={17} aria-hidden="true" />Another <small>{(place % n) + 1} of {n}</small></button>}
        </div>
      </div>
    </section>
  );
}
