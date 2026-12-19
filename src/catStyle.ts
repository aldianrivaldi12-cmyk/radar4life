// One look per category, everywhere: colour + icon + a text label that is always written out (colour alone is never the only cue).
import { Activity, MapPin, PoundSterling, ShoppingBag, Ticket, Utensils, type LucideIcon } from "lucide-react";
import type { Cat6 } from "./categories";

export const CAT_STYLE: Record<Cat6, { label: string; Icon: LucideIcon }> = {
  places: { label: "Places", Icon: MapPin },
  sessions: { label: "Sessions", Icon: Activity },
  food: { label: "Food", Icon: Utensils },
  shops: { label: "Shops", Icon: ShoppingBag },
  tickets: { label: "Tickets", Icon: Ticket },
  money: { label: "Money help", Icon: PoundSterling },
};
