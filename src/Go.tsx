import type { AnchorHTMLAttributes } from "react";
import { warm } from "./lazyPages";

// A menu entry that is a real link: search engines can follow it and people can open it in a new tab. A plain click stays inside the app.
export function Go({ to, go, className, onPointerDown, ...rest }: { to: string; go: (p: string) => void } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a {...rest} href={to} className={("goL " + (className ?? "")).trim()} onPointerEnter={() => warm(to)}
      onPointerDown={e => { warm(to); onPointerDown?.(e); }}
      onClick={e => { if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(to); }} />
  );
}
