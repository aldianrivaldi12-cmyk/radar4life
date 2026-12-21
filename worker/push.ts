import { buildPushPayload, type PushSubscription } from "@block65/webcrypto-web-push";
import { miles, now, type Env } from "./index";

type Sub = { endpoint: string; p256dh: string; auth: string; lat: number; lng: number; radius: number; cats: string; last_sent_at: number };
type Sender = (endpoint: string, init: RequestInit) => Promise<{ status: number }>;

export const pushReady = (env: Env) => !!env.VAPID_PUBLIC && !!env.VAPID_PRIVATE;

const MIN_GAP_SECONDS = 1800; // at most one push per person every 30 minutes
const LOOKBACK_SECONDS = 2 * 3600; // only items added in the last 2 hours count as "new"

export async function notifyAll(env: Env, send: Sender = (u, i) => fetch(u, i)) {
  if (!pushReady(env)) return { subs: 0, sent: 0, removed: 0 };
  const t = now();
  const subs = (await env.DB.prepare("SELECT * FROM push_subs WHERE ?-last_sent_at>=?").bind(t, MIN_GAP_SECONDS).all<Sub>()).results;
  let sent = 0, removed = 0;
  for (const s of subs) {
    const cats = s.cats ? s.cats.split(",") : [];
    const dLat = s.radius / 69, dLng = s.radius / (69 * Math.max(Math.cos((s.lat * Math.PI) / 180), 0.2));
    type R = { id: number; type: string; category: string; title: string; place_name: string; value_label: string; lat: number; lng: number; d: number };
    const rows: R[] = (await env.DB.prepare(
      `SELECT i.id,i.type,i.category,i.title,i.place_name,i.value_label,i.lat,i.lng FROM items i
       WHERE i.hidden=0 AND i.created_at>? AND i.end_at>? AND i.start_at<=?
         AND (i.source!='openactive' OR i.value_label='Free')
         AND i.lat BETWEEN ? AND ? AND i.lng BETWEEN ? AND ?
         AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.endpoint=? AND p.item_id=i.id)
         AND (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id)<3
       ORDER BY i.created_at DESC LIMIT 20`
    ).bind(t - LOOKBACK_SECONDS, t, t, s.lat - dLat, s.lat + dLat, s.lng - dLng, s.lng + dLng, s.endpoint).all<Omit<R, "d">>()).results
      .map(r => ({ ...r, d: miles(s.lat, s.lng, r.lat, r.lng) }))
      .filter(r => r.d <= s.radius && (!cats.length || cats.includes(r.category)))
      .sort((a, b) => a.d - b.d);
    if (!rows.length) continue;
    const first = rows[0];
    const body = rows.length === 1
      ? { title: `${first.value_label || "Offer"} · ${first.place_name}`, body: `${first.title} (${first.d.toFixed(1)} mi away)`, url: "/" }
      : { title: `${rows.length} new offers near you`, body: `${first.title} at ${first.place_name} and ${rows.length - 1} more`, url: "/" };
    const sub: PushSubscription = { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } };
    try {
      const payload = await buildPushPayload({ data: JSON.stringify(body), options: { ttl: 3600, urgency: "normal" } }, sub,
        { subject: env.VAPID_SUBJECT || "mailto:hello@radar4life.com", publicKey: env.VAPID_PUBLIC!, privateKey: env.VAPID_PRIVATE! });
      const res = await send(s.endpoint, payload as RequestInit);
      if (res.status === 404 || res.status === 410) { // person turned alerts off or uninstalled
        await env.DB.prepare("DELETE FROM push_subs WHERE endpoint=?").bind(s.endpoint).run();
        removed++; continue;
      }
      if (res.status >= 200 && res.status < 300) {
        sent++;
        await env.DB.batch([
          env.DB.prepare("UPDATE push_subs SET last_sent_at=? WHERE endpoint=?").bind(t, s.endpoint),
          ...rows.map(r => env.DB.prepare("INSERT OR IGNORE INTO push_sent (endpoint,item_id) VALUES (?,?)").bind(s.endpoint, r.id)),
        ]);
      }
    } catch { /* one bad subscription must not stop the rest */ }
  }
  await env.DB.prepare("DELETE FROM push_sent WHERE item_id NOT IN (SELECT id FROM items)").run();
  return { subs: subs.length, sent, removed };
}
