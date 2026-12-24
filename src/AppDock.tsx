import type { CSSProperties } from "react";
import { useEffect, useRef } from "react";
import { ChevronLeft } from "lucide-react";
import { appsNow, type App } from "./apps";
import { Go } from "./Go";
import { navigate } from "./lib";

/** The app's own square: the same on Home, in the row on top and in "All apps", so it can travel from one to the other. */
export const AppIcon = ({ app, size = 22, fly = false }: { app: App; size?: number; fly?: boolean }) => (
  <span className="sxIcon" style={{ "--c": app.c, "--on": app.on, ...(fly ? { viewTransitionName: `sx-${app.id}` } : {}) } as CSSProperties}><app.Icon size={size} strokeWidth={2.1} aria-hidden="true" /></span>
);

/** On top of every app: one tap to the next one, without going Home first. The open app carries its name. */
export function AppDock({ app }: { app: App }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { const r = row.current, on = r?.querySelector<HTMLElement>("[aria-current]"); if (r && on) r.scrollLeft = Math.max(0, on.offsetLeft - 72); }, [app.id]);
  const depth = (window.history.state as { n?: number } | null)?.n ?? 0;
  return (
    <nav className="sxDock" aria-label="Apps">
      <button type="button" className="sxBack" aria-label={depth > 0 ? "Back" : "Home"} onClick={() => (depth > 0 ? window.history.back() : navigate("/"))}><ChevronLeft size={22} aria-hidden="true" /></button>
      <div ref={row}>{appsNow().slice(0, 9).map(a => (
        <Go key={a.id} to={a.to} go={navigate} aria-label={a.name} aria-current={a.id === app.id ? "page" : undefined} style={{ "--c": a.c, "--on": a.on } as CSSProperties}><AppIcon app={a} size={21} fly={a.id === app.id} />{a.id === app.id && <b>{a.name}</b>}</Go>
      ))}</div>
    </nav>
  );
}
