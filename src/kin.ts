/*
  What people type is a thing ("makeup", "trainers"), what a shop writes is a sale ("Up to 50% off"). On 25 December 2026 ten of 25 everyday words found nothing,
  although Boots, Sephora and Schuh were on the list. A word here also finds the shops that sell the thing. Only shops that really do: read the list before adding a word.
*/
type Kin = { word: RegExp; shop: RegExp; /** words in the offer itself */ say?: RegExp };
const CLOTHES = /\b(m&s|next|h&m|new look|river island|mango|boden|white stuff|seasalt|whistles|hobbs|superdry|cos|allsaints|crew clothing|tk maxx|oliver bonas|harrods|john lewis|suit direct|tm lewin|sweaty betty|frugi)\b/i;
export const KIN: Kin[] = [
  { word: /^(make-?up|cosmetics?|skin ?care|beauty|mascara|lipsticks?|foundation)$/, shop: /\b(boots|superdrug|sephora|space nk|cult beauty|lookfantastic|charlotte tilbury|escentual)\b/i },
  { word: /^(perfumes?|fragrances?|aftershaves?|scents?)$/, shop: /\b(boots|superdrug|sephora|space nk|escentual|molton brown|the body shop|lookfantastic|harrods)\b/i },
  { word: /^(trainers?|sneakers?|shoes?|boots?|heels|sandals)$/, shop: /^(schuh|footasylum|dr\.? martens|office|nike|kurt geiger|dune|sports direct)$/i, say: /\b(trainers|clog|ugg|shoes)\b/i },
  { word: /^(coats?|jackets?|dress(es)?|jeans|jumpers?|knitwear|suits?|shirts?|clothing|outfits?|pyjamas)$/, shop: CLOTHES },
  { word: /^(uniforms?)$/, shop: /\b(m&s|next)\b/i },
  { word: /^(sofas?|furniture|beds?|mattress(es)?|rugs?|curtains?|lamps?|homeware|bedding|cushions?)$/, shop: /\b(ikea|dunelm|habitat|wayfair|argos|loaf|sofa\.com|heal'?s|emma|julian charles|rockett st george|john lewis)\b/i },
  { word: /^(laptops?|computers?|tablets?|headphones?)$/, shop: /^(currys|argos|dell|hp|apple|samsung|logitech)$/i },
  { word: /^(consoles?|gaming|playstation|xbox)$/, shop: /^(smyths toys|argos|currys)$/i },
  { word: /^(iphones?|phones?|mobiles?)$/, shop: /\b(currys|apple|samsung|three|vodafone|o2|ee|voxi|smarty|giffgaff)\b/i },
  { word: /^(toys?|lego|dolls?|puzzles?|presents?|gifts?)$/, shop: /^(the entertainer|smyths toys|argos|the works)$/i, say: /\b(toys?|puzzles?)\b/i },
  { word: /^(watch(es)?|jewell?ery|rings?|necklaces?|earrings?)$/, shop: /\b(goldsmiths|beaverbrooks|abbott lyon)\b/i },
  { word: /^(wine|champagne|beer|gin|whisky)$/, shop: /^$/, say: /\b(wine|champagne|prosecco|beer|gin|whisk(e)?y|jack daniels)\b/i },
];
/** Does this offer come from a shop that sells what was typed? */
export const kinMatch = (w: string, i: { title: string; placeName: string; category?: string }) => !["food", "bills", "services", "community"].includes(i.category ?? "") && !/restaurant|cafe/i.test(i.placeName) && KIN.some(k => k.word.test(w) && (k.shop.test(i.placeName) || !!k.say?.test(i.title)));
