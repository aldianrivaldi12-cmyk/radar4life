import { Baby, CalendarDays, GraduationCap, Fuel, Gift, Plane, Receipt, ShoppingBasket, Shirt, Ticket, Users } from "lucide-react";

// The areas Radar4Life covers. "to" says where a tap goes: the nearby radar, or the online list for things you do on a website.
export const TOPICS = [
  { key: "family", tone: "sun", label: "Free for families", blurb: "Free days out, kids eat free, baby and toddler offers", Icon: Baby, to: "/kids" },
  { key: "community", tone: "violet", label: "Community events", blurb: "Markets, festivals, library and council events", Icon: Users, to: "/radar?cat=community&type=events" },
  { key: "freebies", tone: "rose", label: "Free stuff and samples", blurb: "Free samples, giveaways and things neighbours give away", Icon: Gift, to: "/radar?cat=freebies" },
  { key: "supermarket", tone: "amber", label: "Supermarket and yellow stickers", blurb: "Reduced food and weekly supermarket deals", Icon: ShoppingBasket, to: "/radar?cat=supermarket" },
  { key: "fuel", tone: "coral", label: "Fuel", blurb: "Cheaper petrol and diesel near you", Icon: Fuel, to: "/fuel" },
  { key: "students", tone: "violet", label: "Students and under 25s", blurb: "Student discounts and youth prices. Proof of study or age needed", Icon: GraduationCap, to: "/online?cat=students" },
  { key: "bills", tone: "sky", label: "Bills and subscriptions", blurb: "Energy, broadband, mobile and insurance offers", Icon: Receipt, to: "/online?cat=bills" },
  { key: "travel", tone: "mint", label: "Travel", blurb: "Trains, buses, flights and days out", Icon: Plane, to: "/online?cat=travel" },
  { key: "fashion", tone: "sand", label: "Shopping and fashion", blurb: "Sales, codes and clearance from UK shops", Icon: Shirt, to: "/online?cat=fashion" },
  { key: "tickets", tone: "teal", label: "Tickets and events", blurb: "Gigs, shows, sport and attractions", Icon: Ticket, to: "/radar?cat=tickets" },
  { key: "entertainment", tone: "lilac", label: "Things to do", blurb: "Cinema, attractions and nights out", Icon: CalendarDays, to: "/radar?cat=entertainment" },
] as const;

// Each category borrows one of the topic colours so offers on the radar match the Explore tiles.
export const CAT_TONE: Record<string, string> = {
  places: "lilac", sessions: "violet", food: "amber", shops: "sand", tickets: "teal", money: "sky",
  family: "sun", community: "violet", freebies: "rose", supermarket: "amber", fuel: "coral", bills: "sky", tech: "sky",
  travel: "mint", fashion: "sand", shopping: "sand", home: "sand", services: "teal", entertainment: "lilac", beauty: "rose",
};

// Photos from Unsplash for four tiles (free licence, credited on the Explore page).
const U = (id: string) => `/photos/${id}.jpg`;
export const PHOTOS: Record<string, string> = {
  places: U("1758592376385-d5296e694beb"),
  sessions: U("1552912470-ee2e96439539"),
  food: U("1583258292688-d0213dc5a3a8"),
  shops: U("1441984904996-e0b6ba687e04"),
  tickets: U("1470229722913-7c0e2dbbafd3"),
  money: U("1624258391922-0b3056c471e7"),
  family: U("1759678595341-fb3d4412c55b"),
  community: U("1552912470-ee2e96439539"),
  travel: U("1635388244110-d43e1c8ff208"),
  supermarket: U("1583258292688-d0213dc5a3a8"),
  fuel: U("1695561324569-5e47c76dc0a3"),
  bills: U("1624258391922-0b3056c471e7"),
  fashion: U("1441984904996-e0b6ba687e04"),
  freebies: U("1549465220-1a8b9238cd48"),
  entertainment: U("1536440136628-849c177e76a1"),
  students: U("1771325650489-a41d05192c18"),
};

// One colour per category on the cards: [soft background, text, accent]. Chosen apart from each other so a list can be read by colour.
export const CAT_COLOR: Record<string, [string, string, string]> = {
  places: ["#ede0fb", "#55269a", "#a855f7"], sessions: ["#e3dcff", "#4326a0", "#7c3aed"], shops: ["#e7e5ff", "#3b2fa0", "#6366f1"], money: ["#d9e8ff", "#1b3f7a", "#2563eb"],
  food: ["#fff1d6", "#8a4b00", "#f5a524"], supermarket: ["#ffe3d1", "#8f3a0a", "#f97316"], shopping: ["#e7e5ff", "#3b2fa0", "#6366f1"],
  fashion: ["#fde0ef", "#8f1456", "#ec4899"], beauty: ["#fbe3f6", "#7a1a73", "#d946ef"], home: ["#efe6d8", "#5c4320", "#a8844f"],
  tech: ["#dbeafe", "#1e4a99", "#3b82f6"], travel: ["#d6f5ef", "#0b5d4d", "#14b8a6"], entertainment: ["#ede0fb", "#55269a", "#a855f7"],
  tickets: ["#d4f1fb", "#0b5870", "#06b6d4"], family: ["#fff3b8", "#7a5a00", "#eab308"], fuel: ["#ffd9d4", "#9a2a1a", "#ef4444"],
  services: ["#dfe7ee", "#33475b", "#64748b"], bills: ["#d9e8ff", "#1b3f7a", "#2563eb"], community: ["#e3dcff", "#4326a0", "#7c3aed"],
  freebies: ["#ffdce6", "#9a1a45", "#f43f5e"],
};

// Illustrative stand-ins (Unsplash, free licence) for places with no real photo yet. Cards always label them as illustrations.
const UF = (id: string) => `/photos/${id}.jpg`;
export const KIND_PHOTOS: Record<string, string> = {
  "Book swap": UF("1768720407469-fc2beb0390d5"),
  "Community fridge": UF("1761300463257-7a6b70d43c27"),
  "Museum": UF("1758592376385-d5296e694beb"),
  "Gallery": UF("1771840118242-b9d0c90bc54d"),
  "Volunteering": UF("1758599668429-121d54188b9c"),
};

// Several photos per category, so a list of cards does not repeat one picture. The pick is steady for each offer (by its id).
const POOL_IDS: Record<string, string[]> = {
  family: ["1759678595341-fb3d4412c55b", "1561049527-9743861dce35", "1755003842792-9d2b7ad08862", "1561745084-d3f8a7b32629"],
  community: ["1764173039117-e1ef87b26ec4", "1764173038859-11b5bcf26d0f", "1758599668429-121d54188b9c"],
  freebies: ["1549465220-1a8b9238cd48", "1512909006721-3d6018887383", "1513201099705-a9746e1e201f", "1608755728617-aefab37d2edd"],
  supermarket: ["1583258292688-d0213dc5a3a8", "1542838132-92c53300491e", "1516594798947-e65505dbb29d", "1607349913338-fca6f7fc42d0"],
  fuel: ["1695561324569-5e47c76dc0a3", "1644246905181-c3753e9a82bd", "1709536240401-58dff8e8d597", "1635627026254-b652e62d1d07"],
  travel: ["1635388244110-d43e1c8ff208", "1684934899514-772e03714de5", "1692342380430-6fa4010758bb", "1682011210841-f3d567675501"],
  fashion: ["1441984904996-e0b6ba687e04", "1771153607881-7b1a0d54b396", "1692750200600-3ae9b8dab4a3"],
  tickets: ["1470229722913-7c0e2dbbafd3", "1459749411175-04bf5292ceea", "1533174072545-7a4b6ad7a6c3"],
  entertainment: ["1536440136628-849c177e76a1", "1459749411175-04bf5292ceea", "1533174072545-7a4b6ad7a6c3"],
  home: ["1554995207-c18c203602cb", "1641232458416-feace752b346", "1550581190-9c1c48d21d6c"],
  bills: ["1624258391922-0b3056c471e7", "1709880945165-d2208c6ad2ec", "1485988412941-77a35537dae4", "1588058365815-c96ac30ee30f"],
};
POOL_IDS.food = POOL_IDS.supermarket; POOL_IDS.shopping = POOL_IDS.fashion; POOL_IDS.tech = POOL_IDS.bills; POOL_IDS.services = POOL_IDS.bills;
// Offers whose name says what they are get a photo of that thing; everything else falls back to the category pool.
const WORDS: [RegExp, string][] = [
  [/pizza/i, "1513104890138-7c749659a591"], [/cocktail/i, "1623408859815-22534357b3db"],
  [/coffee|cafe|café|gail|pret\b|costa|starbucks|flour pot|bakery/i, "1635902981695-4bb5b00f5713"],
  [/puppy|\bdogs?\b|cat food|felix|pet\b|treats/i, "1714068691210-073dc52c6c1d"],
  [/laptop|macbook|ipad|lenovo|computer|apple creator/i, "1496181133206-80ce9b88a853"],
  [/furniture|bookcase|sofa|billy|flooring|blind|bed\b|mattress/i, "1687180498602-5a1046defaa4"],
  [/trainer|shoe|clog|birkenstock|adidas|nike|sneaker|boots? /i, "1460353581641-37baddab0fa2"],
  [/theatre|theater|dome|musical/i, "1610890690846-5149750c8634"], [/wine|prosecco|beer|ale\b/i, "1562601579-599dec564e06"],
  [/coach|flixbus|megabus|\bbus\b/i, "1786545638116-1e78f52d1783"], [/golf/i, "1564607890610-2172bf275043"],
  [/cinema|odeon|vue\b|cineworld|film/i, "1608170825938-a8ea0305d46c"], [/toy|christmas|santa|advent/i, "1511731357620-952d10f3234c"],
  [/makeup|cosmetic|beauty|perfume|skincare|lipstick/i, "1522335789203-aabd1fc54bc9"], [/headphone|earbuds|speaker|audio ?book/i, "1505740420928-5e560c06d30e"],
  [/fabric|swatch|textile|curtain/i, "1624516268152-1e48624026ed"],
  [/train|rail|railcard/i, "1684934899514-772e03714de5"], [/petrol|diesel|fuel/i, "1644246905181-c3753e9a82bd"],
  [/concert|gig|festival/i, "1459749411175-04bf5292ceea"],
];
export const isNamed = (kind: string, name: string) => !!KIND_PHOTOS[kind] || WORDS.some(([re]) => re.test(name));
export function stockFor(kind: string, category: string, id: number, name = ""): string | undefined {
  if (KIND_PHOTOS[kind]) return KIND_PHOTOS[kind];
  for (const [re, pid] of WORDS) if (re.test(name)) return U(pid);
  const pool = POOL_IDS[category];
  return pool ? U(pool[Math.abs(id) % pool.length]) : PHOTOS[category];
}
// What kind of place or offer this is, so people can judge it for themselves (like the category line on a map).
export function kindOf(i: { title: string; valueLabel: string; online: boolean; source: string; category: string }): string {
  const t = `${i.title} ${i.valueLabel}`, v = i.valueLabel;
  if (i.online) return "Online";
  if (/^free books$/i.test(v)) return "Book swap";
  if (/^free food$/i.test(v)) return "Community fridge";
  if (/^free items$/i.test(v)) return /free ?shop/i.test(i.title) ? "Free shop" : "Give box";
  if (/^free to use$/i.test(v)) return "Library";
  if (/book/i.test(t)) return "Book swap";
  if (/fridge|free food|food (share|bank)/i.test(t)) return "Community fridge";
  if (/museum/i.test(t)) return "Museum";
  if (/galler/i.test(t)) return "Gallery";
  if (i.source === "goodgym") return "Volunteering";
  return i.category[0].toUpperCase() + i.category.slice(1);
}
// Colour by kind of place first (so a list of nearby places reads by colour), then by category: [soft bg, text, accent].
export const KIND_COLOR: Record<string, [string, string, string]> = {
  "Book swap": ["#ffe9c7", "#7a4300", "#f59e0b"],
  "Community fridge": ["#d7f5dc", "#0d5a25", "#22c55e"],
  "Museum": ["#e6dcff", "#432a9a", "#7c3aed"],
  "Gallery": ["#ffd9ec", "#8a1250", "#ec4899"],
  "Library": ["#dbe8ff", "#1b3f7a", "#3b82f6"],
  "Give box": ["#ffe0d1", "#8a3410", "#f97316"],
  "Free shop": ["#fff0b8", "#6e5200", "#eab308"],
  "Volunteering": ["#d1f2f0", "#0a5a58", "#0ea5a4"],
  "Online": ["#dbeafe", "#1e4a99", "#3b82f6"],
};
export const colorFor = (kind: string, category: string) => KIND_COLOR[kind] ?? CAT_COLOR[category] ?? CAT_COLOR.services;

// Two or three telling words from an offer's name, to look up a matching free photo ("Winter coats, last sizes" gives "winter coats").
const STOP = new Set("the and for with off any all your you our from per free get save buy one two three first last sizes size selected more over under only code student students new now deal deals sale clearance offer offers price prices half full day days week month year years from plus including book books pack set mix match entry ticket tickets kids adult adults family people up to of in on at by or a an is are was be as it its this that these those 2027 2026".split(" "));
export function photoQuery(title: string): string {
  const w = title.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z ]/g, " ").split(/\s+/).filter(x => x.length > 2 && !STOP.has(x));
  return w.slice(0, 2).join(" ");
}

// What an offer is really about, as a short photo search (checked before the keyword photos, so "Christmas Starter and Main" at a pizza restaurant shows pizza, not Santa).
const SEM: [RegExp, string][] = [
  [/pizzaexpress|pizza express|pizza/i, "pizza restaurant"], [/zizzi|bella italia|ask italian|prezzo|carluccio|italian/i, "italian restaurant dining"],
  [/honest burger|burger/i, "burger restaurant"], [/las iguanas|cocktail/i, "cocktail bar"],
  [/gail|bakery|flour pot|pret\b|costa|cafe|café|coffee/i, "bakery cafe coffee"],
  [/restaurant|menu|dine in|dining|lunch|dinner|brunch|kids eat free|food and drink|set menu/i, "restaurant dining table"],
  [/waitrose|m&s|marks|iceland|tesco|sainsbury|aldi|lidl|co-op|supermarket|meal deal|foodhall/i, "supermarket aisle"],
  [/superdrug|nails|beauty/i, "nail polish beauty products"], [/sea ?life|aquarium/i, "aquarium fish tank"],
  [/palace pier|\bpier\b/i, "seaside pier amusement"], [/i360|observation/i, "observation tower view"],
  [/swim|lane swim/i, "swimming pool lanes"], [/badminton/i, "badminton court"], [/pickleball/i, "pickleball court"], [/rugby/i, "rugby players"],
  [/quintet|brass|orchestra|chamber|concert|gig\b|live music|saturday sessions/i, "orchestra concert hall"],
  [/gym|circuits|fitness/i, "gym weights fitness"], [/carol|choir|church/i, "church choir candles"], [/record fair|vinyl/i, "vinyl records"],
  [/sports direct|trainers/i, "running shoes"], [/dome|theatre|musical/i, "theatre stage red seats"],
  [/gallery|exhibition|art centre|fine art|whitewall|art in the/i, "art gallery"], [/museum|heritage centre/i, "museum exhibition"],
  [/mince pies|christmas fair|crafts?/i, "christmas market crafts"],
];
const CITY = new Set("brighton hove london lewes worthing shoreham eastbourne crawley woking winchester sevenoaks otford".split(" "));
// The photo search for a card: [what it is, the place's own name (for its real photo)], or none when nothing says what it is.
const KIND_Q: Record<string, string> = { "Book swap": "little free library books", Museum: "museum exhibition", Gallery: "art gallery", Library: "library bookshelves", "Community fridge": "community fridge food sharing", "Give box": "donation box charity", "Free shop": "charity shop clothes", Volunteering: "volunteers community garden" };
const ONLINE_Q: Record<string, string> = { supermarket: "supermarket shopping trolley", food: "fast food meal", fashion: "fashion clothing store", shopping: "shopping bags retail", tech: "laptop technology", home: "home interior living room", travel: "travel airport holiday", tickets: "tickets event crowd", bills: "household bills calculator", beauty: "beauty cosmetics makeup", entertainment: "entertainment movie night", freebies: "gift box present", family: "family fun", community: "community people", services: "customer service" };
// The thing being sold ("Birkenstock Blair clog, save 40%" gives "clog"): the last plain word of the offer's first part.
const TANGIBLE = /^(clogs?|boots?|treadmill|goal|wine|trainers?|shoes?|bookcase|sofa|laptops?|tv|headphones|jacket|coats?|dress|bed|mattress|toys?|bikes?|tent|watch|camera|printer|chocolate|coffee|tea|cheese|pizza|cake|beer|gin|whisky|perfume|vacuum|kettle|oven|fridge|chair|table|lamp|rug|towels?|duvet|pillows?)$/i;
const productWord = (title: string): string => {
  const head = title.split(/,| save | off | from | for |£|\d+%/i)[0];
  title = head.split(/\s+/).filter(x => !/^[A-Z0-9]{4,}$/.test(x)).join(" "); // drop voucher codes such as GIFTWELL
  const w = title.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(x => x.length > 3 && !STOP.has(x) && !/^(multibuy|clearance|saver|menu|meal|buy|extra|online|instore|store|rrp|only|more)$/.test(x));
  const last = w[w.length - 1] ?? "";
  return TANGIBLE.test(last) ? last : "";
};
// Brand or issuer to a picture of what they do (checked before generic words, so "Eurostar" never gets a random keyword).
const BRAND_Q: [RegExp, string][] = [
  [/waitrose|iceland|asda|tesco|sainsbury|lidl|aldi|morrisons|co-?op\b|m&s|marks/i, "supermarket aisle"],
  [/eurostar|lner|scotrail|railcard|national rail|avanti|gwr|trainline|northern rail/i, "railway station train"],
  [/flixbus|megabus|national express|coachcard|tfl\b|\bbus\b/i, "coach bus motorway"],
  [/royal albert hall|atg|theatre|odeon|picturehouse|cineworld|\bvue\b/i, "theatre stage red seats"],
  [/alton towers|legoland|blackpool|pleasure beach|theme park/i, "theme park rollercoaster"],
  [/gov\.uk|tv licens|council tax|dwp|hmrc|warm home|pension credit|help to save/i, "household bills calculator"],
  [/librivox|gutenberg|storynory|standard ebooks|digitalbook|audiobook/i, "ebook reader books"],
  [/spotify|apple music|deezer/i, "headphones music"],
  [/\bapple\b|samsung|\bdell\b|\bhp\b|logitech|currys|lenovo|laptop/i, "laptop technology"],
  [/\bo2\b|giffgaff|virgin media|vodafone|\bee\b|\bthree\b|\bsim\b|broadband/i, "smartphone mobile"],
  [/starbucks|pret\b|costa|gail/i, "bakery cafe coffee"],
  [/domino|pizza/i, "pizza restaurant"], [/kfc|mcdonald|burger king|subway|deliveroo|just eat|uber eats|nando/i, "fast food meal"],
  [/superdrug|health & beauty|tena\b/i, "nail polish beauty products"],
  [/puregym|\bgym\b|decathlon/i, "gym weights fitness"],
  [/national trust|english heritage|historic/i, "country house garden"],
  [/amazon|prime|parcel|royal mail/i, "parcel delivery boxes"],
  [/too good to go|surprise bag/i, "bakery bread bag"], [/freegle|freecycle/i, "recycling reuse items"],
  [/felix|purina|burns|pets? at home|dog|cat food/i, "dog cat pet food"], [/blinds/i, "window blinds"], [/loaf|sofa|furniture|ikea|b&m|dunelm/i, "home interior living room"],
  [/\bnext\b(?! (week|month|year|day|to|door))|tk maxx|schuh|uniqlo|primark|h&m|clearance/i, "fashion clothing store"], [/hmv|vinyl/i, "vinyl records"],
  [/waterstones|books?\b|paperback/i, "bookshop shelves"],
];
// What the offer itself is about, read from its name (checked first, so "British whole turkey" shows a roast dinner, not a supermarket aisle).
const TOPIC: [RegExp, string][] = [
  [/tv licen[cs]e/i, "television living room"], [/household energy payment/i, "light bulb electricity"], [/free items from your local|freegle/i, "neighbours sharing community"],
  [/first box plus|trial box|recipe kits?/i, "cooking pan vegetables"], [/standard cards|personalised cards|2card30|moonpig/i, "greeting cards birthday"],
  [/welcome20/i, "vitamins supplements"], [/candle/i, "candles burning cosy"], [/second day tickets?/i, "theme park family"], [/two together/i, "couple train travel"],
  [/winter fuel|pension credit/i, "elderly couple winter home"], [/warm home discount/i, "radiator warm"], [/cold weather payment/i, "snow frost winter street"],
  [/council tax/i, "house keys home"], [/help to save/i, "piggy bank coins"], [/household energy payment/i, "light bulb electricity"],
  [/crisis and resilience/i, "warm blanket tea winter"], [/clubcard/i, "supermarket loyalty card shopping"],
  [/kids meals?|children'?s meals?/i, "family restaurant meal"], [/\bindian|\bcurry|\bgymkhana/i, "indian curry meal"], [/\bitalian|\bpasta/i, "italian pasta meal"],
  [/\bstir fry/i, "stir fry wok"], [/\btacos?\b/i, "tacos mexican food"], [/dine in for|gastropub/i, "dinner for two table"], [/\btakeaway/i, "takeaway food box"],
  [/\bchocolate|ferrero|lindt|truffle|\bpouch/i, "chocolate gift box"], [/pampers|\bnappy|\bnappies|\bbaby/i, "baby nappies"], [/car check|\bmot\b|\bgarage|\btyres?\b/i, "car garage mechanic"],
  [/collagen|face mask|\bskincare|\bmediheal/i, "face mask skincare"], [/gift box|gift set/i, "gift box present"], [/\bcoats?\b|\bjackets?\b/i, "winter coat fashion"],
  [/\bturkey/i, "roast turkey dinner"], [/pigs in blankets|\bsausage/i, "sausages roast dinner"], [/cauliflower|\bveg(etable)?s?\b|\bsprouts|\bcarrots|\bpotato/i, "fresh vegetables"],
  [/\bwhisk(e)?y|\bgin\b|\bvodka|\brum\b/i, "whisky glass bar"], [/\blager|\bbeer|\bale\b|\bcider/i, "beer glasses pub"], [/\bwine|\bprosecco|\bchampagne/i, "wine glasses"],
  [/meal deal|\bsandwich|\blunch/i, "sandwich lunch"], [/party food|buffet|nibbles/i, "party food buffet"], [/surplus food|olio|too good to go|food waste/i, "food sharing basket"],
  [/hellofresh|meal kit|recipe box|\bbox\b.*(first|next)/i, "meal kit ingredients box"], [/kids eat free|children eat/i, "family restaurant meal"],
  [/water (bill|tariff)|waterhelp|clean-water|water help|help to pay/i, "tap water glass"], [/\benergy|\bgas\b|\belectric|\bheating|warm home/i, "radiator heating home"],
  [/\bbroadband|\bfibre|\bwi-?fi/i, "internet router cable"], [/\bsim\b/i, "mobile phone sim card"], [/mobile data|airtime|unlimited mobile/i, "person using smartphone"],
  [/eurostar|youth fares/i, "high speed train"], [/railcard|rail fares|train fares/i, "railway station train"],
  [/\bboots?\b|dr\.? martens|\bshoes|\btrainers|kurt geiger|\bdune\b/i, "boots shoes"], [/home accessories|heal'?s|furniture|bedding|cushion/i, "home decor interior"],
  [/gift card|voucher/i, "gift box present"], [/\bcinema|\bfilm|\bmovie/i, "cinema popcorn"],
  [/\bcoffee|\blatte|\bcafe/i, "coffee cup"], [/\bpizza/i, "pizza"], [/\bburger/i, "burger"], [/\bcake|\bdessert|\bpudding/i, "cake dessert"],
];
// The big shared searches, split into a few looks so that forty cards do not all draw from the same twenty photos.
const POOL: Record<string, string[]> = {
  "supermarket aisle": ["supermarket aisle", "grocery shopping basket", "fresh produce market", "bread bakery shelf", "shopping trolley groceries", "food shopping bags"],
  "household bills calculator": ["household bills calculator", "bank card payment", "piggy bank savings", "budget notebook coins", "kitchen table paperwork"],
  "fashion clothing store": ["fashion clothing store", "clothes rail shop", "winter coat fashion", "wool sweater"],
  "smartphone mobile": ["smartphone mobile", "phone screen hand", "internet router cable", "laptop home internet"],
  "railway station train": ["railway station train", "railway journey window", "commuter train", "railway tickets"],
  "fast food meal": ["fast food meal", "takeaway food box", "burger fries", "street food"],
  "shopping bags retail": ["shopping bags retail", "high street shops", "shop window sale", "gift shopping christmas"],
  "beauty cosmetics makeup": ["beauty cosmetics makeup", "skincare cream", "perfume bottles", "hair salon"],
  "home interior living room": ["home interior living room", "sofa cushions", "bedroom bedding", "kitchen interior"],
};
// Cards that share a search take turns, so two of them never show the same photo (in one visit each gets the next number for that search).
const SHOP_USED = new Map<string, number>();
const SEQ = new Map<string, Map<number, number>>();
const turn = (q: string, id: number): number => { let m = SEQ.get(q); if (!m) SEQ.set(q, (m = new Map())); let n = m.get(id); if (n === undefined) m.set(id, (n = m.size)); return n; };
// The shop's own front, from Wikimedia Commons (free licence, credit shown on the card). Chosen by eye so the brand's sign is visible.
const SHOP_FILE: [RegExp, string][] = [
  [/^tesco/i, "Tesco Burscough store.JPG"], [/^morrisons/i, "Morrisons, Kilmarnock.jpg"], [/^waitrose/i, "Waitrose store, High Street, Marlborough - geograph.org.uk - 5444713.jpg"],
  [/^sainsbury/i, "Sainsbury's store at Alphinton - geograph.org.uk - 2468897.jpg"], [/^co-?op/i, "Co-op food store, Kent (27709014811).jpg"],
  [/^iceland/i, "Iceland, 161-163 Commercial Street, Newport, May 2020.jpg"], [/^cineworld/i, "Cineworld in Didcot - geograph.org.uk - 5022102.jpg"],
  [/^aldi/i, "Aldi store, Berwick - geograph.org.uk - 3322529.jpg"], [/^lidl/i, "Lidl Store, Blackpole, Worcester - geograph.org.uk - 4991619.jpg"],
  [/^m&s|^marks/i, "Marks & Spencer store, Newborough - geograph.org.uk - 3752866.jpg"], [/^paultons/i, "Raven's Entrance - Paultons Park.jpg"],
  [/^holland/i, "Holland ^ Barrett, 92 High Street Barnstaple - geograph.org.uk - 7750867.jpg"], [/^pizza hut/i, "Pizza Hut - geograph.org.uk - 6265972.jpg"],
  [/^pets at home/i, "Pets at Home, Park Road Retail Park, Pontefract (4th September 2020).jpg"], [/^card factory/i, "Card Factory shop, Northumberland Street, Newcastle upon Tyne - geograph.org.uk - 6513619.jpg"],
  [/^ikea/i, "The IKEA Store Croft Road Coventry - geograph.org.uk - 2805604.jpg"], [/^next$/i, "Next Store Canterbury England UK 2004 LTT.jpg"],
  [/^superdrug/i, "Superdrug Store - geograph.org.uk - 2533159.jpg"], [/^pret/i, "Veggie Pret Oxford.jpg"], [/^eurostar/i, "Eurostar at St Pancras railway station.jpg"],
  [/^english heritage/i, "Stonehenge, Condado de Wiltshire, Inglaterra, 2014-08-12, DD 08.JPG"], [/^alton towers/i, "Spinball Whizzer (Alton Towers) 06.jpg"],
  [/^blackpool pleasure/i, "Pleasure Beach, Blackpool - Panorama.jpg"], [/^dunelm/i, "Reading , Dunelm Store - geograph.org.uk - 5058872.jpg"],
  [/^national express/i, "National Express coach at the Queensgate bus station, Peterborough - geograph.org.uk - 5842837.jpg"],
  [/^legoland/i, "Entrance to Legoland Windsor.jpg"], [/^megabus/i, "Megabus coach 54023 (PX07 EAA), 15 September 2011.jpg"],
];
export function photoAsk(i: { id: number; title: string; placeName?: string | null; category: string; online?: boolean }, kind = ""): { q: string; b: string; n: number; f?: string } | undefined {
  const name = `${i.title} ${i.placeName ?? ""}`;
  const q0 = KIND_Q[kind] ?? (i.online ? TOPIC.find(([re]) => re.test(i.title))?.[1] : undefined) ?? BRAND_Q.find(([re]) => re.test(`${i.placeName ?? ""} ${i.title}`))?.[1] ?? SEM.find(([re]) => re.test(name))?.[1] ?? (i.online ? productWord(i.title) || ONLINE_Q[i.category] || "" : i.category === "food" ? "restaurant dining table" : ONLINE_Q[i.category] ?? "");
  const alt = POOL[q0]; const q = alt ? alt[Math.abs(i.id) % alt.length] : q0;
  const chain = ["food", "supermarket", "tickets", "fashion", "beauty", "home"].includes(i.category);
  // The place's own photo is only asked for when its name carries a town ("Palace Pier Brighton"), so a shop in another town is never shown.
  const w = (i.placeName ?? "").toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean).filter((x, k, a) => a.indexOf(x) === k);
  const b = chain && w.some(x => CITY.has(x)) ? w.slice(0, 3).join(" ") : "";
  // The shop front goes to one card per shop (the first one shown); the others show what they are about.
  const shop = i.online ? SHOP_FILE.find(([re]) => re.test((i.placeName ?? "").trim()))?.[1] : undefined;
  const f = shop && (SHOP_USED.get(shop) ?? i.id) === i.id ? (SHOP_USED.set(shop, i.id), shop) : undefined;
  return f || q || b.length >= 3 ? { q, b, n: turn(q || b, i.id), f } : undefined;
}
