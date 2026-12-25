import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, Baby, CalendarHeart, Dumbbell, Fuel, HandCoins, HeartHandshake, Landmark, Layers, type LucideIcon, Map as MapIcon, PiggyBank, ShoppingBag, Tag, Utensils } from "lucide-react";
import { Go } from "./Go";
import { type Item, isPastDated, navigate } from "./lib";
import { forSome, priceTag } from "./priceTag";
import { isShelf } from "./engine";
import { HeadPic } from "./HeadPic";
import { type ChapterId, headsOf } from "./heads";
import "./tour.css";

/*
  The guide in four chapters, in the style of an ad (owner, 23 Dec 2026): a real person or thing in front of one giant moving word, the facts on a panel below.
  The four pictures and their grounds change every Monday by themselves (src/heads.ts).
  Every word moves in its own way: numbers roll, letters run, letters pop, letters climb; then a wave keeps going through them while the guide is on screen.
  The chapters turn once by themselves, then the last one stays; a tap always wins. People are models from Unsplash: never a name or a quote.
*/
type Chip = [LucideIcon, string, string?];
type Tagged = [string, string];
/** A word in "roll" is a strip of figures that turns to its last one. */
type Word = string | { roll: string[] };
export const CHAPTERS: { id: ChapterId; tab: string; title: string; move: "roll" | "run" | "pop" | "climb"; big: Word[]; two: Word[]; says: string; size: number; chips: Chip[]; steps?: string[]; tags: Tagged[] }[] = [
  { id: "inside", tab: "Inside", title: "What’s inside", move: "roll", big: [{ roll: ["1", "4", "7", "9", "12"] }, "WAYS"], two: ["TO", "PAY", "LESS"], says: "12 ways to pay less", size: 30, chips: [[Landmark, "Days out", "/radar?cat=places"], [Tag, "Offers", "/online"], [Utensils, "Kids’ meals", "/kids"], [Dumbbell, "Swims", "/radar?cat=sessions"], [Fuel, "Petrol", "/fuel"], [PiggyBank, "Bills", "/savings"]], tags: [["Free", "museum"], ["£1", "swim"]] },
  { id: "for", tab: "What for", title: "What it’s for", move: "run", big: ["GO", "OUT"], two: ["AND", "PAY", { roll: ["£20", "£9", "£3", "£0"] }], says: "Go out and pay £0", size: 33.5, chips: [[CalendarHeart, "A £0 day out", "/free-day"], [ShoppingBag, "Cheaper shops", "/online"], [Baby, "Kids’ fun", "/radar?tag=family"], [HandCoins, "Smaller bills", "/savings"]], tags: [["£0", "day out"], ["Free", "walk"]] },
  { id: "why", tab: "Why", title: "Why you’ll like it", move: "pop", big: ["IT’S", "FREE"], two: ["NO", "ACCOUNT", "NEEDED"], says: "It’s free, no account needed", size: 28.5, chips: [[Layers, "One place"], [BadgeCheck, "Checked, dated"], [MapIcon, "All of the UK"], [HeartHandshake, "Fair order"]], tags: [["Checked", "with a date"], ["UK", "wide"]] },
  { id: "how", tab: "How", title: "How to use it", move: "climb", big: ["3", "STEPS"], two: ["AND", "YOU’RE", "OFF"], says: "3 steps and you’re off", size: 31, chips: [], steps: ["Say where you are", "Tap a price", "Go, and pay less"], tags: [["Free", "near you"]] },
];
export const STAY = 5200;
const at = (i: number, more?: CSSProperties) => ({ "--i": i, ...more }) as CSSProperties;

/** One real price near the visitor for each of two kinds, such as "Free museum" or "£2.80 swim"; the plain examples stand there until one is known. */
export function nearby(items: Item[], now: number): Tagged[] {
  const out: Tagged[] = [];
  for (const i of [...items].sort((a, b) => (a.distanceMiles ?? 99) - (b.distanceMiles ?? 99))) {
    if (i.online || i.distanceMiles == null || i.distanceMiles > 10 || isPastDated(i, now) || isShelf(i) || forSome(i)) continue;
    const t = priceTag(i.valueLabel, i.title), word = /\b(museum|gallery|swim|yoga|garden|castle|walk)/i.exec(`${i.title} ${i.placeName}`)?.[1]?.toLowerCase();
    if (t && word && /^(free|£\d+(\.\d\d)?)$/i.test(t.big) && !out.some(o => o[1] === word || (o[0] === t.big && t.big !== "Free"))) out.push([t.big, word]);
    if (out.length === 2) break;
  }
  return out;
}

export function Letters({ words, from = 0 }: { words: Word[]; from?: number }) {
  let n = from;
  return <>{words.map((w, k) => typeof w === "string"
    ? <span key={k} className="gqW">{[...w].map((c, j) => <span key={j} className="gqL" style={at(n++)}><i>{c}</i></span>)}</span>
    : <span key={k} className="gqW gqRoll" style={at(n++, { "--n": w.roll.length - 1 } as CSSProperties)}><b>{[...w.roll].sort((a, b) => b.length - a.length)[0]}</b><span>{w.roll.map(x => <i key={x}>{x}</i>)}</span></span>)}</>;
}

export function Tour({ items, level = 2 }: { items: Item[]; level?: 1 | 2 }) {
  const root = useRef<HTMLDivElement>(null), [ch, setCh] = useState(0), [last, setLast] = useState(-1), [self, setSelf] = useState(true), [seen, setSeen] = useState(false), c = CHAPTERS[ch];
  const calm = useMemo(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const week = useMemo(() => headsOf(new Date()), []);
  const near = useMemo(() => nearby(items, Math.floor(Date.now() / 1000)), [items]), tags = c.id === "inside" && near.length === 2 ? near : c.tags;
  const auto = self && seen && !calm, turn = (k: number) => { setLast(ch); setCh(k); };
  useEffect(() => { const e = root.current; if (!e) return; const o = new IntersectionObserver(x => setSeen(x[0].isIntersecting), { threshold: 0.3 }); o.observe(e); return () => o.disconnect(); }, []);
  // The chapters turn once; the last one stays until a tap.
  useEffect(() => { if (!auto) return; const t = window.setTimeout(() => { if (ch < CHAPTERS.length - 1) { setLast(ch); setCh(ch + 1); } else setSelf(false); }, STAY); return () => clearTimeout(t); }, [auto, ch]);
  // The other three pictures are fetched once the guide is on screen, so a new chapter never opens empty.
  useEffect(() => { if (seen) for (const x of CHAPTERS.slice(1)) new Image().src = week.pics[x.id].src; }, [seen, week]);

  const H = level === 1 ? "h1" : "h2";
  return (
    <div className={"gq" + (seen ? "" : " gqStop")} ref={root}>
      <H className="srOnly">The Radar4Life guide</H>
      <p className="srOnly" role="status">{c.title}: {c.says}</p>
      <div className="gqTop" style={{ background: week.grounds[CHAPTERS[last]?.id ?? c.id] }}>
        <div key={c.id} className={`gqStage c-${c.id} m-${c.move}${last < 0 ? " first" : ""}`} style={{ background: week.grounds[c.id] }}>
          <svg className="gqRing" viewBox="-200 -200 400 400" aria-hidden="true"><g fill="none" stroke="#0b1626" strokeOpacity=".11" strokeWidth="1.5"><circle r="80" /><circle r="132" /><circle r="184" /></g><path d="M0 0V-184A184 184 0 0 1 130-130Z" fill="#fff" fillOpacity=".34" /></svg>
          <span className="gqName">{c.title}</span>
          <p className="gqBig" aria-hidden="true" style={{ "--s": c.size } as CSSProperties}><Letters words={c.big} /></p>
          <HeadPic head={week.pics[c.id]} />
          {tags.map(([a, b], k) => <span key={k} className={"gqTag t" + k} aria-hidden="true"><b>{a}</b>{b}</span>)}
        </div>
      </div>
      <div className="gqPanel">
        <div key={c.id} className="gqFacts">
          <p className={`gqTwo m-${c.move} w-${c.id}`} aria-hidden="true"><Letters words={c.two} /></p>
          {c.steps ? <ol>{c.steps.map((s, k) => <li key={s} style={at(k)}><em>{k + 1}</em>{s}</li>)}</ol>
            : <ul className={"n" + c.chips.length}>{c.chips.map(([Icon, t, to], k) => <li key={t} style={at(k)}>{to ? <Go to={to} go={navigate}><Icon size={19} aria-hidden="true" />{t}</Go> : <span><Icon size={19} aria-hidden="true" />{t}</span>}</li>)}</ul>}
        </div>
        <div className="gqNav" role="group" aria-label="Chapters">{CHAPTERS.map((x, k) => <button key={x.id} type="button" aria-pressed={k === ch} className={k < ch ? "past" : k === ch ? (auto ? "run" : "past") : ""} onClick={() => { setSelf(false); if (k !== ch) turn(k); }}><i aria-hidden="true" />{x.tab}</button>)}</div>
      </div>
    </div>
  );
}
