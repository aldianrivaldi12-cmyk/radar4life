// Run: npx esbuild scripts/test-post-words.ts --bundle --platform=node --format=esm --external:cloudflare:* --external:node:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tpw.mjs && node /tmp/tpw.mjs
// The words of a post, with the offers of 24 December 2026: nothing said twice, no sale without the word sale, no condition lost.
import assert from "node:assert/strict";
import { morning, rest } from "../src/air.ts";
import { testTelegram } from "../worker/speaker.ts";
import type { Item } from "../src/lib.ts";
const now = Date.parse("2026-12-24T08:00:00Z") / 1000, it = (id: number, placeName: string, title: string, valueLabel: string, category = "shopping") => ({ id, placeName, title, valueLabel, category, type: "deals", online: true, checkedAt: now, endAt: now + 40 * 86400, source: "curated" }) as unknown as Item;
const text = morning([it(1, "Dunelm", "Sale up to 50% off", "Up to 50% off sale", "home"), it(2, "Not On The High Street", "50% off sale", "Half price"), it(3, "New Look", "Up to 60% off clothing sale", "Up to 60% off", "fashion"), it(4, "Oddbox", "50% off your first box", "50% off", "food"), it(5, "Morrisons", "£20 off first online shop over £60 (code new20)", "£20 off", "supermarket")], "2026-12-24", "tg", now);
console.log(text.replace(/<\/?\w+>/g, ""));
assert.match(text, /Not On The High Street: ½ price sale</); assert.match(text, /Dunelm: Up to 50% off sale</); assert.ok(!/sale sale/i.test(text)); assert.match(text, /New Look: Up to 60% off<\/b>\nClothing sale/);
assert.match(text, /Your first box/); assert.match(text, /First online shop over £60\nCode <code>new20/);
assert.equal(rest("60% off your first box plus 20% off two months", "60% off 1st box"), "60% off your first box plus 20% off two months"); assert.equal(rest("Free coffee with any cake", "Free"), "Free coffee with any cake"); assert.equal(rest("3 for 2 mix and match", "3 for 2"), "Mix and match"); assert.equal(rest("£20 voucher when you buy a real tree", "£20 voucher"), "When you buy a real tree");
// "Cek sambungan" asks for our rights and posts nothing: a test message would reach every subscriber.
const asked: string[] = []; let may = true;
globalThis.fetch = (async (u: string) => { const m = String(u).split("/").pop()!; asked.push(m); return new Response(JSON.stringify({ ok: true, result: m === "getMe" ? { id: 7, username: "bot" } : { status: "administrator", can_post_messages: may } })); }) as never;
const q = { bind: () => q, first: async () => ({ v: JSON.stringify({ id: "@x", name: "X" }) }) }, env = { TELEGRAM_TOKEN: "t", DB: { prepare: () => q } } as never;
assert.equal(await testTelegram(env), true); may = false; assert.equal(await testTelegram(env), false); assert.ok(asked.length === 4 && asked.every(m => /^get/.test(m)), asked.join());
console.log("post words: all ok");
