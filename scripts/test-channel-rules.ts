// Run: npx esbuild scripts/test-channel-rules.ts --bundle --platform=node --format=esm --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tcr.mjs && node /tmp/tcr.mjs
// The lock on the channel rules (owner, 23 December 2026). If this fails, somebody changed a rule: put it back, or ask the owner first.
import assert from "node:assert/strict";
import { CHANNEL_RULES } from "../src/channelRules";
import { ALL_DAY_POSTS } from "../src/dayPosts";
import { MOMENTS } from "../src/season";
assert.deepEqual({ ...CHANNEL_RULES }, { everySweepWithNews: true, chooseFrom: 420, sendFrom: 480, sendUntil: 1230, five: 5, perSweep: 3, newPostsPerDay: 5, specialDays: true, specialAt: 720, seenWithinDays: 4, telegram: "automatic", whatsapp: "ready, one tap" });
// Every day people plan for has a post, except a date that is not sure yet (the moon).
for (const m of MOMENTS) if (!/expected/.test(m.name)) assert.ok(ALL_DAY_POSTS.some(p => p.moment === m.id), `no post for ${m.name}`);
assert.equal(new Set(ALL_DAY_POSTS.map(p => p.key)).size, ALL_DAY_POSTS.length); assert.equal(new Set(ALL_DAY_POSTS.map(p => p.day)).size, ALL_DAY_POSTS.length, "never two special posts on one day");
for (const p of ALL_DAY_POSTS) { assert.ok(p.hook.length <= 48, p.hook); assert.ok(!/\bhurry|last chance|only \d+ left|don't miss/i.test([p.hook, ...p.lines].join(" ")), "no pressure"); assert.ok(p.to.startsWith("/")); }
console.log("channel rules: locked and whole,", ALL_DAY_POSTS.length, "special days"); for (const p of ALL_DAY_POSTS) console.log("  ", p.day, p.emoji, p.hook);
