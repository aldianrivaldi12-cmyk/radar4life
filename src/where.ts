import type { Item } from "./lib";

type Offer = Pick<Item, "online" | "title" | "placeName" | "category">;
// Restaurants, cafes and pubs: you have to go there.
const EAT = /^(mcdonald.s|starbucks|kfc|wagamama|yo!|shake shack|pizzaexpress|pret|ask italian|tgi fridays|wahaca|las iguanas|banana tree|zizzi|gordon ramsay|turtle bay|morrisons cafe|premier inn|sizzling|hungry horse|ikea restaurant|harvester|bella italia|asda cafe|tesco cafe|sainsbury.s cafe|dobbies|beefeater|brewers fayre|toby|greggs|costa|caffe nero|nando.s|burger king|subway|leon|itsu|prezzo|frankie|giraffe|bill.s|cote|gails|gail.s|krispy kreme|dunkin)/i;
const HERE = /\b(in[- ]store|in shops|in the shop|select(?:ed)? stores|dine[- ]in|go(?:es)? free|companions? of|at partner attractions|5-point car check)\b/i;
const HOME = /\b(online|delivery|delivered|code \w+)\b/i;
/** A national offer that is used in a shop, restaurant or attraction, not from the sofa. Nothing in the database says so: until 24 Dec 2026 "Christmas veg 1p in store" stood under Online. */
export const atPlace = (i: Offer) => i.online && (/\bin[- ]store\b/i.test(i.title) || (!HOME.test(i.title) && (EAT.test(i.placeName) || i.category === "supermarket" || HERE.test(i.title))));
/** Needs proof of study or age: these stand in their own tab. */
export const isYouth = (i: Pick<Item, "title">) => /\b(students?|unidays|u25|under[- ]?(22|25|30)s?|youth|ages? \d\d to \d\d)\b/i.test(i.title);
/** The one count of online offers: Home and the Online page both use it. */
export const onlineOnly = <T extends Offer>(items: T[]): T[] => items.filter(i => i.online && !atPlace(i) && !isYouth(i));
