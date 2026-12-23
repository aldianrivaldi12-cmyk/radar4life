import { useEffect } from "react";
import { Baby, Bell, Bookmark, CalendarDays, CalendarHeart, CircleHelp, Fuel, Gamepad2, Globe, Lightbulb, Mail, PiggyBank, Plus, Store, Tag, X, type LucideIcon } from "lucide-react";
import { Go } from "./Go";
import { SALES_OVER } from "./sales";

type Row = [string, LucideIcon, string, string];
const GROUPS: [string, Row[]][] = [
  ["Yours", [["/how-it-works", CircleHelp, "How it works", "Five steps you can try"], ["/season", CalendarDays, "What’s coming up", "Christmas, sales, half term"], ["/saved", Bookmark, "Saved", "Offers you kept"], ["/alerts", Bell, "Alerts", "Hear about new ones"]]],
  ["Save money", [["/online", Globe, "Online offers", "Codes, samples, sales"], ["/fuel", Fuel, "Cheapest petrol", "Official prices near you"], ["/kids", Baby, "Kids eat free", "Which days, which places"], ["/savings", PiggyBank, "Money help", "Bills, grants, discounts"], ["/sales", Tag, "Winter sales", "Who is on, who is next"], ["/free-day", CalendarHeart, "A day out for £0", "We plan it for you"]]],
  ["Join in", [["/submit", Plus, "Add a find", "Seen it free? Send it in"], ["/newsletter", Mail, "Weekly email", "The best, every Friday"], ["/ideas", Lightbulb, "Ideas", "Tell us what to build"], ["/game", Gamepad2, "Radar Catch", "A game, just for fun"], ["/post", Store, "Post your offer", "Free for businesses"]]],
];

/** Everything that is not one of the four main tabs, in one place with a plain line for each. */
export function MoreSheet({ go, path, onClose }: { go: (p: string) => void; path: string; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key); document.documentElement.classList.add("noScroll");
    return () => { window.removeEventListener("keydown", key); document.documentElement.classList.remove("noScroll"); };
  }, [onClose]);
  return (
    <div className="mo" role="dialog" aria-modal="true" aria-label="More">
      <button type="button" className="moBack" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div className="moIn">
        <div className="moHead"><h2>More</h2><button type="button" aria-label="Close" onClick={onClose} autoFocus><X size={20} aria-hidden="true" /></button></div>
        {GROUPS.map(([name, rows]) => (
          <section key={name}><h3>{name}</h3><div>
            {rows.filter(r => r[0] !== "/sales" || Date.now() / 1000 < SALES_OVER).map(([to, Icon, label, line]) => (
              <Go key={to} to={to} go={p => { onClose(); go(p); }} className={path === to ? "on" : ""}><Icon size={20} aria-hidden="true" /><span><b>{label}</b><small>{line}</small></span></Go>
            ))}
          </div></section>
        ))}
      </div>
    </div>
  );
}
