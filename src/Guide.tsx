import { useMemo, useState } from "react";
import { BadgeCheck, ChevronRight, Fuel, HandCoins, HeartHandshake, Landmark, Navigation, ShoppingBag, UserX, Utensils, X } from "lucide-react";
import { Go } from "./Go";
import { Dial } from "./PriceRadar";
import { isShelf } from "./engine";
import { type Item, navigate } from "./lib";
import { forSome, priceTag, shortTitle } from "./priceTag";
import { codeOf } from "./steals";
import "./guide.css";

/*
  The guide at the top of Home, in plain words: what Radar4Life is, how to use it, what you get.
  On a phone the three parts are tabs; on a wide screen they stand side by side. The examples are real offers for the visitor's place; without one the plain line stands there.
*/
const plain = (i: Item) => !isShelf(i) && !forSome(i) && !!priceTag(i.valueLabel, i.title) && !/cocktail|wine|beer|18\+|volunteer/i.test(i.title);
const near = (l: Item[]) => [...l].sort((a, b) => (a.distanceMiles ?? 99) - (b.distanceMiles ?? 99));
const where = (i: Item) => i.placeName.split(",")[0];

/** What you can find here: four things, each with one that is really on. */
export function Finds({ local, best }: { local: Item[]; best: Item[] }) {
  const l = useMemo(() => near(local).filter(plain), [local]), out = l.find(i => /museum|galler|castle|abbey|cathedral|garden/i.test(`${i.title} ${i.placeName}`) && /^free\b/i.test(i.valueLabel)), kid = l.find(i => /kids eat|kids meal/i.test(i.title)), shop = best.find(plain);
  const rows: [string, typeof Fuel, string, string][] = [
    ["/radar", Landmark, "Days out", out ? `${where(out)}: ${out.valueLabel.toLowerCase()}` : "Museums, walks, swims, events"],
    ["/online", ShoppingBag, "Shops and codes", shop ? `${where(shop)}: ${shop.valueLabel.toLowerCase()}` : "Money off, with the code"],
    ["/kids", Utensils, "Kids’ meals", kid ? `${where(kid)}: ${kid.valueLabel.toLowerCase()}` : "Where children eat free"],
    ["/savings", Fuel, "Petrol and bills", "Cheapest pumps, help with bills"],
  ];
  return <ul className="gdFinds">{rows.map(([to, Icon, a, b]) => <li key={to}><Go to={to} go={navigate}><Icon size={24} aria-hidden="true" /><b>{a}</b><small>{b}</small></Go></li>)}</ul>;
}
/** Four steps, each with a small picture of the real screen beside it. */
function Steps({ local, best }: { local: Item[]; best: Item[] }) {
  const l = useMemo(() => near(local).filter(plain), [local]), card = l.find(i => shortTitle(i) !== i.placeName) ?? l[0] ?? best[0], t = card && priceTag(card.valueLabel, card.title), two = l.slice(0, 2).map(i => priceTag(i.valueLabel, i.title)!), code = best.map(codeOf).find(Boolean);
  return <ol className="gdSteps">
    <li><span className="gdPic pA" aria-hidden="true"><i>LS1 3AA</i><em>Go</em></span><span><b>Type your postcode</b><small>Or tap “Use my location”.</small></span></li>
    <li><span className="gdPic pB" aria-hidden="true"><Dial rings={[{ mi: 0, r: 0.45 }]} />{two.map((x, k) => <i key={k} className={"gdP" + k}>{x.big}</i>)}</span><span><b>Look at the radar</b><small>You are in the middle. The prices around you are offers.</small></span></li>
    <li><span className="gdPic pC" aria-hidden="true">{t && <i>{t.big}</i>}<s /><s /></span><span><b>Tap a price</b><small>You see what it is, where, how far and when we checked it.</small></span></li>
    <li><span className="gdPic pD" aria-hidden="true"><em><Navigation size={12} />Take me there</em>{code && <i>{code}</i>}</span><span><b>Go, or copy the code</b><small>Directions for places, a code or a link for shops.</small></span></li>
  </ol>;
}
const GET: [typeof Fuel, string, string][] = [
  [HandCoins, "Spend less", "See the free and cheap choice before you go out or buy."],
  [UserX, "Free, without an account", "No price, no sign-up, no card details."],
  [BadgeCheck, "Offers you can trust", "Each one shows its source and the day we checked it."],
  [HeartHandshake, "Nobody pays to be first", "A paid listing always says so."],
];
const TABS = ["What it is", "How to use it", "What you get"];

export function Guide({ local, best, onClose }: { local: Item[]; best: Item[]; onClose: () => void }) {
  const [tab, setTab] = useState(0);
  return (
    <section className="gd" aria-labelledby="gdT">
      <div className="gdTop"><h2 id="gdT">What is Radar4Life?</h2><p>A free website that finds what is free or cheap near you, and online. It works all over the UK.</p>
        <button type="button" className="gdX" aria-label="Hide the guide" onClick={onClose}><X size={18} aria-hidden="true" /></button></div>
      <div className="gdTabs" role="group" aria-label="Guide">{TABS.map((t, k) => <button key={t} type="button" aria-pressed={k === tab} onClick={() => setTab(k)}>{t}</button>)}</div>
      <div className="gdBody" data-tab={tab}>
        <div><h3>You can find</h3><Finds local={local} best={best} /></div>
        <div><h3>How to use it</h3><Steps local={local} best={best} /></div>
        <div><h3>What you get</h3><ul className="gdGet">{GET.map(([Icon, a, b]) => <li key={a}><Icon size={22} aria-hidden="true" /><span><b>{a}</b><small>{b}</small></span></li>)}</ul></div>
      </div>
      <Go to="/how-it-works" go={navigate} className="gdMore">Open the full guide<ChevronRight size={18} aria-hidden="true" /></Go>
    </section>
  );
}
