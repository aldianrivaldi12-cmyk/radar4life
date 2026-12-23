// The UK in boxes of south, west, north, east: small where most people live, so no box holds more than a few hundred shops. They meet without overlap.
export const BOXES: [number, number, number, number][] = [
  [49.8, -6.5, 51.1, -3], [49.8, -3, 51.1, -1], [49.8, -1, 51.1, 1.85], [51.1, -6.5, 52.2, -2.8], [51.1, -2.8, 52.2, -1.2], [51.1, -1.2, 51.5, 0], [51.5, -1.2, 52.2, 0], [51.1, 0, 52.2, 1.85],
  [52.2, -6.5, 53, -2.4], [52.2, -2.4, 53, -1.4], [52.2, -1.4, 53, 1.85], [53, -5.35, 53.9, -2.5], [53, -2.5, 53.9, -1.8], [53, -1.8, 53.9, -1], [53, -1, 53.9, 1.85],
  [53.9, -5.35, 55.3, -2], [53.9, -2, 55.3, 1.85], [53.9, -8.7, 55.3, -5.35], [55.3, -8.7, 56.2, -3.6], [55.3, -3.6, 56.2, 1.85], [56.2, -8.7, 60.95, 1.85],
];

/** A box the map server cannot finish in time is cut into four, and those again, down to sixteenths. Written as "7", "7.2", "7.2.0"; "!7" means box 7 was cut. */
export function boxOf(id: string): [number, number, number, number] {
  const [root, ...cuts] = id.split(".").map(Number); let [s, w, n, e] = BOXES[root];
  for (const c of cuts) { const la = (s + n) / 2, ln = (w + e) / 2; [s, w, n, e] = c === 0 ? [s, w, la, ln] : c === 1 ? [s, ln, la, e] : c === 2 ? [la, w, n, ln] : [la, ln, n, e]; }
  return [s, w, n, e];
}
export function openBoxes(done: ReadonlySet<string>): string[] {
  const walk = (id: string): string[] => (done.has(id) ? [] : done.has("!" + id) ? [0, 1, 2, 3].flatMap(k => walk(`${id}.${k}`)) : [id]);
  return BOXES.flatMap((_, k) => walk(String(k)));
}
