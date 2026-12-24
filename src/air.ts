import type { Item } from "./lib";
import { codeOf, endWords, face, mayStand, pull, what } from "./steals";
import { officialEnd } from "./ends";
import { titleDays, ukClock } from "./today";
import { cat6Of } from "./categories";
import { CHANNEL_RULES as RULE } from "./channelRules";
import { type DayPost, momentOf } from "./dayPosts";
import { ask, hook, opener, share, signs } from "./hooks";

// What we send out: five offers each morning, and single new ones during the day. Used by the Worker (choosing, Telegram) and the Office (picture, WhatsApp text).
const QUIET = /\b(tena|incontinence|period|dog|cat|puppy|kitten|pets?|litter|felix|adventuros|railcard|partner vouchers?|meerkat|members?)\b/i;
/** "Sale up to 50% off" names no thing: the figure has already said it. */
export const bare = (i: Item) => !/\b(first|when you|spend|over £|members?)\b/i.test(i.title) && !/[a-z]{4,}/i.test(i.title.replace(/\(.*?\)/g, "").replace(/\b(winter|summer|sale|save|saving|clearance|extra|most|items?|price|half|less|with|from|your|first|order|everything|offer|code)\b/gi, " "));
const kind = (i: Item) => (bare(i) ? "sale" : /\bveg(etables)?\b/i.test(i.title) ? "veg" : /\bsamples?\b/i.test(i.title) ? "sample" : `#${i.id}`);
const mix = (id: number, day: string) => { let h = 2166136261; for (const c of `${id}:${day}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) % 1000 / 1000; };
/** From Christmas Day on, "Christmas veg 1p" is yesterday's news. */
const over = (md: string) => md >= "12-25" || md < "10-01";
/** An offer for certain weekdays is only sent on one of them. */
export const forDay = (i: Item, now: number) => (titleDays(`${i.title} ${i.valueLabel}`)?.includes(ukClock(now).day) ?? true) && !(/\b(christmas|festive|xmas|advent)\b/i.test(`${i.title} ${i.valueLabel}`) && over(ukClock(now).date.slice(5)));
/** What may go out at all: seen on the shop's own page in the last four days, for everybody, no pack or other product to buy first, not only for pets. */
export const maySend = (i: Item, now: number) => i.online === true && mayStand(i, now) && !QUIET.test(`${i.title} ${i.placeName}`) && forDay(i, now) && now - i.checkedAt < RULE.seenWithinDays * 86400;
/** Five for the day: the strongest, different shops, at most two about food, one with a code when there is one, what ends soon a step ahead. `aired` are the ones sent in the last days. */
export function five(items: Item[], day: string, now: number, aired: ReadonlySet<number> = new Set()): Item[] {
  const ok = items.filter(i => maySend(i, now) && pull(i) >= 28 && (officialEnd(i) ?? Infinity) > now + 10 * 3600);
  const rank = (i: Item) => { const e = officialEnd(i); return pull(i) + mix(i.id, day) * 34 + (e != null && e - now < 3 * 86400 ? 16 : 0) + (i.ogImageUrl ? 6 : 0) - (aired.has(i.id) ? 200 : 0); };
  const list = ok.map(i => [i, rank(i)] as const).sort((a, b) => b[1] - a[1]).map(x => x[0]), out: Item[] = [], shops = new Set<string>(), kinds = new Set<string>();
  const add = (i: Item) => { const s = i.placeName.toLowerCase(), k = kind(i); if (out.length >= RULE.five || shops.has(s) || (k === "sale" ? out.filter(x => kind(x) === "sale").length >= 2 : kinds.has(k)) || (cat6Of(i) === "food" && out.filter(x => cat6Of(x) === "food").length >= 2)) return; shops.add(s); kinds.add(k); out.push(i); };
  const code = list.find(i => codeOf(i) && face(i).tag.big !== "Code"); if (code) add(code);
  list.forEach(add);
  // Something to buy or a day out opens the list, not food and not the code.
  return out.sort((a, b) => Number(cat6Of(a) === "food") - Number(cat6Of(b) === "food") || Number(!!codeOf(a)) - Number(!!codeOf(b)));
}
export const figure = (i: Item) => { const { tag, was } = face(i); return [tag.pre, tag.big, tag.post].filter(Boolean).join(" ") + (was ? ` (was ${was})` : ""); };
export const shopOf = (i: Item) => i.placeName.split(",")[0];
export const dayText = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" });
export type Style = "wa" | "tg" | "plain";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const bold = (s: string, st: Style) => (st === "tg" ? `<b>${esc(s)}</b>` : st === "wa" ? `*${s.replace(/\*/g, "")}*` : s);
const say = (s: string, st: Style) => (st === "tg" ? esc(s) : s);
/** `ref` ("post-7") tells our server which picture the link shows when WhatsApp or another app previews it. Telegram gets the picture itself. */
const link = (path: string, st: Style, ref = "") => `https://radar4life.com${path}?s=social-${st === "tg" ? "telegram" : st === "wa" ? "whatsapp" : "instagram"}${ref && st === "wa" ? `&c=${ref}` : ""}`;
/** The bold line has said the figure: "Up to 60% off clothing sale" goes on with "Clothing sale". Anything else stays whole. */
export const rest = (title: string, fig: string) => {
  const r = /\d/.test(fig) && title.toLowerCase().startsWith(fig.toLowerCase() + " ") ? title.slice(fig.length).trim() : "";
  return /[a-z]{4,}/i.test(r) ? r[0].toUpperCase() + r.slice(1) : title;
};
/** What stands under the bold line: the offer in its own words, then the code and the last day. */
const detail = (i: Item, st: Style, now: number) => {
  const c = codeOf(i), e = endWords(i, now), title = bare(i) ? "" : rest(what(i).replace(/\s*\(was £[\d.,]+\)/, ""), figure(i));
  return [title && say(title, st), [c && `Code ${st === "tg" ? `<code>${esc(c)}</code>` : st === "wa" ? "`" + c + "`" : c}`, e && say(e, st)].filter(Boolean).join(" · ")].filter(Boolean).join("\n");
};
/** A sale that names no thing says at least that it is a sale: "½ price sale". */
const head = (i: Item, st: Style) => bold(`${shopOf(i)}: ${figure(i)}${bare(i) && /\bsale\b/i.test(i.title) && !/\bsale\b/i.test(figure(i)) ? " sale" : ""}`, st);
export const morning = (items: Item[], day: string, st: Style, now: number) => {
  const s = signs(items, day);
  return `${bold(opener(day, items.length), st)} 🎯\n\n${items.map((i, n) => { const d = detail(i, st, now); return `${s[n]} ${head(i, st)}${d ? `\n${d}` : ""}`; }).join("\n\n")}\n\n${say(ask(day), st)}\n\nEach one checked on the shop's own page.\n${st === "plain" ? "More at radar4life.com, link in bio" : `More near you: ${link("/", st, `day-${day}`)}`}`;
};
/** One offer, one hook, one link: the post people forward. */
export const single = (i: Item, day: string, st: Style, now: number, ref = "") => { const h = hook(i, day), d = detail(i, st, now); return `${bold(h.line, st)} ${h.emoji}\n\n${head(i, st)}${d ? `\n${d}` : ""}\n\n${st === "plain" ? "radar4life.com, link in bio" : `${bare(i) ? "See what's in the sale" : "Grab it here"}: ${link(`/feed/item-${i.id}`, st, ref)}`}\n\n${say(share(i, day), st)}`; };
/** What one sweep brought: one find gets the single post, two or three stand together. */
export const landed = (items: Item[], day: string, st: Style, now: number, ref = "") => {
  if (items.length === 1) return single(items[0], day, st, now, ref);
  const s = signs(items, day);
  return `${bold(landedTitle(items.length), st)} 📡\n\n${items.map((i, n) => { const d = detail(i, st, now); return `${s[n]} ${head(i, st)}${d ? `\n${d}` : ""}`; }).join("\n\n")}\n\n${say(ask(day), st)}\n\n${st === "plain" ? "More at radar4life.com, link in bio" : `More finds: ${link("/online", st, ref)}`}`;
};
export const landedTitle = (n: number) => `Just landed: ${n} new finds`;
/** Up to three offers that belong to a special day; sale days carry their list instead of single offers. */
export function forTheDay(items: Item[], p: DayPost, now: number): Item[] {
  const ok = items.filter(i => maySend(i, now) && (officialEnd(i) ?? Infinity) > now + 6 * 3600), words = momentOf(p)?.words, shops = new Set<string>();
  const fit = p.key.startsWith("christmas-") ? ok : words && !["christmas", "boxing", "newyear"].includes(p.moment) ? ok.filter(i => words.test(i.title) || (["valentine", "mothers"].includes(p.moment) && /\b(flowers?|bouquets?|cards?|gifts?|candles?|chocolates?)\b/i.test(i.title) && !/^free\b/i.test(i.title))) : [];
  return fit.sort((a, b) => Number(bare(a)) - Number(bare(b)) || Number(cat6Of(a) === "food") - Number(cat6Of(b) === "food") || pull(b) - pull(a)).filter(i => { const k = i.placeName.toLowerCase(), v = kind(i); if (shops.has(k) || shops.has(v)) return false; shops.add(k); shops.add(v); return true; }).slice(0, 3);
}
export const special = (p: DayPost, items: Item[], day: string, st: Style, now: number, ref = "") => {
  const s = signs(items, day);
  return `${bold(p.hook, st)} ${p.emoji}\n\n${p.lines.filter(l => items.length || !l.endsWith(":")).map(l => say(l, st)).join("\n")}${items.map((i, n) => { const d = detail(i, st, now); return `\n\n${s[n]} ${head(i, st)}${d ? `\n${d}` : ""}`; }).join("")}\n\n${st === "plain" ? "radar4life.com, link in bio" : `${p.go}: ${link(p.to, st, ref)}`}`;
};
/** The star of the day: the strongest of the five that says what it is about. */
export const starOf = (items: Item[]): Item | undefined => [...items].sort((a, b) => Number(bare(a)) - Number(bare(b)) || Number(cat6Of(a) === "food") - Number(cat6Of(b) === "food") || pull(b) - pull(a))[0];
