import { KID_DEALS, addDays, dayName, onDay, type KidDeal } from "./kids.ts";

/*
  One picture and one ready text per city: where children eat free in the coming week (owner, 24 December 2026), made to be passed on
  in a parents' group or a school newsletter. The Worker draws the picture (worker/kidsCard.ts), the page offers both.
  Only chains with a branch within 15 miles, the condition always beside the offer, and the week it is good for: a picture travels for months.
*/
export type Near = { known: string[]; near: Record<string, { area: string; postcode: string; miles: number }> };
export type KidPick = { d: KidDeal; when: string; where: string; end: string };
const NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const daysOf = (n: number[]) => (n.length === 7 ? "Every day" : n.length === 1 ? `${NAMES[n[0]]}s only` : `${NAMES[n[0]]} to ${NAMES[n[n.length - 1]]}`);
const dm = (iso: string) => dayName(iso, { day: "numeric", month: "long" });

export function weekOf(today: string): { from: string; to: string; label: string } {
  const to = addDays(today, 6), same = today.slice(0, 7) === to.slice(0, 7);
  return { from: today, to, label: `${same ? dayName(today, { day: "numeric" }) : dm(today)} to ${dm(to)} ${to.slice(0, 4)}` };
}
/** Free before cheap, all week before one day, near before far; each place once. */
export function kidsWeek(today: string, b: Near): KidPick[] {
  const week = [0, 1, 2, 3, 4, 5, 6].map(n => addDays(today, n)), seen = new Set<string>(), miles = (d: KidDeal) => b.near[d.chain!]?.miles ?? 99;
  return KID_DEALS.filter(d => d.chain && !d.few && b.near[d.chain] && week.some(w => onDay(d, w)))
    .sort((x, y) => Number(x.price !== "Free") - Number(y.price !== "Free") || Number(!!x.to && x.to < week[6]) - Number(!!y.to && y.to < week[6]) || Number(y.days.length === 7) - Number(x.days.length === 7) || miles(x) - miles(y))
    .filter(d => !seen.has(d.place) && !!seen.add(d.place))
    .map(d => { const n = b.near[d.chain!]; return { d, when: daysOf(d.days), where: n.area || n.postcode, end: d.to && d.to < week[6] ? `Last day ${dm(d.to)}` : d.from && d.from > today ? `From ${dm(d.from)}` : "" }; });
}
/** Christmas Day falls in the week: say so once. */
export const shutNote = (today: string) => { const x = [0, 1, 2, 3, 4, 5, 6].map(n => addDays(today, n)).find(d => d.endsWith("-12-25")); return x ? "Most places are closed on Christmas Day." : ""; };

/** Words a school or a parents' group can paste as they are. */
export function kidsText(city: string, slug: string, today: string, picks: KidPick[]): string {
  const line = (p: KidPick) => `• ${p.d.place} (${p.d.price === "Free" ? "free" : `from ${p.d.price}`.replace("from £1", "£1")}): ${p.d.deal}. ${p.d.note} ${p.when}${p.end ? `. ${p.end}` : ""}.`;
  return [`Where kids eat free or cheap in ${city}, ${weekOf(today).label}`, "", ...picks.slice(0, 5).map(line), "", [shutNote(today), "Offers differ by branch, so please check before you go."].filter(Boolean).join(" "), `Full list, updated every day: https://radar4life.com/kids/${slug}?s=social-school`].join("\n");
}
