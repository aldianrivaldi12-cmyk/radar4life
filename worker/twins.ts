// The same museum can arrive twice: once from OpenStreetMap and once from our own checked list, or as two map points.
// One of them is set aside (hidden = 2) while the other is live, and comes back by itself if the other one goes.
export type Row = { id: number; source: string; title: string; lat: number; lng: number; hidden: number };
const metres = (a: Row, b: Row) => Math.hypot((a.lat - b.lat) * 111_320, (a.lng - b.lng) * 111_320 * Math.cos(a.lat * Math.PI / 180));

// "Leeds City Museum: free entry, no ticket needed" is still Leeds City Museum
const nameOf = (title: string) => /^(.+?): free (?:entry|admission|to use)\b/i.exec(title.trim())?.[1].toLowerCase() ?? null;

/** Ids to set aside. Named places count as one within 150 m; look-alike book boxes only when they stand on the same spot (15 m). */
export function twinIds(rows: Row[]): Set<number> {
  const groups = new Map<string, Row[]>(), out = new Set<number>();
  for (const r of rows) { const n = nameOf(r.title), k = n ? n + ": free entry" : r.title.trim().toLowerCase(); groups.set(k, [...(groups.get(k) ?? []), r]); }
  for (const [title, g] of groups) {
    if (g.length < 2) continue;
    const reach = title.endsWith(": free entry") ? 150 : 15, kept: Row[] = [];
    g.sort((a, b) => Number(b.source === "curated") - Number(a.source === "curated") || a.id - b.id); // our own checked copy first, then the oldest
    for (const r of g) {
      if (r.source !== "curated" && kept.some(k => metres(k, r) <= reach)) out.add(r.id); else kept.push(r);
    }
  }
  // "Scottish National Gallery" on our list and "National Gallery" on the map, at the same door
  const ours = rows.filter(r => r.source === "curated" && nameOf(r.title));
  for (const r of rows) {
    const n = r.source === "curated" || out.has(r.id) ? null : nameOf(r.title);
    if (n && n.length >= 12 && ours.some(o => nameOf(o.title)!.endsWith(" " + n) && metres(o, r) <= 150)) out.add(r.id);
  }
  return out;
}

export async function hideTwins(env: { DB: D1Database }): Promise<{ aside: number; back: number }> {
  const { results } = await env.DB.prepare("SELECT id, source, title, lat, lng, hidden FROM items WHERE source IN ('osm','curated') AND online=0 AND hidden IN (0,2) AND end_at>? AND lat IS NOT NULL AND lng IS NOT NULL").bind(Math.floor(Date.now() / 1000)).all<Row>();
  const twins = twinIds(results ?? []);
  const aside = (results ?? []).filter(r => r.hidden === 0 && twins.has(r.id)).map(r => r.id), back = (results ?? []).filter(r => r.hidden === 2 && !twins.has(r.id)).map(r => r.id);
  for (const [to, ids] of [[2, aside], [0, back]] as const)
    for (let i = 0; i < ids.length; i += 90) { const part = ids.slice(i, i + 90); await env.DB.prepare(`UPDATE items SET hidden=${to} WHERE id IN (${part.map(() => "?").join(",")})`).bind(...part).run(); }
  return { aside: aside.length, back: back.length };
}
