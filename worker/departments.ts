import type { Env } from "./index";
import { CITIES } from "../src/cities";
import { CHAINS, liveOffers, type Marks } from "./chains";
import { ALL_DAY_POSTS } from "../src/dayPosts";
import { headsOf } from "../src/heads";
import { MOMENTS, daysTo } from "../src/season";
import { NOTICE, ukClock } from "../src/today";

/*
  The business departments of the Office (24 December 2026). Plain rules, no AI, and no new tables: every department reads
  numbers we already keep, and leaves one report in office_state ("dept:<id>").
  A report says what is true in one line, shows its numbers, and proposes at most a few steps. A step is only proposed when a real number asks for it.
  Texts are in Indonesian: this is the owner's tool and nobody else sees it.
*/
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type Level = "ok" | "warn" | "bad";
/** `go`: a card in the Office ("#kirim") or a page. `ask`: a ready message the owner can paste to Claude. `score`: the higher, the sooner. */
export type Step = { id: string; dept: string; title: string; why: string; score: number; go?: string; ask?: string };
export type Report = { at: number; level: Level; line: string; facts: [string, string][]; list?: { t: string; s?: string }[]; listName?: string; steps: Step[] };
export type Job = { id: string; text: string; due?: string };
/** What the departments need from the rest of the Worker. Handed in, so the tests run without it. */
export type Deps = { page: (path: string) => Promise<Response>; push: (title: string, body: string) => Promise<unknown>; jobs: Job[]; marks?: () => Promise<Marks>; post?: typeof fetch };

const SITE = "https://radar4life.com", DAY = 86400;
/** Our IndexNow key. It is public by design: the file /<key>.txt on our own site proves that the message comes from us. */
export const INDEXNOW_KEY = "ed6367f995a9d86e551aa1161e80a05d";
const secs = () => Math.floor(Date.now() / 1000);
const n2 = (n: number) => n.toLocaleString("id-ID");
const idDay = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "long", timeZone: "UTC" });
const isoAgo = (t: number, d: number) => new Date((t - d * DAY) * 1000).toISOString().slice(0, 10);
const rows = async (env: Env, sql: string, ...a: unknown[]) => (await env.DB.prepare(sql).bind(...a).all<Row>()).results ?? [];
const one = async (env: Env, sql: string, ...a: unknown[]) => (await env.DB.prepare(sql).bind(...a).first<Row>()) ?? {};
const read = async <T>(env: Env, k: string, d: T): Promise<T> => { const v = (await env.DB.prepare("SELECT v FROM office_state WHERE k=?").bind(k).first<{ v: string }>())?.v; try { return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const save = (env: Env, k: string, v: unknown) => env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, JSON.stringify(v)).run();
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const daysUntil = (iso: string, t: number) => Math.round((Date.parse(iso + "T00:00:00Z") - Date.parse(ukClock(t).date + "T00:00:00Z")) / 864e5);
const inDays = (n: number) => (n < 0 ? `lewat ${-n} hari` : n === 0 ? "hari ini" : n === 1 ? "besok" : `${n} hari lagi`);

/* ---------- SEO: reads our own pages the way a search engine does, and tells the engines that listen what changed ---------- */
type PageRow = { at: number; bad: string; empty?: boolean; sig: string; sent?: string; sentAt?: number };
type Pages = { listAt: number; paths: string[]; next: number; seen: Record<string, PageRow>; pingAt?: number; pingN?: number; pingSaid?: number };
/** What is wrong with one page, in words. An empty string means healthy. */
export function judgePage(path: string, status: number, html: string): string {
  if (status !== 200) return `menjawab ${status}`;
  const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1].trim() ?? "", desc = /<meta name="description" content="([^"]*)"/i.exec(html)?.[1].trim() ?? "", canon = /<link rel="canonical" href="([^"]*)"/i.exec(html)?.[1] ?? "";
  if (!title) return "tidak punya judul";
  if (!desc) return "tidak punya deskripsi";
  if (canon.replace(/\/+$/, "") !== (SITE + path).replace(/\/+$/, "")) return canon ? `menunjuk ke ${canon.replace(SITE, "") || "/"}` : "tidak punya alamat resmi";
  if (/<meta name="robots" content="[^"]*noindex/i.test(html)) return "menolak mesin pencari";
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch { return "data terstruktur rusak"; } }
  return "";
}
export const PER_RUN = 8, RESEND_DAYS = 7;
export async function guide(env: Env, d: Deps): Promise<Report> {
  const t = secs(), s = await read<Pages>(env, "seo:pages", { listAt: 0, paths: [], next: 0, seen: {} });
  if (t - s.listAt > DAY || !s.paths.length) {
    const r = await d.page("/sitemap.xml"), found = r.status === 200 ? [...(await r.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname.replace(/(.)\/+$/, "$1")) : [];
    if (found.length) { s.paths = found; s.listAt = t; s.next %= found.length; for (const p of Object.keys(s.seen)) if (!found.includes(p)) delete s.seen[p]; }
  }
  for (let k = 0; k < Math.min(PER_RUN, s.paths.length); k++) {
    const path = s.paths[s.next % s.paths.length]; s.next = (s.next + 1) % s.paths.length;
    const r = await d.page(path), html = await r.text(), was = s.seen[path];
    // The content a searcher would see: our own list on the page, not the names of script files that change with every release.
    const body = /<section id="seo-content">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? "";
    s.seen[path] = { at: t, bad: judgePage(path, r.status, html), empty: /noindex/.test(r.headers.get("x-robots-tag") ?? "") || undefined, sig: hash((/<title>[\s\S]*?<\/title>/i.exec(html)?.[0] ?? "") + body), sent: was?.sent, sentAt: was?.sentAt };
  }
  const all = Object.entries(s.seen), broken = all.filter(([, p]) => p.bad), empty = all.filter(([, p]) => p.empty && !p.bad);
  // IndexNow: once a day at most, and a page at most once a week, only when its content really changed.
  if (t - (s.pingAt ?? 0) > DAY && all.length >= s.paths.length) {
    const due = all.filter(([, p]) => !p.bad && !p.empty && p.sent !== p.sig && t - (p.sentAt ?? 0) > RESEND_DAYS * DAY);
    if (due.length) {
      const r = await (d.post ?? fetch)("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ host: "radar4life.com", key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: due.map(([p]) => SITE + p) }) }).then(x => x.status, () => 0);
      s.pingAt = t; s.pingSaid = r; s.pingN = due.length;
      if (r === 200 || r === 202) for (const [, p] of due) { p.sent = p.sig; p.sentAt = t; }
    }
  }
  await save(env, "seo:pages", s);
  const said = s.pingSaid === 200 || s.pingSaid === 202, waiting = s.paths.length - all.length;
  return {
    at: t, level: broken.length ? "bad" : s.pingSaid && !said ? "warn" : "ok",
    line: broken.length ? `${broken.length} halaman bermasalah untuk mesin pencari` : waiting > 0 ? `${all.length} dari ${s.paths.length} halaman sudah diperiksa, semuanya sehat` : `${all.length} halaman sehat`,
    facts: [["Halaman diperiksa", `${n2(all.length)} dari ${n2(s.paths.length)}`], ["Bermasalah", n2(broken.length)], ["Halaman kota yang masih kosong", n2(empty.length)], ["Kabar terakhir ke Bing dan lainnya", s.pingAt ? `${n2(s.pingN ?? 0)} halaman, ${said ? "diterima" : s.pingSaid ? `ditolak (${s.pingSaid})` : "tidak sampai"}` : "belum ada"]],
    listName: broken.length ? "Bermasalah" : "Masih kosong", list: (broken.length ? broken : empty).slice(0, 12).map(([p, x]) => ({ t: p, s: x.bad || "Belum ada penawaran, jadi disembunyikan dari pencarian" })),
    steps: broken.length ? [{ id: "seo-broken", dept: "guide", title: `Betulkan ${broken.length} halaman untuk mesin pencari`, why: broken.slice(0, 3).map(([p, x]) => `${p} ${x.bad}`).join(", "), score: 85, ask: `Betulkan halaman Radar4Life yang bermasalah untuk mesin pencari: ${broken.slice(0, 12).map(([p, x]) => `${p} (${x.bad})`).join(", ")}.` }] : [],
  };
}

/* ---------- Analyst: this week against last week, and one report every Monday ---------- */
const CHANNEL: Record<string, string> = { "social-instagram": "Instagram", "social-tiktok": "TikTok", "social-facebook": "Facebook", "social-pinterest": "Pinterest", "social-whatsapp": "WhatsApp", "social-telegram": "Telegram" };
export type Week = { monday: string; views: number; before: number; clicks: number; best: string | null; busiest: string | null; mail: number };
export async function analyst(env: Env, d: Deps): Promise<Report> {
  const t = secs(), today = isoAgo(t, 0), a = isoAgo(t, 7), b = isoAgo(t, 14);
  const [views, days, from, outs, subs, ai, aiIn] = await Promise.all([
    one(env, "SELECT SUM(CASE WHEN day>=? THEN n END) now, SUM(CASE WHEN day<? THEN n END) old FROM hits WHERE day>=? AND day<?", a, a, b, today),
    rows(env, "SELECT day, SUM(n) n FROM hits WHERE day>=? AND day<? GROUP BY day ORDER BY n DESC LIMIT 1", a, today),
    rows(env, "SELECT src, SUM(n) n FROM visits_from WHERE day>=? AND src LIKE 'social-%' GROUP BY src ORDER BY n DESC", b),
    one(env, "SELECT SUM(n) n FROM outs WHERE day>=? AND day<?", a, today),
    one(env, "SELECT COUNT(*) n FROM subscribers"),
    one(env, "SELECT SUM(CAST(v AS INTEGER)) n FROM office_state WHERE k>=? AND k<?", `ai:${a}`, `ai:${today}`),
    one(env, "SELECT SUM(n) n FROM visits_from WHERE day>=? AND day<? AND src='partner-ai'", a, today),
  ]);
  const now = Number(views.now ?? 0), old = Number(views.old ?? 0), clicks = Number(outs.n ?? 0), diff = old ? Math.round(((now - old) / old) * 100) : null, top = from[0], best = top && Number(top.n) >= 5 && Number(top.n) >= 2 * Number(from[1]?.n ?? 0) ? CHANNEL[top.src] ?? String(top.src) : null;
  const clock = ukClock(t), steps: Step[] = [], few = now < 100;
  if (diff !== null && diff <= -30 && old >= 100) steps.push({ id: "views-down", dept: "analyst", title: "Naikkan lagi jumlah pengunjung", why: `Dilihat ${n2(now)} kali dalam 7 hari, sebelumnya ${n2(old)}`, score: 62, ask: `Kunjungan Radar4Life turun: ${now} dilihat dalam 7 hari, sebelumnya ${old}.${best ? ` Sumber tamu terbaik: ${best}.` : ""} Cari penyebabnya di data, lalu buatkan satu konten yang paling mungkin menaikkannya.` });
  if (best) steps.push({ id: `best-${top.src}`, dept: "analyst", title: `Posting lagi di ${best}`, why: `${best} membawa ${n2(Number(top.n))} tamu dalam 14 hari, paling banyak dari semua channel`, score: 55, ask: `Buatkan reel Radar4Life berikutnya untuk ${best}, pakai penawaran terbaik hari ini.` });
  // Monday morning: last week in one message. Kept, so the Office can show it all week.
  const monday = isoAgo(t, (new Date(clock.date + "T12:00:00Z").getUTCDay() + 6) % 7), had = await read<Week | null>(env, "week", null);
  if (clock.date === monday && clock.min >= 450 && had?.monday !== monday) {
    const w: Week = { monday, views: now, before: old, clicks, best, busiest: days[0]?.day ?? null, mail: Number(subs.n ?? 0) };
    await save(env, "week", w);
    await d.push("Rapat Senin", `Minggu lalu ${n2(now)} kali dilihat (sebelumnya ${n2(old)}), ${n2(clicks)} klik keluar.${best ? ` Tamu terbanyak dari ${best}.` : ""}`).catch(() => {});
  }
  return {
    at: t, level: diff !== null && diff <= -30 && old >= 100 ? "warn" : "ok",
    line: diff === null ? `${n2(now)} kali dilihat dalam 7 hari` : `${n2(now)} kali dilihat dalam 7 hari, ${diff === 0 ? "sama dengan" : diff > 0 ? `naik ${diff}% dari` : `turun ${-diff}% dari`} minggu sebelumnya`,
    facts: [["Dilihat, 7 hari penuh", n2(now)], ["7 hari sebelumnya", n2(old)], ["Klik keluar", n2(clicks)], ["Pertanyaan dari AI", n2(Number(ai.n ?? 0))], ["Tamu dari AI", n2(Number(aiIn.n ?? 0))], ["Hari paling ramai", days[0] ? `${idDay(String(days[0].day))}, ${n2(Number(days[0].n))}` : "belum ada"], ["Pelanggan email", n2(Number(subs.n ?? 0))]],
    listName: "Tamu dari sosmed, 14 hari", list: from.map(r => ({ t: CHANNEL[r.src] ?? String(r.src), s: `${n2(Number(r.n))} kunjungan` })).concat(few ? [{ t: "Angkanya masih kecil", s: "Satu hari ramai bisa mengubah semuanya, jadi baca sebagai petunjuk, bukan kepastian" }] : []), steps,
  };
}

/* ---------- Planner: what the calendar asks for, what we already have, and which offers nobody has looked at ---------- */
export const ENOUGH = 3, AHEAD = 40, STALE_DAYS = 14;
/** Chain offers that leave the radar only because nobody read the page again: a day we chose ourselves counts too, a date of the company does not. */
export const CLIFF_DAYS = 10;
export async function planner(env: Env, d: Deps): Promise<Report> {
  const t = secs(), today = ukClock(t).date;
  const [live, stale] = await Promise.all([
    rows(env, "SELECT title, source, online, lat, lng FROM items WHERE hidden=0 AND end_at>? AND source!='osm'", t),
    rows(env, "SELECT place_name shop, COUNT(*) n, MIN(checked_at) at FROM items WHERE hidden=0 AND end_at>? AND source='curated' AND checked_at<? GROUP BY place_name ORDER BY n DESC, at", t, t - STALE_DAYS * DAY),
  ]);
  const soon = MOMENTS.filter(m => m.end >= today && daysTo(m, t) <= AHEAD).map(m => ({ m, d: daysTo(m, t), n: m.words && !m.to ? live.filter(i => m.words!.test(i.title) && !NOTICE.test(i.title)).length : null }));
  // A day that is only days away cannot be filled any more; the ones after it can.
  const thin = soon.filter(x => x.n !== null && x.n < ENOUGH && x.d >= 5), old = stale.reduce((a, r) => a + Number(r.n), 0), post = ALL_DAY_POSTS.filter(p => p.day >= today).sort((a, b) => a.day.localeCompare(b.day))[0];
  const towns = CITIES.map(c => ({ name: c.name, n: live.filter(i => !Number(i.online) && Math.hypot((i.lat - c.lat) * 69, (i.lng - c.lng) * 69 * Math.cos((c.lat * Math.PI) / 180)) <= 15).length })).sort((a, b) => a.n - b.n), low = towns[0];
  const steps: Step[] = [], cliff = liveOffers(t, await d.marks?.()).filter(o => o.officialEndAt == null && o.endAt < t + CLIFF_DAYS * DAY).sort((a, b) => a.endAt - b.endAt).map(o => ({ shop: CHAINS.find(c => c.key === o.chain)?.name ?? o.chain, title: o.title, url: o.url, end: new Date(o.endAt * 1000).toISOString().slice(0, 10) }));
  if (cliff.length) steps.push({ id: "chain-cliff", dept: "planner", title: `Baca ulang ${cliff.length === 1 ? cliff[0].shop : `${n2(cliff.length)} penawaran restoran dan toko besar`}`, why: `Hilang dari semua cabang ${idDay(cliff[0].end)} kalau halamannya tidak dibaca lagi`, score: 78, ask: `Baca lagi halaman resmi penawaran jaringan Radar4Life ini lewat Chrome, lalu perbarui tanggal ceknya hanya kalau masih berlaku: ${cliff.map(c => `${c.shop}: ${c.title} (hilang ${c.end}, ${c.url})`).join("; ")}.` });
  if (old >= 10) steps.push({ id: "stale", dept: "planner", title: `Cek ulang ${n2(old)} penawaran lama`, why: `Belum dilihat lagi lebih dari ${STALE_DAYS} hari. Mesin tidak bisa membaca halaman tokonya, dan yang lama hilang dari etalase`, score: 72, ask: `Cek ulang penawaran Radar4Life yang belum dilihat lebih dari ${STALE_DAYS} hari (${old} buah). Mulai dari toko ini: ${stale.slice(0, 15).map(r => `${String(r.shop).split(",")[0]} (${r.n})`).join(", ")}. Baca halaman resminya lewat Chrome, perbarui yang masih benar, keluarkan yang sudah habis.` });
  if (thin.length) steps.push({ id: `moment-${thin[0].m.id}`, dept: "planner", title: `Siapkan isi untuk ${thin[0].m.name}`, why: `${inDays(thin[0].d)}, baru ${thin[0].n} di radar`, score: thin[0].d <= 21 ? 66 : 48, ask: `Cari acara dan penawaran asli untuk ${thin[0].m.name} (${thin[0].m.start}) di seluruh UK dari sumber resmi, lalu siapkan untuk Radar4Life. Sekarang baru ada ${thin[0].n}.` });
  return {
    at: t, level: old >= 40 || thin.some(x => x.d <= 21) ? "warn" : "ok",
    line: thin.length ? `${thin[0].m.name} ${inDays(thin[0].d)}, isinya baru ${thin[0].n}` : soon[0] ? `Berikutnya ${soon[0].m.name}, ${inDays(soon[0].d)}` : "Tidak ada hari besar dalam waktu dekat",
    facts: [["Penawaran belum dilihat lebih dari 14 hari", n2(old)], [`Penawaran cabang yang hilang dalam ${CLIFF_DAYS} hari`, n2(cliff.length)], ["Kota paling tipis", low ? `${low.name}, ${n2(low.n)} acara dan penawaran` : "-"], ["Posting hari besar berikutnya", post ? `${idDay(post.day)}, terkirim sendiri ke Telegram` : "belum ada"]],
    listName: `Kalender ${AHEAD} hari ke depan`, list: soon.map(x => ({ t: `${x.m.name}, ${inDays(x.d)}`, s: x.n === null ? (x.m.to ? `Punya halaman sendiri: ${x.m.to}` : "Tidak butuh penawaran khusus") : `${n2(x.n)} di radar${x.n < ENOUGH ? ", masih kurang" : ""}` })), steps,
  };
}

/* ---------- Partner desk: do visitors press on, and which shops do we already bring the most of ---------- */
export async function partner(env: Env, d: Deps): Promise<Report> {
  const t = secs(), since = isoAgo(t, 14);
  const [v, o, shops, wait, paid] = await Promise.all([
    one(env, "SELECT SUM(n) n FROM hits WHERE day>=?", since), rows(env, "SELECT source, SUM(n) n FROM outs WHERE day>=? GROUP BY source ORDER BY n DESC", since),
    rows(env, "SELECT place_name shop, COUNT(*) n FROM items WHERE hidden=0 AND online=1 AND end_at>? AND source='curated' GROUP BY place_name ORDER BY n DESC, shop LIMIT 8", t),
    one(env, "SELECT COUNT(*) n FROM business_posts WHERE status='pending'"), one(env, "SELECT COUNT(*) n FROM items WHERE hidden=0 AND sponsored=1 AND end_at>?", t),
  ]);
  const views = Number(v.n ?? 0), clicks = o.reduce((a, r) => a + Number(r.n), 0), rate = views ? (clicks / views) * 100 : 0, next = d.jobs.filter(j => ["awin", "webgains", "impact"].includes(j.id) && j.due).map(j => ({ j, k: daysUntil(j.due!, t) })).sort((a, b) => a.k - b.k)[0], steps: Step[] = [];
  if (views >= 300 && rate < 2) steps.push({ id: "few-clicks", dept: "partner", title: "Buat lebih banyak pengunjung menekan penawaran", why: `${n2(clicks)} klik keluar dari ${n2(views)} kali dilihat dalam 14 hari. Tanpa klik, affiliate tidak menghasilkan`, score: 64, ask: `Di Radar4Life hanya ${clicks} klik ke toko dari ${views} tayangan dalam 14 hari. Periksa jalan pengunjung dari Home sampai tombol toko di HP, cari di mana mereka berhenti, dan perbaiki.` });
  return {
    at: t, level: views >= 300 && rate < 2 ? "warn" : "ok",
    line: views ? `${rate.toLocaleString("id-ID", { maximumFractionDigits: 1 })} klik keluar dari tiap 100 kali dilihat` : "Belum ada kunjungan untuk dihitung",
    facts: [["Klik keluar, 14 hari", n2(clicks)], ["Kali dilihat, 14 hari", n2(views)], ["Iklan aktif", n2(Number(paid.n ?? 0))], ["Kiriman toko menunggu", n2(Number(wait.n ?? 0))], ["Pendaftaran affiliate berikutnya", next ? `Awin, ${inDays(next.k)}` : "belum dijadwalkan"]],
    listName: "Toko dengan penawaran online terbanyak di radar", list: shops.map(r => ({ t: String(r.shop).split(",")[0], s: `${n2(Number(r.n))} penawaran aktif` })), steps,
  };
}

/* ---------- Secretary: deadlines. Rings once, three days before, and once on the day ---------- */
export async function clerk(env: Env, d: Deps): Promise<Report> {
  const t = secs(), done = new Set((await rows(env, "SELECT k FROM office_state WHERE k LIKE 'job:%'")).map(r => String(r.k).slice(4)));
  const open = d.jobs.filter(j => !done.has(j.id)), dated = open.filter(j => j.due).map(j => ({ j, k: daysUntil(j.due!, t) })).sort((a, b) => a.k - b.k), near = dated.filter(x => x.k <= 14), rung = await read<string[]>(env, "rung", []), hour = ukClock(t).min / 60;
  if (hour >= 9 && hour < 20) for (const { j, k } of dated) {
    const key = k <= 0 ? `${j.id}:${j.due}:0` : k <= 3 ? `${j.id}:${j.due}:3` : "";
    if (key && !rung.includes(key)) { rung.push(key); await save(env, "rung", rung.slice(-40)); await d.push(`Tenggat ${inDays(k)}`, j.text).catch(() => {}); }
  }
  return {
    at: t, level: dated.some(x => x.k < 0) ? "bad" : dated.some(x => x.k <= 3) ? "warn" : "ok",
    line: dated[0] ? `Tenggat terdekat ${idDay(dated[0].j.due!)}, ${inDays(dated[0].k)}` : "Tidak ada tenggat",
    facts: [["Tugas terbuka", n2(open.length)], ["Punya tenggat", n2(dated.length)]],
    listName: "Tenggat", list: dated.map(x => ({ t: x.j.text, s: `${idDay(x.j.due!)}, ${inDays(x.k)}` })),
    steps: near.map(x => ({ id: `job-${x.j.id}`, dept: "clerk", title: x.j.text, why: `Tenggat ${idDay(x.j.due!)}, ${inDays(x.k)}`, score: x.k <= 1 ? 95 : x.k <= 3 ? 82 : 60, go: "#tugas" })),
  };
}

/* ---------- Reception: people who wrote to us, and how long they have been waiting ---------- */
export const PROMISE_HOURS = 24;
export async function host(env: Env, _d: Deps): Promise<Report> {
  const t = secs(), [c, s, b, r, f, q] = await Promise.all([
    one(env, "SELECT COUNT(*) n, MIN(created_at) at FROM feed_comments WHERE status='pending'"), one(env, "SELECT COUNT(*) n, MIN(created_at) at FROM submissions WHERE status='pending'"),
    one(env, "SELECT COUNT(*) n FROM business_posts WHERE status='pending'"), one(env, "SELECT COUNT(DISTINCT r.item_id) n, MIN(r.created_at) at FROM reports r JOIN items i ON i.id=r.item_id WHERE i.hidden=0 AND i.end_at>?", t),
    one(env, "SELECT COUNT(*) n, MIN(at) at FROM finds WHERE status='new'"), rows(env, "SELECT q, SUM(n) n FROM misses WHERE day>=? GROUP BY q ORDER BY n DESC LIMIT 8", isoAgo(t, 14)),
  ]);
  const people = Number(c.n) + Number(s.n) + Number(b.n) + Number(r.n), first = Math.min(...[c, s, r].map(x => (Number(x.n) ? Number(x.at) : Infinity))), hrs = Number.isFinite(first) ? Math.floor((t - first) / 3600) : 0, late = people > 0 && hrs >= PROMISE_HOURS;
  const steps: Step[] = [];
  if (people) steps.push({ id: "people", dept: "host", title: `Jawab ${n2(people)} pengunjung`, why: hrs >= 1 ? `Yang pertama sudah menunggu ${n2(hrs)} jam` : "Baru saja masuk", score: late ? 98 : 90, go: "#meja" });
  // Only when he has paused the editor: otherwise the finds are not his work.
  if (Number(f.n) >= 1 && (await one(env, "SELECT COUNT(*) n FROM office_state WHERE k='pause:editor' AND v='1'")).n) steps.push({ id: "finds", dept: "host", title: `Pilih dari ${n2(Number(f.n))} temuan baru`, why: "Yang kamu pakai langsung tayang dan ikut diposting", score: 70, go: "#meja" });
  return {
    at: t, level: late ? "bad" : people ? "warn" : "ok",
    line: people ? `${n2(people)} orang menunggu jawaban${hrs >= 1 ? `, paling lama ${n2(hrs)} jam` : ""}` : "Tidak ada pengunjung yang menunggu",
    facts: [["Komentar", n2(Number(c.n))], ["Kiriman penawaran", n2(Number(s.n))], ["Penawaran dilaporkan", n2(Number(r.n))], ["Kiriman toko", n2(Number(b.n))], ["Temuan mesin", n2(Number(f.n))]],
    listName: "Dicari pengunjung tapi tidak ketemu, 14 hari", list: q.map(x => ({ t: String(x.q), s: `${n2(Number(x.n))} kali` })), steps,
  };
}

/* ---------- Engineer: does the site answer, how fast, and what keeps failing ---------- */
export const PROBES: [string, string][] = [["Halaman depan", "/"], ["Daftar penawaran", "/api/items?lat=53.8&lng=-1.55&radius=10"], ["Shop offers", "/online"], ["Peta", "/map"], ["Kids", "/kids/leeds"]];
const SOURCES: Record<string, string> = { fuel: "Harga BBM", osm: "Peta", openactive: "Olahraga dan kegiatan", curated: "Penawaran cek tangan" };
/** Doors only the owner may open. Asked without a token, each of them must refuse. */
export const DOORS = ["/api/admin/check", "/api/admin/items", "/api/admin/submissions", "/api/admin/sources", "/api/admin/business-posts"];
/** Answers anybody may read. None of them may ever hold one of our keys or a visitor's address. */
export const OPEN = ["/api/office", "/api/fresh", "/api/items?online=1"];
/** The rules our own page must hand to every browser. */
export const SHIELDS = ["content-security-policy", "strict-transport-security", "x-frame-options", "x-content-type-options"];
/** Our own secrets, found by the name of the setting. What is public by design (the push key, the map key's id) is left out. */
const secrets = (env: Env) => Object.entries(env as unknown as Record<string, unknown>).filter(([k, v]) => /TOKEN|SECRET|PRIVATE|PASSWORD|_KEY$/.test(k) && !/PUBLIC/.test(k) && typeof v === "string" && v.length >= 12).map(([k, v]) => [k, v as string]);
/** What is not safe right now, in the owner's words. Names a setting at most, never its value. */
export async function unsafe(env: Env, d: Deps): Promise<string[]> {
  const out: string[] = [], keys = secrets(env);
  for (const p of DOORS) { const r = await d.page(p); await r.arrayBuffer(); if (r.status !== 401 && r.status !== 403 && r.status !== 429) out.push(`${p} terbuka tanpa token (menjawab ${r.status})`); }
  for (const p of OPEN) {
    const text = await (await d.page(p)).text();
    for (const [name, v] of keys) if (text.includes(v)) out.push(`${name} terbaca di ${p}`);
    if (/"(?:email|contact|ip_hash|device_id|endpoint)"\s*:/.test(text)) out.push(`Data pribadi terbaca di ${p}`);
  }
  const front = await d.page("/"); await front.arrayBuffer();
  const gone = SHIELDS.filter(h => !front.headers.get(h)); if (gone.length) out.push(`Perisai halaman hilang: ${gone.join(", ")}`);
  return out;
}
export async function engineer(env: Env, d: Deps): Promise<Report> {
  const t = secs(), holes = await unsafe(env, d), took: { name: string; path: string; ms: number; status: number }[] = [];
  for (const [name, path] of PROBES) { const a = Date.now(), r = await d.page(path); await r.arrayBuffer(); took.push({ name, path, ms: Date.now() - a, status: r.status }); }
  const [runs, crash] = await Promise.all([
    rows(env, "SELECT source, COUNT(*) n, SUM(error IS NOT NULL) bad, MAX(CASE WHEN error IS NOT NULL THEN substr(error,1,120) END) why FROM source_runs WHERE ran_at>? GROUP BY source", t - DAY),
    rows(env, "SELECT text, COUNT(*) n FROM office_log WHERE dept='Engineering' AND ts>? GROUP BY text ORDER BY n DESC LIMIT 5", t - DAY),
  ]);
  const down = took.filter(x => x.status !== 200), slow = took.filter(x => x.ms > 3000), told = await read<string[]>(env, "unsafe", []), weak = runs.filter(r => Number(r.n) >= 8 && Number(r.bad) / Number(r.n) >= 0.25), steps: Step[] = [];
  if (holes.length) steps.push({ id: "eng-safe", dept: "engineer", title: "Tutup celah keamanan sekarang", why: holes[0].slice(0, 160), score: 100, ask: `Darurat keamanan Radar4Life: ${holes.join("; ")}. Cari sebabnya, tutup celahnya, dan periksa apakah kunci perlu diganti.` });
  // Rings once for every new hole, day or night; a hole that was closed and comes back rings again.
  if (holes.some(h => !told.includes(h))) await d.push("Celah keamanan", holes[0].slice(0, 160)).catch(() => {});
  if (holes.join() !== told.join()) await save(env, "unsafe", holes);
  if (down.length) steps.push({ id: "eng-down", dept: "engineer", title: `Betulkan sekarang: ${down.map(x => x.name).join(", ")}`, why: down.map(x => `${x.name} menjawab ${x.status}`).join(", "), score: 100, ask: `Darurat Radar4Life: ${down.map(x => `${x.path} menjawab ${x.status}`).join(", ")}. Cari sebabnya dan betulkan.` });
  if (crash.length) steps.push({ id: "eng-crash", dept: "engineer", title: "Betulkan mesin yang berhenti karena error", why: `${n2(crash.reduce((a, r) => a + Number(r.n), 0))} kali dalam 24 jam`, score: 88, ask: `Mesin Radar4Life berhenti karena error dalam 24 jam terakhir: ${crash.map(r => `${r.text} (${r.n} kali)`).join("; ")}. Cari sebabnya dan betulkan.` });
  for (const r of weak.slice(0, 2)) steps.push({ id: `eng-${String(r.source).replace(/[^a-z0-9-]/g, "")}`, dept: "engineer", title: `Betulkan pengambilan ${SOURCES[r.source] ?? r.source}`, why: `${n2(Number(r.bad))} dari ${n2(Number(r.n))} pengambilan gagal dalam 24 jam`, score: 68, ask: `Sumber data "${r.source}" di Radar4Life gagal ${r.bad} dari ${r.n} kali dalam 24 jam. Pesan terakhir: ${r.why}. Cari sebabnya dan betulkan.` });
  return {
    at: t, level: holes.length || down.length || crash.length ? "bad" : slow.length || weak.length ? "warn" : "ok",
    line: holes.length ? `${n2(holes.length)} celah keamanan terbuka` : down.length ? `${down.map(x => x.name).join(", ")} tidak menjawab` : weak.length ? `Website menjawab, tapi ${SOURCES[weak[0].source] ?? weak[0].source} gagal ${n2(Number(weak[0].bad))} dari ${n2(Number(weak[0].n))} kali` : slow.length ? `${slow[0].name} lambat di server` : "Website menjawab, pintunya terkunci, dan semua sumber data lancar",
    facts: [["Keamanan", holes.length ? `${n2(holes.length)} celah` : `aman, ${n2(DOORS.length + OPEN.length + SHIELDS.length)} hal diperiksa`], ...took.map(x => [x.name, x.status === 200 ? `${n2(x.ms)} ms di server` : `menjawab ${x.status}`] as [string, string]), ["Mesin berhenti, 24 jam", n2(crash.reduce((a, r) => a + Number(r.n), 0))]],
    listName: "Sumber data, 24 jam", list: runs.map(r => ({ t: SOURCES[r.source] ?? String(r.source), s: `${n2(Number(r.n) - Number(r.bad))} dari ${n2(Number(r.n))} berhasil` })), steps,
  };
}

/* ---------- Designer: what makes our cards look untidy. It measures and reports; it never changes a text or a picture by itself ---------- */
export const LONG_TITLE = 70, LONG_LABEL = 22, SAME_PHOTO = 4;
/** What stands in the header of Home that week, in Indonesian for the Office. */
const HEAD_ID: Record<string, string> = { piggy: "celengan", jar: "toples koin", crayons: "krayon", postbox: "kotak pos", houses: "rumah warna-warni", street: "jalan tua", playground: "taman bermain", mug: "cangkir hangat", readers: "di perpustakaan", tools: "dinding perkakas", pens: "krayon berjajar", station: "stasiun", library: "perpustakaan", park: "taman", corgi: "corgi duduk", corgi2: "corgi rebahan", gift: "kado", gifts: "tumpukan kado", popcorn: "popcorn", case: "koper" };
export const headNames = (t: number) => { const h = headsOf(new Date(t * 1000)).pics; return Object.values(h).map(x => HEAD_ID[x.id] ?? "orang").join(", "); };
export async function designer(env: Env, _d: Deps): Promise<Report> {
  const t = secs(), all = await rows(env, "SELECT title, place_name shop, value_label label, COALESCE(og_image_url, image_url, geo_img) pic FROM items WHERE hidden=0 AND source='curated' AND end_at>?", t);
  const long = all.filter(i => i.title.length > LONG_TITLE), label = all.filter(i => i.label.length > LONG_LABEL), loud = all.filter(i => (String(i.title).match(/[A-Z]{4,}/g) ?? []).length >= 3), bare = all.filter(i => !i.pic), pics = new Map<string, Row[]>();
  for (const i of all) if (i.pic) pics.set(i.pic, [...(pics.get(i.pic) ?? []), i]);
  const same = [...pics.values()].filter(v => v.length >= SAME_PHOTO).sort((a, b) => b.length - a.length), untidy = new Set([...long, ...label, ...loud]).size, steps: Step[] = [];
  const name = (i: Row) => `${String(i.shop).split(",")[0]}: ${i.title}`;
  if (untidy >= 10) steps.push({ id: "tidy-cards", dept: "designer", title: `Rapikan tulisan di ${n2(untidy)} kartu`, why: `${n2(long.length)} judul terlalu panjang, ${n2(label.length)} label harga terlalu panjang`, score: 58, ask: `Rapikan kartu penawaran Radar4Life. Judul terlalu panjang: ${long.slice(0, 12).map(name).join("; ")}. Label terlalu panjang: ${label.slice(0, 12).map(i => `${String(i.shop).split(",")[0]}: ${i.label}`).join("; ")}. Pendekkan tanpa menghilangkan syaratnya, dan simpan judul lama di "was". Total ${untidy} kartu.` });
  if (same.length) steps.push({ id: "same-photo", dept: "designer", title: `Ganti foto kembar di ${n2(same.length)} toko`, why: `${String(same[0][0].shop).split(",")[0]} memakai foto yang sama di ${n2(same[0].length)} kartu`, score: 50, ask: `Di Radar4Life ada foto yang sama di banyak kartu: ${same.slice(0, 10).map(v => `${String(v[0].shop).split(",")[0]} (${v.length} kartu)`).join(", ")}. Cari foto asli yang berbeda dan boleh dipakai, atau pakai kartu teks yang bersih.` });
  const pct = all.length ? Math.round(((all.length - bare.length) / all.length) * 100) : 0;
  return {
    at: t, level: untidy >= 40 || same.length >= 5 ? "warn" : "ok", line: untidy || same.length ? `${n2(untidy)} kartu tulisannya kepanjangan, ${n2(same.length)} foto dipakai berulang` : "Semua kartu rapi",
    facts: [["Header minggu ini", headNames(t)], ["Header minggu depan", headNames(t + 7 * DAY)], ["Kartu cek tangan", n2(all.length)], ["Punya foto", `${pct}%`], ["Judul lebih dari 70 huruf", n2(long.length)], ["Label harga lebih dari 22 huruf", n2(label.length)], ["Foto yang dipakai 4 kali atau lebih", n2(same.length)]],
    listName: "Paling perlu dirapikan", list: [...same.slice(0, 4).map(v => ({ t: String(v[0].shop).split(",")[0], s: `Foto yang sama di ${n2(v.length)} kartu` })), ...long.sort((a, b) => b.title.length - a.title.length).slice(0, 5).map(i => ({ t: String(i.title), s: `${n2(i.title.length)} huruf` }))], steps,
  };
}

export const DEPTS: Record<string, (env: Env, d: Deps) => Promise<Report>> = { engineer, designer, guide, analyst, planner, partner, clerk, host };
/** Runs one department and keeps its report. */
export async function runDept(env: Env, id: string, d: Deps) { const r = await DEPTS[id](env, d); await save(env, `dept:${id}`, r); return r; }
/** Every report, and the steps that are not put aside, the most urgent first. */
export async function reports(env: Env): Promise<{ depts: Record<string, Report>; steps: Step[]; week: Week | null; off: string[] }> {
  const t = secs(), all = await rows(env, "SELECT k, v FROM office_state WHERE k LIKE 'dept:%' OR k LIKE 'snooze:%' OR k='week'"), depts: Record<string, Report> = {}, off = new Set<string>(); let week: Week | null = null;
  for (const r of all) { const k = String(r.k); try { if (k === "week") week = JSON.parse(r.v); else if (k.startsWith("dept:")) depts[k.slice(5)] = JSON.parse(r.v); else if (Number(r.v) > t) off.add(k.slice(7)); } catch { /* one broken row never empties the page */ } }
  return { depts, week, off: [...off], steps: Object.values(depts).flatMap(x => x.steps).filter(s => !off.has(s.id)).sort((a, b) => b.score - a.score) };
}
/** "Selesai" and "Besok": the step comes back by itself when its number still asks for it. */
export async function putAside(env: Env, id: string, days: number) {
  if (!/^[a-z0-9-]{1,40}$/.test(id)) return false;
  await env.DB.batch([env.DB.prepare("DELETE FROM office_state WHERE k LIKE 'snooze:%' AND CAST(v AS INTEGER)<?").bind(secs()), env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(`snooze:${id}`, String(secs() + Math.min(14, Math.max(1, days)) * DAY))]);
  return true;
}
