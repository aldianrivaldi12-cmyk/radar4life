// Run: npx esbuild scripts/test-geograph.ts --bundle --platform=node --format=esm --outfile=/tmp/t-geo.mjs --log-level=error && node /tmp/t-geo.mjs
import assert from "node:assert/strict";
import { nameWords, pickPhoto, type GeoPhoto } from "../worker/geograph.ts";

let n = 0;
const t = (name: string, f: () => void) => { f(); n++; console.log("ok  " + name); };
const ph = (title: string, id = 1, over: Partial<GeoPhoto> = {}): GeoPhoto => ({
  title, link: `https://www.geograph.org.uk/photo/${id}`, author: "Mike Alexander",
  thumb: `https://s0.geograph.org.uk/photos/20/05/${id}_a40b51c3_120x120.jpg`, licence: "http://creativecommons.org/licenses/by-sa/2.0/", ...over });

t("generic names have no distinctive words", () => { assert.deepEqual(nameWords("Public Library"), []); assert.deepEqual(nameWords("The Park"), []); });
t("distinctive words are kept", () => assert.deepEqual(nameWords("Whitehawk Library and Community Hub"), ["whitehawk"]));
t("accents and apostrophes are folded", () => assert.deepEqual(nameWords("St Ann's Well Gardens"), ["anns", "well"]));
t("photo whose title holds the name is picked", () => {
  const p = pickPhoto("Royal Pavilion", [ph("TQ3104 : Pavilion Parade", 2), ph("TQ3104 : Royal Pavilion Brighton, in Snow", 3)]);
  assert.equal(p?.page, "https://www.geograph.org.uk/photo/3");
  assert.equal(p?.img, "https://s0.geograph.org.uk/photos/20/05/3_a40b51c3.jpg");
  assert.equal(p?.credit, "Mike Alexander");
});
t("a photo missing one name word is skipped", () => assert.equal(pickPhoto("Royal Pavilion", [ph("TQ3104 : Royal Crescent", 4)]), null));
t("the grid reference prefix does not count as the title", () => assert.equal(pickPhoto("TQ3104 Library", [ph("TQ3104 : Some Street", 5)]), null));
t("generic-only place names never match", () => assert.equal(pickPhoto("Public Library", [ph("TQ3104 : Public Library", 6)]), null));
t("non-CC BY-SA licences are skipped", () => assert.equal(pickPhoto("Royal Pavilion", [ph("Royal Pavilion", 7, { licence: "http://creativecommons.org/licenses/by-nc/2.0/" })]), null));
t("odd links and thumbs are skipped", () => {
  assert.equal(pickPhoto("Royal Pavilion", [ph("Royal Pavilion", 8, { link: "https://evil.example/photo/8" })]), null);
  assert.equal(pickPhoto("Royal Pavilion", [ph("Royal Pavilion", 9, { thumb: "https://evil.example/x_120x120.jpg" })]), null);
});
t("empty author is skipped", () => assert.equal(pickPhoto("Royal Pavilion", [ph("Royal Pavilion", 10, { author: " " })]), null));
t("a library needs a photo that names a library", () => {
  assert.equal(pickPhoto("Whitehawk Library", [ph("TQ3304 : Whitehawk Primary school", 11)]), null);
  assert.equal(pickPhoto("Shoreham Library", [ph("TQ2105 : St Mary de Haura, New Shoreham, Sussex", 12)]), null);
  assert.equal(pickPhoto("Coldean Library", [ph("TQ3308 : Coldean Library, Beatty Avenue, Coldean", 13)])?.page, "https://www.geograph.org.uk/photo/13");
});
t("a place name with no kind word keeps the old rule", () => assert.equal(pickPhoto("Waitrose Western Road", [ph("TQ2904 : Waitrose, Western Road", 14)])?.page, "https://www.geograph.org.uk/photo/14"));
console.log(n + " passed");
