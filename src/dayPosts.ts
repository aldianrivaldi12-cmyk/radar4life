import { MOMENTS, type Moment } from "./season";

// A post for the days people plan for. Words are written once, checked, and never claim a price: the offers under it bring their own.
export type DayPost = { key: string; moment: string; day: string; emoji: string; hook: string; lines: string[]; to: string; go: string };
type Plan = { before: number; emoji: string; hook: string; lines: string[]; to: string; go: string };
const PLANS: Record<string, Plan[]> = {
  christmas: [
    { before: 1, emoji: "🎄", hook: "Christmas Eve. Still missing something?", lines: ["Many shops close early today, so check the hours before you set off.", "These are still on:"], to: "/online", go: "See all offers" },
    { before: 0, emoji: "🎁", hook: "Merry Christmas from the radar", lines: ["Most places are closed today. Feet up.", "Tomorrow the big sales start, and we have the list ready."], to: "/sales", go: "Peek at the sales" }],
  boxing: [{ before: 0, emoji: "🛍️", hook: "Boxing Day: who is really on sale?", lines: ["We keep one list, shop by shop, with start dates and sources.", "No rumours, only what we could confirm."], to: "/sales", go: "Open the list" }],
  meter: [{ before: 0, emoji: "🔌", hook: "Two minutes tonight, for January", lines: ["Energy prices rise tomorrow. No smart meter and not on a fixed deal? Read your meter today and send it in.", "Then today's use is counted at today's price."], to: "/january", go: "See the short checklist" }],
  newyear: [{ before: 0, emoji: "🎉", hook: "Happy New Year. Let's make it a cheaper one", lines: ["Many places are closed today.", "Good day for a walk, and for one look at your bills."], to: "/savings", go: "Find money you could claim" }],
  burns: [{ before: 2, emoji: "🥁", hook: "Burns Night is on its way", lines: ["Suppers, ceilidhs and poems, on 25 January."], to: "/season", go: "See what is near you" }],
  birds: [{ before: 1, emoji: "🐦", hook: "One hour, one window, a lot of birds", lines: ["The Big Garden Birdwatch starts tomorrow. Count the birds you see for an hour. It costs nothing."], to: "/season", go: "See the dates" }],
  lunar: [{ before: 2, emoji: "🏮", hook: "Lunar New Year is this weekend", lines: ["Parades and lion dances, many of them free to watch."], to: "/season", go: "See what is near you" }],
  pancake: [{ before: 0, emoji: "🥞", hook: "It's Pancake Day!", lines: ["Flour, eggs, milk. One of the cheapest treats of the year."], to: "/season", go: "See what is near you" }],
  valentine: [{ before: 3, emoji: "💌", hook: "Romance on a small budget", lines: ["Valentine's Day is on Sunday. Cards, flowers and nights out for less:"], to: "/season", go: "More ideas" }],
  halfterm: [{ before: 2, emoji: "🎒", hook: "No school next week. Now what?", lines: ["Half term starts Monday in most of England.", "Here is where children eat free, town by town."], to: "/kids", go: "Kids eat free near you" }],
  mothers: [{ before: 3, emoji: "💐", hook: "Mum's day is on Sunday", lines: ["Flowers, cards and days out that cost less:"], to: "/season", go: "More ideas" }],
  patrick: [{ before: 1, emoji: "☘️", hook: "St Patrick's Day tomorrow", lines: ["Music and parades, many of them free."], to: "/season", go: "See what is near you" }],
  easter: [{ before: 3, emoji: "🐣", hook: "Egg hunt, anyone?", lines: ["A four-day weekend is coming for most of the UK."], to: "/season", go: "See what is near you" }],
  may1: [{ before: 2, emoji: "🌷", hook: "Long weekend ahead", lines: ["Monday is a bank holiday. Plan a whole day out for £0."], to: "/free-day", go: "Plan it for me" }],
  may2: [{ before: 2, emoji: "🧺", hook: "One more long weekend", lines: ["Monday is a bank holiday. Picnic weather, fingers crossed."], to: "/free-day", go: "Plan a £0 day" }],
};
const minus = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
const all: DayPost[] = MOMENTS.flatMap(m => (PLANS[m.id] ?? []).map(({ before, ...p }) => ({ key: `${m.id}${before ? `-${before}` : ""}:${m.start.slice(0, 4)}`, moment: m.id, day: minus(m.start, before), ...p })));
/** The special post of this day, if it has one. */
export const dayPost = (day: string): DayPost | undefined => all.find(p => p.day === day);
export const dayPostByKey = (key: string): DayPost | undefined => all.find(p => p.key === key);
export const ALL_DAY_POSTS = all;
export const momentOf = (p: DayPost): Moment | undefined => MOMENTS.find(m => m.id === p.moment);
