// Extra map layers: public toilets (static tiles built by scripts/toilets.py) and playgrounds (the Kids page's /api/kids).
export type Layer = "toilets" | "playgrounds";
export type Spot = { id: string; lat: number; lng: number; name: string; area: string; flags: number };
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
          .then((rows: [number, number, string, string, number][]) => rows.map(([lat, lng, name, area, flags], n) => ({ id: `t${k}:${n}`, lat, lng, name, area, flags })));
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
