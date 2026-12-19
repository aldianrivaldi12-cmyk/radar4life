// Run: npx esbuild scripts/test-feedmix.ts --bundle --platform=node --format=esm --outfile=/tmp/test-feedmix.mjs --log-level=warning && node /tmp/test-feedmix.mjs
import { MONEY_SLOTS, mixMoney } from "../worker/feedMix.ts";
let fails = 0, n = 0;
const eq = (a: unknown, b: unknown, m: string) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { fails++; console.log("FAIL", m, "got", JSON.stringify(a), "want", JSON.stringify(b)); } };
const mk = (id: string) => ({ id, category: id.startsWith("m") ? "money" : "food" });
const ids = (l: { id: string }[]) => l.map(p => p.id);

// the Brighton shape: 40 local posts first, Money help only after them
const local = Array.from({ length: 40 }, (_, i) => mk("f" + i));
const money = Array.from({ length: 6 }, (_, i) => mk("m" + i));
const out = mixMoney([...local, ...money]);
eq(MONEY_SLOTS.join(","), "2,8,15", "slots");
eq(out.length, 46, "nothing lost or added");
eq(ids(out).indexOf("m0"), 2, "first Money help is the 3rd post");
eq(ids(out).indexOf("m1"), 8, "second is the 9th post");
eq(ids(out).indexOf("m2"), 15, "third is the 16th post");
eq(ids(out).slice(-3), ["m3", "m4", "m5"], "the other Money help posts keep their place at the end");
eq(ids(out).filter(i => i.startsWith("f")).join(), local.map(p => p.id).join(), "local posts keep their order");
eq(new Set(ids(out)).size, 46, "no duplicates");
// already early: still lands on the slots
const early = mixMoney([mk("m0"), mk("f0"), mk("f1"), mk("f2"), mk("f3"), mk("m1"), ...local.slice(4)]);
eq(ids(early).indexOf("m0"), 2, "an early one is moved to its slot too");
// short lists and no Money help
eq(ids(mixMoney([mk("f0"), mk("m0")])), ["f0", "m0"], "short list: clamped to the end");
eq(ids(mixMoney([mk("f0"), mk("f1")])), ["f0", "f1"], "no Money help: unchanged");
eq(mixMoney([]).length, 0, "empty");
const src = [...local, ...money]; mixMoney(src); eq(src.length, 46, "input is not modified");
console.log(fails ? `${fails} of ${n} FAILED` : `all ${n} passed`);
process.exit(fails ? 1 : 0);
