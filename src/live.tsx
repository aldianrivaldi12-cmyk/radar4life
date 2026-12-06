import { useEffect, useRef, useState } from "react";

// One shared 1-second clock for every live countdown on the page, so 40 cards do not run 40 timers.
const subs = new Set<(n: number) => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(f: (n: number) => void) {
  subs.add(f);
  if (!timer) timer = setInterval(() => { const n = Math.floor(Date.now() / 1000); subs.forEach(s => s(n)); }, 1000);
  return () => { subs.delete(f); if (!subs.size && timer) { clearInterval(timer); timer = undefined; } };
}

const pad = (n: number) => String(n).padStart(2, "0");
// Ticks every second in the last 24 hours ("Ends in 2:14:05"); longer offers keep the calm "3d 4h left".
export function LiveLeft({ end, now }: { end: number; now: number }) {
  const [t, setT] = useState(now);
  const close = end - now < 86400;
  useEffect(() => (close ? subscribe(setT) : undefined), [close]);
  const s = end - Math.max(t, now);
  if (s <= 0) return <span className="live ended">Ended</span>;
  if (s >= 86400) { const h = Math.floor(s / 3600); return <span className="live">{Math.floor(h / 24)}d {h % 24}h left</span>; }
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return <span className={"live tick" + (s < 3600 ? " hot" : "")} aria-label={`Ends in ${h} hours ${m} minutes`}><i aria-hidden="true" />Ends in {h > 0 ? `${h}:${pad(m)}` : m}:{pad(sec)}</span>;
}

// Digits roll into place once, like a forecourt price board. Respects reduced motion.
export function RollNum({ value, digits = 1 }: { value: number; digits?: number }) {
  const [v, setV] = useState(value);
  const done = useRef(false);
  useEffect(() => {
    if (done.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(value); return; }
    done.current = true;
    const t0 = performance.now(), dur = 900; let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      setV(p < 1 ? value * (0.6 + 0.4 * (1 - Math.pow(1 - p, 3))) + (Math.random() - .5) * (1 - p) * 8 : value);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{v.toFixed(digits)}</>;
}
