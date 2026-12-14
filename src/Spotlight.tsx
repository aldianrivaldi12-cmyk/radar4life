// The four things people should see first: kids eat free today, cheapest petrol, money help and online deals.
import { ArrowRight, Fuel } from "lucide-react";
import { DealTicker, PiggyArt } from "./Doors";
import { KID_DEALS, onDay, ukDate } from "./kids";
import { navigate } from "./lib";
import { bg } from "./pics";

const pic = (id: string) => ({ ["--pic" as string]: bg(id, 800) });

export function Spotlight({ now, fuel, tank, owed, online, place }: { now: number; fuel: number | null; tank: string | null; owed: number | null; online?: number; place: string }) {
  const today = ukDate(now * 1000);
  const free = KID_DEALS.filter(d => d.price === "Free" && onDay(d, today));
  return (
    <section className="spot" aria-labelledby="spotT">
      <h3 id="spotT">Save today</h3>
      <div className="spotGrid">
        {free.length > 0 && (
          <button type="button" className="sp kids" style={pic("1759678595341-fb3d4412c55b")} onClick={() => navigate("/kids")}>
            <span className="spBig">{free.length}</span>
            <span className="spTxt"><b>places feed kids free today</b><small>{free.slice(0, 3).map(d => d.place.replace(" Café", "")).join(" · ")} and more</small></span>
            <span className="spStamp" aria-hidden="true">FREE<i>kids</i></span>
          </button>
        )}
        <button type="button" className="sp petrol" style={pic("1644246905181-c3753e9a82bd")} onClick={() => navigate("/fuel")}>
          <span className="spKick"><Fuel size={14} aria-hidden="true" /> Petrol</span>
          <span className="spLed">{fuel != null ? fuel.toFixed(1) : "–"}<i>p</i></span>
          <small>{fuel != null ? `cheapest near ${place}` : "official UK prices"}</small>
          {tank && <em className="spTank">{tank}</em>}
        </button>
        <button type="button" className="sp money" style={pic("1607863680198-23d4b2565df0")} onClick={() => navigate(owed ? "/savings" : "/money")}>
          <PiggyArt />
          <span className="spKick">Money help</span>
          <b>{owed ? `You may be owed £${owed.toLocaleString("en-GB")}` : "Keep more of your money"}</b>
        </button>
        <button type="button" className="sp online" style={pic("1758598738092-a7cd486baadd")} onClick={() => navigate("/online")}>
          <span className="spRow"><b>Online deals</b><span>{online ? `${online.toLocaleString("en-GB")} live` : ""} <ArrowRight size={16} aria-hidden="true" /></span></span>
          <DealTicker />
        </button>
      </div>
    </section>
  );
}
