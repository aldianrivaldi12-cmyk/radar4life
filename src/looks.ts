// One picture per working page, so none of them opens on a plain panel.
import type { CSSProperties } from "react";
import { bg } from "./pics";
import "./photohead.css";

const LOOK: Record<string, string> = {
  "/january": "1790364368906-4994bf7a3964", "/social-tariffs": "1758598738092-a7cd486baadd", "/free-help": "1758599668429-121d54188b9c",
  "/savings": "1611095777904-271a798ed635", "/fuel": "1644246905181-c3753e9a82bd", "/online": "1758525223047-f16c990b6e48",
  "/free-day": "1761244646991-f2f506b34d5c", "/kids": "1759678595341-fb3d4412c55b", "/explore": "1771153607881-7b1a0d54b396",
  "/about": "1764173039117-e1ef87b26ec4", "/privacy": "1758525223125-2b04c32dc236", "/terms": "1764173038859-11b5bcf26d0f",
  "/venues": "1753351056544-7446ea89311c", "/how-we-are-paid": "1607863680198-23d4b2565df0", "/me": "1758525223125-2b04c32dc236",
};

export function lookFor(path: string) {
  const id = LOOK[path];
  return id ? { "data-look": path.slice(1), style: { "--pic": bg(id, 1200) } as CSSProperties } : {};
}
