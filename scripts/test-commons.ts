// Run: npx esbuild scripts/test-commons.ts --bundle --platform=node --format=esm --outfile=/tmp/t-cm.mjs --log-level=error && node /tmp/t-cm.mjs
import assert from "node:assert/strict";
import { licenceRank, licenceUrl, pickCommons, type CommonsPage } from "../worker/commons.ts";

let n = 0;
const t = (name: string, f: () => void) => { f(); n++; console.log("ok  " + name); };
const pg = (title: string, over: Record<string, unknown> = {}, lic = "CC BY-SA 4.0", artist = "<a href=\"//x\">Jane Doe</a>"): CommonsPage => ({
  title, imageinfo: [{
    descriptionurl: "https://commons.wikimedia.org/wiki/" + encodeURIComponent(title).replace(/%3A/, ":"), width: 3000, height: 2000, mime: "image/jpeg",
    extmetadata: { LicenseShortName: { value: lic }, Artist: { value: artist } }, ...over }] });

t("licence ranks", () => { assert.equal(licenceRank("CC0"), 0); assert.equal(licenceRank("Public domain"), 0); assert.equal(licenceRank("CC BY 4.0"), 1); assert.equal(licenceRank("CC BY-SA 2.0"), 1); assert.equal(licenceRank("CC BY-NC 4.0"), 9); assert.equal(licenceRank("CC BY-SA 4.0 and GFDL"), 9); assert.equal(licenceRank(""), 9); });
t("licence links", () => { assert.equal(licenceUrl("CC BY-SA 4.0"), "https://creativecommons.org/licenses/by-sa/4.0/"); assert.equal(licenceUrl("CC BY 3.0"), "https://creativecommons.org/licenses/by/3.0/"); assert.equal(licenceUrl("Public domain"), null); });
t("photo whose title holds the name is picked with credit and licence", () => {
  const p = pickCommons("Royal Pavilion", [pg("File:Royal Pavilion, Brighton 2019.jpg")]);
  assert.equal(p?.credit, "Jane Doe"); assert.equal(p?.licence, "CC BY-SA 4.0"); assert.match(p!.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
});
t("a place that is a museum needs a photo that names a museum", () => {
  assert.equal(pickCommons("Midhurst Museum", [pg("File:Midhurst library in snow.jpg")]), null);
  assert.equal(pickCommons("Gosport Museum", [pg("File:Gosport High Street.jpg")]), null);
  assert.equal(pickCommons("Hassocks Library", [pg("File:Keymer Road, Hassocks.jpg")]), null);
  assert.equal(pickCommons("Shipwreck Museum", [pg("File:Shipwreck Museum - geograph.org.uk - 6015971.jpg")])?.licence, "CC BY-SA 4.0");
});
t("a title missing one name word is skipped", () => assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Crescent Brighton.jpg")]), null));
t("generic-only place names never match", () => assert.equal(pickCommons("Public Library", [pg("File:Public Library Hove.jpg")]), null));
t("non-free licence is skipped", () => assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Pavilion.jpg", {}, "CC BY-NC 4.0")]), null));
t("png, portrait and small files are skipped", () => {
  assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Pavilion.jpg", { mime: "image/png" })]), null);
  assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Pavilion.jpg", { width: 1000, height: 3000 })]), null);
  assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Pavilion.jpg", { width: 500, height: 400 })]), null);
});
t("plans, maps, logos and aerial shots are skipped", () => { for (const w of ["map", "logo", "plan", "aerial", "poster"]) assert.equal(pickCommons("Royal Pavilion", [pg(`File:Royal Pavilion ${w}.jpg`)]), null); });
t("image link is built on our allowed Commons host", () => assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Pavilion, Brighton.jpg")])?.img, "https://commons.wikimedia.org/wiki/Special:FilePath/Royal_Pavilion%2C_Brighton.jpg?width=640"));
t("odd hosts and odd file names are skipped", () => {
  assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Pavilion/../x.jpg")]), null);
  assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Pavilion.jpg", { descriptionurl: "https://evil.example/wiki/File:x.jpg" })]), null);
});
t("public domain beats CC BY-SA when both match", () => {
  const p = pickCommons("Royal Pavilion", [pg("File:Royal Pavilion A.jpg"), pg("File:Royal Pavilion B.jpg", {}, "Public domain")]);
  assert.equal(p?.licence, "Public domain");
});
t("html in the artist field is stripped, empty falls back", () => {
  assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Pavilion.jpg", {}, "CC0", "<b>A &amp; B</b>")])?.credit, "A & B");
  assert.equal(pickCommons("Royal Pavilion", [pg("File:Royal Pavilion.jpg", {}, "CC0", " ")])?.credit, "Wikimedia Commons user");
});
console.log(n + " passed");
