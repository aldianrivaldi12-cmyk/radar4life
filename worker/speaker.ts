import type { Env } from "./index";
import type { Item } from "../src/lib";
import { five, maySend, morning, single } from "../src/air";
import { pull } from "../src/steals";

/*
  The speaker: every morning from 07:00 London time it chooses five offers and keeps them for the day. The Office makes the picture and the text from them.
  Telegram has an official door for programs, so there the five go out by themselves at 08:00, and after every sweep one new strong offer may follow (at most five a day, 08:00 to 20:30).
  WhatsApp Channels have no such door, and WhatsApp bans accounts that are run by a program: there the owner sends it himself from the Office, one tap.
*/
export const AIR_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS air_day (day TEXT PRIMARY KEY, ids TEXT NOT NULL, at INTEGER NOT NULL, tg_at INTEGER, wa_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS air_item (item_id INTEGER PRIMARY KEY, at INTEGER NOT NULL, how TEXT NOT NULL)`,
];
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type ToItem = (r: Row) => Item;
const PER_DAY = 5;
const secs = () => Math.floor(Date.now() / 1000);
export const londonNow = () => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) }; };
export const telegramReady = (env: Env) => !!env.TELEGRAM_TOKEN && !!env.TELEGRAM_CHAT;

async function telegram(env: Env, html: string): Promise<void> {
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT, text: html, parse_mode: "HTML" }), signal: AbortSignal.timeout(15000) });
  // The address holds the key, so only Telegram's own words go into an error.
  if (!r.ok) throw new Error(`Telegram: ${((await r.json().catch(() => ({}))) as { description?: string }).description ?? r.status}`.slice(0, 120));
}
const online = async (env: Env, toItem: ToItem, ids?: number[]) => {
  const t = secs(), rows = ids ? env.DB.prepare(`SELECT * FROM items WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids) : env.DB.prepare("SELECT * FROM items WHERE online=1 AND hidden=0 AND source IN ('curated','manual') AND end_at>?").bind(t);
  return ((await rows.all<Row>()).results ?? []).map(toItem);
};
export async function dayFive(env: Env, toItem: ToItem, day = londonNow().day): Promise<{ items: Item[]; tgAt: number | null; waAt: number | null; made: boolean }> {
  const row = await env.DB.prepare("SELECT ids, tg_at, wa_at FROM air_day WHERE day=?").bind(day).first<{ ids: string; tg_at: number | null; wa_at: number | null }>();
  if (!row) return { items: [], tgAt: null, waAt: null, made: false };
  const ids = JSON.parse(row.ids) as number[], found = new Map((ids.length ? await online(env, toItem, ids) : []).map(i => [i.id, i]));
  return { items: ids.map(i => found.get(i)).filter((i): i is Item => !!i && i.endAt > secs()), tgAt: row.tg_at, waAt: row.wa_at, made: true };
}
export async function air(env: Env, toItem: ToItem): Promise<void> {
  const { day, min } = londonNow(), t = secs();
  if (min < 7 * 60) return;
  if (!(await env.DB.prepare("SELECT 1 FROM air_day WHERE day=?").bind(day).first())) {
    const old = new Set(((await env.DB.prepare("SELECT item_id FROM air_item WHERE at>?").bind(t - 6 * 86400).all<{ item_id: number }>()).results ?? []).map(r => r.item_id));
    const pick = five(await online(env, toItem), day, t, old);
    if (pick.length < 3) return; // too little that is freshly checked: better silent than weak
    await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO air_day (day,ids,at) VALUES (?,?,?)").bind(day, JSON.stringify(pick.map(i => i.id)), t), ...pick.map(i => env.DB.prepare("INSERT INTO air_item (item_id,at,how) VALUES (?,?,'five') ON CONFLICT(item_id) DO UPDATE SET at=excluded.at, how=excluded.how").bind(i.id, t))]);
  }
  if (!telegramReady(env) || min < 8 * 60 || min > 20 * 60 + 30) return;
  const today = await dayFive(env, toItem, day);
  if (!today.tgAt && today.items.length) {
    // Written down first: if the answer gets lost, nobody hears the same five twice.
    const own = await env.DB.prepare("UPDATE air_day SET tg_at=? WHERE day=? AND tg_at IS NULL").bind(t, day).run();
    if (own.meta.changes) { try { await telegram(env, morning(today.items, day, "tg", t)); } catch (e) { await env.DB.prepare("UPDATE air_day SET tg_at=NULL WHERE day=?").bind(day).run(); throw e; } }
    return;
  }
  // After a sweep: the strongest offer that came in during the last two days and was never sent.
  const sent = (await env.DB.prepare("SELECT COUNT(*) n FROM air_item WHERE how='new' AND at>?").bind(t - min * 60).first<{ n: number }>())?.n ?? 0;
  if (sent >= PER_DAY) return;
  const heard = new Set(((await env.DB.prepare("SELECT item_id FROM air_item WHERE at>?").bind(t - 60 * 86400).all<{ item_id: number }>()).results ?? []).map(r => r.item_id));
  const fresh = (await online(env, toItem)).filter(i => (i.addedAt ?? 0) > t - 2 * 86400 && !heard.has(i.id) && maySend(i, t) && pull(i) >= 40).sort((a, b) => pull(b) - pull(a))[0];
  if (!fresh) return;
  await env.DB.prepare("INSERT OR REPLACE INTO air_item (item_id,at,how) VALUES (?,?,'new')").bind(fresh.id, t).run();
  await telegram(env, single(fresh, day, "tg", t));
}
export const testTelegram = (env: Env) => telegram(env, "<b>Radar4Life</b>\nThe line is open.");
