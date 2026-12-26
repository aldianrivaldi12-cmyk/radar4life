import { Say } from "./Say";
import { useEffect } from "react";
import { CircleHelp, Lightbulb, Mail, Plus, Store, X, type LucideIcon } from "lucide-react";
import { Go } from "./Go";
import { AppIcon } from "./AppDock";
import { appFor, appsNow } from "./apps";

type Row = [string, LucideIcon, string, string];
const REST: Row[] = [["/how-it-works", CircleHelp, "Guide", "What it is, how to use it"], ["/submit", Plus, "Add a find", "Seen it free? Send it in"], ["/newsletter", Mail, "Weekly email", "The best, every Friday"], ["/ideas", Lightbulb, "Ideas", "Tell us what to build"], ["/post", Store, "Post your offer", "Free for businesses"]];

/** Everything that is not one of the four main tabs, in one place with a plain line for each. */
export function MoreSheet({ go, path, onClose }: { go: (p: string) => void; path: string; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key); document.documentElement.classList.add("noScroll");
    return () => { window.removeEventListener("keydown", key); document.documentElement.classList.remove("noScroll"); };
  }, [onClose]);
  return (
    <div className="mo" role="dialog" aria-modal="true" aria-label="All apps">
      <button type="button" className="moBack" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div className="moIn">
        <div className="moHead"><h2><Say>All apps</Say></h2><button type="button" aria-label="Close" onClick={onClose} autoFocus><X size={20} aria-hidden="true" /></button></div>
        <div className="moApps">{appsNow().map(a => (
          <Go key={a.id} to={a.to} go={p => { onClose(); go(p); }} className={appFor(path) === a ? "on" : ""}><AppIcon app={a} size={26} /><b>{a.name}</b><small>{a.line}</small></Go>
        ))}</div>
        <section><h3>Join in</h3><div>
          {REST.map(([to, Icon, label, line]) => (
            <Go key={to} to={to} go={p => { onClose(); go(p); }} className={path === to ? "on" : ""}><Icon size={20} aria-hidden="true" /><span><b>{label}</b><small>{line}</small></span></Go>
          ))}
        </div></section>
      </div>
    </div>
  );
}
