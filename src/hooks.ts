import type { Item } from "./lib";

// The opening line and the picture sign of a post, the way good channels write: a short hook, one emoji, no shouting.
// A line may tease, but it may never promise more than every offer it can stand above really gives: no figures, no "free" unless the rule itself asks for it.
type Hook = [RegExp, string, string[]];
const HOOKS: Hook[] = [
  [/\bkids?\b.*\b(eat|meal)|\beat free\b/i, "🍽️", ["Kids hungry again?", "Feeding the little ones?", "Nobody cooks tonight"]],
  [/\b(christmas|festive) veg(etables)?\b/i, "🥕", ["Christmas veg for pennies", "Roast veg, small change", "Sprouts for spare change"]],
  [/\b(fruit and veg|vegetables?)\b/i, "🥕", ["Fridge looking empty?", "Good stuff, straight from the ground"]],
  [/\bparty food\b/i, "🥳", ["Having people over?", "The snack table, sorted", "Hosting this year?"]],
  [/\b(chocolates?|truffles?|lindt|ferrero)\b/i, "🍫", ["One for the tin", "For after dinner (or before)", "Hide it from the kids"]],
  [/\b(christmas tree)\b/i, "🎄", ["Still no tree?", "The tree that pays you back a bit"]],
  [/\b(puppy|kitten|litter|dogs?|cats?|pets?|felix|treats)\b/i, "🐾", ["For the one with four legs", "Somebody's tail is wagging"]],
  [/\b(samples?|swatches)\b/i, "✂️", ["Try before you buy", "See it at home first"]],
  [/\b(theme park|alton|thorpe|chessington|legoland|paultons|drayton|rides?|rollercoaster)\b/i, "🎢", ["Hold on tight", "Who's sitting next to you?", "Scream if you like a bargain"]],
  [/\b(candles?|diffusers?|fragrance|perfume)\b/i, "🕯️", ["Something smells good", "The house could smell like this", "Lights low, candle on"]],
  [/\b(cinemas?|films?|movies?|odeon|vue|cineworld|showcase)\b/i, "🍿", ["Film night?", "Big screen, small spend", "Popcorn at the ready"]],
  [/\b(first box|recipe box|meal kit|gousto|hellofresh|mindful chef)\b/i, "📦", ["No idea what's for dinner?", "Dinner turns up at the door", "Cook something new this week"]],
  [/\b(coffee|latte|espresso|pret)\b/i, "☕", ["Caffeine, but cheaper", "First coffee of the day?", "One for the coffee people"]],
  [/\b(pizzas?|burgers?|curry|chicken|pasta|breakfast|carvery|dine|meals?|mains?)\b/i, "🍕", ["Eating out this week?", "Save the washing up", "Table for two?"]],
  [/\b(trains?|rail|coach|flights?|hotel|holiday|break|stay|airport)\b/i, "🧳", ["Going somewhere?", "Time to get away", "Pack light, pay less"]],
  [/\b(zoo|safari|aquarium|sea life|farm|wildlife)\b/i, "🦁", ["A day with the animals", "The kids will ask to go twice", "Wild plans?"]],
  [/\b(museum|gallery|castle|garden|abbey|palace|heritage|exhibition)\b/i, "🏰", ["A proper day out", "Rainy day plan", "Somewhere new this week"]],
  [/\b(sofas?|beds?|mattress|furniture|curtains?|cushions?|rugs?|lamps?|homeware|bathroom|kitchen|dunelm|ikea|homebase|habitat|wayfair)\b/i, "🛋️", ["That corner of the living room?", "The house deserves a treat", "Finally fix that room"]],
  [/\b(toys?|lego|games?|smyths|entertainer)\b/i, "🧸", ["Still one present short?", "Toy cupboard getting empty?", "For small people (and big ones)"]],
  [/\b(personalised|gifts?|presents?|high street|moonpig|funky pigeon|cards?)\b/i, "🎁", ["Birthday coming up?", "Be the one with the good presents", "One for the present drawer"]],
  [/\b(skin|make-?up|beauty|serum|hair|bath|shower|molton|boots|superdrug|space nk|sephora|lookfantastic|charlotte tilbury)\b/i, "🧴", ["Bathroom shelf looking bare?", "A small treat for you", "Self-care, for less"]],
  [/\b(vitamins?|protein|gym|fitness|holland)\b/i, "💪", ["Feel good for less", "Feel-good shopping", "One for the gym bag"]],
  [/\b(shoes?|walking boots|trainers|sandals)\b/i, "👟", ["Feet first", "Your old pair had a good run", "Step this way"]],
  [/\b(headphones?|laptops?|phones?|tv|tech|console|currys|gadgets?)\b/i, "🎧", ["Time for a tech upgrade?", "The gadget you kept looking at", "Plug in"]],
  [/\b(books?|audiobooks?|kindle|waterstones|magazines?)\b/i, "📚", ["Next read?", "Curl up with this", "Your bookshelf called"]],
  [/\b(photos?|prints?|photobook)\b/i, "📸", ["Get them off your phone", "Your year on paper", "Pictures deserve a wall"]],
  [/\b(flowers?|bouquets?|plants?|bloom)\b/i, "💐", ["Make somebody's day", "Say it with flowers", "For no reason at all"]],
  [/\b(shop over|groceries|grocery|supermarket|morrisons|ocado|asda|tesco|sainsbury|waitrose|iceland)\b/i, "🛒", ["Big shop coming up?", "The weekly shop, but lighter", "Trolley at the ready"]],
  [/\b(seasalt|boden|whistles|allsaints|bonas|fashion|clothes|clothing|dresses|coats?|knitwear|jeans|asos|zara|joules|white stuff|fatface|h&m|new look|superdry|tk maxx|mountain warehouse|next|sports direct|m&s)\b/i, "🧥", ["Wardrobe need a lift?", "The coat you walked past twice", "Something new to wear"]],
  // Only when nothing has to be bought, shared or paid for first.
  [/^free (?!.*\b(when|with|plus|spend|delivery|guest|members?|postage)\b)/i, "🎉", ["Zero pounds. Really.", "Costs you nothing", "Free is a good price"]],
];
const ELSE = ["✨", "🛍️", "💷", "🏷️", "🎯", "🔎", "🙌"], ELSE_LINES = ["Worth a look", "This one stood out today", "We stopped scrolling for this"];
const pick = <T,>(list: T[], i: Item, day: string) => { let h = i.id; for (const c of day) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return list[h % list.length]; };
export function hook(i: Item, day: string): { emoji: string; line: string } {
  // The offer's own words decide first, the shop's name only when the offer names nothing.
  const h = HOOKS.find(([re]) => re.test(i.title)) ?? HOOKS.find(([re]) => re.test(i.placeName));
  return h ? { emoji: h[1], line: pick(h[2], i, day) } : { emoji: ELSE[0], line: pick(ELSE_LINES, i, day) };
}
/** One sign per offer and never the same twice, so followers can answer with the sign of their favourite. */
export function signs(items: Item[], day: string): string[] {
  const used = new Set<string>();
  return items.map(i => { const e = [hook(i, day).emoji, ...ELSE].find(x => !used.has(x)) ?? "✨"; used.add(e); return e; });
}
const OPENERS = [(d: string) => `Your ${d} five are in`, (d: string) => `Five good reasons to open this on a ${d}`, (d: string) => `${d}? Sorted for less`, () => "Five finds, zero scrolling", () => "Tea on, deals open", () => "We checked, you save", () => "Today's lucky five"];
const ASKS = ["Which one is yours? React with its emoji 👇", "Pick a favourite: tap and hold, then react with its emoji", "Using one of these? React with its emoji"];
const SHARES = ["Know someone who'd want this? Pass it on 💚", "Forward it to the friend who never pays full price 😏", "❤️ if you'd use this one"];
const dayNo = (day: string) => Math.floor(Date.parse(day + "T12:00:00Z") / 86400000);
export const opener = (day: string, n: number) => { const d = new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", timeZone: "Europe/London" }), o = OPENERS[dayNo(day) % OPENERS.length](d); return n === 5 ? o : `${n} finds for your ${d}`; };
export const ask = (day: string) => ASKS[dayNo(day) % ASKS.length];
export const share = (i: Item, day: string) => pick(SHARES, i, day);
