import type { Item } from "../src/lib";
import { shutNote, weekOf, type KidPick } from "../src/kidsWeek";
import { PEOPLE, THINGS, fit, giant, logo, mark, person, text, turn, wide, wrap, type Art } from "./card";

/* The picture for one city: "Kids eat free in Leeds" and this week's places, tall enough for a phone, readable in a chat. No meals and no children in it. */
const W = 1080, H = 1350, INK = "#0b1626", FOREST = "#006c4d", GOLD = "#c69a3f", GREY = "#46566a";
const GROUNDS = ["#ffd073", "#b9ead4", "#a9dcf0", "#f8dfc8"], STARS = ["corgi2", "jump", "corgi", "hoodie", "wow"];
export const kidStar = (seed: number) => turn(STARS, seed);
/** Icons are looked up by shop, as for the other pictures. */
export const kidItems = (picks: KidPick[]): Item[] => picks.slice(0, 5).map((p, k) => ({ id: k + 1, placeName: p.d.place.replace(/ (Café|Restaurant)$/, ""), title: p.d.deal, sourceUrl: p.d.site ?? p.d.url, website: p.d.site ?? null }) as unknown as Item);

export function kidsSvg(city: string, slug: string, today: string, picks: KidPick[], art: Art, seed: number): string {
  const items = kidItems(picks), cw = 150, tx = 72 + 92 + 22, max = W - 72 - cw - 24 - tx, all = picks.slice(0, 5);
  // The largest letters with which four places (or all, when there are fewer) fit with every condition written out. The rest is counted, never squeezed.
  const lay = (q: number, r: number) => { let high = 0; const out = []; for (const [k, p] of all.entries()) {
    const at = [p.when, p.end, `Nearest: ${p.where}`].filter(Boolean).join(" · "), deal = wrap(p.d.deal, "bold", q, max, 9), note = wrap(p.d.note, "text", r, max, 9), near = wrap(at, "text", r, max, 9), h = 54 + deal.length * (q + 6) + (note.length + near.length) * (r + 5) + 18;
    if (high + h > 770) break; out.push({ p, k, deal, note, near, h }); high += h; } return { rows: out, high, q, r }; };
  const { rows: shown, high, q, r } = [[30, 27], [28, 25], [26, 23], [24, 21]].map(([a, b]) => lay(a, b)).find(l => l.rows.length >= Math.min(4, all.length)) ?? lay(24, 21), low = shown.filter(x => x.p.d.price !== "Free").map(x => x.p.d.price);
  const more = picks.length - shown.length, foot = 104, py = H - foot - high - 20, bg = turn(GROUNDS, seed), who = kidStar(seed), s = THINGS[who] ?? PEOPLE[who];
  const tall = Math.min(py - 60, s.h * 1.1), pw = tall * s.w / s.h, px = Math.min(W - pw - 10, W - 210 - pw / 2), room = Math.min(330, py - 250), g = giant("KIDS EAT FREE", 132, room, 610, 48, "start");
  const label = `in ${city}${low.length ? `, or from ${low.includes("95p") ? "95p" : "£1"}` : ""}`, lp = fit(label, "bold", 540, 50, 26), ly = Math.min(py - 86, g.end + 28);
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${bg}"/><g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3">${[150, 260, 370, 480, 590].map(c => `<circle cx="${W - 210}" cy="${py - 120}" r="${c}"/>`).join("")}</g>`;
  out += mark(48, 36, 60) + text("Radar4Life", 122, 78, "bold", 34, INK) + person(art, px, py + 14 - tall, pw, tall) + g.svg;
  out += `<rect x="48" y="${ly}" width="${wide(label, "bold", lp) + 48}" height="${lp + 26}" rx="${(lp + 26) / 2}" fill="${INK}"/>` + text(label, 72, ly + lp * 0.88 + 9, "bold", lp, "#fff");
  out += `<rect x="40" y="${py}" width="${W - 80}" height="${high + 12}" rx="40" fill="#fff"/>`; let y = py + 6;
  for (const { p, k, deal, note, near, h } of shown) {
    if (k) out += `<path d="M72 ${y}H${W - 72}" stroke="#e3e8ee" stroke-width="2"/>`;
    out += logo(items[k], art, 72, y + (h - 92) / 2, 92); let ty = y + 22 + 26; out += text(p.d.place, tx, ty, "bold", fit(p.d.place, "bold", max, 33, 22), INK); ty += 4;
    for (const l of deal) out += text(l, tx, (ty += q + 6), "bold", q, FOREST); for (const l of note) out += text(l, tx, (ty += r + 5), "text", r, GREY); for (const l of near) out += text(l, tx, (ty += r + 5), "text", r, INK);
    const free = p.d.price === "Free", ch = Math.min(110, h - 44), cy = y + (h - ch) / 2, from = /from 95p/i.test(p.d.deal), word = free ? "FREE" : p.d.price, wp = fit(word, "poster", cw - 26, 66, 30);
    out += `<rect x="${W - 72 - cw}" y="${cy}" width="${cw}" height="${ch}" rx="18" fill="${free ? FOREST : GOLD}"/>` + text(word, W - 72 - cw / 2, cy + ch / 2 + wp * 0.34 + (from ? 13 : 0), "poster", wp, free ? "#fff" : INK, `text-anchor="middle"`) + (from ? text("from", W - 72 - cw / 2, cy + 30, "bold", 24, INK, `text-anchor="middle"`) : ""); y += h;
  }
  const say = [weekOf(today).label + ".", shutNote(today) || "Check with the branch before you go."].join(" "), url = `${more > 0 ? `${more} more at ` : ""}radar4life.com/kids/${slug}`;
  return out + text(url, 56, H - 60, "bold", fit(url, "bold", W - 112, 34, 22), INK) + text(say, 56, H - 25, "text", fit(say, "text", W - 112, 25, 18), INK) + "</svg>";
}
