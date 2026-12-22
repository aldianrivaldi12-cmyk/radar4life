// Run: node scripts/test-boxes.ts (every UK town falls in exactly one reading box; the forecast reader keeps whole hours)
import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const B = JSON.parse(/BOXES: .*?= (\[[\s\S]*?\n\]);/.exec(readFileSync("worker/branches.ts", "utf8"))![1].replace(/,(\s*\])/g, "$1")) as number[][];
for (const [n, a, b] of [["London", 51.5, -0.12], ["Penzance", 50.12, -5.53], ["Holyhead", 53.31, -4.63], ["Belfast", 54.6, -5.93], ["Derry", 55, -7.32], ["Newry", 54.17, -6.34], ["Lerwick", 60.15, -1.14], ["Norwich", 52.63, 1.29], ["Dover", 51.13, 1.31], ["St Davids", 51.88, -5.26], ["Stranraer", 54.9, -5.02], ["Campbeltown", 55.42, -5.6], ["Leeds", 53.8, -1.55], ["Edinburgh", 55.95, -3.19]] as const)
  assert.equal(B.filter(x => a >= x[0] && a < x[2] && b >= x[1] && b < x[3]).length, 1, n);
const src = /export function toHours[\s\S]*?\n}\n/.exec(readFileSync("worker/sky.ts", "utf8"))![0].replace("export ", "").replace(/\(j: any, from: number\): SkyHour\[\]/, "(j, from)").replace("const out: SkyHour[]", "const out").replace("1 as const", "1");
const toHours = new Function(src + "return toHours")() as (j: unknown, from: number) => { t: number; c: number; mm: number }[];
const h = (t: string, x: object) => ({ time: t, data: { instant: { details: { air_temperature: 6.6 } }, ...x } }), from = Date.parse("2026-12-22T19:30:00Z") / 1000;
const r = toHours({ properties: { timeseries: [h("2026-12-22T19:00:00Z", { next_1_hours: { summary: { symbol_code: "lightsnow" }, details: { precipitation_amount: 0.4 } } }), h("2026-12-25T00:00:00Z", { next_6_hours: { details: { precipitation_amount: 3 } } })] } }, from);
assert.deepEqual(r[0], { t: from - 1800, c: 7, mm: 0.4, s: 1 }); assert.equal(r[6].s, undefined); assert.equal(r.length, 7); assert.equal(r[6].mm, 0.5); assert.deepEqual(toHours({}, from), []);
console.log("boxes and forecast: all ok");
