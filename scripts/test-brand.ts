// Run: npx esbuild scripts/test-brand.ts --bundle --platform=node --format=esm --outfile=/tmp/t-brand.mjs --log-level=error && node /tmp/t-brand.mjs
import assert from "node:assert/strict";
import { pickTouchIcon, brandDomain } from "../worker/brand.ts";
let n = 0;
const t = (name: string, f: () => void) => { f(); n++; console.log("ok  " + name); };
t("largest touch icon wins", () => assert.equal(pickTouchIcon('<link rel="apple-touch-icon" sizes="120x120" href="/a.png"><link rel="apple-touch-icon" sizes="180x180" href="/b.png">', "https://shop.co.uk/"), "https://shop.co.uk/b.png"));
t("no size means 180", () => assert.equal(pickTouchIcon('<link rel="apple-touch-icon-precomposed" href="https://cdn.shop.co.uk/i.png">', "https://shop.co.uk/"), "https://cdn.shop.co.uk/i.png"));
t("http and tiny icons are ignored", () => { assert.equal(pickTouchIcon('<link rel="apple-touch-icon" href="http://shop.co.uk/i.png">', "https://shop.co.uk/"), null); assert.equal(pickTouchIcon('<link rel="apple-touch-icon" sizes="32x32" href="/s.png">', "https://shop.co.uk/"), null); });
t("plain favicons are not touch icons", () => assert.equal(pickTouchIcon('<link rel="icon" href="/f.ico">', "https://shop.co.uk/"), null));
t("domain from offer page", () => assert.equal(brandDomain("https://www.boots.com/offers"), "boots.com"));
t("website wins over source url", () => assert.equal(brandDomain("https://x.org.uk/a", "https://www.tesco.com/"), "tesco.com"));
t("map data pages give no brand", () => assert.equal(brandDomain("https://www.openstreetmap.org/node/1"), null));
t("garbage gives no brand", () => { assert.equal(brandDomain("not a url"), null); assert.equal(brandDomain(null), null); });
console.log(n + " passed");
