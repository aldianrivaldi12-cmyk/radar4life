// The weekly question of the Feed and the address of every post. Shared by the page and the Worker (share cards), so nothing else is imported here.
import { ukClock } from "./today.ts";

/** ISO week of the UK day: "2026w52". */
export function weekKey(now: number): string {
  const d = new Date(ukClock(now).date + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const y = d.getUTCFullYear(); return `${y}w${String(Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, "0")}`;
}
type Ask = { q: string; a: [string, string, string, string] };
const ASK: Ask[] = [
  { q: "What free or cheap thing did you find this week?", a: ["Food", "A day out", "Something for the kids", "A bargain in a shop"] },
  { q: "Where is a warm place to sit for nothing?", a: ["The library", "A museum", "A community café", "Home, with a blanket"] },
  { q: "Best lunch for under £5?", a: ["A meal deal", "Soup at a café", "A market stall", "Brought from home"] },
  { q: "Where do you take the kids when it rains?", a: ["A museum", "Swimming", "The library", "The cinema"] },
  { q: "Which free place deserves more visitors?", a: ["My local museum", "A park or garden", "The library", "A church or cathedral"] },
  { q: "Which discount has paid for itself?", a: ["A railcard", "A supermarket card", "A cinema card", "None so far"] },
];
const SPECIAL: Record<string, Ask> = {
  "2026w52": { q: "Christmas week: what are you doing for under £5?", a: ["A walk and a hot drink", "A free museum", "Carols or a free event", "A film at home"] },
  "2026w53": { q: "New Year without spending much: what is your plan?", a: ["Quiet night in", "Fireworks from a hill", "Friends at home", "A New Year’s Day walk"] },
  "2027w01": { q: "January is long: where do you save first?", a: ["Food shop", "Heating", "Going out", "Subscriptions"] },
};
const ask = (key: string): Ask => SPECIAL[key] ?? ASK[(Number(key.slice(0, 4)) * 53 + Number(key.slice(5))) % ASK.length];
export const askOf = (key: string) => ask(key).q;
export const answersOf = (key: string) => ask(key).a;
export const threadPath = (key: string) => "/feed/" + key.replace(":", "-");
export const threadKey = (path: string): string | null => { const m = /^\/feed\/(?:item-(\d{1,16})|talk-(\d{4}w\d{2}))$/.exec(path); return m ? (m[1] ? `item:${m[1]}` : `talk:${m[2]}`) : null; };
