import { hop, needle } from "./alive";
import { type CSSProperties, useState } from "react";
import { Bookmark, Navigation2, Scissors } from "lucide-react";
import { Go } from "./Go";
import { openState } from "./hours";
import { type Item, effectiveType, isFreeWithSpend, navigate, trackOut } from "./lib";
import { TagText } from "./PriceTile";
import { priceTag, shortTitle } from "./priceTag";
import { bearingDeg } from "./radar";
import { bump } from "./smart";
import { Solid } from "./Solid";
import { codeOf, face, what } from "./steals";
import { threadPath } from "./talk";
import { timeLine } from "./timeLine";

/*
  An offer looks like the thing it is (24 December 2026, owner: "nearly all in the same style, not easy to tell apart by what each is for").
  A code is a coupon you cut out, money off is a swing tag, a price is a shelf label, a free thing is a round stamp, a place near you is a stop on the way.
*/
export type SlipKind = "code" | "off" | "free" | "price";
export const slipKind = (i: Item): SlipKind => codeOf(i) ? "code" : effectiveType(i) === "free" && !isFreeWithSpend(i) ? "free" : /%|½|⅓|\boff\b|half price|\d for \d|save/i.test(`${i.valueLabel}`) || isFreeWithSpend(i) || !/[£\d]p?/.test(i.valueLabel) ? "off" : "price";
export const SLIPS: { id: SlipKind; name: string; sub: string }[] = [
  { id: "off", name: "Money off", sub: "Follow the link and pay less" },
  { id: "code", name: "Codes to copy", sub: "Paste one at the checkout" },
  { id: "free", name: "Free to claim", sub: "Nothing to pay, some have rules" },
  { id: "price", name: "Good prices", sub: "One thing, one low price" },
];
type P = { item: Item; now: number; saved: boolean; onSave: () => void };
const Keep = ({ saved, onSave }: { saved: boolean; onSave: () => void }) => <button type="button" className="spKeep" onClick={e => { hop(e.currentTarget.firstElementChild); onSave(); }} aria-label={saved ? "Remove from saved" : "Save this offer"} aria-pressed={saved}><Bookmark size={21} fill={saved ? "currentColor" : "none"} aria-hidden="true" /></button>;
const ad = (i: Item) => (i.sponsored ? "Sponsored" : i.affiliate ? "Ad" : null);

export function Slip({ item: i, now, saved, onSave }: P) {
  const k = slipKind(i), code = codeOf(i), [done, setDone] = useState(false), [noLogo, setNoLogo] = useState(false), t = priceTag(i.valueLabel, i.title) || code ? face(i).tag : null, a = ad(i), fig = t ? <TagText t={t} /> : <b data-len="l">{i.valueLabel || "Deal"}</b>;
  const copy = () => { try { void navigator.clipboard.writeText(code!).then(() => { setDone(true); setTimeout(() => setDone(false), 2200); }); } catch { /* the code can still be read */ } };
  return <article className={`sp sp-${k}`} id={`offer-${i.id}`}>
    {k === "code" && <Scissors className="spCut" size={20} aria-hidden="true" />}
    <Go to={threadPath(`item:${i.id}`)} go={navigate} className="spMain" onClick={() => bump(i.category)}>
      {k === "code" || k === "price" ? <span className="spFig">{fig}</span> : <Solid shape="spFig" deep={2} step={1.3} edge={k === "off" ? "#6d2010" : "#00402d"} className={`z-${k}`}>{fig}</Solid>}
      <span className="spTxt"><span className="spShop">{i.brandDomain && !noLogo && <img src={`/api/brand/${i.brandDomain}`} alt="" loading="lazy" decoding="async" onError={() => setNoLogo(true)} />}{i.placeName}{a && <u>{a}</u>}</span><b>{what(i)}</b><small>{timeLine(i, now)}</small></span>
    </Go>
    <div className="spDo">
      {code && <button type="button" className="spCode" onClick={copy} aria-label={`Copy code ${code}`}><span>{code}</span><em>{done ? "Copied" : "Copy"}</em></button>}
      {i.sourceUrl && <a className="spOpen" href={i.website ?? i.sourceUrl} target="_blank" rel={a ? "sponsored noopener noreferrer" : "noopener noreferrer"} onClick={() => trackOut(i.source)}>{code ? "Shop" : k === "free" ? "Claim it" : "Get it"}</a>}
      {i.online && i.website && i.sourceUrl && i.website !== i.sourceUrl && <a className="spRules" href={i.sourceUrl} target="_blank" rel="noopener noreferrer">The rules</a>}
      <Keep saved={saved} onSave={onSave} />
    </div>
  </article>;
}

/** A stop on the way: how far, which way (the arrow points to the true direction), then what it is. */
export function Stop({ item: i, now, saved, onSave, from, active, at, reason, loose }: P & { from: { lat: number; lng: number }; active?: boolean; at?: number; reason?: string; /** not one way, so no line between the stops */ loose?: boolean }) {
  const [bad, setBad] = useState(false), t = priceTag(i.valueLabel, i.title), h = i.online ? null : openState(i.hours, at ?? now), pic = !bad && (i.ogImageUrl || i.imageUrl), mi = i.distanceMiles, name = shortTitle(i), a = ad(i);
  return <article className={`wy k-${effectiveType(i)}${active ? " on" : ""}${loose ? " loose" : ""}`} id={`offer-${i.id}`}>
    <span className="wyFar">{mi != null ? <><b>{mi < 10 ? mi.toFixed(1) : Math.round(mi)}</b><small>{mi.toFixed(1) === "1.0" ? "mile" : "miles"}</small></> : <small>Online</small>}</span>
    <span className="wyDot" aria-hidden="true">{mi != null && <Navigation2 ref={needle} size={17} style={{ rotate: `${bearingDeg(from, i)}deg` } as CSSProperties} />}</span>
    <Go to={threadPath(`item:${i.id}`)} go={navigate} className="wyMain" onClick={() => bump(i.category)}>
      <b>{name}</b>{name === i.title && <span>{i.placeName}</span>}
      <small>{h && <em className={h.open ? "yes" : "no"}>{h.open ? (at ? "Open then" : "Open now") : at ? "Closed then" : "Closed now"}</em>}{timeLine(i, now)}{reason && <span>{reason}</span>}{a && <u>{a}</u>}</small>
    </Go>
    {!i.online && i.lat != null && <a className="wyGo" href={`https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`} target="_blank" rel="noopener noreferrer" aria-label={`Directions to ${i.placeName}`}>Take me there</a>}
    <span className="wyEnd">{pic && <img src={pic} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />}{t && <span className="wyFig"><TagText t={t} /></span>}</span>
    <Keep saved={saved} onSave={onSave} />
  </article>;
}
