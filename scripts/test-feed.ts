// Run: npx esbuild scripts/test-feed.ts --bundle --platform=node --format=esm --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tf.mjs && node /tmp/tf.mjs [local.json online.json]
import { readFileSync } from "node:fs";
import type { Item } from "../src/lib";
import { cat6Of } from "../src/categories";
import { addedSince, dailyFive, decks, feedItems, lastChance, rank, topicsFor, whenLine } from "../src/feed";
import { answersOf, askOf, threadKey, threadPath, weekKey } from "../src/talk";
let bad = 0; const ok = (c: unknown, m: string) => { if (!c) { bad++; console.log("FAIL", m); } };
const T = Date.parse("2026-12-22T12:00:00Z") / 1000, D = 86400;
let id = 0;
const it = (o: Partial<Item>): Item => ({ id: ++id, type: "free", category: "entertainment", title: "A museum: free entry", placeName: `Place ${id}`, postcode: "LS1", lat: 53.8, lng: -1.5, startAt: T - 9 * D, endAt: T + 30 * D, officialEndAt: null, valueLabel: "Free", savingPence: 0, source: "curated", sourceUrl: null, website: null, imageUrl: null, imagePage: null, checkedAt: T, sponsored: false, distanceMiles: 2, sourceScore: null, online: false, affiliate: false, worked: 0, failed: 0, addedAt: T - 20 * D, ...o });
// addresses and weeks
ok(weekKey(T) === "2026w52" && weekKey(Date.parse("2027-01-01T12:00:00Z") / 1000) === "2026w53" && weekKey(Date.parse("2027-01-04T12:00:00Z") / 1000) === "2027w01", "weeks turn on Monday");
ok(threadKey(threadPath("item:741")) === "item:741" && threadKey(threadPath("talk:2026w52")) === "talk:2026w52", "address and back");
ok(["/feed/", "/feed/item-", "/feed/item-1x", "/feed/../admin", "/feed/talk-2026"].every(p => threadKey(p) === null), "bad addresses");
for (let y = 2027; y < 2029; y++) for (let w = 1; w <= 52; w++) ok(askOf(`${y}w${String(w).padStart(2, "0")}`)?.length > 10, `question ${y}w${w}`);
ok(new Set(answersOf("2026w52")).size === 4 && answersOf("2027w30").every(a => a.length < 28), "four short answers");
// what may stand there
const local = [it({ title: "Festive break for group sessions", source: "openactive", endAt: T + 3600, startAt: T - 60 }), it({ title: "Over", endAt: T - 5 }), it({ title: "Free book swap", source: "osm" }), it({})];
ok(feedItems(local, [], T).length === 1, "notices, ended things and book boxes stay out");
// ranking
const swims = Array.from({ length: 30 }, (_, k) => it({ title: `Lane Swim ${k}`, category: "community", source: "openactive", valueLabel: "£4", type: "deals", startAt: T - 600, endAt: T + 3600, distanceMiles: 1 }));
const food = Array.from({ length: 12 }, (_, k) => it({ title: `Kids meal ${k} deal`, category: "food", type: "deals", valueLabel: "£1", distanceMiles: 0.3 }));
const seen = Array.from({ length: 12 }, (_, k) => it({ title: `Gallery number ${"abcdefghijkl"[k]} open`, distanceMiles: 3 }));
const top = rank([...swims, ...food, ...seen], { now: T }).slice(0, 12);
ok(cat6Of(top[0]) !== "food", "food never first");
ok(top.filter(i => i.source === "openactive").length <= 3, "timetables are thinly spread");
ok(top.every((i, k) => k < 2 || !(cat6Of(i) === cat6Of(top[k - 1]) && cat6Of(i) === cat6Of(top[k - 2]))), "never three of a kind in a row");
const a = it({ title: "Old one here", distanceMiles: 2 }), b = it({ title: "Fresh one here", distanceMiles: 2, addedAt: T - 3600 });
ok(rank([a, b], { now: T })[0] === b, "news first"); ok(rank([a, { ...b, sponsored: true, addedAt: a.addedAt, hot: 0 }], { now: T }).length === 2, "paid things get no lift");
ok(rank([a, { ...a, id: 999, title: "Liked by many", hot: 40 }], { now: T })[0].id === 999, "likes count");
ok(rank([a, b, swims[0]], { now: T, sort: "new" }).map(i => i.id).join() === [b.id, a.id].join(), "new: latest first, no timetables");
ok(rank([it({ title: "Ends later", officialEndAt: T + 9 * D }), it({ title: "Ends soon", officialEndAt: T + D }), a], { now: T, sort: "ending" }).map(i => i.title).join() === "Ends soon,Ends later", "ending");
ok(rank([a, b], { now: T, sort: "top" }).length === 0, "nobody voted, nothing is most liked");
ok(rank([...food, ...seen], { now: T }).map(i => i.id).join() !== rank([...food, ...seen], { now: T + D }).map(i => i.id).join(), "a new order tomorrow");
ok(rank([...food, ...seen], { now: T }).map(i => i.id).join() === rank([...food, ...seen], { now: T + 1200 }).map(i => i.id).join(), "the same order within the day");
ok(!addedSince(swims[0], 0) && addedSince(b, T - D), "sessions are never new");
// when
ok(whenLine(swims[0], T)?.text === "On until 13:00", "running"); ok(whenLine(it({ startAt: T + D, endAt: T + D + 3600 }), T)?.text === "Tomorrow, 12:00", "tomorrow");
ok(whenLine(it({ officialEndAt: T + 3600 }), T)?.text === "Last day", "last day"); ok(whenLine(it({ officialEndAt: T + 19 * D }), T)?.text === "Until 10 Jan 2027", "until");
ok(whenLine(it({ hours: "24/7" }), T)?.text === "Open 24 hours", "always"); ok(whenLine(it({ hours: "Mo-Su 10:00-17:00" }), T)?.text === "Open until 17:00", "open"); ok(whenLine(it({}), T) === null, "unknown stays unsaid");
ok(lastChance([swims[0], it({ officialEndAt: T + 3600 })], T).length === 1, "a swim ending is no last chance");
{ const l = [...swims, ...food, ...seen, it({ title: "Under 21s come free here", valueLabel: "Free" })], f = dailyFive(l, T), g = (h: number) => dailyFive(l, T + h * 3600).map(i => i.id).join();
  ok(f.length >= 3 && f.length <= 5 && f.every(i => i.source !== "openactive" && !/Under 21/.test(i.title)), "the five are for everybody"); ok(g(-3) === g(0) && g(0) === g(6), "the same five all day");
  ok(!["food", "places"].some(c => f.filter(i => cat6Of(i) === c).length > 2), "at most two of a kind"); ok(decks([], T, 0).length === 0, "nothing to tell, no doors"); }
ok(topicsFor([1, 2, 3].map(k => it({ title: `Christmas carols ${k}` })), T)[1].label === "Christmas", "the season gets a topic");
if (process.argv[2]) { const g = (f: string) => JSON.parse(readFileSync(f, "utf8")).items as Item[], now = Math.floor(Date.now() / 1000), all = feedItems(g(process.argv[2]), g(process.argv[3]), now); console.log(all.length, topicsFor(all, now).map(t => `${t.label} ${all.filter(t.test).length}`).join(", ")); for (const i of rank(all, { now }).slice(0, 25)) console.log(" ", cat6Of(i).padEnd(8), (i.online ? "online" : `${i.distanceMiles?.toFixed(1)}mi`).padEnd(7), i.title.slice(0, 62), "|", i.placeName.slice(0, 24), "|", whenLine(i, now)?.text ?? ""); }
console.log(bad ? `feed: ${bad} wrong` : "feed: all ok");
