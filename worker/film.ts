import type { Card } from "./card";
import { styleOf } from "./cardStyles";

/*
  The picture of a channel post as a short silent film (owner, 24 December 2026: "not only pictures, like a video or a GIF, moving").
  It opens and ends on the whole picture, so it repeats without a jump and its first frame is the picture itself; between them the pieces leave and come back,
  each post in another way. Under six seconds, because WhatsApp can then send it as a GIF. This file holds the plan; worker/draw.ts draws, scripts/film/film.c mixes and writes the MP4.
*/
export const FILM = { w: 832, h: 1040, fps: 25, qp: 24 };
export type Move = "drop" | "slide" | "pop" | "rise" | "swing" | "stamp" | "flip";
export const MOVES: Move[] = ["drop", "slide", "pop", "swing", "rise", "stamp", "flip"];
/** Seven ways of moving beside ten looks: numbers that share no factor, so the pair changes with every post. Diagonal bands would show gaps when they shrink: they slide or rise. */
export function moveOf(c: Card): Move { const m = MOVES[c.seed % MOVES.length], s = styleOf(c); return s === "bands" && !["slide", "rise"].includes(m) ? (c.seed % 2 ? "slide" : "rise") : s === "tags" ? (m === "slide" || m === "rise" ? "drop" : "swing") : m; }
/** Three posts of every four move; the fourth stands still, so the channel does not only flicker. */
export const moves = (c: Pick<Card, "seed">) => c.seed % 4 !== 3;
export type Piece = { kind: string; svg: string };
/**
  The ground (everything before the first moving piece) and the pieces in the order they lie on each other. What is drawn between or after moving pieces
  stands still but keeps its place in that order: on 24 December 2026 the first live film hid our name and the date behind the photo, because all of it had gone into the ground.
*/
export function pieces(svg: string): { ground: string; parts: Piece[] } {
  const parts: Piece[] = [], whole = (s: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">${s}</svg>`, cut = svg.replace(/<\/svg>\s*$/, "").split(/(<!--@[a-z]+(?::\d+)?-->[\s\S]*?<!--\/@-->)/);
  for (const c of cut.slice(1)) { const m = /^<!--@([a-z]+(?::\d+)?)-->([\s\S]*)<!--\/@-->$/.exec(c); if (m) parts.push({ kind: m[1], svg: whole(m[2]) }); else if (/<(?!\/?g\b)\w/.test(c)) parts.push({ kind: "fix", svg: whole(c) }); }
  return { ground: cut[0] + "</svg>", parts };
}
/** How a piece stands at one moment: moved, stretched, turned (degrees) round a point of its own (0 to 1 across its box), and how visible. */
export type Pose = { dx: number; dy: number; sx: number; sy: number; rot: number; alpha: number; ox: number; oy: number };
const STILL: Pose = { dx: 0, dy: 0, sx: 1, sy: 1, rot: 0, alpha: 1, ox: 0.5, oy: 0.5 };
const clamp = (v: number) => Math.max(0, Math.min(1, v)), out = (p: number) => 1 - (1 - p) ** 3, back = (p: number) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;
const bounce = (p: number): number => (p < 1 / 2.75 ? 7.5625 * p * p : p < 2 / 2.75 ? 7.5625 * (p - 1.5 / 2.75) ** 2 + 0.75 : p < 2.5 / 2.75 ? 7.5625 * (p - 2.25 / 2.75) ** 2 + 0.9375 : 7.5625 * (p - 2.625 / 2.75) ** 2 + 0.984375);
function enter(m: Move, p: number, k: number): Pose {
  if (p <= 0) return { ...STILL, alpha: 0 }; if (p >= 1) return STILL; const side = k % 2 ? 1 : -1;
  switch (m) {
    case "drop": return { ...STILL, dy: -(1 - bounce(p)) * FILM.h };
    case "slide": return { ...STILL, dx: side * (1 - back(p)) * FILM.w };
    case "rise": return { ...STILL, dy: (1 - back(p)) * FILM.h * 0.6, alpha: clamp(p * 4) };
    case "swing": return { ...STILL, rot: side * 34 * Math.cos(p * Math.PI * 2.5) * (1 - p) ** 1.4, alpha: clamp(p * 6), oy: 0 };
    case "stamp": return { ...STILL, sx: 1 + (1 - out(p)) * 1.2, sy: 1 + (1 - out(p)) * 1.2, alpha: clamp(p * 2.2) };
    case "flip": return { ...STILL, sy: Math.max(0.02, back(p)), alpha: clamp(p * 8) };
    default: { const s = Math.max(0.02, back(p)); return { ...STILL, sx: s, sy: s, alpha: clamp(p * 6) }; }
  }
}
export const seconds = (n: number) => (n > 3 ? 5.92 : 5.6);
/** When a piece leaves, comes back, and (a figure) beats once. */
function times(kind: string, n: number): { leave: number; come: number; long: number } {
  const k = Number(kind.split(":")[1] ?? 0), name = kind.split(":")[0];
  if (name === "word") return { leave: 0.36, come: 0.8, long: 0.5 }; if (name === "photo") return { leave: 0.42, come: 0.7, long: 0.6 }; if (name === "star") return { leave: 0.4, come: 0.95, long: 0.6 }; if (name === "panel") return { leave: 0.44, come: 0.98, long: 0.45 };
  return { leave: 0.4 + k * 0.03, come: 1.15 + k * (n > 3 ? 0.24 : 0.34), long: 0.6 };
}
/** The moment from which everything stands and can be read. */
export const readableFrom = (n: number) => { const t = times(`item:${Math.max(0, n - 1)}`, n); return t.come + t.long; };
export function pose(kind: string, t: number, c: Card): Pose {
  const n = c.items.length, T = seconds(n), [name, num] = kind.split(":"), k = Number(num ?? 0), w = times(kind, n), move = moveOf(c);
  if (name === "fix" || t < w.leave) return STILL;
  if (t < w.come) { const p = clamp((t - w.leave) / 0.26); return p >= 1 ? { ...STILL, alpha: 0 } : { ...STILL, dy: p * p * 70, alpha: 1 - p }; }
  const p = clamp((t - w.come) / w.long);
  if (p < 1) return enter(name === "star" || name === "panel" || name === "photo" ? "rise" : name === "word" ? MOVES[(MOVES.indexOf(move) + 2) % MOVES.length] : move, p, name === "word" ? 1 : k);
  // While people read: each figure beats once, one after the other; a person or a dog breathes a little. Both end where they began.
  if (name === "fig" || (name === "item" && n === 0)) { const b = clamp((t - (readableFrom(n) + 0.3 + k * 0.32)) / 0.46); return name === "fig" && b > 0 && b < 1 ? { ...STILL, sx: 1 + 0.1 * Math.sin(b * Math.PI), sy: 1 + 0.1 * Math.sin(b * Math.PI) } : STILL; }
  if (name === "star") { const from = w.come + w.long, q = clamp((t - from) / (T - 0.12 - from)), s = 0.018 * Math.sin(q * Math.PI * 4) ** 2; return { ...STILL, sx: 1 + s * 0.4, sy: 1 + s, oy: 1 }; }
  return STILL;
}
/** The matrix (a b c d e f) that puts a layer, cut out at x, y with size w by h, into the frame. `of` is the box it turns round: a figure turns with its whole offer. */
export function matrix(p: Pose, x: number, y: number, of: { x: number; y: number; w: number; h: number }): [number, number, number, number, number, number] {
  const r = p.rot * Math.PI / 180, a = Math.cos(r) * p.sx, b = Math.sin(r) * p.sx, c = -Math.sin(r) * p.sy, d = Math.cos(r) * p.sy, ox = of.x + of.w * p.ox, oy = of.y + of.h * p.oy, lx = x - ox, ly = y - oy;
  return [a, b, c, d, ox + p.dx + a * lx + c * ly, oy + p.dy + b * lx + d * ly];
}

/** What scripts/film/film.c offers. */
export type FilmMaker = { memory: WebAssembly.Memory; _initialize?: () => void; mem(n: number): number; drop(p: number): void; start(w: number, h: number, fps: number, qp: number): number; ground(): number; begin(): void; lay(s: number, w: number, h: number, a: number, b: number, c: number, d: number, e: number, f: number, alpha: number): void; box(s: number, w: number, h: number, r: number): number; frame(): number; finish(): number; result(): number };
/** Draws every layer once with `raster` (RGBA, premultiplied, at the size of the film), then moves them. */
export function make(maker: FilmMaker, svg: string, c: Card, raster: (svg: string) => Uint8Array): Uint8Array {
  const { w, h, fps, qp } = FILM, x = maker; x._initialize?.(); const u8 = () => new Uint8Array(x.memory.buffer); if (!x.start(w, h, fps, qp)) throw new Error("film: no room");
  const { ground, parts } = pieces(svg); if (!parts.length) throw new Error("film: nothing moves"); u8().set(raster(ground), x.ground());
  const layers: { kind: string; at: number; x: number; y: number; w: number; h: number }[] = [], full = x.mem(w * h * 4), four = x.mem(16); if (!full || !four) throw new Error("film: no room");
  for (const p of parts) {
    u8().set(raster(p.svg), full); if (!x.box(full, w, h, four)) continue; const [x0, y0, x1, y1] = new Int32Array(x.memory.buffer, four, 4), lw = x1 - x0, lh = y1 - y0, at = x.mem(lw * lh * 4); if (!at) throw new Error("film: no room");
    const m = u8(); for (let y = 0; y < lh; y++) m.copyWithin(at + y * lw * 4, full + ((y + y0) * w + x0) * 4, full + ((y + y0) * w + x0 + lw) * 4);
    layers.push({ kind: p.kind, at, x: x0, y: y0, w: lw, h: lh });
  }
  const whole = (l: (typeof layers)[number]) => (l.kind.startsWith("fig:") ? layers.find(o => o.kind === `item:${l.kind.slice(4)}`) ?? l : l), frames = Math.round(seconds(c.items.length) * fps);
  for (let f = 0; f < frames; f++) {
    x.begin(); const t = f / fps, still = f === frames - 1;
    for (const l of layers) { const p = still ? STILL : pose(l.kind, t, c); if (p.alpha <= 0) continue; const beats = l.kind.startsWith("fig:") && p.rot === 0 && p.dx === 0 && p.dy === 0 && p.alpha === 1 && t > readableFrom(c.items.length); x.lay(l.at, l.w, l.h, ...matrix(p, l.x, l.y, beats ? l : whole(l)), p.alpha); }
    if (!x.frame()) throw new Error("film: frame");
  }
  const n = x.finish(), film = u8().slice(x.result(), x.result() + n); if (n < 1000) throw new Error("film: empty"); return film;
}
