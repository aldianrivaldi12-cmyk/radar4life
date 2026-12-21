import { flushSync } from "react-dom";
import { useCallback, useEffect, useState } from "react";
import { pushSaved } from "./account";
import { openState } from "./hours";

export type Item = {
  id: number; type: string; category: string; title: string; placeName: string; postcode: string;
  lat: number; lng: number; startAt: number; endAt: number; officialEndAt?: number | null; recheckAt?: number | null; valueLabel: string; savingPence: number;
  source: string; sourceUrl: string | null; website: string | null; imageUrl: string | null; ogImageUrl?: string | null; logoUrl?: string | null; imagePage: string | null; imageCredit?: string | null; imageLicence?: string | null; brandDomain?: string | null; hours?: string | null; checkedAt: number; postedAt?: number | null; humanVerified?: boolean; sponsored: boolean;
  distanceMiles: number | null; more?: number; sourceScore: number | null; online: boolean; affiliate: boolean; worked: number; failed: number; hot?: number; cold?: number; confirmed?: number;
};
export type Loc = { lat: number; lng: number; label: string };
export const DEFAULT_LOC: Loc = { lat: 50.8225, lng: -0.1372, label: "Brighton" };

const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

// Anonymous counts: one number per day per page, and per offer source for outbound clicks. Nothing personal is sent.
const ping = (url: string, body: unknown) => { try { fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => { /* counting is best effort */ }); } catch { /* ignore */ } };
// The ?s= tag from a poster, box or post is sent with the first page view only.
let from = typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("s") ?? "";
export const trackView = (path: string) => { ping("/api/hit", from ? { path, s: from } : { path }); from = ""; };
export const trackOut = (source: string) => ping("/api/out", { source });

// Hot / Cold votes: what this phone voted is kept on the phone; the counts live on the server.
export type Heat = Record<string, 1 | -1>;
export async function heatVote(itemId: number, v: 1 | -1): Promise<{ hot: number; cold: number; mine: 0 | 1 | -1 } | null> {
  try {
    const r = await fetch("/api/heat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId, v, deviceId: deviceId() }) });
    if (!r.ok) return null;
    const d = (await r.json()) as { hot: number; cold: number; mine: 0 | 1 | -1 };
    const h = read<Heat>("r4l_heat", {}); if (d.mine) h[itemId] = d.mine; else delete h[itemId]; write("r4l_heat", h);
    return d;
  } catch { return null; }
}
export const myHeat = (itemId: number): 0 | 1 | -1 => read<Heat>("r4l_heat", {})[itemId] ?? 0;
export const heatOf = (i: { hot?: number; cold?: number }) => (i.hot ?? 0) - (i.cold ?? 0);

export function deviceId() {
  let id = read<string>("r4l_device", "");
  if (!id) { id = crypto.randomUUID(); write("r4l_device", id); }
  return id;
}

function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => read(key, init));
  const set = useCallback((n: T | ((p: T) => T)) => setV(p => { const x = typeof n === "function" ? (n as (p: T) => T)(p) : n; write(key, x); queueMicrotask(() => window.dispatchEvent(new CustomEvent("r4l-store", { detail: key }))); return x; }), [key]);
  // Other copies of the same hook (header, pages) pick up a change made elsewhere, so a new place or radius shows at once.
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent).detail === key) { const n = read<T>(key, init); setV(p => (JSON.stringify(p) === JSON.stringify(n) ? p : n)); } };
    window.addEventListener("r4l-store", on);
    return () => window.removeEventListener("r4l-store", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [v, set] as const;
}
export const useSaved = () => {
  const [ids, set] = useStored<number[]>("r4l_saved", []);
  // Signing in merges this device's list with the account's list in the background, then tells every open list to reload.
  useEffect(() => { const on = () => set(read<number[]>("r4l_saved", [])); window.addEventListener("r4l-saved", on); return () => window.removeEventListener("r4l-saved", on); }, [set]);
  return { ids, toggle: (id: number) => { pushSaved(id, !ids.includes(id)); set(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id])); } };
};
export const useReported = () => {
  const [ids, set] = useStored<number[]>("r4l_reported", []);
  return { ids, add: (id: number) => set(p => (p.includes(id) ? p : [...p, id])) };
};
export const useConfirmed = () => {
  const [ids, set] = useStored<number[]>("r4l_confirmed", []);
  return { ids, add: (id: number) => set(p => (p.includes(id) ? p : [...p, id])) };
};
export async function confirmValid(itemId: number): Promise<number | null> {
  try {
    const r = await fetch("/api/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId, deviceId: deviceId() }) });
    return r.ok ? ((await r.json()) as { confirmed: number }).confirmed : null;
  } catch { return null; }
}
export function reportMiss(q: string) {
  fetch("/api/miss", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q }) }).catch(() => { /* counter only, safe to lose */ });
}
export const useRadius = () => useStored<number>("r4l_radius", 10);

export function useLocation() {
  const [raw, setLoc] = useStored<Loc>("r4l_loc", DEFAULT_LOC);
  // "Near you" read badly in sentences ("Best right now near Near you"); older saved locations are renamed on read.
  const loc = raw.label === "Near you" ? { ...raw, label: "your location" } : raw;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shareGps = () => {
    if (!navigator.geolocation) { setError("Your browser can't share location."); return; }
    setBusy(true); setError("");
    navigator.geolocation.getCurrentPosition(
      p => { setLoc({ lat: p.coords.latitude, lng: p.coords.longitude, label: "your location" }); setBusy(false); },
      () => { setError("Location blocked. Type your postcode instead."); setBusy(false); },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };
  const lookupPostcode = async (pc: string) => {
    setBusy(true); setError("");
    try {
      const r = await fetch(`/api/geocode?postcode=${encodeURIComponent(pc)}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Postcode not found");
      setLoc({ lat: d.lat, lng: d.lng, label: pc.toUpperCase() });
    } catch (e) { setError(e instanceof Error ? e.message : "Postcode not found"); }
    setBusy(false);
  };
  const setPlace = (lat: number, lng: number, label: string) => { setError(""); setLoc({ lat, lng, label }); };
  return { loc, busy, error, shareGps, lookupPostcode, setPlace };
}

export function useNow() {
  const [n, setN] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => { const t = setInterval(() => setN(Math.floor(Date.now() / 1000)), 30000); return () => clearInterval(t); }, []);
  return n;
}
// Map-data places (libraries, museums, fridges) are always there: their stored end date is only a freshness window, never a real deadline.
export const isStanding = (i: { source: string }) => i.source === "osm";
// Official end date only: never show a fabricated "Ends" countdown for ongoing offers without a stated end date.
export const officialEnd = (i: { source: string; endAt: number; officialEndAt?: number | null }): number | null =>
  i.officialEndAt !== undefined ? i.officialEndAt : (i.source === "curated" || i.source === "osm" ? null : i.endAt);
export const formatCheckedDate = (t: number) =>
  t > 0 ? "Checked " + new Date(t * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" }) : "";
export const formatUpdatedDate = (t: number) =>
  t > 0 ? "Updated " + new Date(t * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" }) : "";
export const formatPostedDate = (t: number) =>
  t > 0 ? "Posted " + new Date(t * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" }) : "";
export const isOfficialFeedSource = (src: string) =>
  src === "openactive" || src === "osm" || src === "ticketmaster" || src === "awin" || src === "tickts";
export const leftOf = (i: { source: string; endAt: number; officialEndAt?: number | null; checkedAt: number }, now: number) => {
  if (isStanding(i)) return "Always free to visit";
  const end = officialEnd(i);
  if (end != null) return formatLeft(end, now);
  return isOfficialFeedSource(i.source) ? formatUpdatedDate(i.checkedAt) : formatCheckedDate(i.checkedAt);
};
// Strict Free rule: £0 with no spend requirement. Conditional freebies are labelled "Free with spend" / treated as deals.
const SPEND_FREE_RE = /\b(when you spend|spend £|adult spends|with an? (full[- ]price )?(adult|qualifying|mattress|order)|with every order|with 2 |per adult|£\d+\+?\s*(spend|delivery|entry|tuesday)|paid membership|groups? of \d+)/i;
export const isFreeWithSpend = (i: { type: string; title: string; valueLabel?: string }) =>
  i.type === "free" && SPEND_FREE_RE.test(`${i.title} ${i.valueLabel ?? ""}`);
const VALID_TYPES = new Set(["free", "coupons", "deals", "clearance", "events"]);
export const effectiveType = (i: { type: string; title: string; valueLabel?: string }) =>
  isFreeWithSpend(i) ? "deals" : (VALID_TYPES.has(i.type) ? i.type : "deals");
export const startOfToday = (now: number) => now - (now % 86400);
export const endsToday = (i: { source: string; endAt: number; officialEndAt?: number | null }, now: number) => {
  const end = officialEnd(i);
  return end != null && end > now && end <= startOfToday(now) + 86400;
};
export const isPastDated = (i: { type: string; source: string; startAt: number; endAt: number; officialEndAt?: number | null }, now: number) => {
  const end = officialEnd(i);
  if (i.endAt <= now || (end != null && end <= now)) return true;
  if (i.type === "events" && i.startAt < startOfToday(now)) return true;
  return false;
};
// Honest "Open now": ONLY venues with confirmed opening hours saying they are open right now.
export const isOpenNow = (i: { hours?: string | null }, now: number) =>
  openState(i.hours, now)?.open === true;
// Honest "Live now": excludes standing places, past/future items, closed venues, and recurring sessions scheduled for another weekday/time.
const WD_MAP: Record<string, number> = { sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6 };
const parseAmPm = (h: string, m: string | undefined, ap: string) => {
  let hr = Number(h) % 12;
  if (ap.toLowerCase() === "pm") hr += 12;
  return hr * 60 + Number(m || 0);
};
export function isLiveNowItem(i: { type: string; source: string; title: string; hours?: string | null; startAt: number; endAt: number; officialEndAt?: number | null }, now: number): boolean {
  if (isStanding(i) || isPastDated(i, now) || i.startAt > now) return false;
  if (openState(i.hours, now)?.open === false) return false;
  // Check explicit weekday schedules in title (e.g. "Thursdays 10am-12pm") — skip ranges like "Mon-Fri" or "every day".
  if (!/\b(every\s*day|daily|mon\s*[-–]\s*(fri|sun|sat)|7\s*days)\b/i.test(i.title)) {
    const days = [...i.title.matchAll(/\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day)?s?\b/gi)]
      .map(m => WD_MAP[m[1].toLowerCase().slice(0, 3)])
      .filter((d): d is number => d !== undefined);
    if (days.length > 0) {
      const ukParts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(now * 1000));
      const wdStr = (ukParts.find(p => p.type === "weekday")?.value ?? "").toLowerCase().slice(0, 3);
      const todayWd = WD_MAP[wdStr];
      if (todayWd !== undefined && !days.includes(todayWd)) return false;
      const tm = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*[-–to]+\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(i.title);
      if (tm) {
        const ukMin = Number(ukParts.find(p => p.type === "hour")?.value ?? 0) * 60 + Number(ukParts.find(p => p.type === "minute")?.value ?? 0);
        const sMin = parseAmPm(tm[1], tm[2], tm[3]);
        const eMin = parseAmPm(tm[4], tm[5], tm[6]);
        if (ukMin < sMin || ukMin > eMin) return false;
      }
    }
  }
  return true;
}
// Shared link-sharing helper with guaranteed fallback and clear status return for UI feedback.
export async function shareLink(data: { title: string; text: string; url: string }): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share(data);
      return "shared";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return "cancelled";
    }
  }
  const clip = `${data.text} ${data.url}`.trim();
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(clip);
      return "copied";
    }
  } catch { /* fallback below */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = clip;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok ? "copied" : "failed";
  } catch {
    return "failed";
  }
}
export const formatLeft = (end: number, now: number) => {
  const s = end - now; if (s <= 0) return "Ended";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h >= 24) return "Ends " + new Date(end * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" });
  if (h > 0) return m > 0 ? `Ends in ${h}h ${m} min` : `Ends in ${h}h`;
  return m > 0 ? `Ends in ${m} min` : "Ends in <1 min";
};
export const formatStart = (start: number) =>
  "Starts " + new Date(start * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const formatAgo = (t: number, now: number) => {
  const m = Math.max(0, Math.floor((now - t) / 60));
  return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago`;
};
export const pounds = (p: number) => `£${(p / 100).toFixed(2)}`;

// Real walking and driving times. Cards ask for theirs when they come into view; asks are batched into one call per moment.
type Trip = { m: "walk" | "drive"; min: number };
const trips = new Map<string, Trip>();
let origin: { lat: number; lng: number } | null = null;
const wanted = new Set<number>(), asked = new Set<string>();
let tripTimer: ReturnType<typeof setTimeout> | undefined;
const oKey = () => (origin ? `${origin.lat.toFixed(3)},${origin.lng.toFixed(3)}` : "");
export const tripFor = (id: number) => trips.get(`${oKey()}:${id}`);
export function wantTrip(id: number) {
  if (!origin || trips.has(`${oKey()}:${id}`) || asked.has(`${oKey()}:${id}`)) return;
  wanted.add(id);
  clearTimeout(tripTimer);
  tripTimer = setTimeout(async () => {
    const o = origin, key = oKey(), ids = [...wanted].slice(0, 40); ids.forEach(i => wanted.delete(i));
    if (!o || !ids.length) return;
    ids.forEach(i => asked.add(`${key}:${i}`));
    try {
      const r = await fetch(`/api/travel?lat=${o.lat}&lng=${o.lng}&ids=${ids.join(",")}`);
      const d = (await r.json()) as { times?: Record<string, Trip> };
      for (const [id, t] of Object.entries(d.times ?? {})) trips.set(`${key}:${id}`, t);
      if (Object.keys(d.times ?? {}).length) window.dispatchEvent(new Event("r4l-trips"));
      ids.forEach(i => { if (!trips.has(`${key}:${i}`)) asked.delete(`${key}:${i}`); }); // try again later for places with no answer
    } catch { ids.forEach(i => asked.delete(`${key}:${i}`)); }
    if (wanted.size) { const w = [...wanted]; wanted.clear(); w.forEach(wantTrip); }
  }, 400);
}

// Last answers are kept in memory so a page that opens again shows them straight away (no empty screen, no counts back to a dash)
// and then refreshes in the background. Offers are never shown as fresh from this copy: the live answer always replaces it.
// A read that hits a brief server or network hiccup is tried twice more before anyone sees an error.
export async function fetchAgain(url: string): Promise<Response> {
  for (let k = 0; ; k++) {
    const r = await fetch(url).catch(e => { if (k >= 2) throw e; return null; });
    if (r && (r.status < 500 || k >= 2)) return r;
    await new Promise(ok => setTimeout(ok, 400 * (k + 1)));
  }
}
const itemsHold = new Map<string, Item[]>();
const holdItems = (k: string, v: Item[]) => { itemsHold.delete(k); itemsHold.set(k, v); if (itemsHold.size > 24) itemsHold.delete(itemsHold.keys().next().value as string); };
export const cachedItems = (params: Record<string, string>): Item[] | null => itemsHold.get(new URLSearchParams(params).toString()) ?? null;
export async function fetchItems(params: Record<string, string>): Promise<Item[]> {
  if (params.lat && params.lng && Number.isFinite(+params.lat) && Number.isFinite(+params.lng)) origin = { lat: +params.lat, lng: +params.lng };
  const k = new URLSearchParams(params).toString();
  const r = await fetchAgain(`/api/items?${k}`);
  if (!r.ok) throw new Error("Could not load offers");
  const out = tidyItems((await r.json()).items);
  holdItems(k, out);
  return out;
}

// One shared copy of the site numbers, so every page shows the same counts and none starts from an empty dash.
export type SiteStats = { total: number; online?: number; local?: number; places?: number; forecourts?: number; lastChecked?: number | null; [k: string]: unknown };
let statsHold: { at: number; data: SiteStats } | null = null;
let statsFlight: Promise<SiteStats | null> | null = null;
export const peekStats = (): SiteStats | null => statsHold?.data ?? null;
export function loadStats(): Promise<SiteStats | null> {
  if (statsHold && Date.now() - statsHold.at < 60_000) return Promise.resolve(statsHold.data);
  statsFlight ??= fetchAgain("/api/stats").then(r => (r.ok ? r.json() : null)).then(d => { if (d && typeof d.total === "number") statsHold = { at: Date.now(), data: d as SiteStats }; return statsHold?.data ?? null; })
    .catch(() => statsHold?.data ?? null).finally(() => { statsFlight = null; });
  return statsFlight;
}
// What people see: only a real photo of the place, no repeated listing of the same thing, and names that can be told apart.
const RANK: Record<string, number> = { manual: 0, curated: 1, community: 2, openactive: 3, osm: 4 };
export function tidyItems(items: Item[]): Item[] {
  const key = (i: Item) => i.online ? `${i.id}` : `${i.title.toLowerCase()}|${i.lat.toFixed(3)},${i.lng.toFixed(3)}|${i.source === "openactive" ? i.startAt : ""}`;
  const best = new Map<string, Item>();
  for (const i of items) { const k = key(i), old = best.get(k); if (!old || (RANK[i.source] ?? 9) < (RANK[old.source] ?? 9)) best.set(k, i); }
  const keep = new Set(best.values());
  return items.filter(i => keep.has(i)).map(i => {
    // A photo "taken nearby" is often something else altogether, so it is never shown as this place.
    const out = i.imagePage?.endsWith("#nearby") ? { ...i, imageUrl: null, imagePage: null } : i;
    const where = i.placeName?.split(",")[0].trim();
    // Thousands of places share one name ("Free book swap"): add where it is.
    return i.source === "osm" && where && where !== "See map" && !i.title.toLowerCase().includes(where.toLowerCase()) ? { ...out, title: `${i.title} · ${where}` } : out;
  });
}
export async function report(itemId: number) {
  const body = JSON.stringify({ itemId, deviceId: deviceId() });
  await Promise.allSettled([
    fetch("/api/report", { method: "POST", headers: { "content-type": "application/json" }, body }),
    fetch("/api/business/report", { method: "POST", headers: { "content-type": "application/json" }, body }),
  ]);
}

// Each in-app step remembers how deep it is, so a Back button knows whether there is an earlier screen of ours to return to.
export const canGoBack = () => ((window.history.state as { n?: number } | null)?.n ?? 0) > 0;
export function goBack() { if (canGoBack()) window.history.back(); else navigate("/"); }
export function navigate(p: string) {
  window.history.pushState({ n: ((window.history.state as { n?: number } | null)?.n ?? 0) + 1 }, "", p);
  flushSync(() => { window.dispatchEvent(new PopStateEvent("popstate")); });
  const top = () => { window.scrollTo(0, 0); document.scrollingElement?.scrollTo(0, 0); };
  top();
  requestAnimationFrame(top); // iOS Safari can apply the new page height a frame later
}

let onlineHold: Item[] | null = null;
export const cachedOnline = (): Item[] | null => onlineHold;
export async function fetchOnline(): Promise<Item[]> {
  const r = await fetchAgain("/api/items?online=1");
  if (!r.ok) throw new Error("Could not load offers");
  onlineHold = (await r.json()).items;
  return onlineHold as Item[];
}

// Shared List <-> Map filter context: ONLY restored when explicitly hopping between List and Map (?from=list|map), never on fresh landing or bottom nav.
export type ListMapCtx = { type?: string; cat?: string; family?: boolean; pureFree?: boolean; endsToday?: boolean; openNow?: boolean; q?: string };
const CTX_KEY = "r4l_list_map_ctx";
export function readListMapCtx(explicitOnly = true): ListMapCtx {
  if (explicitOnly && typeof window !== "undefined") {
    const f = new URLSearchParams(window.location.search).get("from");
    if (f !== "map" && f !== "list") return {};
  }
  try { return JSON.parse(sessionStorage.getItem(CTX_KEY) || "{}") as ListMapCtx; } catch { return {}; }
}
export function writeListMapCtx(ctx: ListMapCtx) {
  try { sessionStorage.setItem(CTX_KEY, JSON.stringify(ctx)); } catch { /* ignore */ }
}

/** Link to the text of a Creative Commons licence by its short name, or null (public domain). Mirrors worker/commons.ts. */
export function licenceLink(lic: string): string | null {
  const m = /^CC BY(-SA)? ([234])\.0$/i.exec(lic.trim());
  if (m) return `https://creativecommons.org/licenses/by${m[1] ? "-sa" : ""}/${m[2]}.0/`;
  if (/^CC0/i.test(lic)) return "https://creativecommons.org/publicdomain/zero/1.0/";
  return null;
}
