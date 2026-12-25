import { Say } from "./Say";
import { gain, Scene } from "./Scene";
import { readShops } from "./hunt";
import { type CSSProperties, useEffect, useState } from "react";
import { Bell, Bookmark, BookmarkCheck, ChevronRight, Handbag, HeartHandshake, Mail, MapPin, Trash2 } from "lucide-react";
import { CAT6_LIST } from "./categories";
import { CAT_STYLE } from "./catStyle";
import { Roll } from "./Deck";
import { Go } from "./Go";
import { type Item, formatCheckedDate, loadStats, navigate, peekStats, type useLocation, useSaved } from "./lib";
import { usePicks } from "./picks";
import { TagText } from "./PriceTile";
import { priceTag } from "./priceTag";
import { Solid } from "./Solid";
import { face, what } from "./steals";
import { SHOW } from "./yoursLook";
import "./rooms.css";

/* The pages that belong to the visitor (Saved, Account, Alerts) and Insights, 24 December 2026. Everything written here is read from the phone or from our live counts. */
const figure = (i: Item) => (priceTag(i.valueLabel, i.title) ? <TagText t={face(i).tag} /> : <b data-len="m">{i.type === "free" ? "Free" : "Deal"}</b>);

/** Saved: what the list is worth, or, while it is empty, three real offers in the hand to keep. */
export function SavedTop({ count, pence, onSave }: { count: number; pence: number; onSave: (id: number) => void }) {
  const picks = usePicks(3), [kept, setKept] = useState(0);
  if (count > 0 || kept) return (
    <header className="yrTop"><h1><Say>Your list</Say></h1>
      <div className="yrWorth"><span className="yrBig">{pence >= 100 ? <>£<Roll text={String(Math.floor(pence / 100))} /></> : <Roll text={String(count)} />}</span><p>{pence >= 100 ? <>could stay in your pocket, on {count} saved {count === 1 ? "offer" : "offers"}.</> : <>saved {count === 1 ? "offer" : "offers"}. We drop each one when it ends.</>}</p></div>
    </header>);
  return (
    <><Scene id="saved" title="Grab it before it goes" seal={{ big: "Tap", post: "to keep" }}><p>Your list stays on this phone. Each offer leaves when it ends.</p></Scene><div className="yrTop">
      {picks.list.length > 0 && <div className="yrHand">{picks.list.slice(0, 3).map((i, k) => (
        <button key={i.id} type="button" className="yrTicket" style={{ "--k": k, "--n": Math.min(3, picks.list.length), "--c": SHOW[k].c, "--on": SHOW[k].on } as CSSProperties} aria-label={`Save: ${what(i)}`} onClick={() => { setKept(i.id); onSave(i.id); }}>
          <Solid shape="yrPaper" deep={2} step={1.4} edge={["#00402d", "#87651c", "#6d2010"][k]} className="z-hand"><span className="rmFig">{figure(i)}</span><span className="yrWhat">{what(i)}</span><small>{i.placeName.split(",")[0]}</small><Bookmark size={22} aria-hidden="true" /></Solid></button>))}</div>}
      <Go to="/radar" go={navigate} className="yrGo">Find more near you</Go>
    </div></>);
}

/** Alerts: how one looks, with real offers. */
export function AlertsTop({ place }: { place: string }) {
  const picks = usePicks(3);
  return <><Scene id="alerts" title={`Psst. New around ${place}`} {...gain(picks.list[0] && face(picks.list[0]).tag)} seal={{ pre: "hear it", big: "first" }}><p>{picks.list[0] && <><b>{picks.list[0].placeName.split(",")[0]}</b>. </>}One alert every 30 minutes at most, no marketing.</p></Scene><div className="yrTop">
    {picks.list.length > 0 && <div className="yrPhone" role="img" aria-label="What an alert looks like"><small>What an alert looks like</small>{picks.list.slice(0, 3).map((i, k) => <div key={i.id} style={{ "--k": k } as CSSProperties}><i><Bell size={18} /></i><span><b>{what(i)}</b><em>{i.placeName.split(",")[0]}</em></span></div>)}</div>}
  </div></>;
}

/** Account, while there is no sign-in: what this phone keeps for you, and one button that forgets it. */
const mine = () => { try { return Object.keys(localStorage).filter(k => k.startsWith("r4l_") && !/^r4l_(admin|office)/.test(k)); } catch { return []; } };
export function ThisPhone({ geo }: { geo?: ReturnType<typeof useLocation> }) {
  const saved = useSaved(), [ask, setAsk] = useState(false), [done, setDone] = useState(false), n = saved.ids.length;
  const rows = [
    { to: "/radar", Icon: MapPin, c: "#006c4d", on: "#fff", t: "Your place", d: geo?.loc.label === "your location" ? "Where you are now" : geo?.loc.label ?? "Set it on the radar" },
    { to: "/saved", Icon: BookmarkCheck, c: "#c69a3f", on: "#0b1626", t: "Your list", d: n ? `${n} saved ${n === 1 ? "offer" : "offers"}` : "Nothing saved yet" },
    { to: "/hunt", Icon: Handbag, c: "#0b1626", on: "#fff", t: "Your shops", d: readShops().length ? `${readShops().length} chosen, first in the hunt` : "Choose the shops you love" },
    { to: "/alerts", Icon: Bell, c: "#44388a", on: "#fff", t: "Alerts", d: "Choose what you hear about" },
    { to: "/newsletter", Icon: Mail, c: "#17566b", on: "#fff", t: "Friday email", d: "One short email a week" },
    { to: "/submit", Icon: HeartHandshake, c: "#a8391f", on: "#fff", t: "Seen something?", d: "Send it in, we check it" },
  ];
  const forget = () => { for (const k of mine()) try { localStorage.removeItem(k); } catch { /* private mode */ } setDone(true); setTimeout(() => location.assign("/"), 1400); };
  return <div className="yr"><header className="yrTop"><h1><Say act="wide">Yours, on this phone</Say></h1><p>No account, no password. What you set here stays on this phone.</p></header>
    <nav className="yrRows" aria-label="Your things">{rows.map(r => <Go key={r.to} to={r.to} go={navigate} style={{ "--c": r.c, "--on": r.on } as CSSProperties}><i><r.Icon size={22} aria-hidden="true" /></i><span><b>{r.t}</b><small>{r.d}</small></span><ChevronRight size={20} aria-hidden="true" /></Go>)}</nav>
    <section className="yrForget" aria-live="polite">{done ? <p><b>Forgotten.</b> Taking you to a fresh start.</p> : ask ? <><p><b>Clear this phone?</b> Your place, list and choices go. Alerts stay on until you turn them off.</p><div><button type="button" className="yes" onClick={forget}>Yes, clear it</button><button type="button" onClick={() => setAsk(false)}>Keep it</button></div></>
      : <button type="button" onClick={() => setAsk(true)}><Trash2 size={18} aria-hidden="true" />Forget everything on this phone</button>}</section></div>;
}

/** Insights: the whole country in six bars. The longest is places, so each bar is measured against the largest and carries its own number. */
type Stats = { total: number; online: number; local: number; places?: number; forecourts?: number; lastChecked?: number; byCategory6?: Record<string, { local: number; online: number }> };
export function InsightsBoard() {
  const [s, setS] = useState<Stats | null>(peekStats as () => Stats | null), [bad, setBad] = useState(false), nf = (n: number) => n.toLocaleString("en-GB");
  useEffect(() => { void loadStats().then(d => { if (d) setS(d as Stats); else setBad(true); }); }, []);
  const by = s?.byCategory6, places = by?.places?.local ?? 0;
  const rows = by ? CAT6_LIST.filter(c => c.id !== "places").map(c => ({ c, local: by[c.id]?.local ?? 0, online: by[c.id]?.online ?? 0 })).sort((a, b) => b.local + b.online - a.local - a.online) : [];
  const top = Math.max(1, ...rows.map(r => r.local + r.online));
  return <div className="yr"><header className="yrTop"><h1><Say act="wide">Britain for less, in numbers</Say></h1><p>What is on the radar this minute. Counts only, no personal data.</p></header>
    {!s ? <p className="rmFoot">{bad ? "The numbers did not load. Please try again in a minute." : "Counting…"}</p> : <>
      <div className="inBig"><span className="yrBig"><Roll text={nf(places)} /></span><p><b>free places</b> to visit: museums, galleries, libraries and more.</p></div>
      <section aria-labelledby="inKind"><h2 id="inKind" className="abHead"><Say>And the offers</Say></h2>
        <p className="inKey"><i className="a" />To visit<i className="b" />Online</p>
        <ul className="inBars">{rows.map(({ c, local, online }, k) => { const I = CAT_STYLE[c.id].Icon; return <li key={c.id} style={{ "--k": k } as CSSProperties}><Go to={c.id === "money" ? "/savings" : c.to} go={navigate} aria-label={`${c.short}: ${local} to visit, ${online} online`}><I size={20} aria-hidden="true" /><b>{c.short}</b><strong>{nf(local + online)}</strong><span className="inBar">{local > 0 && <i className="a" style={{ width: `${(local / top) * 100}%` }} />}{online > 0 && <i className="b" style={{ width: `${(online / top) * 100}%` }} />}</span></Go></li>; })}</ul></section>
      {!!s.forecourts && <Go to="/fuel" go={navigate} className="inFuel"><span className="yrBig"><Roll text={nf(s.forecourts)} /></span><p><b>petrol stations</b> with their official price</p><ChevronRight size={20} aria-hidden="true" /></Go>}
      <p className="rmFoot">{s.lastChecked ? `${formatCheckedDate(s.lastChecked)}. ` : ""}Councils, charities and journalists may use these numbers with our name beside them. For figures of one town, write to <a href="mailto:hello@radar4life.com?subject=Figures%20for%20our%20area">hello@radar4life.com</a>.</p></>}
  </div>;
}
