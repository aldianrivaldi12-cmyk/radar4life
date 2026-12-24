/** The end date the shop or organiser gave. A date we chose ourselves is never shown as theirs. */
export const officialEnd = (i: { source: string; endAt: number; officialEndAt?: number | null }): number | null =>
  i.officialEndAt !== undefined ? i.officialEndAt : (i.source === "curated" || i.source === "osm" ? null : i.endAt);
/** A date in another year says its year: "Until 17 Jan 2027". Beside the options of a date format; nothing in the running year. */
export const withYear = (t: number, now = Date.now() / 1000): { year?: "numeric" } => { const y = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London", year: "numeric" }); return y(t) === y(now) ? {} : { year: "numeric" }; };
