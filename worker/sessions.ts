// GET /api/feed/sessions?lat=&lng=  : official open-data sessions (OpenActive) starting in the next 7 days within 15 miles, soonest first.
// The Feed list only holds items that have already started, so the weekly strip needs its own small query.
import type { Env } from "./index";
import { haversineMiles } from "../src/radar";

export const SESSIONS_RADIUS_MILES = 15;
export const SESSIONS_WINDOW_DAYS = 7;
export const SESSIONS_MAX = 60;

export type WeekSessionRow = {
  id: number; title: string; placeName: string; startAt: number; endAt: number; valueLabel: string; url: string | null; miles: number;
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "private, max-age=120" } });

export async function getFeedSessions(req: Request, env: Pick<Env, "DB">, nowSec = Math.floor(Date.now() / 1000)): Promise<Response> {
  const url = new URL(req.url);
  const lat = parseFloat(url.searchParams.get("lat") ?? ""), lng = parseFloat(url.searchParams.get("lng") ?? "");
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 49 || lat > 61 || lng < -9 || lng > 2.5) return json({ sessions: [] }, 400);
  const dLat = SESSIONS_RADIUS_MILES / 69 + 0.01;
  const dLng = SESSIONS_RADIUS_MILES / (69.05 * Math.cos((lat * Math.PI) / 180)) + 0.01;
  const rows = (await env.DB.prepare(
    `SELECT i.id, i.title, i.place_name, i.lat, i.lng, i.start_at, i.end_at, i.value_label, i.source_url
     FROM items i
     WHERE i.hidden=0 AND i.source='openactive' AND i.online=0 AND i.start_at>=? AND i.start_at<=?
       AND i.lat BETWEEN ? AND ? AND i.lng BETWEEN ? AND ?
       AND (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id) < 3
     ORDER BY i.start_at LIMIT 400`
  ).bind(nowSec, nowSec + SESSIONS_WINDOW_DAYS * 86400, lat - dLat, lat + dLat, lng - dLng, lng + dLng).all<Record<string, any>>()).results ?? [];
  const sessions: WeekSessionRow[] = [];
  for (const r of rows) {
    const miles = haversineMiles({ lat, lng }, { lat: Number(r.lat), lng: Number(r.lng) });
    if (!(miles <= SESSIONS_RADIUS_MILES)) continue;
    const u = typeof r.source_url === "string" && r.source_url.startsWith("https://") ? r.source_url : null;
    sessions.push({
      id: Number(r.id), title: String(r.title), placeName: String(r.place_name), startAt: Number(r.start_at), endAt: Number(r.end_at),
      valueLabel: String(r.value_label ?? ""), url: u, miles: Math.round(miles * 10) / 10,
    });
    if (sessions.length >= SESSIONS_MAX) break;
  }
  return json({ sessions, radiusMiles: SESSIONS_RADIUS_MILES, windowDays: SESSIONS_WINDOW_DAYS });
}
