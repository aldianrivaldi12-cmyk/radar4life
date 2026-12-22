// Run: node scripts/test-today.ts
import assert from "node:assert/strict";
import { holidayNote, runsToday, startedToday, titleDays, titleStart } from "../src/today.ts";
const isLiveNowItem = (i: { title: string; startAt: number }, now: number) => runsToday(i, now) && startedToday(i, now);
const t = (s: string) => Date.parse(s) / 1000, TUE = t("2026-12-22T09:30:00Z"), THU = t("2026-12-24T09:30:00Z");
const it = (title: string, o = {}) => ({ type: "free", source: "curated", title, startAt: t("2026-12-10T00:00:00Z"), endAt: t("2027-02-01T00:00:00Z"), officialEndAt: null, ...o });
assert.equal(runsToday(it("Mindful Colouring (Thursdays 10am-12pm, drop in)"), TUE), false);
assert.equal(runsToday(it("Mindful Colouring (Thursdays 10am-12pm, drop in)"), THU), true);
assert.equal(isLiveNowItem(it("Mindful Colouring (Thursdays 10am-12pm, drop in)"), THU), false); // later today, not yet live
assert.equal(isLiveNowItem(it("Mindful Colouring (Thursdays 10am-12pm, drop in)"), THU + 3600), true);
assert.equal(runsToday(it("Mindful Colouring (Thursdays 10am-12pm, drop in)"), THU + 5 * 3600), false);
assert.deepEqual(titleDays("Kids eat free Sunday to Thursday with an adult main"), [0, 1, 2, 3, 4]);
assert.equal(runsToday(it("Kids eat free Sunday to Thursday with an adult main"), TUE), true);
assert.equal(runsToday(it("Kids eat free Sunday to Thursday with an adult main"), t("2026-12-26T12:00:00Z")), false);
assert.deepEqual(titleDays("Young RBO: £30 tickets for 16-25s (Monday to Thursday)"), [1, 2, 3, 4]);
assert.deepEqual(titleDays("Meerkat Movies 2-for-1 on Tuesdays and Wednesdays"), [2, 3]);
assert.equal(titleDays("20% off selected food (not Tuesdays)"), null);
assert.equal(titleDays("Playing in the Sun exhibition"), null);
assert.deepEqual(titleDays("Marvellous Makers: free Sunday family crafts"), [0]);
assert.equal(titleDays("Open every day"), null);
assert.equal(runsToday(it("Drawn Together festive sketching, 28-31 Dec"), TUE), false);
assert.equal(runsToday(it("Drawn Together festive sketching, 28-31 Dec"), t("2026-12-28T10:00:00Z")), true);
assert.equal(titleStart("Blackler's Father Christmas, free display to 10 Jan", TUE), null);
assert.equal(titleStart("£10 Tuesdays: garden entry for £10 (to 29 Dec)", TUE), null);
assert.equal(titleStart("Kids eat free: 1-24 Dec (ASK Perks app)", TUE), t("2026-12-01T00:00:00Z"));
assert.equal(titleStart("Film day, 3 Jan", TUE), t("2027-01-03T00:00:00Z"));
assert.equal(runsToday(it("Tate Modern: free entry"), TUE), true);
const XMAS = t("2026-12-25T11:00:00Z");
assert.equal(runsToday(it("Tate Modern: free entry", { source: "osm" }), XMAS), false); // shut on Christmas Day
assert.equal(runsToday(it("2 for £13 Classic Cocktails All Day"), XMAS), false);
assert.equal(runsToday(it("Free book swap", { source: "osm" }), XMAS), true); // a box on the street
assert.equal(runsToday(it("Free samples", { online: true }), XMAS), true);
assert.equal(holidayNote(XMAS)?.day, "Christmas Day");
assert.equal(holidayNote(t("2026-12-28T10:00:00Z"))?.day, "Bank holiday");
assert.equal(holidayNote(t("2027-12-29T10:00:00Z")), null);
assert.equal(holidayNote(TUE), null);
const FILM = it("Any film from £4.99 on Mondays with free Insider sign-up (not bank holidays)", { startAt: t("2026-12-20T00:00:00Z") });
assert.equal(runsToday(FILM, t("2026-12-28T12:00:00Z")), false); // a bank holiday Monday
assert.equal(runsToday(FILM, t("2027-01-04T12:00:00Z")), true);
console.log("today rule: all ok");
