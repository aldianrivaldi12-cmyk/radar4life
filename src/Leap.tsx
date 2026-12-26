import { ArrowRight, X } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Go } from "./Go";
import { whoIn } from "./leapPics";
import { navigate } from "./lib";
import "./leap.css";

const L = (to: string, t: string) => <Go key={to} to={to} go={navigate}>{t}</Go>;
/** The guide for whoever comes in for the first time. Every chapter finishes the word "go" that stands above it. */
const PARTS: { id: string; tab: string; ends: string; body: ReactNode }[] = [
  { id: "what", tab: "What it is", ends: "somewhere free.", body: <p>Radar4Life shows what is free or cheap near you, anywhere in the UK.</p> },
  { id: "inside", tab: "What’s inside", ends: "for what you like.", body: <p className="lpLinks">{L("/radar?cat=places", "Days out")}{L("/kids", "Kids’ meals")}{L("/online", "Shop offers")}{L("/fuel", "Petrol")}{L("/radar?cat=sessions", "Swims")}{L("/savings", "Bills")}</p> },
  { id: "why", tab: "Why", ends: "without a worry.", body: <p>It costs nothing and needs no account. Every offer shows where it comes from and when we checked it.</p> },
  { id: "how", tab: "How", ends: "in three steps.", body: <ol><li>Say where you are</li><li>Tap a price</li><li>Go, and pay less</li></ol> },
];
const STAY = 6000;
/** Height of each raised line for a width of 1080 (scripts/words3d/soft.py). */
const LINE: Record<string, number> = { what: 161, inside: 182, why: 187, how: 203 };

/** The header of Home, style A (chosen by the owner, 25 December 2026, 22:40): "go", and somebody leaps through the "o", which is our radar ring.
 *  It is the guide as well (23:09, "was the header not the guide for people who come in for the first time?"): what it is, what is inside, why, how. Never take that job away from it.
 *  The letters are real 3D (Blender, scripts/words3d): the ring stands once behind her and once, its lower half, in front of her. */
export function Leap({ onClose }: { onClose: () => void }) {
  const root = useRef<HTMLElement>(null), [seen, setSeen] = useState(false), [at, setAt] = useState(0), [self, setSelf] = useState(true);
  const calm = useMemo(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches, []), auto = self && seen && !calm;
  useEffect(() => { const e = root.current; if (!e || !("IntersectionObserver" in window)) return; const o = new IntersectionObserver(x => setSeen(x[0].isIntersecting), { threshold: 0.3 }); o.observe(e); return () => o.disconnect(); }, []);
  const pics = useMemo(() => { const now = new Date(); return PARTS.map(p => whoIn(p.id, now)); }, []);
  // The chapters turn once, then the last one rests; a tap or a finger on the words always wins.
  useEffect(() => { if (!auto) return; const t = window.setTimeout(() => { if (at < PARTS.length - 1) setAt(at + 1); else setSelf(false); }, STAY); return () => clearTimeout(t); }, [auto, at]);
  return (
    <section className={"lpHead" + (seen ? "" : " lpRest")} ref={root} aria-label="Guide">
      <span className="lpSky" aria-hidden="true" />
      <div className="lpStage" aria-hidden="true">
        <img className="lpG" src="/leap/g.webp" alt="" width={1180} height={1000} decoding="async" fetchPriority="high" />
        <span className="lpO"><i /><i /><img src="/leap/ring.webp" alt="" width={1000} height={1000} decoding="async" fetchPriority="high" /></span>
        {pics.map((p, k) => (k === at || (seen && k === at + 1)) && <span key={p.src} className={`lpShe w-${p.way}${k === at ? " on" : ""}`} style={{ width: `${p.at[0]}%`, left: `${p.at[1]}%`, top: `${p.at[2]}%` }}><img src={`/leap/${p.src}.webp`} alt="" width={p.w} height={p.h} decoding="async" fetchPriority={k === 0 ? "high" : "auto"} /></span>)}
        <span className="lpO lpFront" style={pics[at].low ? { clipPath: `inset(${pics[at].low}% 0 0 0)` } : undefined}><img src="/leap/ring-front.webp" alt="" width={1000} height={1000} decoding="async" /></span>
      </div>
      <div className="lpTxt">
        <div className="lpParts" onPointerDown={() => setSelf(false)}>{PARTS.map((p, k) => <div key={p.id} className={"lpPart" + (k === at ? " on" : "")} inert={k !== at}><h2><span className="srOnly">Go </span><span className="srOnly">{p.ends}</span><img className="lpWord" src={`/leap/w-${p.id}.webp`} alt="" width={1080} height={LINE[p.id]} decoding="async" fetchPriority={k === 0 ? "high" : "auto"} /></h2>{p.body}</div>)}</div>
        <div className="lpTabs" role="group" aria-label="The guide">{PARTS.map((p, k) => <button key={p.id} type="button" aria-pressed={k === at} className={k < at ? "past" : k === at ? (auto ? "run" : "past") : ""} onClick={() => { setSelf(false); setAt(k); }}><i aria-hidden="true" />{p.tab}</button>)}</div>
        <div className="lpDo"><Go to="/radar" go={navigate} className="lpGo">Find it near me<ArrowRight size={18} aria-hidden="true" /></Go><Go to="/how-it-works" go={navigate} className="lpHow">Full guide</Go></div>
      </div>
      <button type="button" className="lpX" aria-label="Hide the guide" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </section>
  );
}
