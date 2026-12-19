// Run: npx esbuild scripts/test-visuals.ts --bundle --platform=node --format=esm --outfile=/tmp/test-visuals.mjs --log-level=warning && node /tmp/test-visuals.mjs
import { planStream, visualFor, VISUAL_GAP, stripIndexFor } from "../src/visuals.ts";
import { isHighValue } from "../src/priceValue.ts";
import { buildWeek, showStrip, defaultDay, cleanTitle, priceText, MAX_ROWS, type WeekSession } from "../src/sessionsWeek.ts";
let fails = 0, n = 0;
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log("FAIL", m); } };
const eq = (a: unknown, b: unknown, m: string) => ok(a === b, `${m}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const at = (iso: string) => Math.floor(Date.parse(iso) / 1000);
const now = at("2026-12-19T12:00:00Z");
const U = { lat: 50.8225, lng: -0.1372 };
const MI_LAT = 1 / 69.05, MI_LNG = 1 / (69.05 * Math.cos((U.lat * Math.PI) / 180));
let id = 0;
const post = (o: Record<string, unknown> = {}) => { const north = (o.north as number) ?? 0.3; return { postKey: "k" + id++, source: "curated", officialEndAt: null as number | null, online: false, lat: U.lat + north * MI_LAT, lng: U.lng, distanceMiles: Math.round(north * 10) / 10, coverImageUrl: null as string | null, ...o }; };
const withEnd = () => post({ officialEndAt: now + 3 * 3600 });

// ---- plan: gap, priority, photo, strip
const list = Array.from({ length: 14 }, () => post());
const p1 = planStream(list, now, U, { strip: false });
const idx = list.map((p, i) => (p1.visuals.has(p.postKey) ? i : -1)).filter(i => i >= 0);
ok(idx.length >= 3, "radars are placed");
ok(idx.every((v, k) => k === 0 || v - idx[k - 1] >= VISUAL_GAP), "never closer than the gap: " + idx.join(","));
eq(idx[0], 0, "first eligible post gets the first visual");
// countdown beats radar for the same slot, and a radar never blocks a later countdown
const mix = [post(), post(), withEnd(), post(), post(), post(), withEnd()];
const p2 = planStream(mix, now, U, { strip: false });
eq(p2.visuals.get(mix[2].postKey), "countdown", "post 2 countdown");
eq(p2.visuals.get(mix[6].postKey), "countdown", "post 6 countdown (4 away)");
ok(!p2.visuals.has(mix[0].postKey), "radar at 0 would sit too close to the countdown at 2");
ok(!p2.visuals.has(mix[1].postKey) && !p2.visuals.has(mix[3].postKey), "neighbours of a visual stay plain");
// the loser keeps its text: a countdown candidate that lost its slot has no box
const close = [withEnd(), withEnd(), withEnd(), withEnd(), withEnd()];
const p3 = planStream(close, now, U, { strip: false });
eq(p3.visuals.size, 2, "5 countdown candidates in a row: boxes at 0 and 4 only");
ok(p3.visuals.has(close[0].postKey) && p3.visuals.has(close[4].postKey), "positions 0 and 4");
// a real photo wins: nothing is added to it
const photo = [post({ coverImageUrl: "/api/img/i1" }), withEnd()];
eq(planStream(photo, now, U, { strip: false }).visuals.has(photo[0].postKey), false, "photo post gets no box");
// never for sessions / map places / online / far / no location
eq(planStream([post({ source: "openactive", officialEndAt: now + 3600 })], now, null, { strip: false }).visuals.size, 0, "session end is no countdown, no location is no radar");
eq(planStream([post({ north: 3 }), post({ online: true })], now, U, { strip: false }).visuals.size, 0, "far and online: none");
// strip takes a position and keeps the gap on both sides
const L = Array.from({ length: 16 }, () => post());
const p4 = planStream(L, now, U, { strip: true });
eq(p4.stripIndex, 6, "strip before the 7th post");
const pos = L.map((p, i) => (p4.visuals.has(p.postKey) ? (i >= 6 ? i + 1 : i) : -1)).filter(i => i >= 0).concat([6]).sort((a, b) => a - b);
ok(pos.every((v, k) => k === 0 || v - pos[k - 1] >= VISUAL_GAP), "with the strip, still never closer than the gap: " + pos.join(","));
eq(planStream(L, now, U, { strip: false }).stripIndex, null, "no strip: no index");
eq(stripIndexFor(3), 2, "short list: strip before the last post"); eq(stripIndexFor(40), 6, "long list: before the 7th");
// paging adds posts at the end and never changes earlier choices
const A = Array.from({ length: 12 }, () => post()), B = [...A, post(), post(), post(), post()];
const pa = planStream(A, now, U, { strip: true, total: 20 }), pb = planStream(B, now, U, { strip: true, total: 20 });
ok([...pa.visuals.keys()].every(k => pb.visuals.get(k) === pa.visuals.get(k)), "adding posts keeps earlier choices");
// visualFor follows the plan and re-checks the facts
const w = withEnd();
eq(visualFor(w, now, { user: U, plan: new Map([[w.postKey, "countdown"]]) })!.kind, "countdown", "planned countdown");
eq(visualFor(w, now + 4 * 3600, { user: U, plan: new Map([[w.postKey, "countdown"]]) }), null, "ended since: no box");
eq(visualFor(w, now, { user: U, plan: new Map() }), null, "not planned: nothing");

// ---- high value price
const hv = (valueLabel: string, o: Record<string, unknown> = {}) => isHighValue({ pureFree: false, category: "shops", valueLabel, ...o });
ok(hv("Free"), "free"); ok(hv("2 for 1"), "2 for 1"); ok(hv("50% off"), "50%"); ok(hv("Water bill 25-99% off"), "range by top end"); ok(hv("£1")); ok(hv("£0")); ok(hv("£2.50/month") === false, "£2.50 is not top");
ok(hv("£12.50/month") === false, "ordinary price"); ok(hv("10% off") === false, "10% is ordinary"); ok(hv("anything", { pureFree: true }), "pure free"); ok(hv("£10/month", { category: "money" }), "money help always");
ok(hv("£100 off") === false, "£100 off is not caught by the cheap-price rule");

// ---- sessions week
const s = (o: Partial<WeekSession>): WeekSession => ({ id: id++, title: "Lane Swim", placeName: "Pool", startAt: now + 3600, endAt: now + 7200, valueLabel: "£4.10", url: "https://example.org/x", miles: 2.1, ...o });
const week = buildWeek([s({ startAt: at("2026-12-19T15:00:00Z"), endAt: at("2026-12-19T16:00:00Z") }), s({ startAt: at("2026-12-20T09:00:00Z"), endAt: at("2026-12-20T10:00:00Z") }), s({ startAt: at("2026-12-20T07:00:00Z"), endAt: at("2026-12-20T08:00:00Z") }), s({ startAt: at("2026-12-30T07:00:00Z"), endAt: at("2026-12-30T08:00:00Z") }), s({ startAt: at("2026-12-19T09:00:00Z"), endAt: at("2026-12-19T10:00:00Z") })], now);
eq(week.length, 7, "seven days"); eq(week[0].label, "Today", "first is Today"); eq(week[1].label, "Sun", "then Sun"); eq(week[1].date, "20", "date");
eq(week[0].sessions.length, 1, "today: the one that is over is dropped"); eq(week[1].sessions.length, 2, "Sunday has two"); eq(week[1].sessions[0].startAt, at("2026-12-20T07:00:00Z"), "sorted by start");
eq(week.reduce((a, d) => a + d.sessions.length, 0), 3, "a session beyond the week is not shown");
ok(showStrip(week), "3 sessions: show"); ok(!showStrip(buildWeek([s({}), s({})], now)), "2 sessions: stay away"); ok(!showStrip(buildWeek([], now)), "none: stay away");
eq(defaultDay(week), 0, "default day is the first with sessions"); eq(defaultDay(buildWeek([s({ startAt: at("2026-12-21T10:00:00Z"), endAt: at("2026-12-21T11:00:00Z") })], now)), 2, "skips empty days");
eq(MAX_ROWS, 3, "three rows at most");
// London days: 23:30 UTC in summer is already the next London day
const sm = at("2026-07-10T09:00:00Z");
eq(buildWeek([s({ startAt: at("2026-07-10T23:30:00Z"), endAt: at("2026-07-11T00:30:00Z") })], sm)[1].sessions.length, 1, "BST: 23:30 UTC is tomorrow in London");
// clock change: 7 days across the end of BST still gives 7 distinct days
const cc = buildWeek([], at("2026-10-22T12:00:00Z")); eq(new Set(cc.map(d => d.key)).size, 7, "7 distinct days across the clock change"); eq(cc[3].date, "25", "25 Oct is day 4");
// titles
const st = at("2026-12-19T06:00:00Z");
eq(cleanTitle("Lane Swim Fast Sat 06:00", st), "Lane Swim Fast", "tail removed when it matches"); eq(cleanTitle("Lane Swim Fast Sun 06:00", st), "Lane Swim Fast Sun 06:00", "other day: untouched"); eq(cleanTitle("Lane Swim Fast Sat 07:00", st), "Lane Swim Fast Sat 07:00", "other time: untouched"); eq(cleanTitle("Lane Swim", st), "Lane Swim", "no tail"); eq(cleanTitle("X Sat 06:00", st), "X Sat 06:00", "too short to be safe: untouched");
eq(priceText("£4.10"), "£4.10", "price kept"); eq(priceText("  "), "Free", "blank price is free (the feed only keeps free or cheap)");
console.log(fails ? `${fails} of ${n} FAILED` : `${n} visuals/price/sessions tests passed`);
process.exit(fails ? 1 : 0);
