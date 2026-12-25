import type { Env } from "./index";
import { allowedByRobots, judge, type Verdict } from "./sweep.ts";
import { decide } from "./decide.ts";
import { branchItemId, liveOffers, readBranchItemId } from "./chains.ts";
import { quietPage, sniff, worthy } from "./sniff.ts";
import { shelf } from "../src/shelf.ts";

const now = () => Math.floor(Date.now() / 1000);

/*
  The checker: opens the shop's own page of every offer we checked by hand and looks whether it still says the same.
  - Seen: the offer gets today's date, so "Checked" is true and it stays in the shop window.
  - Gone (page removed or it says the offer ended) or, for a page we could read before, the figure missing: twice, at least 20 hours apart, and the offer is put away (hidden = 4). It comes back by itself when the page shows it again.
  - Missing on a page we never managed to read, or unreadable (drawn by JavaScript, closed to robots): nothing changes; the Office lists it for a look by hand.
  One page per shop per run, once a day at most, under our own name, and never a page that robots.txt closes to us.
*/
export const CHECK_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS offer_check (item_id INTEGER PRIMARY KEY, at INTEGER NOT NULL, verdict TEXT NOT NULL, ok_at INTEGER, bad INTEGER NOT NULL DEFAULT 0, bad_at INTEGER, note TEXT)`,
  `CREATE TABLE IF NOT EXISTS finds (id INTEGER PRIMARY KEY AUTOINCREMENT, shop TEXT NOT NULL, url TEXT NOT NULL, line TEXT NOT NULL, figure TEXT NOT NULL, category TEXT NOT NULL, at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'new', item_id INTEGER, UNIQUE (shop, line))`,
  `CREATE TABLE IF NOT EXISTS robots (host TEXT PRIMARY KEY, txt TEXT NOT NULL, at INTEGER NOT NULL)`,
];
const UA = "Radar4LifeBot/1.0 (+https://radar4life.com)", DAY = 86400, PAGES = 6;

export async function get(url: string, max: number): Promise<{ status: number; text: string; url: string }> {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,text/plain" }, redirect: "follow", signal: ctrl.signal });
    if (!r.ok || !/text\/(html|plain)/.test(r.headers.get("content-type") ?? "")) { await r.body?.cancel(); return { status: r.status, text: "", url: r.url || url }; }
    const reader = r.body!.getReader(), dec = new TextDecoder(); let text = "";
    while (text.length < max) { const { value, done } = await reader.read(); if (done) break; text += dec.decode(value, { stream: true }); }
    reader.cancel().catch(() => {});
    return { status: r.status, text, url: r.url || url };
  } catch { return { status: 0, text: "", url }; } finally { clearTimeout(timer); }
}
export async function mayRead(env: Env, u: URL): Promise<boolean | null> {
  const t = now(), held = await env.DB.prepare("SELECT txt, at FROM robots WHERE host=?").bind(u.host).first<{ txt: string; at: number }>();
  let txt = held?.txt ?? "";
  if (!held || t - held.at > 3 * DAY) {
    const r = await get(`${u.origin}/robots.txt`, 200000);
    // No robots.txt means open. No answer, or a refusal, means we stay away today.
    if (r.status === 404 || r.status === 410) txt = ""; else if (r.status === 200) txt = r.text; else return null;
    await env.DB.prepare("INSERT OR REPLACE INTO robots (host,txt,at) VALUES (?,?,?)").bind(u.host, txt.slice(0, 60000), t).run();
  }
  return allowedByRobots(txt, u.pathname + u.search);
}

type Row = { id: number; title: string; value_label: string; source_url: string; place_name: string; category: string; online: number; hidden: number; ok_at: number | null; bad: number | null; bad_at: number | null };
export const MAX_WAITING = 24; // the owner reads these on his phone, and can answer them together
/** Proposals that today's stricter rules would not let through are taken off the desk. On 23 December twelve weak ones filled it and the sniffer stood still for a day. */
async function clearDesk(env: Env, t: number) {
  const bad = ((await env.DB.prepare("SELECT id, line, figure, url FROM finds WHERE status='new'").all<{ id: number; line: string; figure: string; url: string }>()).results ?? []).filter(f => quietPage(f.url) || !worthy(f.line));
  if (bad.length) await env.DB.batch(bad.map(f => env.DB.prepare("UPDATE finds SET status='no', at=? WHERE id=?").bind(t, f.id)));
}
export async function checkOffers(env: Env, pages = PAGES, nose = true): Promise<{ pages: number; seen: number; put: number }> {
  const t = now();
  const due = (await env.DB.prepare(
    `SELECT i.id, i.title, i.value_label, i.source_url, i.place_name, i.category, i.online, i.hidden, c.ok_at, c.bad, c.bad_at FROM items i LEFT JOIN offer_check c ON c.item_id=i.id
     WHERE i.source='curated' AND i.hidden IN (0,4) AND i.end_at>? AND i.source_url LIKE 'https://%' AND (c.at IS NULL OR c.at<?) ORDER BY COALESCE(c.at,0), i.checked_at LIMIT 80`
  ).bind(t, t - 23 * 3600).all<Row>()).results ?? [];
  // Offers of national chains live in worker/chains.ts, not in the items table. Until 24 Dec 2026 nobody looked at them again, and they went quiet after 21 days without a word.
  const marks = new Map(((await env.DB.prepare("SELECT item_id id, at, ok_at, bad, bad_at FROM offer_check WHERE item_id>?").bind(branchItemId(0, 0)).all<{ id: number; at: number; ok_at: number | null; bad: number; bad_at: number | null }>()).results ?? []).map(r => [r.id, r]));
  const chains = liveOffers(t, new Map([...marks.values()].map(r => [readBranchItemId(r.id)?.no ?? 0, { okAt: r.ok_at, bad: 0 }]))).map(o => ({ o, m: marks.get(branchItemId(o.no, 0)) })).filter(x => !x.m || x.m.at < t - 23 * 3600).sort((a, b) => (a.m?.at ?? 0) - (b.m?.at ?? 0))
    .map(({ o, m }): Row => ({ id: branchItemId(o.no, 0), title: o.title, value_label: o.label, source_url: o.url, place_name: o.chain, category: "", online: 0, hidden: (m?.bad ?? 0) >= 2 ? 4 : 0, ok_at: m?.ok_at ?? null, bad: m?.bad ?? 0, bad_at: m?.bad_at ?? null }));
  const byPage = new Map<string, Row[]>(), hosts = new Set<string>();
  for (const r of due) {
    if (byPage.has(r.source_url)) { byPage.get(r.source_url)!.push(r); continue; }
    let host = ""; try { host = new URL(r.source_url).host; } catch { continue; }
    if (byPage.size >= pages || hosts.has(host)) continue;
    hosts.add(host); byPage.set(r.source_url, [r]);
  }
  // Two pages of chains on top of the six, so the online offers keep their turn.
  let more = 2;
  for (const r of chains) { const host = new URL(r.source_url).host; if (byPage.has(r.source_url)) byPage.get(r.source_url)!.push(r); else if (more > 0 && !hosts.has(host)) { hosts.add(host); byPage.set(r.source_url, [r]); more--; } }
  let seen = 0, put = 0;
  if (nose) await clearDesk(env, t);
  const waiting = nose ? (await env.DB.prepare("SELECT COUNT(*) n FROM finds WHERE status='new'").first<{ n: number }>())?.n ?? 0 : MAX_WAITING;
  let room = MAX_WAITING - waiting;
  if (nose) await env.DB.prepare("DELETE FROM finds WHERE (status='new' AND at<?) OR (status='no' AND at<?)").bind(t - 5 * DAY, t - 60 * DAY).run();
  await Promise.all([...byPage].map(async ([url, rows]) => {
    const u = new URL(url), open = await mayRead(env, u), page = open ? await get(url, 1500000) : null;
    // Sent on to another shop's address, or to the front page: that is not the page we checked.
    const moved = !!page && page.status === 200 && (() => { const n = new URL(page.url); return n.host.replace(/^www\./, "") !== u.host.replace(/^www\./, "") || (n.pathname === "/" && u.pathname !== "/"); })();
    const out: D1PreparedStatement[] = [];
    for (const r of rows) {
      const j = !open ? { verdict: "unreadable" as Verdict, note: open === null ? "no answer" : "closed to robots" }
        : page!.status === 404 || page!.status === 410 ? { verdict: "gone" as Verdict, note: "page removed" }
        : page!.status !== 200 || moved ? { verdict: "unreadable" as Verdict, note: moved ? "sent to another page" : `answer ${page!.status || "none"}` }
        : (() => { const x = judge(page!.text, r.title, r.value_label); return { verdict: x.verdict, note: x.missing.join(", ") }; })();
      const d = decide(j.verdict, r, t);
      out.push(env.DB.prepare("INSERT INTO offer_check (item_id,at,verdict,ok_at,bad,bad_at,note) VALUES (?,?,?,?,?,?,?) ON CONFLICT(item_id) DO UPDATE SET at=excluded.at, verdict=excluded.verdict, ok_at=COALESCE(excluded.ok_at,ok_at), bad=excluded.bad, bad_at=excluded.bad_at, note=excluded.note")
        .bind(r.id, t, j.verdict, j.verdict === "seen" ? t : null, d.bad, d.badAt, j.note.slice(0, 80) || null));
      if (j.verdict === "seen") { seen++; out.push(env.DB.prepare("UPDATE items SET checked_at=?1, hidden=0, end_at=CASE WHEN official_end_at IS NULL AND id IN (SELECT item_id FROM finds WHERE status IN ('used','auto')) THEN ?1+21*86400 ELSE end_at END WHERE id=?2 AND hidden IN (0,4)").bind(t, r.id)); }
      else if (d.hide) { put++; out.push(env.DB.prepare("UPDATE items SET hidden=4 WHERE id=? AND hidden=0").bind(r.id)); }
    }
    // The page is open anyway: is there something on it that we do not have? Only on pages of online offers that we could really read.
    if (nose && room > 0 && !quietPage(url) && page?.status === 200 && !moved && rows[0].online) {
      const mine = (await env.DB.prepare("SELECT title, value_label label FROM items WHERE hidden=0 AND end_at>? AND place_name=?").bind(t, rows[0].place_name).all<{ title: string; label: string }>()).results ?? [];
      for (const f of sniff(page.text, mine)) { if (room-- <= 0) break; out.push(env.DB.prepare("INSERT OR IGNORE INTO finds (shop,url,line,figure,category,at) VALUES (?,?,?,?,?,?)").bind(rows[0].place_name, url, f.line, f.figure, rows[0].category, t)); }
    }
    if (out.length) await env.DB.batch(out);
  }));
  return { pages: byPage.size, seen, put };
}

/** The owner said yes or no to a proposal. Yes: it goes on the radar as an offer we checked, and the checker looks after it from then on. */
export async function answerFind(env: Env, id: number, use: boolean, title: string): Promise<boolean> {
  const t = now(), f = await env.DB.prepare("SELECT * FROM finds WHERE id=? AND status='new'").bind(id).first<{ shop: string; url: string; line: string; figure: string; category: string }>();
  if (!f) return false;
  if (!use) { await env.DB.prepare("UPDATE finds SET status='no', at=? WHERE id=?").bind(t, id).run(); return true; }
  const name = (title.replace(/\s+/g, " ").trim() || f.line).slice(0, 140);
  const r = await env.DB.prepare(`INSERT INTO items (type,category,title,place_name,postcode,lat,lng,start_at,end_at,official_end_at,recheck_at,value_label,saving_pence,source,source_url,checked_at,sponsored,hidden,created_at,online)
    VALUES (?,?,?,?,'-',0,0,?,?,NULL,?,?,0,'curated',?,?,0,0,?,1)`).bind(/^free/i.test(f.figure) ? "free" : /\bcode\b/i.test(name) ? "coupons" : "deals", shelf({ category: f.category, title: name, valueLabel: f.figure, placeName: f.shop, online: 1, source: "curated" }), name, f.shop, t, t + 21 * DAY, t + 14 * DAY, f.figure, f.url, t, t).run();
  await env.DB.prepare("UPDATE finds SET status='used', at=?, item_id=? WHERE id=?").bind(t, r.meta.last_row_id, id).run();
  return true;
}
