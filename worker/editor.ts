import type { Env } from "./index";
import { answerFind, get, mayRead } from "./checker.ts";
import { abroad, quietPage, strength, worthy } from "./sniff.ts";
import { facts, pageText } from "./sweep.ts";
import type { Report } from "./departments";

/*
  The editor (24 December 2026, owner: "I want no task at all"). It answers the finds he used to tick himself.
  A find goes live only when the shop's page, opened a SECOND time at least 25 minutes later, still says the same sentence, and every question in `against` is answered well.
  In doubt it is left out: a good offer missed costs nothing, a wrong one costs trust. One report on an offer it published takes that offer off.
  Pausing it in the Office gives the ticking back to him.
*/
export type Found = { id: number; shop: string; url: string; line: string; figure: string; category: string; at: number };
type Mine = { title: string; label: string };
export type Call = { id: number; item: number | null; shop: string; line: string; yes: boolean; why: string; at: number };
export const SECOND_LOOK = 25 * 60, PER_DAY = 12, PER_SHOP = 2, AT_ONCE = 6, WEAK = 30;

const GROUP = /\b(students?|unidays|members?(?:hip)?|over[- ]?(?:55|60|65)s?|seniors?|silver screen\w*|pension\w*|carers?|teachers?|key workers?|new customers?|app[- ]only|in the app|universal credit|staff|trade (?:account|customers?)|business customers?)\b/i;
const HOOK = /\b(minimum spend|when you (?:spend|buy|show|join|sign)|with (?:the |your )?code|use code|enter code|subscri\w+|sign up|pre-?order|from \d+(?:st|nd|rd|th)? (?:january|february|march))\b/i;
const NOUN = "[a-z&'’][\\w&'’ ,-]{2,}", PCT = "\\d{1,2}% off";
/** Sentences that say what is cheaper and by how much, without anybody's help. Everything else is not clear enough for a machine to publish. */
const CLEAR = [
  new RegExp(`^(?:up to |extra )?${PCT} (?!your\\b|when\\b|with\\b|and\\b|or\\b|for\\b)${NOUN}$`, "i"), new RegExp(`^half price (?!on\\b|or\\b|and\\b)${NOUN}$`, "i"),
  new RegExp(`^\\d for (?:£\\d+(?:\\.\\d\\d)?|\\d) (?:on )?${NOUN}$`, "i"), new RegExp(`^save (?:up to )?(?:\\d{1,2}%|£\\d+) on ${NOUN}$`, "i"),
  new RegExp(`^buy (?:one|1),? get (?:one|1) (?:free|half price) (?:on|off) ${NOUN}$`, "i"), /^free (?:entry|tickets?) (?:to|for|at) [\w&'’ ,-]{4,}$/i,
  new RegExp(`^[\\w&'’ ]{0,40}\\b(?:sale|clearance)\\b(?: is (?:here|now on))?[\\s:,-]*(?:now )?(?:up to )?${PCT}(?: ${NOUN})?$`, "i"), new RegExp(`^(?:up to )?${PCT} (?:the |our )?[\\w ]*\\b(?:sale|clearance)$`, "i"),
];
const flat = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9£%]/g, "");
const rowsOf = (html: string) => html.replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ").replace(/<\/?(?:p|div|li|ul|h[1-6]|section|article|br|a|button|td|tr|figure|figcaption|label|option|header|footer|nav)\b[^>]*>/gi, "\n").split("\n").map(pageText).filter(Boolean);

/** Words in an address that name no goods of their own. */
const PLAIN = /^(?:offers?|deals?|sale|sales|all|shop|promotions?|promos?|discounts?|clearance|outlet|savings?|collections?|pages?|womens?|mens?|kids?|winter|summer|christmas|special|latest|current|today|category|categories|home|index|html?|for|and|the|\d+)$/;
const OFFERPAGE = /sale|offer|deal|clearance|outlet|promo|discount|saving|reduc|sample|free/i;
/**
  What the address and the sentence alone already say against a find (Muse's round of 24 December 2026). The same questions are asked again of what went live before,
  so a stricter rule also takes back what an older one let through.
*/
export function refuse(f: Pick<Found, "url" | "line">, t = Math.floor(Date.now() / 1000)): string | null {
  if (!worthy(f.line) || quietPage(f.url)) return "Bukan untuk semua orang";
  if (abroad(f.url)) return "Halaman untuk negara lain";
  if (/\b(?:alt|title|class|href|src)=|[<>{}"]/i.test(f.line)) return "Kalimatnya kurang jelas";
  if (/^\d+ for (?:£?\d+(?:\.\d\d)?) (?:on )?(?:mix (?:&|and|n) match|selected|everything|items?|lines?)$/i.test(f.line.trim())) return "Tidak jelas barangnya apa";
  const path = decodeURIComponent(new URL(f.url).pathname), d = new Date(t * 1000), md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  if (/black-?friday|cyber-?(?:monday|week)/i.test(path) && (md < 1101 || md > 1203)) return "Halaman acara yang sudah lewat";
  if (path.length > 1 && !OFFERPAGE.test(path)) return "Halamannya bukan halaman penawaran";
  // "4 for £15 Chicken" from the page about cupboard essentials: the visitor would not find it there.
  if (/^\d+ for /i.test(f.line)) { const last = path.split("/").filter(Boolean).pop() ?? "", own = last.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3 && !PLAIN.test(w)), said = f.line.toLowerCase(); if (own.length && !own.some(w => said.includes(w.replace(/s$/, "")))) return "Halamannya tentang barang lain"; }
  return null;
}
const page = (u: string) => u.toLowerCase().replace(/^https?:\/\/(?:www\.)?/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
/** Why this find may not go live by itself, in the owner's language. Null: it may. */
export function against(f: Pick<Found, "url" | "line" | "figure">, html: string, mine: Mine[]): string | null {
  const first = refuse(f); if (first) return first;
  if (abroad(f.url, html)) return "Harganya bukan dalam pound";
  if (strength(f) < WEAK) return "Potongannya terlalu kecil";
  if (!CLEAR.some(re => re.test(f.line))) return "Kalimatnya kurang jelas";
  const title = pageText(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? ""), rows = rowsOf(html), want = flat(f.line), at = rows.flatMap((r, k) => (flat(r).includes(want) ? [k] : []));
  // A line in pieces ("WINTER SALE" / "UP TO 50% OFF") is looked for across three rows.
  if (!at.length) rows.forEach((_, k) => { if (flat(rows.slice(k, k + 3).join(" ")).includes(want)) at.push(k); });
  if (!at.length) return "Sudah tidak ada saat dibaca kedua kali";
  if (GROUP.test(title) || GROUP.test(f.line)) return "Hanya untuk kelompok tertentu";
  // At least one place on the page where it stands without a string attached.
  if (!at.some(k => { const near = rows.slice(Math.max(0, k - 1), k + 4).filter(r => r.length < 260).join(" . "); return !GROUP.test(near) && !HOOK.test(near); })) return "Ada syarat khusus di dekatnya";
  const mineSale = mine.some(m => /\b(sale|clearance)\b/i.test(m.title)), x = facts(f.line, "");
  if (mineSale && /\b(sale|clearance)\b/i.test(f.line)) return "Sale toko ini sudah ada di radar";
  if (mine.some(m => facts(m.title, m.label).some(y => x.includes(y)))) return "Sudah ada di radar";
  return null;
}
/** The shop's own sentence, with a capital at the front and nothing else changed. */
export const asTitle = (line: string) => line.replace(/\s+/g, " ").trim().replace(/^./, c => c.toUpperCase());

const secs = () => Math.floor(Date.now() / 1000), day = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);
export async function edit(env: Env): Promise<{ live: number; out: number; pulled: number }> {
  const t = secs(), log: Call[] = JSON.parse((await env.DB.prepare("SELECT v FROM office_state WHERE k='editor'").first<{ v: string }>())?.v ?? "[]"), note = (c: Omit<Call, "at">) => log.unshift({ ...c, at: t });
  let live = 0, out = 0, pulled = 0;
  // Somebody (a visitor, or Muse on its daily round) pressed "No, it has gone" on an offer that no person has approved: off it goes.
  const bad = (await env.DB.prepare("SELECT f.id, f.shop, i.id item, i.title line FROM finds f JOIN items i ON i.id=f.item_id WHERE f.status='auto' AND i.hidden=0 AND EXISTS (SELECT 1 FROM reports r WHERE r.item_id=i.id)").all<{ id: number; shop: string; item: number; line: string }>()).results ?? [];
  // And whatever today's stricter rules would not have let through.
  const own = (await env.DB.prepare("SELECT f.id, f.shop, f.url, f.line raw, f.figure, i.id item, i.title line FROM finds f JOIN items i ON i.id=f.item_id WHERE f.status='auto' AND i.hidden=0").all<{ id: number; shop: string; url: string; raw: string; figure: string; item: number; line: string }>()).results ?? [], stand = new Set<string>();
  // One page carries one offer: the strongest stays.
  for (const o of own.sort((a, b) => strength({ line: b.raw, figure: b.figure } as Found) - strength({ line: a.raw, figure: a.figure } as Found))) {
    if (bad.some(b => b.item === o.item)) continue; const why = refuse({ url: o.url, line: o.raw }, t) ?? (stand.has(page(o.url)) ? "Halaman yang sama sudah dipakai" : null);
    if (!why) { stand.add(page(o.url)); continue; } await pull(env, o.item); note({ id: o.id, item: null, shop: o.shop, line: o.line, yes: false, why: `Ditarik: ${why.toLowerCase()}` }); pulled++;
  }
  for (const b of bad) { await pull(env, b.item); note({ id: b.id, item: null, shop: b.shop, line: b.line, yes: false, why: "Ditarik: dilaporkan salah" }); pulled++; }
  // A hand-checked offer that was reported once or twice, and that the shop's own page showed again after that: the report is answered.
  await env.DB.prepare("DELETE FROM reports WHERE item_id IN (SELECT i.id FROM items i JOIN offer_check c ON c.item_id=i.id WHERE i.source='curated' AND i.hidden=0 AND c.verdict='seen' AND (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id)<3 AND c.at>(SELECT MAX(created_at) FROM reports r WHERE r.item_id=i.id)) AND item_id NOT IN (SELECT item_id FROM finds WHERE status='auto' AND item_id IS NOT NULL)").run();

  const today = log.filter(c => c.yes && day(c.at) === day(t)).length, hosts = new Set<string>(), todo: Found[] = [];
  const all = ((await env.DB.prepare("SELECT id, shop, url, line, figure, category, at FROM finds WHERE status='new' AND at<=?").bind(t - SECOND_LOOK).all<Found>()).results ?? []).sort((a, b) => strength(b) - strength(a));
  for (const f of all) { let h = ""; try { h = new URL(f.url).host; } catch { /* no address: it is refused below */ } if (hosts.has(h) || todo.length >= AT_ONCE) continue; hosts.add(h); todo.push(f); }
  const pages = await Promise.all(todo.map(async f => { try { return (await mayRead(env, new URL(f.url))) ? await get(f.url, 1500000) : null; } catch { return null; } }));
  for (let k = 0; k < todo.length; k++) {
    const f = todo[k], p = pages[k];
    // All finds of the same page are answered from the same reading.
    for (const g of all.filter(x => x.url === f.url)) {
      const no = async (why: string) => { if (await answerFind(env, g.id, false, "")) { out++; note({ id: g.id, item: null, shop: g.shop, line: g.line, yes: false, why }); } };
      if (!p || p.status !== 200) { if (p?.status === 404 || p?.status === 410) await no("Halamannya sudah dihapus"); else if (g.at < t - 2 * 86400) await no("Halamannya tidak bisa dibaca lagi"); continue; }
      const mine = (await env.DB.prepare("SELECT title, value_label label FROM items WHERE hidden=0 AND end_at>? AND lower(place_name)=lower(?)").bind(t, g.shop).all<Mine>()).results ?? [];
      const own = (await env.DB.prepare("SELECT COUNT(*) n FROM finds f JOIN items i ON i.id=f.item_id WHERE f.status='auto' AND i.hidden=0 AND i.end_at>? AND lower(f.shop)=lower(?)").bind(t, g.shop).first<{ n: number }>())?.n ?? 0;
      const why = (abroad(p.url) ? "Halaman untuk negara lain" : null) ?? against(g, p.text, mine) ?? (stand.has(page(g.url)) ? "Halaman yang sama sudah dipakai" : null) ?? (own >= PER_SHOP ? "Toko ini sudah cukup terwakili" : null);
      if (why) { await no(why); continue; }
      if (today + live >= PER_DAY) continue; // the rest waits for tomorrow, strongest first
      if (!(await answerFind(env, g.id, true, asTitle(g.line)))) continue;
      const item = (await env.DB.prepare("UPDATE finds SET status='auto' WHERE id=? RETURNING item_id").bind(g.id).first<{ item_id: number }>())?.item_id ?? null;
      stand.add(page(g.url)); live++; note({ id: g.id, item, shop: g.shop, line: asTitle(g.line), yes: true, why: "Terbaca dua kali di halaman tokonya" });
    }
  }
  const kept = log.slice(0, 60), wait = (await env.DB.prepare("SELECT COUNT(*) n FROM finds WHERE status='new'").first<{ n: number }>())?.n ?? 0, up = kept.filter(c => c.yes && day(c.at) === day(t)).length, no = kept.filter(c => !c.yes && day(c.at) === day(t));
  const why = new Map<string, number>(); for (const c of no) why.set(c.why, (why.get(c.why) ?? 0) + 1);
  const r: Report = { at: t, level: "ok", line: `Hari ini ${up} ditayangkan, ${no.length} ditolak, ${wait} masih dinilai`, steps: [], facts: [["Ditayangkan hari ini", String(up)], ["Ditolak hari ini", String(no.length)], ["Masih dinilai", String(wait)], ["Batas per hari", String(PER_DAY)]],
    listName: why.size ? "Alasan menolak, hari ini" : undefined, list: [...why].sort((a, b) => b[1] - a[1]).map(([t, n]) => ({ t, s: `${n} temuan` })) };
  const save = env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v");
  await env.DB.batch([save.bind("editor", JSON.stringify(kept)), save.bind("dept:editor", JSON.stringify(r))]);
  return { live, out, pulled };
}
/** Takes an offer off that the editor published. It stays in the table as hidden, so the same sentence never comes back. */
export async function pull(env: Env, item: number): Promise<boolean> {
  const r = await env.DB.prepare("UPDATE items SET hidden=1 WHERE id=? AND id IN (SELECT item_id FROM finds WHERE status='auto')").bind(item).run();
  return r.meta.changes > 0;
}
/** What went live without a person during the last three days. Public facts only: this is the list Muse reads on its daily round. */
export async function fresh(env: Env) {
  const t = secs(), rows = (await env.DB.prepare("SELECT i.id, i.title, i.place_name shop, i.value_label label, i.source_url page, i.created_at at FROM finds f JOIN items i ON i.id=f.item_id WHERE f.status='auto' AND i.hidden=0 AND i.end_at>? AND i.created_at>? ORDER BY i.created_at DESC LIMIT 40").bind(t, t - 3 * 86400).all<{ id: number; title: string; shop: string; label: string; page: string; at: number }>()).results ?? [];
  return rows.map(r => ({ shop: r.shop, offer: r.title, label: r.label, shopPage: r.page, ourPage: `https://radar4life.com/feed/item-${r.id}`, added: new Date(r.at * 1000).toISOString() }));
}
