import { useRef, useState } from "react";
import { type Item, formatAgo, formatCheckedDate, formatPostedDate, formatUpdatedDate, isFreeWithSpend, isOfficialFeedSource, isStanding, officialEnd, heatVote, myHeat, heatOf, formatStart, licenceLink, navigate, confirmValid, useConfirmed, trackOut } from "./lib";
import { useAccount, vote } from "./account";
import { Flame, Snowflake, Share2, Bookmark, Navigation, Gift, Ticket, Tag, Percent, CalendarDays, BadgeCheck, Database, Link2, Globe, Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { shareOffer } from "./share";
import { LiveLeft } from "./live";
import { bump as likeCat } from "./smart";
import { openState } from "./hours";
import { pinFor, pinSvg } from "./mapPins";
import { CAT_TONE, colorFor, kindOf } from "./topics";
import { isFamilyItem } from "./categories";

// Card density: "Compact" fits more offers on a phone screen. Kept on this device only.
const readDense = () => { try { return localStorage.getItem("r4l_dense") === "1"; } catch { return false; } };
if (typeof document !== "undefined" && readDense()) document.documentElement.dataset.dense = "1";
// Where an item comes from, in words a visitor understands.
const SOURCE_WORDS: Record<string, string> = { curated: "by our team", manual: "by our team", community: "from a visitor's tip", osm: "from OpenStreetMap", openactive: "from the organiser's timetable", ticketmaster: "from Ticketmaster" };

export function DensityToggle() {
  const [dense, setDense] = useState(readDense);
  const flip = () => {
    const on = !dense; setDense(on);
    if (on) document.documentElement.dataset.dense = "1"; else delete document.documentElement.dataset.dense;
    try { localStorage.setItem("r4l_dense", on ? "1" : "0"); } catch { /* storage can be blocked; the choice then lasts until reload */ }
  };
  return <button type="button" className={"pill dense" + (dense ? " on" : "")} aria-pressed={dense} onClick={flip}>Compact view</button>;
}
// Every offer without its own photo gets a stock photo from its category pool (a different one per offer); real photos always show.
export function artIds(list: Item[]): Set<number> {
  const ok = new Set<number>();
  for (const i of list) ok.add(i.id); // also those with their own photo, in case that file no longer loads
  return ok;
}
// Where an offer came from, in words anyone understands: official feed, checked by us, or posted by the business.
const PROV: Record<string, [string, LucideIcon, string]> = {
  openactive: ["Official feed", Database, "open"], osm: ["Official feed", Database, "open"],
  ticketmaster: ["Official feed", Link2, "feed"], awin: ["Official feed", Link2, "feed"], tickts: ["Official feed", Link2, "feed"],
  community: ["Posted by the business", BadgeCheck, "biz"],
  business: ["Posted by the business", BadgeCheck, "biz"],
};
const provOf = (source: string): [string, LucideIcon, string] => PROV[source] ?? ["Checked by us", BadgeCheck, "hand"];
const ART: Record<string, string> = { free: "#1fc98b", coupons: "#ffd467", deals: "#4c9bff", clearance: "#ff8a3d", events: "#c08cff" };
const ICON: Record<string, LucideIcon> = { free: Gift, coupons: Ticket, deals: Tag, clearance: Percent, events: CalendarDays };
const LABEL: Record<string, string> = { free: "Free", coupons: "Coupon", deals: "Deal", clearance: "Clearance", events: "Event" };


// A steady colour per place, so two cards from different shops never look alike even without a photo.
const hueOf = (n: string) => { let h = 0; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 360; return h; };
const monogram = (n: string) => {
  const w = n.replace(/\(.*?\)/g, "").replace(/['’]/g, "").replace(/[^A-Za-z0-9£ ]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (w.length === 1 && /^[A-Z0-9]{2,4}$/.test(w[0])) return w[0]; // HMV, IKEA, BT
  return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? "?").slice(0, 2)).toUpperCase();
};

export function Card({ item, now, saved, reported, active, idx, art: _allowArt = true, reason, startOpen = false, onSave: save0, onReport }: {
  item: Item; now: number; saved: boolean; reported: boolean; active?: boolean; hero?: boolean; idx?: number; art?: boolean; reason?: string; startOpen?: boolean; onSave: () => void; onReport: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const onSave = () => { if (!saved) likeCat(item.category, 3); save0(); };
  const acct = useAccount();
  const [counts, setCounts] = useState<{ worked: number; failed: number } | null>(null);
  const [voteErr, setVoteErr] = useState("");
  const conf = useConfirmed();
  const [confN, setConfN] = useState<number | null>(null);
  const confirmedN = confN ?? item.confirmed ?? 0, iConfirmed = conf.ids.includes(item.id);
  const sayValid = async () => { conf.add(item.id); const n = await confirmValid(item.id); if (n !== null) setConfN(n); };
  const [heat, setHeat] = useState({ hot: item.hot ?? 0, cold: item.cold ?? 0, mine: myHeat(item.id) as 0 | 1 | -1 });
  const rate = async (v: 1 | -1) => { const r = await heatVote(item.id, v); if (r) setHeat(r); };
  const [photoBad, setPhotoBad] = useState(false);
  const [open, setOpen] = useState(startOpen);
  const mine = acct.votes[item.id];
  const votable = item.online || item.type === "coupons";
  const worked = counts?.worked ?? item.worked, failed = counts?.failed ?? item.failed;
  const cast = async (r: "works" | "failed") => {
    if (!acct.user) { navigate("/me"); return; }
    try { setCounts(await vote(item.id, r)); setVoteErr(""); } catch (e) { setVoteErr(e instanceof Error ? e.message : "Could not save your vote"); }
  };
  const code = /^code\s+(\S+)/i.exec(item.valueLabel)?.[1];
  const copy = () => { try { navigator.clipboard.writeText(code!).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); } catch { /* clipboard blocked */ } };
  const end = officialEnd(item);
  const left = end != null ? end - now : Infinity;
  const tone = left < 3600 ? "hot" : left < 10800 ? "warm" : "cool";
  const box = useRef<HTMLElement>(null);
  const Icon = ICON[item.type] ?? Tag;
  // Official og:image first, then verified venue photo; no generic stock category covers (missing => clean text card).
  const realUrl = item.ogImageUrl || item.imageUrl;
  const real = !!realUrl && !photoBad;
  const kind = kindOf(item);
  const [cb, ci, ca] = colorFor(kind, item.category);
  // The place's own website, or the official offer page; never the map data page it was found on.
  const site = item.website ?? (item.sourceUrl && !/openstreetmap\.org/.test(item.sourceUrl) ? item.sourceUrl : null);
  const photo = real;
  const [logoBad, setLogoBad] = useState(false);
  const logo = !photo && item.brandDomain && !logoBad ? `/api/brand/${item.brandDomain}` : null;
  const ogDomain = (() => {
    if (!item.ogImageUrl || !site) return null;
    try { return new URL(site).hostname.replace(/^www\./i, ""); } catch { return null; }
  })();
  const hasMono = /[A-Za-z0-9]/.test(item.placeName ?? "");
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
  const value = item.valueLabel ? <strong>{item.valueLabel}</strong> : null;
  const metaEl = <span>{isStanding(item) ? "Always free to visit" : item.source === "business" ? (<>{end != null ? <LiveLeft end={end} now={now} /> : null}{item.postedAt ? ` · ${formatPostedDate(item.postedAt)}` : ""}{item.humanVerified && item.checkedAt > 0 ? ` · ${formatCheckedDate(item.checkedAt)}` : ""}</>) : end == null ? (isOfficialFeedSource(item.source) ? formatUpdatedDate(item.checkedAt) : formatCheckedDate(item.checkedAt)) : item.startAt > now ? (isEvent ? `Starts ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : formatStart(item.startAt)) : <LiveLeft end={end} now={now} />}{item.more ? ` · +${item.more} more` : ""}</span>;
  // Shop and coupon offers without a photo get a clean ticket face instead of an empty picture box.
  const mz = item.online && !photo && !isEvent;
  const mzVal = code ? (/(?:£\d+(?:\.\d+)?|\d{1,3}\s?%)(?:\s?off)?/i.exec(item.title)?.[0] ?? null) : item.valueLabel;
    return (
    <article ref={box} className={"oc f-" + item.type + " " + tone + ` t-${CAT_TONE[item.category] ?? "mint"}` + (active ? " active" : "") + (open ? " open" : "") + (photo ? " hasph" : "") + (mz ? " mz" : "") + (item.sponsored && !item.online ? " featured" : "")} id={`offer-${item.id}`} {...swipe} style={{ ...(dx ? { transform: `translateX(${dx}px) rotate(${dx / 60}deg)`, transition: "none" } : {}), "--n": idx, "--c": ART[item.type] ?? "#1fc98b", "--cb": cb, "--ci": ci, "--ca": ca } as React.CSSProperties}>
      {dx > 0 && <span className={"swipeHint" + (dx > 84 ? " go" : "")} aria-hidden="true"><Bookmark size={14} fill={dx > 84 ? "currentColor" : "none"} />{saved ? (dx > 84 ? "Release to remove" : "Remove") : dx > 84 ? "Release to save" : "Save"}</span>}
      <button type="button" className="ocMain" onClick={() => {
        if (!open) {
          likeCat(item.category);
          requestAnimationFrame(() => box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
        }
        setOpen(o => !o);
      }} aria-expanded={open}>
        {mz && <>
          <span className="mzBand" style={{ ["--h" as string]: hueOf(item.placeName) }} aria-hidden="true">
            <span className="mzTile">{logo ? <img className="mzLogo" src={logo} alt="" loading="lazy" decoding="async" onError={() => setLogoBad(true)} /> : <b>{monogram(item.placeName)}</b>}</span>
            {mzVal && <span className="mzVal">{mzVal}</span>}
          </span>
          <span className="mzHead"><span className="mzBrand"><i>{item.placeName}</i></span></span>
          <b className="mzTitle">{item.title}</b>
          <span className="mzChips">
            {code && <i className="mzChip code">Code {code}</i>}
            {(item.sponsored || item.affiliate) && <i className="mzChip ad">{item.sponsored ? "Sponsored" : "Ad · affiliate link"}</i>}
            {isFreeWithSpend(item) && <i className="mzChip">Free with spend</i>}
          </span>
          <span className="mzMeta">{metaEl}</span>
        </>}
        <span hidden={mz} className={"ocThumb" + (!photo && !isEvent && item.online && hasMono ? " mono" : "")} style={{ ["--a" as string]: ART[item.type] ?? "#1fc98b", ["--h" as string]: hueOf(item.placeName) }}>
          {photo ? <img src={realUrl!} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setPhotoBad(true)} />
            : logo && !isEvent ? <img className="ocLogo" src={logo} alt="" loading="lazy" decoding="async" onError={() => setLogoBad(true)} />
            : isEvent ? null : !item.online ? <span className="ocPin" aria-hidden="true" dangerouslySetInnerHTML={{ __html: pinSvg(pinFor(kind, item)) }} /> : hasMono ? <span className="ocMono" aria-hidden="true">{monogram(item.placeName)}<Icon size={13} className="ocMi" /></span> : <Icon size={28} aria-hidden="true" />}
          {isEvent && <span className={"ocDate" + (photo ? "" : " big")} aria-hidden="true"><small>{d.toLocaleDateString("en-GB", { weekday: "short" })}</small>{d.getDate()}</span>}
          {photo && <span className="ocKi" aria-hidden="true"><Icon size={13} /></span>}
          {pct && <span className="ocPct" aria-hidden="true">-{pct}%</span>}
        </span>
        <span className="ocBody" hidden={mz}>
          <span className="ocTop">
            <i className="ocKind">{isFreeWithSpend(item) ? "Free with spend" : (LABEL[item.type] ?? item.type)}</i>
            {(() => { const [t, I, k] = provOf(item.source); return <i className={"ocSrc s-" + k} title={t}><I size={11} aria-hidden="true" />{t}</i>; })()}
            {isFamilyItem(item) && <i className="ocWhy">Family</i>}
            {(item.sponsored || item.affiliate) && <i className="ocAd">{item.sponsored ? "Sponsored" : "Ad"}</i>}
            {reason && <i className="ocWhy">{reason}</i>}
            {heatOf(heat) >= 3 && <i className="ocHot"><Flame size={11} aria-hidden="true" />{heatOf(heat)}</i>}
          </span>
          <b className="ocTitle">{item.title}</b>
          <span className="ocMeta">
            {value}
            {metaEl}
          </span>
          <span className="ocWhere">{item.online ? `${/\bin[- ]store\b/i.test(item.title) ? "In store" : "Online"} · ${item.placeName}` : item.placeName}{item.distanceMiles != null ? ` · ${item.distanceMiles.toFixed(1)} mi` : ""}{hrs ? ` · ${hrs.open ? "Open" : "Closed"}` : ""}</span>
        </span>
      </button>
      {!mz && <button className={"bm" + (saved ? " on" : "")} onClick={onSave} aria-label={saved ? "Remove from saved" : "Save this offer"} aria-pressed={saved}><Bookmark size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" /></button>}
      {mz && <div className="mzAct">
        {code ? <button type="button" className={"mzMain" + (copied ? " ok" : "")} onClick={copy} aria-label={`Copy code ${code}`}>{copied ? "Copied" : "Copy code"}</button>
          : item.sourceUrl ? <a className="mzMain" onClick={() => trackOut(item.source)} href={item.sourceUrl} target="_blank" rel={item.affiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"}>Open offer</a> : <button type="button" className="mzMain" onClick={() => setOpen(o => !o)}>Details</button>}
        <button type="button" className={"mzSave" + (saved ? " on" : "")} onClick={onSave} aria-pressed={saved}><Bookmark size={15} fill={saved ? "currentColor" : "none"} aria-hidden="true" /> {saved ? "Saved" : "Save"}</button>
      </div>}
      {!mz && code && <button type="button" className={"fCode" + (copied ? " ok" : "")} onClick={copy} aria-label={`Copy code ${code}`}><span>{code}</span><em>{copied ? "Copied" : "Copy code"}</em></button>}
      <div className="offerBody">
        {open && <>
        {(heat.hot > 0 || heat.cold > 0) && (
          <div className="heatRow" role="group" aria-label="Is this a good offer?">
            <button type="button" className={"heatBtn hot" + (heat.mine === 1 ? " on" : "")} aria-pressed={heat.mine === 1} onClick={() => rate(1)}><Flame size={15} aria-hidden="true" /> Hot <b>{heat.hot}</b></button>
            <button type="button" className={"heatBtn cold" + (heat.mine === -1 ? " on" : "")} aria-pressed={heat.mine === -1} onClick={() => rate(-1)}><Snowflake size={15} aria-hidden="true" /> Cold <b>{heat.cold}</b></button>
          </div>
        )}
        <div className="o3act">
          {!item.online && <a className="o3main" href={`https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}`} target="_blank" rel="noopener noreferrer"><Navigation size={15} aria-hidden="true" /> Directions</a>}
          {!item.online && site && <a className="o3dir" onClick={() => trackOut(item.source)} href={site} target="_blank" rel={item.sponsored ? "sponsored noopener noreferrer" : "noopener noreferrer nofollow"}><Globe size={15} aria-hidden="true" /> Website</a>}
          {!item.online && !site && <a className="o3dir" href={`https://www.google.com/search?q=${encodeURIComponent(`${item.placeName ?? item.title} ${item.postcode ?? ""}`.trim())}`} target="_blank" rel="noopener noreferrer nofollow"><Search size={15} aria-hidden="true" /> Search online</a>}
          {!mz && item.online && item.sourceUrl && <a className="o3main" onClick={() => trackOut(item.source)} href={item.sourceUrl} target="_blank" rel={item.affiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"}>Open offer</a>}
        </div>
        {hrs && <div className={"hrs " + (hrs.open ? "yes" : "no")}>{hrs.text}</div>}
        {photo && <div className="trust">{ogDomain ? `Preview image from ${ogDomain}` : item.imagePage?.endsWith("#nearby") ? "Photo taken nearby." : "Photo of this place."}</div>}
        {(item.sponsored || item.affiliate) && <div className="tags">{item.sponsored ? "Sponsored" : ""}{item.sponsored && item.affiliate ? " · " : ""}{item.affiliate ? "Ad" : ""}</div>}
        <div className="trust">
          {item.source === "business"
            ? (item.humanVerified && item.checkedAt > 0
              ? <>Posted by the business · {formatCheckedDate(item.checkedAt)}</>
              : <>Posted by the business{item.postedAt ? ` · ${formatPostedDate(item.postedAt)}` : ""}</>)
            : <>{isOfficialFeedSource(item.source) ? "Updated" : "Checked"} {formatAgo(item.checkedAt, now)}{SOURCE_WORDS[item.source] ? ` ${SOURCE_WORDS[item.source]}` : ""}{item.sourceUrl && <>. <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">See the source</a></>}</>}
        </div>
        {item.branch && <div className="trust">This is the nearest branch we know of (OpenStreetMap). A few branches do not take part, so check before you travel.</div>}
        {item.hours && !item.online && <div className="trust">Opening hours (OpenStreetMap): {item.hours}. Holidays may differ.</div>}
        {votable && (worked > 0 || failed > 0) && <div className="trust">{worked} said it worked{failed > 0 ? `, ${failed} said it did not` : ""}</div>}
        {item.affiliate && <div className="trust">Ad, affiliate link: we may earn a commission if you buy. It never changes your price.</div>}
        {votable && acct.enabled && (
          <div className="acts votes">
            <button className={"vote" + (mine === "works" ? " picked" : "")} onClick={() => cast("works")} aria-pressed={mine === "works"}>Worked</button>
            <button className={"vote" + (mine === "failed" ? " picked" : "")} onClick={() => cast("failed")} aria-pressed={mine === "failed"}>Did not work</button>
          </div>
        )}
        {confirmedN > 0 && <div className="trust">{confirmedN} {confirmedN === 1 ? "person" : "people"} said it is still valid</div>}
        {voteErr && <div className="trust" role="alert">{voteErr}</div>}
        <div className="acts">
          <button type="button" className="ghost" onClick={() => {
            setShareNote("Preparing…");
            shareOffer(item, now)
              .then(res => {
                setShareNote(res === "shared" ? "Shared!" : res === "downloaded" ? "Saved image" : "");
                if (res !== "cancelled") setTimeout(() => setShareNote(""), 2500);
              })
              .catch(() => { setShareNote("Share failed"); setTimeout(() => setShareNote(""), 2500); });
          }} aria-label="Share this offer"><Share2 size={15} /> {shareNote || "Share to Stories"}</button>
          <button className="ghost" disabled={iConfirmed || reported} onClick={sayValid}>{iConfirmed ? "Thanks" : "Still valid?"}</button>
          <button className="ghost" disabled={reported} onClick={onReport}>{reported ? "Reported, thanks" : "Not valid?"}</button>
        </div>
        {real && !item.ogImageUrl && item.imagePage && (item.imageCredit && item.imageLicence
          ? <div className="trust">Photo: <a href={item.imagePage} target="_blank" rel="noopener noreferrer">{item.imageCredit}</a>, {licenceLink(item.imageLicence) ? <a href={licenceLink(item.imageLicence)!} target="_blank" rel="noopener noreferrer">{item.imageLicence}</a> : item.imageLicence}, via Wikimedia Commons</div>
          : item.imageCredit
          ? <div className="trust">Photo: <a href={item.imagePage} target="_blank" rel="noopener noreferrer">{item.imageCredit}</a>, <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 2.0</a>, via Geograph</div>
          : <div className="trust"><a href={item.imagePage} target="_blank" rel="noopener noreferrer">{item.imagePage.endsWith("#nearby") ? "Nearby photo" : "Photo"}: Wikimedia Commons</a></div>)}
        </>}
      </div>
    </article>
  );
}
