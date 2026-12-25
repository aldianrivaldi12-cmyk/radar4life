/*
  What people type is a thing ("makeup", "trainers"), what a shop writes is a sale ("Up to 50% off"). On 25 December 2026 ten of 25 everyday words found nothing,
  although Boots, Sephora and Schuh were on the list. A word here also finds the shops that sell the thing. Only shops that really do: read the list before adding a word.
*/
type Kin = { word: RegExp; shop: RegExp; /** words in the offer itself */ say?: RegExp; /** the department an offer names: "bathroom" at Homebase is no answer to "sofa" */ dept?: RegExp };
const CLOTHES = /\b(m&s|next|h&m|new look|river island|mango|boden|white stuff|seasalt|whistles|hobbs|superdry|cos|allsaints|crew clothing|tk maxx|oliver bonas|harrods|john lewis|suit direct|tm lewin|sweaty betty|frugi)\b/i;
export const KIN: Kin[] = [
  { word: /^(make-?up|cosmetics?|skin ?care|beauty|mascara|lipsticks?|foundation)$/, shop: /\b(boots|superdrug|sephora|space nk|cult beauty|lookfantastic|charlotte tilbury|escentual)\b/i, dept: /\b(make-?up|skin ?care|collagen|electrical beauty)\b/i },
  { word: /^(perfumes?|fragrances?|aftershaves?|scents?)$/, shop: /\b(boots|superdrug|sephora|space nk|escentual|molton brown|the body shop|lookfantastic|harrods)\b/i, dept: /\b(fragrance|candles?|perfume|reeds)\b/i },
  { word: /^(trainers?|sneakers?|shoes?|boots?|heels|sandals|wellies|slippers|footwear)$/, shop: /^(schuh|footasylum|dr\.? martens|office|nike|kurt geiger|dune|sports direct)$/i, say: /\b(trainers|clog|ugg|shoes)\b/i, dept: /\b(trainers|clogs?|ugg|shoes|boots)\b/i },
  { word: /^(coats?|jackets?|dress(es)?|jeans|jumpers?|knitwear|suits?|shirts?|clothing|outfits?|pyjamas|hats?|gloves|scar(f|ves)|socks|skirts?|tops?|t-shirts?|hoodies?)$/, shop: CLOTHES, dept: /\b(shirts?|fleeces?|knitwear|clothing|clothes|menswear|womenswear)\b/i },
  { word: /^(uniforms?)$/, shop: /\b(m&s|next)\b/i },
  { word: /^(sofas?|furniture|beds?|mattress(es)?|rugs?|curtains?|lamps?|homeware|bedding|cushions?)$/, shop: /\b(ikea|dunelm|habitat|wayfair|argos|loaf|sofa\.com|heal'?s|emma|julian charles|rockett st george|john lewis)\b/i, dept: /\b(furniture|sofas?|mattress|bedding|rugs?|storage)\b/i },
  { word: /^(laptops?|computers?|tablets?)$/, shop: /^(currys|argos|dell|hp|apple|samsung|logitech)$/i, dept: /\b(laptops?|applecare|creator studio)\b/i },
  { word: /^(tvs?|televisions?|soundbars?|speakers?)$/, shop: /^(currys|argos)$/i, dept: /\b(tvs?|television)\b/i },
  { word: /^(towels?|bedsheets?|sheets|duvets?|pillows?|bathroom)$/, shop: /\b(ikea|dunelm|m&s|next|julian charles|habitat|emma|victorian plumbing|homebase)\b/i, dept: /\b(bathroom|bedding)\b/i },
  { word: /^(kitchen|pans?|cookware|plates|crockery|cutlery|kettles?|toasters?)$/, shop: /\b(ikea|dunelm|le creuset|garden trading|robert dyas|argos|currys|habitat)\b/i, dept: /\b(kitchen|dining|cookware)\b/i },
  { word: /^(garden|plants?|bulbs|seeds)$/, shop: /\b(crocus|garden trading|homebase|robert dyas)\b/i },
  { word: /^(treadmills?|football goals?)$/, shop: /^$/, dept: /\b(treadmill|football flick|goal)\b/i },
  { word: /^(headphones?|earphones?|earbuds)$/, shop: /^(currys|argos|samsung)$/i, dept: /\b(headphones?|earphones?|earbuds)\b/i },
  { word: /^(hoovers?|vacuums?|fryers?|microwaves?|dishwashers?|fridges?|freezers?|dryers?|dehumidifiers?|heaters?|washing|ps[45])$/, shop: /^nobody$/, dept: /\b(vacuum|air ?fryer|microwave|dishwasher|fridge|freezer|tumble dryer|washing machine|dehumidifier|heater)\b/i }, // nobody on the list yet: the sales page has Currys, AO and Argos
  { word: /^(chocolates?|sweets)$/, shop: /^$/, say: /\b(ferrero|lindt|chocolates?|truffles)\b/i },
  { word: /^(consoles?|gaming|playstation|xbox|switch)$/, shop: /^(smyths toys|argos|currys)$/i },
  { word: /^(iphones?|phones?|mobiles?)$/, shop: /\b(currys|apple|samsung|three|vodafone|o2|ee|voxi|smarty|giffgaff)\b/i },
  { word: /^(toys?|lego|dolls?|puzzles?|presents?|gifts?)$/, shop: /^(the entertainer|smyths toys|argos|the works)$/i, say: /\b(toys?|puzzles?)\b/i, dept: /\b(toys?|puzzles?|nintendo)\b/i },
  { word: /^(watch(es)?|jewell?ery|rings?|necklaces?|earrings?)$/, shop: /\b(goldsmiths|beaverbrooks|abbott lyon)\b/i },
  { word: /^(wine|champagne|prosecco)$/, shop: /^$/, say: /\b(wine|champagne|prosecco)\b/i },
  { word: /^(beers?|lager|cider)$/, shop: /^$/, say: /\b(beer|lager|cider)\b/i },
  { word: /^(whisk(e)?y|spirits|bourbon)$/, shop: /^$/, say: /\b(whisk(e)?y|jack daniels|bourbon)\b/i },
];
/** Does this offer come from a shop that sells what was typed? */
export const kinMatch = (w: string, i: { title: string; placeName: string; category?: string }) => !["food", "bills", "services", "community"].includes(i.category ?? "") && !/restaurant|cafe/i.test(i.placeName) && KIN.some(k => k.word.test(w) && (!!k.say?.test(i.title) || !!k.dept?.test(i.title) || (i.category !== "supermarket" && !/\bstudents?\b/i.test(i.title) && k.shop.test(i.placeName) && !KIN.some(o => o.dept?.test(i.title)))));
