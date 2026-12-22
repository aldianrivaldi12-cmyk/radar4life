import { useState } from "react";
import { CAT_STYLE } from "./catStyle";
import { cat6Of } from "./categories";
import { type Item, effectiveType } from "./lib";
import { bearingDeg, compassWord, type LatLng } from "./radar";
import { priceTag } from "./priceTag";
import { TagText } from "./PriceTile";

/** The picture of a post that has no photo of its own: its price, large, on our radar. The gold line points the true way from you, so it is
 *  drawn information, never a stand-in photo. Online offers carry the shop's own icon instead of a direction. */
export function Poster({ item, me, end, big }: { item: Item; me: LatLng; end?: string | null; big?: boolean }) {
  const [bad, setBad] = useState(false), t = priceTag(item.valueLabel, item.title);
  if (!t) return null;
  const I = CAT_STYLE[cat6Of(item)].Icon, near = !item.online && item.distanceMiles != null && item.distanceMiles > 0.05, deg = near ? bearingDeg(me, item) : 0, a = (deg * Math.PI) / 180;
  const logo = item.logoUrl ?? (item.brandDomain ? `/api/brand/${item.brandDomain}` : null), x = 100 + Math.sin(a) * 62, y = 100 - Math.cos(a) * 62;
  return (
    <span className={`fxPoster k-${effectiveType(item)}${big ? " huge" : ""}${near ? "" : " net"}`}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {[28, 52, 76, 100, 124, 150].map(r => <circle key={r} className="r" cx="100" cy="100" r={r} />)}
        {Array.from({ length: 36 }, (_, k) => { const b = (k * Math.PI) / 18, q = k % 9 === 0 ? 86 : 92; return <path key={k} className="k" d={`M${(100 + Math.sin(b) * q).toFixed(1)} ${(100 - Math.cos(b) * q).toFixed(1)}L${(100 + Math.sin(b) * 97).toFixed(1)} ${(100 - Math.cos(b) * 97).toFixed(1)}`} />; })}
        {near && <><path className="b" d={`M100 100L${(100 + Math.sin(a - 0.34) * 100).toFixed(1)} ${(100 - Math.cos(a - 0.34) * 100).toFixed(1)}A100 100 0 0 1 ${(100 + Math.sin(a + 0.34) * 100).toFixed(1)} ${(100 - Math.cos(a + 0.34) * 100).toFixed(1)}Z`} /><path className="g" d={`M100 100L${x.toFixed(1)} ${y.toFixed(1)}`} /><circle className="m" cx="100" cy="100" r="5" /><circle className="p" cx={x} cy={y} r="8" /></>}
      </svg>
      {!near && <span className="fxMark" aria-hidden="true">{logo && !bad ? <img src={logo} alt="" loading="lazy" onError={() => setBad(true)} /> : <I size={34} strokeWidth={1.7} />}</span>}
      <span className="fxBig"><TagText t={t} />{near && <small>{item.distanceMiles!.toFixed(1)} mi {compassWord(deg)}</small>}</span>
      {end && <em>{end}</em>}
    </span>
  );
}
