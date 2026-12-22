// Run: node scripts/test-uk.ts (the outline is copied from worker/branches.ts at run time)
import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const src = /export const inUk = (.*);\n/.exec(readFileSync("worker/branches.ts", "utf8"))![1].replace(/: number/g, "");
const inUk = new Function("return " + src)() as (a: number, b: number) => boolean;
for (const [n, a, b] of [["London", 51.5, -0.12], ["Penzance", 50.12, -5.54], ["Belfast", 54.6, -5.93], ["Derry", 55.0, -7.32], ["Newry", 54.18, -6.34], ["Enniskillen", 54.34, -7.63], ["Stornoway", 58.21, -6.39], ["Lerwick", 60.15, -1.15], ["Holyhead", 53.31, -4.63], ["St Davids", 51.88, -5.27], ["Lowestoft", 52.48, 1.75]] as const) assert.ok(inUk(a, b), n);
for (const [n, a, b] of [["Dublin", 53.35, -6.26], ["Dundalk", 54.0, -6.41], ["Letterkenny", 54.95, -7.73], ["Cork", 51.9, -8.47], ["Wexford", 52.34, -6.46], ["Calais", 50.95, 1.86]] as const) assert.ok(!inUk(a, b), n);
console.log("UK outline: all ok");
