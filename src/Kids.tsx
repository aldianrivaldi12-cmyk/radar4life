import { useEffect, useMemo, useState } from "react";
import { BookOpen, Carrot, ExternalLink, LocateFixed, MapPin, Navigation, Share2, ToyBrick, Landmark, CalendarDays, Globe, Armchair, Banana, ChefHat, Citrus, Coffee, Croissant, Drumstick, Flame, PartyPopper, Pizza, Salad, ShoppingBasket, TreePalm, Utensils } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CITIES } from "./cities";
import { KID_DEALS, addDays, comingAfter, dayName, onDay, ukDate, weekAhead, type KidDeal } from "./kids";
import { kidsText, kidsWeek, type Near } from "./kidsWeek";
import { fetchItems, navigate, trackOut, type Item, type useLocation } from "./lib";
import "./kids.css";

type Geo = ReturnType<typeof useLocation>;
type Branch = { area: string; postcode: string; lat: number; lng: number; miles: number };
type Branches = { known: string[]; near: Record<string, Branch> };
type Place = { kind: "playground" | "farm" | "museum" | "library"; name: string; lat: number; lng: number };

const milesBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(x));
};
const directions = (p: { lat: number; lng: number }) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
const KIND = {
  playground: { Icon: ToyBrick, label: "Playground", tone: "mint" },
  farm: { Icon: Carrot, label: "City farm", tone: "sun" },
  museum: { Icon: Landmark, label: "Free museum or gallery", tone: "violet" },
  library: { Icon: BookOpen, label: "Library", tone: "sky" },
} as const;
const KID_WORDS = /\b(kid|kids|child|children|family|families|craft|crafts|story|stories|rhyme|toddler|baby|half term|holiday club)\b/i;

// One look per restaurant: its own colour, a food picture and what kind of place it is. Colours and icons, never logos.
const LOOKS: Record<string, [string, string, LucideIcon, string]> = {
  "Morrisons Café": ["#00733b", "#14a558", Coffee, "Supermarket café"],
  "Turtle Bay": ["#d9480f", "#ff8a3d", TreePalm, "Caribbean"],
  "Las Iguanas": ["#b0125b", "#f0447f", Citrus, "Latin American"],
  "Bella Italia": ["#7a1f2b", "#b4404f", Pizza, "Italian"],
  "TGI Fridays": ["#b30f1f", "#ee3b3b", PartyPopper, "American diner"],
  "ASK Italian": ["#14406e", "#2f7bbf", Pizza, "Italian"],
  "Premier Inn": ["#4a1d6b", "#8647ad", Croissant, "Hotel breakfast"],
  "Banana Tree": ["#14665a", "#22a58c", Banana, "Pan-Asian"],
  "Gordon Ramsay Restaurants": ["#111827", "#3d4a63", ChefHat, "Restaurant dining"],
  "Asda Café": ["#3f7d12", "#74b82a", ShoppingBasket, "Supermarket café"],
  "Hungry Horse": ["#7c2d12", "#c2571f", Drumstick, "Family pub"],
  "Sizzling Pubs": ["#8f1d0c", "#e0551b", Flame, "Family pub"],
  "Harvester": ["#2f5d34", "#5b9a4a", Salad, "Grill and salad"],
  "IKEA Restaurant": ["#00498a", "#1479d1", Armchair, "Store restaurant"],
};

function Deal({ d, near, n, at }: { d: KidDeal; near: string; n: number; at?: Branch }) {
  const [c1, c2, Art, kind] = LOOKS[d.place] ?? ["#14406e", "#2f7bbf", Utensils, "Restaurant"];
  return (
    <li className="kdTicket" style={{ ["--c1" as string]: c1, ["--c2" as string]: c2, ["--n" as string]: Math.min(n, 5) }}>
      <div className="kdTop">
        <Art className="kdArt" size={104} strokeWidth={1.4} aria-hidden="true" />
        <span className="kdBadge"><Art size={19} aria-hidden="true" /></span>
        <div className="kdName"><small>{kind}</small><h3>{d.place}</h3></div>
        <span className={"kdStamp" + (d.price === "Free" ? "" : " low")}><b>{d.price}</b><i>kids</i></span>
      </div>
      <div className="kdBody">
        <p className="kdOffer">{d.deal}</p>
        <p className="kdNote">{d.note} <a href={d.url} target="_blank" rel="noopener noreferrer nofollow" onClick={() => trackOut("kids-terms")}>Terms<ExternalLink size={11} aria-hidden="true" /></a></p>
        {at && <p className="kdNear"><MapPin size={14} aria-hidden="true" /><b>{at.miles.toFixed(1)} miles</b>{at.area || at.postcode ? ` ${at.area || at.postcode}` : ""}</p>}
        <div className="kdBtns">
          {at
            ? <a className="kdGo" href={directions(at)} target="_blank" rel="noopener noreferrer" onClick={() => trackOut("kids-nearest")} aria-label={`Directions to the nearest ${d.place}`}><Navigation size={16} aria-hidden="true" />Directions</a>
            : <a className="kdGo" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${d.place} near ${near}`)}`} target="_blank" rel="noopener noreferrer nofollow" onClick={() => trackOut("kids-nearest")} aria-label={`Find the nearest ${d.place}`}><MapPin size={16} aria-hidden="true" />Find the nearest</a>}
          <a className="kdGo web" href={d.site ?? new URL(d.url).origin + "/"} target="_blank" rel="noopener noreferrer nofollow" onClick={() => trackOut("kids-site")} aria-label={`${d.place} website`}><Globe size={16} aria-hidden="true" />Website</a>
        </div>
      </div>
    </li>
  );
}

/** The week as one picture and as ready words, for a parents' group or a school newsletter. */
function PassOn({ city, today, near }: { city: { slug: string; name: string }; today: string; near: Near }) {
  const [said, setSaid] = useState(""), [gone, setGone] = useState(false), src = `/api/card/kids-${city.slug}.png?d=${today}`, picks = useMemo(() => kidsWeek(today, near), [today, near]);
  const tell = (s: string) => { setSaid(s); setTimeout(() => setSaid(""), 3500); };
  if (!picks.length || gone) return null;
  const send = async () => {
    try {
      const b = await (await fetch(src)).blob(), f = new File([b], `kids-eat-free-${city.slug}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; }
      const a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); tell("Picture saved");
    } catch (e) { if ((e as Error)?.name !== "AbortError") tell("That did not work. Hold the picture to save it."); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(kidsText(city.name, city.slug, today, picks)); tell("Words copied"); } catch { tell("Copying is blocked in this browser"); } };
  return (
    <section aria-labelledby="kdPass" className="kdPass">
      <img src={src} width={1080} height={1350} loading="lazy" onError={() => setGone(true)} alt={`Where kids eat free in ${city.name} this week: ${picks.slice(0, 4).map(p => p.d.place).join(", ")}`} />
      <div><h2 id="kdPass">Pass it on</h2><p>This week in {city.name}, in one picture. Send it to your parents’ group, or put the words in a school newsletter. It is free to use.</p>
        <button type="button" className="kdPassGo" onClick={send}><Share2 size={16} aria-hidden="true" /> Send the picture</button><button type="button" className="kdMore" onClick={copy}>Copy the words</button><p className="kdSaid" role="status">{said}</p></div>
    </section>);
}
function Friday({ city }: { city: string }) {
  const [email, setEmail] = useState(""), [agree, setAgree] = useState(false), [trap, setTrap] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const join = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setState("sending");
    try {
      const r = await fetch("/api/newsletter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, consent: agree, website: trap, area: city, list: "family" }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(d.error || "Something went wrong");
      setState("done");
    } catch (er) { setErr(er instanceof Error ? er.message : "Something went wrong"); setState("idle"); }
  };
  if (state === "done") return <div className="kdJoin"><h2>You are on the list</h2><p>We have not started sending yet. We will email you when the Friday email starts, and you can stop any time.</p></div>;
  return (
    <form className="kdJoin" onSubmit={join}>
      <h2>Free family ideas, every Friday</h2>
      <p>One short email for the weekend. We are building the list now and have not started sending yet.</p>
      <label className="kdSr" htmlFor="kdEmail">Your email</label>
      <input id="kdEmail" type="email" required autoComplete="email" placeholder="Your email" value={email} onChange={e => setEmail(e.target.value)} />
      <input className="kdSr" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={e => setTrap(e.target.value)} />
      <label className="kdTick"><input type="checkbox" required checked={agree} onChange={e => setAgree(e.target.checked)} /> <span>Send me the Friday email. <a href="/privacy" onClick={e => { e.preventDefault(); navigate("/privacy"); }}>Privacy</a></span></label>
      <button type="submit" disabled={state === "sending"}>{state === "sending" ? "Joining…" : "Join the Friday list"}</button>
      {err && <p className="kdErr" role="alert">{err}</p>}
    </form>
  );
}

export function KidsPage({ geo, citySlug }: { geo: Geo; citySlug: string | null }) {
  const today = ukDate(Date.now());
  const [day, setDay] = useState(today);
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [branches, setBranches] = useState<Branches | null>(null);
  const [events, setEvents] = useState<Item[]>([]);
  const [mapBusy, setMapBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [shared, setShared] = useState(false);
  const { lat, lng, label } = geo.loc;
  const city = CITIES.find(c => c.slug === citySlug) ?? null;
  const near = city ? city.name : label === "your location" ? "me" : label;

  useEffect(() => {
    document.title = city ? `Kids eat free in ${city.name} today | Radar4Life` : "Kids eat free near you: today and by weekday | Radar4Life";
  }, [city]);

  useEffect(() => {
    let off = false;
    setBranches(null);
    fetch(`/api/kids-near?lat=${lat.toFixed(2)}&lng=${lng.toFixed(2)}`).then(r => (r.ok ? (r.json() as Promise<Branches>) : null)).then(b => { if (!off && b?.near && Array.isArray(b.known)) setBranches(b); }).catch(() => { /* without it every place keeps its map search */ });
    return () => { off = true; };
  }, [lat, lng]);

  useEffect(() => {
    let off = false;
    setPlaces(null); setEvents([]); setMapBusy(false); setMore(false);
    const here = { lat, lng };
    const radar = fetchItems({ lat: String(lat), lng: String(lng), radius: "5" }).catch(() => [] as Item[]);
    const map = fetch(`/api/kids?lat=${lat.toFixed(3)}&lng=${lng.toFixed(3)}`).then(r => r.json() as Promise<{ places: Place[]; ok: boolean }>).catch(() => ({ places: [] as Place[], ok: false }));
    void radar.then(items => {
      if (off) return;
      setEvents(items.filter(i => i.source !== "osm" && !i.branch && !i.online && (i.type === "free" || i.type === "events") && (i.category === "family" || KID_WORDS.test(i.title))).slice(0, 6));
    });
    void Promise.all([radar, map]).then(([items, m]) => {
      if (off) return;
      const fromRadar: Place[] = items.filter(i => i.source === "osm" && (/: free entry$/.test(i.title) || /: free to use$/.test(i.title)))
        .map(i => ({ kind: /free entry$/.test(i.title) ? "museum" : "library", name: i.placeName, lat: i.lat, lng: i.lng }));
      setMapBusy(!m.ok);
      setPlaces([...m.places, ...fromRadar].sort((a, b) => milesBetween(here, a) - milesBetween(here, b)));
    });
    return () => { off = true; };
  }, [lat, lng]);

  // Nearest few of each kind first, so forty playgrounds do not push the farm and the museum off the page.
  const shown = useMemo(() => {
    if (!places) return [];
    if (more) return places.slice(0, 40);
    const left = { playground: 4, farm: 2, museum: 3, library: 2 };
    return places.filter(p => left[p.kind]-- > 0);
  }, [places, more]);

  // A chain whose branches we know, with none within 15 miles, is not "near you": it is named once at the end instead.
  const far = (d: KidDeal) => !!(branches && (d.few || (d.chain && branches.known.includes(d.chain) && !branches.near[d.chain])));
  const at = (d: KidDeal) => (d.chain ? branches?.near[d.chain] : undefined);
  const all = KID_DEALS.filter(d => onDay(d, day)), names = (l: KidDeal[]) => [...new Set(l.map(d => d.place))].join(", "), away = names(all.filter(d => far(d) && !d.few)), few = names(all.filter(d => far(d) && d.few));
  const todays = all.filter(d => !far(d)).sort((a, b) => (at(a)?.miles ?? 99) - (at(b)?.miles ?? 99));
  const free = todays.filter(d => d.price === "Free"), low = todays.filter(d => d.price !== "Free");
  const count = (l: KidDeal[]) => new Set(l.map(d => d.place)).size;
  const week = weekAhead(today, far);
  const soon = comingAfter(day);
  const dayWord = day === today ? "today" : `on ${dayName(day, { weekday: "long" })}`;
  const share = async () => {
    const url = `https://radar4life.com/kids${city ? "/" + city.slug : ""}`;
    try {
      if (navigator.share) await navigator.share({ title: "Kids eat free today", text: "Where kids eat free today, and free places near you.", url });
      else { await navigator.clipboard.writeText(url); setShared(true); setTimeout(() => setShared(false), 2500); }
    } catch { /* closed without sharing */ }
  };

  return (
    <div className="kd">
      <header className="kdHero">
        <p className="kdKick">{dayName(day, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1>{todays.length === 0 ? "Free for kids" : "Kids eat free"} {city ? `in ${city.name} ` : ""}{dayWord}</h1>
        <p className="kdLede">{todays.length === 0 ? "Most places are closed on Christmas Day, supermarket cafés included. Pick another day." : <>{count(free)} places feed children free and {count(low)} from {low.some(d => d.price === "95p") ? "95p" : "£1"}, plus free days out near you.</>}</p>
        <div className="kdDays" role="group" aria-label="Pick a day">
          {[0, 1, 2, 3, 4, 5, 6].map(n => { const d = addDays(today, n); return (
            <button key={d} type="button" className={d === day ? "on" : ""} aria-pressed={d === day} onClick={() => setDay(d)}>
              <small>{n === 0 ? "Today" : dayName(d, { weekday: "short" })}</small><b>{dayName(d, { day: "numeric" })}</b>
            </button>); })}
        </div>
      </header>

      {free.length > 0 && <section aria-labelledby="kdFree">
        <h2 id="kdFree">Eat free {dayWord}</h2>
        <ul className="kdList">{free.map((d, n) => <Deal key={d.id} d={d} near={near} n={n} at={at(d)} />)}</ul>
      </section>}

      {low.length > 0 && <section aria-labelledby="kdLow">
        <h2 id="kdLow">{low.some(d => d.price === "95p") ? "Kids eat from 95p" : "Kids eat for £1"}</h2>
        <ul className="kdList">{low.map((d, n) => <Deal key={d.id} d={d} near={near} n={n} at={at(d)} />)}</ul>
      </section>}

      {(away || few) && <p className="kdAway">{away && `More than 15 miles away: ${away}. `}{few && `In a few cities only: ${few}.`}</p>}

      <section aria-labelledby="kdWeek">
        <h2 id="kdWeek">Kids eat free {city ? `in ${city.name} ` : ""}by day of the week</h2>
        <p className="kdDaily"><b>Every day</b> Free at {week.daily.free.join(", ")}.{week.daily.low.length > 0 && ` £1 or less at ${week.daily.low.join(", ")}.`}</p>
        <ul className="kdWeek">{week.days.map(w => (
          <li key={w.iso}><button type="button" aria-pressed={w.iso === day} onClick={() => { setDay(w.iso); window.scrollTo({ top: 0, behavior: "smooth" }); }}><b>{w.name}</b><span>{w.text}</span></button></li>))}
        </ul>
      </section>

      <section aria-labelledby="kdPlaces">
        <h2 id="kdPlaces">Free places near {city ? city.name : label}</h2>
        <div className="kdWhere">
          <button type="button" className="pill" onClick={geo.shareGps} disabled={geo.busy}><LocateFixed size={14} aria-hidden="true" /> Use my location</button>
          <label className="kdSr" htmlFor="kdCity">City</label>
          <select id="kdCity" value={city?.slug ?? ""} onChange={e => navigate(e.target.value ? `/kids/${e.target.value}` : "/kids")}>
            <option value="">My area</option>
            {CITIES.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        {geo.error && <p className="kdErr">{geo.error}</p>}
        {places === null ? <p className="kdWait">Looking around {city ? city.name : label}…</p> : (
          <>
            <ul className="kdList">
              {shown.map((p, i) => { const k = KIND[p.kind], mi = milesBetween({ lat, lng }, p); return (
                <li className="kdDeal" key={`${p.kind}-${p.lat}-${p.lng}-${i}`}>
                  <span className={"kdIcon k-" + k.tone}><k.Icon size={22} aria-hidden="true" /></span>
                  <div className="kdText"><h3>{p.name}</h3><p>{p.name === k.label ? `Free · ${mi.toFixed(1)} mi` : `${k.label} · ${mi.toFixed(1)} mi`}</p></div>
                  <a className="kdGo" href={directions(p)} target="_blank" rel="noopener noreferrer" onClick={() => trackOut("kids-go")} aria-label={`Directions to ${p.name}`}><Navigation size={15} aria-hidden="true" />Go</a>
                </li>); })}
            </ul>
            {!more && places.length > shown.length && <button type="button" className="kdMore" onClick={() => setMore(true)}>Show more places</button>}
            {mapBusy && <p className="kdWait">The map server is busy, so playgrounds are missing right now. <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`playground near ${near}`)}`} target="_blank" rel="noopener noreferrer nofollow">Search playgrounds on Google Maps</a></p>}
            {!mapBusy && places.length === 0 && <p className="kdWait">Nothing mapped close by yet.</p>}
          </>
        )}
      </section>

      {events.length > 0 && <section aria-labelledby="kdEvents">
        <h2 id="kdEvents">Family sessions coming up</h2>
        <ul className="kdList">{events.map(e => (
          <li className="kdDeal" key={e.id}>
            <span className="kdIcon k-rose"><CalendarDays size={22} aria-hidden="true" /></span>
            <div className="kdText"><h3>{e.title}</h3><p>{e.placeName}{e.distanceMiles != null ? ` · ${e.distanceMiles.toFixed(1)} mi` : ""}{e.valueLabel ? ` · ${e.valueLabel}` : ""}</p></div>
            <a className="kdGo" href={e.sourceUrl ?? e.website ?? directions(e)} target="_blank" rel="noopener noreferrer nofollow" onClick={() => trackOut(e.source)} aria-label={`Details for ${e.title}`}><ExternalLink size={15} aria-hidden="true" />Details</a>
          </li>))}
        </ul>
      </section>}

      {soon.length > 0 && <section aria-labelledby="kdSoon">
        <h2 id="kdSoon">Starting in the holidays</h2>
        <ul className="kdSoon">{soon.map(d => <li key={d.id}><b>{d.place}</b>: {d.deal}. {dayName(d.from!, { day: "numeric", month: "long" })} to {dayName(d.to!, { day: "numeric", month: "long" })}.</li>)}</ul>
      </section>}

      {city && branches && <PassOn city={city} today={today} near={branches} />}
      <Friday city={city?.slug ?? "uk"} />
      <button type="button" className="kdShare" onClick={share}><Share2 size={16} aria-hidden="true" /> {shared ? "Link copied" : "Send this to another parent"}</button>
      <p className="kdSmall">Offers were read on each company's own page on the date we last checked them. Branches differ and terms change, so check before you go. Many places close on Christmas Day. Playgrounds and places come from OpenStreetMap and may be incomplete.</p>
    </div>
  );
}
