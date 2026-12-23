import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, Baby, CalendarHeart, Dumbbell, Fuel, HandCoins, HeartHandshake, Landmark, type LucideIcon, Map as MapIcon, MapPin, PiggyBank, ShoppingBag, Tag, UserX, Utensils } from "lucide-react";
import { Go } from "./Go";
import { type Item, isPastDated, navigate } from "./lib";
import { forSome, priceTag } from "./priceTag";
import { isShelf } from "./engine";
import type { Shape, Spot, makeBlocks } from "./blocks";
import "./tour.css";

/*
  The guide in four chapters (owner, 23 Dec 2026: what is inside, what it is for, what is good about it, how to use it).
  The same blocks take the shape of each chapter. The chapters turn once by themselves, then rest; a tap always wins.
*/
type Chip = [LucideIcon, string, string?];
export const CHAPTERS: { id: string; tab: string; title: string; shape: Shape; alt: string; chips: Chip[] }[] = [
  { id: "inside", tab: "Inside", title: "What’s inside", shape: "map", alt: "The UK, built from blocks: the higher, the more there is to find", chips: [[Landmark, "Days out", "/radar?cat=places"], [Tag, "Shop offers", "/online"], [Utensils, "Kids’ meals", "/kids"], [Dumbbell, "Swims, classes", "/radar?cat=sessions"], [Fuel, "Petrol", "/fuel"], [PiggyBank, "Money help", "/savings"]] },
  { id: "for", tab: "What for", title: "What it’s for", shape: "pound", alt: "Zero pounds, built from blocks", chips: [[CalendarHeart, "A day out for £0", "/free-day"], [ShoppingBag, "Cheaper shopping", "/online"], [Baby, "Something for the kids", "/radar?tag=family"], [HandCoins, "Smaller bills", "/savings"]] },
  { id: "why", tab: "Why", title: "Why you’ll like it", shape: "tick", alt: "A tick, built from blocks", chips: [[UserX, "Free, no account"], [BadgeCheck, "Checked, with the date"], [MapIcon, "All over the UK"], [HeartHandshake, "Nobody pays to be first"]] },
  { id: "how", tab: "How", title: "How to use it", shape: "near", alt: "The area around you, built from blocks: the higher, the more there is", chips: [[MapPin, "Say where you are"], [Tag, "Tap a price"], [HandCoins, "Go, and pay less"]] },
];
const STAY = 5600;
type Near = Spot & { big: string; word: string };
const rad = Math.PI / 180;
/** The finds within ten miles as points east and north of the visitor, and real prices to write on them. */
function nearby(items: Item[], lat: number, lng: number, now: number): { spots: Spot[]; says: Near[] } {
  const spots: Spot[] = [], says: Near[] = [];
  for (const i of [...items].sort((a, b) => (a.distanceMiles ?? 99) - (b.distanceMiles ?? 99))) {
    if (i.online || i.distanceMiles == null || i.distanceMiles > 9 || isPastDated(i, now)) continue;
    const s = { east: (i.lng - lng) * 69.1 * Math.cos(lat * rad), north: (i.lat - lat) * 69.1 }; spots.push(s);
    const t = priceTag(i.valueLabel, i.title), c = Math.round(s.east / 2), n = Math.round(s.north / 2);
    if (says.length > 11 || !t || t.big.length > 6 || isShelf(i) || forSome(i) || /cocktail|wine|beer|18\+/i.test(i.title) || Math.hypot(c, n) < 1.5 || Math.hypot(c, n) > 4.2) continue;
    if (says.some(o => Math.round(o.east / 2) === c && Math.round(o.north / 2) === n)) continue;
    const word = /\b(museum|gallery|swim|yoga|garden|castle|run|walk|library)/i.exec(`${i.title} ${i.placeName}`)?.[1]?.toLowerCase() ?? ""; says.push({ ...s, big: t.big, word });
  }
  const seen = new Set<string>(), first = says.filter(x => !seen.has(x.big + x.word) && seen.add(x.big + x.word)); return { spots, says: [...first, ...says.filter(x => !first.includes(x))] };
}

export function Tour({ items, lat, lng, level = 2 }: { items: Item[]; lat: number; lng: number; level?: 1 | 2 }) {
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), box = useRef<ReturnType<typeof makeBlocks> | null>(null), loop = useRef(0), marks = useRef<HTMLDivElement>(null);
  const [ch, setCh] = useState(0), [self, setSelf] = useState(true), [seen, setSeen] = useState(false), [ready, setReady] = useState(false), c = CHAPTERS[ch], shape = c.shape;
  const calm = useMemo(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const near = useMemo(() => nearby(items, lat, lng, Math.floor(Date.now() / 1000)), [items, lat, lng]), spots = useRef(near); useEffect(() => { spots.current = near; }, [near]);
  const auto = self && seen && !calm, autoRef = useRef(auto); useEffect(() => { autoRef.current = auto; }, [auto]);

  useEffect(() => { const e = stage.current; if (!e) return; const o = new IntersectionObserver(x => setSeen(x[0].isIntersecting), { threshold: 0.35 }); o.observe(e); return () => o.disconnect(); }, []);
  // The chapters turn once; the last one stays until a tap or until the visitor scrolls on.
  useEffect(() => { if (!auto) return; const t = window.setTimeout(() => { if (ch < CHAPTERS.length - 1) setCh(ch + 1); else setSelf(false); }, STAY); return () => clearTimeout(t); }, [auto, ch]);

  // "You" stands first; a price that would touch a label already standing, or the edge, is left out. At most three prices.
  const place = useCallback(() => {
    const b = box.current, m = marks.current, st = stage.current; if (!b || !m || !st) return; const put: { l: number; r: number; t: number; b: number }[] = [], moving = b.busy(performance.now());
    for (const e of m.children as unknown as HTMLElement[]) {
      const p = b.at({ east: Number(e.dataset.e), north: Number(e.dataset.n) }), tag = e.firstElementChild as HTMLElement, w = tag.offsetWidth / 2 + 5; let ok = false;
      if (p) { const q = { l: p.x - w, r: p.x + w, t: p.y - 48, b: p.y + 3 }; ok = q.l > 2 && q.r < st.clientWidth - 2 && q.t > -14 && put.length < 4 && !put.some(o => q.l < o.r && q.r > o.l && q.t < o.b && q.b > o.t); if (ok) { put.push(q); e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; } }
      e.classList.toggle("trOn", ok && !moving);
    }
  }, []);
  const run = useCallback(() => {
    if (loop.current) return;
    const step = (t: number) => { const b = box.current; loop.current = 0; if (!b) return; b.draw(t, calm ? 0 : Math.sin(t / 2600) * 0.05); place(); if (b.busy(t - 80) || autoRef.current) loop.current = requestAnimationFrame(step); };
    loop.current = requestAnimationFrame(step);
  }, [calm, place]);
  useEffect(() => { if (auto) run(); }, [auto, run]);

  // The 3D part comes only when the guide is on screen. Without it (old phone, less motion, no connection) the still pictures do the work.
  useEffect(() => {
    if (!seen || calm || box.current) return; let off = false;
    void import("./blocks").then(({ makeBlocks }) => {
      const el = canvas.current, st = stage.current; if (off || !el || !st) return;
      try { const b = makeBlocks(el), size = () => { b.size(st.clientWidth, st.clientHeight, Math.min(2, window.devicePixelRatio || 1)); }; size(); box.current = b; setReady(true); } catch { box.current = null; }
    }).catch(() => { /* the still stays */ });
    return () => { off = true; };
  }, [seen, calm]);
  useEffect(() => { const b = box.current, st = stage.current; if (!ready || !b || !st) return; const o = new ResizeObserver(() => { if (st.clientWidth) { b.size(st.clientWidth, st.clientHeight, Math.min(2, window.devicePixelRatio || 1)); run(); } }); o.observe(st); return () => o.disconnect(); }, [ready, run]);
  useEffect(() => { const b = box.current; if (!ready || !b) return; b.go(shape, performance.now(), spots.current.spots); run(); }, [ready, shape, run]);
  useEffect(() => { const b = box.current; if (ready && b && shape === "near") { b.go("near", performance.now(), near.spots); run(); } }, [near]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { cancelAnimationFrame(loop.current); loop.current = 0; box.current?.end(); box.current = null; }, []);

  const H = level === 1 ? "h1" : "h2";
  return (
    <div className="tr">
      <H className="trName">The Radar4Life guide</H>
      <p className="trT" key={c.id} role="status">{c.title}</p>
      <div className="trStage" ref={stage} role="img" aria-label={c.alt}>
        {!ready && <img key={shape} src={`/guide/${shape}.webp`} alt="" width="720" height="560" />}
        <canvas ref={canvas} aria-hidden="true" className={ready ? "" : "off"} />
        {ready && shape === "near" && <div className="trMarks" ref={marks} aria-hidden="true"><i data-e="0" data-n="0"><b className="trYou">You</b></i>{near.says.map((x, k) => <i key={k} data-e={x.east} data-n={x.north}><b>{x.big}{x.word && <small>{x.word}</small>}</b></i>)}</div>}
      </div>
      <ul className={"trChips n" + c.chips.length} key={c.id + "c"}>{c.chips.map(([Icon, t, to], k) => <li key={t}>{to ? <Go to={to} go={navigate}><Icon size={21} aria-hidden="true" /><span>{t}</span></Go> : <div>{c.id === "how" ? <em>{k + 1}</em> : <Icon size={21} aria-hidden="true" />}<span>{t}</span></div>}</li>)}</ul>
      <div className="trNav" role="group" aria-label="Chapters">{CHAPTERS.map((x, k) => <button key={x.id} type="button" aria-pressed={k === ch} className={k < ch ? "past" : k === ch ? (auto ? "run" : "past") : ""} onClick={() => { setSelf(false); setCh(k); }}><i aria-hidden="true" />{x.tab}</button>)}</div>
    </div>
  );
}
