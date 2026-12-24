import type { Item } from "../src/lib";
import { shutNote, weekOf, type KidPick } from "../src/kidsWeek";
import { fit, logo, mark, text, wide, wrap, type Art } from "./card";

/* The picture for one city: "Kids eat FREE in Leeds" as a book of tickets with a stamp (Muse's design B, chosen by the owner on 24 December 2026;
   he turned down the full-width photo with poster capitals as too much like a magazine). Shapes, words and shop icons only: no photo, no meal, no people. */
const W = 1080, H = 1350, INK = "#0b1626", FOREST = "#006c4d", MINT = "#8fe3c4", RING = "#5fcaa4", GOLD = "#e3b04b", BRONZE = "#7c5714", GREY = "#46566a";
export const spark = (x: number, y: number, s: number, c: string) => `<path d="M${x} ${y - s}Q${x + s * 0.16} ${y - s * 0.16} ${x + s} ${y}Q${x + s * 0.16} ${y + s * 0.16} ${x} ${y + s}Q${x - s * 0.16} ${y + s * 0.16} ${x - s} ${y}Q${x - s * 0.16} ${y - s * 0.16} ${x} ${y - s}Z" fill="${c}"/>`;
export const rings = (x: number, y: number, r: number[]) => `<g fill="none" stroke="${RING}" stroke-opacity=".55" stroke-width="22">${r.map(q => `<circle cx="${x}" cy="${y}" r="${q}"/>`).join("")}</g>`;
/** A rubber stamp with one or two lines. */
function stamp(cx: number, cy: number, turn: number, word: string, over: string, ink: string): string {
  const px = fit(word, "bold", 122, 46, 24), h = over ? 104 : 84;
  return `<g transform="rotate(${turn} ${cx} ${cy})"><rect x="${cx - 76}" y="${cy - h / 2}" width="152" height="${h}" rx="16" fill="none" stroke="${ink}" stroke-width="6"/><rect x="${cx - 66}" y="${cy - h / 2 + 10}" width="132" height="${h - 20}" rx="9" fill="none" stroke="${ink}" stroke-width="2"/>${over ? text(over, cx, cy - 12, "bold", 24, ink, `text-anchor="middle"`) : ""}${text(word, cx, cy + px * 0.35 + (over ? 14 : 0), "bold", px, ink, `text-anchor="middle"`)}</g>`;
}
/** Icons are looked up by shop, as for the other pictures. */
export const kidItems = (picks: KidPick[]): Item[] => picks.slice(0, 5).map((p, k) => ({ id: k + 1, placeName: p.d.place.replace(/ (Café|Restaurant)$/, ""), title: p.d.deal, sourceUrl: p.d.site ?? p.d.url, website: p.d.site ?? null }) as unknown as Item);

export function kidsSvg(city: string, slug: string, today: string, picks: KidPick[], art: Art): string {
  const items = kidItems(picks), tx = 176, max = 640, cut = 838, gap = 14, top = 414, room = H - 116 - top, all = picks.slice(0, 5);
  // The largest letters with which three places (or all, when there are fewer) fit with every condition written out. The rest is counted, never squeezed.
  const lay = (q: number, r: number) => { let high = 0; const rows = []; for (const [k, p] of all.entries()) {
    const at = [p.where, p.when === "Every day" ? "" : p.when, p.end].filter(Boolean).join(" · "), deal = wrap(p.d.deal, "bold", q, max, 9), note = wrap(p.d.note, "text", r, max, 9), place = wrap(at, "bold", r + 1, max - 26, 9), h = 68 + deal.length * (q + 7) + note.length * (r + 6) + 10 + place.length * (r + 7) + 24;
    if (high + h > room) break; rows.push({ p, k, deal, note, place, h }); high += h + gap; } return { rows, high: high - gap, q, r }; };
  const { rows, high, q, r } = [[32, 28], [30, 26], [28, 25], [27, 24], [25, 22]].map(([a, b]) => lay(a, b)).find(l => l.rows.length >= Math.min(3, all.length)) ?? lay(23, 20);
  const free = picks.some(p => p.d.price === "Free"), word = free ? "FREE" : "for £1", ww = wide(word, "bold", 178), cx = 46 + ww + 30, name = `in ${city}`, np = fit(name, "bold", W - 36 - cx, 96, 40), more = picks.length - rows.length;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${MINT}"/>${rings(1040, 230, [120, 220, 320])}${mark(48, 44, 68)}${text("Radar4Life", 134, 90, "bold", 37, INK)}`;
  out += text("Kids eat", 48, 210, "bold", 84, INK) + text(word, 46, 352, "bold", 178, FOREST) + `<rect x="50" y="370" width="${ww - 8}" height="15" rx="7.5" fill="${GOLD}"/>` + text(name, cx, 352, "bold", np, INK) + spark(905, 178, 34, GOLD) + spark(985, 235, 19, INK);
  let y = top + Math.max(0, Math.min(34, (room - high) / 2));
  for (const { p, k, deal, note, place, h } of rows) {
    out += `<path d="M72 ${y}H${cut - 20}a20 18 0 0 0 40 0H1008a32 32 0 0 1 32 32V${y + h - 32}a32 32 0 0 1-32 32H${cut + 20}a20 18 0 0 0-40 0H72a32 32 0 0 1-32-32V${y + 32}a32 32 0 0 1 32-32Z" fill="#fff"/><path d="M${cut} ${y + 38}V${y + h - 34}" stroke="${MINT}" stroke-width="7" stroke-linecap="round" stroke-dasharray="0.1 19"/>` + logo(items[k], art, 70, y + 28, 86) + text(p.d.place, tx, y + 58, "bold", fit(p.d.place, "bold", max, 40, 24), INK);
    let ty = y + 68; for (const l of deal) out += text(l, tx, (ty += q + 7), "bold", q, FOREST); for (const l of note) out += text(l, tx, (ty += r + 6), "text", r, GREY);
    ty += 10; out += `<circle cx="${tx + 7}" cy="${ty + r * 0.78 + 1}" r="7" fill="${GOLD}"/>`; for (const l of place) out += text(l, tx + 26, (ty += r + 7), "bold", r + 1, INK);
    const from = /from 95p/i.test(p.d.deal); out += stamp(942, y + h / 2, [-9, 7, -6, 8, -7][k], p.d.price === "Free" ? "FREE" : p.d.price, from ? "from" : "", p.d.price === "Free" ? FOREST : BRONZE); y += h + gap;
  }
  const say = [weekOf(today).label + ".", shutNote(today) || "Check with the branch before you go."].join(" "), url = `${more > 0 ? `${more} more at ` : ""}radar4life.com/kids/${slug}`;
  return out + text(url, 48, H - 60, "bold", fit(url, "bold", W - 96, 37, 22), INK) + text(say, 48, H - 24, "text", fit(say, "text", W - 96, 25, 18), INK) + "</svg>";
}
