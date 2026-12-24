import { FILM, moves } from "./film";
import type { Env } from "./index";
import type { Item } from "../src/lib";
import { figure, five, forTheDay, landed, maySend, morning, shopOf, special } from "../src/air";
import { CHANNEL_RULES as RULE } from "../src/channelRules";
import { dayPost, dayPostByKey } from "../src/dayPosts";
import { pull } from "../src/steals";
import type { Card } from "./card";

/*
  The speaker. Its rules are locked in src/channelRules.ts (owner, 23 December 2026).
  From 07:00 London time it chooses the daily five. After every sweep that brought something new and good it makes a post about it, and a special day gets its own post at noon.
  Telegram has an official door for programs: there everything goes out by itself, 08:00 to 20:30.
  WhatsApp Channels have no such door, and WhatsApp bans accounts that are run by a program: there every post lies ready in the Office, the owner's phone rings, and he sends it with one tap.
*/
export const AIR_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS air_day (day TEXT PRIMARY KEY, ids TEXT NOT NULL, at INTEGER NOT NULL, tg_at INTEGER, wa_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS air_post (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL UNIQUE, ids TEXT NOT NULL, at INTEGER NOT NULL, tg_at INTEGER, wa_at INTEGER)`,
  // One line for every message in the Telegram channel; pic = 1 when it carries its picture.
  `CREATE TABLE IF NOT EXISTS air_pic (ref TEXT PRIMARY KEY, msg INTEGER NOT NULL, pic INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)`,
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
async function tg<T>(env: Env, method: string, body: Row | FormData): Promise<T> {
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/${method}`, { method: "POST", ...(body instanceof FormData ? { body } : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), signal: AbortSignal.timeout(30000) });
  const d = (await r.json().catch(() => ({}))) as { result?: T; description?: string };
  // The address holds the key, so only Telegram's own words go into an error.
  if (!r.ok) throw new Error(`Telegram: ${d.description ?? r.status}`.slice(0, 120));
  return d.result as T;
}
/** Draws a card (worker/draw.ts). Handed in, so the tests run without the drawing library. */
export type Paint = (c: Card) => Promise<Uint8Array>;
/** Telegram allows 1024 letters under a picture, counted without our tags. */
const fits = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&(?:amp|lt|gt);/g, "x").length <= 1024;
const asFilm = (b: Uint8Array) => new Blob([b as unknown as BlobPart], { type: "video/mp4" });
const asPhoto = (b: Uint8Array) => new Blob([b as unknown as BlobPart], { type: "image/png" });
/** With its picture whenever there is one; a picture that cannot be drawn never stops the post, `repaint` adds it later. */
async function telegram(env: Env, html: string, ref = "", card?: Card, paint?: Paint, film?: Uint8Array | null): Promise<void> {
  const c = await chatOf(env); if (!c) throw new Error("Telegram: no channel yet");
  let sent: { message_id: number } | null = null, pic = 0;
  if (film && fits(html)) {
    const f = new FormData(); f.set("chat_id", c.id); f.set("caption", html); f.set("parse_mode", "HTML"); f.set("width", String(FILM.w)); f.set("height", String(FILM.h)); f.set("duration", "6"); f.set("animation", asFilm(film), "radar4life.mp4");
    // Only a clear no from Telegram leads to the still picture; after silence nobody knows whether the film arrived, and then a second message would be a double.
    try { sent = await tg<{ message_id: number }>(env, "sendAnimation", f); pic = 1; } catch (e) { if (!String(e).includes("Telegram:")) throw e; console.error("film", ref, String(e)); }
  }
  if (!sent && card && paint && fits(html)) {
    const png = await paint(card).catch(e => { console.error("card", ref, String(e)); return null; });
    if (png) { const f = new FormData(); f.set("chat_id", c.id); f.set("caption", html); f.set("parse_mode", "HTML"); f.set("photo", asPhoto(png), "radar4life.png"); sent = await tg<{ message_id: number }>(env, "sendPhoto", f); pic = 1; }
  }
  sent ??= await tg<{ message_id: number }>(env, "sendMessage", { chat_id: c.id, text: html, parse_mode: "HTML" });
  if (ref && sent?.message_id) await env.DB.prepare("INSERT OR REPLACE INTO air_pic (ref,msg,pic,tries,at) VALUES (?,?,?,0,?)").bind(ref, sent.message_id, pic, secs()).run().catch(() => {});
}
/** For the Office: which of these posts move (the same answer the sender uses). */
export async function filmed(env: Env, day: string, ids: number[]): Promise<{ day: boolean; posts: number[] }> {
  const on = async (id: number) => moves({ seed: await nth(env, day, id) }), yes = await Promise.all(ids.map(on)); return { day: await on(0), posts: ids.filter((_, k) => yes[k]) };
}
/** The how-manieth post this is, all days together. The numbers of the rows skip (10, 12, 14), so "take turns" on them gave a person every time (24 December 2026). */
const nth = async (env: Env, d: string, upTo: number) => (await env.DB.prepare("SELECT (SELECT COUNT(*) FROM air_day WHERE day<=?1) + (SELECT COUNT(*) FROM air_post WHERE day<?1 OR (day=?1 AND id<=?2)) n").bind(d, upTo).first<{ n: number }>())?.n ?? 0;
/** What the picture of a post shows. The person and the colour change from post to post and from day to day. */
export async function cardFor(env: Env, toItem: ToItem, ref: string): Promise<{ card: Card; html: string } | null> {
  const day = /^day-(\d{4}-\d\d-\d\d)$/.exec(ref)?.[1], id = Number(/^post-(\d{1,9})$/.exec(ref)?.[1] ?? 0), t = secs();
  if (day) { const { items } = await dayFive(env, toItem, day); return items.length ? { card: { kind: "five", items, day, now: t, seed: await nth(env, day, 0) }, html: morning(items, day, "tg", t) } : null; }
  const row = id ? await env.DB.prepare("SELECT day FROM air_post WHERE id=?").bind(id).first<{ day: string }>() : null, p = row && (await dayPosts(env, toItem, row.day)).find(x => x.id === id); if (!row || !p) return null;
  const plan = p.kind === "day" ? dayPostByKey(p.key) : undefined, seed = await nth(env, row.day, p.id);
  if (p.kind === "day" && !plan) return null;
  return plan ? { card: { kind: "day", items: p.items, day: row.day, now: t, seed, hook: plan.hook, lines: plan.lines, go: plan.go }, html: special(plan, p.items, row.day, "tg", t) }
    : { card: { kind: p.items.length === 1 ? "star" : "new", items: p.items, day: row.day, now: t, seed }, html: landed(p.items, row.day, "tg", t) };
}
/** Posts of the last two days that went out as bare text get their picture afterwards, three tries at most. */
async function repaint(env: Env, toItem: ToItem, paint: Paint): Promise<void> {
  const c = await chatOf(env); if (!c) return;
  for (const r of (await env.DB.prepare("SELECT ref, msg FROM air_pic WHERE pic=0 AND tries<3 AND at>? ORDER BY msg LIMIT 3").bind(secs() - 2 * 86400).all<{ ref: string; msg: number }>()).results ?? []) {
    await env.DB.prepare("UPDATE air_pic SET tries=tries+1 WHERE ref=?").bind(r.ref).run();
    try {
      const w = await cardFor(env, toItem, r.ref); if (!w || !fits(w.html)) continue; const png = await paint(w.card), f = new FormData();
      f.set("chat_id", c.id); f.set("message_id", String(r.msg)); f.set("media", JSON.stringify({ type: "photo", media: "attach://pic", caption: w.html, parse_mode: "HTML" })); f.set("pic", asPhoto(png), "radar4life.png");
      await tg(env, "editMessageMedia", f); await env.DB.prepare("UPDATE air_pic SET pic=1 WHERE ref=?").bind(r.ref).run();
    } catch (e) { console.error("repaint", r.ref, String(e)); }
  }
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
export const online = async (env: Env, toItem: ToItem, ids?: number[]) => {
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
/**
  The film of a post, tried once. The try is written down first: should the machine run out of room halfway, nothing of this run is left,
  and the next run finds the note and sends the still picture instead of falling over again.
*/
async function filmOnce(env: Env, ref: string, card: Card, roll?: Paint): Promise<Uint8Array | null> {
  if (!roll || !moves(card)) return null; const k = `film:${ref}`;
  try {
    if (await env.DB.prepare("SELECT 1 FROM office_state WHERE k=?").bind(k).first()) return null;
    await env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, String(secs())).run();
    const film = await roll(card); await env.DB.prepare("DELETE FROM office_state WHERE k=? OR (k LIKE 'film:%' AND CAST(v AS INTEGER)<?)").bind(k, secs() - 3 * 86400).run(); return film;
  } catch (e) { console.error("film", ref, String(e)); return null; }
}
/** Sends once and only once: written down first, taken back when Telegram says no. */
async function once(env: Env, toItem: ToItem, table: "air_day" | "air_post", where: "day" | "id", v: string | number, paint?: Paint, roll?: Paint) {
  const ref = `${where === "day" ? "day" : "post"}-${v}`, w = await cardFor(env, toItem, ref); if (!w) return;
  if (!(await env.DB.prepare(`SELECT 1 FROM ${table} WHERE ${where}=? AND tg_at IS NULL`).bind(v).first())) return;
  const film = await filmOnce(env, ref, w.card, roll), own = await env.DB.prepare(`UPDATE ${table} SET tg_at=? WHERE ${where}=? AND tg_at IS NULL`).bind(secs(), v).run();
  if (!own.meta.changes) return;
  try { await telegram(env, w.html, ref, w.card, paint, film); } catch (e) { await env.DB.prepare(`UPDATE ${table} SET tg_at=NULL WHERE ${where}=?`).bind(v).run(); throw e; }
}
/** `ring` tells the owner's phone that a post lies ready for WhatsApp. */
export async function air(env: Env, toItem: ToItem, ring: (title: string, body: string) => Promise<unknown> = async () => {}, paint?: Paint, roll?: Paint): Promise<void> {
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
  if (ready && !today.tgAt && today.items.length >= 3) { await once(env, toItem, "air_day", "day", day, paint, roll); return; }
  if (ready && paint) await repaint(env, toItem, paint);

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
  // One film a run: each takes some 60 MB for a moment, and a Worker has 128.
  for (const [k, p] of (await dayPosts(env, toItem, day)).filter(p => !p.tgAt).reverse().entries()) await once(env, toItem, "air_post", "id", p.id, paint, k ? undefined : roll);
}
/** Is the line open? Asks Telegram whether our bot may post there. It posts nothing: a test message reaches every subscriber (24 Dec 2026). */
export async function testTelegram(env: Env): Promise<boolean> {
  const c = await chatOf(env); if (!c) return false;
  const me = await tg<{ id: number }>(env, "getMe", {}), m = await tg<{ status: string; can_post_messages?: boolean }>(env, "getChatMember", { chat_id: c.id, user_id: me.id });
  return m.status === "creator" || (m.status === "administrator" && m.can_post_messages === true);
}
