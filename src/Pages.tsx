import { Word } from "./Word";
import { Say } from "./Say";
import { face } from "./steals";
import "./hunt.css";
import { Go } from "./Go";
import { Row } from "./Row";
import { atPlace, isYouth } from "./where";
import { PICKS, takeTurns } from "./choices";
import { CAT_STYLE } from "./catStyle";
import { forSome } from "./priceTag";
import { Ranks } from "./Ranks";
import { Slip, Stop } from "./Slip";
import { Solid } from "./Solid";
import { WAYS, type Way, slipKind, wayOf } from "./ways";
import { street } from "./street";
import { AlertsTop, SavedTop } from "./Yours";

import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Armchair, Gift, Laptop, PawPrint, Shirt, SprayCan, Globe, MapPin, Sparkles, ShieldCheck, Share2, SlidersHorizontal, Tag, X, Scissors, Store, ChevronRight } from "lucide-react";
import { Card, DensityToggle } from "./Card";
import { PageHead } from "./PageHead";
import { gain, Scene } from "./Scene";
import { PromoHead } from "./PromoHead";
import { JoinBox } from "./Join";
const Scope = lazy(() => import("./Scope").then(m => ({ default: m.Scope })));
import { kindOf, TOPICS, CAT_TONE } from "./topics";
import { CAT6_IDS, CAT6_MAP, cat6Of, isCat6, isFamilyItem, resolveLegacyCat } from "./categories";
import { Asked } from "./Asked";
import { doorOnly } from "./mind";
import { AISLES, aislesOf, isAisle } from "./aisles";
import { daypart, getTaste, groupRepeats, interleave, spread, matches, parseQuery, nearness, relax, score } from "./smart";
import { type Item, cachedItems, cachedOnline, effectiveType, endsToday, fetchItems, fetchOnline, loadStats, peekStats, isLiveNowItem, isOpenNow, isPastDated, navigate, readListMapCtx, report, reportMiss, shareLink, useLocation, useNow, useRadius, useReported, useSaved, writeListMapCtx, heatOf, isStanding } from "./lib";
import { TOPIC_TEXT, cityFor, cityTopic } from "./cities";

const TYPES = ["all", "free", "coupons", "deals", "clearance", "events"];
const CATS = ["all", ...CAT6_IDS];
const cap = (s: string) => (isCat6(s) ? CAT6_MAP[s].short : s[0].toUpperCase() + s.slice(1));
const qp = (k: string, ok: string[]) => { const v = new URLSearchParams(window.location.search).get(k) ?? ""; return ok.includes(v) ? v : "all"; };

/** Offers nobody has looked at for ten days stand behind the fresh ones; their card says the date. */
const LONG_AGO = 10 * 86400;
export function useOffers(params: Record<string, string>, key: string) {
  // The last answer for these same filters is shown at once and refreshed in the background.
  const [items, setItems] = useState<Item[] | null>(() => cachedItems(params));
  const [err, setErr] = useState("");
  const load = () => fetchItems(params).then(i => { setItems(i); setErr(""); }).catch(e => setErr(e.message));
  useEffect(() => {
    const held = cachedItems(params);
    if (held) setItems(held);
    load();
    const on = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { items, err, retry: () => { setErr(""); void load(); } };
}

const SORTS: [string, string][] = [["best", "Best right now"], ["near", "Nearest"], ["soon", "Ending soon"], ["hot", "Hottest"], ["save", "Biggest saving"], ["new", "Recently checked"]];
function useFilter(items: Item[] | null, online: boolean) {
  const [q, setQ] = useState(() => {
    const sp = new URLSearchParams(window.location.search).get("q");
    if (sp !== null) return sp;
    return online ? "" : (readListMapCtx().q ?? "");
  });
  const [sort, setSort] = useState("best");
  const [kind, setKind] = useState("all");
  const [openOnly, setOpenOnly] = useState(() => {
    if (online) return false;
    const sp = new URLSearchParams(window.location.search).get("open");
    if (sp !== null) return sp === "1";
    return !!readListMapCtx().openNow;
  });
  const kinds = useMemo(() => {
    const m = new Map<string, number>();
    (items ?? []).forEach(i => { const k = kindOf(i); m.set(k, (m.get(k) ?? 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);
  const parsed = useMemo(() => parseQuery(q), [q]);
  const [loose, setLoose] = useState("");
  const apply = (list: Item[]) => {
    const nowS = Math.floor(Date.now() / 1000);
    const base = list.filter(i => (!openOnly || isOpenNow(i, nowS)) && (kind === "all" || kindOf(i) === kind));
    let out = q.trim() ? base.filter(i => matches(i, parsed, nowS, kindOf(i))) : base;
    let why0 = "";
    if (q.trim() && out.length === 0) for (const r of relax(parsed)) { const o = base.filter(i => matches(i, r.p, nowS, kindOf(i))); if (o.length) { out = o; why0 = r.dropped; break; } }
    if (why0 !== loose) queueMicrotask(() => setLoose(why0));
    out = groupRepeats(out);
    const taste = getTaste(), lift = daypart(nowS).lift, sc = new Map(out.map(i => [i.id, score(i, nowS, taste, lift)]));
    const by: Record<string, (a: Item, b: Item) => number> = {
      best: (a, b) => (sc.get(b.id) ?? 0) - (sc.get(a.id) ?? 0),
      near: (a, b) => (a.distanceMiles ?? 1e9) - (b.distanceMiles ?? 1e9), soon: (a, b) => a.endAt - b.endAt,
      hot: (a, b) => heatOf(b) - heatOf(a) || (sc.get(b.id) ?? 0) - (sc.get(a.id) ?? 0),
      save: (a, b) => b.savingPence - a.savingPence, new: (a, b) => b.checkedAt - a.checkedAt,
    };
    out.sort(by[sort] ?? by.best);
    if (q.trim() && sort === "best") { const n = new Map(out.map(i => [i.id, nearness(i, parsed)])); out = [...out].sort((a, b) => n.get(b.id)! - n.get(a.id)!); } // what answers the question best stands first; the order inside stays
    return sort === "best" ? spread(out) : out;
  };
  const active = q.trim() !== "" || kind !== "all" || openOnly;
  const reset = () => { setQ(""); setKind("all"); setOpenOnly(false); };
  const hasHours = (items ?? []).some(i => !!i.hours);
  const hasVotes = (items ?? []).some(i => (i.hot ?? 0) + (i.cold ?? 0) > 0);
  return { loose, parsed, openOnly, setOpenOnly, hasHours, hasVotes, q, setQ, sort, setSort, kind, setKind, kinds, apply, active, reset };
}
function FilterBar({ f, kinds, openNowCount, showSort = true, showSearch = true }: { f: ReturnType<typeof useFilter>; kinds?: [string, number][]; openNowCount?: number; showSort?: boolean; showSearch?: boolean }) {
  const sorts = f.hasVotes ? SORTS : SORTS.filter(([v]) => v !== "hot");
  const kindEntries = kinds ?? f.kinds;
  return (
    <>
      <div className="fbar">
        {showSearch && <input type="search" aria-label="Search offers" placeholder="Search" value={f.q} onChange={e => f.setQ(e.target.value)} />}
        {showSort && <select aria-label="Sort by" value={f.sort} onChange={e => f.setSort(e.target.value)}>{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
      </div>
      {(kindEntries.length > 1 || f.hasHours) && <div className="chips" aria-label="Kind of place">
        {f.hasHours && <button type="button" className={"pill" + (f.openOnly ? " on" : "")} aria-pressed={f.openOnly} onClick={() => f.setOpenOnly(!f.openOnly)}>Open now{openNowCount != null && openNowCount > 0 ? <small>{openNowCount}</small> : null}</button>}
        <button type="button" className={"pill" + (f.kind === "all" ? " on" : "")} aria-pressed={f.kind === "all"} onClick={() => f.setKind("all")}>Any kind</button>
        {kindEntries.map(([k, n]) => <button type="button" key={k} className={"pill" + (f.kind === k ? " on" : "")} aria-pressed={f.kind === k} onClick={() => f.setKind(k)}>{k} · {n}</button>)}
      </div>}
    </>
  );
}

function Skeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="srOnly">Scanning for offers near you</span>
      {[0, 1, 2].map(i => <div key={i} className="skel" aria-hidden="true"><i /><div><b /><b /><b /></div></div>)}
    </div>
  );
}

const EXAMPLES = ["free for kids this weekend", "coffee under £3", "events tonight", "museums open now", "free books"];
function SmartSearch({ f, examples = EXAMPLES, tips = true }: { f: ReturnType<typeof useFilter>; examples?: string[]; tips?: boolean }) {
  const [ph, setPh] = useState(0);
  useEffect(() => { const t = setInterval(() => setPh(n => (n + 1) % examples.length), 3200); return () => clearInterval(t); }, []);
  return (
    <div className="smart">
      <label className="smartBox"><Sparkles size={18} aria-hidden="true" />
        <input type="search" enterKeyHint="search" aria-label="Search in plain words" placeholder={`Try "${examples[ph % examples.length]}"`} value={f.q} onChange={e => f.setQ(e.target.value)} />
        {f.q && <button type="button" onClick={() => f.setQ("")} aria-label="Clear search"><X size={16} aria-hidden="true" /></button>}
      </label>
      {f.q.trim() && f.loose && <div className="smartLoose" aria-live="polite">No exact match, so these leave out {f.loose}.</div>}
      {f.q.trim() && f.parsed.labels.length > 0 && <div className="smartGot" aria-live="polite"><span>Understood:</span>{f.parsed.labels.map(l => <b key={l}>{l}</b>)}{f.parsed.words.length > 0 && <b className="w">“{f.parsed.words.join(" ")}”</b>}</div>}
      {f.q.trim() && <Asked p={f.parsed} />}
      {!f.q && tips && <div className="smartTry">{examples.slice(0, 3).map(x => <button type="button" key={x} onClick={() => f.setQ(x)}>{x}</button>)}</div>}
    </div>
  );
}


// A small live radar: the sweep turns, one dot per few offers. It also opens and closes the big radar.
function RadarDisc({ n, on }: { n: number; on: boolean }) {
  const dots = Math.min(6, Math.max(0, Math.ceil(n / 3)));
  return (
    <span className={"rDisc" + (on ? " on" : "")} aria-hidden="true">
      <span className="rdSweep" />
      {Array.from({ length: dots }, (_, k) => { const a = (k * 137.5 + 20) % 360, r = 0.34 + ((k * 0.23) % 0.5); return <i key={k} style={{ left: `${50 + Math.cos(a * Math.PI / 180) * r * 50}%`, top: `${50 + Math.sin(a * Math.PI / 180) * r * 50}%`, animationDelay: `${(a / 360) * 4}s` }} />; })}
      <span className="rdDot" />
    </span>
  );
}

// One line that says how fresh the data is. The number comes from the server, never from the page.
function TrustLine() {
  const [s, setS] = useState<{ lastChecked?: number | null; total?: number } | null>(peekStats);
  const now = useNow();
  useEffect(() => { void loadStats().then(d => { if (d) setS(d); }); }, []);
  const mins = s?.lastChecked ? Math.max(1, Math.round((now - s.lastChecked) / 60)) : null;
  return (
    <button type="button" className="trustLine" onClick={() => navigate("/about")}>
      <ShieldCheck size={15} aria-hidden="true" />
      <span>{mins == null ? "Every offer shows its source and the day it was checked" : <>The radar last looked for news <b>{mins < 60 ? `${mins} min` : `${Math.round(mins / 60)} h`} ago</b>. Each offer shows its own check date</>}</span>
      <em>How we check</em>
    </button>
  );
}

// One part of the list. It starts short, so the next part is never far away.
function ListGroup({ name, total, first, all, children }: { name: string; total: number; first: number; all: boolean; children: React.ReactNode[] }) {
  const [open, setOpen] = useState(false);
  const cut = !open && !all && total > first + 2;
  return (
    <section className="nyGroup" aria-label={name || undefined}>
      {name && <h2><Say>{name}</Say><span>{total}</span></h2>}
      <div className="cardGrid">{cut ? children.slice(0, first) : children}</div>
      {cut && <button type="button" className="nyMore" onClick={() => setOpen(true)}>Show {total - first} more</button>}
    </section>
  );
}

export function RadarPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { loc, busy, error, shareGps, lookupPostcode } = geo;
  const [radius, setRadius] = useRadius();
  const pageTitle = useMemo(() => { const p = window.location.pathname, t = cityTopic(p), c = cityFor(p); return t ? TOPIC_TEXT[t.topic].h1(t.city.name) : c ? `Free and cheap in ${c.name}` : null; }, []);
  const kidsHref = useMemo(() => { const p = window.location.pathname, c = cityTopic(p)?.city ?? cityFor(p); return c ? `/kids/${c.slug}` : "/kids"; }, []);
  const CountTag = pageTitle ? "h2" : "h1";
  const [type, setType] = useState(() => {
    const seg = window.location.pathname.split("/")[2] ?? "";
    if (TYPES.includes(seg)) return seg;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("free") === "1") return "free";
    const fromUrl = qp("type", TYPES);
    if (fromUrl !== "all") return fromUrl;
    const ctx = readListMapCtx();
    if (ctx.pureFree) return "free";
    const ctxT = ctx.type ?? "";
    return TYPES.includes(ctxT) ? ctxT : "all";
  });
  const [endsTodayOnly, setEndsTodayOnly] = useState(() => {
    const sp = new URLSearchParams(window.location.search).get("endsToday");
    if (sp !== null) return sp === "1";
    return !!readListMapCtx().endsToday;
  });
  const [cat, setCat] = useState<string>(() => {
    const raw = new URLSearchParams(window.location.search).get("cat") ?? "";
    if (raw) { const r = resolveLegacyCat(raw); return r.cat === "students" ? "all" : r.cat; }
    const ctxC = readListMapCtx().cat ?? "";
    const r = resolveLegacyCat(ctxC);
    return r.cat === "students" ? "all" : r.cat;
  });
  const [familyOnly, setFamilyOnly] = useState(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("tag") === "family") return true;
    const raw = sp.get("cat") ?? "";
    if (raw && resolveLegacyCat(raw).family) return true;
    return !!readListMapCtx().family;
  });
  // Redirect any legacy ?cat= URL client-side too (e.g. from in-app links) without adding history noise.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const raw = sp.get("cat");
    if (raw) {
      const r = resolveLegacyCat(raw);
      if (r.redirected) {
        if (r.cat === "all") sp.delete("cat"); else sp.set("cat", r.cat);
        if (r.family) sp.set("tag", "family");
        const qs = sp.toString();
        window.history.replaceState(window.history.state, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
      }
    }
  }, []);
  const [pc, setPc] = useState("");
  const [pcPending, setPcPending] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const saved = useSaved(), reported = useReported(), now = useNow();
  const { items, err, retry } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: String(radius) }, `${loc.lat},${loc.lng},${radius}`);
  const f = useFilter(items, false);
  // Reset all active filters cleanly when user taps the Radar tab or clicks "Clear all".
  const clearAllFilters = () => {
    setType("all");
    setCat("all");
    setFamilyOnly(false);
    setEndsTodayOnly(false);
    setWhenPick(null);
    f.reset();
    writeListMapCtx({});
    if (window.location.pathname === "/radar" && window.location.search) {
      window.history.replaceState(window.history.state, "", "/radar");
    }
  };
  useEffect(() => {
    const onReset = () => clearAllFilters();
    window.addEventListener("r4l-radar-reset", onReset);
    return () => window.removeEventListener("r4l-radar-reset", onReset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    writeListMapCtx({
      type: type !== "all" ? type : undefined,
      cat: cat !== "all" ? cat : undefined,
      family: familyOnly || undefined,
      pureFree: type === "free" || undefined,
      endsToday: endsTodayOnly || undefined,
      openNow: f.openOnly || undefined,
      q: f.q.trim() || undefined,
    });
    if (window.location.pathname === "/radar") {
      const sp = new URLSearchParams();
      if (type !== "all") sp.set("type", type);
      if (cat !== "all") sp.set("cat", cat);
      if (familyOnly) sp.set("tag", "family");
      if (endsTodayOnly) sp.set("endsToday", "1");
      if (f.openOnly) sp.set("open", "1");
      if (f.q.trim()) sp.set("q", f.q.trim());
      const qs = sp.toString();
      window.history.replaceState(window.history.state, "", qs ? `/radar?${qs}` : "/radar");
    }
  }, [type, cat, familyOnly, endsTodayOnly, f.openOnly, f.q]);
  const inRadius = useMemo(() => (items ?? []).filter(i => (i.distanceMiles == null || i.distanceMiles <= radius) && !isPastDated(i, now)), [items, radius, now]);
  const dedupedItems = useMemo(() => groupRepeats(inRadius), [inRadius]);
  const pre = useMemo(() => dedupedItems.filter(i =>
    (type === "all" || effectiveType(i) === type)
    && (cat === "all" || cat6Of(i) === cat)
    && (!familyOnly || isFamilyItem(i))
    && (!endsTodayOnly || endsToday(i, now))
    && (!f.openOnly || isOpenNow(i, now))
  ), [dedupedItems, type, cat, familyOnly, endsTodayOnly, f.openOnly, now]);
  // Partition pre cleanly into Live now, Always free, and Upcoming/Scheduled so segment counts sum to pre.length with zero gap.
  const isLiveNow = (i: Item) => isLiveNowItem(i, now);
  const nLive = useMemo(() => pre.filter(isLiveNow).length, [pre, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const nAlways = useMemo(() => pre.filter(isStanding).length, [pre]);
  const nOther = Math.max(0, pre.length - nLive - nAlways);
  const [whenPick, setWhenPick] = useState<"all" | "live" | "always" | "other" | null>(null);
  // When user types a search query, search across ALL segments unless they explicitly picked a segment.
  const when = whenPick ?? (f.q.trim() ? "all" : "all");
  const base = useMemo(() => pre.filter(i => when === "all" || (when === "live" ? isLiveNow(i) : when === "always" ? isStanding(i) : (!isStanding(i) && !isLiveNow(i)))), [pre, when, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const kindList = useMemo(() => { const m = new Map<string, number>(); base.forEach(i => { const k = kindOf(i); m.set(k, (m.get(k) ?? 0) + 1); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); }, [base]);
  useEffect(() => { if (f.kind !== "all" && kindList.length > 0 && !kindList.some(([k]) => k === f.kind)) f.setKind("all"); }, [when, kindList]); // eslint-disable-line react-hooks/exhaustive-deps
  // Keep distance-first ordering on local Radar (spread already caps repeats; interleave is for Online only).
  const list = useMemo(() => f.apply(base), [base, f.q, f.sort, f.kind, f.openOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = f.q.trim() !== "" && doorOnly(f.parsed); // petrol, toilets, prescriptions: the page behind the link answers, not this list
  const openNowCount = useMemo(() => dedupedItems.filter(i => isOpenNow(i, now)).length, [dedupedItems, now]);
  // Radar view and filters stay out of the way: one row of kinds, everything else in a sheet from the bottom.
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    if (pcPending && !busy) {
      setPcPending(false);
      if (!error) { setPc(""); setSheet(false); }
    }
  }, [pcPending, busy, error]);
  const [showScope, setShowScope] = useState(() => { try { return localStorage.getItem("r4l_scope") === "1"; } catch { return false; } });
  const flipScope = () => { const v = !showScope; setShowScope(v); try { localStorage.setItem("r4l_scope", v ? "1" : "0"); } catch { /* storage blocked */ } };
  const nActive = (type !== "all" ? 1 : 0) + (cat !== "all" ? 1 : 0) + (familyOnly ? 1 : 0) + (endsTodayOnly ? 1 : 0) + (f.kind !== "all" ? 1 : 0) + (f.openOnly ? 1 : 0) + (f.q.trim() !== "" ? 1 : 0);
  // One choice at a time in the row; the sheet can still combine them.
  const pickId = familyOnly && type === "all" && cat === "all" ? "kids" : type === "free" && cat === "all" && !familyOnly ? "free" : type === "deals" && cat === "all" && !familyOnly ? "deals"
    : type === "all" && !familyOnly && cat !== "all" ? (PICKS.find(p => p.query === `cat=${cat}`)?.id ?? "") : type === "all" && cat === "all" && !familyOnly ? "all" : "";
  const choose = (id: string) => { setType(id === "free" || id === "deals" ? id : "all"); setFamilyOnly(id === "kids"); const q = PICKS.find(p => p.id === id)?.query ?? ""; setCat(q.startsWith("cat=") ? q.slice(4) : "all"); f.setKind("all"); };
  const nExtra = (pickId === "" ? 1 : 0) + (endsTodayOnly ? 1 : 0) + (f.openOnly ? 1 : 0) + (f.kind !== "all" ? 1 : 0) + (whenPick && whenPick !== "all" ? 1 : 0);
  // The list in the order people plan: what is on now, what comes next, and the places that are always free.
  const groups = useMemo(() => {
    if (when !== "all" || f.q.trim() || !["best", "near"].includes(f.sort)) return [{ id: "", name: "", list }];
    const on = list.filter(i => !isStanding(i) && isLiveNow(i)), next = list.filter(i => !isStanding(i) && !isLiveNow(i)).sort((a, b) => Number(a.startAt <= now) - Number(b.startAt <= now) || a.startAt - b.startAt), always = list.filter(isStanding);
    const near = (l: Item[]) => [...l].sort((a, b) => (a.distanceMiles ?? 99) - (b.distanceMiles ?? 99)); // the page is a way: nearest stop first
    return [{ id: "on", name: "On now", list: near(on) }, { id: "next", name: "Coming up", list: near(next) }, { id: "always", name: "Always free to visit", list: near(always) }].filter(g => g.list.length);
  }, [list, when, f.q, f.sort, now]); // eslint-disable-line react-hooks/exhaustive-deps
  // Nothing nearby? Offer the online ones of the same kind instead of a dead end.
  const [onlineAll, setOnlineAll] = useState<Item[] | null>(null);
  const empty = items !== null && list.length === 0;
  useEffect(() => { if (empty && onlineAll === null) fetchOnline().then(setOnlineAll).catch(() => setOnlineAll([])); }, [empty, onlineAll]);
  const onlineList = (onlineAll ?? []).filter(i => (type === "all" || effectiveType(i) === type) && (cat === "all" || cat6Of(i) === cat) && (!familyOnly || isFamilyItem(i)) && (!f.q.trim() || matches(i, f.parsed, now, kindOf(i)))), onlineN = onlineList.length;
  // Count searches that found nothing nearby and nothing online, once per search per visit. Anonymous counter, no device id.
  useEffect(() => {
    const q = f.q.trim().toLowerCase();
    if (!empty || page || onlineAll === null || onlineN > 0 || q.length < 3) return;
    const t = setTimeout(() => { try { const k = "r4l_miss:" + q; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch { /* ok */ } reportMiss(q); }, 1500);
    return () => clearTimeout(t);
  }, [empty, onlineAll, onlineN, f.q]);
  const counts = useMemo(() => { const m: Record<string, number> = {}; for (const i of dedupedItems) { const t = effectiveType(i); m[t] = (m[t] ?? 0) + 1; } return m; }, [dedupedItems]);
  const catCounts = useMemo(() => { const m: Record<string, number> = {}; for (const i of dedupedItems) { const c = cat6Of(i); m[c] = (m[c] ?? 0) + 1; } return m; }, [dedupedItems]);
  const familyCount = useMemo(() => dedupedItems.filter(isFamilyItem).length, [dedupedItems]);
  useEffect(() => {
    if (!sheet) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setSheet(false); };
    window.addEventListener("keydown", k); document.documentElement.classList.add("noScroll");
    return () => { window.removeEventListener("keydown", k); document.documentElement.classList.remove("noScroll"); };
  }, [sheet]);
  return (
    <>
      {pageTitle && <div className="cityBanner"><h1><Say>{pageTitle}</Say></h1></div>}
      <div className="nyTop">
        <div>
          {!pageTitle && <Word id="near" />}
          <CountTag>{items === null ? (err ? "Not loaded" : "Looking around…") : page ? `Near ${loc.label === "your location" ? "you" : loc.label}` : `${list.length} ${list.length === 1 ? "offer" : "offers"} near ${loc.label === "your location" ? "you" : loc.label}`}</CountTag>
          <button type="button" className="nyLoc" onClick={() => setSheet(true)}><MapPin size={14} aria-hidden="true" />Within {radius} miles</button>
        </div>
        <button type="button" className={"nyScope" + (showScope ? " on" : "")} onClick={flipScope} aria-pressed={showScope}><RadarDisc n={list.length} on={showScope} /><span>{showScope ? "Hide radar" : "Radar"}</span></button>
      </div>
      {error && <div className="err">{error}</div>}
      <SmartSearch f={f} tips={false} />
      {showScope && <Suspense fallback={<section className="scope" style={{ minHeight: "clamp(362px, calc(75vw + 92px), 482px)" }} aria-busy="true" />}><Scope loc={loc} items={list} radius={radius} activeId={activeId} now={now} loading={items === null} onRadius={setRadius} onPick={id => {
        setActiveId(id);
        document.getElementById(`offer-${id}`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
      }} /></Suspense>}
      <div className="nyRow">
        <Row className="pk" label="What are you looking for?">
          {PICKS.filter(p => p.id === "all" || items === null || p.id === pickId || dedupedItems.some(p.test)).map(p => <button key={p.id} type="button" className={p.id === pickId ? "on" : ""} aria-pressed={p.id === pickId} onClick={() => choose(p.id)}>{p.label}</button>)}
        </Row>
        <button type="button" className="nyFilter" onClick={() => setSheet(true)} aria-label="More filters"><SlidersHorizontal size={18} aria-hidden="true" />{nExtra > 0 && <u>{nExtra}</u>}</button>
      </div>
      {(nExtra > 0 || f.q.trim() !== "") && (
        <div className="activeFilters" role="region" aria-label="Active filters">
          {cat !== "all" && (
            <button type="button" className="afChip" onClick={() => setCat("all")} aria-label={`Remove ${isCat6(cat) ? CAT6_MAP[cat].label : cat} filter`}>
              <span>{isCat6(cat) ? CAT6_MAP[cat].label : cap(cat)}</span><X size={14} aria-hidden="true" />
            </button>
          )}
          {type !== "all" && (
            <button type="button" className="afChip" onClick={() => setType("all")} aria-label={`Remove ${type} filter`}>
              <span>{type === "free" ? "Pure free" : cap(type)}</span><X size={14} aria-hidden="true" />
            </button>
          )}
          {familyOnly && (
            <button type="button" className="afChip" onClick={() => setFamilyOnly(false)} aria-label="Remove Family filter">
              <span>Family</span><X size={14} aria-hidden="true" />
            </button>
          )}
          {endsTodayOnly && (
            <button type="button" className="afChip" onClick={() => setEndsTodayOnly(false)} aria-label="Remove Ends today filter">
              <span>Ends today</span><X size={14} aria-hidden="true" />
            </button>
          )}
          {f.openOnly && (
            <button type="button" className="afChip" onClick={() => f.setOpenOnly(false)} aria-label="Remove Open now filter">
              <span>Open now</span><X size={14} aria-hidden="true" />
            </button>
          )}
          {f.q.trim() !== "" && (
            <button type="button" className="afChip" onClick={() => f.setQ("")} aria-label="Clear search query">
              <span>“{f.q.trim()}”</span><X size={14} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="afClear" onClick={clearAllFilters}>Clear all</button>
        </div>
      )}
      {sheet && (
        <div className="sheetBg" onClick={() => setSheet(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Filter offers" onClick={e => e.stopPropagation()}>
            <div className="sheetGrab" aria-hidden="true" />
            <div className="sheetHead"><h3>Location &amp; filters</h3><button type="button" className="rIcon" onClick={() => setSheet(false)} aria-label="Close"><X size={18} aria-hidden="true" /></button></div>
            <h4>Location &amp; postcode · Now: {loc.label}</h4>
            <div className="sheetLoc">
              <button type="button" className="pill" onClick={() => { setPcPending(true); shareGps(); }} disabled={busy}><MapPin size={14} aria-hidden="true" /> Use my location</button>
              <form onSubmit={e => { e.preventDefault(); if (pc.trim()) { setPcPending(true); lookupPostcode(pc.trim()); } }}>
                <input aria-label="Postcode" autoComplete="postal-code" value={pc} onChange={e => setPc(e.target.value)} placeholder="e.g. SW1A 1AA or BN1 1AA" />
                <button className="pill" type="submit" disabled={busy || !pc.trim()}>{busy ? "…" : "Apply"}</button>
              </form>
              {error && <div className="err" role="alert">{error}</div>}
            </div>
            <h4>Distance</h4>
            <div className="chips wrapChips">{[1, 3, 5, 10, 25, 50].map(r => <button key={r} type="button" className={"pill" + (radius === r ? " on" : "")} aria-pressed={radius === r} onClick={() => setRadius(r)}>{r} mi</button>)}</div>
            <h4>When</h4>
            <div className="chips wrapChips">{([["all", "Any time", pre.length], ["live", "On now", nLive], ["other", "Coming up", nOther], ["always", "Always free", nAlways]] as const).filter(x => x[0] === "all" || x[2] > 0).map(([k, l, n]) => <button key={k} type="button" className={"pill" + (when === k ? " on" : "")} aria-pressed={when === k} onClick={() => setWhenPick(k)}>{l}{k !== "all" && <small>{n}</small>}</button>)}
              <button type="button" className={"pill" + (endsTodayOnly ? " on" : "")} aria-pressed={endsTodayOnly} onClick={() => setEndsTodayOnly(v => !v)}>Last day today</button></div>
            <h4>Kind of offer</h4>
            <div className="chips wrapChips">{TYPES.filter(t => t === "all" || t === type || counts[t]).map(t => <button key={t} type="button" className={"pill" + (t === type ? " on" : "")} aria-pressed={t === type} onClick={() => setType(t)}>{t === "all" ? "Any" : cap(t)}{t !== "all" && counts[t] ? <small>{counts[t]}</small> : null}</button>)}</div>
            <h4>Category</h4>
            <div className="chips wrapChips">{CATS.filter(c => c === "all" || items === null || c === cat || (catCounts[c] ?? 0) > 0).map(c => <button key={c} type="button" className={"pill" + (c === cat ? " on" : "")} aria-pressed={c === cat} onClick={() => setCat(c)}>{cap(c)}{c !== "all" && catCounts[c] ? <small>{catCounts[c]}</small> : null}</button>)}</div>
            <h4>Tags</h4>
            <div className="chips wrapChips"><button type="button" className={"pill" + (familyOnly ? " on" : "")} aria-pressed={familyOnly} onClick={() => setFamilyOnly(v => !v)}>Family{familyCount > 0 ? <small>{familyCount}</small> : null}</button></div>
            <h4>Sort and kind of place</h4>
            <FilterBar f={f} kinds={kindList} openNowCount={openNowCount} showSearch={false} />
            <h4>Card size</h4>
            <DensityToggle />
            <div className="sheetAct">
              <button type="button" className="pill" onClick={clearAllFilters}>Clear</button>
              <button type="button" className="save wide" onClick={() => setSheet(false)}>Show {list.length} {list.length === 1 ? "offer" : "offers"}</button>
            </div>
          </div>
        </div>
      )}
      {items !== null && f.q.trim() !== "" && !page && <div className="fcount">{list.length} {list.length === 1 ? "result" : "results"}<button type="button" onClick={() => f.setQ("")}>Clear search</button></div>}
      {err && items === null && <div className="hrEmpty" role="alert"><p className="mNote">The offers did not load. Check your connection and try again.</p><button type="button" className="mQuickBtn" onClick={retry}>Try again</button></div>}
      {items === null && !err && <Skeleton />}
      {items !== null && list.length === 0 && !page && (() => {
        const onSp = new URLSearchParams();
        if (cat !== "all") onSp.set("cat", cat);
        if (familyOnly) onSp.set("tag", "family");
        if (f.q.trim()) onSp.set("q", f.q.trim());
        const onlineUrl = onSp.toString() ? `/online?${onSp.toString()}` : "/online";
        return (
        <>
        <div className="panel empty">
          <b>{f.q.trim() ? `Nothing matches "${f.q.trim()}" within ${radius} miles` : f.openOnly ? `No venues with confirmed opening hours are open right now within ${radius} miles` : endsTodayOnly ? `Nothing ending today within ${radius} miles` : type !== "all" ? `No ${type} within ${radius} miles right now` : `Nothing live within ${radius} miles right now`}</b>
          <p className="sub" style={{ margin: "4px 0 10px" }}>{nActive > 0 ? (radius >= 50 ? "Try clearing a filter or changing your search." : "Try clearing a filter, or check a wider area.") : radius >= 50 ? "You are already searching the widest 50-mile radius. Know a free or cheap offer nearby? Add it and help your neighbours." : "Try a bigger distance. Know a free or cheap offer nearby? Add it and help your neighbours."}</p>
          <div className="row">
            {nActive > 0 && <button type="button" className="save" onClick={clearAllFilters}>Clear filters</button>}
            {radius < 50 && <button type="button" className="pill" onClick={() => setRadius(Math.min(50, radius < 5 ? 10 : radius < 25 ? 25 : 50))}>Search wider ({radius < 5 ? 10 : radius < 25 ? 25 : 50} mi)</button>}
            <button type="button" className={nActive > 0 ? "pill" : "save"} onClick={() => navigate("/submit")}>Add an offer</button>
          </div>
        </div>
        {onlineN > 0 && <section className="ukToo" aria-labelledby="ukToo">
          <h2 id="ukToo"><Say>These work anywhere in the UK</Say></h2>
          <div className="cardGrid">{onlineList.slice(0, 6).map((i, ix) => <Card key={i.id} item={i} idx={ix + 1} now={now} saved={saved.ids.includes(i.id)} reported={reported.ids.includes(i.id)} onSave={() => saved.toggle(i.id)} onReport={() => { reported.add(i.id); report(i.id); }} />)}</div>
          <div className="row"><button type="button" className="pill" onClick={() => navigate(onlineUrl)}>See all {onlineN} online</button><button type="button" className="pill" onClick={() => navigate(kidsHref)}>Where kids eat free</button></div>
        </section>}
        </>
        );
      })()}
      {groups.map(g => <ListGroup key={g.id + pickId} name={g.name} total={g.list.length} first={groups.length > 1 ? 8 : 20} all={showScope}>
        {g.list.map(i => (
          <Stop key={i.id} item={i} now={now} from={loc} active={i.id === activeId} saved={saved.ids.includes(i.id)} onSave={() => saved.toggle(i.id)} />
        ))}
      </ListGroup>)}
      {items !== null && list.length > 0 && <JoinBox where="radar" />}
      <button className="pill sticker" onClick={() => navigate("/submit?type=clearance&cat=supermarket")}><Tag size={16} /> Spotted a yellow sticker? Tell the radar</button>
      <TrustLine />
      <aside className="trustNote">
        <ShieldCheck size={22} />
        <div>
          <b>How Radar4Life works</b>
          <p>Every offer shows where it came from and when it was last checked. If something is out of date, tap "Not valid?". Offers hidden by three separate reports leave the radar automatically.</p>
          <p>Your location stays on your phone. We use it to find nearby offers and we don't save it.</p>
        </div>
      </aside>
    </>
  );
}

// The shops stand in aisles, in the same single row as the rest. "Shops & deals" itself is only there for who comes by an older link.
const ONLINE_CATS = ["all", ...AISLES.map(a => a.id), "food", "tickets", "sessions", "places", "money", "students"];
const AISLE_ICON = { fashion: Shirt, home: Armchair, beauty: SprayCan, tech: Laptop, gifts: Gift, more: PawPrint } as const;
const aisleName = (c: string) => AISLES.find(a => a.id === c)?.label ?? cap(c);
/** Does this offer stand under this choice? One rule for the list, the count on the button and the two sides. */
const inChoice = (i: Item, c: string) => c === "students" ? isYouth(i) : !isYouth(i) && (c === "all" || (isAisle(c) ? aislesOf(i).includes(c) : cat6Of(i) === c));
export function OnlinePage() {
  const [items, setItems] = useState<Item[] | null>(cachedOnline);
  const [err, setErr] = useState("");
  const [cat, setCat] = useState<string>(() => {
    const raw = new URLSearchParams(window.location.search).get("cat") ?? "";
    return isAisle(raw) ? raw : raw ? resolveLegacyCat(raw).cat : "all";
  });
  const [familyOnly, setFamilyOnly] = useState(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("tag") === "family") return true;
    const raw = sp.get("cat") ?? "";
    return !!raw && !isAisle(raw) && resolveLegacyCat(raw).family;
  });
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const raw = sp.get("cat");
    if (raw && !isAisle(raw)) {
      const r = resolveLegacyCat(raw);
      if (r.redirected) {
        if (r.cat === "all") sp.delete("cat"); else sp.set("cat", r.cat);
        if (r.family) sp.set("tag", "family");
        const qs = sp.toString();
        window.history.replaceState(window.history.state, "", qs ? `/online?${qs}` : "/online");
      }
    }
  }, []);
  const saved = useSaved(), now = useNow();
  useEffect(() => { fetchOnline().then(setItems).catch(e => setErr(e.message)); }, []); // the last list is already on screen while this refreshes
  const f = useFilter(items, true);
  // Student and youth offers need proof of age or study, so they sit in their own tab and stay out of the main list unless you search for them.
  const searching = f.q.trim() !== "";
  /** How you pay less: one choice in one row. "In store" is what you use at a till, a table or a gate. */
  const [way, setWay] = useState<Way | null>(() => { const w = new URLSearchParams(window.location.search).get("show"); return WAYS.some(x => x.id === w) ? w as Way : null; });
  // Two sides: what you order or claim from home, and national offers you use in a shop, restaurant or attraction. A search looks at both.
  const [side, setSide] = useState<"online" | "shops" | null>(() => { const w = new URLSearchParams(window.location.search).get("in"); return w === "shops" || w === "online" ? w : null; });
  const sides = useMemo(() => { const of = (i: Item) => inChoice(i, cat) && (!familyOnly || isFamilyItem(i)), l = (items ?? []).filter(of), shops = l.filter(atPlace).length; return { shops, online: l.length - shops }; }, [items, cat, familyOnly]);
  const at = sides.online === 0 && sides.shops > 0 ? "shops" : sides.shops === 0 && sides.online > 0 ? "online" : side ?? "online"; // never an empty side while the other one has offers
  const pickWay = (w: Way | "shops") => {
    if (f.q) f.setQ("");
    const off = w === "shops" ? at === "shops" : at === "online" && way === w, u = new URL(window.location.href);
    u.searchParams.delete("in"); u.searchParams.delete("show"); if (!off) u.searchParams.set(w === "shops" ? "in" : "show", w); window.history.replaceState(window.history.state, "", u);
    setWay(off || w === "shops" ? null : w); setSide(!off && w === "shops" ? "shops" : "online");
  };
  useEffect(() => { document.title = at === "shops" ? "Offers in shops across the UK | Radar4Life" : "Online offers & codes | Radar4Life"; }, [at]);
  /** How many stand behind each button, in the kind that is chosen. */
  const ways = useMemo(() => { const n: Record<Way, number> = { off: 0, code: 0, free: 0 }; for (const i of items ?? []) if (!atPlace(i) && inChoice(i, cat) && (!familyOnly || isFamilyItem(i))) n[wayOf(i)]++; return n; }, [items, cat, familyOnly]);
  const hour = Math.floor(now / 3600), sale = useMemo(() => { const on = street(items ?? [], now).on; return { n: on.length, top: Math.max(0, ...on.filter(w => w.proof === "shop").map(w => w.pct ?? 0)) }; }, [items, hour]); // eslint-disable-line react-hooks/exhaustive-deps
  const base = useMemo(() => (items ?? []).filter(i => {
    if (!searching && atPlace(i) !== (at === "shops")) return false;
    if (familyOnly && !isFamilyItem(i)) return false;
    return cat === "all" && searching ? true : inChoice(i, cat);
  }), [items, cat, searching, familyOnly, at]);
  // The choice has its own address: it can be sent to a friend, and "Back" from an offer returns to the same aisle.
  const choose = (c: string) => { setCat(c); const u = new URL(window.location.href); if (c === "all") u.searchParams.delete("cat"); else u.searchParams.set("cat", c); window.history.replaceState(window.history.state, "", u); };
  // How many live online offers each tile holds, so empty categories can be hidden.
  const counts = useMemo(() => {
    if (!items) return null;
    const c: Record<string, number> = { family: 0 }, here = items.filter(i => atPlace(i) === (at === "shops"));
    for (const k of [...ONLINE_CATS, cat]) c[k] = here.filter(i => inChoice(i, k)).length;
    c.family = here.filter(i => isFamilyItem(i) && inChoice(i, cat)).length;
    return c;
  }, [items, cat, at]);
  const [allShops, setAllShops] = useState<Way[]>([]);
  const [shown, setShown] = useState(40);
  useEffect(() => { setShown(40); setAllShops([]); }, [at, way, cat, familyOnly, f.q, f.kind, f.sort]);
  const list = useMemo(() => { const l = f.apply(base); if (f.sort !== "best" || searching) return l; /* a question: the nearest answer first, never shuffled */ const old = (i: Item) => now - i.checkedAt > LONG_AGO, all = [...interleave(l.filter(i => !old(i))), ...interleave(l.filter(old))]; return isAisle(cat) ? all.sort((a, b) => Number(aislesOf(a)[0] !== cat) - Number(aislesOf(b)[0] !== cat)) : all; /* among the gifts toys come before a jeweller's whole sale */ }, [base, f.q, f.sort, f.kind, f.openOnly, searching, cat]); // eslint-disable-line react-hooks/exhaustive-deps
  // The group that holds the best answer stands first: "free food" opened with money off.
  const lead = (k: Way) => { const n = list.findIndex(i => wayOf(i) === k); return n < 0 ? 999 : n; };
  const page = searching && doorOnly(f.parsed), aisle = !searching && cat !== "all"; // in an aisle its name stands on top and the offers begin at once
  return (
    <>
      {searching ? <PageHead plain icon={Globe} title="Offers across the UK" tone="sky" sub="Online and in shops, all UK." stat={items && !page ? list.length : undefined} statLabel={items && !page ? "live" : undefined} />
        : <PromoHead id={cat} title={aisle ? aisleName(cat) : at === "online" && way ? WAYS.find(w => w.id === way)!.name : at === "shops" ? "In shops and places" : "Online offers"} items={items ? (at === "online" && way ? list.filter(i => wayOf(i) === way) : list) : null} now={now} onShop={f.setQ} />}
      <section className="onWay" aria-labelledby="onWay"><h2 id="onWay"><Say>How do you want to save?</Say></h2><div role="group" aria-labelledby="onWay">
        {([["off", "Already cheaper", "woTag", ways.off], ["code", "Use a code", "woCut", ways.code], ["free", "Free", "woFree", ways.free], ["shops", "In store", "woShelf", sides.shops]] as const).map(([k, l, shape, n]) => { const on = !searching && (k === "shops" ? at === "shops" : at === "online" && way === k); return <button key={k} type="button" className={on ? "on" : ""} aria-pressed={on} disabled={!!items && !searching && n === 0} onClick={() => pickWay(k)}>
          <Solid shape={shape} deep={3} step={1.3} edge="#d5dbe1" className="woThing">{k === "code" && <Scissors size={16} aria-hidden="true" />}{items ? <strong>{n}</strong> : <strong aria-hidden="true">·</strong>}{k === "shops" && <Store size={15} aria-hidden="true" />}</Solid><b>{l}</b></button>; })}
      </div></section>
      <Row className="onCats" label="Online offer categories">
        {(ONLINE_CATS.includes(cat) ? ONLINE_CATS : ["all", cat, ...ONLINE_CATS.slice(1)]).filter(c => counts === null || c === "all" || c === cat || (counts[c] ?? 0) > 0).map(c => {
          const t = TOPICS.find(x => x.key === c);
          const Icon = c === "all" ? Globe : isAisle(c) ? AISLE_ICON[c] : t ? t.Icon : CAT_STYLE[c as keyof typeof CAT_STYLE]?.Icon ?? Tag;
          return (
            <button key={c} type="button" className={"onCat" + (c === cat ? " on" : "")} data-tone={CAT_TONE[c] ?? "sky"} aria-pressed={c === cat} onClick={() => { if (searching) f.setQ(""); choose(c); }}>
              <span className="onIco"><Icon size={18} aria-hidden="true" /></span>
              <b>{aisleName(c)}</b>
              {counts && <em>{counts[c] ?? 0}</em>}
            </button>
          );
        })}
        {(counts === null || (counts.family ?? 0) > 0 || familyOnly) && (
          <button type="button" className={"onCat" + (familyOnly ? " on" : "")} data-tone="sun" aria-pressed={familyOnly} onClick={() => setFamilyOnly(v => !v)}>
            <span className="onIco"><Tag size={18} aria-hidden="true" /></span>
            <b>Family tag</b>
            {counts && <em>{counts.family ?? 0}</em>}
          </button>
        )}
      </Row>
      {(familyOnly || searching) && (
        <div className="activeFilters" role="region" aria-label="Active online filters">
          {cat !== "all" && (
            <button type="button" className="afChip" onClick={() => choose("all")}><span>{aisleName(cat)}</span><X size={14} aria-hidden="true" /></button>
          )}
          {familyOnly && (
            <button type="button" className="afChip" onClick={() => setFamilyOnly(false)}><span>Family</span><X size={14} aria-hidden="true" /></button>
          )}
          {f.q.trim() !== "" && (
            <button type="button" className="afChip" onClick={() => f.setQ("")}><span>“{f.q.trim()}”</span><X size={14} aria-hidden="true" /></button>
          )}
          <button type="button" className="afClear" onClick={() => { choose("all"); setFamilyOnly(false); f.reset(); }}>Clear all</button>
        </div>
      )}
      <SmartSearch f={f} examples={at === "shops" ? ["kids eat free", "2 for 1", "Nectar", "under £5"] : ["student discounts", "free samples", "coupon codes", "under £5", "travel deals"]} tips={!aisle} key={at} />
      {!searching && !aisle && <Go className="onHunt" to="/hunt" go={navigate}>Rather one by one? Go on the hunt</Go>}
      {err && <p className="err">{err}</p>}
      {items === null && !err && <Skeleton />}
      {items !== null && list.length === 0 && !page && (
        <div className="onNone">
          <h2>{searching ? `Nothing for “${f.q.trim().slice(0, 40)}” right now` : "Nothing of this kind right now"}</h2>
          <p>{searching ? "We only list what we have read on a shop's own page. Try one of these." : "Try one of these."}</p>
          <ul>{searching && <li><Go to={`/radar?q=${encodeURIComponent(f.q.trim())}`} go={navigate}>Look near you for “{f.q.trim().slice(0, 40)}”</Go></li>}<li><Go to="/sales" go={navigate}>The sales on now, shop by shop</Go></li><li><Go to="/hunt" go={navigate}>Twelve good offers, one by one</Go></li></ul>
        </div>
      )}
      {(searching ? [...WAYS].sort((a, b) => lead(a.id) - lead(b.id)) : at === "online" && way ? WAYS.filter(g => g.id === way) : WAYS).map(g => { const l = list.filter(i => wayOf(i) === g.id).sort((a, b) => (searching ? 0 : Number(slipKind(a) === "price") - Number(slipKind(b) === "price"))) /* tags first, then price labels: one look at a time */, full = searching || (at === "online" ? way === g.id : allShops.includes(g.id)); if (!l.length) return null; return (
        <section key={g.id} className={`spSet s-${g.id}`} aria-labelledby={`sp-${g.id}`}>
          <header><h2 id={`sp-${g.id}`}><Say>{g.name}</Say></h2><p>{at === "shops" && !searching && g.id !== "free" ? (g.id === "code" ? "Show it at the till." : "No code needed. Pay less at the till.") : g.sub}</p></header>
          {g.id === "off" && !searching && !aisle && at === "online" && sale.n > 3 && <Go to="/sales" go={navigate} className="onSales"><span><b>{sale.n} shops</b> have a sale on now{sale.top > 0 && <>, up to <b>{sale.top}%</b> off</>}</span><ChevronRight size={20} aria-hidden="true" /></Go>}
          <div className="spList">{l.slice(0, full ? shown : 5).map(i => <Slip key={i.id} item={i} now={now} saved={saved.ids.includes(i.id)} onSave={() => saved.toggle(i.id)} />)}</div>
          {!full && l.length > 5 && <button type="button" className="spAll" onClick={() => { if (at === "online") { pickWay(g.id); requestAnimationFrame(() => document.querySelector(".onWay")?.scrollIntoView({ block: "start" })); } else setAllShops(v => [...v, g.id]); }}>All {l.length}</button>}
          {full && l.length > shown && <button type="button" className="spAll" onClick={() => setShown(n => n + 40)}>Show more ({l.length - shown} left)</button>}
        </section>); })}
      {items !== null && <TrustLine />}
    </>
  );
}

export function SavedPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const saved = useSaved(), now = useNow();
  const key = saved.ids.join(",");
  const { items, err } = useOffers({ ids: key || "0", lat: String(geo.loc.lat), lng: String(geo.loc.lng) }, key);
  const total = (items ?? []).reduce((s, i) => s + i.savingPence, 0);
  return (
    <>
      <SavedTop count={saved.ids.length} pence={total} onSave={id => saved.toggle(id)} />
      {err && <p className="err">{err}</p>}
      {saved.ids.length > 0 && items && items.length === 0 && <p className="sub">Your saved offers have ended.</p>}
      {saved.ids.length > 0 && <div className="spList svKept">{(items ?? []).map(i => (i.online ? <Slip key={i.id} item={i} now={now} saved onSave={() => saved.toggle(i.id)} /> : <Stop key={i.id} item={i} now={now} from={geo.loc} saved onSave={() => saved.toggle(i.id)} />))}</div>}
      {saved.ids.length > 0 && <JoinBox where="saved" />}
    </>
  );
}

const b64ToBytes = (s: string) => { const pad = "=".repeat((4 - (s.length % 4)) % 4); const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(raw, c => c.charCodeAt(0)); };

export function AlertsPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const [cats, setCats] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("r4l_alert_cats") || "[]"); } catch { return []; } });
  const [radius] = useRadius();
  const [state, setState] = useState<"checking" | "off" | "on" | "unsupported" | "needsInstall" | "denied" | "soon">("checking");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

  const currentSub = async () => { const reg = await navigator.serviceWorker.getRegistration(); return reg ? reg.pushManager.getSubscription() : null; };
  useEffect(() => {
    (async () => {
      if (!supported) { setState(ios && !standalone ? "needsInstall" : "unsupported"); return; }
      const k = await fetch("/api/push/key").then(r => r.json()).catch(() => ({ enabled: false }));
      if (!k.enabled) { setState("soon"); return; }
      if (Notification.permission === "denied") { setState("denied"); return; }
      setState((await currentSub()) ? "on" : "off");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (sub: PushSubscription, c: string[]) => {
    const r = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), lat: geo.loc.lat, lng: geo.loc.lng, radius, cats: c }) });
    if (!r.ok) throw new Error((await r.json()).error || "Could not save alerts");
  };
  const toggle = (c: string) => setCats(p => {
    const n = p.includes(c) ? p.filter(x => x !== c) : [...p, c];
    try { localStorage.setItem("r4l_alert_cats", JSON.stringify(n)); } catch { /* ignore */ }
    if (state === "on") currentSub().then(s => s && save(s, n)).catch(() => {});
    return n;
  });
  const turnOn = async () => {
    setBusy(true); setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
      const { key } = await fetch("/api/push/key").then(r => r.json());
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) }));
      await save(sub, cats); setState("on");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Could not turn on alerts"); } finally { setBusy(false); }
  };
  const turnOff = async () => {
    setBusy(true);
    try { const s = await currentSub(); if (s) { await fetch("/api/push/unsubscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: s.endpoint }) }); await s.unsubscribe(); } setState("off"); }
    finally { setBusy(false); }
  };

  return (
    <>
      <AlertsTop place={geo.loc.label === "your location" ? "you" : geo.loc.label} />
      <section className="sw" aria-label="Your alerts">
        <button type="button" className={"swRow main" + (state === "on" ? " on" : "")} aria-pressed={state === "on"} disabled={busy || (state !== "on" && state !== "off")} onClick={state === "on" ? turnOff : turnOn}><span><b>{busy ? "One moment…" : state === "on" ? "Alerts are on" : "Alerts"}</b><small>{state === "on" ? `Within ${radius} miles of ${geo.loc.label}` : state === "needsInstall" ? "On iPhone, first tap Share, then Add to Home Screen. Open Radar4Life from there." : state === "denied" ? "Blocked for this site. Allow notifications in your browser settings, then come back." : state === "unsupported" ? "This browser cannot receive alerts. Try Chrome or Safari on your phone." : state === "soon" ? "Being switched on. Check back soon." : state === "checking" ? "Checking…" : "Off. Press to turn on."}</small></span><i className="swBox" aria-hidden="true"><em /></i></button>
        {msg && <div className="err" role="alert">{msg}</div>}
        <h2><Say>What do you want to hear about?</Say></h2>
        {CATS.slice(1).map(c => { const I = isCat6(c) ? CAT_STYLE[c].Icon : Tag; return <button key={c} type="button" className={"swRow" + (cats.includes(c) ? " on" : "")} aria-pressed={cats.includes(c)} onClick={() => toggle(c)}><I size={22} aria-hidden="true" /><span><b>{isCat6(c) ? CAT_STYLE[c].label : cap(c)}</b></span><i className="swBox" aria-hidden="true"><em /></i></button>; })}
      </section>
      <p className="sub" style={{ margin: "14px 2px" }}>Alerts use the location and distance you set on the Radar page. Your location is only used to match offers.</p>
    </>
  );
}

const PRESETS: [string, number][] = [["1 hour", 3600], ["3 hours", 10800], ["Today (8h)", 28800], ["24 hours", 86400], ["7 days", 604800]];

export function AdminPage() {
  const [token, setToken] = useState(() => { try { return localStorage.getItem("r4l_admin") || ""; } catch { return ""; } });
  const [ok, setOk] = useState(false);
  const [msg, setMsg] = useState("");
  const [rows, setRows] = useState<(Item & { reportCount: number; live: boolean })[]>([]);
  const [subs, setSubs] = useState<{ id: number; title: string; place_name: string; postcode: string; value_label: string; type: string; category: string; source_url: string | null; contact: string | null }[]>([]);
  const [f, setF] = useState({ type: "free", category: "food", title: "", placeName: "", postcode: "", valueLabel: "Free", savingPounds: "", source: "manual", sourceUrl: "", dur: 28800 });
  const api = async (path: string, body?: unknown) => {
    const r = await fetch(`/api/admin/${path}`, { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json(); if (!r.ok) throw new Error(d.error || "Failed"); return d;
  };
  const refresh = () => { api("items").then(d => setRows(d.items)).catch(e => setMsg(e.message)); api("submissions").then(d => setSubs(d.submissions)).catch(() => {}); };
  const login = async () => { try { await api("check"); setOk(true); try { localStorage.setItem("r4l_admin", token); } catch { /* ignore */ } setMsg(""); refresh(); } catch { setMsg("Wrong admin token."); } };
  useEffect(() => { if (token) login(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg("Saving…");
    try {
      const t = Math.floor(Date.now() / 1000);
      await api("item", { ...f, savingPounds: Number(f.savingPounds) || 0, startAt: t, endAt: t + f.dur });
      setMsg("Saved."); setF({ ...f, title: "", placeName: "", postcode: "" }); refresh();
    } catch (er) { setMsg(er instanceof Error ? er.message : "Failed"); }
  };
  if (!ok) return (
    <>
      <h2>Admin</h2>
      <div className="panel"><input type="password" value={token} onChange={e => setToken(e.target.value)} placeholder="Admin token" style={{ width: "100%" }} />
        <button className="pill on" style={{ marginTop: 8 }} onClick={login}>Log in</button>{msg && <div className="err">{msg}</div>}</div>
    </>
  );
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      {subs.length > 0 && <>
        <h2>To check ({subs.length})</h2>
        {subs.map(s => (
          <div className="card" key={s.id}>
            <b>{s.title}</b>
            <div className="meta">{s.place_name} · {s.postcode} · {s.type}/{s.category} · {s.value_label || "-"}</div>
            {s.source_url && <div className="meta"><a href={s.source_url} target="_blank" rel="noopener noreferrer">Open link</a></div>}
            {s.contact && <div className="meta">{s.contact}</div>}
            <div className="row" style={{ marginTop: 8 }}>
              <button className="pill on" onClick={() => api("submission", { id: s.id, action: "approve" }).then(refresh).catch(e => setMsg(e.message))}>Approve</button>
              <button className="pill" onClick={() => api("submission", { id: s.id, action: "reject" }).then(refresh)}>Reject</button>
            </div>
          </div>
        ))}
      </>}
      <h2>Add offer</h2>
      <form className="panel form" onSubmit={submit}>
        <div className="two">
          <label><span>Type</span><select value={f.type} onChange={set("type")}>{TYPES.slice(1).map(t => <option key={t} value={t}>{cap(t)}</option>)}</select></label>
          <label><span>Category</span><select value={f.category} onChange={set("category")}>{CATS.slice(1).map(t => <option key={t} value={t}>{cap(t)}</option>)}</select></label>
        </div>
        <label><span>Title</span><input required placeholder="Free hot drink with any pastry" value={f.title} onChange={set("title")} /></label>
        <label><span>Place name</span><input required placeholder="Example Shop" value={f.placeName} onChange={set("placeName")} /></label>
        <div className="two">
          <label><span>Postcode</span><input required placeholder="BN1 1AA" value={f.postcode} onChange={set("postcode")} /></label>
          <label><span>Value label</span><input placeholder="Free, 50% off" value={f.valueLabel} onChange={set("valueLabel")} /></label>
        </div>
        <div className="two">
          <label><span>Saving in £</span><input placeholder="Optional" inputMode="decimal" value={f.savingPounds} onChange={set("savingPounds")} /></label>
          <label><span>Ends in</span><select value={f.dur} onChange={e => setF({ ...f, dur: Number(e.target.value) })}>{PRESETS.map(([l, sec]) => <option key={sec} value={sec}>{l}</option>)}</select></label>
        </div>
        <label><span>Source</span><input placeholder="Where you found it, e.g. venue website" value={f.source} onChange={set("source")} /></label>
        <label><span>Source link</span><input placeholder="Optional" value={f.sourceUrl} onChange={set("sourceUrl")} /></label>
        <button className="save wide" type="submit">Add offer</button>{msg && <div className="sub" role="status">{msg}</div>}
      </form>
      <h2>Latest</h2>
      {rows.map(r => (
        <div className="card" key={r.id}>
          <b>{r.title}</b>
          <div className="meta">{r.placeName} · {r.live ? "Live" : "Not live"} · {r.reportCount} reports</div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="pill" onClick={() => api("action", { id: r.id, action: "recheck" }).then(refresh)}>Still valid</button>
            <button className="pill" onClick={() => { if (confirm("Delete this offer?")) api("action", { id: r.id, action: "delete" }).then(refresh); }}>Delete</button>
          </div>
        </div>
      ))}
    </>
  );
}

// The ten best offers near you right now, ready to share. Offers other people confirmed rank first.
export function BestPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { loc } = geo;
  const [radius] = useRadius();
  const saved = useSaved(), now = useNow();
  const { items, err } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: String(radius) }, `${loc.lat},${loc.lng},${radius}`);
  // Same judgement as "Best right now", plus what people confirmed; one card per repeated session, no place twice.
  const top = useMemo(() => {
    const t = getTaste(), lift = daypart(now).lift;
    const list = groupRepeats(items ?? []).filter(i => !forSome(i)).map(i => [i, score(i, now, t, lift) + (i.worked - i.failed * 2) * 0.5] as const).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const seen = new Set<string>(), out: Item[] = [];
    for (const i of list) { const k = i.placeName.toLowerCase(); if (seen.has(k)) continue; seen.add(k); out.push(i); }
    return takeTurns(out).slice(0, 10); // one of each kind in turn, food never first
  }, [items, now]);
  const [shareMsg, setShareMsg] = useState("");
  const share = () => {
    const text = `Best free and cheap offers near ${loc.label} right now:`;
    void shareLink({ title: "Radar4Life", text, url: "https://radar4life.com/best" }).then(res => {
      if (res === "cancelled") return;
      setShareMsg(res === "shared" ? "Shared!" : res === "copied" ? "Link copied" : "Copy failed");
      setTimeout(() => setShareMsg(""), 2500);
    });
  };
  return (
    <>
      <Scene id="best" title={`Best ${loc.label === "your location" ? "near you" : `near ${loc.label}`} right now`} {...gain(top[0] && face(top[0]).tag)} seal={top[0] ? { pre: "our", big: "No. 1" } : null}><p>{top[0] ? <><b>{top[0].placeName.split(",")[0]}</b>{top[0].distanceMiles != null ? `, ${top[0].distanceMiles.toFixed(1)} miles` : ""}</> : `Ten picks within ${radius} miles.`}</p></Scene>
      <div className="phActions scnAct">
        <button type="button" className="main" onClick={share}><Share2 size={16} aria-hidden="true" /> {shareMsg || "Share this list"}</button>
        <button type="button" onClick={() => navigate("/map")}>See the map</button>
      </div>
      {err && <p className="err">{err}</p>}
      {items === null && !err && <p className="sub">Scanning…</p>}
      <Ranks list={top} now={now} saved={saved.ids} onSave={id => saved.toggle(id)} />
    </>
  );
}
