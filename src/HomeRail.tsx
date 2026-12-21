import { useState } from "react";
import { type Item, effectiveType, leftOf, officialEnd } from "./lib";
import { cat6Of } from "./categories";
import { CAT_STYLE } from "./catStyle";
import { countdownFor } from "./countdown";
import { isHighValue } from "./priceValue";

// "Right now near you": a swipe row of real offers. Every line is a stored fact:
// category, value label, distance, a real photo when we have one, and a countdown only for official end dates.

export type RailFacts = {
  id: number;
  cat: ReturnType<typeof cat6Of>;
  title: string;
  value: string;
  big: boolean;
  where: string;
  miles: string | null;
  photo: string | null;
  cd: { text: string; dateText: string; soon: boolean; label: string } | null;
  note: string;
};

export function railFacts(i: Item, now: number): RailFacts {
  const cat = cat6Of(i);
  const cd = countdownFor({ source: i.source, officialEndAt: officialEnd(i) }, now);
  const value = (i.valueLabel || "").trim();
  return {
    id: i.id,
    cat,
    title: i.title,
    value,
    big: value !== "" && isHighValue({ pureFree: effectiveType(i) === "free", category: cat, valueLabel: value }),
    where: i.placeName || "",
    miles: i.distanceMiles != null && Number.isFinite(i.distanceMiles) ? `${i.distanceMiles.toFixed(1)} mi` : null,
    photo: i.ogImageUrl || i.imageUrl || null, // same rule as the offer card: official og:image, then a verified venue photo
    cd: cd ? { text: cd.text, dateText: cd.dateText, soon: cd.soon, label: cd.label } : null,
    note: leftOf(i, now),
  };
}

function RailCard({ item, now, first, onOpen }: { item: Item; now: number; first: boolean; onOpen: (i: Item) => void }) {
  const f = railFacts(item, now);
  const st = CAT_STYLE[f.cat];
  const [bad, setBad] = useState(false);
  const photo = f.photo && !bad ? f.photo : null;
  const [logoBad, setLogoBad] = useState(false);
  const logo = !photo && item.brandDomain && !logoBad ? `/api/brand/${item.brandDomain}` : null;
  return (
    <button type="button" role="listitem" className={"hrCard mu" + (photo ? " hasPhoto" : "")} data-cat={f.cat} onClick={() => onOpen(item)}
      aria-label={`${st.label}: ${f.title}${f.value ? `, ${f.value}` : ""}${f.miles ? `, ${f.miles} away` : ""}${f.cd ? `. ${f.cd.label}` : ""}. Open details`}>
      <span className={"muVis" + (photo ? " photo" : "")}>
        {photo && <img src={photo} alt="" loading={first ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />}
        {logo && <img className="muLogo" src={logo} alt="" loading="lazy" decoding="async" onError={() => setLogoBad(true)} />}
        <span className="hrCat"><st.Icon size={12} strokeWidth={2.4} aria-hidden="true" />{st.label}</span>
        {photo ? (f.value && <span className="muBadge">{f.value}</span>) : <span className={"muPrice" + (f.big ? " big" : "")}>{f.value || st.label}</span>}
      </span>
      <span className="muBody">
        <b className="hrTitle">{f.title}</b>
        <span className="hrWhere">{f.miles && <b>{f.miles}</b>}{f.miles && f.where ? " · " : ""}{f.where}</span>
        {f.cd
          ? <span className={"hrCd" + (f.cd.soon ? " soon" : "")}><i>Ends in</i> <b>{f.cd.text}</b></span>
          : <span className="hrNote">{f.note}</span>}
      </span>
    </button>
  );
}

export function HomeRail({ items, now, onOpen }: { items: Item[]; now: number; onOpen: (i: Item) => void }) {
  return (
    <div className="hrRail" role="list">
      {items.map((i, k) => <RailCard key={i.id} item={i} first={k < 2} now={now} onOpen={onOpen} />)}
    </div>
  );
}
