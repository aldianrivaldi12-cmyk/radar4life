import { type CSSProperties, useEffect, useState } from "react";
import { CalendarPlus, Check, Footprints, Mail, ReceiptText, Send, Share2 } from "lucide-react";
import { type Line, load } from "./FreeDay";
import { Go } from "./Go";
import { navigate, trackOut, type useLocation } from "./lib";
import { ukClock } from "./today";
import { SHOW_FROM, ZERO_NAME, zeroIcs, zeroOver } from "./zero";
import "./zero.css";

// £0 Saturday: one day on which people go out, pay nothing and show the receipt. The receipt is the real one from "Your £0 day", for the visitor's own place.
const KEY = "r4l_zero", URL_ = "https://radar4life.com/zero-saturday";
const was = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export function ZeroSaturdayPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { lat, lng, label } = geo.loc, [lines, setLines] = useState<Line[] | null>(null), [mine, setMine] = useState(was), [n, setN] = useState(0), [note, setNote] = useState("");
  const over = zeroOver(ukClock(Date.now() / 1000).date);
  useEffect(() => { let on = true; setLines(null); load(lat, lng).then(l => { if (on) setLines(l); }).catch(() => { if (on) setLines([]); }); return () => { on = false; }; }, [lat, lng]);
  useEffect(() => { fetch("/api/zero").then(r => (r.ok ? r.json() : null)).then((d: { n?: number } | null) => setN(d?.n ?? 0)).catch(() => { /* no total: nothing is said */ }); }, []);
  const join = async () => {
    try { const r = await fetch("/api/zero", { method: "POST" }); if (!r.ok) throw new Error(); const d = (await r.json()) as { n?: number }; setN(d.n ?? 0); setMine(true); setNote(""); try { localStorage.setItem(KEY, "1"); } catch { /* private mode */ } }
    catch { setNote("That did not reach us. Please try again."); }
  };
  const diary = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([zeroIcs()], { type: "text/calendar" })); a.download = "zero-saturday.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const invite = async () => {
    trackOut("zero-invite"); const text = `£0 Saturday, ${ZERO_NAME}. We go out for the whole day and pay nothing. Are you in?`;
    try { if (navigator.share) { await navigator.share({ text, url: URL_ }); return; } await navigator.clipboard.writeText(`${text} ${URL_}`); setNote("Invitation copied"); } catch { /* closed by the person */ }
  };
  const place = label === "your location" ? "near you" : `in ${label}`, stops = (lines ?? []).filter(l => l.key !== "loo").slice(0, 4);
  return (
    <div className="zs">
      <section className="zsTop">
        <h1 aria-label="£0 Saturday"><span className="zsRoll" aria-hidden="true"><i>£20</i><i>£12</i><i>£5</i><i>£0</i></span><span aria-hidden="true">{[..."Saturday"].map((c, k) => <u key={k} style={{ "--k": k } as CSSProperties}>{c}</u>)}</span></h1>
        <p className="zsWhen"><b>30</b><span>January<br />2027</span></p>
        <p className="zsSay">Go out for the whole day. Pay nothing. Show us the receipt.</p>
        {over ? <p className="zsNote">This one has been. Your £0 day still works every day.</p> : mine ? <p className="zsIn" role="status"><Check size={22} aria-hidden="true" />You’re in. See you on {ZERO_NAME}.</p> : <button type="button" className="zsJoin" onClick={() => void join()}>I’m in</button>}
        {!over && <div className="zsActs"><button type="button" onClick={diary}><CalendarPlus size={18} aria-hidden="true" />Add to calendar</button><button type="button" onClick={() => void invite()}><Share2 size={18} aria-hidden="true" />Invite someone</button></div>}
        {note && <p className="zsNote" role="status">{note}</p>}
        {n >= SHOW_FROM && <p className="zsNote"><b>{n.toLocaleString("en-GB")}</b> people are in</p>}
      </section>
      <section className="zsMine" aria-labelledby="zsM">
        <h2 id="zsM">Your receipt could say</h2>
        <div className="zsBill">
          <p className="zsBrand">RADAR4LIFE<small>£0 Saturday {place}</small></p>
          {lines === null ? <p className="zsWait" role="status">Printing…</p> : stops.length === 0 ? <p className="zsWait">Nothing free found close by yet. Pick another place at the top.</p> : <ul>{stops.map((l, k) => <li key={l.key} style={{ "--k": k } as CSSProperties}><span><b>{l.label}</b><small>{l.options[0].name === "Playground" ? "Local playground" : l.options[0].name}</small></span><b>£0.00</b></li>)}</ul>}
          <p className="zsPay"><span>To pay</span><b>£0.00</b></p>
        </div>
        <Go to="/free-day" go={navigate} className="zsGo">Try the whole receipt today</Go>
      </section>
      <section className="zsHow" aria-labelledby="zsH"><h2 id="zsH">How it goes</h2><ol>
        <li><Send size={22} aria-hidden="true" /><b>Say you’re in</b><span>No account and no email. We only add one to the total.</span></li>
        <li><ReceiptText size={22} aria-hidden="true" /><b>Get your receipt</b><span>On the day we print free stops close to you, all on one slip.</span></li>
        <li><Footprints size={22} aria-hidden="true" /><b>Go, then share it</b><span>Send the receipt to a friend and see who had the better day for nothing.</span></li></ol></section>
      <section className="zsFair"><h2>What £0 means here</h2><p>No ticket and nothing you must buy at any stop on the receipt. Getting there can cost money, so we look for places close to each other. Check opening times before you go.</p></section>
      <section className="zsFair"><h2>Run a museum, library or club?</h2><p>If people can come in free on {ZERO_NAME}, tell us and we will put you on the radar. A listing is free.</p><a className="zsGo" href="mailto:hello@radar4life.com?subject=%C2%A30%20Saturday"><Mail size={18} aria-hidden="true" />hello@radar4life.com</a></section>
    </div>
  );
}
