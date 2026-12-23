import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronRight, X } from "lucide-react";
import { Go } from "./Go";
import { type Item, navigate } from "./lib";
import { forSome, priceTag, shortTitle } from "./priceTag";
import { isShelf } from "./engine";
import type { Light, Vibe } from "./season";
import "./street.css";

/*
  What this website is, shown instead of told: a street where the good prices are on the buildings.
  The buildings are our own drawing; the prices on them are real offers for the visitor's place, and a building without one simply stands there.
  It plays the three steps once (say where, see what is on, go) and then rests. A tap on a step shows that step.
*/
type Kind = "shop" | "museum" | "cinema" | "cafe" | "pool" | "park";
const WANT: Record<Kind, { re: RegExp; online?: boolean; free?: boolean }> = {
  shop: { re: /./, online: true }, museum: { re: /museum|galler|castle|abbey|cathedral|palace/i, free: true }, cinema: { re: /cinema|odeon|vue|cineworld|showcase|everyman|picturehouse|\bfilm|movies?/i },
  cafe: { re: /kids eat|kids meal|coffee|breakfast|lunch|pizza|caf[eé]/i }, pool: { re: /swim|gym|badminton|yoga|fitness|soft play/i }, park: { re: /^(?!.*(museum|galler|polo|tennis)).*(garden|walk|park\b|nature|trail|outdoor)/i, free: true },
};
/** One real offer per building: the nearest that suits everybody, never the same one twice. */
export function streetPicks(local: Item[], online: Item[]): Partial<Record<Kind, Item>> {
  const out: Partial<Record<Kind, Item>> = {}, used = new Set<number>(), places = new Set<string>();
  for (const k of Object.keys(WANT) as Kind[]) {
    const w = WANT[k], pool = w.online ? online : [...local].sort((a, b) => (a.distanceMiles ?? 99) - (b.distanceMiles ?? 99));
    const ok = (i: Item) => !used.has(i.id) && !places.has(i.placeName) && !isShelf(i) && !forSome(i) && w.re.test(`${i.title} ${i.placeName}`) && !!priceTag(i.valueLabel, i.title) && (!w.free || /^free\b/i.test(i.valueLabel)) && !/cocktail|wine|beer|18\+|volunteer/i.test(i.title);
    const i = pool.find(ok) ?? (k === "cinema" ? online.find(ok) : undefined); if (i) { out[k] = i; used.add(i.id); places.add(i.placeName); }
  }
  return out;
}
const bulbs = (x0: number, x1: number, y: number, n: number) => Array.from({ length: n }, (_, k) => <circle key={k} className="b" cx={x0 + ((x1 - x0) * k) / (n - 1)} cy={y} r="1.6" style={{ animationDelay: `${(k % 3) * 0.4}s` }} />);
// Every building stands on y = 0 and is about 96 wide.
const ART: Record<Kind | "home", ReactNode> = {
  home: <><path className="w1" d="M-34 0V-46H34V0Z" /><path className="r1" d="M-42-44 0-78 42-44Z" /><path className="d1" d="M-9 0V-26H9V0Z" /><rect className="g" x="-28" y="-36" width="14" height="14" rx="1.5" /><rect className="g" x="14" y="-36" width="14" height="14" rx="1.5" /><path className="r2" d="M20-62V-78H29V-55Z" /></>,
  shop: <><path className="w2" d="M-46 0V-92H46V0Z" /><path className="w3" d="M-50-92H50V-99H-50Z" />{[-30, 0, 30].map(x => <rect key={x} className="g" x={x - 8} y="-86" width="16" height="17" rx="1.5" />)}<path className="g big" d="M-40-6V-44H12V-6Z" /><path className="d1" d="M19 0V-44H40V0Z" />{[0, 1, 2, 3, 4, 5].map(k => <path key={k} className={k % 2 ? "a2" : "a1"} d={`M${-48 + k * 16}-62H${-32 + k * 16}V-50A8 8 0 0 1 ${-48 + k * 16}-50Z`} />)}<path className="bag" d="M-30-8V-26H-14V-8ZM-27-26A5 6 0 0 1-17-26" /><path className="bag two" d="M-8-8V-20H4V-8ZM-5.500-20A3.500 4.500 0 0 1 1.500-20" /></>,
  museum: <><path className="w4" d="M-50 0V-8H50V0ZM-44-8V-58H44V-8ZM-52-58H52V-66H-52Z" /><path className="w4" d="M-52-66 0-96 52-66Z" /><circle className="gold" cx="0" cy="-77" r="6" />{[-34, -17, 17, 34].map(x => <path key={x} className="col" d={`M${x - 4.500}-8V-56H${x + 4.500}V-8Z`} />)}<path className="d1" d="M-9-8V-42A9 9 0 0 1 9-42V-8Z" /></>,
  cinema: <><path className="k1" d="M-48 0V-100H48V0Z" /><path className="k2" d="M-54-34H54V-56H-54Z" /><path className="g big" d="M-40-6V-28H-14V-6ZM14-6V-28H40V-6Z" /><path className="d1" d="M-10 0V-28H10V0Z" />{bulbs(-50, 50, -34, 13)}{bulbs(-50, 50, -56, 13)}<path className="star" d="M0-92 4-83 13-79 4-75 0-66-4-75-13-79-4-83Z" /><path className="line" d="M-42-45H42" /></>,
  cafe: <><path className="w1" d="M-42 0V-58H42V0Z" /><path className="r3" d="M-48-56-36-78H36L48-56Z" /><path className="g big" d="M-34-6V-36H8V-6Z" /><path className="d1" d="M15 0V-36H34V0Z" /><path className="aw" d="M-40-40H14L18-28H-44Z" /><path className="cup" d="M-22-12V-22H-8V-12A3 3 0 0 1-11-9H-19A3 3 0 0 1-22-12ZM-8-20H-5A3 3 0 0 1-5-14H-8" /><path className="steam" d="M-18-25Q-20-28-18-31M-12-25Q-14-28-12-31" /></>,
  pool: <><path className="w5" d="M-52 0V-48Q0-74 52-48V0Z" /><path className="g big" d="M-44-6V-34H44V-6Z" /><path className="wave" d="M-40-14Q-32-20-24-14T-8-14 8-14 24-14 40-14" /><path className="wave" d="M-40-22Q-32-28-24-22T-8-22 8-22 24-22 40-22" /><circle className="gold" cx="0" cy="-48" r="5" /></>,
  park: <><path className="tr" d="M-31 0-29-30H-25L-23 0ZM13 0 15-24H19L21 0Z" /><circle className="l1" cx="-27" cy="-50" r="24" /><circle className="l2" cx="-41" cy="-38" r="15" /><circle className="l1" cx="17" cy="-40" r="19" /><circle className="l2" cx="30" cy="-31" r="12" /><path className="bench" d="M-10-9H8V-12H-10ZM-10-15H8V-18H-10ZM-7 0V-9M5 0V-9" /></>,
};
const TALL: Record<Kind | "home", number> = { home: 80, shop: 100, museum: 97, cinema: 101, cafe: 79, pool: 63, park: 75 };
const KINDS: Kind[] = ["shop", "museum", "cinema", "pool", "park", "cafe"], CELL = 122;
const STEPS: [string, string][] = [["Say where you are", "A postcode or a city is enough."], ["See what is on", "Free things, money off and codes, with the real price on them."], ["Go, or copy the code", "Every card says where it is and when we checked it."]];
const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Street({ local, online, light, vibe, place, onOpen, onClose }: { local: Item[]; online: Item[]; light: Light; vibe: Vibe; place: string; onOpen: (i: Item) => void; onClose?: () => void }) {
  const box = useRef<HTMLDivElement>(null), [n, setN] = useState(4), [step, setStep] = useState(() => (calm() ? 2 : -1)), auto = useRef(!calm());
  useEffect(() => { const el = box.current; if (!el) return; const on = () => setN(el.clientWidth < 330 ? 3 : el.clientWidth < 520 ? 4 : el.clientWidth < 700 ? 5 : el.clientWidth < 860 ? 6 : 7); on(); const o = new ResizeObserver(on); o.observe(el); return () => o.disconnect(); }, []);
  // Plays once, when it is really on the screen.
  useEffect(() => {
    if (step >= 2 || !auto.current) return;
    if (step >= 0) { const t = setTimeout(() => { if (auto.current) setStep(s => s + 1); }, step === 0 ? 2200 : 3400); return () => clearTimeout(t); }
    const el = box.current; if (!el) return; const o = new IntersectionObserver(e => { if (e[0].isIntersecting) { o.disconnect(); setStep(0); } }, { threshold: 0.5 }); o.observe(el); return () => o.disconnect();
  }, [step]);
  const picks = useMemo(() => streetPicks(local, online), [local, online]), row: (Kind | "home")[] = useMemo(() => ["home" as const, ...KINDS.filter(k => picks[k]), ...KINDS.filter(k => !picks[k])].slice(0, n), [picks, n]), W = n * CELL, H = 172, G = 146;
  const goal = Math.max(1, row.findIndex(k => k === "museum" && picks.museum) > 0 ? row.indexOf("museum") : row.findIndex(k => k !== "home" && picks[k as Kind])), at = (k: number) => k * CELL + CELL / 2, over = (k: Kind | "home") => `${((H - G + TALL[k] + 9) / H) * 100}%`;
  return (
    <section className={"sr s-" + light + " v-" + vibe} aria-labelledby="srT">
      <div className="srText">
        <h2 id="srT">Your town, with the good prices showing</h2>
        <p>One radar for what is free, reduced or has a code, near you and online.<span> Free to use, no account.</span></p>
        <ul>{["Free to use", "No account", "Nobody pays to be first"].map(t => <li key={t}><Check size={16} strokeWidth={3} aria-hidden="true" />{t}</li>)}</ul>
        <Go to="/how-it-works" go={navigate} className="srGo">Show me how it works<ChevronRight size={18} aria-hidden="true" /></Go>
      </div>
      {onClose && <button type="button" className="srX" aria-label="Hide this" onClick={onClose}><X size={18} aria-hidden="true" /></button>}
      <div className={`srScene p${step}`} ref={box} style={{ ["--cw" as string]: `${100 / n}%` }}><div className="srStage">
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <defs><linearGradient id="srB" x1="0" x2="1"><stop offset="0" stopColor="#1aa377" stopOpacity=".5" /><stop offset="1" stopColor="#1aa377" stopOpacity="0" /></linearGradient></defs>
          <path className="hill" d={`M0 ${G}V${G - 44}Q${W * 0.18} ${G - 84} ${W * 0.4} ${G - 50}T${W * 0.78} ${G - 58}T${W} ${G - 40}V${G}Z`} />
          <g className="beam" style={{ transformOrigin: `${at(0)}px ${G - 40}px` }}><path fill="url(#srB)" d={`M${at(0)} ${G - 40}L${W + 260} ${G - 190}V${G + 60}Z`} /></g>
          <path className="road" d={`M0 ${G}H${W}V${H}H0Z`} /><path className="dash" d={`M8 ${G + 14}H${W}`} />
          {row.map((k, j) => <g key={k} className={`bd b-${k}` + (step >= 1 || j === 0 ? " lit" : "") + (step === 2 && j === goal ? " goal" : "")} style={{ transitionDelay: step === 1 ? `${j * 0.28}s` : "0s" }} transform={`translate(${at(j)} ${G})`}>{ART[k]}</g>)}
          {["christmas", "newyear"].includes(vibe) && row.slice(0, -1).map((k, j) => <g key={k} className="str"><path d={`M${at(j) + 30} ${G - 66}Q${at(j) + CELL / 2} ${G - 44} ${at(j + 1) - 30} ${G - 66}`} />{[0.2, 0.4, 0.6, 0.8].map(t => <circle key={t} className={"b c" + Math.round(t * 5) % 3} cx={at(j) + 30 + (CELL - 60) * t} cy={G - 66 + 44 * t * (1 - t)} r="2.4" />)}</g>)}
          <g className="me" style={{ ["--to" as string]: `${at(goal) - at(0) - 24}px`, ["--from" as string]: "0px" }}><g transform={`translate(${at(0) + 24} ${G + 8})`}><path className="leg a" d="M-2-9 -5 0" /><path className="leg z" d="M2-9 5 0" /><path className="coat" d="M-6-8Q-6-22 0-22T6-8Z" /><path className="scarf" d="M-4-21H4V-18H-4Z" /><circle className="face" cx="0" cy="-26" r="5" /></g></g>
        </svg>
        <span className="srPin" style={{ left: `${(at(0) / W) * 100}%`, bottom: over("home") }}><i aria-hidden="true" /><b>{place}</b></span>
        {row.map((k, j) => { const i = k === "home" ? undefined : picks[k as Kind], t = i && priceTag(i.valueLabel, i.title); return i && t ? (
          <button key={k} type="button" className={"srTag t-" + (t.big === "Free" ? "free" : "off") + (j === goal ? " goal" : "")} style={{ left: `${(at(j) / W) * 100}%`, bottom: over(k), transitionDelay: step === 1 ? `${0.25 + j * 0.28}s` : "0s" }} tabIndex={step >= 1 ? 0 : -1} aria-label={`${i.valueLabel}: ${shortTitle(i)}, ${i.placeName}`} onClick={() => onOpen(i)}><b>{t.pre && <em>{t.pre} </em>}{t.big}{t.post && t.post.length < 7 && <em> {t.post}</em>}</b><small>{t.post.length >= 7 ? t.post : i.placeName.split(",")[0]}</small></button>) : null; })}
      </div></div>
      <ol className="srSteps">{STEPS.map(([a, b], k) => <li key={a}><button type="button" aria-label={`${a}. ${b}`} className={(k === step ? "on" : "") + (k < step ? " did" : "")} aria-pressed={k === step} onClick={() => { auto.current = false; setStep(k); }}><i>{k + 1}</i><span><b>{a}</b><small>{b}</small></span></button></li>)}</ol>
      <p className="srSay" aria-hidden="true">{STEPS[Math.max(0, step)][1]}</p>
    </section>
  );
}
