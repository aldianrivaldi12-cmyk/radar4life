import { useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, Bell, Bookmark, ChevronRight, HandCoins, HeartHandshake, LocateFixed, Map as MapIcon, MessageCircle, Route, UserX } from "lucide-react";
import { Go } from "./Go";
import { Street } from "./Street";
import { Dial } from "./PriceRadar";
import { TimeDial } from "./TimeDial";
import { TagText } from "./PriceTile";
import { CITIES } from "./cities";
import { WHATSAPP } from "./channel";
import { compassWord } from "./radar";
import { planRadar } from "./radarMap";
import { forSome, priceTag, shortTitle } from "./priceTag";
import { isShelf, momentText, moments, nextGood, perHour } from "./engine";
import { lightAt, vibeFor } from "./season";
import { kindOf } from "./topics";
import { shelves } from "./steals";
import { useOffers } from "./Pages";
import { type Item, type useLocation, cachedOnline, fetchOnline, formatCheckedDate, isPastDated, navigate, useNow } from "./lib";
import "./how.css";

/*
  How it works: five short steps, each with the real thing to try, on the visitor's own offers. Nothing here is an example price.
*/
const ASKS = ["Kids tomorrow", "Under £5", "Museums this weekend", "Swimming", "Free outdoors"];
const GAINS: [typeof Bell, string, string][] = [
  [HandCoins, "It costs you nothing", "No price, no trial, no card details."],
  [UserX, "No account needed", "Open it and look. What you save stays on your own phone."],
  [BadgeCheck, "Every offer has a date", "You see when we last checked it, and where it comes from."],
  [HeartHandshake, "Nobody pays to be first", "The order follows price, distance and time. A paid listing always says so."],
  [Route, "One place, not ten apps", "Days out, shops, kids’ meals, petrol, swims and bills together."],
  [MapIcon, "All of the UK", "Your own town first, and online offers for everybody."],
];
const PARTS: [string, string][] = [
  ["The price", "The big sticker is what you pay or save. “Free” means £0. If you must buy something first, the card says so."],
  ["What and where", "The offer in plain words, and the place that gives it."],
  ["How far", "Miles from the place you gave us, in a straight line."],
  ["Checked", "The day we last looked at it. Old offers leave by themselves."],
];

export function HowPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { loc, busy, error, lookupPostcode, shareGps, setPlace } = geo, now = useNow(), tick = Math.floor(now / 300) * 300;
  const { items } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: "10" }, `how,${loc.lat},${loc.lng}`), [online, setOnline] = useState<Item[]>(cachedOnline() ?? []);
  useEffect(() => { fetchOnline().then(setOnline).catch(() => { /* the street then shows what is near */ }); }, []);
  const local = useMemo(() => (items ?? []).filter(i => !i.online && !isPastDated(i, tick)), [items, tick]), best = useMemo(() => shelves(online, local, tick).best, [online, local, tick]);
  const good = useMemo(() => local.filter(i => (i.distanceMiles ?? 99) <= 25 && !isShelf(i) && !forSome(i) && !!priceTag(i.valueLabel, i.title) && !/cocktail|wine|beer|18\+/i.test(i.title)), [local]);
  // Step 2: a few real prices around the visitor. Step 3: the same bars as on Home. Step 4: one real card, taken apart.
  const blips = useMemo(() => planRadar(good, loc.lat, loc.lng, 280, 4).blips, [good, loc.lat, loc.lng]), [pick, setPick] = useState(0), b = blips[pick % Math.max(1, blips.length)];
  const ms = useMemo(() => moments(tick), [tick]), counts = useMemo(() => (items ? perHour(local, ms, undefined, kindOf) : null), [items, local, ms]), [step, setStep] = useState(0);
  // At night the dial starts at the next hour with something on, so it never opens on a zero.
  const helped = useRef(false); useEffect(() => { if (helped.current || !counts) return; helped.current = true; if (!counts[0]) { const k = nextGood(counts); if (k !== null) setStep(k); } }, [counts]);
  const card = good.find(i => shortTitle(i) !== i.placeName && (i.distanceMiles ?? 0) >= 0.2) ?? best[0] ?? good[0], t = card && priceTag(card.valueLabel, card.title), [part, setPart] = useState(0);
  const [pc, setPc] = useState(""), [shown, setShown] = useState<Item | null>(null), name = loc.label === "your location" ? "you" : loc.label;
  return (
    <div className="how">
      <header className="howHead"><h1>How Radar4Life works</h1><p>Five small steps, and you can try each one right here with what is on around {name}.</p></header>
      <Street local={local} online={best} light={lightAt(tick, loc.lat, loc.lng)} vibe={vibeFor(tick)} place={loc.label === "your location" ? "You" : loc.label} onOpen={setShown} />
      {shown && <p className="howShown" role="status"><b>{shown.placeName}</b>: {shortTitle(shown)}. <Go to={`/feed/item-${shown.id}`} go={navigate}>Open it</Go></p>}
      <ol className="howSteps">
        <li><div className="howSay"><h2>Say where you are</h2><p>A postcode is enough. You can change it at any time, for a holiday or a visit to friends.</p></div>
          <div className="howTry">
            <form className="hoFind" onSubmit={e => { e.preventDefault(); if (pc.trim()) void lookupPostcode(pc.trim()); }}><input aria-label="Your postcode" placeholder="Your postcode" autoComplete="postal-code" enterKeyHint="go" value={pc} onChange={e => setPc(e.target.value)} /><button type="submit" disabled={busy || !pc.trim()}>{busy ? "Looking…" : "Try it"}</button></form>
            <div className="howChips"><button type="button" onClick={shareGps} disabled={busy}><LocateFixed size={16} aria-hidden="true" />Use my location</button>{CITIES.slice(0, 5).map(c => <button key={c.slug} type="button" aria-pressed={loc.label === c.name} onClick={() => setPlace(c.lat, c.lng, c.name)}>{c.name}</button>)}</div>
            <p className="howNow" role="status">{error || `Now looking around ${name}.`}</p>
          </div></li>
        <li><div className="howSay"><h2>Read the radar</h2><p>You are in the middle and north is up. Each sticker is a real price, in the direction where you would walk or drive. Tap one.</p></div>
          <div className="howTry howRadar">
            <div className="howDisc"><Dial rings={[{ mi: 0, r: 0.4 }, { mi: 1, r: 0.72 }]} />{b && <i className="howBeam" style={{ transform: `rotate(${b.deg}deg)` }} aria-hidden="true" />}<span className="howMe" aria-hidden="true" />
              {blips.map((x, k) => <button key={x.item.id} type="button" className={x === b ? "on" : ""} style={{ left: `${50 + x.x * 50}%`, top: `${50 + x.y * 50}%` }} aria-pressed={x === b} onClick={() => setPick(k)}>{x.small && <small>{x.small} </small>}<b>{x.big}</b>{x.after && <small> {x.after}</small>}</button>)}</div>
            <p className="howNow" role="status">{b ? <><b>{b.item.placeName.split(",")[0]}</b> is {(b.item.distanceMiles ?? 0).toFixed(1)} miles {compassWord(b.deg)} of {name}. {shortTitle(b.item) === b.item.placeName ? "" : `${shortTitle(b.item)}. `}Price: {b.item.valueLabel}.</> : items ? "Nothing close enough for a sticker here yet. Try a city above." : "Looking around…"}</p>
          </div></li>
        <li><div className="howSay"><h2>Turn the time</h2><p>Going tonight, or on Saturday? Pull the dial. High bars are the hours with the most to choose from.</p></div>
          <div className="howTry"><TimeDial ms={ms} counts={counts} step={step} sky={null} onStep={setStep} /><p className="howNow" role="status">{counts ? <><b>{counts[step]}</b> {counts[step] === 1 ? "thing" : "things"} to choose from {ms[step].now ? "now" : momentText(ms[step]).replace("Today", "today").replace("Tomorrow", "tomorrow")}.</> : "Counting…"}</p></div></li>
        <li><div className="howSay"><h2>Know your card</h2><p>Four things tell you if it is worth the trip. Tap a number.</p></div>
          <div className="howTry">{card && t && <div className={"howCard p" + part}>
            <span className="howTag" data-p="0"><TagText t={t} /></span><div><b data-p="1">{shortTitle(card)}</b><small data-p="1">{card.placeName}</small><span className="howMeta">{card.distanceMiles != null && !card.online ? <em data-p="2">{card.distanceMiles.toFixed(1)} miles</em> : <em data-p="2">Online</em>}<em data-p="3">{formatCheckedDate(card.checkedAt)}</em></span></div></div>}
            <div className="howNums">{PARTS.map(([a], k) => <button key={a} type="button" aria-pressed={k === part} onClick={() => setPart(k)}><i>{k + 1}</i>{a}</button>)}</div>
            <p className="howNow" role="status">{PARTS[part][1]}</p></div></li>
        <li><div className="howSay"><h2>Or just ask</h2><p>Type it the way you would say it. The radar understands when, what and how much.</p></div>
          <div className="howTry"><div className="howChips ask">{ASKS.map(a => <button key={a} type="button" onClick={() => navigate(`/radar?q=${encodeURIComponent(a)}`)}>“{a}”</button>)}</div><p className="howNow">Tap one to see the answer around {name}.</p></div></li>
      </ol>
      <section className="howGain" aria-labelledby="howG"><h2 id="howG">What you get out of it</h2><ul>{GAINS.map(([Icon, a, x]) => <li key={a}><Icon size={26} aria-hidden="true" /><b>{a}</b><span>{x}</span></li>)}</ul></section>
      <section className="howKeep" aria-labelledby="howK"><h2 id="howK">Let the good ones come to you</h2>
        <div><Go to="/saved" go={navigate}><Bookmark size={22} aria-hidden="true" /><span><b>Save</b><small>Tap the ribbon on a card</small></span><ChevronRight size={18} aria-hidden="true" /></Go>
          <Go to="/alerts" go={navigate}><Bell size={22} aria-hidden="true" /><span><b>Alerts</b><small>Hear about new ones near you</small></span><ChevronRight size={18} aria-hidden="true" /></Go>
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageCircle size={22} aria-hidden="true" /><span><b>WhatsApp</b><small>Our best finds, on our channel</small></span><ChevronRight size={18} aria-hidden="true" /></a></div></section>
      <p className="howEnd"><Go to="/" go={navigate} className="hoAll">Start looking<ChevronRight size={18} aria-hidden="true" /></Go><Go to="/how-we-are-paid" go={navigate}>How is it free? See how we are paid</Go></p>
    </div>
  );
}
