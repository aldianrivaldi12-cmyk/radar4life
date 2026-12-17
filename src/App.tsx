import { NextDoors } from "./PageHome";
import { lookFor } from "./looks";
import { LearnPage } from "./Learn";
import { lazy, Suspense, useEffect, useState } from "react";
import { SOCIAL } from "./social";
import { Radar, Globe, PiggyBank, Gamepad2, Map as MapIcon, Sun, Moon, ChevronLeft } from "lucide-react";
import { AdminPage, AlertsPage, BestPage, OnlinePage, RadarPage, SavedPage } from "./Pages";
import { CITIES, cityFor, cityTopic, TOPIC_TEXT } from "./cities";
import { HomePage } from "./Home";
import { LogoMark } from "./LogoMark";
import { FuelPage } from "./Fuel";
import { Onboarding } from "./Onboarding";
import { ExplorePage } from "./Explore";
import { MoneyPage } from "./Money";
import { IdeasPage } from "./Ideas";
import { goBack, navigate, trackView, useLocation } from "./lib";
import { AccountChip, AccountPage } from "./Account.tsx";
import { GamePage } from "./Game";
import { KidsPage } from "./Kids.tsx";
import { SaverPage } from "./Saver.tsx";
import { TariffsPage } from "./Tariffs.tsx";
import { JanuaryPage } from "./January";
import { FreeDayPage } from "./FreeDay";
import { AboutPage, ContactPage, HowPaidPage, InsightsPage, NewsletterPage, PrivacyPage, RightsPage, SubmitPage, TermsPage, VenuesPage } from "./Info";
import { BusinessPostPage, ModerationQueuePage } from "./BusinessPost";
import { getTheme, setTheme, type Theme } from "./theme";
import "./index.css";
import "./modern-v1.css";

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

const TABS = [["/radar", Radar, "Radar"], ["/map", MapIcon, "Map"], ["/online", Globe, "Online"], ["/savings", PiggyBank, "Savings"], ["/game", Gamepad2, "Catch"]] as const;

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
  useEffect(() => { if (city) document.title = ct ? `${TOPIC_TEXT[ct.topic].h1(city.name)} | Radar4Life` : `Free and cheap things in ${city.name} today | Radar4Life`; }, [city, ct]);
  useEffect(() => { trackView(path); }, [path]);
  useEffect(() => { const on = () => { setPath(clean(window.location.pathname)); redraw(n => n + 1); }; window.addEventListener("popstate", on); return () => window.removeEventListener("popstate", on); }, []);
  const go = (p: string) => navigate(p);
  // Installed to the Home Screen there is no browser Back button, so every screen below the five tabs gets one.
  const showBack = path !== "/" && (!TABS.some(t => t[0] === path) || window.location.search !== "");
  return (
    <div className="wrap">
      <a className="skip" href="#main">Skip to content</a>
      <div className="brand">{showBack && <button type="button" className="backBtn" aria-label="Back" onClick={goBack}><ChevronLeft size={22} aria-hidden="true" /></button>}<button type="button" className="brandHome" onClick={() => go("/")} aria-label="Radar4Life home"><LogoMark className="brandLogo" size={34} /><h1>Radar4Life</h1></button><nav className="brandTopNav" aria-label="Primary">{TABS.map(([p, , label]) => <button key={p} type="button" className={path === p ? "on" : ""} onClick={() => go(p)}>{label}</button>)}</nav><span className="brandEnd"><ThemeButton /><AccountChip /></span></div>
      {/* page titles say what each page is; the tagline lives on the home hero */}
      <main id="main" tabIndex={-1} {...lookFor(kids ? "/kids" : path)}>
      {path === "/" ? <HomePage geo={geo} />  : kids ? <KidsPage geo={geo} citySlug={kidCity?.slug ?? null} /> : path === "/fuel" ? <FuelPage geo={geo} /> : path === "/savings" ? <SaverPage /> : path === "/game" ? <GamePage geo={geo} /> : path === "/free-help" ? <RightsPage /> : path === "/social-tariffs" ? <TariffsPage /> : path === "/january" ? <JanuaryPage /> : path === "/free-day" ? <FreeDayPage geo={geo} /> : path === "/explore" ? <ExplorePage /> : path === "/learn" ? <LearnPage /> : path === "/money" ? <MoneyPage /> : path === "/best" ? <BestPage geo={geo} /> : path === "/ideas" ? <IdeasPage /> : path === "/map" ? <Suspense fallback={<p className="sub">Loading map…</p>}><MapPage geo={geo} /></Suspense> : path === "/online" ? <OnlinePage /> : path === "/saved" ? <SavedPage geo={geo} /> : path === "/alerts" ? <AlertsPage geo={geo} /> : path === "/me" ? <AccountPage /> : path === "/admin" ? <AdminPage /> : path === "/post" ? <BusinessPostPage /> : path === "/moderation" ? <ModerationQueuePage /> : path === "/submit" ? <SubmitPage /> : path === "/privacy" ? <PrivacyPage /> : path === "/terms" ? <TermsPage /> : path === "/venues" ? <VenuesPage /> : path === "/about" ? <AboutPage /> : path === "/contact" ? <ContactPage /> : path === "/how-we-are-paid" ? <HowPaidPage /> : path === "/newsletter" ? <NewsletterPage /> : path === "/insights" ? <InsightsPage /> : <RadarPage geo={geo} />}
      </main>
      <NextDoors path={path} />
      {path !== "/" && <Onboarding />}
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
      <p className="credit">Free and cheap session data: <a href="https://openactive.opensessions.io/" target="_blank" rel="noopener noreferrer">Open Sessions</a> (London Sport), <a href="https://www.goodgym.org/api/openactive/" target="_blank" rel="noopener noreferrer">GoodGym</a>, <a href="https://data.everyoneactive.com/OpenActive/" target="_blank" rel="noopener noreferrer">Everyone Active</a>, <a href="https://placesleisure.gs-signature.cloud/OpenActive/" target="_blank" rel="noopener noreferrer">Places Leisure</a>, <a href="https://better-admin.org.uk/api/openactive/better" target="_blank" rel="noopener noreferrer">Better</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Free places: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> (ODbL). Public toilets: <a href="https://www.toiletmap.org.uk" target="_blank" rel="noopener noreferrer">Toilet Map</a> (CC BY 4.0). Food banks: <a href="https://www.givefood.org.uk" target="_blank" rel="noopener noreferrer">Give Food</a> (CC BY 4.0). Hero photo: <a href="https://unsplash.com/@tanyabarrow" target="_blank" rel="noopener noreferrer">@tanyabarrow</a> on <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer">Unsplash</a></p>
      <nav className="nav" aria-label="Main">
        {TABS.map(([p, Icon, label]) => (
          <button key={p} className={"navbtn" + (path === p ? " on" : "")} aria-label={label} aria-current={path === p ? "page" : undefined} onClick={() => go(p)}><Icon size={20} aria-hidden="true" /><span>{label}</span></button>
        ))}
      </nav>
    </div>
  );
}
