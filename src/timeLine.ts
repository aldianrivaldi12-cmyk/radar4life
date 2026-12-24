import { withYear } from "./ends";
import { type Item, formatCheckedDate, isOfficialFeedSource, formatUpdatedDate, isStanding, officialEnd, startOfToday } from "./lib";

const L = { timeZone: "Europe/London" } as const;
const clock = (t: number) => new Date(t * 1000).toLocaleTimeString("en-GB", { ...L, hour: "2-digit", minute: "2-digit" });
const day = (t: number) => new Date(t * 1000).toLocaleDateString("en-GB", { ...L, weekday: "short", day: "numeric", month: "short", ...withYear(t) }).replace(",", "");

/** When you can use it, in plain words. Only stated dates; without one it says when we last checked. */
export function timeLine(i: Item, now: number): string {
  if (isStanding(i)) return "Free to visit all year";
  const today = startOfToday(now), end = officialEnd(i);
  if (i.startAt > now) {
    const d = i.startAt < today + 86400 ? "Today" : i.startAt < today + 2 * 86400 ? "Tomorrow" : day(i.startAt);
    return i.type === "events" ? `${d}, ${clock(i.startAt)}` : `Starts ${d === "Today" || d === "Tomorrow" ? d.toLowerCase() : d}`;
  }
  if (end != null && end > now) {
    if (i.type === "events" && end < today + 86400) return `On now, until ${clock(end)}`;
    if (end <= today + 86400) return "Last day today";
    if (end <= today + 2 * 86400) return "Ends tomorrow";
    return `Until ${day(end - 60)}`;
  }
  return isOfficialFeedSource(i.source) ? formatUpdatedDate(i.checkedAt) : formatCheckedDate(i.checkedAt);
}
