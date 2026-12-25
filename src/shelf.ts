/*
  Which shelf an offer stands on, judged by the offer itself. (25 December 2026, owner: "are we smart enough at putting things in categories?")
  An offer that a machine finds takes over the shelf of the page it was found on: "30% off" of Molton Brown stood among the freebies, because the first thing on
  that page was a free sample. HMV's records and Spotify stood under tickets, the London Eye among the free museums. Every item passes here on its way out
  (`dto` in worker/index.ts), so nothing in the database has to change.
*/
export type Shelved = { category: string; type?: string; title?: string; valueLabel?: string; placeName?: string; online?: boolean | number; source?: string };

/** Restaurants, cafes and pubs. */
export const EATERY = /\b(mcdonald.?s|starbucks|kfc|wagamama|yo! sushi|shake shack|pizza ?express|pret a manger|ask italian|tgi fridays?|wahaca|las iguanas|banana tree|zizzi|gordon ramsay|turtle bay|morrisons cafe|premier inn|sizzling|hungry horse|ikea restaurant|harvester|bella italia|asda cafe|tesco cafe|sainsbury.?s cafe|beefeater|brewers fayre|toby carvery|greggs|costa coffee|caff. nero|nando.?s|burger king|prezzo|frankie (and|&) benny.?s|giraffe|bill.?s|c[oô]te|gail.?s|krispy kreme|dunkin|honest burgers|domino.?s)\b/i;
const MEDIA = /\b(vinyl|cds?|dvds?|blu-?rays?|4k ultra hd|now music|audiobooks?|e-?books?)\b/i, STREAM = /^(spotify|apple music|amazon prime|netflix|disney\+?|audible|now tv)/i;
const CARE = /\b(molton brown|body shop|lookfantastic|space nk|sephora|boots|superdrug|escentual|cult beauty|charlotte tilbury|the perfume shop|the fragrance shop|lush|rituals)\b/i;
const TRIP = /\b(short breaks?|summer breaks?|holidays?|city breaks?|london to (paris|amsterdam|brussels|lille|rotterdam))\b/i;
/** Free for whoever walks in: a museum, not a ticket for some. */
const OPEN_DOOR = /\bfree (entry|admission|display|exhibition)\b/i;
const KID = /\b(kids?|child(ren)?|famil(y|ies)|bab(y|ies)|toddlers?|teens?)\b/i;

export function shelf(i: Shelved): string {
  const c = (i.category ?? "").toLowerCase(), t = `${i.title ?? ""} ${i.valueLabel ?? ""}`, shop = i.placeName ?? "";
  if (c === "freebies" && !/\bfree\b/i.test(t)) return CARE.test(shop) ? "beauty" : "shopping";
  if (c === "entertainment" && (STREAM.test(shop) || (i.online && MEDIA.test(t)))) return "shopping";
  // A place with a price, or free for some only, is a ticket. The free museums stay places to visit.
  if (c === "entertainment" && i.source === "curated" && !OPEN_DOOR.test(t)) return "tickets";
  if (c === "family" && EATERY.test(shop) && !KID.test(t)) return "food";
  if (c === "shopping" && /^frugi/i.test(shop)) return "fashion";
  if (c === "travel" && TRIP.test(t)) return "tickets";
  return c;
}

const WORDS = /\b(kids?|child(ren)?|famil(y|ies)|familiy|fam|bab(y|ies)|napp(y|ies)|toddlers?|tots|juniors?|parents?|mums?|dads?|teen(s|agers?)?|youth (club|training|sports?|football|rugby|volleyball|fitness|session|service|project)|young people|after[- ]school|pre[- ]?school|school[- ]age|soft play|bouncy castle|play (and|&) +bounce|adventure bounce|buggies|little eagles|(premier league|pl) kicks)\b/i;
const NOT_THEIRS = /\b(volunteer(ing|s)?|fundrais\w*|parent company)\b/i;
const KID_SHOP = /^(frugi|the entertainer|smyths|lego\b|jojo maman|storynory)/i;
/** The oldest age an offer speaks of when it is for the young: "Under-30s" is not a children's offer, "Gym 11-13 Yrs" is. */
export function forChildren(i: Shelved): boolean {
  const t = `${i.title ?? ""} ${i.valueLabel ?? ""}`;
  if (NOT_THEIRS.test(t)) return false;
  if (WORDS.test(t) || KID_SHOP.test(i.placeName ?? "")) return true;
  // "Under-5s go free", "U16 Girls". Up to 21 the children are in it too (free buses in Scotland, opera for under 21s); from 25 it is a young adults' ticket.
  for (const m of t.matchAll(/\b(?:under[- ]?|u)(\d{1,2})(?:s|\b)/gi)) if (Number(m[1]) <= 22) return true;
  // "Gym 14-15 Yrs", "11-15y", "Tennis Go 4-7"
  for (const m of t.matchAll(/\b(\d{1,2}) ?(?:-|–|to) ?(\d{1,2}) ?(?:y(?:ea)?rs?|y)\b/gi)) if (Number(m[2]) <= 17) return true;
  if (/^tennis go \d/i.test(t)) return true;
  return (i.category ?? "") === "family" && shelf(i) === "family";
}
