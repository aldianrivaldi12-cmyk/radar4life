import type { Env } from "./index";
import type { Item } from "../src/lib";
import { figure, five, forTheDay, landed, maySend, morning, shopOf, special } from "../src/air";
import { CHANNEL_RULES as RULE } from "../src/channelRules";
import { dayPost, dayPostByKey } from "../src/dayPosts";
import { pull } from "../src/steals";

/*
  The speaker. Its rules are locked in src/channelRules.ts (owner, 23 December 2026).
  From 07:00 London time it chooses the daily five. After every sweep that brought something new and good it makes a post about it, and a special day gets its own post at noon.
  Telegram has an official door for programs: there everything goes out by itself, 08:00 to 20:30.
  WhatsApp Channels have no such door, and WhatsApp bans accounts that are run by a program: there every post lies ready in the Office, the owner's phone rings, and he sends it with one tap.
*/
export const AIR_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS air_day (day TEXT PRIMARY KEY, ids TEXT NOT NULL, at INTEGER NOT NULL, tg_at INTEGER, wa_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS air_post (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL UNIQUE, ids TEXT NOT NULL, at INTEGER NOT NULL, tg_at INTEGER, wa_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS air_item (item_id INTEGER PRIMARY KEY, at INTEGER NOT NULL, how TEXT NOT NULL)`,
];
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type ToItem = (r: Row) => Item;
const secs = () => Math.floor(Date.now() / 1000);
export const londonNow = () => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) }; };
type Chat = { id: string; name: string; user?: string };
const KEY = "tg_chat";
/** The channel we send to: the one set in Cloudflare, or the one the owner confirmed in the Office. */
const chatOf = async (env: Env): Promise<Chat | null> => {
  if (env.TELEGRAM_CHAT) return { id: env.TELEGRAM_CHAT, name: env.TELEGRAM_CHAT };
  const v = (await env.DB.prepare("SELECT v FROM office_state WHERE k=?").bind(KEY).first<{ v: string }>().catch(() => null))?.v;
  return v ? (JSON.parse(v) as Chat) : null;
};
export const telegramReady = async (env: Env) => !!env.TELEGRAM_TOKEN && !!(await chatOf(env));
async function tg<T>(env: Env, method: string, body: Row): Promise<T> {
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const d = (await r.json().catch(() => ({}))) as { result?: T; description?: string };
  // The address holds the key, so only Telegram's own words go into an error.
  if (!r.ok) throw new Error(`Telegram: ${d.description ?? r.status}`.slice(0, 120));
  return d.result as T;
}
async function telegram(env: Env, html: string): Promise<void> {
  const c = await chatOf(env); if (!c) throw new Error("Telegram: no channel yet");
  await tg(env, "sendMessage", { chat_id: c.id, text: html, parse_mode: "HTML" });
}
/** For the Office: is there a bot, which channel, and nothing secret. */
export async function telegramState(env: Env) { const c = env.TELEGRAM_TOKEN ? await chatOf(env) : null; return { bot: !!env.TELEGRAM_TOKEN, channel: c ? { name: c.name, user: c.user ?? null } : null }; }
/** Channels that made our bot an admin in the last day. Anybody can add a bot to a channel of theirs, so the owner says which one is ours. */
export async function telegramFind(env: Env): Promise<{ bot: string; found: Chat[] }> {
  const me = await tg<{ username: string }>(env, "getMe", {}), found = new Map<string, Chat>();
  const up = await tg<Row[]>(env, "getUpdates", { allowed_updates: ["my_chat_member", "channel_post"], limit: 100 });
  for (const u of up ?? []) {
    const c = (u.my_chat_member?.chat ?? u.channel_post?.chat) as { id: number; type: string; title?: string; username?: string } | undefined; if (c?.type !== "channel") continue;
    const st = u.my_chat_member?.new_chat_member?.status; if (st && st !== "administrator") { found.delete(String(c.id)); continue; }
    found.set(String(c.id), { id: String(c.id), name: c.title ?? "Channel", user: c.username });
  }
  return { bot: me.username, found: [...found.values()] };
}
export async function telegramUse(env: Env, id: string): Promise<boolean> {
  const c = (await telegramFind(env)).found.find(x => x.id === id); if (!c) return false;
  await env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(KEY, JSON.stringify(c)).run(); return true;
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
type Post = { id: number; kind: "new" | "day"; key: string; items: Item[]; at: number; tgAt: number | null; waAt: number | null };
/** Today's other posts: new finds and the special day. */
export async function dayPosts(env: Env, toItem: ToItem, day = londonNow().day): Promise<Post[]> {
  const rows = (await env.DB.prepare("SELECT * FROM air_post WHERE day=? ORDER BY at DESC, id DESC").bind(day).all<{ id: number; kind: "new" | "day"; key: string; ids: string; at: number; tg_at: number | null; wa_at: number | null }>()).results ?? [];
  const ids = [...new Set(rows.flatMap(r => JSON.parse(r.ids) as number[]))], found = new Map((ids.length ? await online(env, toItem, ids) : []).map(i => [i.id, i]));
  return rows.map(r => ({ id: r.id, kind: r.kind, key: r.key, items: (JSON.parse(r.ids) as number[]).map(i => found.get(i)).filter((i): i is Item => !!i && i.endAt > secs()), at: r.at, tgAt: r.tg_at, waAt: r.wa_at })).filter(p => p.kind === "day" || p.items.length > 0);
}
const remember = (env: Env, items: Item[], how: string, t: number) => items.map(i => env.DB.prepare("INSERT INTO air_item (item_id,at,how) VALUES (?,?,?) ON CONFLICT(item_id) DO UPDATE SET at=excluded.at, how=excluded.how").bind(i.id, t, how));
/** Sends once and only once: written down first, taken back when Telegram says no. */
async function once(env: Env, table: "air_day" | "air_post", where: "day" | "id", v: string | number, html: string) {
  const own = await env.DB.prepare(`UPDATE ${table} SET tg_at=? WHERE ${where}=? AND tg_at IS NULL`).bind(secs(), v).run();
  if (!own.meta.changes) return;
  try { await telegram(env, html); } catch (e) { await env.DB.prepare(`UPDATE ${table} SET tg_at=NULL WHERE ${where}=?`).bind(v).run(); throw e; }
}
/** `ring` tells the owner's phone that a post lies ready for WhatsApp. */
export async function air(env: Env, toItem: ToItem, ring: (title: string, body: string) => Promise<unknown> = async () => {}): Promise<void> {
  const { day, min } = londonNow(), t = secs();
  if (min < RULE.chooseFrom) return;
  if (!(await env.DB.prepare("SELECT 1 FROM air_day WHERE day=?").bind(day).first())) {
    const old = new Set(((await env.DB.prepare("SELECT item_id FROM air_item WHERE at>?").bind(t - 6 * 86400).all<{ item_id: number }>()).results ?? []).map(r => r.item_id));
    const pick = five(await online(env, toItem), day, t, old);
    // Too little that is freshly checked: better silent than weak.
    if (pick.length >= 3) await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO air_day (day,ids,at) VALUES (?,?,?)").bind(day, JSON.stringify(pick.map(i => i.id)), t), ...remember(env, pick, "five", t)]);
  }
  if (min < RULE.sendFrom || min > RULE.sendUntil) return;
  const ready = await telegramReady(env), today = await dayFive(env, toItem, day);
  if (ready && !today.tgAt && today.items.length >= 3) { await once(env, "air_day", "day", day, morning(today.items, day, "tg", t)); return; }

  // A special day: its own post, at noon.
  const plan = RULE.specialDays ? dayPost(day) : undefined;
  if (plan && min >= RULE.specialAt) {
    const list = forTheDay(await online(env, toItem), plan, t);
    const made = await env.DB.prepare("INSERT OR IGNORE INTO air_post (day,kind,key,ids,at) VALUES (?,'day',?,?,?)").bind(day, plan.key, JSON.stringify(list.map(i => i.id)), t).run();
    if (made.meta.changes) { await env.DB.batch(remember(env, list, "day", t).concat(env.DB.prepare("SELECT 1"))); await ring("Posting hari spesial siap", `${plan.emoji} ${plan.hook}`); }
  }
  // After every sweep: what came in during the last two days, is good, and was never sent.
  const sent = (await env.DB.prepare("SELECT COUNT(*) n FROM air_post WHERE day=? AND kind='new'").bind(day).first<{ n: number }>())?.n ?? 0;
  if (RULE.everySweepWithNews && sent < RULE.newPostsPerDay) {
    const heard = new Set(((await env.DB.prepare("SELECT item_id FROM air_item WHERE at>?").bind(t - 60 * 86400).all<{ item_id: number }>()).results ?? []).map(r => r.item_id)), shops = new Set<string>();
    const fresh = (await online(env, toItem)).filter(i => (i.addedAt ?? 0) > t - 2 * 86400 && !heard.has(i.id) && maySend(i, t) && pull(i) >= 40).sort((a, b) => pull(b) - pull(a)).filter(i => { const k = i.placeName.toLowerCase(); if (shops.has(k)) return false; shops.add(k); return true; }).slice(0, RULE.perSweep);
    if (fresh.length) {
      await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO air_post (day,kind,key,ids,at) VALUES (?,'new',?,?,?)").bind(day, `new:${fresh.map(i => i.id).join("-")}`, JSON.stringify(fresh.map(i => i.id)), t), ...remember(env, fresh, "new", t)]);
      await ring(fresh.length === 1 ? "Posting baru siap" : `Posting baru siap: ${fresh.length} temuan`, fresh.map(i => `${shopOf(i)} ${figure(i)}`).join(", "));
    }
  }
  if (!ready) return;
  for (const p of (await dayPosts(env, toItem, day)).filter(p => !p.tgAt).reverse()) {
    const plan = p.kind === "day" ? dayPostByKey(p.key) : undefined;
    await once(env, "air_post", "id", p.id, plan ? special(plan, p.items, day, "tg", t) : landed(p.items, day, "tg", t));
  }
}
export const testTelegram = (env: Env) => telegram(env, "<b>Radar4Life</b>\nThe line is open.");
