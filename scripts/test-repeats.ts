// Run: node scripts/test-repeats.ts   (node strips the types)
import { dropRepeats } from "../worker/repeats.ts";
const row = (id: number, source: string, title: string, place: string, start: number, checked: number) => ({ id, source, title, place_name: place, start_at: start, checked_at: checked });
const rows = [
  row(1, "openactive", "Lane Swim Fast Fri 05:15", "Newbold Comyn Leisure Centre", 100, 10),
  row(2, "openactive", "Lane swim fast fri 05:15", "Newbold Comyn  Leisure Centre", 100, 30),
  row(3, "openactive", "Lane Swim Fast Fri 05:15", "Newbold Comyn Leisure Centre", 100, 20),
  row(4, "openactive", "Lane Swim Fast Fri 05:15", "Newbold Comyn Leisure Centre", 200, 10),
  row(5, "osm", "Lane Swim Fast Fri 05:15", "Newbold Comyn Leisure Centre", 100, 10),
  row(6, "curated", "Free coffee", "Cafe", 100, 10), row(7, "curated", "Free coffee", "Cafe", 100, 10),
];
const out = dropRepeats(rows).map(r => r.id);
const want = [2, 4, 5, 6, 7];
if (JSON.stringify(out) !== JSON.stringify(want)) { console.error("FAIL", out, "wanted", want); process.exit(1); }
console.log("ok", out.join(","));
