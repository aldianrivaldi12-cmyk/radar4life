// node scripts/test-image-policy.ts: every place a card photo can come from must be allowed by the page's own policy (22 Dec 2026: venue photos were blocked for weeks and nobody saw it).
import { readFileSync } from "node:fs";
const csp = /img-src ([^;]+);/.exec(readFileSync(new URL("../public/_headers", import.meta.url), "utf8"))![1].split(" ");
const allowed = (h: string) => csp.some(x => x === `https://${h}` || (x.startsWith("https://*.") && h.endsWith(x.slice(9))));
let bad = 0; const ok = (n: string, v: boolean) => { if (!v) { bad++; console.log("WRONG", n); } };
for (const h of ["commons.wikimedia.org", "upload.wikimedia.org", "thumb.wikimedia.org", "s0.geograph.org.uk"]) ok(h, allowed(h));
ok("other sites stay closed", !allowed("www.brightonpier.co.uk"));
ok("venue photos go through our own address", /ogImageUrl: r\.og_image_url \? imgProxyPath\(/.test(readFileSync(new URL("../worker/index.ts", import.meta.url), "utf8")));
console.log(bad ? `${bad} wrong` : "image policy: all ok"); process.exit(bad ? 1 : 0);
