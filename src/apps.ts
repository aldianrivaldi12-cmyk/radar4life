import { Baby, Bell, Bookmark, CalendarDays, CalendarHeart, Fuel, Gamepad2, GraduationCap, Handbag, PiggyBank, ShoppingBag, type LucideIcon } from "lucide-react";

/*
  One radar, many small apps (24 December 2026). The one list of what the site can do: the live tiles on Home, the row of icons on top of every app
  and the "All apps" sheet all read it, so a new part of the site gets its name, icon and colour here and nowhere else.
  Every name is the one used on Home, and one job has one app: sales and codes are inside "Shop offers" (owner, 26 December 2026).
  `c` is the app's own colour, taken from the logo family; `on` the lettering that can be read on it.
*/
export type App = { id: string; to: string; name: string; line: string; Icon: LucideIcon; c: string; on: string; also?: RegExp };
export const APPS: readonly App[] = [
  { id: "online", to: "/online", name: "Shop offers", line: "Sales, codes and free things", Icon: ShoppingBag, c: "#a8391f", on: "#fff", also: /^\/sales$/ },
  { id: "hunt", to: "/hunt", name: "The hunt", line: "Twelve offers, one bag", Icon: Handbag, c: "#0b1626", on: "#fff" },
  { id: "fuel", to: "/fuel", name: "Petrol", line: "Official prices near you", Icon: Fuel, c: "#0b1626", on: "#f0cd80" },
  { id: "kids", to: "/kids", name: "Kids eat free", line: "Which days, which places", Icon: Baby, c: "#c69a3f", on: "#0b1626", also: /^\/kids\// },
  { id: "day", to: "/free-day", name: "A £0 day out", line: "A free day on one receipt", Icon: CalendarHeart, c: "#006c4d", on: "#fff" },
  { id: "money", to: "/money", name: "Your bills", line: "Grants, broadband, council tax", Icon: PiggyBank, c: "#7c5714", on: "#fff", also: /^\/(savings|social-tariffs|free-help|january)$/ },
  { id: "season", to: "/season", name: "Coming up", line: "Christmas, sales, half term", Icon: CalendarDays, c: "#44388a", on: "#fff" },
  { id: "learn", to: "/learn", name: "Free courses", line: "And books to borrow", Icon: GraduationCap, c: "#17566b", on: "#fff" },
  { id: "saved", to: "/saved", name: "Saved", line: "Offers you kept", Icon: Bookmark, c: "#0b1626", on: "#fff" },
  { id: "alerts", to: "/alerts", name: "Alerts", line: "Hear about new ones", Icon: Bell, c: "#006c4d", on: "#fff" },
  { id: "game", to: "/game", name: "Radar Catch", line: "A game, just for fun", Icon: Gamepad2, c: "#44388a", on: "#fff" },
];
export const appFor = (path: string) => APPS.find(a => a.to === path || a.also?.test(path)) ?? null;
