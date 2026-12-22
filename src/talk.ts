// The weekly question of the Feed and the address of every post. Shared by the page and the Worker (share cards), so nothing else is imported here.
import { ukClock } from "./today.ts";

/** ISO week of the UK day: "2026w52". */
export function weekKey(now: number): string {
  const d = new Date(ukClock(now).date + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const y = d.getUTCFullYear(); return `${y}w${String(Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, "0")}`;
}
const ASK = ["What free or cheap thing did you find this week?", "Where is a warm place to sit for nothing?", "Best lunch near you for under £5?", "Where do you take the kids when it rains?", "Which free place deserves more visitors?", "Which discount card has paid for itself?"];
const SPECIAL: Record<string, string> = { "2026w52": "Christmas week: what are you doing for under £5?", "2026w53": "New Year without spending much: what is your plan?", "2027w01": "January is long: what is your best no-spend tip?" };
export const askOf = (key: string) => SPECIAL[key] ?? ASK[(Number(key.slice(0, 4)) * 53 + Number(key.slice(5))) % ASK.length];
export const threadPath = (key: string) => "/feed/" + key.replace(":", "-");
export const threadKey = (path: string): string | null => { const m = /^\/feed\/(?:item-(\d{1,16})|talk-(\d{4}w\d{2}))$/.exec(path); return m ? (m[1] ? `item:${m[1]}` : `talk:${m[2]}`) : null; };
