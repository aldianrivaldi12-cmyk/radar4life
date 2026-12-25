/* Depth that answers (25 December 2026, owner: "I want a website that feels 3D too"). Every solid thing stands in one room with one light: what is high on the screen
   is seen from below, what stands left shows its right side, and it turns a little under a finger or mouse. One loop for all, only for what can be seen, and only while something moves. */
const live = new Set<HTMLElement>();
let io: IntersectionObserver | null = null, due = 0, mx = 0, my = 0, held: HTMLElement | null = null, hx = 0, hy = 0;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function paint() {
  due = 0;
  const w = innerWidth, h = innerHeight, at = [...live].map(e => { const r = e.getBoundingClientRect(); return [e, (r.left + r.width / 2) / w - 0.5, (r.top + r.height / 2) / h - 0.5] as const; }); // read everything first, then write
  for (const [e, x, y] of at) {
    const mine = e === held;
    e.style.setProperty("--ry", `${(x * 30 + mx * 9 + (mine ? hx * 34 : 0)).toFixed(1)}deg`);
    e.style.setProperty("--rx", `${(y * -30 - my * 7 - (mine ? hy * 30 : 0)).toFixed(1)}deg`);
    e.style.setProperty("--lit", `${(50 - y * 70 + (mine ? hy * 40 : 0)).toFixed(0)}%`);
  }
}
const ask = () => { due ||= requestAnimationFrame(paint); };
function start() {
  io = new IntersectionObserver(l => { for (const e of l) { const t = e.target as HTMLElement; if (e.isIntersecting) { live.add(t); t.classList.add("seen"); } else live.delete(t); } ask(); }, { rootMargin: "60px" });
  if (calm()) return;
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask, { passive: true });
  addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }
    if (held) { const r = held.getBoundingClientRect(); hx = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width - 0.5)); hy = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height - 0.5)); }
    if (held || e.pointerType === "mouse") ask();
  }, { passive: true });
  addEventListener("pointerdown", e => { held = (e.target as Element).closest?.("a,button")?.querySelector<HTMLElement>(".so") ?? null; if (held) { const r = held.getBoundingClientRect(); hx = (e.clientX - r.left) / r.width - 0.5; hy = (e.clientY - r.top) / r.height - 0.5; ask(); } }, { passive: true });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { if (held) { held = null; ask(); } }, { passive: true });
}
/** Give a thing its place in the room; returns the way out. */
export function stand(e: HTMLElement | null) { if (!e || !("IntersectionObserver" in window)) return; if (!io) start(); io!.observe(e); return () => { io!.unobserve(e); live.delete(e); }; }
