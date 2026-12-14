// Extra map layers: public toilets (static tiles built by scripts/toilets.py) and playgrounds (the Kids page's /api/kids).
import type { Station } from "./Fuel";
import { pinFor, type PinIcon } from "./mapPins";
export type Layer = "fuel" | "sport" | "toilets" | "playgrounds" | "foodbanks" | "walks" | "dogs";
export type Spot = { id: string; lat: number; lng: number; name: string; area: string; flags: number; hours?: string; price?: string; year?: string; label?: string; station?: Station; average?: number; icon?: PinIcon; url?: string; sessions?: Session[]; note?: string };
export type Session = { title: string; start: number; price: number; icon: PinIcon };
export const SWIM = 16, GYM = 32, BALL = 64, PLAY = 128;
const ACTIVITY: Partial<Record<PinIcon, number>> = { swim: SWIM, fitness: GYM, sport: BALL, play: PLAY };
export const BIT_ICON: Record<number, PinIcon> = { [SWIM]: "swim", [GYM]: "fitness", [BALL]: "sport", [PLAY]: "play" };
export const ACCESSIBLE = 1, BABY = 2, FREE = 4, RADAR = 8;
export const TILE = 0.5; // degrees; must match scripts/toilets.py
export const LAYER_COLOR: Record<Layer, string> = { fuel: "#0b6b4f", sport: "#a855f7", toilets: "#2563eb", playgrounds: "#f59e0b", foodbanks: "#e11d48", walks: "#15803d", dogs: "#b45309" };

type Box = { south: number; north: number; west: number; east: number };
const cache = new Map<string, Promise<Spot[]>>();

export function toiletIndex(): Promise<Set<string>> {
  return fetch("/layers/toilets/index.json").then(r => r.json()).then(j => new Set<string>(j.tiles ?? [])).catch(() => new Set<string>());
}
export async function toiletsIn(box: Box, tiles: Set<string>): Promise<Spot[]> {
  const jobs: Promise<Spot[]>[] = [];
  for (let a = Math.floor(box.south / TILE); a <= Math.floor(box.north / TILE); a++)
    for (let o = Math.floor(box.west / TILE); o <= Math.floor(box.east / TILE); o++) {
      const k = `${a}_${o}`;
      if (!tiles.has(k)) continue;
      let job = cache.get(k);
      if (!job) {
        job = fetch(`/layers/toilets/${k}.json`).then(r => r.json())
          .then((rows: [number, number, string, string, number, string?, string?, string?][]) => rows.map(([lat, lng, name, area, flags, hours, price, year], n) => ({ id: `t${k}:${n}`, lat, lng, name, area, flags, hours, price, year })));
        job.catch(() => cache.delete(k));
        cache.set(k, job);
      }
      jobs.push(job.catch(() => []));
    }
  return (await Promise.all(jobs)).flat();
}
// Food banks: static tiles built by scripts/foodbanks.py from Give Food's open data (CC BY 4.0).
let bankTiles: Promise<Set<string>> | null = null;
export async function foodbanksIn(box: Box): Promise<Spot[]> {
  bankTiles ??= fetch("/layers/foodbanks/index.json").then(r => r.json()).then(j => new Set<string>(j.tiles ?? []));
  bankTiles.catch(() => { bankTiles = null; });
  const tiles = await bankTiles;
  const jobs: Promise<Spot[]>[] = [];
  for (let a = Math.floor(box.south / TILE); a <= Math.floor(box.north / TILE); a++)
    for (let o = Math.floor(box.west / TILE); o <= Math.floor(box.east / TILE); o++) {
      const k = `${a}_${o}`;
      if (!tiles.has(k)) continue;
      let job = cache.get("f" + k);
      if (!job) {
        job = fetch(`/layers/foodbanks/${k}.json`).then(r => r.json())
          .then((rows: [number, number, string, string, string][]) => rows.map(([lat, lng, name, area, url], n) => ({ id: `f${k}:${n}`, lat, lng, name, area, flags: 0, url })));
        job.catch(() => cache.delete("f" + k));
        cache.set("f" + k, job);
      }
      jobs.push(job);
    }
  return (await Promise.all(jobs)).flat();
}
export async function playgroundsAt(lat: number, lng: number): Promise<{ spots: Spot[]; ok: boolean }> {
  const j = await fetch(`/api/kids?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`).then(r => r.json()) as { places?: { kind: string; name: string; lat: number; lng: number }[]; ok?: boolean };
  const spots = (j.places ?? []).filter(p => p.kind === "playground").map(p => ({ id: `p${p.lat},${p.lng}`, lat: p.lat, lng: p.lng, name: p.name || "Playground", area: "", flags: FREE }));
  return { spots, ok: j.ok !== false };
}
export const facts = (s: Spot) => [s.flags & ACCESSIBLE && "Accessible", s.flags & RADAR && "RADAR key", s.flags & BABY && "Baby change", s.flags & FREE && "Free"].filter(Boolean).join(" · ");

const clock = (t: string) => `${t.slice(0, 2)}:${t.slice(2)}`;
// Open or closed right now, in UK time whatever the phone is set to. Same start and end means 24 hours (Toilet Map's rule).
export function openState(hours: string | undefined, at = new Date()): { open: boolean | null; text: string } {
  const days = (hours ?? "").split("|");
  if (days.length !== 7) return { open: null, text: "Opening hours not listed" };
  const uk = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at).map(p => [p.type, p.value]));
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(uk.weekday), now = uk.hour + uk.minute;
  const range = (d: string) => d.includes("-") ? d.split("-") as [string, string] : null;
  const late = range(days[(day + 6) % 7]); // yesterday's opening that runs past midnight
  if (late && late[1] < late[0] && now < late[1]) return { open: true, text: `Open now · closes ${clock(late[1])}` };
  const today = range(days[day]);
  if (!today) return days[day] === "x" ? { open: false, text: "Closed today" } : { open: null, text: "Opening hours not listed" };
  const [from, to] = today;
  if (from === to) return { open: true, text: "Open 24 hours" };
  if (now < from) return { open: false, text: `Closed · opens ${clock(from)}` };
  if (to < from || now < to) return { open: true, text: `Open now · closes ${clock(to)}` };
  return { open: false, text: "Closed now" };
}
export function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 3958.8;
}

// Petrol stations near one spot, cheapest first (UK Fuel Finder, through /api/fuel like the Fuel page).
export async function fuelAt(lat: number, lng: number, kind: "e10" | "b7", radius: number): Promise<Spot[]> {
  const r = await fetch(`/api/fuel?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}&fuel=${kind}&radius=${radius.toFixed(0)}`);
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json() as { stations?: Station[]; average?: number | null };
  return (j.stations ?? []).map(s => ({ id: `f${kind}${s.id}`, lat: s.lat, lng: s.lng, name: s.name || s.brand || "Petrol station", area: s.postcode, flags: 0, label: `${s.pence.toFixed(1)}p`, station: s, average: j.average ?? undefined }));
}

type Venue = [number, number, string, string, string, [string, number, number][]];
const sportCache = new Map<string, Promise<Spot[]>>();
function venue([lat, lng, name, postcode, url, list]: Venue, nowSec: number): Spot | null {
  const sessions = list.filter(x => x[1] > nowSec).map(([title, start, price]) => ({ title, start, price, icon: pinFor("", { title, category: "entertainment", source: "openactive" }) }));
  if (!sessions.length) return null;
  const n = new Map<PinIcon, number>();
  let flags = 0;
  for (const s of sessions) { n.set(s.icon, (n.get(s.icon) ?? 0) + 1); flags |= (ACTIVITY[s.icon] ?? 0) | (s.price === 0 ? FREE : 0); }
  const icon = [...n].sort((a, b) => Number(a[0] === "entertainment") - Number(b[0] === "entertainment") || b[1] - a[1])[0][0];
  return { id: `s${lat},${lng}`, lat, lng, name, area: postcode, flags, url, sessions, icon };
}
export async function sportIn(box: Box): Promise<Spot[]> {
  const jobs: Promise<Spot[]>[] = [];
  for (let a = Math.floor(box.south / TILE); a <= Math.floor(box.north / TILE); a++)
    for (let o = Math.floor(box.west / TILE); o <= Math.floor(box.east / TILE); o++) {
      const k = `${a}_${o}`;
      let job = sportCache.get(k);
      if (!job) {
        job = fetch(`/api/sport?k=${k}`).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Venue[]>; })
          .then(rows => rows.map(v => venue(v, Date.now() / 1000)).filter((x): x is Spot => !!x));
        job.catch(() => sportCache.delete(k));
        sportCache.set(k, job);
      }
      jobs.push(job);
    }
  return (await Promise.all(jobs)).flat();
}
// "Today 18:00", "Tomorrow 09:30" or "Wed 11:00", always in UK time.
export function when(start: number, now = Date.now()): string {
  const day = (t: number) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short" }).format(t);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(start * 1000);
  const d = day(start * 1000);
  return `${d === day(now) ? "Today" : d === day(now + 86400000) ? "Tomorrow" : d} ${time}`;
}

// Walks and dog-friendly places (OpenStreetMap, through /api/outdoors), one small square at a time.
const outCache = new Map<string, Promise<{ spots: Spot[]; ok: boolean }>>();
export function outdoorsAt(kind: "walks" | "dogs", lat: number, lng: number): Promise<{ spots: Spot[]; ok: boolean }> {
  const k = `${kind}:${Math.round(lat / 0.05)},${Math.round(lng / 0.08)}`;
  let job = outCache.get(k);
  if (!job) {
    type Answer = { places: { name: string; lat: number; lng: number; what: string; note: string }[]; ok: boolean };
    const ask = async (): Promise<Answer> => {
      const r = await fetch(`/api/outdoors?kind=${kind}&lat=${lat.toFixed(3)}&lng=${lng.toFixed(3)}`);
      if (!r.ok) throw new Error(String(r.status));
      return (await r.json()) as Answer;
    };
    job = ask().then(async first => {
      // The public map server is sometimes busy: wait a moment and ask once more.
      const j = first.ok ? first : await new Promise(done => setTimeout(done, 3000)).then(ask);
      if (!j.ok) outCache.delete(k);
      return { ok: j.ok, spots: j.places.map(p => ({ id: `${kind[0] === "w" ? "w" : "d"}${p.lat},${p.lng},${p.name}`, lat: p.lat, lng: p.lng, name: p.name, area: "", flags: 0, label: p.what, note: p.note })) };
    });
    job.catch(() => outCache.delete(k));
    outCache.set(k, job);
  }
  return job;
}
