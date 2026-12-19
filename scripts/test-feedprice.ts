// Run: npx esbuild scripts/test-feedprice.ts --bundle --platform=node --format=esm --outfile=/tmp/test-feedprice.mjs --log-level=warning && node /tmp/test-feedprice.mjs
import { feedPrice, tidyPrice } from "../src/feedPrice.ts";
import { deadlineView } from "../src/feedDeadline.ts";
import { FAR_MILES, farIndex } from "../src/feedFar.ts";
let fails = 0, n = 0;
const eq = (a: unknown, b: unknown, m: string) => { n++; if (a !== b) { fails++; console.log("FAIL", m, "got", JSON.stringify(a), "want", JSON.stringify(b)); } };

// price: casing and money format, taken from real Brighton labels (19 Dec 2026)
eq(tidyPrice("Up to 70% Off"), "Up to 70% off", "title case Off");
eq(tidyPrice("Free with adult main"), "Free with adult main", "first word stays");
eq(tidyPrice("2 for £13"), "2 for £13", "multi-buy unchanged");
eq(tidyPrice("From £5.50"), "From £5.50", "from");
eq(tidyPrice("£5.5"), "£5.50", "one decimal padded");
eq(tidyPrice("£24.00"), "£24", "whole pounds lose .00");
eq(tidyPrice("£1 entry"), "£1 entry", "entry");
eq(tidyPrice("£5 on Universal Credit"), "£5 on Universal Credit", "names keep their capitals");
eq(tidyPrice("Free Delivery £30+"), "Free delivery £30+", "function word lower case");
eq(tidyPrice("Octo Assist grants"), "Octo Assist grants", "proper names untouched");
eq(tidyPrice("  Water   bill 25-50% off "), "Water bill 25-50% off", "spaces collapsed");
eq(tidyPrice("Under-2s free"), "Under-2s free", "Under-2s");
eq(tidyPrice("£1,200 grant"), "£1,200 grant", "thousands");
// "From" only when the post says it
eq(feedPrice({ pureFree: false, valueLabel: "£24", title: "Palace Pier Supersaver wristband online from £24" }).text, "From £24", "from added from title");
eq(feedPrice({ pureFree: false, valueLabel: "£20", title: "Christmas Starter and Main for £20" }).text, "£20", "no from without title");
eq(feedPrice({ pureFree: false, valueLabel: "£24.95", title: "ASK Italian Christmas Set Menu from £24.95" }).text, "From £24.95", "from with pence");
eq(feedPrice({ pureFree: false, valueLabel: "From £5.50", title: "Elf from £5.50" }).text, "From £5.50", "no double from");
eq(feedPrice({ pureFree: true, valueLabel: "Free drop-in", title: "x" }).text, "£0", "pure free");
eq(feedPrice({ pureFree: true, valueLabel: "Free", title: "x" }).note, "Pure free", "pure free note");

// deadline: shown once
eq(JSON.stringify(deadlineView(3600, true, "Ends in 1h")), JSON.stringify({ chip: null, fact: null }), "countdown block owns the deadline");
eq(JSON.stringify(deadlineView(3600, false, "Ends in 1h")), JSON.stringify({ chip: "1h left", fact: null }), "under 48h: chip only");
eq(JSON.stringify(deadlineView(47 * 3600, false, "Ends in 47h")), JSON.stringify({ chip: "47h left", fact: null }), "47h: chip only");
eq(JSON.stringify(deadlineView(5 * 86400, false, "Ends 24 Dec")), JSON.stringify({ chip: null, fact: "Ends 24 Dec" }), "later: fact only");
eq(JSON.stringify(deadlineView(-5, false, "Ended")), JSON.stringify({ chip: null, fact: "Ended" }), "ended: fact");
eq(JSON.stringify(deadlineView(null, false, null)), JSON.stringify({ chip: null, fact: null }), "no end date");
for (const left of [60, 3600, 47 * 3600, 49 * 3600, 3 * 86400, 6.9 * 86400]) for (const cd of [true, false]) {
  const v = deadlineView(left, cd, "Ends in 5h");
  eq((v.chip ? 1 : 0) + (v.fact ? 1 : 0) + (cd ? 1 : 0) <= 1, true, `at most one deadline (left ${left}, countdown ${cd})`);
}

// Further away divider
const P = (d: number | null, online = false) => ({ online, distanceMiles: d });
eq(FAR_MILES, 5, "far is 5 mi");
eq(farIndex([P(0.1), P(0.4), P(3), P(7.3), P(10)]), 3, "first post over 5 mi");
eq(farIndex([P(7.3), P(10)]), -1, "list that starts far: no divider");
eq(farIndex([P(0.1), P(4.9), P(5)]), -1, "5 mi exactly is not far");
eq(farIndex([P(0.1), P(null, true), P(null, true)]), -1, "online is never far");
eq(farIndex([P(1), P(null, true), P(6)]), 2, "online before the first far one counts as earlier");
eq(farIndex([]), -1, "empty");
console.log(fails ? `${fails} of ${n} FAILED` : `all ${n} passed`);
process.exit(fails ? 1 : 0);
