import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { navigate } from "./lib";

const NAMES: Record<string, string> = { "/radar": "Radar", "/map": "Map", "/feed": "Feed", "/season": "What’s coming up", "/online": "Shop offers", "/sales": "Shop offers", "/savings": "Savings", "/game": "Radar Catch", "/saved": "Saved", "/post": "Post an offer", "/submit": "Add an offer", "/fuel": "Petrol", "/kids": "Kids eat free", "/about": "About", "/how-we-are-paid": "How we are paid", "/free-day": "Your £0 day", "/money": "Money help", "/social-tariffs": "Social tariffs" };
const pretty = (path: string) => NAMES[path] ?? (path.startsWith("/feed/") ? "Feed" : null) ?? (path.split("/").filter(Boolean).pop() ?? "").replace(/-/g, " ").replace(/^./, c => c.toUpperCase());

// "‹ Back" on every page except Home. If the visitor came from another page of the site it goes one step back,
// otherwise (a shared link, a search result) it goes Home, so the button never leaves the site.
export function BackBar({ path }: { path: string }) {
  const depth = (window.history.state as { n?: number } | null)?.n ?? 0;
  const inApp = depth > 0;
  const up = path.startsWith("/feed/") ? "/feed" : path === "/sales" ? "/online" : "/"; // a shared post leads into the Feed, the sales page into Shop offers
  const go = () => { if (inApp) window.history.back(); else navigate(up); };
  // It stays with you while you read, below the top bar; further down only the arrow, so it covers no words.
  const [far, setFar] = useState(false);
  useEffect(() => { const on = () => setFar(window.scrollY > 160); on(); window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on); }, [path]);
  useEffect(() => { document.documentElement.classList.toggle("backUp", far); return () => document.documentElement.classList.remove("backUp"); }, [far]);
  const name = inApp ? "Back" : up === "/feed" ? "Feed" : up === "/online" ? "Shop offers" : "Home";
  return (
    <nav className={"backBar" + (far ? " far" : "")} aria-label="Back">
      <button type="button" className="backBtn" aria-label={name} onClick={go}><ChevronLeft size={16} aria-hidden="true" /><span>{name}</span></button>
      <span className="backCrumb">Home › <b>{pretty(path)}</b></span>
    </nav>
  );
}
