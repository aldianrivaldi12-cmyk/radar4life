import { type Item, effectiveType, leftOf, navigate, officialEnd } from "./lib";
import { cat6Of } from "./categories";
import { CAT_STYLE } from "./catStyle";
import { countdownFor } from "./countdown";
import { isHighValue } from "./priceValue";

// "Right now near you": a swipe row of real offers. Every line is a stored fact:
// category, value label, distance, and a countdown only when the end date is official.

export type RailFacts = {
  id: number;
  cat: ReturnType<typeof cat6Of>;
  title: string;
  value: string;
  big: boolean;
  where: string;
  miles: string | null;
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
    cd: cd ? { text: cd.text, dateText: cd.dateText, soon: cd.soon, label: cd.label } : null,
    note: leftOf(i, now),
  };
}

export function HomeRail({ items, now }: { items: Item[]; now: number }) {
  return (
    <div className="hrRail" role="list">
      {items.map(i => {
        const f = railFacts(i, now);
        const st = CAT_STYLE[f.cat];
        return (
          <button key={f.id} type="button" role="listitem" className="hrCard" data-cat={f.cat} onClick={() => navigate("/radar")}
            aria-label={`${st.label}: ${f.title}${f.value ? `, ${f.value}` : ""}${f.miles ? `, ${f.miles} away` : ""}${f.cd ? `. ${f.cd.label}` : ""}`}>
            <span className="hrCat"><st.Icon size={12} strokeWidth={2.4} aria-hidden="true" />{st.label}</span>
            <b className="hrTitle">{f.title}</b>
            {f.value && <span className={"hrVal" + (f.big ? " big" : "")}>{f.value}</span>}
            <span className="hrWhere">{[f.where, f.miles].filter(Boolean).join(" · ")}</span>
            {f.cd
              ? <span className={"hrCd" + (f.cd.soon ? " soon" : "")}><i>Ends in</i> <b>{f.cd.text}</b></span>
              : <span className="hrNote">{f.note}</span>}
          </button>
        );
      })}
    </div>
  );
}
