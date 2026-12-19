// Money help in the early mix of the Feed. Pure function, tested by scripts/test-feedmix.ts.
//
// The Feed ranks by distance first, and Money help items are UK-wide (online), so they used to sit after every local item: in a city with
// plenty of local offers (Brighton: 402 posts, 59 of them Money help) the first one appeared at position 80+, behind a scroll nobody makes.
// Rule: on the unfiltered Feed, the first MONEY_SLOTS.length Money help posts (in their normal order) are moved to fixed early positions.
// Everything else keeps its order. A category or Pure free filter is left alone, so a filtered list is never padded with anything.
export const MONEY_SLOTS = [2, 8, 15] as const; // zero-based positions: the 3rd, 9th and 16th post

export function mixMoney<T extends { category: string }>(list: readonly T[], slots: readonly number[] = MONEY_SLOTS): T[] {
  const picks = list.filter(p => p.category === "money").slice(0, slots.length);
  if (picks.length === 0) return [...list];
  const chosen = new Set<T>(picks);
  const rest = list.filter(p => !chosen.has(p));
  // slots are ascending, so inserting in order keeps every earlier insert at its own position
  picks.forEach((p, i) => rest.splice(Math.min(slots[i], rest.length), 0, p));
  return rest;
}
