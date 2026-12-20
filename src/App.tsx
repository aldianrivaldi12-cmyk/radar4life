import { NextDoors } from "./PageHome";
import { lookFor } from "./looks";
import { LearnPage } from "./Learn";
import { lazy, Suspense, useEffect, useState } from "react";
import { SOCIAL } from "./social";
import { Compass, Newspaper, Globe, PiggyBank, Gamepad2, Map as MapIcon, Sun, Moon, House } from "lucide-react";
import { AdminPage, AlertsPage, BestPage, OnlinePage, RadarPage, SavedPage } from "./Pages";
import { CITIES, cityFor, cityTopic, TOPIC_TEXT } from "./cities";
import { HomePage } from "./Home";
import { LocationSheet } from "./LocationSheet";
import { BackBar } from "./BackBar";
import { LogoMark } from "./LogoMark";
import { FuelPage } from "./Fuel";
import { Onboarding } from "./Onboarding";
import { WelcomeJoin } from "./WelcomeJoin";
import { ExplorePage } from "./Explore";
import { MoneyPage } from "./Money";
import { IdeasPage } from "./Ideas";
import { navigate, trackView, useLocation, useRadius, writeListMapCtx } from "./lib";
import { AccountChip, AccountPage } from "./Account.tsx";
import { GamePage } from "./Game";
import { KidsPage } from "./Kids.tsx";
import { SaverPage } from "./Saver.tsx";
import { TariffsPage } from "./Tariffs.tsx";
import { JanuaryPage } from "./January";
import { FreeDayPage } from "./FreeDay";
import { AboutPage, ContactPage, HowPaidPage, InsightsPage, NewsletterPage, PrivacyPage, RightsPage, SubmitPage, TermsPage, VenuesPage } from "./Info";
import { BusinessPostPage, ModerationQueuePage } from "./BusinessPost";
import { FeedPage, prefetchFeed } from "./FeedPage";
import { getTheme, setTheme, type Theme } from "./theme";
import "./index.css";
import "./modern-v1.css";
import "./newsletter.css";
import "./inset.css";

function ThemeButton() {
  const [t, setT] = useState<Theme>(getTheme);
  const next: Theme = t === "dark" ? "light" : "dark";
  return (
    <button type="button" className="themeBtn" aria-label={`Switch to ${next} theme`} onClick={() => { setTheme(next); setT(next); }}>
      {t === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}

const loadMap = () => import("./MapPage").then(m => ({ default: m.MapPage }));
if (typeof window !== "undefined") { const idle = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 3000)); idle(() => { void loadMap(); fetch("https://tiles.openfreemap.org/styles/bright").then(r => r.json()).then(j => { const u = Object.values(j.sources ?? {}).map((x) => (x as { url?: string }).url).find(Boolean); if (u) void fetch(u); }).catch(() => { /* warm-up only */ }); }); }
const MapPage = lazy(loadMap); //() => import("./MapPage").then(m => ({ default: m.MapPage })));

const TABS = [["/", House, "Home"], ["/map", MapIcon, "Map"], ["/feed", Newspaper, "Feed"], ["/online", Globe, "Online"], ["/savings", PiggyBank, "Savings"], ["/game", Gamepad2, "Catch"]] as const;
// Desktop top bar keeps Radar as its own link; on phones Radar opens from Home ("See all").
const DESK = [["/", House, "Home"], ["/radar", Compass, "Radar"], ["/map", MapIcon, "Map"], ["/feed", Newspaper, "Feed"], ["/online", Globe, "Online"], ["/savings", PiggyBank, "Savings"], ["/game", Gamepad2, "Catch"]] as const;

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
    const TITLES: Record<string, string> = {
      "/": "Radar4Life — Free and cheap, checked today",
      "/radar": "Live Radar near you | Radar4Life",
      "/map": "Map of free and cheap offers | Radar4Life",
      "/feed": "Community Feed | Radar4Life",
      "/online": "Online offers & codes | Radar4Life",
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
      "/january": "January Shield | Radar4Life",
      "/free-day": "Your £0 day | Radar4Life",
      "/learn": "Learn and borrow | Radar4Life",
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
    if (city) document.title = ct ? `${TOPIC_TEXT[ct.topic].h1(city.name)} | Radar4Life` : `Free and cheap things in ${city.name} today | Radar4Life`;
    else if (kids) document.title = kidCity ? `Kids eat free in ${kidCity.name} | Radar4Life` : TITLES["/kids"];
    else document.title = TITLES[path] ?? "Page not found | Radar4Life";
  }, [city, ct, kids, kidCity, path]);
  useEffect(() => { trackView(path); }, [path]);
  useEffect(() => { const on = () => {
      document.documentElement.classList.add("r4l-nav");
      // One atomic swap: the old page is hidden in the same frame the new one is drawn, and shown again two frames later,
      // so iOS can never keep the old page painted underneath the new one.
      const m = document.getElementById("main");
      if (m) { m.style.visibility = "hidden"; const show = () => { m.style.visibility = ""; }; requestAnimationFrame(() => requestAnimationFrame(show)); setTimeout(show, 150); }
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
    if (p === "/savings") return path === "/savings" || path === "/money";
    return path === p;
  };
  const [radius] = useRadius();
  const [locOpen, setLocOpen] = useState(false);
  const pickPlace = () => setLocOpen(true);
  return (
    <div className="wrap">
      {locOpen && <LocationSheet geo={real} onClose={() => { setLocOpen(false); if (spot) navigate("/"); }} />}
      <a className="skip" href="#main">Skip to content</a>
      <div className="brand"><span className="brandHome"><LogoMark className="brandLogo" size={34} /><h1>Radar4Life</h1></span><nav className="brandTopNav" aria-label="Primary">{DESK.map(([p, , label]) => <button key={p} type="button" className={isTabOn(p) ? "on" : ""} onClick={() => go(p)}>{label}</button>)}</nav><span className="brandEnd"><button type="button" className="locPill" aria-label={`Change location, currently ${geo.loc.label} within ${radius} miles`} onClick={pickPlace}><i aria-hidden="true" /><span>{geo.loc.label} · {radius} mi</span><b aria-hidden="true">›</b></button><button type="button" className="postTop" onClick={() => go("/post")}>+ Post</button><ThemeButton /><AccountChip /></span></div>
      {/* page titles say what each page is; the tagline lives on the home hero */}
      <main id="main" tabIndex={-1} {...lookFor(kids ? "/kids" : path)}>
      {path !== "/" && <BackBar path={path} />}
      {path === "/" ? <HomePage geo={geo} />
        : kids ? <KidsPage geo={geo} citySlug={kidCity?.slug ?? null} />
        : path === "/fuel" ? <FuelPage geo={geo} />
        : path === "/savings" ? <SaverPage />
        : path === "/game" ? <GamePage geo={geo} />
        : path === "/free-help" ? <RightsPage />
        : path === "/social-tariffs" ? <TariffsPage />
        : path === "/january" ? <JanuaryPage />
        : path === "/free-day" ? <FreeDayPage geo={geo} />
        : path === "/explore" ? <ExplorePage />
        : path === "/learn" ? <LearnPage />
        : path === "/money" ? <MoneyPage />
        : path === "/best" ? <BestPage geo={geo} />
        : path === "/ideas" ? <IdeasPage />
        : path === "/map" ? <Suspense fallback={<p className="sub">Loading map…</p>}><MapPage key={path} geo={geo} /></Suspense>
        : path === "/feed" ? <FeedPage key={path} geo={geo} />
        : path === "/online" ? <OnlinePage key={path} />
        : path === "/saved" ? <SavedPage geo={geo} />
        : path === "/alerts" ? <AlertsPage geo={geo} />
        : path === "/me" ? <AccountPage />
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
          <section className="panel empty" aria-labelledby="nfTitle" style={{ margin: "24px 0" }}>
            <h2 id="nfTitle">Page not found</h2>
            <p className="sub">We could not find <code>{path}</code>. Head back to Home or open the live Radar.</p>
            <div className="row">
              <button type="button" className="save" onClick={() => go("/")}>Go to Home</button>
              <button type="button" className="pill" onClick={() => go("/radar")}>Open Radar</button>
            </div>
          </section>
        )}
      </main>
      <NextDoors path={path} />
      {path !== "/" && <Onboarding />}
      <WelcomeJoin path={path} />
      <footer className="foot">
        <nav aria-label="Save money"><b>Save money</b>
          <button onClick={() => go("/savings")}>Money help</button>
          <button onClick={() => go("/money")}>All money guides</button>
          <button onClick={() => go("/social-tariffs")}>Social tariffs</button>
          <button onClick={() => go("/free-help")}>Free help</button>
          <button onClick={() => go("/january")}>January Shield</button>
          <button onClick={() => go("/learn")}>Learn and borrow</button>
        </nav>
        <nav aria-label="Out and about"><b>Out and about</b>
          <button onClick={() => go("/free-day")}>Your £0 day</button>
          <button onClick={() => go("/kids")}>Kids eat free</button>
          <button onClick={() => go("/map?layer=walks")}>Walks</button>
          <button onClick={() => go("/map?layer=dogs")}>Dog friendly</button>
          <button onClick={() => go("/map?layer=foodbanks")}>Food banks</button>
          <button onClick={() => go("/game")}>Radar Catch</button>
        </nav>
        <nav aria-label="Stay in touch"><b>Stay in touch</b>
          <button onClick={() => go("/newsletter")}>Weekly email</button>
          <button onClick={() => go("/alerts")}>Alerts</button>
          <button onClick={() => go("/ideas")}>Ideas</button>
          <button onClick={() => go("/post")}>Post a business offer</button>
          <button onClick={() => go("/submit")}>Add an offer</button>
          <button onClick={() => window.location.assign("/box-kit")}>Free box for websites</button>
        </nav>
        <nav aria-label="About"><b>About</b>
          <button onClick={() => go("/about")}>About</button>
          <button onClick={() => go("/how-we-are-paid")}>How we are paid</button>
          <button onClick={() => go("/venues")}>For venues</button>
          <button onClick={() => go("/contact")}>Contact</button>
          <button onClick={() => go("/privacy")}>Privacy</button>
          <button onClick={() => go("/terms")}>Terms</button>
        </nav>
        <div className="follow"><b>Follow Radar4Life</b>
          {SOCIAL.map(([name, url]) => <a key={name} href={url} target="_blank" rel="me noopener noreferrer">{name}</a>)}
        </div>
      </footer>
      <p className="credit">Free and cheap session data: <a href="https://openactive.opensessions.io/" target="_blank" rel="noopener noreferrer">Open Sessions</a> (London Sport), <a href="https://www.goodgym.org/api/openactive/" target="_blank" rel="noopener noreferrer">GoodGym</a>, <a href="https://data.everyoneactive.com/OpenActive/" target="_blank" rel="noopener noreferrer">Everyone Active</a>, <a href="https://placesleisure.gs-signature.cloud/OpenActive/" target="_blank" rel="noopener noreferrer">Places Leisure</a>, <a href="https://better-admin.org.uk/api/openactive/better" target="_blank" rel="noopener noreferrer">Better</a>, <button type="button" className="linkBtn" onClick={() => navigate("/about")}>and 25 more UK leisure operators</button>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Free places: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> (ODbL). Public toilets: <a href="https://www.toiletmap.org.uk" target="_blank" rel="noopener noreferrer">Toilet Map</a> (CC BY 4.0). Food banks: <a href="https://www.givefood.org.uk" target="_blank" rel="noopener noreferrer">Give Food</a> (CC BY 4.0). Hero photo: <a href="https://unsplash.com/@tanyabarrow" target="_blank" rel="noopener noreferrer">@tanyabarrow</a> on <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer">Unsplash</a></p>
      <nav className="nav nav6 navGlass" aria-label="Main">
        {TABS.map(([p, Icon, label]) => (
          <button key={p} type="button" className={"navbtn" + (p === "/feed" ? " navFeed" : "") + (isTabOn(p) ? " on" : "")} aria-label={label} aria-current={isTabOn(p) ? "page" : undefined} onPointerDown={p === "/feed" ? () => prefetchFeed(geo.loc.lat, geo.loc.lng) : undefined} onClick={() => go(p)}><Icon size={19} strokeWidth={2} aria-hidden="true" /><span>{label}</span></button>
        ))}
      </nav>
    </div>
  );
}
