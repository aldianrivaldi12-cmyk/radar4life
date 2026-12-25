import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MARKS } from "./marks";
import { pack } from "./pack";
import { ShopMark } from "./ShopRow";
import type { Win } from "./street";

/*
  Sale stickers on a shop window (25 December 2026, owner: "too stiff", about a street of square windows). Round, the deeper the cut the larger, laid close together.
  They hang on springs: scrolling lets them bob, a finger pushes its neighbours aside, another choice lets them roll to their new places. When nothing moves nothing runs.
*/
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const sizeOf = (w: Win, k: number, width: number) => { const u = Math.min(1.12, Math.max(0.84, width / 361)), p = w.pct ?? 0; return Math.round(u * (k === 0 ? (p ? 226 : 176) : w.pic ? 176 : p >= 70 || w.word === "At least" ? 162 : p >= 60 ? 138 : p >= 50 ? 121 : p >= 40 ? 112 : 107)); };
type Ball = { x: number; y: number; vx: number; vy: number; el: HTMLElement; m: number };

export function Stickers({ list, onOpen, chosen }: { list: Win[]; onOpen: (w: Win) => void; chosen: string | null }) {
  const box = useRef<HTMLUListElement>(null), [width, setWidth] = useState(0), balls = useRef(new Map<string, Ball>()), home = useRef(new Map<string, { x: number; y: number; r: number }>()), run = useRef(0);
  useLayoutEffect(() => { const e = box.current; if (!e) return; const f = () => setWidth(e.clientWidth); f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect(); }, []);
  const { spots, height } = useMemo(() => (width ? pack(list.map((w, k) => sizeOf(w, k, width)), width) : { spots: [], height: 0 }), [list, width]);
  const loop = useRef<() => void>(() => {});
  loop.current = () => {
    const step = () => {
      let alive = false;
      for (const [id, b] of balls.current) {
        if (!home.current.has(id)) continue;
        b.vx = (b.vx - b.x * 0.075) * 0.86; b.vy = (b.vy - b.y * 0.075) * 0.86; b.x += b.vx; b.y += b.vy;
        if (Math.abs(b.x) + Math.abs(b.y) + Math.abs(b.vx) + Math.abs(b.vy) > 0.12) { alive = true; b.el.style.transform = `translate3d(${b.x.toFixed(2)}px,${b.y.toFixed(2)}px,0)`; } else if (b.x || b.y) { b.x = b.y = b.vx = b.vy = 0; b.el.style.transform = ""; }
      }
      run.current = alive ? requestAnimationFrame(step) : 0;
    };
    if (!run.current && !calm()) run.current = requestAnimationFrame(step);
  };
  // A new choice: every sticker keeps standing where it was and rolls home from there; new ones drop in from above.
  useLayoutEffect(() => {
    const e = box.current; if (!e || !spots.length) return; const old = home.current, next = new Map<string, { x: number; y: number; r: number }>();
    [...e.children].forEach((li, k) => {
      const w = list[k], s = spots[k]; if (!w || !s) return; const el = li as HTMLElement, was = old.get(w.id), b = balls.current.get(w.id); next.set(w.id, s);
      const n: Ball = b && b.el === el ? b : { x: 0, y: 0, vx: 0, vy: 0, el, m: 0.5 + ((k * 7) % 10) / 14 };
      if (was) { n.x += was.x - s.x; n.y += was.y - s.y; } else if (!calm()) { n.y = -70 - (k % 5) * 34; n.x = ((k % 3) - 1) * 26; }
      if (calm()) n.x = n.y = 0; else el.style.transform = `translate3d(${n.x}px,${n.y}px,0)`;
      balls.current.set(w.id, n);
    });
    for (const id of balls.current.keys()) if (!next.has(id)) balls.current.delete(id);
    home.current = next; loop.current();
  }, [spots, list]);
  useEffect(() => {
    if (calm()) return; let last = scrollY;
    const roll = () => { const d = Math.max(-46, Math.min(46, scrollY - last)); last = scrollY; if (!d) return; const e = box.current?.getBoundingClientRect(); if (!e) return; for (const [id, b] of balls.current) { const s = home.current.get(id); if (!s || e.top + s.y < -220 || e.top + s.y > innerHeight + 220) continue; b.vy += d * 0.085 * b.m; b.vx += d * 0.03 * (b.m - 0.85); } loop.current(); };
    addEventListener("scroll", roll, { passive: true }); return () => { removeEventListener("scroll", roll); if (run.current) cancelAnimationFrame(run.current); run.current = 0; };
  }, []);
  const push = (cx: number, cy: number, force: number) => { const e = box.current?.getBoundingClientRect(); if (!e || calm()) return; const x = cx - e.left, y = cy - e.top; for (const [id, b] of balls.current) { const s = home.current.get(id); if (!s) continue; const dx = s.x + b.x - x, dy = s.y + b.y - y, d = Math.hypot(dx, dy) || 1, reach = s.r + 90; if (d < s.r || d > reach) continue; const f = (force * (1 - d / reach)) / d; b.vx += dx * f; b.vy += dy * f; } loop.current(); };
  return <ul className="skWall" ref={box} style={{ height: height || undefined }} onPointerDown={e => push(e.clientX, e.clientY, 26)} onPointerMove={e => { if (e.pointerType === "mouse") push(e.clientX, e.clientY, 2.4); }}>
    {list.map((w, k) => { const s = spots[k], logo = !!MARKS[w.shop]; return <li key={w.id} className={`sk${w.pic ? " pic" : logo ? " paper" : (w.pct ?? 0) >= 70 ? " deep" : " ink"}${(w.pct ?? 0) >= 60 || w.word === "At least" ? " hot" : ""}${chosen === w.id ? " on" : ""}`} style={(s ? { left: s.x - s.r, top: s.y - s.r, width: s.r * 2, height: s.r * 2, "--r": `${s.r}px` } : { visibility: "hidden" }) as CSSProperties}>
      <a href={w.url} target="_blank" rel="noopener noreferrer" onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); onOpen(w); }} aria-label={`${w.shop}: ${w.word} ${w.pct != null ? `${w.pct}% off` : w.gbp ? `${w.gbp} off` : "sale"}, ${w.line}`}>
        {w.pic && <img className="skPic" src={w.pic} alt="" loading={k < 4 ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" draggable={false} />}
        <span className="skShop"><ShopMark name={w.shop} /></span>
        <span className="skFig">{(w.word || w.proof !== "shop") && <i>{w.proof === "shop" ? w.word : w.word ? `Reported ${w.word.toLowerCase()}` : "Reported"}</i>}<span><b data-len={w.pct == null ? "m" : undefined}>{w.pct ?? w.gbp ?? "Sale"}</b>{w.pct != null && <em>%</em>}</span></span>
      </a></li>; })}
  </ul>;
}
