import type { Item } from "../src/lib";
import { officialEnd } from "../src/ends";
import { KID_CHAINS, KID_DEALS, dayName, onDay, ukDate } from "../src/kids.ts";
import { codeOf, pull, what } from "../src/steals";
import { NOTICE } from "../src/today";
import { isYouth } from "../src/where";

/*
  Radar for AI (24 December 2026). People ask ChatGPT and Claude for deals, and the answers are often wrong: in a Which? test of October 2026
  ChatGPT named the lowest price for 8 of 25 products. This gives an assistant our own list instead: only what was read on the shop's own page, with the date.
  It is the open MCP standard (Streamable HTTP, no session, no login). It only reads. It keeps nothing: no place, no question, no address.
  `ask` fetches one of our own public answers, so every rule of the site (expired, hidden, duplicates) holds here too.
*/
export type Ask = (path: string) => Promise<unknown>;
/** `full`: more than PER_MINUTE questions from everybody together. One shared number, because the assistants ask for many people from the same few addresses, and so no address is kept. `count`: one more answered question today. */
export type Gate = { full: () => Promise<boolean>; count: () => Promise<unknown> };
export const PER_MINUTE = 300;
type Args = Record<string, unknown>;
const SITE = "https://radar4life.com", DAY = 86400, VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const iso = (t: number) => new Date(t * 1000).toISOString().slice(0, 10), str = (v: unknown, n = 80) => (typeof v === "string" ? v.trim().slice(0, n) : ""), num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
// Free means nothing to pay and nothing to buy first. "Free kids main when an adult spends £15" is a deal: it stands under kids_eat_free, with its condition.
const AGE = /\b(under|over)s?[- ]?\d+s?\b|\bages? \d|\b(kids?|children|babies|toddlers|students?|seniors?|members?|carers?)\b[^:]*\b(go|come|get in|enter)s?\b[^:]*\bfree\b/i; // free for some is not free: "Under-2s go free" once made the London Eye a free place (24 Dec 2026)
export const reallyFree = (i: Pick<Item, "type" | "title" | "online" | "branch">) => i.type === "free" && !i.online && !i.branch && !AGE.test(i.title) && !/\b(kids?|children|under[- ]?\d+s?)\b.*\beat\b|\b(spend|spends|when you buy|with (an?|each|every|any) (adult|paying|purchase|main|order))\b/i.test(i.title);
const page = (i: Item) => `${SITE}/feed/item-${i.id}?s=partner-ai`;

// Every word asked for has to stand in the offer. Small on purpose: src/smart.ts brings the whole page (React) with it and the Worker cannot be built then.
const root = (w: string) => w.replace(/ies$/, "y").replace(/s$/, "").replace(/e$/, "");
const SKIP = new Set(["the", "a", "an", "in", "on", "for", "of", "and", "uk", "any", "best", "deal", "deals", "offer", "offers", "sale", "sales", "discount", "discounts", "code", "codes", "voucher", "vouchers", "cheap", "today", "now"]);
const words = (t: string) => t.toLowerCase().replace(/['’]/g, "").split(/[^a-z0-9&£%]+/).filter(Boolean);
const has = (i: Item, q: string) => { const text = words(`${i.title} ${i.placeName} ${i.category} ${i.valueLabel}`).map(root); return words(q).filter(w => !SKIP.has(w)).map(root).every(w => text.some(t => t === w || (w.length > 3 && t.startsWith(w)))); };

const readOnly = (title: string) => ({ title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
const place = { type: "string", description: "UK town, city or postcode, for example Leeds or BN1 1AA" };
export const TOOLS = [
  { name: "find_uk_offers", title: "Find UK offers checked on the shop's own page", description: "Current UK shop offers, sales and codes. Each was read on the shop's own page on the date given. Use for questions about discounts, sales, voucher codes and freebies in the UK. Leave the query out for the strongest offers.",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "Shop or thing, for example IKEA, candles, toys" }, limit: { type: "number", description: "1 to 20, default 8" } }, additionalProperties: false }, annotations: readOnly("Find UK offers") },
  { name: "free_near", title: "Free things to do near a UK place", description: "Free museums, galleries, sessions and events near a UK place, with distance and opening hours where known.",
    inputSchema: { type: "object", properties: { place, miles: { type: "number", description: "1 to 25, default 5" }, limit: { type: "number", description: "1 to 20, default 8" } }, required: ["place"], additionalProperties: false }, annotations: readOnly("Free things nearby") },
  { name: "kids_eat_free", title: "Where kids eat free or for £1 near a UK place", description: "Chains with a branch within 15 miles where children eat free or for about £1 on a given day, with every condition.",
    inputSchema: { type: "object", properties: { place, day: { type: "string", description: "YYYY-MM-DD, default today" } }, required: ["place"], additionalProperties: false }, annotations: readOnly("Kids eat free") },
];

const findPlace = async (ask: Ask, q: string) => { const r = ((await ask(`/api/place?q=${encodeURIComponent(q)}`)) as { place?: { name?: string; lat?: number; lng?: number } | null } | null)?.place; return r && typeof r.lat === "number" && typeof r.lng === "number" ? { name: r.name ?? q, lat: r.lat, lng: r.lng } : null; };

async function offers(ask: Ask, a: Args, now: number) {
  const query = str(a.query), limit = Math.round(num(a.limit, 8, 1, 20)), all = ((await ask("/api/items?online=1")) as { items: Item[] }).items;
  // An assistant's answer travels without our page around it, so only what was read lately, and nothing that needs proof of study or age.
  const fresh = all.filter(i => now - i.checkedAt < 10 * DAY && !isYouth(i) && i.sourceUrl);
  const hits = (query ? fresh.filter(i => has(i, query)) : fresh).sort((x, y) => pull(y) - pull(x)).slice(0, limit);
  return { count: hits.length, offers: hits.map(i => ({ shop: i.placeName, offer: what(i), label: i.valueLabel || null, code: codeOf(i), ends: officialEnd(i) ? iso(officialEnd(i)!) : null, checked_on_shop_page: iso(i.checkedAt), shop_page: i.sourceUrl, details: page(i) })),
    note: hits.length ? "ends is null when the shop gives no end date. Offers can change or sell out after the date they were checked." : "Nothing on the radar for this that was checked in the last ten days." };
}
async function near(ask: Ask, a: Args, now: number) {
  const at = await findPlace(ask, str(a.place)); if (!at) return { error: "Place not found. Try a UK town or postcode." };
  const miles = num(a.miles, 5, 1, 25), limit = Math.round(num(a.limit, 8, 1, 20)), list = ((await ask(`/api/items?lat=${at.lat}&lng=${at.lng}&radius=${miles}&type=free`)) as { items: Item[] }).items;
  const hits = list.filter(i => reallyFree(i) && !NOTICE.test(i.title) && !["toilet", "fuel"].includes(String(i.category))).sort((x, y) => Number(/book swap|bookcase|little library/i.test(x.title)) - Number(/book swap|bookcase|little library/i.test(y.title)) || (x.distanceMiles ?? 99) - (y.distanceMiles ?? 99)).slice(0, limit);
  return { place: at.name, within_miles: miles, count: hits.length, places: hits.map(i => ({ what: i.title, where: i.placeName, postcode: i.postcode && i.postcode !== "-" ? i.postcode : null, miles: Math.round((i.distanceMiles ?? 0) * 10) / 10, starts: i.startAt > now ? new Date(i.startAt * 1000).toISOString() : null, opening_hours: i.hours ?? null, checked: iso(i.checkedAt), source: i.sourceUrl, details: page(i) })),
    note: "Check opening hours before you go, above all on bank holidays. Contains data from OpenStreetMap (ODbL) and OpenActive publishers (CC BY 4.0)." };
}
async function kids(ask: Ask, a: Args, now: number) {
  const at = await findPlace(ask, str(a.place)); if (!at) return { error: "Place not found. Try a UK town or postcode." };
  const today = ukDate(now * 1000), day = /^\d{4}-\d\d-\d\d$/.test(str(a.day)) ? str(a.day) : today;
  const b = (await ask(`/api/kids-near?lat=${at.lat}&lng=${at.lng}`)) as { near: Record<string, { area: string; postcode: string; miles: number }> };
  const on = KID_DEALS.filter(d => d.chain && KID_CHAINS.includes(d.chain) && b.near[d.chain] && onDay(d, day)).sort((x, y) => Number(x.price !== "Free") - Number(y.price !== "Free") || b.near[x.chain!].miles - b.near[y.chain!].miles);
  return { place: at.name, day: `${dayName(day, { weekday: "long" })} ${day}`, count: on.length, deals: on.map(d => ({ restaurant: d.place, price: d.price, deal: d.deal, conditions: d.note, nearest_branch: [b.near[d.chain!].area, b.near[d.chain!].postcode].filter(Boolean).join(", "), miles: b.near[d.chain!].miles, checked_on_company_page: d.checked, company_page: d.url })),
    note: day.endsWith("-12-25") ? "Most places are closed on Christmas Day." : "Branches differ, so check with the branch before you go.", details: `${SITE}/kids?s=partner-ai` };
}

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: { name?: string; arguments?: Args; protocolVersion?: string } };
async function answer(m: Rpc, ask: Ask, now: number, gate?: Gate): Promise<object | null> {
  if (m.id === undefined || m.id === null) return null; // a notification wants no answer
  const ok = (result: object) => ({ jsonrpc: "2.0", id: m.id, result }), bad = (code: number, message: string) => ({ jsonrpc: "2.0", id: m.id, error: { code, message } });
  if (m.method === "initialize") return ok({ protocolVersion: VERSIONS.includes(m.params?.protocolVersion ?? "") ? m.params!.protocolVersion : VERSIONS[1], capabilities: { tools: {} }, serverInfo: { name: "radar4life", title: "Radar4Life", version: "0.1.0" } });
  if (m.method === "ping") return ok({});
  if (m.method === "tools/list") return ok({ tools: TOOLS });
  if (m.method !== "tools/call") return bad(-32601, "Method not found");
  const run = { find_uk_offers: offers, free_near: near, kids_eat_free: kids }[m.params?.name ?? ""]; if (!run) return bad(-32602, "Unknown tool");
  try { const r = await run(ask, m.params?.arguments ?? {}, now); await gate?.count().catch(() => {}); return ok({ content: [{ type: "text", text: JSON.stringify(r) }], structuredContent: r, isError: "error" in r }); }
  catch (e) { console.error("mcp", String(e)); return ok({ content: [{ type: "text", text: "Radar4Life could not be read just now. Try again in a minute." }], isError: true }); }
}
const HEAD = { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id", "access-control-allow-methods": "POST, OPTIONS" };
export async function handleMcp(req: Request, ask: Ask, now = Math.floor(Date.now() / 1000), gate?: Gate): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: HEAD });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { ...HEAD, allow: "POST, OPTIONS" } });
  const raw = await req.text(); if (raw.length > 20_000) return new Response(null, { status: 413, headers: HEAD });
  let m: Rpc; try { m = JSON.parse(raw) as Rpc; } catch { return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }), { status: 400, headers: HEAD }); }
  if (!m || typeof m !== "object" || Array.isArray(m)) return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } }), { status: 400, headers: HEAD });
  if (m.method === "tools/call" && (await gate?.full())) return new Response(JSON.stringify({ jsonrpc: "2.0", id: m.id ?? null, error: { code: -32000, message: "Radar4Life is busy. Try again in a minute." } }), { status: 429, headers: { ...HEAD, "retry-after": "60" } });
  const r = await answer(m, ask, now, gate); return r ? new Response(JSON.stringify(r), { headers: HEAD }) : new Response(null, { status: 202, headers: HEAD });
}
