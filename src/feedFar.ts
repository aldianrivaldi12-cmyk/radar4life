// "Further away" divider: where it goes in the stream. Pure function: scripts/test-feedprice.ts.
// Posts further than FAR_MILES from you sit under the divider. It appears only when something nearer (or online) comes before the first far
// post: a list that starts far away needs no divider, and online posts are not "far" because they have no place.
export const FAR_MILES = 5;

export function farIndex(list: readonly { online: boolean; distanceMiles: number | null }[]): number {
  const i = list.findIndex(p => !p.online && p.distanceMiles != null && p.distanceMiles > FAR_MILES);
  return i > 0 ? i : -1;
}
