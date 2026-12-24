import type { Item } from "../src/lib";
import { bare, shopOf } from "../src/air";
import { codeOf, endWords, face, what, type Look } from "../src/steals";
import WIDTHS from "./art/widths.json";

/*
  The picture that goes with every Telegram post (owner, 23 December 2026: "it is out, but there is not one photo").
  The look he chose for the guide: a real person before a giant word, our radar rings, real offers below with the shop's own icon.
  The people are models (Unsplash licence, credit in the footer). Never the shop's share picture: it often shows something else than the offer.
  Not only people (owner, 23 December 2026: "mix it, not people every time"): every second picture shows a thing or a dog instead.
  This file only writes the drawing (SVG). `worker/draw.ts` turns it into a PNG.
*/
const W = 1080, H = 1350;
export const PEOPLE: Record<string, { w: number; h: number; /** how tall it stands */ tall: number; /** centre of the body, 0 to 1 */ mid?: number }> = {
  hoodie: { w: 749, h: 900, tall: 1.06 }, inside: { w: 647, h: 652, tall: 0.98 }, for: { w: 640, h: 749, tall: 1.22 }, wow: { w: 769, h: 900, tall: 1.04 }, why: { w: 680, h: 632, tall: 0.98 }, jump: { w: 353, h: 900, tall: 1.12 }, how: { w: 560, h: 605, tall: 1.04 },
};
/** Things and animals. `on`: grounds (numbers in GROUND) they stand out from. `float`: hangs in the room, otherwise it stands on the white panel. `theme`: only shown when an offer is about it. */
export const THINGS: Record<string, { w: number; h: number; tall: number; on: number[]; float?: boolean; theme?: RegExp }> = {
  corgi: { w: 585, h: 900, tall: 1, on: [2, 1] }, gift: { w: 867, h: 860, tall: 0.8, on: [0, 2, 1], float: true }, corgi2: { w: 629, h: 541, tall: 0.8, on: [1, 2] }, gifts: { w: 1038, h: 560, tall: 0.7, on: [0, 1, 3], float: true },
  popcorn: { w: 666, h: 900, tall: 0.92, on: [2, 1], theme: /\b(cinemas?|odeon|vue|cineworld|movies?|films?)\b/i }, case: { w: 546, h: 900, tall: 1, on: [0, 2, 1], theme: /\b(hotels?|railcards?|trains?|flights?|holidays?|travel|getaways?)\b/i },
};
const GROUND = ["#ffd073", "#b9ead4", "#a9dcf0", "#f8dfc8"], INK = "#0b1626";
export const CHIP: Record<Look, [string, string]> = { free: ["#006c4d", "#ffffff"], code: [INK, "#f0cd80"], off: ["#a8391f", "#ffffff"], price: ["#c69a3f", INK], food: ["#7c5714", "#ffffff"] };
export type Pic = { data: string; mime: string };
export type Card = { kind: "five" | "new" | "star" | "day"; items: Item[]; day: string; now: number; /** the how-manieth post this is, counted without gaps: picks the style, the person or thing, and the colour */ seed: number; /** a special day: its words */ hook?: string; lines?: string[]; go?: string };
export type Art = { person: { rgb: string; mask: string }; photo?: string; logos: Map<number, Pic> };

/** Our three letterings have no ready-made fractions; unwritten they left an empty box on the Railcard offer. */
const PARTS: Record<string, string> = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4" };
const plain = (s: string) => s.replace(/(\d?)([½⅓⅔¼¾])/g, (_, d: string, p: string) => (d ? d + " " : "") + PARTS[p]);
export const x = (s: string) => plain(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export type Font = keyof typeof WIDTHS;
const FAMILY: Record<Font, string> = { bold: "R4L Bold", text: "R4L Text", poster: "R4L Poster" };
/** The poster letters stand so close that a word space needs help. */
const AIR = 0.11;
export const wide = (s: string, f: Font, px: number): number => ([...(s = plain(s))].reduce((n, c) => n + ((WIDTHS[f] as Record<string, number>)[c] ?? 600), 0) / 1000 + (f === "poster" ? AIR * (s.split(" ").length - 1) : 0)) * px;
export const fit = (s: string, f: Font, max: number, px: number, least: number) => { let p = px; while (p > least && wide(s, f, p) > max) p -= 1; return p; };
export const text = (s: string, at: number, y: number, f: Font, px: number, fill: string, more = "") => `<text x="${at.toFixed(1)}" y="${y.toFixed(1)}" font-family="${FAMILY[f]}" font-size="${px}" fill="${fill}"${f === "poster" && s.includes(" ") ? ` word-spacing="${(AIR * px).toFixed(1)}"` : ""} ${more}>${x(s)}</text>`;
/** Breaks into at most `n` lines; what does not fit ends in "…". */
export function wrap(s: string, f: Font, px: number, max: number, n: number): string[] {
  const out: string[] = []; let cur = "";
  for (const w of s.split(/\s+/)) { const t = cur ? `${cur} ${w}` : w; if (!cur || wide(t, f, px) <= max) cur = t; else { out.push(cur); cur = w; } }
  out.push(cur); if (out.length <= n) return out;
  let l = `${out[n - 1]} ${out[n]}`; while (l && wide(l + "…", f, px) > max) l = l.slice(0, -1); return [...out.slice(0, n - 1), l.replace(/[\s,;:(]+$/, "") + "…"];
}
export const mark = (at: number, y: number, s: number) => `<g transform="translate(${at} ${y}) scale(${s / 64})" fill="none" stroke-linecap="round"><circle cx="32" cy="32" r="32" fill="${INK}"/><path d="M56.730 32A24.730 24.730 0 1 1 28.250 7.560" transform="translate(4.500 4.500) scale(.86)" stroke="#fff" stroke-width="3.600"/><path d="M48 32A16 16 0 1 1 32.900 16.030" transform="translate(4.500 4.500) scale(.86)" stroke="#1aa377" stroke-width="4"/><circle cx="32" cy="32" r="6.250" stroke="#7fe3bf" stroke-width="3"/><path d="M46.550 8.730l2.030 5.230 5.240 2.040-5.240 2.040-2.030 5.230-2.040-5.230-5.240-2.040 5.240-2.040z" transform="translate(4.500 4.500) scale(.86)" fill="#e2b558"/></g>`;
/** The giant word: one or two lines, as large as the room allows; one line wins unless two are much larger. */
export function giant(word: string, top: number, room: number, max = W - 96, at = W / 2, anchor = "middle"): { svg: string; end: number; /** height of one line of capitals */ high: number } {
  const w = plain(word).toUpperCase().replace(/[^\x20-\x7e£’'×]/g, ""), parts = w.split(" "); let best = { px: 0, rows: [w] };
  for (let k = parts.length; k >= 1; k--) { const rows = [parts.slice(0, k).join(" "), parts.slice(k).join(" ")].filter(Boolean), px = Math.min(...rows.map(r => max / wide(r, "poster", 1)), room / (rows.length * 0.76), 420); if (px > best.px * (best.px ? 1.45 : 1)) best = { px, rows }; }
  const cap = 0.686, step = best.px * 0.76; return { svg: best.rows.map((r, n) => text(r, at, top + best.px * cap + n * step, "poster", Math.floor(best.px), INK, `text-anchor="${anchor}"`)).join(""), end: top + best.px * cap + (best.rows.length - 1) * step, high: best.px * cap };
}
export function logo(i: Item, art: Art, at: number, y: number, s: number): string {
  const p = art.logos.get(i.id), r = s * 0.24, id = `l${i.id}`;
  if (p) return `<clipPath id="${id}"><rect x="${at}" y="${y}" width="${s}" height="${s}" rx="${r}"/></clipPath><rect x="${at}" y="${y}" width="${s}" height="${s}" rx="${r}" fill="#fff"/><image href="data:${p.mime};base64,${p.data}" x="${at + s * 0.07}" y="${y + s * 0.07}" width="${s * 0.86}" height="${s * 0.86}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid meet"/><rect x="${at + 1}" y="${y + 1}" width="${s - 2}" height="${s - 2}" rx="${r - 1}" fill="none" stroke="#d5dce5" stroke-width="2"/>`;
  const name = shopOf(i).replace(/^the /i, "").replace(/\(.*?\)|[^\p{L}\p{N}\s&-]/gu, "").split(/[\s&-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  return `<rect x="${at}" y="${y}" width="${s}" height="${s}" rx="${r}" fill="${INK}"/>${text(name, at + s / 2, y + s * 0.66, "bold", s * 0.44, "#ffffff", `text-anchor="middle"`)}`;
}
/** The offer in its own words, without the old price that already stands on the chip. */
export const told = (i: Item) => (bare(i) ? "Online sale, now on" : what(i).replace(/\s*\(was £[\d.,]+\)/, ""));
/** The offer's words, never cut: a condition ("when you spend £60") must stay on the picture. Smaller letters and more lines, in the same height. */
export function lay(i: Item, small: number, w: number, lines: number): { px: number; rows: string[] } {
  for (let px = small; px >= 17; px--) { const rows = wrap(told(i), "text", px, w, 99); if (rows.length * px <= lines * small && rows.every(l => wide(l, "text", px) <= w)) return { px, rows }; }
  return { px: 17, rows: wrap(told(i), "text", 17, w, Math.floor(lines * small / 17)) };
}
function chip(i: Item, right: number, y: number, h: number, w: number): string {
  const f = face(i), [bg, ink] = CHIP[f.look], low = /[pgyj]/.test(f.tag.big) ? 0.14 : 0, tight = h < 100 && !!f.tag.pre, small = f.was ? `was ${f.was}` : tight ? [f.tag.pre.toLowerCase(), f.tag.post].filter(Boolean).join(" ") : f.tag.post, pre = tight ? "" : f.tag.pre, lines = (pre ? 1 : 0) + (small ? 1 : 0), sp = Math.min(24, h * 0.22);
  const px = fit(f.tag.big, "poster", w - 28, Math.min(h * 0.72, (h - 18 - lines * (sp + 4)) / (0.72 + low)), 22), high = px * (0.7 + low) + lines * (sp + 5), mid = right - w / 2; let ty = y + (h - high) / 2, out = `<rect x="${right - w}" y="${y}" width="${w}" height="${h}" rx="18" fill="${bg}"/>`;
  const line = (s: string) => { const q = fit(s, "bold", w - 24, sp, 13); return text(s, mid, ty + sp * 0.82, "bold", q, ink, `text-anchor="middle"`); };
  if (pre) { out += line(pre); ty += sp + 5; }
  out += text(f.tag.big, mid, ty + px * 0.7, "poster", px, ink, `text-anchor="middle"`); ty += px * (0.7 + low) + 5; if (small) out += line(small);
  return out;
}
function row(i: Item, art: Art, now: number, y: number, h: number): string {
  const s = Math.min(h - 26, 104), cw = 196, tx = 72 + s + 24, max = W - 72 - cw - 22 - tx, name = shopOf(i), end = endWords(i, now), code = codeOf(i), big = h > 124, tp = big ? 26 : 23, { px: tq, rows: two } = lay(i, tp, max, big && !(end || code) ? 3 : 2);
  const note = [code && `Code ${code}`, end].filter(Boolean).join(" · "), rows = two.length * (tq + 6) + (note && big ? tp + 8 : 0), np = fit(name, "bold", max, big ? 36 : 31, 20); let ty = y + (h - np - rows) / 2 + np * 0.86;
  let out = logo(i, art, 72, y + (h - s) / 2, s) + text(name, tx, ty, "bold", np, INK); if (note && !big) { const nx = tx + wide(name, "bold", np) + 14, q = 20; if (nx + wide(note, "bold", q) <= tx + max) out += text(note, nx, ty, "bold", q, "#a8391f"); }
  for (const l of two) { ty += tq + 6; out += text(l, tx, ty, "text", tq, "#3f4c5f"); } if (note && big) { ty += tp + 8; out += text(note, tx, ty, "bold", tp - 1, "#a8391f"); }
  return out + chip(i, W - 72, y + 11, h - 22, cw);
}
export const turn = <T,>(list: T[], n: number): T => list[((n % list.length) + list.length) % list.length];
const groundOf = (c: Card) => { const t = THINGS[starOf(c)]; return t ? GROUND[turn(t.on, c.seed >> 1)] : turn(GROUND, c.seed); };
export const short = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/London" });
/**
  Who or what stands in the picture: people and things take turns. A suitcase or popcorn only beside other offers and only when one of them is about it:
  alone it would look like the thing on offer.
*/
export function starOf(c: Card): string {
  const n = c.seed >> 1; if (c.seed % 2 === 0) return turn(Object.keys(PEOPLE), n);
  const themed = c.kind === "new" ? Object.keys(THINGS).find(k => THINGS[k].theme && c.items.some(i => THINGS[k].theme!.test(`${shopOf(i)} ${i.title}`) && !/luggage|suitcase/i.test(i.title))) : undefined;
  // One offer alone: only the dogs, a present beside it would look like part of the deal. Five offers leave little room: the wide ones.
  return themed ?? turn(c.kind === "star" ? ["corgi2", "corgi"] : c.kind === "five" ? ["corgi2", "gifts"] : ["corgi", "gift", "corgi2", "gifts"], n);
}

/** What stands there in giant letters. */
export function wordOf(c: Card): string {
  const n = c.items.length, f = c.items[0] && face(c.items[0]);
  return c.kind === "star" ? [f!.tag.pre && /^(up to|from|save)$/i.test(f!.tag.pre) ? f!.tag.pre : "", f!.tag.big, f!.tag.post.length <= 8 ? f!.tag.post : /^off\b/i.test(f!.tag.post) ? "off" : ""].filter(Boolean).join(" ") : c.kind === "day" ? (c.hook ?? "").split(/[.:?!,]/)[0] : c.kind === "five" ? `${n} FINDS` : `${n} NEW`;
}
export const person = (art: Art, px: number, y0: number, pw: number, tall: number) => `<mask id="who" maskUnits="userSpaceOnUse" x="${px}" y="${y0}" width="${pw}" height="${tall}"><image href="data:image/png;base64,${art.person.mask}" x="${px}" y="${y0}" width="${pw}" height="${tall}" preserveAspectRatio="none"/></mask><image href="data:image/jpeg;base64,${art.person.rgb}" x="${px}" y="${y0}" width="${pw}" height="${tall}" preserveAspectRatio="none" mask="url(#who)"/>`;

export function cardSvg(c: Card, art: Art): string {
  const n = c.items.length, i = c.items[0], who = starOf(c), thing = THINGS[who], p = thing ?? PEOPLE[who], bg = groundOf(c), list = c.kind !== "star" && n > 0;
  const code = i && codeOf(i), end = i && endWords(i, c.now);
  // The white panel takes the room its text needs; the person and the word share the rest.
  const rh = n > 3 ? 112 : 150, said = c.kind === "star" ? wrap(told(i), "text", 40, W - 176, 5) : c.kind === "day" && !n ? (c.lines ?? []).flatMap(l => wrap(l, "text", 38, W - 176, 4)) : [];
  const ph = list ? n * rh + 24 : c.kind === "star" ? 172 + said.length * 50 + (code || end ? 122 : 34) : 60 + said.length * 52 + 70, py = H - 40 - ph, top = 136;
  const word = wordOf(c);
  const room = Math.min(330, (py - top) * 0.54), g = giant(word, top, room), tall = thing ? Math.min((py - g.end) * (thing.float ? 0.94 : 1) + (thing.float ? 0 : g.high * 0.22), p.h * 1.3, 900 * p.h / p.w) : Math.min(py + 26 - g.end + g.high * 0.3, p.h * 1.12), pw = tall * p.w / p.h, right = c.seed % 2 === 0 && pw < 640, mid = thing || pw > 700 || c.kind === "star" ? W / 2 : right ? W * 0.58 : W * 0.42, px = Math.max(-20, Math.min(W - pw + 20, mid - pw / 2)), y0 = thing ? (thing.float ? (g.end + py - tall) / 2 : py + 8 - tall) : py + 26 - tall;
  const rings = [150, 260, 370, 480, 590, 700].map(r => `<circle cx="${mid}" cy="${py - 190}" r="${r}"/>`).join("");
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${bg}"/><g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3">${rings}</g><path d="M${mid} ${py - 190}L${mid + 420} ${py - 830}A765 765 0 0 1 ${mid + 740} ${py - 380}Z" fill="#fff" fill-opacity=".3"/>`;
  out += mark(48, 40, 64) + text("Radar4Life", 126, 85, "bold", 36, INK) + text(short(c.day), W - 48, 84, "bold", 30, INK, `text-anchor="end"`) + `<!--@word-->${g.svg}<!--/@-->`;
  // The marks (<!--@...-->) name the pieces that move in the film (worker/film.ts).
  out += `<!--@star-->${person(art, px, y0, pw, tall)}<!--/@-->`;
  out += `<!--@panel--><rect x="40" y="${py}" width="${W - 80}" height="${ph}" rx="44" fill="#fff"/><!--/@-->`;
  if (list) c.items.forEach((it, k) => { const y = py + 12 + k * rh; if (k) out += `<path d="M72 ${y}H${W - 72}" stroke="#e3e8ee" stroke-width="2"/>`; out += `<!--@item:${k}-->${row(it, art, c.now, y, rh)}<!--/@-->`; });
  else if (c.kind === "star") {
    out += "<!--@item:0-->" + logo(i, art, 84, py + 36, 108); const np = fit(shopOf(i), "bold", W - 330, 60, 30); out += text(shopOf(i), 218, py + 90 + np * 0.34, "bold", np, INK); let ty = py + 158; for (const l of said) { ty += 50; out += text(l, 88, ty, "text", 40, "#3f4c5f"); }
    let at = 88; ty += 30; if (code) { const cw = wide(code, "bold", 40) + 56; out += `<rect x="${at}" y="${ty}" width="${cw}" height="68" rx="16" fill="#fbf4e2" stroke="#b58a32" stroke-width="3" stroke-dasharray="9 7"/>${text(code, at + 28, ty + 48, "bold", 40, INK)}`; at += cw + 26; } if (end) out += text(end, at, ty + 47, "bold", 38, "#a8391f"); out += "<!--/@-->";
  } else { let ty = py + 46; for (const l of said) { ty += 52; out += text(l, 88, ty - 8, "text", 38, INK); } out += text(c.go ?? "radar4life.com", 88, ty + 52, "bold", 36, "#006c4d"); }
  return out + "</svg>";
}

/** The wide one (1200 by 630): what WhatsApp and other apps show under our link. */
export function wideSvg(c: Card, art: Art): string {
  const w = 1200, h = 630, thing = THINGS[starOf(c)], p = thing ?? PEOPLE[starOf(c)], room = 660, list = c.kind !== "star", i = c.items[0], g = giant(wordOf(c), 122, 236, room, 48, "start");
  const tall = Math.min(h * 0.94 * Math.min(p.tall, 1.02), 470 * p.h / p.w), pw = tall * p.w / p.h, mid = 960, px = Math.min(w - pw + 24, mid - pw / 2), y0 = thing ? (thing.float ? (h - tall) / 2 : h - tall - 14) : h - tall + 6;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${groundOf(c)}"/><g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3">${[130, 220, 310, 400, 490, 580].map(r => `<circle cx="${mid}" cy="350" r="${r}"/>`).join("")}</g>`;
  out += mark(48, 36, 58) + text("Radar4Life", 120, 77, "bold", 33, INK) + person(art, px, y0, pw, tall) + g.svg; const y = Math.max(g.end + 34, 372), ph = h - 40 - y;
  if (list && c.items.length) {
    out += `<rect x="40" y="${y}" width="${room + 16}" height="${ph}" rx="34" fill="#fff"/>`; const n = Math.min(c.items.length, 5), s = Math.min(100, ph - 86, (room - 40 - (n - 1) * 16) / n); c.items.slice(0, n).forEach((it, k) => { out += logo(it, art, 66 + k * (s + 18), y + 24, s); });
    out += (q => text(wrap(q, "bold", fit(q, "bold", room - 40, 28, 20), room - 36, 1)[0], 66, y + 24 + s + 42, "bold", fit(q, "bold", room - 40, 28, 20), INK))(c.items.map(shopOf).join(", "));
  } else if (!list) {
    out += `<rect x="40" y="${y}" width="${room + 16}" height="${ph}" rx="34" fill="#fff"/>`; const s = 84; out += logo(i, art, 66, y + 26, s) + text(shopOf(i), 170, y + 82, "bold", fit(shopOf(i), "bold", room - 150, 46, 26), INK); let ty = y + 26 + s + 6; for (const l of wrap(told(i), "text", 30, room - 40, ph > 210 ? 2 : 1)) { ty += 38; out += text(l, 68, ty, "text", 30, "#3f4c5f"); }
  } else for (const [k, l] of (c.lines ?? []).flatMap(l => wrap(l, "text", 32, room, 3)).slice(0, 5).entries()) out += text(l, 52, y + 26 + k * 42, "text", 32, INK);
  return out + "</svg>";
}
