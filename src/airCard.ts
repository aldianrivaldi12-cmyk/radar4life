import type { Item } from "./lib";
import { codeOf, endWords, face, what, type Look } from "./steals";
import { bare, dayText, shopOf } from "./air";
import { hook, opener, signs } from "./hooks";
import type { DayPost } from "./dayPosts";

// The picture that goes with the morning five, drawn on the phone itself: our own colours and shapes, real offers, no photos of others.
const COLOUR: Record<Look, [string, string]> = { free: ["#006c4d", "#ffffff"], code: ["#0b1626", "#f0cd80"], off: ["#a8391f", "#ffffff"], price: ["#c69a3f", "#0b1626"], food: ["#7c5714", "#ffffff"] };
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const FONT = '"Bricolage Grotesque Variable", system-ui, sans-serif';
type C = CanvasRenderingContext2D;
/** What the offer is about, in its own words; a sale that names nothing is just a sale. */
const told = (i: Item) => (bare(i) ? "Online sale, now on" : what(i).replace(/\s*\(was £[\d.,]+\)/, ""));
const box = (c: C, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const font = (c: C, px: number, weight = 600) => { c.font = `${weight} ${px}px ${FONT}`; };
function fit(c: C, s: string, max: number, px: number, weight: number, least = 22): number { let p = px; for (; p > least; p -= 2) { font(c, p, weight); if (c.measureText(s).width <= max) break; } font(c, p, weight); return p; }
function lines(c: C, s: string, max: number, n: number): string[] {
  const out: string[] = []; let cur = "";
  for (const w of s.split(" ")) { const t = cur ? `${cur} ${w}` : w; if (c.measureText(t).width <= max || !cur) { cur = t; continue; } out.push(cur); cur = w; if (out.length === n) break; }
  if (out.length < n) out.push(cur); else { let l = out[n - 1]; while (l && c.measureText(l + "…").width > max) l = l.slice(0, -1).trimEnd(); out[n - 1] = l.replace(/[,;:(\s]+$/, "") + "…"; }
  return out;
}
function mark(c: C, x: number, y: number, s: number) { // our rings and the gold spark
  const k = s / 64, arc = (r: number, w: number, col: string, a = 0, b = Math.PI * 2) => { c.beginPath(); c.lineWidth = w * k; c.lineCap = "round"; c.strokeStyle = col; c.arc(x + 32 * k, y + 32 * k, r * k, a, b); c.stroke(); };
  arc(24.73, 3.27, "#ffffff", 0, 4.56); arc(16, 3.64, "#1aa377", 0, 4.77); arc(7.27, 3.27, "#7fe3bf");
  c.fillStyle = "#e2b558"; c.beginPath(); [[46.55, 8.73], [48.58, 13.96], [53.82, 16], [48.58, 18.04], [46.55, 23.27], [44.51, 18.04], [39.27, 16], [44.51, 13.96]].forEach(([a, b], n) => (n ? c.lineTo(x + a * k, y + b * k) : c.moveTo(x + a * k, y + b * k))); c.fill();
}
/** Draws the card. `tall` is the 9:16 size for stories, with room above and below for the app's own buttons. */
export async function drawFive(cv: HTMLCanvasElement, items: Item[], day: string, now: number, tall = false, name?: string): Promise<void> {
  try { await Promise.all([700, 800].map(w => document.fonts.load(`${w} 60px ${FONT}`))); } catch { /* the phone's own letters then */ }
  const W = 1080, H = tall ? 1920 : 1350, top = tall ? 250 : 64, c = cv.getContext("2d")!; cv.width = W; cv.height = H;
  c.fillStyle = "#0b1626"; c.fillRect(0, 0, W, H);
  c.strokeStyle = "#7fe3bf"; c.lineWidth = 2; for (let r = 90; r < 900; r += 90) { c.globalAlpha = 0.17 * (1 - r / 950); c.beginPath(); c.arc(W - 70, top + 40, r, 0, Math.PI * 2); c.stroke(); } c.globalAlpha = 1;
  mark(c, 60, top, 74); c.fillStyle = "#fff"; c.textBaseline = "alphabetic"; font(c, 40, 700); c.fillText("Radar4Life", 150, top + 51);
  font(c, 84, 800); c.letterSpacing = "-3px"; const title = name ?? opener(day, items.length); { const p = fit(c, title, W - 120, 84, 800, 48); font(c, p, 800); } c.fillText(title, 60, top + 176); c.letterSpacing = "0px"; font(c, 36, 600); c.fillStyle = "#e2b558"; c.fillText(dayText(day), 62, top + 232);
  const y0 = top + 268, foot = tall ? H - 330 : H - 92, gap = 16, h = Math.min(items.length < 4 ? 250 : tall ? 214 : 200, (foot - y0 - gap * (items.length - 1) - 14) / items.length);
  const sign = signs(items, day);
  items.forEach((i, n) => {
    const y = y0 + n * (h + gap), f = face(i), [bg, ink] = COLOUR[f.look], code = codeOf(i), end = endWords(i, now), bw = 292;
    c.fillStyle = "#ffffff"; box(c, 48, y, W - 96, h, 30); c.fill();
    c.save(); box(c, 60, y + 12, bw, h - 24, 22); c.clip(); c.fillStyle = bg; c.fillRect(60, y + 12, bw, h - 24); c.strokeStyle = ink; c.globalAlpha = 0.16; c.lineWidth = 2; for (let r = 26; r < 170; r += 26) { c.beginPath(); c.arc(60 + bw - 24, y + 34, r, 0, Math.PI * 2); c.stroke(); } c.restore();
    c.fillStyle = ink; const small = [f.tag.pre, f.was ? `was ${f.was}` : f.tag.post].filter(Boolean); const low = /[pgyj]/.test(f.tag.big) ? 0.86 : 0.74, p = fit(c, f.tag.big, bw - 40, Math.min(92, (h - 44 - small.length * 34) / low), 800, 34), bh = p * low + small.length * 34; let ty = y + h / 2 - bh / 2;
    if (f.tag.pre) { fit(c, f.tag.pre, bw - 40, 27, 650, 18); c.fillText(f.tag.pre, 80, ty + 20); ty += 34; }
    font(c, p, 800); c.letterSpacing = "-3px"; c.fillText(f.tag.big, 78, ty + p * 0.74); c.letterSpacing = "0px"; ty += p * (/[pgyj]/.test(f.tag.big) ? 0.86 : 0.74);
    const post = f.was ? `was ${f.was}` : f.tag.post; if (post) { fit(c, post, bw - 40, 27, 650, 18); c.fillText(post, 80, ty + 32); }
    const x = 60 + bw + 30, sw = 104, wide = W - 48 - 28 - x - sw; let ly = y + 52; c.fillStyle = "#0b1626"; if (!code && !end) ly = y + h / 2 - 6; c.font = `76px ${EMOJI}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(sign[n], W - 48 - 70, y + h / 2 + 4); c.textAlign = "left"; c.textBaseline = "alphabetic"; fit(c, shopOf(i), wide, 38, 800, 26); c.fillText(shopOf(i), x, ly);
    font(c, 29, 500); c.fillStyle = "#3f4c5f"; const left = code || end ? 1 : 2, text = lines(c, told(i), wide, h > 184 || !left ? 2 : left); for (const l of text) { ly += 38; c.fillText(l, x, ly); }
    const by = y + h - 24;
    if (code) { font(c, 28, 800); const cw = c.measureText(code).width + 36; c.strokeStyle = "#b58a32"; c.setLineDash([7, 6]); c.lineWidth = 2.5; c.fillStyle = "#fbf4e2"; box(c, x, by - 33, cw, 44, 11); c.fill(); c.stroke(); c.setLineDash([]); c.fillStyle = "#0b1626"; c.fillText(code, x + 18, by - 1); if (end) { font(c, 26, 650); c.fillStyle = "#a8391f"; c.fillText(end, x + cw + 18, by - 2); } }
    else if (end) { font(c, 27, 700); c.fillStyle = "#a8391f"; c.fillText(end, x, by - 2); }
  });
  const fy = tall ? H - 262 : H - 40; font(c, 36, 800); c.fillStyle = "#fff"; c.fillText("radar4life.com", 60, fy); font(c, 27, 550); c.fillStyle = "#b8c6d8"; const t = "Each one checked on the shop's own page"; c.fillText(t, W - 60 - c.measureText(t).width, fy - 2);
}
/** One offer, large: the hook, the sign of the day and the figure. */
export async function drawStar(cv: HTMLCanvasElement, i: Item, day: string, now: number, tall = false): Promise<void> {
  try { await Promise.all([700, 800].map(w => document.fonts.load(`${w} 60px ${FONT}`))); } catch { /* the phone's own letters then */ }
  const W = 1080, H = tall ? 1920 : 1350, top = tall ? 250 : 64, end = tall ? H - 330 : H - 64, c = cv.getContext("2d")!, f = face(i), [bg, ink] = COLOUR[f.look], h = hook(i, day), code = codeOf(i), last = endWords(i, now); cv.width = W; cv.height = H;
  c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = ink; c.lineWidth = 3;
  const ex = W - 270, ey = top + 330; for (let r = 170; r < 1300; r += 100) { c.globalAlpha = Math.max(0.04, 0.2 - r / 7000); c.beginPath(); c.arc(ex, ey, r, 0, Math.PI * 2); c.stroke(); } c.globalAlpha = 1;
  c.fillStyle = "#0b1626"; box(c, 60, top, 292, 84, 42); c.fill(); mark(c, 72, top + 10, 64); c.fillStyle = "#fff"; font(c, 34, 700); c.textBaseline = "alphabetic"; c.fillText("Radar4Life", 150, top + 54);
  c.save(); c.translate(ex, ey); c.rotate(0.1); c.font = `270px ${EMOJI}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.fillText(h.emoji, 0, 0); c.restore();
  // The hook stands beside the sign, in up to three short lines.
  c.fillStyle = ink; font(c, 74, 800); c.letterSpacing = "-2px"; let y = top + 210; for (const l of lines(c, h.line, ex - 170 - 60, 4)) { c.fillText(l, 60, y); y += 78; } c.letterSpacing = "0px";
  const boxH = 262 + (code || last ? 104 : 24), by = end - boxH; c.fillStyle = "#fff"; box(c, 40, by, W - 80, boxH, 44); c.fill();
  c.fillStyle = "#0b1626"; fit(c, shopOf(i), W - 200, 62, 800, 36); c.fillText(shopOf(i), 84, by + 92); font(c, 40, 500); c.fillStyle = "#3f4c5f"; let ly = by + 104; for (const l of lines(c, told(i), W - 170, 2)) { ly += 52; c.fillText(l, 84, ly); }
  if (code || last) { const cy = by + 262; let x = 84; if (code) { font(c, 40, 800); const w = c.measureText(code).width + 52; c.strokeStyle = "#b58a32"; c.setLineDash([9, 7]); c.lineWidth = 3; c.fillStyle = "#fbf4e2"; box(c, x, cy, w, 68, 16); c.fill(); c.stroke(); c.setLineDash([]); c.fillStyle = "#0b1626"; c.fillText(code, x + 26, cy + 48); x += w + 26; } if (last) { font(c, 40, 750); c.fillStyle = "#a8391f"; c.fillText(last, x, cy + 48); } }
  font(c, 36, 800); c.fillStyle = "#006c4d"; c.textAlign = "right"; c.fillText("radar4life.com", W - 84, by + boxH - 42); c.textAlign = "left";
  // The figure takes all the room between the hook and the white card.
  const small = f.was ? `was ${f.was}` : f.tag.post, pre = f.tag.pre, room = by - Math.max(y, top + 520), size = fit(c, f.tag.big, W - 130, Math.min(300, room * 0.72), 800, 90); c.fillStyle = ink; let fy = by - 56 - (small ? 66 : 0) - (/[pgyj]/.test(f.tag.big) ? size * 0.13 : 0);
  if (small) { fit(c, small, W - 130, 54, 700, 30); c.fillText(small, 66, by - 48); } font(c, size, 800); c.letterSpacing = "-8px"; c.fillText(f.tag.big, 54, fy); c.letterSpacing = "0px"; if (pre) { fy -= size * 0.74 + 24; font(c, 54, 700); c.fillText(pre, 66, fy); }
}
/** A special day: its hook and sign, what we have to say, and up to three offers. */
export async function drawDay(cv: HTMLCanvasElement, p: DayPost, items: Item[], now: number, tall = false): Promise<void> {
  try { await Promise.all([700, 800].map(w => document.fonts.load(`${w} 60px ${FONT}`))); } catch { /* the phone's own letters then */ }
  const W = 1080, H = tall ? 1920 : 1350, top = tall ? 250 : 64, end = tall ? H - 330 : H - 64, c = cv.getContext("2d")!; cv.width = W; cv.height = H;
  c.fillStyle = "#04513a"; c.fillRect(0, 0, W, H); const ex = W - 235, ey = top + 250; c.strokeStyle = "#e2b558"; c.lineWidth = 3;
  for (let r = 160; r < 1300; r += 100) { c.globalAlpha = Math.max(0.05, 0.3 - r / 3600); c.beginPath(); c.arc(ex, ey, r, 0, Math.PI * 2); c.stroke(); } c.globalAlpha = 1;
  mark(c, 60, top, 74); c.fillStyle = "#fff"; c.textBaseline = "alphabetic"; font(c, 40, 700); c.fillText("Radar4Life", 150, top + 51);
  c.save(); c.translate(ex, ey); c.rotate(0.08); c.font = `230px ${EMOJI}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(p.emoji, 0, 0); c.restore();
  const few = items.length > 0; const body = p.lines.filter(l => few || !l.endsWith(":")); c.fillStyle = "#fff"; let size = few ? 84 : 104; font(c, size, 800); while (size > 64 && lines(c, p.hook, few ? 660 : 640, 9).length > (few ? 3 : 4)) { size -= 4; font(c, size, 800); } c.letterSpacing = "-3px"; let y = top + (few ? 200 : 230);
  for (const l of lines(c, p.hook, few ? 660 : 640, 5)) { c.fillText(l, 60, y); y += size * 1.02; } c.letterSpacing = "0px"; y = Math.max(y, ey + (few ? 190 : 250));
  font(c, few ? 38 : 46, 500); c.fillStyle = "#d9ebe3"; for (const s of body) { for (const l of lines(c, s, W - 130, 5)) { y += few ? 50 : 62; c.fillText(l, 62, y); } y += few ? 4 : 20; }
  if (few) {
    const gap = 16, room = end - 100 - y - 40; while (items.length > 1 && (room - gap * (items.length - 1)) / items.length < 150) items = items.slice(0, -1); const h = Math.min(190, (room - gap * (items.length - 1)) / items.length), sign = signs(items, p.day); let ry = y + 40;
    items.forEach((i, n) => {
      const f = face(i), [bg, ink] = COLOUR[f.look], code = codeOf(i), last = endWords(i, now), low = /[pgyj]/.test(f.tag.big) ? 0.86 : 0.74, bw = 292; c.fillStyle = "#fff"; box(c, 48, ry, W - 96, h, 30); c.fill(); c.fillStyle = bg; box(c, 60, ry + 12, bw, h - 24, 22); c.fill();
      const small = [f.tag.pre, f.was ? `was ${f.was}` : f.tag.post].filter(Boolean), px = fit(c, f.tag.big, bw - 40, Math.min(84, (h - 44 - small.length * 32) / low), 800, 30); c.fillStyle = ink; let ty = ry + h / 2 - (px * low + small.length * 32) / 2;
      if (f.tag.pre) { fit(c, f.tag.pre, bw - 40, 25, 650, 17); c.fillText(f.tag.pre, 80, ty + 20); ty += 32; } font(c, px, 800); c.letterSpacing = "-3px"; c.fillText(f.tag.big, 78, ty + px * 0.74); c.letterSpacing = "0px"; ty += px * low; const post = f.was ? `was ${f.was}` : f.tag.post; if (post) { fit(c, post, bw - 40, 25, 650, 17); c.fillText(post, 80, ty + 28); }
      const x = 60 + bw + 30, wide = W - 76 - x - 104; c.font = `70px ${EMOJI}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(sign[n], W - 118, ry + h / 2 + 4); c.textAlign = "left"; c.textBaseline = "alphabetic";
      const more = code ? `Code ${code}` : last; let ly = ry + h / 2 - (more ? 34 : 8); c.fillStyle = "#0b1626"; fit(c, shopOf(i), wide, 36, 800, 24); c.fillText(shopOf(i), x, ly); font(c, 27, 500); c.fillStyle = "#3f4c5f"; ly += 38; c.fillText(lines(c, told(i), wide, 1)[0], x, ly); if (more) { ly += 38; font(c, 27, 750); c.fillStyle = "#a8391f"; c.fillText(more, x, ly); }
      ry += h + gap;
    });
  }
  font(c, 40, 800); c.fillStyle = "#f0cd80"; c.fillText("radar4life.com", 60, end - 6); if (!few) { font(c, 34, 600); c.fillStyle = "#d9ebe3"; c.fillText(p.go, W - 60 - c.measureText(p.go).width, end - 8); }
}
export const asFile = (cv: HTMLCanvasElement, name: string) => new Promise<File | null>(ok => cv.toBlob(b => ok(b ? new File([b], name, { type: "image/png" }) : null), "image/png"));
