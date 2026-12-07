import { Baby, CalendarDays, GraduationCap, Fuel, Gift, Plane, Receipt, ShoppingBasket, Shirt, Ticket, Users } from "lucide-react";

// The areas Radar4Life covers. "to" says where a tap goes: the nearby radar, or the online list for things you do on a website.
export const TOPICS = [
  { key: "family", tone: "sun", label: "Free for families", blurb: "Free days out, kids eat free, baby and toddler offers", Icon: Baby, to: "/radar?cat=family" },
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
  family: "sun", community: "violet", freebies: "rose", supermarket: "amber", food: "amber", fuel: "coral", bills: "sky", tech: "sky",
  travel: "mint", fashion: "sand", shopping: "sand", home: "sand", tickets: "teal", services: "teal", entertainment: "lilac", beauty: "rose",
};

// Photos from Unsplash for four tiles (free licence, credited on the Explore page).
const U = (id: string) => `/photos/${id}.jpg`;
export const PHOTOS: Record<string, string> = {
  family: U("1759678595341-fb3d4412c55b"),
  community: U("1552912470-ee2e96439539"),
  travel: U("1635388244110-d43e1c8ff208"),
  tickets: U("1470229722913-7c0e2dbbafd3"),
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

// What kind of place or offer this is, so people can judge it for themselves (like the category line on a map).
export function kindOf(i: { title: string; valueLabel: string; online: boolean; source: string; category: string }): string {
  const t = `${i.title} ${i.valueLabel}`, v = i.valueLabel;
  if (i.online) return "Online";
  if (/^free books$/i.test(v)) return "Book swap";
  if (/^free food$/i.test(v)) return "Community fridge";
  if (/^free items$/i.test(v)) return /free ?shop/i.test(i.title) ? "Free shop" : "Give box";
  if (/^free to use$/i.test(v)) return "Library";
  if (/book/i.test(t)) return "Book swap";
  if (/fridge|food/i.test(t)) return "Community fridge";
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
