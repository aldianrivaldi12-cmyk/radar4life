import type { CSSProperties, ReactNode } from "react";
import { stand } from "./tilt";
import "./depth.css";

/** A thing with a real thickness: its own outline, repeated backwards, so a ticket keeps its notches and a tag its hole on the side too. Plain CSS, no 3D library. */
export function Solid({ shape, deep = 7, step = 1.3, edge, className = "", children }: { shape: string; deep?: number; step?: number; edge: string; className?: string; children?: ReactNode }) {
  return <span className={`so ${className}`} ref={stand} style={{ "--edge": edge, "--deep": `${deep * step}px` } as CSSProperties}>
    <i className="soGround" aria-hidden="true" />
    <span className="soBody">{Array.from({ length: deep }, (_, k) => <i key={k} className={`soL ${shape}`} aria-hidden="true" style={{ "--z": `${-(deep - k) * step}px` } as CSSProperties} />)}<span className={`soF ${shape}`}>{children}</span></span>
  </span>;
}
/** Paper that bends: every strip hangs on the one above it. */
export function Curl({ rows, turn, className }: { rows: ReactNode[]; turn: number[]; className: string }) {
  const hang = (k: number): ReactNode => k >= rows.length ? null : <span className="cuS" style={{ "--turn": `${turn[k] ?? 0}deg` } as CSSProperties}><span className={`cuF${k === 0 ? " first" : ""}${k === rows.length - 1 ? " last" : ""}`}>{rows[k]}</span>{hang(k + 1)}</span>;
  return <span className={`so ${className}`} ref={stand}><i className="soGround" aria-hidden="true" /><span className="soBody cu">{hang(0)}</span></span>;
}
