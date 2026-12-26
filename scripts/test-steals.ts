// Run: npx esbuild scripts/test-steals.ts --bundle --platform=node --format=esm --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tst.mjs && node /tmp/tst.mjs [online.json local.json]
import { readFileSync } from "node:fs";
import type { Item } from "../src/lib";
import { HUES, WAYS, wayOf } from "../src/ways";
import { codeOf, endWords, face, mayStand, pull, shelves, wasNow } from "../src/steals";
let bad = 0; const is = (n: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log("FAIL", n, JSON.stringify(a), "expected", JSON.stringify(b)); } };
const o = (valueLabel: string, title: string, more = {}) => ({ id: 1, type: "deals", category: "shopping", source: "curated", placeName: "Shop", startAt: 0, endAt: 1.9e9, checkedAt: 1.7979e9, officialEndAt: null, online: true, valueLabel, title, ...more }) as unknown as Item;
const now = Date.parse("2026-12-22T23:30:00Z") / 1000;
is("code in title", codeOf(o("30% off 2+ cards", "30% off when you buy 2 or more standard cards (code 30OFF2)")), "30OFF2");
// One page, three ways to pay less, each offer in exactly one (26 December 2026).
is("a code", wayOf(o("20% off", "20% off your first order (code WELCOME20)")), "code"); is("a sale", wayOf(o("Up to 50% off", "Winter sale up to 50% off")), "off"); is("a price", wayOf(o("£3 trial box", "£3 trial box with 4 recipe kits")), "off"); is("free", wayOf(o("Free", "Free swatches", { type: "free" })), "free"); is("ways", WAYS.length, 3);
{ const l = Object.keys(HUES), py = readFileSync("scripts/words3d/shop.py", "utf8"), name = { indigo: "INDIGO", violet: "VIOLET", berry: "RASP" }; is("three colours, never two alike in a row", l.filter((k, n) => n && HUES[k] === HUES[l[n - 1]]).join(), ""); is("the word has the colour of its button", l.filter(k => !new RegExp(`'${k}':\\('[^']+',${name[HUES[k]]}\\)`).test(py)).join(), ""); }
{ const deck = readFileSync("src/Deck.tsx", "utf8"); is("one door on Home", (deck.match(/to="\/(online|sales)/g) ?? []).length, 1); is("no figure from the news", deck.includes("split("), false); }
is("code as label", codeOf(o("FLIX10", "10 percent off FlixBus coach trips")), "FLIX10");
is("code word", codeOf(o("Code GIFTWELL", "Offer code GIFTWELL")), "GIFTWELL");
is("lower case code", codeOf(o("£20 off", "£20 off first online shop over £60 (code new20)")), "new20");
is("code after comma", codeOf(o("50% off candle, CANDLE", "50% off any Signature Candle when you spend £60")), "CANDLE");
is("no code", codeOf(o("Free kids meal", "Free kids main when an adult spends £15 (code in the app)")), null);
is("was and now", wasNow(o("£6.50, was £14.99", "Trainers")), { now: "£6.50", was: "£14.99" });
is("was in title", wasNow(o("Lindt £5", "Lindt box £5 (was £8.25)")), { now: "£5", was: "£8.25" });
is("save is not was", wasNow(o("£499, save £180", "Laptop £499, save £180")), null);
is("code worth", face(o("FLIX10", "10 percent off coach trips")).tag.big, "10%");
is("tonight", endWords(o("x", "x", { officialEndAt: Date.parse("2026-12-22T23:59:59Z") / 1000 }), now), "Ends tonight");
is("tomorrow", endWords(o("x", "x", { officialEndAt: Date.parse("2026-12-23T23:59:59Z") / 1000 }), now), "Ends tomorrow");
is("no date, no words", endWords(o("x", "x"), now), null);
is("students stay out", mayStand(o("20% off", "20% off for students"), now), false);
is("alcohol stays out", mayStand(o("£20", "Jack Daniels £20 (18+)"), now), false);
is("wine stays out", mayStand(o("25% off wine", "Buy 6 or more wine, save 25%"), now), false);
is("old checks stay out", mayStand(o("50% off", "Sale", { checkedAt: now - 30 * 86400 }), now), false);
is("half price beats 10%", pull(o("£6.50, was £13", "Joint")) > pull(o("10% off", "x")), true);
const [a, b] = process.argv.slice(2);
if (a) { const on = JSON.parse(readFileSync(a, "utf8")).items, lo = b ? JSON.parse(readFileSync(b, "utf8")).items : []; const t = Date.now() / 1000, s = shelves(on, lo, t);
  for (const k of ["best", "last", "codes"] as const) { console.log("\n" + k); for (const i of s[k]) { const f = face(i); console.log(` ${f.look.padEnd(5)} ${[f.tag.pre, f.tag.big, f.tag.post].filter(Boolean).join(" ")}${f.was ? ` (was ${f.was})` : ""} | ${i.placeName} | ${i.title} | ${endWords(i, t) ?? ""} | ${codeOf(i) ?? ""} ${i.ogImageUrl ? "photo" : ""} ${Math.round(pull(i))}`); } } console.log("\nshops", s.shops.map(x => `${x.name} ${x.n}`).join(", ")); }
console.log(bad ? `${bad} failed` : "steals: all ok"); process.exit(bad ? 1 : 0);
