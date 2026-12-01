import { Coffee, ShoppingBasket, Ticket, ShoppingBag, Baby, Fuel, Wrench } from "lucide-react";
import { type Item, formatAgo, formatLeft } from "./lib";

const ICONS: Record<string, typeof Coffee> = { food: Coffee, supermarket: ShoppingBasket, tickets: Ticket, shopping: ShoppingBag, family: Baby, fuel: Fuel, services: Wrench };
const LABEL: Record<string, string> = { free: "Free", deals: "Deal", clearance: "Clearance", events: "Event" };

export function Card({ item, now, saved, reported, onSave, onReport }: {
  item: Item; now: number; saved: boolean; reported: boolean; onSave: () => void; onReport: () => void;
}) {
  const Icon = ICONS[item.category] ?? Coffee;
  const total = Math.max(1, item.endAt - item.startAt);
  const pct = Math.min(100, Math.max(0, ((item.endAt - now) / total) * 100));
  const left = item.endAt - now;
  return (
    <div className="card">
      <div className="row">
        <div style={{ display: "flex", gap: 10 }}>
          <div className="tile"><Icon size={20} /></div>
          <div>
            <span className="type">{LABEL[item.type]} · {item.category}{item.sponsored ? " · Sponsored" : ""}</span>
            <div className="title">{item.title}</div>
          </div>
        </div>
        {item.valueLabel && <span className="val">{item.valueLabel}</span>}
      </div>
      <div className="meta">{item.placeName} · {item.postcode}{item.distanceMiles != null ? ` · ${item.distanceMiles.toFixed(1)} mi` : ""}</div>
      <div className={"left" + (left < 3600 ? " hot" : "")}>{formatLeft(item.endAt, now)}</div>
      <div className="bar"><i style={{ width: pct + "%" }} /></div>
      <div className="meta">
        Checked {formatAgo(item.checkedAt, now)} · {item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.source}</a> : item.source}
        {" · "}{item.sourceScore != null ? `Source reliability ${item.sourceScore}%` : "New source"}
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="pill" disabled={reported} onClick={onReport}>{reported ? "Reported" : "Wrong?"}</button>
        <button className={"pill" + (saved ? " on" : "")} onClick={onSave}>{saved ? "Saved" : "Save"}</button>
      </div>
    </div>
  );
}
