import { useEffect, useRef } from "react";
import { FROM, type Pic } from "./lottie/boxes";

/*
  The small picture on a button of "How do you want to save?" (26 December 2026, the owner asked for LottieFiles). The still picture stands there from the start;
  the moving one plays once when it comes into sight and once when its button is chosen, then it rests on the same picture. Less motion asked for: only the still.
*/
export function WayPic({ pic, on, turn }: { pic: Pic; on: boolean; turn: number }) {
  const box = useRef<HTMLSpanElement>(null), run = useRef<(() => void) | null>(null), was = useRef(on);
  useEffect(() => {
    const el = box.current, stage = el?.querySelector<HTMLElement>(".woMove");
    if (!el || !stage || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    let gone = false, timer = 0, kill = () => { /* nothing mounted yet */ };
    const eye = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      eye.disconnect();
      import("./lottie/play").then(({ mount }) => {
        if (gone) return;
        const a = mount(stage, pic); kill = () => a.destroy();
        run.current = () => { el.classList.add("live"); a.goToAndPlay(FROM[pic], true); };
        timer = window.setTimeout(() => run.current?.(), 150 + turn * 220); // one after the other, never all at once
      }).catch(() => { /* the still picture stays */ });
    }, { threshold: .6 });
    eye.observe(el);
    return () => { gone = true; eye.disconnect(); window.clearTimeout(timer); run.current = null; el.classList.remove("live"); kill(); };
  }, [pic, turn]);
  useEffect(() => { if (on && !was.current) run.current?.(); was.current = on; }, [on]);
  return <span className={`woPic wo-${pic}`} aria-hidden="true" ref={box}><img src={`/lottie/${pic}.svg`} alt="" width={50} height={50} decoding="async" /><span className="woMove" /></span>;
}
