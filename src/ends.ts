/** The end date the shop or organiser gave. A date we chose ourselves is never shown as theirs. */
export const officialEnd = (i: { source: string; endAt: number; officialEndAt?: number | null }): number | null =>
  i.officialEndAt !== undefined ? i.officialEndAt : (i.source === "curated" || i.source === "osm" ? null : i.endAt);
