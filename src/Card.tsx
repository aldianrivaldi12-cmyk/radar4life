import { useEffect, useRef, useState } from "react";
import { type Item, formatAgo, formatStart, navigate, trackOut, tripFor, wantTrip } from "./lib";
import { useAccount, vote } from "./account";
import { Share2, Bookmark, Navigation, Gift, Ticket, Tag, Percent, CalendarDays } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { shareOffer } from "./share";
import { LiveLeft } from "./live";
import { bump as likeCat } from "./smart";
import { openState } from "./hours";
import { CAT_TONE, KIND_PHOTOS, PHOTOS, colorFor, kindOf } from "./topics";

// Card density: "Compact" fits more offers on a phone screen. Kept on this device only.
const readDense = () => { try { return localStorage.getItem("r4l_dense") === "1"; } catch { return false; } };
if (typeof document !== "undefined" && readDense()) document.documentElement.dataset.dense = "1";
export function DensityToggle() {
  const [dense, setDense] = useState(readDense);
  const flip = () => {
    const on = !dense; setDense(on);
    if (on) document.documentElement.dataset.dense = "1"; else delete document.documentElement.dataset.dense;
    try { localStorage.setItem("r4l_dense", on ? "1" : "0"); } catch { /* storage can be blocked; the choice then lasts until reload */ }
  };
  return <button type="button" className={"pill dense" + (dense ? " on" : "")} aria-pressed={dense} onClick={flip}>Compact view</button>;
}
// A stand-in illustration repeated on every card of a category looks cheap, so only the first card of each kind gets one; real photos always show.
export function artIds(list: Item[]): Set<number> {
  const seen = new Set<string>(), ok = new Set<number>();
  for (const i of list) { if (i.imageUrl) continue; const k = kindOf(i) + "|" + i.category; if (!seen.has(k)) { ok.add(i.id); seen.add(k); } } // a real photo never needs the stand-in; if it fails to load, no stand-in either
  return ok;
}
const ART: Record<string, string> = { free: "#1fc98b", coupons: "#ffd467", deals: "#4c9bff", clearance: "#ff8a3d", events: "#c08cff" };
const ICON: Record<string, LucideIcon> = { free: Gift, coupons: Ticket, deals: Tag, clearance: Percent, events: CalendarDays };
const LABEL: Record<string, string> = { free: "Free", coupons: "Coupon", deals: "Deal", clearance: "Clearance", events: "Event" };


export function Card({ item, now, saved, reported, active, idx, art: allowArt = true, reason, onSave: save0, onReport }: {
  item: Item; now: number; saved: boolean; reported: boolean; active?: boolean; hero?: boolean; idx?: number; art?: boolean; reason?: string; onSave: () => void; onReport: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const onSave = () => { if (!saved) likeCat(item.category, 3); save0(); };
  const acct = useAccount();
  const [counts, setCounts] = useState<{ worked: number; failed: number } | null>(null);
  const [voteErr, setVoteErr] = useState("");
  const [photoBad, setPhotoBad] = useState(false);
  const [open, setOpen] = useState(false);
  const mine = acct.votes[item.id];
  const votable = item.online || item.type === "coupons";
  const worked = counts?.worked ?? item.worked, failed = counts?.failed ?? item.failed;
  const cast = async (r: "works" | "failed") => {
    if (!acct.user) { navigate("/me"); return; }
    try { setCounts(await vote(item.id, r)); setVoteErr(""); } catch (e) { setVoteErr(e instanceof Error ? e.message : "Could not save your vote"); }
  };
  const code = /^code\s+(\S+)/i.exec(item.valueLabel)?.[1];
  const copy = () => { try { navigator.clipboard.writeText(code!).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); } catch { /* clipboard blocked */ } };
  const left = item.endAt - now;
  const tone = left < 3600 ? "hot" : left < 10800 ? "warm" : "cool";
  const box = useRef<HTMLElement>(null);
  const [, bump] = useState(0);
  useEffect(() => {
    const on = () => bump(n => n + 1);
    window.addEventListener("r4l-trips", on);
    return () => window.removeEventListener("r4l-trips", on);
  }, []);
  useEffect(() => {
    if (item.online || !box.current || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { wantTrip(item.id); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [item.id, item.online]);
  const trip = item.online ? undefined : tripFor(item.id);
  const Icon = ICON[item.type] ?? Tag;
  const real = !!item.imageUrl && !photoBad;
  const kind = kindOf(item);
  const [cb, ci, ca] = colorFor(kind, item.category);
  const stock = !real && !item.online && allowArt ? (KIND_PHOTOS[kind] ?? PHOTOS[item.category]) : undefined;
  const [stockBad, setStockBad] = useState(false);
  const art = stock && !stockBad ? stock : undefined;
  const photo = real || !!art;
  const hrs = item.online ? null : openState(item.hours, now);
  // Each kind of offer has its own face: a ticket with the code for coupons, a date block for events, a price sticker for clearance.
  const pct = item.type === "clearance" ? /(\d{1,2})\s*%/.exec(item.valueLabel)?.[1] : undefined;
  const d = new Date(Math.max(item.startAt, now) * 1000);
  const isEvent = item.type === "events";
  // Swipe right on a touch screen to save, like a phone app. Vertical scrolling is left to the browser (touch-action: pan-y).
  const drag = useRef<{ x: number; y: number; on: boolean; dx: number } | null>(null);
  const moved = useRef(false);
  const [dx, setDx] = useState(0);
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => { if (e.pointerType !== "touch") return; drag.current = { x: e.clientX, y: e.clientY, on: false, dx: 0 }; moved.current = false; },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current; if (!d) return;
      const mx = e.clientX - d.x, my = e.clientY - d.y;
      if (!d.on) {
        if (mx > 12 && mx > Math.abs(my) * 1.4) { d.on = true; moved.current = true; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }
        else if (Math.abs(my) > 10 || mx < -12) { drag.current = null; return; }
      }
      if (d.on) { d.dx = Math.min(130, Math.max(0, mx)); setDx(d.dx); }
    },
    onPointerUp: () => { const d = drag.current; drag.current = null; if (d?.on && d.dx > 84) { onSave(); try { navigator.vibrate?.(12); } catch { /* no vibration on this device */ } } setDx(0); },
    onPointerCancel: () => { drag.current = null; setDx(0); },
    onClickCapture: (e: React.MouseEvent) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false; } },
  };
    return (
    <article ref={box} className={"offer o3 f-" + item.type + " " + tone + ` t-${CAT_TONE[item.category] ?? "mint"}` + (active ? " active" : "") + (open ? " open" : "") + (photo ? " hasph" : "") + (item.sponsored && !item.online ? " featured" : "")} id={`offer-${item.id}`} {...swipe} style={{ ...(dx ? { transform: `translateX(${dx}px) rotate(${dx / 60}deg)`, transition: "none" } : {}), "--n": idx, "--c": ART[item.type] ?? "#1fc98b", "--cb": cb, "--ci": ci, "--ca": ca } as React.CSSProperties}>
      {dx > 0 && <span className={"swipeHint" + (dx > 84 ? " go" : "")} aria-hidden="true"><Bookmark size={14} fill={dx > 84 ? "currentColor" : "none"} />{saved ? (dx > 84 ? "Release to remove" : "Remove") : dx > 84 ? "Release to save" : "Save"}</span>}
      <div className="o3hero">
      {photo && <><img className="bg" src={real ? item.imageUrl! : art} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => (real ? setPhotoBad(true) : setStockBad(true))} /><div className="shade" /></>}
        <div className="o3top">
          <span className={"lbl lbl-" + item.type}><Icon size={14} aria-hidden="true" />{LABEL[item.type] ?? item.type}</span>
          <span className="kind">{kind}</span>
          {(item.sponsored || item.affiliate) && <span className="adpill">{item.sponsored ? "Sponsored" : "Ad"}</span>}
          <button className={"bm" + (saved ? " on" : "")} onClick={onSave} aria-label={saved ? "Remove from saved" : "Save this offer"} aria-pressed={saved}><Bookmark size={19} fill={saved ? "currentColor" : "none"} aria-hidden="true" /></button>
        </div>
        {reason && <div className="whyPick"><span aria-hidden="true">✦</span> {reason}</div>}
        {pct && <span className="fStk" aria-hidden="true">-{pct}%</span>}
        <div className={isEvent ? "fRow" : undefined}>
          {isEvent && <div className="fDate" aria-hidden="true"><small>{d.toLocaleDateString("en-GB", { weekday: "short" })}</small><b>{d.getDate()}</b><small>{d.toLocaleDateString("en-GB", { month: "short" })}</small></div>}
          <h3>{item.title}</h3>
        </div>
        <div className="o3meta">{item.valueLabel && <b>{item.valueLabel}</b>}<span>{item.online && item.source === "curated" ? `Checked ${formatAgo(item.checkedAt, now)}` : item.startAt > now ? formatStart(item.startAt) : <LiveLeft end={item.endAt} now={now} />}{item.more ? ` · +${item.more} more ${item.more === 1 ? "time" : "times"}` : ""}</span></div>
        {code && <button type="button" className={"fCode" + (copied ? " ok" : "")} onClick={copy} aria-label={`Copy code ${code}`}><span>{code}</span><em>{copied ? "Copied" : "Copy"}</em></button>}
        {photo && <div className="pnote">{art ? "Illustration · not a photo of this place" : item.imagePage?.endsWith("#nearby") ? "Photo taken nearby" : "Photo of this place"}</div>}
        {hrs && <div className={"hrs " + (hrs.open ? "yes" : "no")}>{hrs.text}</div>}
        <div className="where">{item.logoUrl && <img className="vlogo" src={item.logoUrl} alt="" width={22} height={22} loading="lazy" decoding="async" />}{item.online ? `Online · ${item.placeName}` : item.placeName}{item.distanceMiles != null ? ` · ${item.distanceMiles.toFixed(1)} mi` : ""}{trip ? ` · ${trip.min >= 60 ? `${Math.floor(trip.min / 60)} h ${trip.min % 60} min` : `${trip.min} min`} ${trip.m === "walk" ? "walk" : "drive"}` : ""}</div>
      </div>
      <div className="offerBody">
        <div className="o3act">
          <button className="o3main" onClick={() => { if (!open) likeCat(item.category); setOpen(o => !o); }} aria-expanded={open}>{open ? "Less" : "Details"}</button>
          {!item.online && <a className="o3dir" href={`https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}`} target="_blank" rel="noopener noreferrer"><Navigation size={15} aria-hidden="true" /> Directions</a>}
          {item.sponsored && !item.online && item.website && <a className="o3dir" onClick={() => trackOut(item.source)} href={item.website} target="_blank" rel="sponsored noopener noreferrer">Website</a>}
          {item.online && item.sourceUrl && <a className="o3dir" onClick={() => trackOut(item.source)} href={item.sourceUrl} target="_blank" rel={item.affiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"}>Open offer</a>}
        </div>
        {open && <>
        {(item.sponsored || item.affiliate) && <div className="tags">{item.sponsored ? "Sponsored" : ""}{item.sponsored && item.affiliate ? " · " : ""}{item.affiliate ? "Ad" : ""}</div>}
        <div className="trust">
          Checked {formatAgo(item.checkedAt, now)} via {item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.source}</a> : item.source}
          {item.sourceScore != null ? `, ${item.sourceScore}% reliable` : ", new source"}
        </div>
        {item.hours && !item.online && <div className="trust">Opening hours (OpenStreetMap): {item.hours}. Holidays may differ.</div>}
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
          {!item.online && item.website && <a className="web" href={item.website} target="_blank" rel="noopener noreferrer nofollow">Visit website</a>}
          <button className="ghost" onClick={() => { shareOffer(item, now).catch(() => { /* share cancelled or unsupported */ }); }} aria-label="Share this offer"><Share2 size={15} /> Share</button>
          <button className="ghost" disabled={reported} onClick={onReport}>{reported ? "Reported, thanks" : "Not valid?"}</button>
        </div>
        {art && <div className="trust">Illustration: <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer">Unsplash</a></div>}
        {real && item.imagePage && <div className="trust"><a href={item.imagePage} target="_blank" rel="noopener noreferrer">{item.imagePage.endsWith("#nearby") ? "Nearby photo" : "Photo"}: Wikimedia Commons</a></div>}
        </>}
      </div>
    </article>
  );
}
