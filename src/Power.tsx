import { ArrowRight, X } from "lucide-react";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { Go } from "./Go";
import { type ChapterId } from "./heads";
import { type Item, navigate } from "./lib";
import { scenesOf } from "./scenes";
import { CHAPTERS, Letters, nearby, STAY } from "./Tour";
import "./power.css";

/** The header of Home: a blockbuster without a frame. The four chapters of the guide, the giant word stands behind the hero, everything comes at you once, then it keeps breathing.
 *  Scenes and colours change every Monday (src/scenes.ts). The guide page keeps its own look (src/Tour.tsx). */
export function Power({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const root = useRef<HTMLElement>(null), [ch, setCh] = useState(0), [last, setLast] = useState(-1), [self, setSelf] = useState(true), [seen, setSeen] = useState(false), c = CHAPTERS[ch];
  const calm = useMemo(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches, []), week = useMemo(() => scenesOf(new Date()), []);
  const near = useMemo(() => nearby(items, Math.floor(Date.now() / 1000)), [items]), tags = c.id === "inside" && near.length === 2 ? near : c.tags;
  const auto = self && seen && !calm, turn = (k: number) => { setLast(ch); setCh(k); }, s = week.pics[c.id], src = (id: ChapterId, x: "b" | "f") => `/hero/${week.pics[id].id}-${x}.webp`;
  useEffect(() => { const e = root.current; if (!e) return; const o = new IntersectionObserver(x => setSeen(x[0].isIntersecting), { threshold: 0.3 }); o.observe(e); return () => o.disconnect(); }, []);
  // The chapters turn once; the last one stays until a tap.
  useEffect(() => { if (!auto) return; const t = window.setTimeout(() => { if (ch < CHAPTERS.length - 1) { setLast(ch); setCh(ch + 1); } else setSelf(false); }, STAY); return () => clearTimeout(t); }, [auto, ch]);
  // Only the next scene is fetched, a moment before it is needed.
  useEffect(() => { if (!seen || calm) return; const n = CHAPTERS[ch + 1]; if (!n) return; const t = window.setTimeout(() => { new Image().src = src(n.id, "b"); new Image().src = src(n.id, "f"); }, 1200); return () => clearTimeout(t); }, [seen, ch, week]);
  const place = { "--z": s.z ?? 124, "--y": s.y ?? -16, "--x": s.x ?? 0, ...(s.t && { "--t": s.t }) } as CSSProperties;
  return (
    <section className={"pwr" + (seen ? "" : " pwrStop")} ref={root} aria-label="Guide" style={{ "--c": week.inks[c.id], "--was": week.inks[CHAPTERS[last]?.id ?? c.id] } as CSSProperties}>
      <h2 className="srOnly">The Radar4Life guide</h2>
      <p className="srOnly" role="status">{c.title}: {c.says}</p>
      <span className="pwrSky" aria-hidden="true"><i key={c.id} /><span key={"b" + c.id} className="pwrLight" style={place}><img className="pwrB" src={src(c.id, "b")} alt="" width={843} height={843} decoding="async" fetchPriority="high" /></span></span>
      <div key={c.id} className={`pwrStage m-${c.move}`} aria-hidden="true" style={place}>
        <p className="pwrBig" style={{ "--s": c.size } as CSSProperties}><Letters words={c.big} /></p>
        <span className="pwrF"><img src={src(c.id, "f")} alt="" width={843} height={843} decoding="async" fetchPriority="high" /></span>
        <i className="pwrWave" />
        {tags.map(([a, b], k) => <span key={k} className={"pwrTag t" + k}><b>{a}</b>{b}</span>)}
        <p className={`pwrTwo m-${c.move} w-${c.id}`}><Letters words={c.two} /></p>
      </div>
      <div className="pwrFoot">
        <div key={c.id} className="pwrFacts">
          {c.steps ? <ol>{c.steps.map((x, k) => <li key={x} style={{ "--i": k } as CSSProperties}><em>{k + 1}</em>{x}</li>)}</ol>
            : <ul className={"n" + c.chips.length}>{c.chips.map(([Icon, t, to], k) => <li key={t} style={{ "--i": k } as CSSProperties}>{to ? <Go to={to} go={navigate}><Icon size={18} aria-hidden="true" />{t}</Go> : <span><Icon size={18} aria-hidden="true" />{t}</span>}</li>)}</ul>}
        </div>
        <div className="pwrNav" role="group" aria-label="Chapters">{CHAPTERS.map((x, k) => <button key={x.id} type="button" aria-pressed={k === ch} className={k < ch ? "past" : k === ch ? (auto ? "run" : "past") : ""} onClick={() => { setSelf(false); if (k !== ch) turn(k); }}><i aria-hidden="true" />{x.tab}</button>)}</div>
        <Go to="/how-it-works" go={navigate} className="pwrMore">Read the full guide<ArrowRight size={17} aria-hidden="true" /></Go>
      </div>
      <button type="button" className="pwrX" aria-label="Hide the guide" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </section>
  );
}
