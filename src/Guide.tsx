import { ChevronRight, X } from "lucide-react";
import { Go } from "./Go";
import { Tour } from "./Tour";
import { type Item, navigate } from "./lib";
import "./guide.css";

/** The guide at the top of Home: the four chapters, a way to the full guide and a way to put it away. */
export function Guide({ items, lat, lng, onClose }: { items: Item[]; lat: number; lng: number; onClose: () => void }) {
  return (
    <section className="gd" aria-label="Guide">
      <Tour items={items} lat={lat} lng={lng} />
      <button type="button" className="gdX" aria-label="Hide the guide" onClick={onClose}><X size={18} aria-hidden="true" /></button>
      <Go to="/how-it-works" go={navigate} className="gdMore">Read the full guide<ChevronRight size={18} aria-hidden="true" /></Go>
    </section>
  );
}
