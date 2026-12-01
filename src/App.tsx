import { useEffect, useState } from "react";
import { Radar, Map, Bookmark, Bell } from "lucide-react";
import { AdminPage, AlertsPage, MapPage, RadarPage, SavedPage } from "./Pages";
import { useLocation } from "./lib";
import { PrivacyPage, SubmitPage, TermsPage } from "./Info";
import "./index.css";

const TABS = [["/", Radar, "Radar"], ["/map", Map, "Map"], ["/saved", Bookmark, "Saved"], ["/alerts", Bell, "Alerts"]] as const;

export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const geo = useLocation();
  useEffect(() => { const on = () => setPath(window.location.pathname); window.addEventListener("popstate", on); return () => window.removeEventListener("popstate", on); }, []);
  const go = (p: string) => { window.history.pushState({}, "", p); setPath(p); window.scrollTo(0, 0); };
  return (
    <div className="wrap">
      <div className="brand"><span className="brandMark" aria-hidden="true" /><h1>Radar4Life</h1></div>
      <p className="sub">Free and cheap, near you, right now.</p>
      {path === "/map" ? <MapPage geo={geo} /> : path === "/saved" ? <SavedPage geo={geo} /> : path === "/alerts" ? <AlertsPage /> : path === "/admin" ? <AdminPage /> : path === "/submit" ? <SubmitPage /> : path === "/privacy" ? <PrivacyPage /> : path === "/terms" ? <TermsPage /> : <RadarPage geo={geo} />}
      <footer className="foot">
        <button onClick={() => go("/submit")}>Add an offer</button><span>·</span>
        <button onClick={() => go("/privacy")}>Privacy</button><span>·</span>
        <button onClick={() => go("/terms")}>Terms</button>
      </footer>
      <nav className="nav">
        {TABS.map(([p, Icon, label]) => (
          <button key={p} className={"navbtn" + (path === p ? " on" : "")} onClick={() => go(p)}><Icon size={22} /><span>{label}</span></button>
        ))}
      </nav>
    </div>
  );
}
