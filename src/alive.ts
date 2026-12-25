/* Alive (25 December 2026, owner: "make the website feel alive"). A thing moves the way the real thing moves: digits roll, a tag swings, a book opens, scissors cut.
   Once when it comes into sight, then one at a time and only while it can be seen; never all together. Transforms only, nothing for whoever asked the phone for less motion. */
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
type Frames = Keyframe[];
const move = (e: Element | null | undefined, f: Frames, ms: number, delay = 0, easing = "cubic-bezier(.3,.7,.3,1)") => { try { e?.animate(f, { duration: ms, delay, easing }); } catch { /* an old browser: the thing simply stands still */ } };
const SWING: Frames = [{ rotate: "0deg" }, { rotate: "-9deg", offset: 0.18 }, { rotate: "6deg", offset: 0.42 }, { rotate: "-3.5deg", offset: 0.64 }, { rotate: "1.6deg", offset: 0.83 }, { rotate: "0deg" }];
const unfold = (box: Element, deg: number, axis = "x") => box.querySelectorAll(".cuS .cuS").forEach((s, k) => move(s, [{ rotate: `${axis} 0deg` }, { rotate: `${axis} ${deg}deg`, offset: 0.36 }, { rotate: `${axis} 0deg` }], 1500, k * 130));

/** What each thing does. */
const DOES: Record<string, (e: Element) => void> = {
  "z-pump": e => roll(e), "z-ticket": e => { roll(e); move(e.querySelector(".soBody"), [{ translate: "0 0" }, { translate: "7px -3px", offset: 0.3 }, { translate: "-2px 0", offset: 0.6 }, { translate: "0 0" }], 900); },
  "z-tag": e => move(e.querySelector(".soBody"), SWING, 1900, 0, "ease-in-out"),
  "z-coupon": e => { const w = (e.querySelector(".tCoupon.soF") as HTMLElement | null)?.offsetWidth ?? 150; move(e.querySelector(".tCoupon.soF>svg"), [{ translate: "0 0" }, { translate: `${w - 58}px 0`, offset: 0.55 }, { translate: `${w - 58}px 0`, offset: 0.66 }, { translate: "0 0" }], 2300, 0, "ease-in-out"); },
  "z-leaf": e => move(e.querySelector(".soF strong"), [{ transform: "perspective(260px) rotateX(0deg)" }, { transform: "perspective(260px) rotateX(-88deg)", offset: 0.42 }, { transform: "perspective(260px) rotateX(16deg)", offset: 0.74 }, { transform: "perspective(260px) rotateX(0deg)" }], 1100),
  "z-bill": e => unfold(e, 42), "z-paper": e => unfold(e, -46),
  "z-book": e => move(e.querySelector(".soF"), [{ rotate: "y 0deg" }, { rotate: "y -44deg", offset: 0.4 }, { rotate: "y -44deg", offset: 0.55 }, { rotate: "y 0deg" }], 1700),
  "z-hunt": e => move(e.querySelector(".soBody"), [{ translate: "0 0", scale: "1" }, { translate: "0 -9px", scale: ".97 1.04", offset: 0.35 }, { translate: "0 0", scale: "1.06 .92", offset: 0.6 }, { translate: "0 0", scale: "1" }], 760),
  "z-sign": e => move(e.querySelector(".soBody"), SWING.map(f => ({ ...f, rotate: `${parseFloat(String(f.rotate)) * 0.6}deg` })), 2200, 0, "ease-in-out"),
  "z-free": e => move(e.querySelector(".soBody"), [{ scale: "1" }, { scale: "1.16", offset: 0.4 }, { scale: ".96", offset: 0.7 }, { scale: "1" }], 620),
};
function roll(e: Element) { e.querySelectorAll<HTMLElement>(".sxWheel>i").forEach((w, k) => { const d = Number(w.style.getPropertyValue("--d")) || 0; move(w, [{ transform: `translateY(${d > 4 ? 0 : -9}em)` }, { transform: `translateY(${-d}em)` }], 950, k * 90, "cubic-bezier(.2,.8,.2,1)"); }); }
export function act(e: Element) { if (calm()) return; for (const c of e.classList) if (DOES[c]) { DOES[c](e); return; } }

/** A bookmark that hops when something is kept: the answer to a tap. */
export const hop = (e: Element | null | undefined) => { if (!calm()) move(e, [{ scale: "1" }, { scale: ".7", offset: 0.2 }, { scale: "1.35", offset: 0.55 }, { scale: "1" }], 420); };

/** The arrow of a stop finds its direction once, like the needle of a compass. */
let needles: IntersectionObserver | null = null;
export function needle(e: SVGSVGElement | null) {
  if (!e || !("IntersectionObserver" in window) || calm()) return;
  needles ??= new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { needles!.unobserve(x.target); const t = x.target as SVGSVGElement, d = parseFloat(t.style.rotate) || 0; move(t, [{ rotate: `${d - 130}deg` }, { rotate: `${d + 26}deg`, offset: 0.45 }, { rotate: `${d - 11}deg`, offset: 0.7 }, { rotate: `${d + 4}deg`, offset: 0.87 }, { rotate: `${d}deg` }], 1500, 0, "ease-in-out"); } }, { threshold: 1 });
  needles.observe(e); return () => needles?.unobserve(e);
}

/** A shelf of things: a wave when it comes into sight, then one thing at a time, twice round, then rest until it is seen again. A finger on it stops it. */
export function wake(box: HTMLElement | null) {
  if (!box || !("IntersectionObserver" in window) || calm()) return;
  let t = 0, n = 0; const things = () => [...box.querySelectorAll(".so")];
  const stop = () => { clearInterval(t); t = 0; };
  const io = new IntersectionObserver(([x]) => {
    stop(); if (!x.isIntersecting) return;
    const l = things(); l.forEach((e, k) => setTimeout(() => act(e), 700 + k * 170)); n = 0;
    t = window.setInterval(() => { const a = things(); if (document.hidden || !a.length) return; if (n >= a.length * 2) return stop(); act(a[(n * 5 + 3) % a.length]); n++; }, 3400);
  }, { threshold: 0.35 });
  io.observe(box); box.addEventListener("pointerdown", stop, { passive: true });
  return () => { stop(); io.disconnect(); };
}
