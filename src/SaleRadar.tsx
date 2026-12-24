import { useState } from "react";
import { BadgeCheck, BellPlus, ExternalLink, Newspaper, Share2 } from "lucide-react";
import { HOURS_26, SALES_OVER, STRIP_OVER, WAITING, endOf, gap, saleIcs, split, startOf, type Kind, type Proof, type Sale } from "./sales";
import { creditsFor, initials, logoOf, photoOf } from "./shopPhotos";
import { licenceLink, navigate } from "./lib";
import { useClock } from "./SaleStrip";
import "./sales.css";

const dm = (iso: string | number) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" }).format(new Date(typeof iso === "number" ? iso * 1000 : iso));
const SHARE = "Which winter sales are on, and when the next one starts: https://radar4life.com/sales";
const at = (s: Sale) => { const d = new Date(startOf(s) * 1000), f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...o }).format(d); const day = f({ weekday: "long", day: "numeric", month: "long" }); return s.dayOnly ? day : `${day}, ${f({ hour: "numeric", hour12: true }).replace(/\s/g, "").toLowerCase()} online`; };
function remind(s: Sale) {
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([saleIcs(s)], { type: "text/calendar;charset=utf-8" }));
  a.href = u; a.download = "radar4life-sale.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const ProofTag = ({ proof, src, read }: { proof: Proof; src: string; read?: string }) => (
  <a className={"slProof " + proof} href={src} target="_blank" rel="noopener noreferrer">
    {proof === "shop" ? <BadgeCheck size={14} aria-hidden="true" /> : <Newspaper size={14} aria-hidden="true" />}{proof === "shop" ? "Shop's own page" : "Reported"}{read && `, ${dm(read)}`}
  </a>
);

/** The shop's picture: real photo, then its own icon, then initials. A picture that fails to load falls to the next one. */
function Pic({ shop, small }: { shop: string; small?: boolean }) {
  const list = [photoOf(shop), logoOf(shop)].filter((x): x is string => !!x);
  const [k, setK] = useState(0);
  const src = list[k], photo = !!src && src === photoOf(shop);
  return <span className={"slPic" + (small ? " slSm" : "") + (photo ? " slPh" : src ? " slLg" : "")}>{src ? <img src={src} alt={photo ? `${shop} shop front` : ""} loading="lazy" decoding="async" onError={() => setK(n => n + 1)} /> : <b aria-hidden="true">{initials(shop)}</b>}</span>;
}

const KINDS: [Kind | "all", string][] = [["all", "All"], ["fashion", "Fashion"], ["home", "Home"], ["tech", "Tech"], ["beauty", "Beauty"]];

export function SalesPage() {
  const now = useClock(1000);
  const [kind, setKind] = useState<Kind | "all">("all");
  const fits = (k: Kind[]) => kind === "all" || k.includes(kind);
  const { live, next } = split(now), first = next.find(s => !s.dayOnly), soon = next.filter(s => s !== first && fits(s.kinds));
  const shown = live.filter(s => fits(s.kinds)).sort((a, b) => Number(b.proof === "shop") - Number(a.proof === "shop")), wait = WAITING.filter(w => fits(w.kinds)).sort((a, b) => a.day.localeCompare(b.day));
  const boxing = now < Date.UTC(2026, 11, 27) / 1000;
  if (now > SALES_OVER) return <div className="sl"><h1>The winter sales are over</h1><p className="slNote">See what is cheap today instead.</p><button type="button" className="slBtn" onClick={() => navigate("/online")}>Online offers</button></div>;
  return (
    <div className="sl">
      <header className={"slHero" + (first?.id === "jl" ? " pic" : "")}>
        {first?.id === "jl" && <figure><img src="/shops/john-lewis.webp" width={1280} height={720} alt="John Lewis on Oxford Street, London" /><figcaption><a href={creditsFor(["John Lewis"])[0].page} target="_blank" rel="noopener noreferrer">Photo: Kwh1050, CC BY-SA 4.0</a></figcaption></figure>}
        <div className="slHeroText">
        <p>Winter sales</p>
        <h1>{first ? <>{first.shop} starts in</> : <>{live.length} sales on now</>}</h1>
        {first && <>
          <div className="slClock" role="timer" aria-label={`Starts ${dm(startOf(first))}`}>{gap(startOf(first) - now).map(([n, l]) => <span key={l}><b>{String(n).padStart(2, "0")}</b><small>{l}</small></span>)}</div>
          <p className="slWhen">{at(first)}</p>
          <p className="slHeroNote">{first.note}</p>
          <div className="slActs">
            <button type="button" className="slBtn" onClick={() => remind(first)}><BellPlus size={18} aria-hidden="true" />Remind me</button>
            <a className="slBtn line" href={first.url} target="_blank" rel="noopener noreferrer">{first.id === "jl" ? "Sale guide" : "Open the shop"}<ExternalLink size={16} aria-hidden="true" /></a>
          </div>
        </>}
        </div>
      </header>

      <div className="slChips" role="group" aria-label="Type of shop">{KINDS.map(([k, l]) => <button type="button" key={k} className={k === kind ? "on" : ""} aria-pressed={k === kind} onClick={() => setKind(k)}>{l}</button>)}</div>

      <section aria-labelledby="slLive">
        <div className="slHead"><h3 id="slLive"><i aria-hidden="true" />On now</h3><span>{shown.length}</span></div>
        <ul className="slGrid">{shown.map(s => (
          <li key={s.id} className="slCard">
            <div className="slTop"><Pic shop={s.shop} /><div><b>{s.shop}</b><p>{s.what}</p>
              {s.note && now < startOf(s) + (startOf(s) ? 4 * 86400 : now + 1) && <small>{s.note}</small>}
              {s.end && <small>Ends {dm(endOf(s))}</small>}</div></div>
            <div className="slFoot"><ProofTag proof={s.proof} src={s.src} read={s.read} /><a className="slGo" href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${s.shop}`}>Shop<ExternalLink size={14} aria-hidden="true" /></a></div>
          </li>))}</ul>
        {!shown.length && <p className="slNote">None that we have checked. Try another type.</p>}
      </section>

      {soon.length > 0 && <section aria-labelledby="slSoon">
        <div className="slHead"><h3 id="slSoon">Starting next</h3></div>
        <ul className="slRows">{soon.map(s => <li key={s.id}><a href={s.src} target="_blank" rel="noopener noreferrer"><Pic shop={s.shop} small /><span className="slWho"><b>{s.shop}</b><span>{at(s)}. {s.proof === "shop" ? "Shop's own page" : "Reported"}, {dm(s.read)}</span></span><ExternalLink size={15} aria-hidden="true" /></a></li>)}</ul>
      </section>}

      {wait.length > 0 && now < STRIP_OVER && <section aria-labelledby="slWait">
        <div className="slHead"><h3 id="slWait">No date yet</h3></div>
        <p className="slNote">These shops had not given a 2026 date when we looked. This is when they started last year.</p>
        <ul className="slRows">{wait.map(w => <li key={w.shop}><a href={w.url} target="_blank" rel="noopener noreferrer"><Pic shop={w.shop} small /><span className="slWho"><b>{w.shop}</b><span>{w.last}</span></span><ExternalLink size={15} aria-hidden="true" /></a></li>)}</ul>
      </section>}

      {boxing && <section aria-labelledby="slOpen">
        <div className="slHead"><h3 id="slOpen">Who is open on Boxing Day</h3></div>
        <div className="slTwo">{[true, false].map(o => <div key={String(o)} className={o ? "yes" : "no"}><h4>{o ? "Open" : "Closed"}</h4><ul>{HOURS_26.filter(h => h.open === o).map(h => <li key={h.shop}><Pic shop={h.shop} small /><b>{h.shop}</b><span>{h.line}</span><ProofTag proof={h.proof} src={h.src} /></li>)}</ul></div>)}</div>
        <p className="slNote">Saturday 26 December. Hours differ by branch, so check yours before you travel.</p>
      </section>}

      <section className="slTips" aria-labelledby="slTips">
        <h3 id="slTips">Before you buy</h3>
        <p><b>Online, you can usually change your mind.</b> You normally have 14 days after delivery to cancel, sale items included. Personalised and some sealed goods are different. <a href="https://www.gov.uk/accepting-returns-and-giving-refunds" target="_blank" rel="noopener noreferrer">GOV.UK rules</a></p>
        <p><b>In a shop, ask first.</b> Shops do not have to take back something just because you changed your mind. Faulty goods are covered in a sale too.</p>
      </section>

      <a className="slBtn wide" href={"https://wa.me/?text=" + encodeURIComponent(SHARE)} target="_blank" rel="noopener noreferrer"><Share2 size={18} aria-hidden="true" />Share on WhatsApp</a>
      <p className="slNote">No shop paid to be here, and these are not affiliate links. "Reported" means we have not seen it on the shop's own page.</p>
      <details className="slCredits"><summary>Photo credits</summary><ul>{creditsFor(["John Lewis", ...live.map(s => s.shop), ...WAITING.map(w => w.shop), ...HOURS_26.map(h => h.shop)]).map(c => <li key={c.shop}>{c.shop}: <a href={c.page} target="_blank" rel="noopener noreferrer">{c.by}</a>, <a href={licenceLink(c.lic) ?? c.page} target="_blank" rel="noopener noreferrer">{c.lic}</a></li>)}</ul></details>
    </div>
  );
}
