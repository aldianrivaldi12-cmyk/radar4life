import { useState } from "react";
import { Coffee, ShoppingBasket, Ticket, ShoppingBag, Baby, Fuel, Wrench, Shirt, Sparkles, Sofa, Laptop, Plane, Clapperboard, Receipt, Users, Gift } from "lucide-react";
import { type Item, formatAgo, formatLeft, navigate } from "./lib";
import { useAccount, vote } from "./account";
import { CAT_TONE } from "./topics";

const ICONS: Record<string, typeof Coffee> = { food: Coffee, supermarket: ShoppingBasket, tickets: Ticket, shopping: ShoppingBag, fashion: Shirt, beauty: Sparkles, home: Sofa, tech: Laptop, travel: Plane, entertainment: Clapperboard, family: Baby, fuel: Fuel, services: Wrench, bills: Receipt, community: Users, freebies: Gift };
const LABEL: Record<string, string> = { free: "Free", coupons: "Coupon", deals: "Deal", clearance: "Clearance", events: "Event" };

export function Card({ item, now, saved, reported, active, onSave, onReport }: {
  item: Item; now: number; saved: boolean; reported: boolean; active?: boolean; onSave: () => void; onReport: () => void;
}) {
  const Icon = ICONS[item.category] ?? ShoppingBag;
  const [copied, setCopied] = useState(false);
  const acct = useAccount();
  const [counts, setCounts] = useState<{ worked: number; failed: number } | null>(null);
  const [voteErr, setVoteErr] = useState("");
  const mine = acct.votes[item.id];
  const votable = item.online || item.type === "coupons";
  const worked = counts?.worked ?? item.worked, failed = counts?.failed ?? item.failed;
  const cast = async (r: "works" | "failed") => {
    if (!acct.user) { navigate("/me"); return; }
    try { setCounts(await vote(item.id, r)); setVoteErr(""); } catch (e) { setVoteErr(e instanceof Error ? e.message : "Could not save your vote"); }
  };
  const code = /^code\s+(\S+)/i.exec(item.valueLabel)?.[1];
  const copy = () => { try { navigator.clipboard.writeText(code!).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); } catch { /* clipboard blocked */ } };
  const total = Math.max(1, item.endAt - item.startAt);
  const frac = Math.min(1, Math.max(0, (item.endAt - now) / total));
  const left = item.endAt - now;
  const tone = left < 3600 ? "hot" : left < 10800 ? "warm" : "cool";
  const C = 2 * Math.PI * 24;
  return (
    <article className={"offer " + tone + ` t-${CAT_TONE[item.category] ?? "mint"}` + (active ? " active" : "")} id={`offer-${item.id}`}>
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
        <div className="tags">{LABEL[item.type] ?? item.type} · {item.category[0].toUpperCase() + item.category.slice(1)}{item.sponsored ? " · Sponsored" : ""}{item.affiliate ? " · Ad" : ""}</div>
        <div className="trust">
          Checked {formatAgo(item.checkedAt, now)} via {item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.source}</a> : item.source}
          {item.sourceScore != null ? `, ${item.sourceScore}% reliable` : ", new source"}
        </div>
        {votable && (worked > 0 || failed > 0) && <div className="trust">{worked} said it worked{failed > 0 ? `, ${failed} said it did not` : ""}</div>}
        {item.affiliate && <div className="trust">Ad, affiliate link: we may earn a commission if you buy. It never changes your price.</div>}
        {votable && acct.enabled && (
          <div className="acts votes">
            <button className={"vote" + (mine === "works" ? " picked" : "")} onClick={() => cast("works")} aria-pressed={mine === "works"}>Worked</button>
            <button className={"vote" + (mine === "failed" ? " picked" : "")} onClick={() => cast("failed")} aria-pressed={mine === "failed"}>Did not work</button>
          </div>
        )}
        {voteErr && <div className="trust" role="alert">{voteErr}</div>}
        <div className="acts">
          {code && <button className="ghost" onClick={copy}>{copied ? "Copied" : `Copy ${code}`}</button>}
          {item.online && item.sourceUrl && <a className="save" href={item.sourceUrl} target="_blank" rel={item.affiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"}>Open offer</a>}
          <button className="ghost" disabled={reported} onClick={onReport}>{reported ? "Reported, thanks" : "Not valid?"}</button>
          <button className={"save" + (saved ? " on" : "")} onClick={onSave}>{saved ? "Saved" : "Save"}</button>
        </div>
      </div>
    </article>
  );
}
