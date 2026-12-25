import { takeTurns } from "./choices";
import { isShelf } from "./engine";
import { forSome } from "./priceTag";
// A few real finds near the visitor, for pages that would otherwise be empty.
import { useMemo } from "react";
import { runsToday, useLocation, useNow, useRadius } from "./lib";
import { useOffers } from "./Pages";
import { daypart, getTaste, score } from "./smart";

export function usePicks(n: number) {
  const { loc } = useLocation();
  const [radius] = useRadius();
  const now = useNow();
  const { items } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: String(radius) }, `${loc.lat},${loc.lng},${radius}`);
  const list = useMemo(() => {
    const t = getTaste(), lift = daypart(now).lift, seen = new Set<string>();
    const all = (items ?? []).filter(i => runsToday(i, now)), pool = all.filter(i => !isShelf(i) && !forSome(i));
    return takeTurns((pool.length >= n ? pool : [...pool, ...(items ?? []).filter(i => !isShelf(i) && !forSome(i) && !pool.includes(i))]).sort((a, b) => score(b, now, t, lift) - score(a, now, t, lift))
      .filter(i => { const k = i.placeName.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })).slice(0, n); // food never leads
  }, [items, now, n]);
  return { list, place: loc.label, items };
}
