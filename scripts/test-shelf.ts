// Run: npx esbuild scripts/test-shelf.ts --bundle --platform=node --format=esm --external:node:* --outfile=node_modules/.t.mjs && node node_modules/.t.mjs [online.json local.json ...]  (saved lists: prints every shelf to read)
import { readFileSync } from "node:fs";
import { cat6Of, isFamilyItem, type CatLike } from "../src/categories";
import { shelf } from "../src/shelf";
let bad = 0; const is = (n: string, a: unknown, b: unknown) => { if (a !== b) { bad++; console.log("FAIL", n, "is", a, "should be", b); } };
const on = (category: string, placeName: string, title: string, valueLabel = "", type = "deals"): CatLike => ({ category, placeName, title, valueLabel, type, source: "curated", online: true });
const at = (category: string, placeName: string, title: string, type = "deals", source = "curated"): CatLike => ({ category, placeName, title, type, source, online: false });
// Every line below stood wrong on the live site on 25 December 2026, or must not go wrong while putting those right.
is("Molton Brown sale is no freebie", shelf(on("freebies", "Molton Brown", "30% Off Selected Lines", "30%")), "beauty");
is("a free sample stays a freebie", shelf(on("freebies", "Gloup", "Free Gloup sample sachets in 3 flavours", "Free sample pack", "free")), "freebies");
for (const [p, t] of [["HMV", "Vinyl multibuy: 3 for £66"], ["HMV", "4K Ultra HD films 3 for £50"], ["Spotify", "Spotify Premium Student, up to 4 years"], ["Apple Music", "Apple Music Student, up to 4 years"], ["Amazon Prime Student", "Prime Student after the 6-month trial"]]) is(p, cat6Of(on("entertainment", p, t)), "shops");
is("cinema is a ticket", cat6Of(on("entertainment", "Vue", "Meerkat Movies: 2-for-1 on Tuesdays")), "tickets");
is("London Eye", cat6Of(at("entertainment", "London Eye", "Under-2s go free", "free")), "tickets");
is("Kew", cat6Of(at("entertainment", "Kew Gardens", "£1 entry with Universal Credit or Pension Credit")), "tickets");
is("British Museum", cat6Of(at("entertainment", "British Museum", "British Museum: free entry", "free")), "places");
is("Leeds City Museum", cat6Of(at("entertainment", "Leeds City Museum", "Leeds City Museum: free entry, no ticket needed", "free")), "places");
is("map museum", cat6Of(at("entertainment", "Hogarth's House", "Hogarth's House: free entry", "free", "osm")), "places");
is("TGI kids main is food", cat6Of(at("family", "TGI Fridays, Trinity", "Free kids main with a full-price adult main", "free")), "food");
is("TGI is for kids", isFamilyItem(at("family", "TGI Fridays, Trinity", "Free kids main with a full-price adult main", "free")), true);
is("IKEA kids meals", cat6Of(on("family", "IKEA Restaurant", "Kids meals from 95p")), "food");
is("IKEA festive dishes", isFamilyItem(on("family", "IKEA Restaurant", "2 for £10 on festive dishes")), false);
is("IKEA festive dishes are food", cat6Of(on("family", "IKEA Restaurant", "2 for £10 on festive dishes")), "food");
is("toys", cat6Of(on("family", "The Entertainer", "Half-price toys, games and puzzles")), "shops");
is("toys are for kids", isFamilyItem(on("family", "The Entertainer", "Half-price toys, games and puzzles")), true);
is("Eurostar is a trip", cat6Of(on("travel", "Eurostar", "London to Paris, Brussels or Amsterdam from £39 each way on a return")), "tickets");
is("Railcard is money help", cat6Of(on("travel", "Railcard", "Save a third on train fares with a Railcard")), "money");
is("car check", cat6Of(on("services", "Halfords", "Free 5-point car check", "", "free")), "shops");
const oa = (t: string): CatLike => ({ category: "entertainment", source: "openactive", type: "events", title: t, valueLabel: "£3.00", online: false });
for (const t of ["Gym 11-13 Yrs Sun 10:00", "We Move Gym 11-15yrs", "Football 11-15y", "Familiy Swimming 13:00", "Fam Rollerskate", "Soft Play", "Sen Soft Play", "Bouncy Castle", "Active Play And Bounce", "Tennis Go 4-7", "U5 Fun Swimming", "Basketball (U18 Girls)", "After School Cycling", "Buggies & Bands Tue 11:15", "Premier League Kicks: Gospel Oak", "Gym sessions for young people", "OCF Youth Club", "Youth Rugby Training", "Birmingham Handball Club Youth Training"]) is(t, isFamilyItem(oa(t)), true);
for (const t of ["Under-30s tickets for £20 at the Hall", "Under 25 membership: £7 tickets every Wednesday", "Youth fares for under 26s on the day of travel", "Under-35s opera tickets £20 to £40", "Pilates 50+", "Mens Over-35s Football", "Volunteering at Eltham junior parkrun", "Adult Kickboxing (Ages 16+)", "Hertfordshire Health Walks - Highfield Park - Grade 3 - 4", "Vir Grit Athlet Sun 12:45", "£20 tickets for ages 16-35", "Student and Youth Store, ages 16 to 26 or students", "Museum Of Youth Culture: free entry"]) is(t, isFamilyItem(oa(t)), false);
for (const t of ["Under-5s go free", "Under 21s come free to ENO opera", "Children under 90cm go free", "Free travel in Scotland under 22 with NEC or Young Scot card"]) is(t, isFamilyItem(on("tickets", "x", t)), true);
is("nappies", isFamilyItem(on("supermarket", "Morrisons", "Buy 2 for £12 on Pampers nappies with More Card")), true);
for (const c of ["fashion", "beauty", "supermarket", "tickets", "travel", "freebies", "family"]) { const x = on(c, "Shop", "Free thing"); is("twice is the same " + c, shelf({ ...x, category: shelf(x) }), shelf(x)); }
for (const f of process.argv.slice(2)) { const l = JSON.parse(readFileSync(f, "utf8")).items as CatLike[], m = new Map<string, string[]>(); for (const i of l) { const k = cat6Of(i) + (isFamilyItem(i) ? " +kids" : ""); m.set(k, [...(m.get(k) ?? []), `${i.placeName}: ${i.title}`]); } console.log("\n=== " + f); for (const [k, v] of m) console.log(`\n${k} ${v.length}\n  ` + v.slice(0, 60).join("\n  ")); }
console.log(bad ? `${bad} failed` : "shelf: all ok"); process.exit(bad ? 1 : 0);
