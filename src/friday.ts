import type { Item } from "./lib";
import { bare, figure, five, rest, shopOf } from "./air";
import { KID_DEALS, addDays, dayName, onDay, type KidDeal } from "./kids.ts";
import { MOMENTS, daysTo, type Moment } from "./season";
import { codeOf, endWords, what } from "./steals";
import { officialEnd } from "./ends";

/*
  Radar Friday (owner, 24 December 2026): one short email every Friday. Five offers, where children eat free that weekend, and one day worth knowing.
  This file chooses and words an issue; worker/friday.ts keeps it, shows it on /friday and draws the email. Plain rules, no AI, nothing invented:
  an offer comes from the same gate as the channel (seen on the shop's own page in the last days, for everybody), and its condition is never cut.
*/
export type Pick = { id: number; shop: string; fig: string; line: string; code: string; ends: string; endAt: number | null; checked: string; food: boolean; url: string | null };
export type Issue = { day: string; subject: string; preview: string; hello: string; picks: Pick[]; kids: { place: string; price: string; deal: string; note: string; checked: string }[]; moment: { name: string; when: string; line: string; to: string } | null };

const HELLO = [
  "Five offers made the cut this week. Each one was seen on the shop's own page before it went in here.",
  "It is Friday, so here is the short version of the week: five things worth your money, or worth none of it.",
  "We went through the shops so you can skip to the good part. Five offers, two minutes.",
  "Here are the five we would send to a friend this week, with the catch written next to each one.",
  "No long read today. Five offers, somewhere for the kids to eat, and one date for the calendar.",
];
export const isFriday = (day: string) => new Date(day + "T12:00:00Z").getUTCDay() === 5;
/** Weeks since the first possible issue: turns the opening line. */
const nth = (day: string) => Math.round((Date.parse(day + "T12:00:00Z") - Date.parse("2027-01-01T12:00:00Z")) / 6048e5);
export const shortDate = (iso: string) => dayName(iso, { day: "numeric", month: "long" });
const isoOf = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);

const pickOf = (i: Item, now: number): Pick => ({
  id: i.id, shop: shopOf(i), fig: figure(i).replace(/ \(was (£[\d.,]+)\)$/, ", was $1"),
  line: bare(i) ? "Online sale, now on" : rest(what(i).replace(/\s*\(was £[\d.,]+\)/, "").replace(/,? online from \d+(:\d\d)?[ap]m on \d+ \w+$/, i.startAt < now ? "" : "$&"), figure(i)),
  code: codeOf(i) ?? "", ends: endWords(i, now) ?? "", endAt: officialEnd(i) ?? null, checked: isoOf(i.checkedAt), food: i.category === "food", url: i.sourceUrl ?? null,
});
/** Chains only, on both days of the weekend, free before cheap, each place once. */
export function kidsFor(day: string): KidDeal[] {
  const sat = addDays(day, 1), sun = addDays(day, 2), seen = new Set<string>();
  return KID_DEALS.filter(d => d.chain && !d.few && onDay(d, sat) && onDay(d, sun)).sort((a, b) => Number(a.price !== "Free") - Number(b.price !== "Free"))
    .filter(d => !seen.has(d.place) && !!seen.add(d.place)).slice(0, 3);
}
export function momentFor(now: number): Moment | null { return MOMENTS.find(m => { const n = daysTo(m, now); return n >= 1 && n <= 28; }) ?? null; }

/** The issue of `day`, or nothing when fewer than four offers are good enough: better no email than a weak one. */
export function issueOf(items: Item[], day: string, now: number, before: ReadonlySet<number> = new Set()): Issue | null {
  // An email is read all weekend, so an offer must still stand on Sunday evening.
  // Children eating free has its own part further down.
  const lasting = items.filter(i => (officialEnd(i) ?? Infinity) > now + 2.5 * 86400 && !/\bkids?\b.*\beat/i.test(i.title));
  const picks = five(lasting, `friday-${day}`.slice(7), now, before).map(i => pickOf(i, now));
  if (picks.length < 4) return null;
  const lead = picks[0], others = picks.slice(1).map(p => p.shop), m = momentFor(now), n = m ? daysTo(m, now) : 0;
  return {
    day, picks, hello: HELLO[((nth(day) % HELLO.length) + HELLO.length) % HELLO.length],
    subject: `${lead.fig.replace(/, was .*/, "")} at ${lead.shop}, and ${["", "", "", "", "three", "four"][picks.length]} more`,
    preview: `Also ${others.slice(0, -1).join(", ")} and ${others.at(-1)}. Plus where kids eat free this weekend.`,
    kids: kidsFor(day).map(d => ({ place: d.place, price: d.price, deal: d.deal, note: d.note, checked: d.checked })),
    moment: m ? { name: m.name, when: n === 1 ? "tomorrow" : `${dayName(m.start, { weekday: "long", day: "numeric", month: "long" })}`, line: m.line, to: m.to ?? "/season" } : null,
  };
}
