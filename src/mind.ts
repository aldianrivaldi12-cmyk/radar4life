/*
  What somebody means. (25 December 2026, owner: "make our website smarter from every side")
  Until today the search looked for every word that was typed: 38 of 70 everyday questions found nothing, "gift for dad under £10", "musuem free" and "where can kids
  eat free tonight" among them. Here a sentence becomes a wish: the small words fall away, a slip of the finger is put right (and said), and a wish such as "date night"
  knows what fits it. All on the phone, nothing is sent anywhere, no guessing machine: every wish below is written down and can be read.
  A wish without an answer says so. Never let a wish fit things that only look like it.
*/
import type { Item } from "./lib";
import { CITIES } from "./cities";
import { EATERY, forChildren } from "./shelf";
import { KIN } from "./kin";

export type Door = { to: string; text: string };
export type Wish = { id: string; label: string; say: RegExp; fits?: (i: Item) => boolean; door?: Door; /** no offer answers this, only the page behind the door */ page?: true; /** let go of first when nothing fits */ soft?: boolean; /** of all that fits, what comes nearest to the word itself */ first?: RegExp };
const T = (i: Item) => `${i.title} ${i.valueLabel}`, all = (i: Item) => `${i.title} ${i.placeName} ${i.valueLabel}`;
/** Food for animals is no meal for a person. */
export const PETFOOD = /\b(pupp(y|ies)|dog|cat|kitten|felix|adventuros|burns)\b/i;
const SWAP = /book ?(swap|exchange|share)|(little|free) (free )?library\b|book ?stop|book box|free books|give box|community fridge/i;
const SCREEN = /\b(cinemas?|films?|movies?|odeon|vue|cineworld|showcase|everyman|curzon|picturehouse|reel|imax)\b/i, STAGE = /\b(theatres?|musicals?|opera|ballet|dance|panto|shakespeare|west end|atg|coliseum|sadler.?s|barbican|stage)\b/i;
const out = (i: Item) => (i.category === "tickets" || i.category === "entertainment" || i.category === "places") && i.source !== "openactive" && !SWAP.test(all(i)) && !/\b(volunteer|members?hip|unlimited)\b/i.test(i.title);

export const WISHES: readonly Wish[] = [
  { id: "kidsfree", label: "Kids eat free or cheap", say: /\b(kids?|child(ren)?)('?s)? (can |to )?(eat(s|ing)?|meals?|menu)( out)?( for)?( free| £1| cheap)?\b|\bfree (kids?|child(ren)?)('?s)? meals?\b/, fits: i => forChildren(i) && ["family", "food"].includes(i.category) && /\b(eat|meals?|main|breakfast|menu)\b/i.test(i.title), door: { to: "/kids", text: "Where kids eat free, day by day" } },
  { id: "foodbank", label: "Food help", say: /\b(food ?banks?|food parcels?|community (fridge|pantry)|no money for food)\b/, fits: i => /food bank|community fridge|pantry|surplus food|unsold food|free food/i.test(all(i)) && !/volunteer|crew|foodbank –/i.test(i.title) && !PETFOOD.test(all(i)), door: { to: "/map?layer=foodbanks", text: "Food banks on the map" } },
  { id: "health", label: "NHS costs", say: /\b(free )?((nhs )?(dental|dentists?|eye tests?|opticians?|glasses vouchers?|prescriptions?)( care| treatment| check-?ups?| costs?)?|flu (jab|vaccine))\b/, page: true, door: { to: "/free-help?for=health", text: "Who gets free prescriptions, eye tests and dental care" } },
  { id: "school", label: "Help for families", say: /\b(free )?(school (meals?|lunch(es)?|transport)|child ?care|nursery hours|healthy start)\b|\bfree school uniforms?\b|\buniform grants?\b/, page: true, door: { to: "/free-help", text: "Official help for families" } },
  { id: "owing", label: "Debt and rent", say: /\b(debt (advice|help|charity|problems?)|in debt|money advice|(help )?(with |pay(ing)? )?(my |the )?rent( help| arrears)?|evict(ed|ion))\b/, page: true, door: { to: "/free-help?for=money", text: "Free debt advice and help with rent" } },
  { id: "warm", label: "Indoors and free", say: /\b(warm (spaces?|places?|spots?|hubs?|banks?|rooms?)|somewhere warm|(keep|stay|get) warm)\b/, fits: i => !i.online && i.source !== "openactive" && !SWAP.test(all(i)) && (i.type === "free" || /^free/i.test(i.valueLabel)) && /\b(museums?|galler(y|ies)|librar(y|ies)|community (centre|cafe|lunch)|warm)\b/i.test(all(i)) },
  { id: "tots", label: "Babies and toddlers", say: /\b(baby|babies|toddlers?|tots|mum and baby|parents? and (baby|toddlers?)|pre-?school(ers?)?) (groups?|class(es)?|sensory|sessions?|clubs?|activities|yoga|swim(ming)?|gym)\b|\bstay and play\b/, fits: i => !i.online && /\b(baby|babies|toddlers?|tots|parents? (&|and)|under[- ]?5s|pre-?school|stay (&|and) play|rhyme ?time|story ?time|soft play)\b/i.test(i.title) },
  { id: "event", label: "Events", say: /\bevents?\b/, fits: i => !i.online && !SWAP.test(all(i)) && (i.source === "openactive" || i.type === "events" || i.category === "tickets") },
  { id: "petrol", label: "Petrol", say: /\b(petrol|diesel|unleaded|fuel(?! payment))( prices?| stations?)?\b/, page: true, door: { to: "/fuel", text: "Pump prices near you" } },
  { id: "toilet", label: "Toilets", say: /\b(public )?(toilets?|loos?|baby change)\b/, page: true, door: { to: "/map?layer=toilets", text: "Public toilets on the map" } },
  { id: "dogwalk", label: "Dog friendly", say: /\bdog[- ](friendly|walks?|parks?)\b/, page: true, door: { to: "/map?layer=dogs", text: "Dog friendly places on the map" } },
  { id: "water", label: "Water bill", say: /\bwater (bills?|rates|charges)\b/, fits: i => i.category === "bills" && /\bwater\b/i.test(all(i)), door: { to: "/savings", text: "Check what your home can claim" } },
  { id: "energy", label: "Energy bill", say: /\b(warm home( discount)?|winter fuel( payment)?|cold weather( payment)?|(energy|gas|electric(ity)?|heating|power)( bills?| costs?| debt)?)\b(?! drink)/, fits: i => i.category === "bills" && /energy|electric|warm home|winter fuel|cold weather|heating|british gas|octopus|e\.on|scottishpower|ovo/i.test(all(i)), door: { to: "/savings", text: "Check what your home can claim" } },
  { id: "broadband", label: "Broadband", say: /\b(broadband|internet|home wi-?fi)\b/, fits: i => i.category === "bills" && /broadband|fibre/i.test(all(i)), door: { to: "/social-tariffs", text: "Cheaper broadband and phone, side by side" } },
  { id: "phone", label: "Phone plan", say: /\b((phone|mobile)( (contract|plan|deal|tariff|bill|offer)s?)|sims?( only| cards?)?|airtime)\b/, fits: i => i.category === "bills" && /\bsim\b|airtime|mobile data|essential plan|for now: £|\bsmarty\b|\bvoxi\b|unlimited (mobile|calls)/i.test(all(i)), door: { to: "/social-tariffs", text: "Cheaper broadband and phone, side by side" } },
  { id: "benefits", label: "On benefits", say: /\b(on )?(universal credit|pension credit|pip|jsa|esa|job ?seekers?|income support|(on )?benefits|low income)\b/, soft: true, fits: i => /universal credit|pension credit|benefits|income support|low income/i.test(all(i)) || (i.category === "bills" && /social tariff|essentials|basics|fair fibre|debt|council|cold weather|warm home|helpu|waterhelp|hardship/i.test(all(i))), first: /credit|warm home|council/i, door: { to: "/savings", text: "Check what your home can claim" } },
  { id: "council", label: "Council tax", say: /\bcouncil tax\b/, fits: i => i.category === "bills" && /council/i.test(all(i)), door: { to: "/savings", text: "Check what your home can claim" } },
  { id: "bills", label: "Help with bills", say: /\b(bills?|debts?|grants?)\b/, fits: i => i.category === "bills" && !/student/i.test(i.title), door: { to: "/savings", text: "Check what your home can claim" } },
  { id: "date", label: "Date night", say: /\b(date (night|ideas?)|romantic( (night|dinner|meal|evening))?)\b/, fits: i => !forChildren(i) && i.category !== "travel" && (SCREEN.test(all(i)) || STAGE.test(all(i)) || /dine in|(?<!\d )\bfor (2|two)\b|cocktail/i.test(i.title)) && !/\b(over-60s|students?|unlimited|volunteer)\b/i.test(i.title), first: /dine in for 2|2-for-1|for two|theatre|monday/i },
  { id: "gift", label: "Gift", say: /\b(birthday|christmas|xmas|anniversary|valentine'?s( day)?|mother'?s day|father'?s day)? ?(gifts?|presents?)( ideas?| sets?)?\b|(?<!free )\bbirthdays?\b(?! (freebies|free|stuff|treats?|offers?|deals?|discounts?))/, fits: i => (i.category === "supermarket" ? /\bgift box|truffles\b/i.test(i.title) : !["bills", "food", "travel", "community"].includes(i.category)) && i.source !== "openactive" && i.source !== "osm" && (/\b(gifts?|truffles|candles?|fragrances?|perfume|chocolates?|mugs?|vinyl|jewell?ery|watch(es)?|toys?|puzzles?|personalised|photo books?|paperbacks?|fiction books|lego|beauty)\b/i.test(i.title) || /\b(goldsmiths|beaverbrooks|abbott lyon|not on the high|oliver bonas|the entertainer|waterstones|rockett st george|molton brown|the works|charlotte tilbury|sephora|escentual|space nk|harrods)\b/i.test(i.placeName)) && !/\b(litter|nappies|student|treadmill)\b/i.test(i.title), first: /gift|toys|jewell|watch|candle|fragrance|chocolate/i },
  { id: "screen", label: "Cinema", say: /\b(cinemas?|films?|movies?|the pictures)( tickets?)?\b/, fits: i => SCREEN.test(all(i)) },
  { id: "stage", label: "Theatre", say: /\b(theatres?|theaters?|musicals?|opera|ballet|west end)( tickets?| shows?)?\b/, fits: i => STAGE.test(all(i)) },
  { id: "museum", label: "Museums", say: /\b(museums?|art galler(y|ies)|galler(y|ies)|exhibitions?)\b/, fits: i => /museum|galler|exhibition|\btate\b|\bv&a\b/i.test(all(i)) },
  { id: "older", label: "Over 60", say: /\b((for )?(the )?over[- ]?(50|55|60|65)'?s?|pensioners?|seniors?|older (people|adults)|elderly|retired|oaps?)\b/, soft: true, fits: i => /\b(over[- ]?[56]\d|[56]0 ?\+|seniors?|snr|older|60\+|pension|falls|chair|seated|walking (football|netball|cricket|basketball|group)|health walks?|wellbeing walk|forever active)/i.test(all(i)) },
  { id: "walk", label: "Walks", say: /\b(walk(s|ing)?( groups?)?|rambl(e|es|ing|ers)|hik(e|es|ing))\b(?! boots| shoes)/, fits: i => /\bwalk(s|ing)?\b|nordic/i.test(all(i)) && i.source !== "osm" && !/museum/i.test(all(i)), door: { to: "/map?layer=walks", text: "Walks on the map" } },
  { id: "fit", label: "Exercise", say: /\b(exercis(e|es|ing)|fitness( class(es)?)?|work ?outs?|keep fit|get fit|gyms?|aerobics)\b/, fits: i => (i.source === "openactive" || /gym\b/i.test(i.placeName)) && /\b(gym(?!khana)|fitness|circuits?|pilates|yoga|aerobics|exercise|zumba|body(pump|combat|balance|attack)|bootcamp|boot camp|spin(ning)?|cycle|h ?i ?i ?t|parkrun|puregym|strength|boxfit|core)\b/i.test(all(i)) && !/volunteer/i.test(i.title) },
  { id: "dayout", label: "A day out", say: /\b((family )?(days?|trips?|time) out|outings?|attractions?|theme parks?)\b/, fits: i => out(i) && !SCREEN.test(all(i)) },
  { id: "dinner", label: "A meal", say: /\b(dinners?|supper|take-?aways?|eat(ing)? out|restaurants?|(dinner|tea) for \w+|lunch(es)?|brunch|breakfasts?|date meal)\b/, fits: i => ["food", "supermarket", "family"].includes(i.category) && !/\b(drinks?|reusable cup|cocktails?)\b/i.test(i.title) && !PETFOOD.test(i.title) && /\b(dine|dinner|meal|pizzas?|takeaway|main|lunch|breakfast|curry|sushi|bill|stir fry|takeaway|eat|dishes)\b/i.test(T(i)), first: /dine in|meal deal for|takeaway for|dinner/i },
  { id: "pet", label: "Pets", say: /\b(dogs?|pupp(y|ies)|cats?|kittens?|pets?)( food| treats?| toys?| litter)?\b/, fits: i => /\b(dogs?|pupp(y|ies)|cats?|kittens?|litter|felix|adventuros|pets? at home)\b/i.test(all(i)) && i.source !== "osm" },
  { id: "volunteer", label: "Volunteering", say: /\b(volunteer(ing|s)?|good deeds?|help(ing)? out)\b/, fits: i => /\b(volunteer|litter ?pick|foodbank|food bank|charity shop|hospice shop|donated|leaflets|beach clean|rough sleepers|goodgym|hibernaculum)/i.test(all(i)) },
  { id: "bus", label: "Buses and coaches", say: /\b(bus(es)?|coach(es)?|trams?)( (pass(es)?|tickets?|fares?|journeys?))?( (to|from) \w+)?\b/, fits: i => i.category === "travel" && /\b(bus|coach|tram|megabus|flixbus|national express|coachcard|tfl)\b/i.test(all(i)) },
  { id: "train", label: "Trains", say: /\b(trains?|rail(way|cards?)?|travel)( (tickets?|fares?|journeys?))?( (to|from) \w+)?\b|\beurostar\b/, fits: i => i.category === "travel" || /\b(eurostar|lner|railcard|megabus|flixbus|national express)\b/i.test(i.placeName), first: /\b(train|rail|lner)/i },
  { id: "abroad", label: "Paris and Amsterdam", say: /\b(paris|amsterdam|brussels|lille|rotterdam)\b/, fits: i => /eurostar/i.test(i.placeName) },
  { id: "holiday", label: "Holidays", say: /\b(holidays?(?! (club|activities|camp))|(short|city|weekend|summer) breaks?|weekend away|staycations?|caravans?)\b/, fits: i => !["family", "bills"].includes(i.category) && !SCREEN.test(all(i)) && /\b((summer|short|city|weekend) breaks?|holidays?|hotel|london to paris)\b/i.test(T(i)) || /hoseasons/i.test(i.placeName) },
  { id: "course", label: "Courses", say: /\b(online courses?|courses?|learn(ing)?( to)?|qualifications?|coding|night school)\b/, fits: i => !["food", "family", "supermarket"].includes(i.category) && /\b(courses?|learn|beginners?)\b/i.test(T(i)), door: { to: "/learn", text: "Free courses and books" } },
  { id: "student", label: "Students", say: /\b(students?|uni(versity)?|unidays|student beans)\b/, fits: i => /\b(students?|unidays|student beans|u25|16-25|under[- ]?25s?|young person)\b/i.test(i.title) },
  { id: "twofor", label: "Two for one", say: /\b(bogof|buy one get one( free| half price)?|2 ?(for|4) ?1|two for one)s?\b/, fits: i => /\b(2[- ]for[- ]1|two[- ]for[- ]one|buy one .*get one)/i.test(T(i)) },
  { id: "half", label: "Half price or more off", say: /\b(half[- ]?price|50 ?% off)\b/, soft: true, fits: i => /\b(half[- ]price|(at least|up to)? ?([5-9]\d) ?%|2[- ]for[- ]1|two[- ]for[- ]one|buy one .*get one)/i.test(T(i)) },
  { id: "sales", label: "Sales", say: /\bblack friday\b/, fits: i => /\bsale\b/i.test(T(i)), door: { to: "/sales", text: "The sales on now, shop by shop" } },
  { id: "todo", label: "Things to do", say: /\b((things?|something|anything|what|what'?s) (is )?(there )?(to|can (i|we)) (do|visit|see)|where (to|can i|can we|should i|should we) (go|take)|places? to (go|visit)|places open|somewhere to go|what'?s on|bored|activities|days? idea|entertain)\b/, fits: i => !i.online && (i.source === "openactive" || out(i)) && !/\b(sauna|steam room|cardiac|falls prev)/i.test(i.title) },
];

/** Words that carry no wish: "I am looking for something nice for my wife". */
const SMALL = new Set(("i i'm im i'd id am we we're us our my mine your you he she they them their it its it's is are was be been being do does did done doing can could would should will shall may might must need needs needed want wants wanted like love " +
  "look looking find finding search show get getting got give giving have has having buy buying go going take taking bring make help please thanks when where which who whom how why what whats that this these those there here then so or but if from into by as about over up out off per each all every no not cannot can't cant pay paying afford struggling " +
  "week weeks month new nice good great really very quite just also too still only more most much many few lot lots bit kind type sort idea ideas near nearby me around in for the a an and with to of on at things thing something anything someone anyone somebody stuff place places any some best cheap cheaper cheapest cheaply offer offers bargain bargains price prices priced cost costs " +
  "mum mums mom mother dad dads father husband wife partner boyfriend girlfriend gran grandma nan grandad granddad friend friends sister brother aunt uncle colleague boss teacher him her his men man mens men's women woman womens women's ladies " +
  "work working weekly daily one two three four five people person adults adult local locally area town city uk britain england " +
  "cosy warm winter summer spring autumn school big small large little class classes lesson lessons session sessions court courts sit sitting entry entrance item items product products shop shops store stores online app website ticket tickets").split(" "));

/** Plain words we know, so that they are never "put right" into something else ("towels" is not "Alton Towers"). */
const KNOWN = ("alton towers museum museums gallery cinema theatre swimming football tennis yoga pilates badminton parkrun gym library books book coffee pizza burger breakfast lunch dinner restaurant restaurants supermarket groceries free cheap discount voucher vouchers coupon code codes student students family children toddler baby babies nappies toys trainers shoes boots coat coats jacket jackets jeans dress dresses jumper clothes clothing fashion makeup perfume fragrance skincare candles " +
  "sofa mattress furniture bedding towels towel curtains carpet kitchen garden bathroom laptop tablet phone mobile iphone television headphones console nintendo playstation xbox lego puzzle games jewellery watch watches earrings necklace gift gifts present presents birthday christmas easter halloween holiday holidays travel train trains hotel broadband internet energy electricity heating water petrol diesel parking " +
  "tomorrow tonight today weekend saturday sunday monday tuesday wednesday thursday friday january february march april june july august september october november december indoors outdoors outside inside haircut hairdresser barber massage dentist glasses vegan vegetarian halal gluten chocolate wine beer meals meal samples sample freebies sales sale clearance festival market markets comedy music concert concerts exhibition walking walks running cycling dancing craft crafts painting singing volunteer pensioners courses course audiobooks netflix spotify " +
  "wifi wi-fi group groups club clubs social support local lesson lessons decorations decoration lights cheese bread fruit flowers flower plants plant tools paint printer camera cameras watch sport sports classes beginners beginner senior seniors disabled carers carer teacher teachers nurse nurses doctor health mental advice legal solicitor housing rents renting mortgage insurance credit loans loan money income pension pensions council benefit benefits charity donate donation donations clothes shirt shirts trouser trousers hoodie leggings swimwear swimsuit bikini blanket blankets heater heaters radiator boiler kettle toaster microwave fridge freezer washing machine machines dryer hoover vacuum cleaner cleaning bleach soap shampoo toothpaste makeup nails eyebrows piercing tattoo barber parking permit licence passport visa flight flights airport cruise ferry camping tents theme parks beach castle castles farms garden gardens zoos aquarium trampoline bowling skating climbing karate boxing dance drama theatre magic circus quiz bingo party parties wedding funeral church mosque temple english maths science history language languages spanish french german italian indian chinese mexican turkish greek japanese thai american curry noodles pasta salad steak burgers chips sandwich sandwiches cakes cake biscuits crisps juice water cereal butter chicken turkey salmon vegetables potatoes carrots onions rice beans eggs sugar flour toilet paper tissues batteries bulbs candle candles frames frame mirror wardrobe drawers table tables chairs chair desk desks lamp rugs cushion cushions pillow pillows duvet duvets sheets storage boxes hangers wellies slippers uniform uniforms pyjamas socks sandals handbag luggage suitcase pushchair pram cot").split(" ");
const plain = (s: string) => s.toLowerCase().replace(/[’']/g, "");
const shopWords = new Set<string>(), names = new Map<string, string>();
const learn = (name: string) => { for (const w of plain(name).split(/[^a-z&]+/)) if (w.length >= 4) { shopWords.add(w); names.set(w, w); } };
KNOWN.forEach(w => names.set(w, w)); SMALL.forEach(w => names.set(plain(w), w));
"Morrisons Tesco Sainsburys Waitrose Asda Aldi Lidl Iceland Boots Superdrug Primark Argos Currys Next Zara Ikea Dunelm Halfords Decathlon Nando's Greggs McDonald's Starbucks Costa Wagamama PizzaExpress Domino's Cineworld Odeon Vue Showcase Everyman Hoseasons Eurostar Megabus Waterstones Smyths Homebase Wickes Screwfix Debenhams".split(" ").forEach(learn);
CITIES.forEach(c => names.set(plain(c.name), c.name));
/** The names of the shops on the list right now, so that a slip in one of them is seen too. */
export function learnShops(items: readonly Pick<Item, "placeName" | "online">[] | null | undefined) { for (const i of items ?? []) if (i.online) learn(i.placeName); }

/** One slip of the finger apart (two in a long word): a letter too many, too few, wrong or swapped. */
function apart(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
/** The word that was meant, or null when the word is known, short, or two words are equally near. */
export function meant(w: string): string | null {
  if (w.length < 5 || !/^[a-z]+$/.test(w) || names.has(w) || names.has(w.replace(/s$/, "")) || names.has(w + "s") || KIN.some(k => k.word.test(w)) || WISHES.some(x => { x.say.lastIndex = 0; return x.say.test(` ${w} `); })) return null;
  const max = w.length >= 8 ? 2 : 1; let best = 9, hit: string | null = null, tie = false;
  for (const n of names.keys()) { if (n.length < 5 || n[0] !== w[0] || (shopWords.has(n) && !KNOWN.includes(n) && n.length < 6)) continue; const x = apart(w, n, max); if (x > max) continue; if (x < best) { best = x; hit = n; tie = false; } else if (x === best && n !== hit && n.replace(/s$/, "") !== hit?.replace(/s$/, "")) tie = true; }
  return tie ? null : hit;
}
const COUNT: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6 };
export type Read = { q: string; /** "dinner for four" */ party?: number; /** a small child was named: baby, toddler, up to five */ little?: boolean; ticket?: boolean; /** to be taken out for it, not bought in a shop */ eatOut?: boolean; /** the words a wish was read from: "breakfast" goes before "lunch" when breakfast was asked */ said: string[]; wishes: Wish[]; doors: Door[]; fixed: [string, string][]; city?: string };
/** Reads the wishes out of a sentence. What is left in `q` is for the older reader: dates, prices, free, kids, and the words themselves. */
export function read(raw: string): Read {
  let q = ` ${raw.toLowerCase().replace(/[’`]/g, "'").replace(/[?!,;:"()]/g, " ").replace(/\.(?!\d)/g, " ").replace(/\s+/g, " ")} `;
  const r: Read = { q, wishes: [], doors: [], fixed: [], said: [] };
  q = q.replace(/ (?:m and s|m ?& ?s|mands|marks (?:and|&) spencers?) /g, " m&s ").replace(/ h (?:and|&) m /g, " h&m ").replace(/ tk ?max /g, " tk maxx ")
    .replace(/ (?:a )?fiver /g, " £5 ").replace(/ (?:a )?tenner /g, " £10 ").replace(/ (\d+(?:\.\d+)?) ?(?:pounds?|quid|gbp) /g, " £$1 ").replace(/ one pound /g, " £1 ");
  q = q.split(" ").map(w => { const m = meant(w); if (m) r.fixed.push([w, m]); return m ?? w; }).join(" ");
  q = q.replace(/ (?:an? |my )?(\d{1,2})[- ](?:year|yr)s?[- ]olds? /g, (_, n) => Number(n) <= 5 ? " toddler " : Number(n) < 18 ? " child " : " adult ").replace(/ blue light card /g, " blue light ").replace(/ (?:pantos?|pantomimes?) /g, " theatre panto ").replace(/ (?:nhs|emergency services?|police|firefighters?) /g, " blue light ");
  // Boots the chemist, or boots for your feet?
  q = q.replace(/ (?:winter|snow|walking|hiking|ankle|leather|chelsea|football|rain|kids'?|school|work|men'?s|women'?s|ladies|black|brown) boots /g, " footwear ").replace(/ boots (?=for (?:kids|children|my|men|women|winter|walking|work|school))/g, " footwear ");
  // Children are off; a gig is no CD; a car boot sale is no sale at Boots.
  q = q.replace(/ (?:half[- ]terms?|(?:school|easter|summer) holidays?) /g, " child ").replace(/ live music /g, " gig ").replace(/ car boots?(?: sales?)? /g, " carboot ");
  r.eatOut = / (eat(ing)? out|restaurants?|take (my|me|us|her|him|them|the)|go(ing)? out|out for|pub|table for) /.test(q);
  r.little = / (baby|babies|toddlers?|tots|newborn|little ones?) /.test(q); r.ticket = / tickets? /.test(q);
  const party = / for (two|three|four|five|six|[2-6])(?: people| adults| persons)? (?!pounds|£|\d|days|hours|weeks|year)/.exec(q); if (party) { r.party = COUNT[party[1]] ?? Number(party[1]); q = q.replace(party[0], " "); }
  for (const c of CITIES) { const re = new RegExp(` (?:in |around |near )?${c.name.toLowerCase()} (?!eye|zoo|bridge|transport|aquarium|dungeon|palladium|coliseum|castle|museum|dome|pier|palace|pride|marathon|gazette|united|city|i360|marina|airport)`); if (re.test(q) && !/\b(to|from) $/.test(q.slice(0, q.search(re) + 1)) && !new RegExp(` (museum of|city of|visit) ${c.name.toLowerCase()}`).test(q)) { q = q.replace(re, " "); r.city = c.name; r.doors.push({ to: `/${c.slug}`, text: `Free and cheap in ${c.name}` }); break; } }
  for (const w of WISHES) if (w.say.test(q)) {
    // "bills" adds nothing to "energy bill", "a day out" nothing to a museum.
    q = q.replace(new RegExp(w.say.source, "g"), m => { r.said.push(...m.split(/[^a-z£0-9]+/).filter(x => x.length >= 4 && !SMALL.has(x))); return " "; });
    if ((w.id === "bills" && r.wishes.some(x => ["water", "energy", "broadband", "phone", "council"].includes(x.id))) || (w.id === "abroad" && r.wishes.some(x => x.id === "holiday")) || (["todo", "dayout", "event"].includes(w.id) && r.wishes.some(x => !x.soft)) || (w.id === "dinner" && r.wishes.some(x => x.id === "date"))) continue;
    r.wishes.push(w); if (w.door && !r.doors.some(d => d.to === w.door!.to)) r.doors.push(w.door);
  }
  if (r.wishes.some(w => w.id === "abroad") && r.wishes.some(w => w.id === "train")) r.wishes = r.wishes.filter(w => w.id !== "train");
  r.q = q; r.doors = r.doors.slice(0, 2);
  return r;
}
/** A wish that only a page of its own answers: petrol, toilets, prescriptions. */
export const doorOnly = (p: { wishes: Wish[]; doors: Door[] }) => p.doors.length > 0 && p.wishes.some(w => w.page);
/** A small word, or a letter that was left over. */
export const small = (w: string) => w.length < 2 || SMALL.has(w) || SMALL.has(plain(w)) || /^\d+$/.test(w);
/** Never let go of these: new clothes are no answer to "second hand clothes", a steak none to "vegan". */
export const FIRM = /^(second|hand|used|pre-?loved|refurb(ished)?|vintage|vegan|vegetarian|veggie|halal|kosher|gluten|dairy|wheelchair|disabled|accessible|autis(m|tic)|sen|bsl|dementia|haircuts?|birthdays?|carboot|live)$/;
/** Shops that dress children too, so "winter boots for kids" is not empty because no offer writes "kids". */
export const KIDS_TOO = /\b(next|m&s|h&m|frugi|boden|mountain warehouse|sports direct|schuh|tk maxx|john lewis|river island|new look|seasalt|superdry|white stuff|decathlon|argos|lego)\b/i;
export { EATERY };
