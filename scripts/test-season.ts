// Run: npx esbuild scripts/test-season.ts --bundle --platform=node --format=esm --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tse.mjs && node /tmp/tse.mjs
import assert from "node:assert/strict";
import { MOMENTS, comingUp, countFor, dayLine, dayWords, daysTo, lightAt, vibeFor, seasonLift, sunTimes } from "../src/season.ts";
import { moments, momentText, readAsk, scan } from "../src/engine.ts";
import type { Item } from "../src/lib.ts";
const t = (s: string) => Date.parse(s) / 1000, now = t("2026-12-22T19:50:00Z"), near = (a: number, b: string) => assert.ok(Math.abs(a - t(b)) < 240, `${new Date(a * 1000).toISOString()} is not ${b}`);
for (const m of MOMENTS) { assert.ok(m.from <= m.start && m.start <= m.end, m.id); assert.ok(m.name.length <= 26, m.name); }
assert.deepEqual([...MOMENTS].sort((a, b) => a.start.localeCompare(b.start)).map(m => m.id), MOMENTS.map(m => m.id));
// Weekdays as the calendar has them
for (const [id, d] of [["pancake", 2], ["mothers", 0], ["easter", 0], ["may1", 1], ["may2", 1], ["halfterm", 1], ["patrick", 3], ["birds", 5]] as const) assert.equal(new Date(MOMENTS.find(m => m.id === id)!.start + "T12:00:00Z").getUTCDay(), d, id);
assert.deepEqual(comingUp(now).map(m => m.id), ["christmas", "boxing", "meter", "newyear"]); assert.equal(dayWords(daysTo(MOMENTS[0], now)), "3 days"); assert.equal(comingUp(t("2026-12-26T09:00:00Z"))[0].id, "boxing");
// Sun: published times for London and Edinburgh around midwinter and midsummer
const L = sunTimes(t("2026-12-22T12:00:00Z"), 51.5074, -0.1278)!; near(L.rise, "2026-12-22T08:04:00Z"); near(L.set, "2026-12-22T15:54:00Z");
const E = sunTimes(t("2026-06-21T12:00:00Z"), 55.9533, -3.1883)!; near(E.rise, "2026-06-21T03:26:00Z"); near(E.set, "2026-06-21T21:03:00Z");
assert.equal(lightAt(t("2026-12-22T12:00:00Z"), 53.8, -1.55), "day"); assert.equal(lightAt(t("2026-12-22T15:45:00Z"), 53.8, -1.55), "dusk"); assert.equal(lightAt(now, 53.8, -1.55), "night");
assert.equal(vibeFor(now), "christmas"); assert.equal(vibeFor(t("2027-01-01T10:00:00Z")), "newyear"); assert.equal(vibeFor(t("2027-04-10T10:00:00Z")), "spring"); assert.equal(vibeFor(t("2027-10-10T10:00:00Z")), "autumn");
for (const [d, v] of [["2027-02-12", "valentine"], ["2027-02-20", "winter"], ["2027-03-10", "spring"], ["2027-03-20", "easter"], ["2027-03-30", "spring"], ["2027-07-01", "summer"], ["2027-10-28", "halloween"], ["2027-11-05", "bonfire"], ["2027-11-20", "autumn"]] as const) assert.equal(vibeFor(t(d + "T12:00:00Z")), v, d);
assert.match(dayLine(now, 51.5074, -0.1278), /^3 days to Christmas\. Sunrise around 08:0[45]\.$/); assert.match(dayLine(t("2026-12-25T10:00:00Z"), 51.5074, -0.1278), /^It is Christmas Day\. Sunset around 15:5\d\.$/);
// Christmas things lead before the day and step back after it; chores never lead
assert.equal(seasonLift({ title: "Christmas Carols at Left Bank" }, now).why, "For Christmas"); assert.ok(seasonLift({ title: "Christmas Carols" }, t("2026-12-28T12:00:00Z")).s < 0); assert.equal(seasonLift({ title: "Volunteer at parkrun (Xmas Day)" }, now).s, 0); assert.equal(seasonLift({ title: "Valentines parkrun" }, t("2027-02-05T12:00:00Z")).s, 0);
const it = (o: Partial<Item>): Item => ({ id: Math.random(), type: "free", category: "community", title: "x", placeName: "x", postcode: "", lat: 53.8, lng: -1.5, startAt: t("2026-12-01T00:00:00Z"), endAt: t("2027-02-01T00:00:00Z"), officialEndAt: null, valueLabel: "Free", savingPence: 0, source: "curated", online: false, checkedAt: now, distanceMiles: 1, ...o } as Item);
const run = it({ title: "Special Parkrun for Xmas", placeName: "Preston Park", source: "openactive", startAt: t("2026-12-25T09:00:00Z"), endAt: t("2026-12-25T10:00:00Z") });
assert.equal(countFor(MOMENTS[0], [run, it({})], now), 1);
// "christmas" with nothing on now turns the dial to the first hour that has something
const ms = moments(now); assert.equal(momentText(ms[readAsk("christmas", ms, [run])!.step!]), "Friday, 08:00"); assert.equal(readAsk("zebra", ms, [run])!.step, null);
// The park waits for daylight, a planned event does not
const park = it({ title: "Winter walk", placeName: "Roundhay Park", hours: "24/7" }), hall = it({ title: "Late museum", placeName: "City Museum", hours: "Mo-Su 10:00-22:00", distanceMiles: 1.2 });
assert.equal(scan([park, hall], { at: now, now, light: "night" })[0].item, hall);
// "Festive break for group sessions" is a notice, not something to go to
import { NOTICE } from "../src/today.ts";
for (const x of ["Festive break for group sessions 🎄", "No sessions over Christmas", "Yoga (cancelled)"]) assert.ok(NOTICE.test(x), x);
for (const x of ["Breakthrou'dance FAMILIES", "Tennis: tie-break night", "Christmas Social", "Free breakfast club"]) assert.ok(!NOTICE.test(x), x);
console.log("season: all ok");
