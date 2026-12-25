import { Baby, Bell, Bookmark, CalendarDays, CalendarHeart, Fuel, Gamepad2, GraduationCap, Handbag, PiggyBank, ShoppingBag, Tag, type LucideIcon } from "lucide-react";
import { SALES_OVER } from "./sales";

/*
  One radar, many small apps (24 December 2026). The one list of what the site can do: the live tiles on Home, the row of icons on top of every app
  and the "All apps" sheet all read it, so a new part of the site gets its name, icon and colour here and nowhere else.
  `c` is the app's own colour, taken from the logo family; `on` the lettering that can be read on it.
*/
export type App = { id: string; to: string; name: string; line: string; Icon: LucideIcon; c: string; on: string; also?: RegExp };
export const APPS: readonly App[] = [
  { id: "online", to: "/online", name: "Online", line: "Codes, samples, sales", Icon: ShoppingBag, c: "#a8391f", on: "#fff" },
  { id: "hunt", to: "/hunt", name: "The hunt", line: "Twelve offers, one bag", Icon: Handbag, c: "#0b1626", on: "#fff" },
  { id: "fuel", to: "/fuel", name: "Petrol", line: "Official prices near you", Icon: Fuel, c: "#0b1626", on: "#f0cd80" },
  { id: "kids", to: "/kids", name: "Kids eat free", line: "Which days, which places", Icon: Baby, c: "#c69a3f", on: "#0b1626", also: /^\/kids\// },
  { id: "sales", to: "/sales", name: "Sales", line: "The biggest cuts first", Icon: Tag, c: "#8a2f3f", on: "#fff" },
  { id: "day", to: "/free-day", name: "£0 day", line: "A free day on one receipt", Icon: CalendarHeart, c: "#006c4d", on: "#fff" },
  { id: "money", to: "/savings", name: "Bills", line: "Grants, broadband, council tax", Icon: PiggyBank, c: "#7c5714", on: "#fff", also: /^\/(money|social-tariffs|free-help|january)$/ },
  { id: "season", to: "/season", name: "Coming up", line: "Christmas, sales, half term", Icon: CalendarDays, c: "#44388a", on: "#fff" },
  { id: "learn", to: "/learn", name: "Learn", line: "Free courses and books", Icon: GraduationCap, c: "#17566b", on: "#fff" },
  { id: "saved", to: "/saved", name: "Saved", line: "Offers you kept", Icon: Bookmark, c: "#0b1626", on: "#fff" },
  { id: "alerts", to: "/alerts", name: "Alerts", line: "Hear about new ones", Icon: Bell, c: "#006c4d", on: "#fff" },
  { id: "game", to: "/game", name: "Radar Catch", line: "A game, just for fun", Icon: Gamepad2, c: "#44388a", on: "#fff" },
];
export const appsNow = (now = Date.now() / 1000) => APPS.filter(a => a.id !== "sales" || now < SALES_OVER);
export const appFor = (path: string) => APPS.find(a => a.to === path || a.also?.test(path)) ?? null;
