import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, ExternalLink, MapPin, MessageCircle, Navigation, X } from "lucide-react";
import type { Deck } from "./feed";
import { whenLine } from "./feed";
import { threadPath } from "./talk";
import { shortTitle } from "./priceTag";
import { type Item, navigate, trackOut } from "./lib";
import type { LatLng } from "./radar";
import { Poster } from "./Poster";
import { Go } from "./Go";
import { comingUp, daysTo } from "./season";
import { ukClock } from "./today";

const KEY = "r4l_told";
const seenAll = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string>; } catch { return {}; } };
const Cover = ({ i }: { i: Item }) => { const [bad, setBad] = useState(false), src = i.ogImageUrl || i.imageUrl; return src && !bad ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBad(true)} /> : null; };

/** The row of round doors above the Feed. A gold ring means you have not looked today. */
export function StoryRow({ decks, now, onOpen }: { decks: Deck[]; now: number; onOpen: (k: number) => void }) {
  const day = ukClock(now).date, seen = seenAll(), m = comingUp(now, 1)[0], d = m ? daysTo(m, now) : 0;
  if (!decks.length) return null;
  return (
    <ul className="stRow">
      {decks.map((k, n) => { const pic = k.items.find(i => i.ogImageUrl || i.imageUrl); return (
        <li key={k.id}><button type="button" className={seen[k.id] === day ? "seen" : ""} onClick={() => onOpen(n)}><span className={"stDisc d-" + k.id}><b>{k.id === "five" ? "5" : k.items.length}</b>{pic && k.id !== "five" && <Cover i={pic} />}</span>{k.name}</button></li>); })}
      {m && <li><Go to="/season" go={navigate}><span className="stDisc d-date">{d > 0 ? <b>{d}<i>{d === 1 ? "day" : "days"}</i></b> : <CalendarDays size={24} aria-hidden="true" />}</span>{d > 0 ? "to " : ""}{m.name.replace(/ \(expected\)$/, "").replace(/ (Day|Sunday)$/, "").replace(/^Read your meter$/, "Meter day")}</Go></li>}
    </ul>
  );
}

function Slide({ i, me, now, saved, onSave, leave }: { i: Item; me: LatLng; now: number; saved: boolean; onSave: () => void; leave: (p: string) => void }) {
  const [bad, setBad] = useState(false), src = !bad && (i.ogImageUrl || i.imageUrl), when = whenLine(i, now), site = i.website ?? (i.sourceUrl && !/openstreetmap\.org/.test(i.sourceUrl) ? i.sourceUrl : null);
  return (
    <div className="stCard">
      <div className="stPic">{src ? <><img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBad(true)} /><span className="stTag"><Poster item={i} me={me} /></span></> : <Poster item={i} me={me} big />}</div>
      <div className="stTxt">
        <h2>{shortTitle(i)}</h2>
        <p>{when && <span className={"fxWhen t-" + when.tone}><Clock size={16} aria-hidden="true" />{when.text}</span>}<span className="fxWhen"><MapPin size={16} aria-hidden="true" />{i.online ? `${i.placeName.split(",")[0]}, online` : `${i.placeName.split(",")[0]}${i.distanceMiles != null ? `, ${i.distanceMiles.toFixed(1)} mi` : ""}`}</span>{(i.affiliate || i.sponsored) && <em>Ad</em>}</p>
      </div>
      <div className="stDo">
        {i.online ? site && <a className="go" href={site} target="_blank" rel={i.affiliate || i.sponsored ? "sponsored noopener noreferrer" : "noopener noreferrer nofollow"} onClick={() => trackOut(i.source)}><ExternalLink size={18} aria-hidden="true" />Open the offer</a>
          : <a className="go" href={`https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`} target="_blank" rel="noopener noreferrer" onClick={() => trackOut("story-go")}><Navigation size={18} aria-hidden="true" />Take me there</a>}
        <button type="button" aria-label={saved ? "Remove from saved" : "Save"} aria-pressed={saved} className={saved ? "on" : ""} onClick={onSave}><Bookmark size={20} fill={saved ? "currentColor" : "none"} aria-hidden="true" /></button>
        <button type="button" aria-label="Details and comments" onClick={() => leave(threadPath(`item:${i.id}`))}><MessageCircle size={20} aria-hidden="true" /></button>
      </div>
    </div>
  );
}

/** One deck, full screen: tap or swipe. It never moves on by itself, and it ends. */
export function Stories({ decks, start, me, now, isSaved, onSave, onClose, children }: { decks: Deck[]; start: number; me: LatLng; now: number; isSaved: (id: number) => boolean; onSave: (i: Item) => void; onClose: () => void; children: React.ReactNode }) {
  const [d, setD] = useState(start), [k, setK] = useState(0), [dx, setDx] = useState(0), deck = decks[d], n = deck.items.length, done = k >= n, next = decks[d + 1], box = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  // The phone's own Back closes the story, not the Feed behind it.
  useEffect(() => {
    window.history.pushState({ ...(window.history.state as object | null), story: 1 }, "");
    const pop = () => { gone.current = true; onClose(); };
    window.addEventListener("popstate", pop); document.documentElement.classList.add("noScroll"); box.current?.focus();
    return () => { window.removeEventListener("popstate", pop); document.documentElement.classList.remove("noScroll"); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const close = useCallback(() => { if (!gone.current) window.history.back(); }, []);
  const leave = (p: string) => { gone.current = true; window.history.replaceState({ n: ((window.history.state as { n?: number } | null)?.n ?? 0) + 1 }, "", p); window.dispatchEvent(new PopStateEvent("popstate")); window.scrollTo(0, 0); };
  const go = useCallback((by: number) => { setDx(0); setK(x => Math.max(0, Math.min(n, x + by))); }, [n]);
  useEffect(() => { if (done) { try { localStorage.setItem(KEY, JSON.stringify({ ...seenAll(), [deck.id]: ukClock(now).date })); } catch { /* private mode */ } } }, [done, deck.id, now]);
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); }; window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, [close, go]);
  const drag = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const touch = {
    onPointerDown: (e: React.PointerEvent) => { if ((e.target as Element).closest("a,button,input,textarea")) return; drag.current = { x: e.clientX, y: e.clientY, on: false }; },
    onPointerMove: (e: React.PointerEvent) => { const g = drag.current; if (!g) return; const mx = e.clientX - g.x; if (!g.on && Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(e.clientY - g.y)) { g.on = true; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); } if (g.on) setDx(mx); },
    onPointerUp: (e: React.PointerEvent) => { const g = drag.current; drag.current = null; if (!g) return; const mx = e.clientX - g.x, my = e.clientY - g.y;
      if (g.on) { if (Math.abs(mx) > 56) go(mx < 0 ? 1 : -1); else setDx(0); return; }
      if (my > 90) { close(); return; }
      if (Math.abs(my) < 12 && (e.target as Element).closest(".stPic,.stTxt") && box.current) { const r = box.current.getBoundingClientRect(); go(e.clientX - r.left < r.width * 0.32 ? -1 : 1); } },
    onPointerCancel: () => { drag.current = null; setDx(0); },
  };
  return createPortal(
    <div className="st" role="dialog" aria-modal="true" aria-label={deck.name}>
      <div className="stIn" ref={box} tabIndex={-1} {...touch}>
        <div className="stBars" aria-hidden="true">{deck.items.map((i, x) => <i key={i.id} className={x < k ? "past" : x === k ? "on" : ""} />)}</div>
        <header><span><b>{deck.name}</b><small>{done ? "That is all" : `${k + 1} of ${n}. ${deck.line}`}</small></span><button type="button" aria-label="Close" onClick={close}><X size={24} aria-hidden="true" /></button></header>
        <div className="stStage" style={dx ? { transform: `translateX(${dx}px) rotate(${dx / 40}deg)`, transition: "none" } : undefined}>
          {!done ? <Slide key={deck.items[k].id} i={deck.items[k]} me={me} now={now} saved={isSaved(deck.items[k].id)} onSave={() => onSave(deck.items[k])} leave={leave} />
            : <div className="stEnd"><Check size={34} aria-hidden="true" /><h2>{deck.id === "five" ? "You have seen today’s five" : "You are up to date"}</h2><p>{deck.id === "five" ? "A new five tomorrow morning." : "This list changes as offers come and go."}</p>
              {deck.id === "five" && next && children}
              {next ? <button type="button" className="go" onClick={() => { setD(d + 1); setK(0); }}>Next: {next.name}<ChevronRight size={18} aria-hidden="true" /></button> : children}
              <button type="button" onClick={close}>Back to the Feed</button></div>}
        </div>
        <button type="button" className="stSide l" aria-label="Previous" disabled={k === 0} onClick={() => go(-1)}><ChevronLeft size={26} aria-hidden="true" /></button>
        <button type="button" className="stSide r" aria-label="Next" disabled={done} onClick={() => go(1)}><ChevronRight size={26} aria-hidden="true" /></button>
      </div>
    </div>, document.body);
}
