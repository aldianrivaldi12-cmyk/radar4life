/*
  The aisles of the shops. (25 December 2026, 19:19, owner: "yes, and I want the best of it")
  "Shops & deals" held 124 offers in one heap: who wanted a coat walked past pans and laptops. The offer itself decides, by its own words first and the shop second.
  A sale of a whole department store stands in every aisle it really has, and only there. What fits nowhere goes to "Pets & more", never into a wrong aisle.
*/
import { cat6Of, resolveLegacyCat, type CatLike } from "./categories";

export type Aisle = "fashion" | "home" | "beauty" | "tech" | "gifts" | "more";
export const AISLES: readonly { id: Aisle; label: string }[] = [
  { id: "fashion", label: "Fashion" }, { id: "home", label: "Home & garden" }, { id: "beauty", label: "Beauty & health" }, { id: "tech", label: "Tech" }, { id: "gifts", label: "Gifts & toys" }, { id: "more", label: "Pets & more" },
];
export const isAisle = (v: string): v is Aisle => AISLES.some(a => a.id === v);
/** Where an old ?cat= address moved to, or null when it stays. On Online "fashion", "home", "beauty" and "tech" are aisles again: sending them on opened "Shops & deals" for everybody who came by link (seen live 26 December 2026). */
export const movedCat = (path: string, raw: string) => { if (path === "/online" && isAisle(raw)) return null; const r = resolveLegacyCat(raw); return r.redirected ? r : null; };

/** The thing an offer names. It beats the shop: "15% off any indoor furniture" is home, whoever sells it. */
const THING: readonly [RegExp, Aisle[]][] = [
  [/\b(pupp(y|ies)|dogs?|cats?|kittens?|litter|pets?|felix)\b/i, ["more"]],
  [/\b(treadmill|football (flick|goal)|dumbbells?|bikes?|car (check|parts?|wash)|tents?)\b/i, ["more"]],
  [/\bchristmas trees?\b/i, ["home"]],
  [/\b(clothes|clothing|fashion) (and|&) home(ware)?\b/i, ["fashion", "home"]],
  [/\bgift sets?\b/i, ["beauty", "gifts"]],
  [/\b(toys?|puzzles?|games|lego|paperbacks?|books?|e-?books?|audiobooks?|audio stories|vinyl|cds?|dvds?|blu-?rays?|4k ultra hd|now music|mugs?|(standard|greeting|birthday) cards)\b/i, ["gifts"]],
  [/\b(nintendo|playstation|xbox)\b/i, ["tech", "gifts"]],
  [/\b(watch(es)?|jewell?ery|necklaces?|earrings)\b/i, ["fashion", "gifts"]],
  [/\b(laptops?|tablets?|tvs?|headphones?|camera|lens(es)?|phones?|applecare)\b/i, ["tech"]],
  [/\b(shirts?|fleeces?|knitwear|clothes|clothing|menswear|womenswear|men's sale|women's sale|boots|clogs?|trainers|shoes|coats?|jackets?|dress(es)?)\b/i, ["fashion"]],
  [/\b(electrical beauty|make-?up|skin ?care|fragrances?|perfumes?|collagen|health|wellness|vitamins?)\b/i, ["beauty"]],
  [/\b(candles?|reeds|diffusers?)\b/i, ["home", "gifts"]],
  [/\b(furniture|sofas?|rugs?|bedding|mattress(es)?|kitchen|dining|cookware|bathroom|blinds?|fabric|flooring|homeware|home accessories|storage|curtains?)\b/i, ["home"]],
];
/** What a shop sells, for a sale that names no thing. Read the shop before adding it. */
const SHOP: readonly [RegExp, Aisle[]][] = [
  [/^(m&s|next|tk maxx|john lewis|harrods|selfridges|debenhams|very|la redoute)$/i, ["fashion", "home"]],
  [/^(goldsmiths|beaverbrooks|abbott lyon|ernest jones|h\.? ?samuel|pandora)$/i, ["fashion", "gifts"]],
  [/^oliver bonas$/i, ["fashion", "home", "gifts"]],
  [/^(marks electrical|ao)$/i, ["home", "tech"]],
  [/^(molton brown|boots|superdrug|the body shop|sephora( uk)?|space nk|cult beauty|lookfantastic|escentual|charlotte tilbury|holland & barrett|tena|gloup)$/i, ["beauty"]],
  [/^(the entertainer|smyths( toys)?|the works|waterstones|hmv|card factory|moonpig|papier|not on the high street|snapfish|hamleys|librivox|project gutenberg|standard ebooks|digitalbook|storynory)$/i, ["gifts"]],
  [/^(mountain warehouse|sports direct|frugi)$/i, ["fashion"]],
  [/^(spotify|apple music|logitech|hp|dell|apple|samsung|canon|currys)$/i, ["tech"]],
  [/^(pets at home|burns|decathlon|halfords|ryman|bannerbuzz|ebay( uk)?)$/i, ["more"]],
];
const OWN: Record<string, Aisle[]> = { fashion: ["fashion"], home: ["home"], beauty: ["beauty"], tech: ["tech"] };

/** The aisles an offer stands in; none for a meal, a ticket or a bill. */
export function aislesOf(i: CatLike): Aisle[] {
  if (cat6Of(i) !== "shops") return [];
  const t = (i.title ?? "").replace(/[’]/g, "'"), shop = (i.placeName ?? "").split(",")[0].trim();
  // The shop's own name inside the title is no thing: "Sale at Boots" sells no boots.
  const said = shop ? t.split(shop).join(" ") : t;
  if (/\b(installation|recycling)\b/i.test(said)) return ["home"]; // a washing machine brought in, no gadget
  const thing = THING.find(([re]) => re.test(said)); if (thing) return thing[1];
  return SHOP.find(([re]) => re.test(shop))?.[1] ?? OWN[i.category] ?? ["more"];
}
