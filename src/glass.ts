/* The floating glass (25 December 2026, owner: "what about the glassy iPhone style"). Apple's rule: glass is for what floats above the page, never for the page itself.
   One thing here is alive: the lens in the bottom bar. It slides to the tab that is open, stretches on the way, and light follows the finger. */
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Put the lens on the open tab. The bar itself is the only thing measured. */
export function lens(nav: HTMLElement | null) {
  const on = nav?.querySelector<HTMLElement>(".navbtn.on"), l = nav?.querySelector<HTMLElement>(".glLens"); if (!nav || !on || !l || !on.offsetWidth) return;
  const x = on.offsetLeft, w = on.offsetWidth, was = l.dataset.x === undefined ? null : Number(l.dataset.x);
  l.dataset.x = String(x); l.style.width = `${w}px`; l.style.height = `${on.offsetHeight}px`; l.style.top = `${on.offsetTop}px`; l.style.transform = `translateX(${x}px)`; l.style.opacity = "1";
  if (was === null || was === x || calm() || !l.animate) return;
  const far = Math.min(1.5, 1 + Math.abs(x - was) / 420), over = (x - was) * 0.045;
  l.animate([{ transform: `translateX(${was}px) scale(1)` }, { transform: `translateX(${was + (x - was) * 0.5}px) scale(${far},.9)`, offset: 0.38 }, { transform: `translateX(${x + over}px) scale(.97,1.04)`, offset: 0.7 }, { transform: `translateX(${x}px) scale(1)` }], { duration: 640, easing: "cubic-bezier(.3,.7,.3,1)" });
}

/** The bar gives way while you read on and comes back when you turn round; the top edge fades only when something is under it. */
export function float(nav: HTMLElement | null) {
  if (!nav) return;
  const root = document.documentElement; let y = scrollY, turn = scrollY, due = 0;
  const read = () => { due = 0; const n = Math.max(0, scrollY); if ((n > y) !== (y > turn)) turn = y; y = n;
    root.classList.toggle("glUnder", n > 6);
    if (n - turn > 60 && n > 240) root.classList.add("glSmall"); else if (turn - n > 24 || n < 120) root.classList.remove("glSmall"); };
  const on = () => { due ||= requestAnimationFrame(read); };
  const light = (e: PointerEvent) => { const r = nav.getBoundingClientRect(); nav.style.setProperty("--lx", `${(e.clientX - r.left).toFixed(0)}px`); nav.classList.add("glTouch"); };
  const dark = () => nav.classList.remove("glTouch"), size = () => { const l = nav.querySelector<HTMLElement>(".glLens"); if (l) delete l.dataset.x; lens(nav); };
  addEventListener("scroll", on, { passive: true }); addEventListener("resize", size, { passive: true });
  nav.addEventListener("pointerdown", light, { passive: true }); nav.addEventListener("pointermove", light, { passive: true });
  for (const n of ["pointerup", "pointercancel", "pointerleave"]) nav.addEventListener(n, dark, { passive: true });
  read(); lens(nav); void document.fonts?.ready.then(size);
  return () => { removeEventListener("scroll", on); removeEventListener("resize", size); };
}
