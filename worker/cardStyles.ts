import type { Item } from "../src/lib";
import { shopOf } from "../src/air";
import { codeOf, endWords, face } from "../src/steals";
import { CHIP, PEOPLE, cardSvg, fit, giant, lay, logo, mark, person, short, starOf, text, told, turn, wide, wordOf, wrap, type Art, type Card } from "./card";

/*
  Ten looks for the picture of a channel post (owner, 24 December 2026: "every picture different, unique and eye-catching from now on").
  Until then there was one layout, and because the numbers of the posts skip (10, 12, 14) "people and things take turns" gave people every time.
  A look comes back after ten posts, and then with another person, photo or colour, another headline and another way of moving (worker/film.ts). Real offers only, in the shop's own words; shapes and lettering, nothing drawn by hand.
*/
const W = 1080, H = 1350, INK = "#0b1626", FOREST = "#006c4d", GOLD = "#e3b04b", MINT = "#8fe3c4", PALE = "#eef3f0", CLAY = "#a8391f", SKY = "#a9dcf0", SAND = "#f8dfc8", GREY = "#46566a";
export const STYLES = ["poster", "tickets", "cover", "tiles", "scene", "board", "bubbles", "receipt", "tags", "bands"] as const;
export type Style = (typeof STYLES)[number];
/** Photos of British streets and a warm day in: a mood, never something that could be taken for the offer. */
export const SCENES = ["1693611596653-c73231aefd85", "1790364368906-4994bf7a3964", "1607863680198-23d4b2565df0", "1615288686608-9eccacbe8b52", "1729147947344-865151ce9abf", "1659647475972-22674b51e9aa", "1764173039117-e1ef87b26ec4"];
export function styleOf(c: Card): Style {
  const s = turn([...STYLES], c.seed);
  // A special day without offers has only words: those need a person or a photo.
  return !c.items.length && !["poster", "cover", "scene"].includes(s) ? "scene" : s;
}
/** The round this post belongs to: decides which person, photo or colour the look gets this time. */
const round = (c: Card) => Math.floor(c.seed / STYLES.length);
/** Person or thing. On the poster they take turns round by round; a cover always has a person. */
export function castOf(c: Card): string {
  const n = round(c), poster = (r: number) => starOf({ ...c, seed: r % 2 === 0 ? r + 1 : r - 1 }); if (styleOf(c) !== "cover") return poster(n);
  // Six people take turns on the covers, one place further on when the same person stands on the poster just before.
  const six = ["for", "wow", "how", "why", "inside", "hoodie"], who = turn(six, n); return who === poster(n) ? turn(six, n + 3) : who;
}
export const sceneOf = (c: Card) => turn(SCENES, round(c));
/** What has to be fetched before drawing. */
export const needs = (c: Card): { who?: string; photo?: string } => (s => (s === "poster" || s === "cover" ? { who: castOf(c) } : s === "scene" ? { photo: sceneOf(c) } : {}))(styleOf(c));

const open = (bg: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${bg}"/>`;
const top = (c: Card, ink: string) => mark(48, 40, 64) + text("Radar4Life", 126, 85, "bold", 36, ink) + text(short(c.day), W - 48, 84, "bold", 30, ink, `text-anchor="end"`);
const foot = (ink: string, y = H - 34) => text("radar4life.com", W / 2, y, "bold", 32, ink, `text-anchor="middle"`);
const box = (x: number, y: number, w: number, h: number, r: number, fill: string, more = "") => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" fill="${fill}" ${more}/>`;
/** The figure of an offer, as large as its room allows, with the small words above and below ("Up to", "off", "was £20"). */
function figure(i: Item, x: number, y: number, w: number, h: number, ink: string, anchor: "middle" | "start" = "middle"): string {
  const f = face(i), pre = f.tag.pre, post = f.was ? `was ${f.was}` : f.tag.post, sp = Math.max(20, Math.min(46, h * 0.17)), low = /[pgyj]/.test(f.tag.big) ? 0.14 : /[/½⅓⅔¼¾]/.test(f.tag.big) ? 0.12 : 0;
  const px = Math.floor(Math.min((h - ((pre ? 1 : 0) + (post ? 1 : 0)) * (sp + 8)) / (0.7 + low), w / wide(f.tag.big, "poster", 1))), high = px * (0.7 + low) + ((pre ? 1 : 0) + (post ? 1 : 0)) * (sp + 8), at = anchor === "middle" ? x + w / 2 : x; let ty = y + (h - high) / 2, out = "";
  const small = (s: string) => text(s, at, ty + sp * 0.8, "bold", fit(s, "bold", w, sp, 14), ink, `text-anchor="${anchor}"`);
  if (pre) { out += small(pre); ty += sp + 8; } out += text(f.tag.big, at, ty + px * 0.7, "poster", px, ink, `text-anchor="${anchor}"`); ty += px * (0.7 + low) + 8; if (post) out += small(post); return out;
}
const note = (i: Item, now: number) => [codeOf(i) && `Code ${codeOf(i)}`, endWords(i, now)].filter(Boolean).join(" · ");
/** Height of those words with the code or last day under them, in lines of `small`. */
const rowsOf = (i: Item, now: number, small: number, w: number, lines: number) => { const l = lay(i, small, w, lines); return l.rows.length * l.px / small + (note(i, now) ? 1.1 : 0); };
/** Shop, offer and code or last day, as lines from `y` down. Ends where the next line would start. */
function words(i: Item, now: number, x: number, y: number, w: number, name: number, small: number, lines: number, ink: string, soft: string, warm: string, anchor: "middle" | "start" = "start"): { svg: string; end: number } {
  const a = `text-anchor="${anchor}"`, n = note(i, now); let ty = y + name * 0.8, out = text(shopOf(i), x, ty, "bold", fit(shopOf(i), "bold", w, name, 20), ink, a);
  const o = lay(i, small, w, lines); for (const l of o.rows) { ty += o.px * 1.24; out += text(l, x, ty, "text", o.px, soft, a); }
  if (n) { ty += small * 1.36; out += text(n, x, ty, "bold", fit(n, "bold", w, small, 16), warm, a); } return { svg: out, end: ty + small * 0.4 };
}
/** Eleven headlines for each kind of post. Ten looks, seven ways of moving and eleven headlines: the same three meet again after 770 posts. */
export const HEADS = {
  five: ["TODAY'S FIVE", "TAKE FIVE", "FIVE GOOD ONES", "HIGH FIVE", "FIVE TO TRY", "THE DAILY FIVE", "FIVE WE LIKE", "FRESH FIVE", "PICK ONE OF FIVE", "FIVE WAYS TO SAVE", "FIVE A DAY"],
  one: ["JUST FOUND", "SPOTTED", "LOOK AT THIS", "ON THE RADAR", "WORTH A LOOK", "FRESH FIND", "THIS ONE'S GOOD", "HELLO, BARGAIN", "CHECKED FOR YOU", "PSST, SEEN THIS?", "NICE FIND"],
  more: ["JUST LANDED", "FRESH FINDS", "ON THE RADAR", "LOOK WHAT WE FOUND", "NEW ON THE RADAR", "SPOTTED FOR YOU", "WORTH A LOOK", "HOT OFF THE RADAR", "CHECKED FOR YOU", "PSST, SEEN THESE?", "GOOD ONES"],
};
const title = (c: Card) => (c.kind === "day" ? wordOf(c) : turn(HEADS[c.kind === "five" ? "five" : c.items.length === 1 ? "one" : "more"], c.seed));
/** A piece that moves by itself in the film. In the still picture these marks are only remarks. */
const part = (kind: string, svg: string) => `<!--@${kind}-->${svg}<!--/@-->`;
/** One offer: its body and its figure, so that the figure can beat. */
const both = (k: number, body: string, fig: string, a = "", z = "") => part(`item:${k}`, a + body + z) + part(`fig:${k}`, a + fig + z);

function tickets(c: Card, art: Art): string {
  const n = c.items.length, g = giant(title(c), 134, 150), y0 = g.end + 48, gap = n > 3 ? 20 : 34, h = Math.min(n === 1 ? 640 : 330, (H - y0 - 84 - gap * (n - 1)) / n), from = y0 + Math.max(0, (H - 84 - y0 - n * h - gap * (n - 1)) / 2), cut = 704, ground = turn([FOREST, INK, CLAY], round(c));
  let out = open(ground) + top(c, "#fff") + part("word", g.svg.replaceAll(`fill="${INK}"`, `fill="${GOLD}"`));
  c.items.forEach((i, k) => {
    const y = from + k * (h + gap), [bg, ink] = CHIP[face(i).look], s = Math.min(n === 1 ? 150 : 96, h * 0.46), tilt = (k % 2 ? 1 : -1) * (n > 3 ? 0.7 : 1.3), stub = bg === ground || (bg === INK && ground === INK) ? [GOLD, INK] : [bg, ink], tx = 60 + 34 + s + 26, small = n === 1 ? 42 : n > 3 ? 25 : 30, name = n === 1 ? 62 : n > 3 ? 32 : 40, rows = rowsOf(i, c.now, small, cut - tx - 22, n === 1 ? 5 : n > 3 ? 2 : 3), high = name + rows * small * 1.24;
    let body = `${box(66, y + 12, 960, h, 26, "#000", `fill-opacity=".22"`)}${box(60, y, 960, h, 26, "#fffdf8")}<path d="M${cut} ${y}H994a26 26 0 0 1 26 26V${y + h - 26}a26 26 0 0 1 -26 26H${cut}Z" fill="${stub[0]}"/><path d="M${cut} ${y + 34}V${y + h - 34}" stroke="${ground}" stroke-width="5" stroke-dasharray="3 15" stroke-linecap="round"/><circle cx="${cut}" cy="${y}" r="22" fill="${ground}"/><circle cx="${cut}" cy="${y + h}" r="22" fill="${ground}"/>`;
    body += logo(i, art, 94, y + (h - s) / 2, s) + words(i, c.now, tx, y + (h - high) / 2, cut - tx - 22, name, small, n === 1 ? 5 : n > 3 ? 2 : 3, INK, GREY, CLAY).svg; out += both(k, body, figure(i, cut + 34, y + 22, 1020 - cut - 58, h - 44, stub[1]), `<g transform="rotate(${tilt} ${W / 2} ${y + h / 2})">`, "</g>");
  });
  return out + foot("#fff") + "</svg>";
}

function tiles(c: Card, art: Art): string {
  const n = c.items.length, y0 = 140, y1 = H - 90, hh = y1 - y0, g = 18, half = (W - 80 - g) / 2, big = hh * (n === 3 ? 0.52 : 0.38), set: [number, number, number, number][] =
    n === 1 ? [[40, y0, W - 80, hh]] : n === 2 ? [[40, y0, W - 80, (hh - g) / 2], [40, y0 + (hh + g) / 2, W - 80, (hh - g) / 2]] : n === 3 ? [[40, y0, W - 80, big], [40, y0 + big + g, half, hh - big - g], [40 + half + g, y0 + big + g, half, hh - big - g]]
    : n === 4 ? [0, 1, 2, 3].map(k => [40 + (k % 2) * (half + g), y0 + (k >> 1) * ((hh + g) / 2), half, (hh - g) / 2] as [number, number, number, number]) : [[40, y0, W - 80, big], ...[0, 1, 2, 3].map(k => [40 + (k % 2) * (half + g), y0 + big + g + (k >> 1) * ((hh - big) / 2), half, (hh - big - 2 * g) / 2] as [number, number, number, number])];
  const paint = turn([[FOREST, GOLD, INK, MINT, CLAY], [CLAY, MINT, FOREST, GOLD, INK], [GOLD, FOREST, SKY, CLAY, INK]], round(c)), inkOn = (b: string) => ([GOLD, MINT, SKY].includes(b) ? INK : "#fff");
  let out = open("#fffdf8") + top(c, INK);
  c.items.forEach((i, k) => {
    const [x, y, w, h] = set[k], bg = paint[k % paint.length], ink = inkOn(bg), wideOne = w > 700, s = h > 420 ? 104 : 78, name = wideOne ? 46 : 32, small = wideOne ? 32 : 24, max = wideOne ? 2 : 2, rows = rowsOf(i, c.now, small, w - 72, max), low = name + rows * small * 1.26 + 34;
    const fig = n === 1 ? figure(i, x + 40, y + s + 60, w - 80, h - low - s - 100, ink) : figure(i, wideOne ? x + s + 64 : x + 34 + s + 14, y + 26, wideOne ? w - s - 108 : w - s - 78, h - low - 40, ink);
    out += both(k, box(x, y, w, h, 34, bg) + logo(i, art, x + 34, y + 30, s) + words(i, c.now, x + 36, y + h - low, w - 72, name, small, max, ink, ink, ink).svg, fig);
  });
  return out + foot(INK) + "</svg>";
}

function bubbles(c: Card, art: Art): string {
  const n = c.items.length, sets: Record<number, [number, number, number][]> = { 1: [[540, 740, 440]], 2: [[366, 456, 304], [716, 958, 292]], 3: [[388, 470, 318], [775, 830, 262], [300, 1010, 248]], 4: [[330, 420, 262], [790, 560, 238], [300, 930, 238], [770, 1040, 226]], 5: [[318, 400, 246], [800, 440, 214], [540, 770, 206], [250, 1070, 204], [812, 1080, 214]] };
  const [bg, ...tint] = turn([[INK, GOLD, MINT, "#fff", SAND, SKY], [MINT, INK, "#fff", FOREST, GOLD, SAND], [GOLD, FOREST, "#fff", INK, MINT, SAND]], round(c)), dark = (b: string) => b === INK || b === FOREST; let out = open(bg) + `<g fill="none" stroke="${bg === INK ? "#fff" : INK}" stroke-opacity=".12" stroke-width="3">${[200, 340, 480, 620, 760, 900].map(r => `<circle cx="540" cy="740" r="${r}"/>`).join("")}</g>` + top(c, bg === INK ? "#fff" : INK);
  c.items.forEach((i, k) => {
    const [x, y, r] = sets[n][k], b = tint[k % tint.length], ink = dark(b) ? "#fff" : INK, s = r * 0.38, small = Math.max(21, r * 0.094), name = r * 0.145, w = r * 1.4;
    out += both(k, `<circle cx="${x + 8}" cy="${y + 14}" r="${r}" fill="#000" fill-opacity=".16"/><circle cx="${x}" cy="${y}" r="${r}" fill="${b}"/>` + logo(i, art, x - s / 2, y - r * 0.9, s) + words(i, c.now, x, y + r * 0.27, w, name, small, note(i, c.now) ? 2 : 3, ink, ink, ink, "middle").svg, figure(i, x - r * 0.8, y - r * 0.49, r * 1.6, r * 0.7, ink));
  });
  return out + foot(bg === INK ? "#fff" : INK) + "</svg>";
}

function receipt(c: Card, art: Art): string {
  const n = c.items.length, x = 130, w = 820, y0 = 150, ground = turn([GOLD, MINT, SAND, SKY], round(c)), rh = n === 1 ? 480 : n === 2 ? 300 : n === 3 ? 218 : n === 4 ? 172 : 144, h = 262 + n * rh + 158, from = Math.max(y0, y0 + (H - 76 - y0 - h) / 2), zig = (y: number, d: number) => Array.from({ length: 20 }, (_, k) => `L${(x + w - (k + 0.5) * w / 20).toFixed(1)} ${y + d}L${(x + w - (k + 1) * w / 20).toFixed(1)} ${y}`).join("");
  const dash = (y: number) => `<path d="M${x + 44} ${y}H${x + w - 44}" stroke="${INK}" stroke-width="3" stroke-dasharray="10 9"/>`, g = giant(title(c), from + 46, 104, w - 120);
  const lean = `<g transform="rotate(-1.6 540 750)">`; let out = open(ground) + top(c, INK) + lean + `<path d="M${x + 10} ${from + 16}H${x + w + 10}V${from + h + 16}H${x + 10}Z" fill="#000" fill-opacity=".16"/><path d="M${x} ${from}H${x + w}V${from + h}${zig(from + h, 20)}Z" fill="#fffdf8"/></g>` + part("word", lean + g.svg + "</g>") + lean + text(`${short(c.day)}, all from the shops' own pages`, 540, from + 206, "text", 28, GREY, `text-anchor="middle"`) + dash(from + 236);
  c.items.forEach((i, k) => { const y = from + 246 + k * rh, s = Math.min(n === 1 ? 130 : 92, rh - 44), tx = x + 44 + s + 22, fw = n === 1 ? 300 : 210, max = x + w - 44 - fw - 20 - tx, name = n > 3 ? 31 : 38, small = n > 3 ? 24 : n === 1 ? 36 : 28, lines = n === 1 ? 6 : n > 3 ? 2 : 3, rows = rowsOf(i, c.now, small, max, lines); out += "</g>" + both(k, logo(i, art, x + 44, y + (rh - s) / 2, s) + words(i, c.now, tx, y + (rh - name - rows * small * 1.24) / 2, max, name, small, lines, INK, GREY, CLAY).svg, figure(i, x + w - 44 - fw, y + 16, fw, rh - 32, INK), lean, "</g>") + lean; if (k < n - 1) out += `<path d="M${x + 44} ${y + rh}H${x + w - 44}" stroke="#d9dfdc" stroke-width="2"/>`; });
  const yb = from + 246 + n * rh; out += dash(yb + 8) + text("THANK YOU FOR LOOKING", 540, yb + 72, "poster", 58, INK, `text-anchor="middle"`) + text("radar4life.com", 540, yb + 118, "bold", 34, FOREST, `text-anchor="middle"`);
  return out + "</g></svg>";
}

function bands(c: Card, art: Art): string {
  const n = c.items.length, y0 = 150, y1 = H - 20, h = (y1 - y0) / n, lean = 46, paint = turn([[GOLD, FOREST, MINT, INK, SAND], [MINT, INK, GOLD, CLAY, PALE], [SKY, FOREST, SAND, CLAY, GOLD]], round(c)), inkOn = (b: string) => ([FOREST, INK, CLAY].includes(b) ? "#fff" : INK);
  let out = open("#fffdf8") + top(c, INK);
  c.items.forEach((i, k) => {
    const y = y0 + k * h, b = paint[k % paint.length], ink = inkOn(b), left = k % 2 === 0, fw = n === 1 ? W - 120 : 470, s = n > 3 ? 78 : 104, name = n > 3 ? 36 : 48, small = n > 3 ? 26 : 33, side = n > 3;
    const band = `<path d="M0 ${y + lean}L${W} ${y - (k ? lean : 0) + (k ? 0 : lean / 2)}V${H}H0Z" fill="${b}"/>`;
    if (n === 1) { out += both(k, band + logo(i, art, 60, y + 90, 150) + words(i, c.now, W / 2, y + 800, W - 160, 74, 46, 4, ink, ink, ink, "middle").svg, figure(i, 60, y + 270, fw, 470, ink)); return; }
    const fx = left ? 48 : W - 48 - fw, tx = left ? 48 + fw + 36 : 60, tw = W - fw - 156, rows = rowsOf(i, c.now, small, side ? tw - s - 20 : tw, 3), high = s + 14 + name + rows * small * 1.24, ty = y + (h - high) / 2 + 12;
    out += both(k, band + (side ? logo(i, art, tx, y + (h - s) / 2 + 8, s) + words(i, c.now, tx + s + 20, y + (h - name - rows * small * 1.24) / 2 + 8, tw - s - 20, name - 6, small - 2, 3, ink, ink, ink).svg : logo(i, art, tx, ty, s) + words(i, c.now, tx, ty + s + 14, tw, name, small, 3, ink, ink, ink).svg), figure(i, fx, y + 44, fw, h - 76, ink));
  });
  return out + "</svg>";
}

function cover(c: Card, art: Art): string {
  const n = c.items.length, p = PEOPLE[castOf(c)], ground = turn([MINT, GOLD, SKY, SAND, "#f1f4f2"], round(c)), tall = Math.min(940, p.h * 1.32, 720 * p.h / p.w), pw = tall * p.w / p.h, px = Math.max(W * 0.72 - pw / 2, W - pw - 10 - (p.w < 400 ? 60 : -60)), y0 = H - tall + 6;
  const masthead = Math.floor((W - 80) / wide("RADAR", "poster", 1)), cap = masthead * 0.686; let out = open(ground) + text("RADAR", 40, 44 + cap, "poster", masthead, FOREST) + part("star", person(art, px, y0, pw, tall)) + box(40, 44 + cap + 24, 430, 50, 12, INK) + text(`Free and cheap, ${short(c.day)}`, 58, 44 + cap + 58, "bold", fit(`Free and cheap, ${short(c.day)}`, "bold", 396, 28, 18), "#fff");
  const from = 44 + cap + 104, room = H - 96 - from; if (!n) { let ty = from + 10; const g = giant(wordOf(c), from + 6, 260, 520, 40, "start"); out += part("word", g.svg); ty = g.end + 50; let say = ""; for (const l of (c.lines ?? []).flatMap(l => wrap(l, "bold", 34, 460, 5))) { say += text(l, 44, ty, "bold", 34, INK); ty += 44; } out += part("item:0", say); return out + box(40, H - 86, 330, 58, 29, INK) + text("radar4life.com", 205, H - 47, "bold", 31, "#fff", `text-anchor="middle"`) + "</svg>"; }
  const rh = Math.min(n === 1 ? 640 : 330, room / n), small = n > 3 ? 23 : 29, name = n > 3 ? 31 : 40, tw = n > 3 ? 500 : 440;
  c.items.forEach((i, k) => {
    const y = from + (room - rh * n) / 2 + k * rh, lines = n === 1 ? 5 : n > 3 ? 1 : 2, rows = rowsOf(i, c.now, small, tw - 44, lines), wh = name + rows * small * 1.26 + 26, s = Math.min(84, rh - 46 - wh);
    if (n > 3) { // five: the figure on the left, shop and words beside it
      const q = 23, lines5 = note(i, c.now) ? 2 : 3, x5 = 236, w5 = tw - 214, r5 = rowsOf(i, c.now, q, w5, lines5); out += both(k, box(40, y + 4, tw, rh - 14, 24, "#fff", `fill-opacity=".95"`) + words(i, c.now, x5, y + (rh - 32 - r5 * q * 1.24) / 2 - 2, w5, 32, q, lines5, INK, GREY, CLAY).svg, figure(i, 58, y + 16, 160, rh - 38, CLAY)); return;
    }
    // The words stand on their own white slip, so they stay readable in front of any person.
    const fig = n === 1 ? figure(i, 62, y + s + 30, tw - 44, rh - 30 - wh - s - 24, CLAY) : figure(i, 60 + s + 20, y + 14, tw - s - 62, rh - 16 - wh - 14, CLAY, "start");
    out += both(k, box(40, y + 4, tw, rh - 16, 24, "#fff", `fill-opacity=".94"`) + logo(i, art, 60, y + 18, s) + words(i, c.now, 62, y + rh - 12 - wh, tw - 44, name, small, lines, INK, GREY, CLAY).svg, fig);
  });
  return out + box(40, H - 86, 330, 58, 29, INK) + text("radar4life.com", 205, H - 47, "bold", 31, "#fff", `text-anchor="middle"`) + "</svg>";
}

function scene(c: Card, art: Art): string {
  const n = c.items.length, rh = n > 3 ? 116 : n === 1 ? 330 : 168, said = n ? [] : (c.lines ?? []).flatMap(l => wrap(l, "text", 40, W - 120, 4)), low = n ? n * rh + 30 : said.length * 52 + 100, word = n ? 150 : 210, ph = Math.max(300, H - 40 - low - word - 60), g0 = giant(n ? title(c) : wordOf(c), 0, word), wordY = ph + 74, g = giant(n ? title(c) : wordOf(c), wordY, word);
  let out = open("#fffdf8") + part("photo", `<clipPath id="sc"><rect x="28" y="28" width="${W - 56}" height="${ph}" rx="46"/></clipPath><image href="data:image/jpeg;base64,${art.photo ?? ""}" x="28" y="28" width="${W - 56}" height="${ph}" preserveAspectRatio="xMidYMid slice" clip-path="url(#sc)"/>`) + box(52, 52, 300, 72, 36, "#fff") + mark(62, 60, 56) + text("Radar4Life", 130, 99, "bold", 32, INK) + box(W - 52 - 214, 52, 214, 72, 36, INK) + text(short(c.day), W - 52 - 107, 98, "bold", 28, "#fff", `text-anchor="middle"`) + part("word", g.svg.replaceAll(`fill="${INK}"`, `fill="${FOREST}"`));
  const y0 = wordY + g0.end + 26; if (!n) { let ty = y0 + 30, say = ""; for (const l of said) { say += text(l, 60, ty, "text", 40, INK); ty += 52; } return out + part("item:0", say) + text(c.go ?? "radar4life.com", 60, ty + 26, "bold", 38, FOREST) + "</svg>"; }
  const room = H - 26 - y0, h = Math.min(rh + 20, room / n);
  c.items.forEach((i, k) => { const y = y0 + k * h, s = Math.min(n === 1 ? 150 : 110, h - 30), fw = n === 1 ? 340 : 230, tx = 56 + s + 26, max = W - 56 - fw - 24 - tx, name = n > 3 ? 34 : n === 1 ? 60 : 42, small = n > 3 ? 25 : n === 1 ? 38 : 30, lines = n === 1 ? 4 : 2, rows = rowsOf(i, c.now, small, max, lines), [bg, ink] = CHIP[face(i).look]; if (k) out += `<path d="M56 ${y}H${W - 56}" stroke="#dfe6e2" stroke-width="2"/>`; out += both(k, logo(i, art, 56, y + (h - s) / 2, s) + words(i, c.now, tx, y + (h - name - rows * small * 1.24) / 2, max, name, small, lines, INK, GREY, CLAY).svg, box(W - 56 - fw, y + 12, fw, h - 24, 22, bg) + figure(i, W - 56 - fw + 16, y + 20, fw - 32, h - 40, ink)); });
  return out + "</svg>";
}

/** A departure board: shop names on flaps, the figure where the time would stand. */
function board(c: Card, art: Art): string {
  const n = c.items.length, ground = turn([GOLD, SKY, MINT, SAND], round(c)), g = giant(title(c), 132, 150), y0 = g.end + 40, y1 = H - 96, rh = Math.min(n === 1 ? 700 : 400, (y1 - y0 - 40) / n), high = rh * n + 40, from = y0 + (y1 - y0 - high) / 2, slab = "#1b2a3d";
  let out = open(ground) + top(c, INK) + part("word", g.svg) + box(36, from, W - 72, high, 34, INK) + `<g fill="#33445a">${[[62, from + 20], [W - 62, from + 20], [62, from + high - 20], [W - 62, from + high - 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6"/>`).join("")}</g>`;
  c.items.forEach((i, k) => {
    const y = from + 20 + k * rh, fw = n === 1 ? W - 160 : 262, name = shopOf(i).toUpperCase(), chars = [...name], cw = Math.min(n > 3 ? 36 : 46, (n === 1 ? W - 160 : W - 172 - fw) / chars.length), ch = cw * 1.42, small = n > 3 ? 25 : n === 1 ? 42 : 31, w = n === 1 ? W - 160 : W - 176 - fw, lines = n === 1 ? 4 : n > 3 ? 2 : 3, l = lay(i, small, w, lines), nt = note(i, c.now), wordsH = l.rows.length * l.px * 1.26 + (nt ? small * 1.35 : 0);
    const flaps = (x: number, at: number) => chars.map((q, j) => (q === " " ? "" : box(x + j * cw + 1.5, at, cw - 3, ch, 5, slab) + text(q, x + j * cw + cw / 2, at + ch * 0.76, "bold", cw * 0.98, "#fff", `text-anchor="middle"`))).join("") + `<path d="M${x} ${at + ch / 2}H${x + cw * chars.length}" stroke="${INK}" stroke-width="1.6" stroke-opacity=".55"/>`;
    if (k) out += `<path d="M72 ${y}H${W - 72}" stroke="#2a3b50" stroke-width="2"/>`;
    if (n === 1) { let ty = y + rh - wordsH - 24; let body = flaps(80, y + 34) + box(80, y + 34 + ch + 26, fw, rh - wordsH - ch - 116, 18, slab); for (const q of l.rows) { ty += l.px * 1.26; body += text(q, 80, ty, "text", l.px, "#d6dee8"); } if (nt) body += text(nt, 80, ty + small * 1.35, "bold", fit(nt, "bold", w, small, 18), GOLD); out += both(k, body, figure(i, 100, y + 34 + ch + 44, fw - 40, rh - wordsH - ch - 152, GOLD)); return; }
    const h0 = ch + 10 + wordsH; let ty = y + (rh - h0) / 2 + ch + 6, body = flaps(68, y + (rh - h0) / 2 - 2) + box(W - 68 - fw, y + 14, fw, rh - 28, 14, slab);
    for (const q of l.rows) { ty += l.px * 1.26; body += text(q, 70, ty, "text", l.px, "#d6dee8"); } if (nt) body += text(nt, 70, ty + small * 1.35, "bold", fit(nt, "bold", w, small, 16), GOLD);
    out += both(k, body, figure(i, W - 68 - fw + 14, y + 24, fw - 28, rh - 48, GOLD));
  });
  return out + foot(INK) + "</svg>";
}
/** Price tags on strings, hung from a rail at the top. */
function tags(c: Card, art: Art): string {
  const n = c.items.length, [bg, ...tint] = turn([[SAND, "#fffdf8", FOREST, GOLD, "#fffdf8", INK], [FOREST, "#fffdf8", GOLD, MINT, "#fffdf8", SAND], [SKY, GOLD, "#fffdf8", INK, "#fffdf8", FOREST]], round(c)), dark = (b: string) => [FOREST, INK, CLAY].includes(b), g = giant(title(c), 132, 130), rail = g.end + 34;
  // Middle, top and size of every tag; five hang in two rows, the lower strings run through the gaps.
  const top1 = rail + 70, room = H - 90 - top1, two = (room - 60) / 2, spots: [number, number, number, number][] = n === 1 ? [[540, top1, 620, Math.min(760, room)]] : n === 2 ? [[290, top1, 440, room - 130], [790, top1 + 120, 440, room - 130]] : n === 3 ? [[196, top1, 316, room - 170], [540, top1 + 150, 316, room - 170], [884, top1 + 40, 316, room - 170]] : n === 4 ? [[290, top1, 440, two], [790, top1 + 24, 440, two], [290, top1 + two + 40, 440, two], [790, top1 + two + 60, 440, two]] : [[190, top1, 312, two], [540, top1 + 16, 312, two], [890, top1, 312, two], [365, top1 + two + 50, 324, two], [715, top1 + two + 60, 324, two]];
  let out = open(bg) + top(c, dark(bg) ? "#fff" : INK) + part("word", dark(bg) ? g.svg.replaceAll(`fill="${INK}"`, `fill="${GOLD}"`) : g.svg) + box(-10, rail, W + 20, 12, 6, dark(bg) ? GOLD : INK);
  c.items.forEach((i, k) => {
    const [x, y, w, h] = spots[k], b = tint[k % tint.length], ink = dark(b) ? "#fff" : INK, warm = dark(b) ? GOLD : b === GOLD ? INK : CLAY, l = x - w / 2, cut = Math.min(46, w * 0.13), s = Math.min(n === 1 ? 130 : 84, h * 0.2), small = n === 1 ? 40 : n === 5 ? 23 : n === 3 ? 27 : 30, name = n === 1 ? 64 : n > 3 ? 32 : 40, lines = n === 1 ? 4 : n === 3 ? 5 : 3, rows = rowsOf(i, c.now, small, w - 48, lines), low = name + rows * small * 1.26 + 30, from = n === 4 && k > 1 ? spots[k - 2][1] + spots[k - 2][3] - 4 : rail + 6;
    const body = `<path d="M${x} ${from}V${y + 34}" stroke="${dark(bg) ? "#fff" : INK}" stroke-width="4" stroke-opacity=".75"/><path d="M${l + cut + 6} ${y + 12}H${l + w - cut + 6}L${l + w + 6} ${y + cut + 12}V${y + h + 12}H${l + 6}V${y + cut + 12}Z" fill="#000" fill-opacity=".14"/><path d="M${l + cut} ${y}H${l + w - cut}L${l + w} ${y + cut}V${y + h - 18}a18 18 0 0 1 -18 18H${l + 18}a18 18 0 0 1 -18 -18V${y + cut}Z" fill="${b}"/><circle cx="${x}" cy="${y + 34}" r="15" fill="${bg}" stroke="${dark(b) ? GOLD : "#c9d2cd"}" stroke-width="5"/>` + logo(i, art, x - s / 2, y + 60, s) + words(i, c.now, x, y + h - low, w - 48, name, small, lines, ink, dark(b) ? "#fff" : b === GOLD ? INK : GREY, warm, "middle").svg;
    out += both(k, body, figure(i, l + 22, y + 60 + s + 10, w - 44, h - low - s - 84, dark(b) ? GOLD : b === GOLD ? INK : FOREST));
  });
  return out + foot(dark(bg) ? "#fff" : INK) + "</svg>";
}

export function pictureSvg(c: Card, art: Art): string {
  const style = styleOf(c), svg = inStyle(style, c, art);
  // The two tightest looks hand a very long offer to a roomier one, which never stands next to them in the row.
  return svg.includes("…") && c.items.length && style !== "receipt" && style !== "tickets" ? inStyle(style === "bubbles" || style === "tags" || style === "bands" ? "tickets" : "receipt", c, art) : svg;
}
function inStyle(style: Style, c: Card, art: Art): string {
  switch (style) {
    case "tickets": return tickets(c, art); case "tiles": return tiles(c, art); case "bubbles": return bubbles(c, art); case "receipt": return receipt(c, art);
    case "board": return board(c, art); case "tags": return tags(c, art); case "bands": return bands(c, art); case "cover": return cover(c, art); case "scene": return scene(c, art);
    default: return cardSvg({ ...c, seed: ((n: number) => (n % 2 === 0 ? n + 1 : n - 1))(round(c)) }, art);
  }
}
