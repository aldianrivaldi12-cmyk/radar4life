import { type RefObject, useEffect, useRef, useState } from "react";
import type { AnimationItem } from "lottie-web";

/*
  Ready-made animations: Google's Animated Noto Emoji (CC BY 4.0, credit in the footer), files made by scripts/anim.py.
  The still stands there at once; the player (about 45 KB) and the movement come only when the row is on screen.
  In a row one picture moves at a time, in the order of the story, and after two rounds the row rests.
*/
export type AnimName = "house" | "look" | "gift" | "wheel" | "trolley" | "balloon" | "fuel";
const files = new Map<AnimName, Promise<unknown>>();
const read = (n: AnimName) => { let p = files.get(n); if (!p) { p = fetch(`/lottie/${n}.json`).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }); p.catch(() => files.delete(n)); files.set(n, p); } return p; };

/** Whose turn it is in a row of n; -1 while resting, out of sight, or when less motion is asked for. */
export function useTurns(n: number): { row: RefObject<HTMLUListElement | null>; on: number; done: () => void; play: (k: number) => void } {
  const row = useRef<HTMLUListElement>(null), [seen, setSeen] = useState(false), [turn, setTurn] = useState(0);
  const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => { const e = row.current; if (!e || calm) return; const o = new IntersectionObserver(x => setSeen(x[0].isIntersecting), { threshold: 0.4 }); o.observe(e); return () => o.disconnect(); }, [calm]);
  return { row, on: seen && turn < n * 2 ? turn % n : -1, done: () => setTurn(t => t + 1), play: k => { if (!calm) setTurn(t => (t < n * 2 ? t : n + k)); } };
}

export function Anim({ name, play, onDone }: { name: AnimName; play: boolean; onDone?: () => void }) {
  const box = useRef<HTMLSpanElement>(null), film = useRef<AnimationItem | null>(null), end = useRef(onDone), [ready, setReady] = useState(false);
  useEffect(() => { end.current = onDone; });
  useEffect(() => () => { film.current?.destroy(); film.current = null; }, []);
  useEffect(() => {
    if (!play) return;
    let off = false, rest = 0;
    const next = () => { rest = window.setTimeout(() => { if (!off) end.current?.(); }, 350); };
    void (async () => {
      try {
        if (!film.current) {
          const [{ default: lottie }, data] = await Promise.all([import("lottie-web/build/player/lottie_light"), read(name)]);
          if (off || !box.current) return;
          film.current = lottie.loadAnimation({ container: box.current, renderer: "svg", loop: false, autoplay: false, animationData: structuredClone(data) });
          setReady(true);
        }
        film.current.addEventListener("complete", next); film.current.goToAndPlay(0, true);
      } catch { next(); /* the still stays */ }
    })();
    return () => { off = true; clearTimeout(rest); film.current?.removeEventListener("complete", next); film.current?.goToAndStop(0, true); };
  }, [play, name]);
  return <span className="an" aria-hidden="true">{!ready && <img src={`/lottie/${name}.svg`} alt="" width="96" height="96" />}<span ref={box} /></span>;
}
