// Run: node scripts/test-offer-check.ts
import assert from "node:assert/strict";
import { allowedByRobots, facts, judge } from "../worker/sweep.ts";

const pad = "<p>" + "Shop online and in store for Christmas dinner with the whole family. ".repeat(10) + "</p>";
// The real case of 21 Dec 2026: our card said 7p, Aldi's page had moved to 1p.
const aldi = `<h1>Festive veg again to 1P</h1>${pad}<p>Carrots (1kg) for just <b>1p</b>. Potatoes (2kg) are 5p.</p>`;
assert.deepEqual(judge(aldi, "Festive veg 7p each", "Veg 7p"), { verdict: "missing", missing: ["7p"] });
assert.equal(judge(aldi, "Christmas veg 1p", "Veg 1p each").verdict, "seen");
// A page drawn by JavaScript is unreadable, never "gone".
assert.equal(judge("<title>Offers</title><script>var a='3 for 2'</script>", "3 for 2 mix and match", "3 for 2").verdict, "unreadable");
// An offer with no checkable number cannot be confirmed by a machine.
assert.equal(judge(pad, "Student and Teacher Store", "Discount").verdict, "unreadable");
// Numbers must match whole: £5 is not £50, £15 or £5.99; £10 equals £10.00.
assert.equal(judge(`${pad} £50 £15 £5.99`, "Box £5", "£5").verdict, "missing");
assert.equal(judge(`${pad} Meal deal &pound;10.00`, "Meal £10", "£10").verdict, "seen");
assert.equal(judge(`${pad} 25% off`, "5% off", "5% off").verdict, "missing");
// Codes
assert.deepEqual(facts("20% off (code WELCOME20)", "20% off"), ["20%", "WELCOME20"]);
assert.equal(judge(`${pad} 20% off`, "20% off (code WELCOME20)", "20% off").verdict, "missing");
// robots.txt
assert.equal(allowedByRobots("User-agent: *\nDisallow: /", "/offers"), false);
assert.equal(allowedByRobots("User-agent: *\nDisallow:", "/offers"), true);
assert.equal(allowedByRobots("User-agent: *\nDisallow: /shop\nAllow: /shop/offers", "/shop/offers/x"), true);
assert.equal(allowedByRobots("User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /basket", "/offers"), true);
assert.equal(allowedByRobots("User-agent: Radar4LifeBot\nDisallow: /\n\nUser-agent: *\nAllow: /", "/offers"), false);
assert.equal(allowedByRobots("User-agent: *\nDisallow: /*?sort=", "/offers?sort=1"), false);
console.log("offer check: all ok");
// A figure without a word of our own title near it is not proof.
assert.equal(judge(`${pad} 10% APR representative ${pad}${pad}`, "10% off Canon lenses", "10% off").verdict, "unreadable");
assert.equal(judge(`${pad} Get 10% cashback on selected Canon lenses`, "10% cashback on selected Canon lenses", "10% cashback").verdict, "seen");
assert.equal(judge(`${pad} This offer has now ended.`, "£20 off first shop", "£20 off").verdict, "gone");
import { decide } from "../worker/decide.ts";
const day = 86400, T = 1_800_000_000, fresh = { ok_at: null, bad: null, bad_at: null, hidden: 0 }, known = { ...fresh, ok_at: T - day };
assert.equal(decide("missing", fresh, T).bad, 0); // never read before: only listed
assert.deepEqual(decide("missing", known, T), { bad: 1, badAt: T, hide: false, show: false });
assert.equal(decide("missing", { ...known, bad: 1, bad_at: T - 3600 }, T).hide, false); // the same evening does not count twice
assert.equal(decide("missing", { ...known, bad: 1, bad_at: T - day }, T).hide, true);
assert.equal(decide("gone", { ...fresh, bad: 1, bad_at: T - day }, T).hide, true);
assert.equal(decide("unreadable", { ...known, bad: 1, bad_at: T - day }, T).hide, false);
assert.equal(decide("seen", { ...known, hidden: 4, bad: 2, bad_at: T - day }, T).show, true);
console.log("what follows: all ok");
