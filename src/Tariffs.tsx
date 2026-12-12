import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Search, Smartphone, Wifi } from "lucide-react";
import { PageHead } from "./PageHead";
import { navigate } from "./lib";
import { TARIFFS, TARIFF_SOURCE, gbp2, type Nation } from "./tariffs";

type Kind = "all" | "broadband" | "mobile";
type Sort = "price" | "speed";
const NATIONS: ("All" | Nation)[] = ["All", "England", "Scotland", "Wales", "Northern Ireland"];

export function TariffsPage() {
  const [kind, setKind] = useState<Kind>("all");
  const [nation, setNation] = useState<"All" | Nation>("All");
  const [sort, setSort] = useState<Sort>("price");
  const [q, setQ] = useState("");

  useEffect(() => { document.title = "Social tariffs compared: cheaper broadband and mobile | Radar4Life"; }, []);

  const cheapest = useMemo(() => Math.min(...TARIFFS.map(x => x.price)), []);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const r = TARIFFS.filter(x =>
      (kind === "all" || (kind === "mobile") === x.mobile) &&
      (nation === "All" || x.nations.includes(nation)) &&
      (!s || (x.provider + " " + x.plan + " " + x.where).toLowerCase().includes(s)));
    return [...r].sort((a, b) => sort === "price" ? a.price - b.price || (b.mbps ?? 0) - (a.mbps ?? 0) : (b.mbps ?? -1) - (a.mbps ?? -1) || a.price - b.price);
  }, [kind, nation, sort, q]);
  const low = list.length ? Math.min(...list.map(x => x.price)) : 0;

  return (
    <div className="tf">
      <PageHead icon={Wifi} tone="sky" title="Social tariffs compared" sub="Cheaper broadband and mobile plans for people on certain benefits." stat={TARIFFS.length} statLabel="plans" />

      <section className="tfIntro">
        <p>A social tariff is a normal package at a lower price, from {gbp2(cheapest)} a month. They are for people claiming Universal Credit, Pension Credit and some other benefits. Many are not advertised, so <b>ask your provider for the social tariff by name</b>.</p>
      </section>

      <section className="tfFilters" aria-label="Filters">
        <div className="chips" role="group" aria-label="Type">
          {([["all", "All"], ["broadband", "Broadband"], ["mobile", "Mobile"]] as [Kind, string][]).map(([k, l]) =>
            <button key={k} type="button" className={"pill" + (kind === k ? " on" : "")} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}
        </div>
        <div className="tfRow">
          <label className="tfSel">Where do you live?
            <select value={nation} onChange={e => setNation(e.target.value as "All" | Nation)}>
              {NATIONS.map(n => <option key={n} value={n}>{n === "All" ? "Whole UK" : n}</option>)}
            </select>
          </label>
          <label className="tfSel">Sort by
            <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
              <option value="price">Lowest price</option>
              <option value="speed">Fastest speed</option>
            </select>
          </label>
        </div>
        <label className="tfSearch"><Search size={16} aria-hidden="true" />
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search a provider or area" aria-label="Search a provider or area" />
        </label>
      </section>

      <h3 className="tfCount">{list.length} {list.length === 1 ? "plan" : "plans"}{sort === "price" ? ", cheapest first" : ", fastest first"}</h3>

      {list.length === 0 && <p className="tfEmpty">Nothing matches. Clear the search or choose another area.</p>}

      {list.map((x, i) => (
        <article key={x.provider + x.plan} className={"tfCard" + (x.mobile ? " tfMob" : "") + (sort === "price" && list.length > 1 && x.price === low ? " tfBest" : "")} style={{ ["--n" as string]: i }}>
          <div className="tfTop">
            <div className="tfName">
              <span className="tfProv">{x.mobile ? <Smartphone size={14} aria-hidden="true" /> : <Wifi size={14} aria-hidden="true" />}{x.provider}</span>
              <b>{x.plan}</b>
            </div>
            <div className="tfPrice"><b>{gbp2(x.price)}</b><small>a month</small></div>
          </div>
          <div className="tfMeta">
            <span><em>Speed</em>{x.speed}</span>
            <span><em>Available</em>{x.where}</span>
          </div>
          {sort === "price" && list.length > 1 && x.price === low && <span className="tfBadge">Lowest price here</span>}
          {!x.everywhere && <span className="tfLocal">Only in some areas. Check your address with the provider.</span>}
          {x.note && <span className="tfLocal">{x.note}</span>}
        </article>
      ))}

      <section className="tfSrc">
        <h3>Where this comes from</h3>
        <p>Source: Ofcom, "{TARIFF_SOURCE.title}", updated {TARIFF_SOURCE.updated}. © Ofcom. We copied the plans, prices and speeds as Ofcom shows them and last checked on {TARIFF_SOURCE.checked}. Providers can change prices at any time, so confirm the price and your address with the provider before you switch.</p>
        <a className="save tfGo" href={TARIFF_SOURCE.url} target="_blank" rel="noopener noreferrer">Open the official Ofcom list <ExternalLink size={14} aria-hidden="true" /></a>
        <p className="fine">We earn nothing from this page. There are no commissions, no tracked links and no sign-up. Ofcom is not connected to Radar4Life. This is a guide, not advice.</p>
      </section>

      <div className="svNext">
        <button type="button" className="ghost" onClick={() => navigate("/savings")}>Check what else you may be owed</button>
        <button type="button" className="ghost" onClick={() => navigate("/free-help")}>All official schemes</button>
      </div>
    </div>
  );
}
