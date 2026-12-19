// node scripts/test-countdown.ts   (also run with TZ=America/Los_Angeles to prove London time does not depend on the machine)
import { countdownFor, visualFor, endsText, leftText, londonClock } from "../src/countdown.ts";
let fails = 0, n = 0;
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log("FAIL", m); } };
const eq = (a: unknown, b: unknown, m: string) => ok(a === b, `${m}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const at = (iso: string) => Math.floor(Date.parse(iso) / 1000);
const H = 3600, D = 86400;
const now = at("2026-12-19T12:00:00Z"); // winter: London = UTC

// 1. Only an official end date counts
eq(countdownFor({ source: "curated", officialEndAt: null }, now), null, "no official end -> nothing");
eq(countdownFor({ source: "manual", officialEndAt: undefined as unknown as null }, now), null, "undefined end -> nothing");
eq(countdownFor({ source: "curated", officialEndAt: NaN }, now), null, "NaN end -> nothing");
eq(countdownFor({ source: "openactive", officialEndAt: now + 3 * H }, now), null, "session end is not an offer deadline");
eq(countdownFor({ source: "osm", officialEndAt: now + 3 * H }, now), null, "map places never expire");
// 2. Window: only the last 7 days, never after the end
eq(countdownFor({ source: "curated", officialEndAt: now }, now), null, "ended exactly now -> nothing");
eq(countdownFor({ source: "curated", officialEndAt: now - 5 }, now), null, "ended -> nothing");
eq(countdownFor({ source: "curated", officialEndAt: now + 7 * D + 1 }, now), null, "more than 7 days -> nothing");
ok(countdownFor({ source: "curated", officialEndAt: now + 7 * D }, now) !== null, "exactly 7 days -> shown");
// 3. Text
eq(leftText(2 * D + 4 * H + 30 * 60), "2d 4h", "days and hours");
eq(leftText(3 * D), "3d", "whole days");
eq(leftText(5 * H + 20 * 60), "5h 20m", "hours and minutes");
eq(leftText(2 * H), "2h", "whole hours");
eq(leftText(42 * 60 + 10), "42 min", "minutes");
eq(leftText(30), "<1 min", "under a minute");
// 4. soon = last 48 h; bar
const c48 = countdownFor({ source: "curated", officialEndAt: now + 48 * H }, now)!;
ok(c48.soon, "48h is soon");
ok(!countdownFor({ source: "curated", officialEndAt: now + 48 * H + 60 }, now)!.soon, "just over 48h is not soon");
const c7 = countdownFor({ source: "curated", officialEndAt: now + 7 * D }, now)!;
eq(c7.frac, 1, "bar full at 7 days");
ok(countdownFor({ source: "curated", officialEndAt: now + 10 }, now)!.frac >= 0.03, "bar never empty");
// 5. London wording (winter, UTC = London)
eq(endsText(at("2026-12-19T18:00:00Z"), now), "Ends today, 6:00 pm", "today");
eq(endsText(at("2026-12-20T09:05:00Z"), now), "Ends tomorrow, 9:05 am", "tomorrow");
eq(endsText(at("2026-12-26T18:00:00Z"), now), "Ends Sat 26 Dec, 6:00 pm", "later date");
eq(londonClock(at("2026-12-19T00:00:00Z")), "12:00 am", "midnight");
eq(londonClock(at("2026-12-19T12:00:00Z")), "12:00 pm", "noon");
// 6. Summer time: 1 pm UTC in July is 2 pm London
const jul = at("2026-07-10T09:00:00Z");
eq(endsText(at("2026-07-10T20:30:00Z"), jul), "Ends today, 9:30 pm", "BST today");
// 7. Midnight edges: 23:30 UTC on 19 Dec is still "today" in London (winter); in summer 23:30 UTC is already tomorrow London
eq(endsText(at("2026-12-19T23:30:00Z"), now), "Ends today, 11:30 pm", "late evening winter is today");
eq(endsText(at("2026-07-10T23:30:00Z"), jul), "Ends tomorrow, 12:30 am", "BST: 23:30 UTC is 00:30 tomorrow London");
// 8. Clock change days: last Sunday of March 2026 is the 29th (01:00 UTC clocks go forward)
const bef = at("2026-03-28T20:00:00Z");
eq(endsText(at("2026-03-29T12:00:00Z"), bef), "Ends tomorrow, 1:00 pm", "across spring forward");
// "left" is real elapsed time, not calendar days
eq(countdownFor({ source: "curated", officialEndAt: at("2026-03-29T12:00:00Z") }, bef)!.text, "16h", "elapsed across spring forward");
// 9. One visual per post
const v = visualFor({ source: "curated", officialEndAt: now + 3 * H }, now);
ok(v !== null && v.kind === "countdown", "one visual: countdown");
eq(visualFor({ source: "openactive", officialEndAt: now + 3 * H }, now), null, "session posts: no countdown visual yet");
ok(/left/.test(c48.label) && /Ends/.test(c48.label), "screen-reader label");
console.log(fails ? `${fails} of ${n} FAILED` : `${n} countdown tests passed`);
process.exit(fails ? 1 : 0);
