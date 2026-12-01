import { Coffee, ShoppingBasket, Ticket, ShoppingBag, Baby, Fuel, Wrench } from "lucide-react";
import { type Item, formatAgo, formatLeft } from "./lib";

const ICONS: Record<string, typeof Coffee> = { food: Coffee, supermarket: ShoppingBasket, tickets: Ticket, shopping: ShoppingBag, family: Baby, fuel: Fuel, services: Wrench };
const LABEL: Record<string, string> = { free: "Free", deals: "Deal", clearance: "Clearance", events: "Event" };

export function Card({ item, now, saved, reported, active, onSave, onReport }: {
  item: Item; now: number; saved: boolean; reported: boolean; active?: boolean; onSave: () => void; onReport: () => void;
}) {
  const Icon = ICONS[item.category] ?? Coffee;
  const total = Math.max(1, item.endAt - item.startAt);
  const frac = Math.min(1, Math.max(0, (item.endAt - now) / total));
  const left = item.endAt - now;
  const tone = left < 3600 ? "hot" : left < 10800 ? "warm" : "cool";
  const C = 2 * Math.PI * 24;
  return (
    <article className={"offer " + tone + (active ? " active" : "")} id={`offer-${item.id}`}>
      <div className="ringTime" aria-hidden="true">
        <svg className="dial" viewBox="0 0 56 56"><circle cx="28" cy="28" r="24" className="trk" /><circle cx="28" cy="28" r="24" className="prg" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} /></svg>
        <Icon size={20} />
      </div>
      <div className="offerBody">
        <div className="offerHead">
          <h3>{item.title}</h3>
          {item.valueLabel && <span className="valueBig">{item.valueLabel}</span>}
        </div>
        <div className="timeLeft">{formatLeft(item.endAt, now)}</div>
        <div className="where">{item.online ? `Online · ${item.placeName}` : item.placeName}{item.distanceMiles != null ? `, ${item.distanceMiles.toFixed(1)} mi away` : ""}</div>
        <div className="tags">{LABEL[item.type]} · {item.category[0].toUpperCase() + item.category.slice(1)}{item.sponsored ? " · Sponsored" : ""}</div>
        <div className="trust">
          Checked {formatAgo(item.checkedAt, now)} via {item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.source}</a> : item.source}
          {item.sourceScore != null ? `, ${item.sourceScore}% reliable` : ", new source"}
        </div>
        {item.affiliate && <div className="trust">Affiliate link: we may earn a commission if you buy. It never changes your price.</div>}
        <div className="acts">
          {item.online && item.sourceUrl && <a className="save" href={item.sourceUrl} target="_blank" rel={item.affiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"}>Open offer</a>}
          <button className="ghost" disabled={reported} onClick={onReport}>{reported ? "Reported, thanks" : "Not valid?"}</button>
          <button className={"save" + (saved ? " on" : "")} onClick={onSave}>{saved ? "Saved" : "Save"}</button>
        </div>
      </div>
    </article>
  );
}
