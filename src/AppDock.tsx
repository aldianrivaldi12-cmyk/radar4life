import type { CSSProperties } from "react";
import { type App } from "./apps";

/** The app's own square: the same on Home, in the row on top and in "All apps", so it can travel from one to the other. */
export const AppIcon = ({ app, size = 22, fly = false }: { app: App; size?: number; fly?: boolean }) => (
  <span className="sxIcon" style={{ "--c": app.c, "--on": app.on, ...(fly ? { viewTransitionName: `sx-${app.id}` } : {}) } as CSSProperties}><app.Icon size={size} strokeWidth={2.1} aria-hidden="true" /></span>
);
