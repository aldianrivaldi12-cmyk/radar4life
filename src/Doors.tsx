// The two doors people should not walk past: Online deals and Money help. Drawings are our own.
import { useEffect, useState } from "react";
import { ArrowRight, HandHeart, PiggyBank, ShieldCheck, Wifi } from "lucide-react";
import { type Item, fetchOnline, navigate } from "./lib";
import "./doors.css";

const YOUTH = /\b(students?|unidays|u25|under[- ]?(22|25|30)s?|youth|ages? \d\d to \d\d)\b/i;

// Real offers from the radar, one per shop, sliding past. Nothing here is made up: no offers, no ticker.
export function DealTicker() {
  const [list, setList] = useState<Item[]>([]);
  useEffect(() => {
    fetchOnline().then(items => {
      const seen = new Set<string>();
      setList((items ?? []).filter(i => {
        if (!i.placeName || !i.valueLabel || i.valueLabel.length > 18 || YOUTH.test(i.title) || seen.has(i.placeName)) return false;
        seen.add(i.placeName); return true;
      }).slice(0, 10));
    }).catch(() => {});
  }, []);
  if (list.length < 3) return null;
  return (
    <span className="drTicker" aria-hidden="true">
      <span className="drRun">{[...list, ...list].map((i, k) => <span className="drChip" key={k}><b>{i.valueLabel}</b>{i.placeName}</span>)}</span>
    </span>
  );
}

function BagArt() {
  return (
    <svg className="drArt" viewBox="0 0 160 150" aria-hidden="true">
      <g className="drFloat">
        <path d="M58 52V40a22 22 0 0 1 44 0v12" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
        <path d="M40 50h80l9 82a9 9 0 0 1-9 10H40a9 9 0 0 1-9-10z" fill="#fff" />
        <path d="M40 50h80l2 18H38z" fill="#e4e2ff" />
        <circle cx="62" cy="96" r="6" fill="#3b2fd0" /><circle cx="98" cy="96" r="6" fill="#3b2fd0" />
        <path d="M62 112q18 18 36 0" fill="none" stroke="#3b2fd0" strokeWidth="6" strokeLinecap="round" />
      </g>
      <g className="drSwing">
        <path d="M122 30l26 8 -2 30 -18 12 -22-32z" fill="#ffd23f" />
        <circle cx="123" cy="41" r="4" fill="#4338ca" />
        <text x="127" y="66" fontSize="24" fontWeight="900" textAnchor="middle" fill="#3a2300">%</text>
      </g>
      <g fill="#fff">{[[16, 40, 9], [30, 14, 6], [146, 110, 7], [12, 112, 5]].map(([x, y, r], k) => <path key={k} className="drStar" style={{ animationDelay: `${k * .5}s` }} d={`M${x} ${y - r}q${r * .25} ${r * .75} ${r} ${r}q-${r * .75} ${r * .25}-${r} ${r}q-${r * .25}-${r * .75}-${r}-${r}q${r * .75}-${r * .25} ${r}-${r}z`} />)}</g>
    </svg>
  );
}

export function PiggyArt() {
  return (
    <svg className="drArt" viewBox="0 0 160 150" aria-hidden="true">
      {[0, 1, 2].map(k => (
        <g className="drCoin" key={k} style={{ animationDelay: `${k * .9}s` }}>
          <circle cx="82" cy="24" r="13" fill="#ffd23f" stroke="#b97400" strokeWidth="3" />
          <text x="82" y="30" fontSize="16" fontWeight="900" textAnchor="middle" fill="#7a4b00">£</text>
        </g>
      ))}
      <g className="drPig">
        <path d="M46 118v16a5 5 0 0 0 5 5h8a5 5 0 0 0 5-5v-10zM100 124v10a5 5 0 0 0 5 5h8a5 5 0 0 0 5-5v-18z" fill="#e8578f" />
        <ellipse cx="80" cy="92" rx="52" ry="40" fill="#ff7fb0" />
        <path d="M108 62l20-12-2 28z" fill="#e8578f" />
        <ellipse cx="132" cy="96" rx="14" ry="17" fill="#ffa3c6" />
        <circle cx="129" cy="92" r="3" fill="#8a1f4d" /><circle cx="137" cy="100" r="3" fill="#8a1f4d" />
        <circle cx="108" cy="80" r="5" fill="#3a0d22" /><circle cx="110" cy="78" r="1.6" fill="#fff" />
        <path d="M66 60q16-7 32 0" fill="none" stroke="#8a1f4d" strokeWidth="6" strokeLinecap="round" />
        <path d="M29 86q-16-2-12-14t12-2" fill="none" stroke="#e8578f" strokeWidth="6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export const MONEY_TOOLS = [
  ["/savings", PiggyBank, "Savings Finder", "Stop paying for what you do not need", "#d0f5e4", "#0b5c3e"],
  ["/social-tariffs", Wifi, "Cheaper broadband", "Social tariffs if you get benefits", "#dbeafe", "#1e4a99"],
  ["/free-help", HandHeart, "Free help", "Support you may be able to claim", "#ece6ff", "#4326a0"],
  ["/january", ShieldCheck, "January Shield", "Get through the month after Christmas", "#fff0bd", "#5a4300"],
] as const;

export function MoneyTools() {
  return (
    <div className="drTools">
      {MONEY_TOOLS.map(([to, Icon, title, sub, bg, fg], k) => (
        <button type="button" key={to} style={{ background: bg, color: fg, ["--k" as string]: k }} onClick={() => navigate(to)}>
          <Icon className="drBig" size={74} strokeWidth={1.4} aria-hidden="true" />
          <span className="drIco"><Icon size={20} aria-hidden="true" /></span>
          <span className="drText"><b>{title}</b><small>{sub}</small></span>
        </button>
      ))}
    </div>
  );
}

export function OnlineDoor({ count }: { count?: number }) {
  return (
    <article className="drDoor online">
      <button type="button" className="drMain" onClick={() => navigate("/online")}>
        <span className="drTag">{count ? <><i />{count.toLocaleString("en-GB")} live now</> : "Online deals"}</span>
        <BagArt />
        <strong>Pay less<br />online</strong>
        <span className="drSay">Codes and offers you can use from the sofa</span>
        <DealTicker />
        <span className="drGo">Grab a deal <ArrowRight size={19} aria-hidden="true" /></span>
      </button>
    </article>
  );
}

export function MoneyDoor() {
  return (
    <article className="drDoor money">
      <button type="button" className="drMain" onClick={() => navigate("/money")}>
        <span className="drTag">Money help · free</span>
        <PiggyArt />
        <strong>Keep more<br />of your money</strong>
        <span className="drSay">Cut bills and find help you may be missing</span>
      </button>
      <MoneyTools />
    </article>
  );
}
