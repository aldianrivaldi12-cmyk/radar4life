/* Whatever keeps moving for ever rests while nobody can see it (24 December 2026: of 42 endless animations on Home, 27 ran below the screen and kept the phone busy). The look does not change. */
export function restOutOfSight() {
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver(l => { for (const e of l) (e.target as HTMLElement).style.animationPlayState = e.isIntersecting ? "" : "paused"; }, { rootMargin: "120px" });
  const seen = new WeakSet<Element>();
  document.addEventListener("animationstart", e => {
    const t = e.target as Element, a = e as AnimationEvent;
    if (a.pseudoElement || seen.has(t) || !getComputedStyle(t).animationIterationCount.includes("infinite")) return;
    seen.add(t); io.observe(t);
  }, true);
}
