// One picture per working page, so none of them opens on a plain panel.
import type { CSSProperties } from "react";
import { bg } from "./pics";
import "./photohead.css";

const LOOK: Record<string, string> = {
  "/social-tariffs": "1606904825846-647eb07f5be2",
  "/free-help": "1607687441809-dd332b5b9c18",
  "/savings": "1607863680198-23d4b2565df0",
  "/online": "1512909006721-3d6018887383",
  "/kids": "1694390187432-25f23879c838",
  "/about": "1635388244110-d43e1c8ff208",
  "/privacy": "1614064641938-3bbee52942c7",
  "/terms": "1585336261022-680e295ce3fe",
  "/venues": "1635902981695-4bb5b00f5713",
  "/how-we-are-paid": "1588058365815-c96ac30ee30f",
  "/me": "1554995207-c18c203602cb",
  "/january": "1790364368906-4994bf7a3964",
  "/fuel": "1644246905181-c3753e9a82bd",
  "/free-day": "1761244646991-f2f506b34d5c",
  "/explore": "1771153607881-7b1a0d54b396",
};

export function lookFor(path: string) {
  const id = LOOK[path];
  return id ? { "data-look": path.slice(1), style: { "--pic": bg(id, 1200) } as CSSProperties } : {};
}
