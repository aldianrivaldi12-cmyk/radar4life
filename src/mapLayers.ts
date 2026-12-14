// Extra map layers: public toilets (static tiles built by scripts/toilets.py) and playgrounds (the Kids page's /api/kids).
export type Layer = "toilets" | "playgrounds";
export type Spot = { id: string; lat: number; lng: number; name: string; area: string; flags: number; hours?: string; price?: string; year?: string };
export const ACCESSIBLE = 1, BABY = 2, FREE = 4, RADAR = 8;
export const TILE = 0.5; // degrees; must match scripts/toilets.py
export const LAYER_COLOR: Record<Layer, string> = { toilets: "#2563eb", playgrounds: "#f59e0b" };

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
