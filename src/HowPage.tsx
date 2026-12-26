import { Say } from "./Say";
import { useEffect, useMemo, useRef, useState } from "react";
import { Baby, BadgeCheck, Bell, Bookmark, CalendarDays, CalendarHeart, ChevronRight, Dumbbell, Fuel, Globe, HandCoins, HeartHandshake, Landmark, LocateFixed, type LucideIcon, Map as MapIcon, MapPin, MessageCircle, MessagesSquare, PiggyBank, Radar, Route, Send, UserX } from "lucide-react";
import { Go } from "./Go";
import { HeadPic } from "./HeadPic";
import { headsOf } from "./heads";
import { Tour } from "./Tour";
import { Dial } from "./PriceRadar";
import { TimeDial } from "./TimeDial";
import { TagText } from "./PriceTile";
import { CITIES } from "./cities";
import { TELEGRAM, WHATSAPP } from "./channel";
import { compassWord } from "./radar";
import { planRadar } from "./radarMap";
import { forSome, priceTag, shortTitle } from "./priceTag";
import { isShelf, momentText, moments, nextGood, perHour } from "./engine";
import { kindOf } from "./topics";
import { shelves } from "./steals";
import { useOffers } from "./Pages";
import { type Item, type useLocation, cachedOnline, fetchOnline, formatCheckedDate, isPastDated, navigate, useNow } from "./lib";
import "./how.css";

/*
  The full guide in four chapters: what is inside, what it is for, what is good about it, how to use it (five steps with the real thing to try, on the visitor's own offers). Nothing here is an example price.
*/
const ASKS = ["Kids tomorrow", "Under £5", "Museums this weekend", "Swimming", "Free outdoors"];
// Chapter 1: every room of the site, in the words of the menu. Chapter 2: the moments people come for. Chapter 3: only what is true today.
const ROOMS: [string, LucideIcon, string, string][] = [
  ["/radar", Radar, "Near you", "Free and cheap things around you, nearest first"], ["/online", Globe, "Shop offers", "Sales, codes, free things and The hunt: twelve offers, one bag"], ["/kids", Baby, "Kids eat free", "Which days, which places"],
  ["/radar?cat=places", Landmark, "Places to visit", "Museums, galleries, gardens"], ["/radar?cat=sessions", Dumbbell, "Classes and sport", "Swims, runs, yoga, up to £5"], ["/fuel", Fuel, "Cheapest petrol", "Official prices at the pumps"],
  ["/savings", PiggyBank, "Money help", "Bills, grants and discounts"], ["/map", MapIcon, "Map", "Walks, toilets, food banks"], ["/free-day", CalendarHeart, "A day out for £0", "We plan the day for you"],
  ["/season", CalendarDays, "What’s coming up", "Christmas, sales, half term"], ["/feed", MessagesSquare, "Feed", "New finds, votes and comments"], ["/alerts", Bell, "Alerts", "Hear about new ones near you"],
];
const FOR: [string, string, string][] = [
  ["The kids are bored", "See what is free for families", "/radar?tag=family"], ["Going out on a small budget", "Get a whole day for £0", "/free-day"], ["You are about to buy something", "Look for a code or a sale first", "/online"],
  ["The tank is empty", "Find the cheapest pump near you", "/fuel"], ["The bills are too high", "See the help you may be owed", "/savings"],
];
const GAINS: [LucideIcon, string, string][] = [
  [UserX, "Free, no account", "Open it and look. What you save stays on your phone."], [BadgeCheck, "Checked, with the date", "You see when we last looked, and where it comes from."], [HeartHandshake, "Nobody pays to be first", "Price, distance and time decide. Paid listings say so."],
  [MapPin, "Your own town first", "It starts where you are, anywhere in the UK."], [Route, "One place, not ten apps", "Days out, shops, meals, petrol and bills together."], [HandCoins, "Old offers leave", "An offer that has ended goes away by itself."],
];
const PARTS: [string, string][] = [
  ["The price", "The big sticker is what you pay or save. If you must buy something first, the card says so."],
  ["What and where", "The offer in plain words, and the place that gives it."],
  ["How far", "Miles from the place you gave us, in a straight line."],
  ["Checked", "The day we last looked at it. Old offers leave by themselves."],
];

export function HowPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { loc, busy, error, lookupPostcode, shareGps, setPlace } = geo, now = useNow(), tick = Math.floor(now / 300) * 300;
  const { items } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: "10" }, `how,${loc.lat},${loc.lng}`), [online, setOnline] = useState<Item[]>(cachedOnline() ?? []);
  useEffect(() => { fetchOnline().then(setOnline).catch(() => { /* the guide then shows what is near */ }); }, []);
  const local = useMemo(() => (items ?? []).filter(i => !i.online && !isPastDated(i, tick)), [items, tick]), best = useMemo(() => shelves(online, local, tick).best, [online, local, tick]);
  const good = useMemo(() => local.filter(i => (i.distanceMiles ?? 99) <= 25 && !isShelf(i) && !forSome(i) && !!priceTag(i.valueLabel, i.title) && !/cocktail|wine|beer|18\+/i.test(i.title)), [local]);
  // Step 2: a few real prices around the visitor. Step 3: the same bars as on Home. Step 4: one real card, taken apart.
  const blips = useMemo(() => planRadar(good, loc.lat, loc.lng, 280, 4).blips, [good, loc.lat, loc.lng]), [pick, setPick] = useState(0), b = blips[pick % Math.max(1, blips.length)];
  const ms = useMemo(() => moments(tick), [tick]), counts = useMemo(() => (items ? perHour(local, ms, undefined, kindOf) : null), [items, local, ms]), [step, setStep] = useState(0);
  // At night the dial starts at the next hour with something on, so it never opens on a zero.
  const helped = useRef(false); useEffect(() => { if (helped.current || !counts) return; helped.current = true; if (!counts[0]) { const k = nextGood(counts); if (k !== null) setStep(k); } }, [counts]);
  const card = good.find(i => shortTitle(i) !== i.placeName && (i.distanceMiles ?? 0) >= 0.2) ?? best[0] ?? good[0], t = card && priceTag(card.valueLabel, card.title), [part, setPart] = useState(0);
  const week = useMemo(() => headsOf(new Date()), []), [pc, setPc] = useState(""), name = loc.label === "your location" ? "you" : loc.label;
  return (
    <div className="how">
      <Tour items={local} level={1} />
      <section className="howSec" aria-labelledby="gInside"><header style={{ background: week.grounds.inside }}><div><h2 id="gInside"><Say>What’s inside</Say></h2><p>Twelve ways to spend less.</p></div><HeadPic head={week.pics.inside} lazy /></header>
        <ul className="howRooms">{ROOMS.map(([to, Icon, a, x]) => <li key={to}><Go to={to} go={navigate}><Icon size={22} aria-hidden="true" /><b>{a}</b><small>{x}</small></Go></li>)}</ul></section>
      <section className="howSec" aria-labelledby="gFor"><header style={{ background: week.grounds.for }}><div><h2 id="gFor"><Say>What it’s for</Say></h2><p>Spending less on normal life.</p></div><HeadPic head={week.pics.for} lazy /></header>
        <ul className="howFor">{FOR.map(([a, x, to]) => <li key={to}><Go to={to} go={navigate}><span><b>{a}</b><small>{x}</small></span><ChevronRight size={20} aria-hidden="true" /></Go></li>)}</ul></section>
      <section className="howSec" aria-labelledby="gWhy"><header style={{ background: week.grounds.why }}><div><h2 id="gWhy"><Say>Why you’ll like it</Say></h2><p>Six things we stand by.</p></div><HeadPic head={week.pics.why} lazy /></header>
        <ul className="howGains">{GAINS.map(([Icon, a, x]) => <li key={a}><Icon size={24} aria-hidden="true" /><b>{a}</b><span>{x}</span></li>)}</ul></section>
      <section className="howSec" aria-labelledby="gHow"><header style={{ background: week.grounds.how }}><div><h2 id="gHow"><Say>How to use it</Say></h2><p>Five steps. Try them here.</p></div><HeadPic head={week.pics.how} lazy /></header>
      <ol className="howSteps">
        <li><div className="howSay"><h3><Say>Say where you are</Say></h3><p>A postcode is enough.</p></div>
          <div className="howTry">
            <form className="hoFind" onSubmit={e => { e.preventDefault(); if (pc.trim()) void lookupPostcode(pc.trim()); }}><input aria-label="Your postcode" placeholder="Your postcode" autoComplete="postal-code" enterKeyHint="go" value={pc} onChange={e => setPc(e.target.value)} /><button type="submit" disabled={busy || !pc.trim()}>{busy ? "Looking…" : "Try it"}</button></form>
            <div className="howChips"><button type="button" onClick={shareGps} disabled={busy}><LocateFixed size={16} aria-hidden="true" />Use my location</button>{CITIES.slice(0, 5).map(c => <button key={c.slug} type="button" aria-pressed={loc.label === c.name} onClick={() => setPlace(c.lat, c.lng, c.name)}>{c.name}</button>)}</div>
            <p className="howNow" role="status">{error || `Now looking around ${name}.`}</p>
          </div></li>
        <li><div className="howSay"><h3><Say>Read the radar</Say></h3><p>You are in the middle. Tap a price.</p></div>
          <div className="howTry howRadar">
            <div className="howDisc"><Dial rings={[{ mi: 0, r: 0.4 }, { mi: 1, r: 0.72 }]} />{b && <i className="howBeam" style={{ transform: `rotate(${b.deg}deg)` }} aria-hidden="true" />}<span className="howMe" aria-hidden="true" />
              {blips.map((x, k) => <button key={x.item.id} type="button" className={x === b ? "on" : ""} style={{ left: `${50 + x.x * 50}%`, top: `${50 + x.y * 50}%` }} aria-pressed={x === b} onClick={() => setPick(k)}>{x.small && <small>{x.small} </small>}<b>{x.big}</b>{x.after && <small> {x.after}</small>}</button>)}</div>
            <p className="howNow" role="status">{b ? <><b>{b.item.placeName.split(",")[0]}</b> is {(b.item.distanceMiles ?? 0).toFixed(1)} miles {compassWord(b.deg)} of {name}. {shortTitle(b.item) === b.item.placeName ? "" : `${shortTitle(b.item)}. `}Price: {b.item.valueLabel}.</> : items ? "Nothing close enough for a sticker here yet. Try a city above." : "Looking around…"}</p>
          </div></li>
        <li><div className="howSay"><h3><Say>Turn the time</Say></h3><p>Pull the dial. High bars have the most on.</p></div>
          <div className="howTry"><TimeDial ms={ms} counts={counts} step={step} sky={null} onStep={setStep} /><p className="howNow" role="status">{counts ? <><b>{counts[step]}</b> {counts[step] === 1 ? "thing" : "things"} to choose from {ms[step].now ? "now" : momentText(ms[step]).replace("Today", "today").replace("Tomorrow", "tomorrow")}.</> : "Counting…"}</p></div></li>
        <li><div className="howSay"><h3><Say>Know your card</Say></h3><p>Tap a number.</p></div>
          <div className="howTry">{card && t && <div className={"howCard p" + part}>
            <span className="howTag" data-p="0"><TagText t={t} /></span><div><b data-p="1">{shortTitle(card)}</b><small data-p="1">{card.placeName}</small><span className="howMeta">{card.distanceMiles != null && !card.online ? <em data-p="2">{card.distanceMiles.toFixed(1)} miles</em> : <em data-p="2">Online</em>}<em data-p="3">{formatCheckedDate(card.checkedAt)}</em></span></div></div>}
            <div className="howNums">{PARTS.map(([a], k) => <button key={a} type="button" aria-pressed={k === part} onClick={() => setPart(k)}><i>{k + 1}</i>{a}</button>)}</div>
            <p className="howNow" role="status">{PARTS[part][1]}</p></div></li>
        <li><div className="howSay"><h3><Say>Or just ask</Say></h3><p>In your own words.</p></div>
          <div className="howTry"><div className="howChips ask">{ASKS.map(a => <button key={a} type="button" onClick={() => navigate(`/radar?q=${encodeURIComponent(a)}`)}>“{a}”</button>)}</div><p className="howNow">Tap one to see the answer around {name}.</p></div></li>
      </ol>
      </section>
      <section className="howKeep" aria-labelledby="howK"><h2 id="howK"><Say>Let the good ones come to you</Say></h2>
        <div><Go to="/saved" go={navigate}><Bookmark size={22} aria-hidden="true" /><span><b>Save</b><small>Tap the ribbon on a card</small></span><ChevronRight size={18} aria-hidden="true" /></Go>
          <Go to="/alerts" go={navigate}><Bell size={22} aria-hidden="true" /><span><b>Alerts</b><small>Hear about new ones near you</small></span><ChevronRight size={18} aria-hidden="true" /></Go>
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageCircle size={22} aria-hidden="true" /><span><b>WhatsApp</b><small>Our best finds, on our channel</small></span><ChevronRight size={18} aria-hidden="true" /></a>
          <a href={TELEGRAM} target="_blank" rel="noopener noreferrer"><Send size={22} aria-hidden="true" /><span><b>Telegram</b><small>The same finds, on Telegram</small></span><ChevronRight size={18} aria-hidden="true" /></a></div></section>
      <p className="howEnd"><Go to="/" go={navigate} className="hoAll">Start looking<ChevronRight size={18} aria-hidden="true" /></Go><Go to="/how-we-are-paid" go={navigate}>How is it free? See how we are paid</Go></p>
    </div>
  );
}
