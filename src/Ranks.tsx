import { Bookmark } from "lucide-react";
import { Go } from "./Go";
import { type Item, navigate } from "./lib";
import { TagText } from "./PriceTile";
import { priceTag, shortTitle } from "./priceTag";
import { threadPath } from "./talk";
import { openState } from "./hours";
import { timeLine } from "./timeLine";

/* The ten best near you, in order: three on the podium, then the list. */
const Fig = ({ i }: { i: Item }) => { const t = priceTag(i.valueLabel, i.title); return t ? <TagText t={t} /> : <b data-len="l">{i.valueLabel || "Free"}</b>; };
export function Ranks({ list, now, saved, onSave }: { list: Item[]; now: number; saved: number[]; onSave: (id: number) => void }) {
  const top = list.length > 3 ? [list[1], list[0], list[2]] : [];
  return <div className="rk">
    {top.length > 0 && <div className="rkPod" aria-hidden="true">{top.map((i, k) => <span key={i.id} className={`p${[2, 1, 3][k]}`}><span className="rkFig"><Fig i={i} /></span><em>{i.placeName.split(",")[0]}</em><strong>{[2, 1, 3][k]}</strong></span>)}</div>}
    <ol>{list.map((i, k) => <li key={i.id}><Go to={threadPath(`item:${i.id}`)} go={navigate}><strong>{k + 1}</strong><span><b>{shortTitle(i)}</b><small>{shortTitle(i) === i.title ? i.placeName : ""}</small><small>{i.distanceMiles != null ? `${i.distanceMiles.toFixed(1)} miles. ` : ""}{(() => { const h = openState(i.hours, now); return h && !h.open ? <em>Closed now. </em> : null; })()}{timeLine(i, now)}{i.sponsored ? <u>Sponsored</u> : i.affiliate ? <u>Ad</u> : null}</small></span><span className="rkFig"><Fig i={i} /></span></Go><button type="button" className="spKeep" aria-label={saved.includes(i.id) ? "Remove from saved" : "Save this offer"} aria-pressed={saved.includes(i.id)} onClick={() => onSave(i.id)}><Bookmark size={21} fill={saved.includes(i.id) ? "currentColor" : "none"} aria-hidden="true" /></button></li>)}</ol>
  </div>;
}
