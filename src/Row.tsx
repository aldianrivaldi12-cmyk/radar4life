import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/** A row of choices that is wider than the screen: an arrow stands at the edge as long as there is more, so a half label never looks like a mistake. */
export function Row({ className, label, children }: { className: string; label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [more, setMore] = useState(false);
  useEffect(() => {
    const b = box.current; if (!b) return;
    const look = () => setMore(b.scrollWidth - b.clientWidth - b.scrollLeft > 12);
    look(); b.addEventListener("scroll", look, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(look) : null; ro?.observe(b); for (const c of b.children) ro?.observe(c);
    return () => { b.removeEventListener("scroll", look); ro?.disconnect(); };
  }, [children]);
  // The arrow is for the eye and the thumb. With a keyboard or a screen reader every choice can be reached already.
  return <div className={"srRow" + (more ? " more" : "")}><div ref={box} className={className} role="group" aria-label={label}>{children}</div>{more && <button type="button" className="srGo" tabIndex={-1} aria-hidden="true" onClick={() => box.current?.scrollBy({ left: box.current.clientWidth * 0.7, behavior: "smooth" })}><ChevronRight size={20} /></button>}</div>;
}
