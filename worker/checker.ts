import type { Env } from "./index";
import { allowedByRobots, judge, type Verdict } from "./sweep.ts";
import { decide } from "./decide.ts";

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
  `CREATE TABLE IF NOT EXISTS robots (host TEXT PRIMARY KEY, txt TEXT NOT NULL, at INTEGER NOT NULL)`,
];
const UA = "Radar4LifeBot/1.0 (+https://radar4life.com)", DAY = 86400, PAGES = 6;

async function get(url: string, max: number): Promise<{ status: number; text: string; url: string }> {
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
async function mayRead(env: Env, u: URL): Promise<boolean | null> {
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

type Row = { id: number; title: string; value_label: string; source_url: string; hidden: number; ok_at: number | null; bad: number | null; bad_at: number | null };
export async function checkOffers(env: Env, pages = PAGES): Promise<{ pages: number; seen: number; put: number }> {
  const t = now();
  const due = (await env.DB.prepare(
    `SELECT i.id, i.title, i.value_label, i.source_url, i.hidden, c.ok_at, c.bad, c.bad_at FROM items i LEFT JOIN offer_check c ON c.item_id=i.id
     WHERE i.source='curated' AND i.hidden IN (0,4) AND i.end_at>? AND i.source_url LIKE 'https://%' AND (c.at IS NULL OR c.at<?) ORDER BY COALESCE(c.at,0), i.checked_at LIMIT 80`
  ).bind(t, t - 23 * 3600).all<Row>()).results ?? [];
  const byPage = new Map<string, Row[]>(), hosts = new Set<string>();
  for (const r of due) {
    if (byPage.has(r.source_url)) { byPage.get(r.source_url)!.push(r); continue; }
    let host = ""; try { host = new URL(r.source_url).host; } catch { continue; }
    if (byPage.size >= pages || hosts.has(host)) continue;
    hosts.add(host); byPage.set(r.source_url, [r]);
  }
  let seen = 0, put = 0;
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
      if (j.verdict === "seen") { seen++; out.push(env.DB.prepare("UPDATE items SET checked_at=?, hidden=0 WHERE id=? AND hidden IN (0,4)").bind(t, r.id)); }
      else if (d.hide) { put++; out.push(env.DB.prepare("UPDATE items SET hidden=4 WHERE id=? AND hidden=0").bind(r.id)); }
    }
    if (out.length) await env.DB.batch(out);
  }));
  return { pages: byPage.size, seen, put };
}
