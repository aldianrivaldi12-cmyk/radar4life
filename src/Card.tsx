import { useState } from "react";
import { type Item, formatAgo, formatLeft, navigate, trackOut } from "./lib";
import { useAccount, vote } from "./account";
import { Share2 } from "lucide-react";
import { charSvg } from "./chars";
import { shareOffer } from "./share";
import { CAT_TONE } from "./topics";

const ART: Record<string, string> = { free: "#1fc98b", coupons: "#ffd467", deals: "#4c9bff", clearance: "#ff8a3d", events: "#c08cff" };
const LABEL: Record<string, string> = { free: "Free", coupons: "Coupon", deals: "Deal", clearance: "Clearance", events: "Event" };

export function Card({ item, now, saved, reported, active, onSave, onReport }: {
  item: Item; now: number; saved: boolean; reported: boolean; active?: boolean; onSave: () => void; onReport: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const acct = useAccount();
  const [counts, setCounts] = useState<{ worked: number; failed: number } | null>(null);
  const [voteErr, setVoteErr] = useState("");
  const [photoBad, setPhotoBad] = useState(false);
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
        <span className="chIn" dangerouslySetInnerHTML={{ __html: charSvg(item.type, 30) }} />
      </div>
      <div className="offerBody">
        {item.imageUrl && !photoBad ? (
          <figure className="photo">
            <img src={item.imageUrl} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setPhotoBad(true)} />
            {item.imagePage && <figcaption><a href={item.imagePage} target="_blank" rel="noopener noreferrer">Photo: Wikimedia Commons</a></figcaption>}
          </figure>
        ) : (
          <div className="photo art" style={{ "--c": ART[item.type] ?? "#1fc98b" } as React.CSSProperties} aria-hidden="true">
            <span dangerouslySetInnerHTML={{ __html: charSvg(item.type, 76) }} />
          </div>
        )}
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
          {!item.online && <a className="web" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([item.placeName, item.postcode && item.postcode !== "-" ? item.postcode : ""].filter(Boolean).join(" "))}`} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>}
          {!item.online && item.website && <a className="web" href={item.website} target="_blank" rel="noopener noreferrer nofollow">Visit website</a>}
          {item.online && item.sourceUrl && <a className="save" onClick={() => trackOut(item.source)} href={item.sourceUrl} target="_blank" rel={item.affiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"}>Open offer</a>}
          <button className="ghost" onClick={() => { shareOffer(item, now).catch(() => { /* share cancelled or unsupported */ }); }} aria-label="Share this offer"><Share2 size={15} /> Share</button>
          <button className="ghost" disabled={reported} onClick={onReport}>{reported ? "Reported, thanks" : "Not valid?"}</button>
          <button className={"save" + (saved ? " on" : "")} onClick={onSave}>{saved ? "Saved" : "Save"}</button>
        </div>
      </div>
    </article>
  );
}
