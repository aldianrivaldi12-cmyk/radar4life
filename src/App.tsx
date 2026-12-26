import { Say } from "./Say";
import { Horizon } from "./Horizon";
import { vibeFor } from "./season";
import { NextDoors } from "./PageHome";
import { lookFor } from "./looks";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { SOCIAL } from "./social";
import { Bookmark, CalendarClock, MessagesSquare, LayoutGrid, List, Map as MapIcon, Sun, Moon, House } from "lucide-react";
import { AdminPage, AlertsPage, BestPage, OnlinePage, RadarPage, SavedPage } from "./Pages";
import { CITIES, cityFor, cityTopic, TOPIC_TEXT } from "./cities";
import { HomePage } from "./Home";
import { LocationSheet } from "./LocationSheet";
import { BackBar } from "./BackBar";
import { LogoMark } from "./LogoMark";
import { MoreSheet } from "./MoreSheet";
import { appFor } from "./apps";
import { WelcomeJoin } from "./WelcomeJoin";
import { holidayNote } from "./today";
import { navigate, trackView, useLocation, useRadius, writeListMapCtx } from "./lib";
import { AccountChip, AccountPage } from "./Account.tsx";
import { getTheme, setTheme, type Theme } from "./theme";
import "./kids.css";
import "./freeday.css";
import "./index.css";
import "./modern-v1.css";
import "./newsletter.css";
import "./inset.css";
import "./tidy.css";
import "./polish.css";
import "./easy.css";
import "./super.css";
import "./open.css";
import "./things.css";
import "./everyday.css";
import "./fine.css";
import "./alive.css";
import "./glass.css";
import { float, lens } from "./glass";
import { Go } from "./Go";
import { AboutPage, BusinessPostPage, ContactPage, ExplorePage, FeedPage, FreeDayPage, FuelPage, GamePage, HowPaidPage, HuntPage, IdeasPage, InsightsPage, JanuaryPage, SalesPage, HowPage, SeasonPage, ThreadPage, KidsPage, LearnPage, MapPage, ModerationQueuePage, MoneyPage, NewsletterPage, PrivacyPage, RightsPage, SaverPage, SubmitPage, TariffsPage, TermsPage, VenuesPage } from "./lazyPages";

function ThemeButton() {
  const [t, setT] = useState<Theme>(getTheme);
  const next: Theme = t === "dark" ? "light" : "dark";
  return (
    <button type="button" className="themeBtn" aria-label={`Switch to ${next} theme`} onClick={() => { setTheme(next); setT(next); }}>
      {t === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}

// Four places to go and one menu (Feed in the middle, 22 Dec 2026: it is one of the site's main reasons to come back). Everything else lives in "More" and in the footer.
const TABS = [["/", House, "Home"], ["/radar", List, "Near you"], ["/feed", MessagesSquare, "Feed"], ["/map", MapIcon, "Map"]] as const;
const DESK = [["/", "Home"], ["/radar", "Near you"], ["/feed", "Feed"], ["/map", "Map"], ["/online", "Shop offers"], ["/fuel", "Petrol"], ["/savings", "Money help"]] as const;

const TITLES: Record<string, string> = {
  "/": "Radar4Life — Free and cheap near you, every offer dated",
  "/radar": "Live Radar near you | Radar4Life",
  "/map": "Map of free and cheap offers | Radar4Life",
  "/feed": "Feed: free and cheap finds near you | Radar4Life",
  "/how-it-works": "Guide: what Radar4Life is and how to use it | Radar4Life",
  "/season": "What’s coming up: Christmas, sales, half term and more | Radar4Life",
  "/online": "Shop offers: sales, codes and free things | Radar4Life",
  "/explore": "Explore 6 categories | Radar4Life",
  "/savings": "Savings Finder & Money help | Radar4Life",
  "/money": "Money help | Radar4Life",
  "/game": "Radar Catch | Radar4Life",
  "/fuel": "Cheapest fuel near you | Radar4Life",
  "/kids": "Kids eat free & cheap | Radar4Life",
  "/saved": "Saved offers | Radar4Life",
  "/post": "Post a business offer | Radar4Life",
  "/moderation": "Business moderation | Radar4Life",
  "/alerts": "Alerts | Radar4Life",
  "/about": "About | Radar4Life",
  "/best": "Best near you this week | Radar4Life",
  "/free-help": "Free official help | Radar4Life",
  "/social-tariffs": "Social tariffs | Radar4Life",
  "/sales": "Winter sales 2026: the biggest cuts first | Radar4Life",
  "/january": "January Shield | Radar4Life",
  "/free-day": "Your £0 day | Radar4Life",
  "/learn": "Learn and borrow | Radar4Life",
  "/hunt": "The hunt: twelve offers, one bag | Radar4Life",
  "/ideas": "Ideas | Radar4Life",
  "/venues": "For venues | Radar4Life",
  "/submit": "Add an offer | Radar4Life",
  "/privacy": "Privacy | Radar4Life",
  "/terms": "Terms | Radar4Life",
  "/contact": "Contact | Radar4Life",
  "/how-we-are-paid": "How we are paid | Radar4Life",
  "/newsletter": "Weekly email | Radar4Life",
  "/insights": "Insights | Radar4Life",
  "/me": "Account | Radar4Life",
  "/admin": "Admin | Radar4Life",
};
const TITLE_PATHS = new Set(Object.keys(TITLES));

/** On holidays the usual opening hours do not hold, so the pages with places say it once, at the top. */
function HolidayLine() {
  const n = holidayNote(Date.now() / 1000);
  return n && <p className="holLine" role="note"><CalendarClock size={18} aria-hidden="true" /><span><b>{n.day}.</b> {n.text} Check before you go.</span></p>;
}

export default function App() {
  const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
  const [path, setPath] = useState(clean(window.location.pathname));
  const [, redraw] = useState(0);
  const real = useLocation();
  const ct = cityTopic(path);
  const city = cityFor(path) ?? ct?.city ?? null;
  const kids = /^\/kids(?:\/([a-z]+))?$/.exec(path);
  const kidCity = kids?.[1] ? CITIES.find(c => c.slug === kids[1]) ?? null : null;
  const spot = city ?? kidCity;
  // "Use my location" on a city page of the Kids guide leaves the city, so the phone's own place is shown.
  const geo = spot ? { ...real, loc: { lat: spot.lat, lng: spot.lng, label: spot.name }, shareGps: () => { real.shareGps(); if (kidCity) navigate("/kids"); } } : real;
  useEffect(() => {
    if (path.startsWith("/feed/")) return; // a post names itself
    if (city) document.title = ct ? `${TOPIC_TEXT[ct.topic].h1(city.name)} | Radar4Life` : `Free and cheap things in ${city.name} today | Radar4Life`;
    else if (kids) document.title = kidCity ? `Kids eat free in ${kidCity.name} | Radar4Life` : TITLES["/kids"];
    else if (path === "/online" && new URLSearchParams(window.location.search).get("in") === "shops") document.title = "Offers in shops across the UK | Radar4Life";
    else document.title = TITLES[path] ?? "Page not found | Radar4Life";
  }, [city, ct, kids, kidCity, path]);
  useEffect(() => { // pages for one person only, and addresses that do not exist, stay out of search
    const hide = !city && !kids && (!TITLE_PATHS.has(path) || ["/saved", "/me", "/admin", "/moderation"].includes(path));
    let m = document.querySelector<HTMLMetaElement>("meta[name=robots]");
    if (hide && !m) { m = document.createElement("meta"); m.name = "robots"; document.head.append(m); }
    if (m) m.content = hide ? "noindex" : "index, follow";
  }, [path, city, kids]);
  useEffect(() => { trackView(path); }, [path]);
  useEffect(() => { const on = () => {
      document.documentElement.classList.add("r4l-nav");
      // One atomic swap: the old page is hidden in the same frame the new one is drawn, and shown again two frames later,
      // so iOS can never keep the old page painted underneath the new one.
      const m = document.getElementById("main");
      if (m && !document.documentElement.classList.contains("sxGo")) { m.style.visibility = "hidden"; const show = () => { m.style.visibility = ""; }; requestAnimationFrame(() => requestAnimationFrame(show)); setTimeout(show, 150); }
      setPath(clean(window.location.pathname)); redraw(n => n + 1);
    }; window.addEventListener("popstate", on); return () => window.removeEventListener("popstate", on); }, []);
  const go = (p: string) => {
    writeListMapCtx({});
    if (p === "/radar") window.dispatchEvent(new Event("r4l-radar-reset"));
    navigate(p);
  };
  const isTabOn = (p: string) => {
    if (p === "/") return path === "/";
    if (p === "/radar") return path === "/radar" || city !== null;
    if (p === "/feed") return path === "/feed" || path.startsWith("/feed/");
    if (p === "/savings") return path === "/savings" || path === "/money";
    return path === p;
  };
  const vibe = vibeFor(Date.now() / 1000);
  useEffect(() => { document.documentElement.dataset.vibe = vibe; }, [vibe]);
  const app = appFor(path);
  const room = path.split("/")[1] || "home";
  useEffect(() => { document.documentElement.dataset.room = room; }, [room]);
  useEffect(() => { if (app) document.documentElement.dataset.app = app.id; else delete document.documentElement.dataset.app; }, [app]);
  const [radius] = useRadius();
  const [locOpen, setLocOpen] = useState(false);
  const [more, setMore] = useState(false);
  const closeMore = useCallback(() => setMore(false), []);
  const pickPlace = () => setLocOpen(true);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => float(bar.current), []);
  useEffect(() => lens(bar.current), [path, more]);
  return (
    <div className="wrap">
      {locOpen && <LocationSheet geo={real} onClose={() => { setLocOpen(false); if (spot) navigate("/"); }} />}
      <a className="skip" href="#main">Skip to content</a>
      <div className="brand"><span className="brandHome"><LogoMark className="brandLogo" size={34} /><span className="brandName">Radar4Life</span></span><nav className="brandTopNav" aria-label="Primary">{DESK.map(([p, label]) => <Go key={p} to={p} go={go} className={isTabOn(p) ? "on" : ""} aria-current={isTabOn(p) ? "page" : undefined}>{label}</Go>)}</nav><span className="brandEnd"><button type="button" className="locPill" aria-label={`Change location, currently ${geo.loc.label} within ${radius} miles`} onClick={pickPlace}><i aria-hidden="true" /><span>{geo.loc.label}<em> · {radius} mi</em></span><b aria-hidden="true">›</b></button><Go to="/post" go={go} className={"postTop" + (path === "/post" ? " on" : "")} aria-current={path === "/post" ? "page" : undefined}>Post an offer</Go><Go to="/saved" go={go} className="savTop" aria-label="Saved offers"><Bookmark size={20} aria-hidden="true" /></Go><ThemeButton /><AccountChip /></span></div>
      {/* page titles say what each page is; the tagline lives on the home hero */}
      <main id="main" tabIndex={-1} {...lookFor(kids ? "/kids" : path)}>
      {!TABS.some(t => t[0] === path) && <BackBar path={path} />}
      {(city !== null || kids || ["/", "/radar", "/best", "/free-day", "/map"].includes(path)) && <HolidayLine />}
      <Suspense fallback={<div className="pgWait" role="status" aria-label="Loading"><i /><i /><i /></div>}>{path === "/" ? <HomePage geo={geo} onMore={() => setMore(true)} />
        : kids ? <KidsPage geo={geo} citySlug={kidCity?.slug ?? null} />
        : path === "/fuel" ? <FuelPage geo={geo} />
        : path === "/savings" ? <SaverPage />
        : path === "/game" ? <GamePage geo={geo} />
        : path === "/free-help" ? <RightsPage />
        : path === "/social-tariffs" ? <TariffsPage />
        : path === "/sales" ? <SalesPage />
        : path === "/january" ? <JanuaryPage />
        : path === "/free-day" ? <FreeDayPage geo={geo} />
        : path === "/explore" ? <ExplorePage geo={geo} />
        : path === "/learn" ? <LearnPage />
        : path === "/hunt" ? <HuntPage />
        : path === "/money" ? <MoneyPage geo={geo} />
        : path === "/best" ? <BestPage geo={geo} />
        : path === "/ideas" ? <IdeasPage />
        : path === "/map" ? <MapPage key={path} geo={geo} />
        : path === "/feed" ? <FeedPage key={path} geo={geo} />
        : path.startsWith("/feed/") ? <ThreadPage key={path} geo={geo} path={path} />
        : path === "/how-it-works" ? <HowPage geo={geo} />
        : path === "/season" ? <SeasonPage geo={geo} />
        : path === "/online" ? <OnlinePage key={path} />
        : path === "/saved" ? <SavedPage geo={geo} />
        : path === "/alerts" ? <AlertsPage geo={geo} />
        : path === "/me" ? <AccountPage geo={geo} />
        : path === "/admin" ? <AdminPage />
        : path === "/post" ? <BusinessPostPage />
        : path === "/moderation" ? <ModerationQueuePage />
        : path === "/submit" ? <SubmitPage />
        : path === "/privacy" ? <PrivacyPage />
        : path === "/terms" ? <TermsPage />
        : path === "/venues" ? <VenuesPage />
        : path === "/about" ? <AboutPage />
        : path === "/contact" ? <ContactPage />
        : path === "/how-we-are-paid" ? <HowPaidPage />
        : path === "/newsletter" ? <NewsletterPage />
        : path === "/insights" ? <InsightsPage />
        : (path === "/radar" || city !== null) ? <RadarPage key={path} geo={geo} />
        : (
          <section className="nf" aria-labelledby="nfTitle"><h1 id="nfTitle"><Say>Wrong turning</Say></h1><p>There is no page at <code>{path}</code>. These go somewhere.</p>
            <nav aria-label="Ways on">{[["/", "Home"], ["/radar", "Near you"], ["/online", "Shop offers"], ["/map", "Map"]].map(([to, t]) => <Go key={to} to={to} go={go}>{t}</Go>)}</nav></section>
        )}</Suspense>
      </main>
      <NextDoors path={path} />
      <WelcomeJoin path={path} />
      <Horizon vibe={vibe} foot />
      <footer className="foot">
        <nav aria-label="Save money"><b>Save money</b>
          <Go to="/savings" go={go}>Money help</Go>
          <Go to="/money" go={go}>All money guides</Go>
          <Go to="/social-tariffs" go={go}>Social tariffs</Go>
          <Go to="/free-help" go={go}>Free help</Go>
          <Go to="/online" go={go}>Shop offers</Go>
          <Go to="/january" go={go}>January Shield</Go>
          <Go to="/hunt" go={go}>The hunt</Go>
          <Go to="/learn" go={go}>Learn and borrow</Go>
        </nav>
        <nav aria-label="Out and about"><b>Out and about</b>
          <Go to="/free-day" go={go}>Your £0 day</Go>
          <Go to="/kids" go={go}>Kids eat free</Go>
          <Go to="/map?layer=walks" go={go}>Walks</Go>
          <Go to="/map?layer=dogs" go={go}>Dog friendly</Go>
          <Go to="/map?layer=foodbanks" go={go}>Food banks</Go>
          <Go to="/game" go={go}>Radar Catch</Go>
        </nav>
        <nav aria-label="Stay in touch"><b>Stay in touch</b>
          <Go to="/newsletter" go={go}>Weekly email</Go>
          <Go to="/alerts" go={go}>Alerts</Go>
          <Go to="/ideas" go={go}>Ideas</Go>
          <Go to="/post" go={go}>Post a business offer</Go>
          <Go to="/submit" go={go}>Add an offer</Go>
          <a className="goL" href="/box-kit">Free box for websites</a>
        </nav>
        <nav aria-label="About"><b>About</b>
          <Go to="/how-it-works" go={go}>Guide</Go>
          <Go to="/about" go={go}>About</Go>
          <Go to="/how-we-are-paid" go={go}>How we are paid</Go>
          <Go to="/venues" go={go}>For venues</Go>
          <Go to="/contact" go={go}>Contact</Go>
          <Go to="/privacy" go={go}>Privacy</Go>
          <Go to="/terms" go={go}>Terms</Go>
        </nav>
        <div className="follow"><b>Follow Radar4Life</b>
          {SOCIAL.map(([name, url]) => <a key={name} href={url} target="_blank" rel="me noopener noreferrer">{name}</a>)}
        </div>
      </footer>
      <p className="credit">Shop names and marks belong to the shops. Drawings of the marks: <a href="https://commons.wikimedia.org/" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>.</p>
      <p className="credit">Moving pictures on Shop offers, changed by us: PD Dsign, manju, Tahir and Derk on <a href="https://lottiefiles.com/page/license" target="_blank" rel="noopener noreferrer">LottieFiles</a>.</p>
      <p className="credit">The pictures on top of Home, of the online categories and of our other pages were made with AI. They show no real people and no products on offer.</p>
      <p className="credit">Weather: <a href="https://api.met.no/" target="_blank" rel="noopener noreferrer">MET Norway</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>), rounded by us. Free and cheap session data: <a href="https://openactive.opensessions.io/" target="_blank" rel="noopener noreferrer">Open Sessions</a> (London Sport), <a href="https://www.goodgym.org/api/openactive/" target="_blank" rel="noopener noreferrer">GoodGym</a>, <a href="https://data.everyoneactive.com/OpenActive/" target="_blank" rel="noopener noreferrer">Everyone Active</a>, <a href="https://placesleisure.gs-signature.cloud/OpenActive/" target="_blank" rel="noopener noreferrer">Places Leisure</a>, <a href="https://better-admin.org.uk/api/openactive/better" target="_blank" rel="noopener noreferrer">Better</a>, <button type="button" className="linkBtn" onClick={() => navigate("/about")}>and 25 more UK leisure operators</button>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Free places: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> (ODbL). Public toilets: <a href="https://www.toiletmap.org.uk" target="_blank" rel="noopener noreferrer">Toilet Map</a> (CC BY 4.0). Food banks: <a href="https://www.givefood.org.uk" target="_blank" rel="noopener noreferrer">Give Food</a> (CC BY 4.0). Hero photo: <a href="https://unsplash.com/@tanyabarrow" target="_blank" rel="noopener noreferrer">@tanyabarrow</a>. People in the guide and in our channel pictures are models, photographed by <a href="https://unsplash.com/@ahmed_nasiru" target="_blank" rel="noopener noreferrer">Ahmed Nasiru</a>, <a href="https://unsplash.com/@lookphoto" target="_blank" rel="noopener noreferrer">Look Studio</a>, <a href="https://unsplash.com/@bangunstockproductions" target="_blank" rel="noopener noreferrer">Bangun Stock Production</a>, <a href="https://unsplash.com/@seyce" target="_blank" rel="noopener noreferrer">Maiye Jeremiah</a>, <a href="https://unsplash.com/@maximilliany" target="_blank" rel="noopener noreferrer">Maximillian Younossi</a> and <a href="https://unsplash.com/@fadkheraofficial" target="_blank" rel="noopener noreferrer">Fadkhera Official</a>. Dogs and things in those pictures: <a href="https://unsplash.com/@jhungvisuals" target="_blank" rel="noopener noreferrer">Joycelyn Hung</a>, <a href="https://unsplash.com/@fattycorgi" target="_blank" rel="noopener noreferrer">fatty corgi</a>, <a href="https://unsplash.com/@shekatherine" target="_blank" rel="noopener noreferrer">Ekaterina Shevchenko</a>, <a href="https://unsplash.com/@nuvaproductions" target="_blank" rel="noopener noreferrer">Javier Miranda</a>, <a href="https://unsplash.com/@personal_graphic" target="_blank" rel="noopener noreferrer">personalgraphic.com</a> and <a href="https://unsplash.com/@nathanspowers" target="_blank" rel="noopener noreferrer">Nathan Powers</a>, all on <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer">Unsplash</a></p>
      {more && <MoreSheet go={go} path={path} onClose={closeMore} />}
      <nav className="nav nav6 navGlass gl" aria-label="Main" ref={bar}>
        <i className="glLens" aria-hidden="true" />
        {TABS.map(([p, Icon, label]) => (
          <Go key={p} to={p} go={go} className={"navbtn" + (isTabOn(p) ? " on" : "")} aria-label={label} aria-current={isTabOn(p) ? "page" : undefined}><Icon size={20} strokeWidth={2} aria-hidden="true" /><span>{label}</span></Go>
        ))}
        <button type="button" className={"navbtn" + (more || !TABS.some(t => isTabOn(t[0])) ? " on" : "")} aria-haspopup="dialog" aria-expanded={more} onClick={() => setMore(true)}><LayoutGrid size={20} strokeWidth={2} aria-hidden="true" /><span>More</span></button>
      </nav>
    </div>
  );
}
