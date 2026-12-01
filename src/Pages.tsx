import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { BellRing, Check, ShieldCheck } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { Card } from "./Card";
import { Scope } from "./Scope";
import { type Item, fetchItems, formatLeft, pounds, report, useLocation, useNow, useRadius, useReported, useSaved } from "./lib";

const TYPES = ["all", "free", "deals", "clearance", "events"];
const CATS = ["all", "food", "supermarket", "tickets", "shopping", "family", "fuel", "services"];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function useOffers(params: Record<string, string>, key: string) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState("");
  const load = () => fetchItems(params).then(i => { setItems(i); setErr(""); }).catch(e => setErr(e.message));
  useEffect(() => {
    load();
    const on = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { items, err };
}

export function RadarPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { loc, busy, error, shareGps, lookupPostcode } = geo;
  const [radius, setRadius] = useRadius();
  const [type, setType] = useState("all");
  const [cat, setCat] = useState("all");
  const [pc, setPc] = useState("");
  const [activeId, setActiveId] = useState<number | null>(null);
  const saved = useSaved(), reported = useReported(), now = useNow();
  const { items, err } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: String(radius) }, `${loc.lat},${loc.lng},${radius}`);
  const list = useMemo(() => (items ?? []).filter(i => (type === "all" || i.type === type) && (cat === "all" || i.category === cat)), [items, type, cat]);
  return (
    <>
      <Scope loc={loc} items={list} radius={radius} activeId={activeId} now={now} onPick={id => {
        setActiveId(id);
        document.getElementById(`offer-${id}`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
      }} />
      <div className="panel">
        <div className="row"><b>{loc.label}</b>
          <select value={radius} onChange={e => setRadius(Number(e.target.value))}>{[1, 3, 5, 10, 25, 50].map(r => <option key={r} value={r}>{r} mi</option>)}</select></div>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="pill" onClick={shareGps} disabled={busy}>Use my location</button>
          <form style={{ display: "flex", gap: 6 }} onSubmit={e => { e.preventDefault(); if (pc.trim()) lookupPostcode(pc.trim()); }}>
            <input value={pc} onChange={e => setPc(e.target.value)} placeholder="Postcode" size={9} />
            <button className="pill" type="submit" disabled={busy}>Go</button>
          </form>
        </div>
        {error && <div className="err">{error}</div>}
      </div>
      <div className="seg">{TYPES.map(t => <button key={t} className={"pill" + (t === type ? " on" : "")} onClick={() => setType(t)}>{cap(t)}</button>)}</div>
      <div className="chips">{CATS.map(c => <button key={c} className={"pill" + (c === cat ? " on" : "")} onClick={() => setCat(c)}>{cap(c)}</button>)}</div>
      {err && <p className="err">{err}</p>}
      {items === null && !err && <p className="sub">Scanning…</p>}
      {items !== null && list.length === 0 && <p className="sub">Nothing live within {radius} miles right now. Increase the radius or check back soon.</p>}
      {list.map(i => (
        <Card key={i.id} item={i} now={now} active={i.id === activeId} saved={saved.ids.includes(i.id)} reported={reported.ids.includes(i.id)}
          onSave={() => saved.toggle(i.id)} onReport={() => { reported.add(i.id); report(i.id); }} />
      ))}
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

export function SavedPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const saved = useSaved(), reported = useReported(), now = useNow();
  const key = saved.ids.join(",");
  const { items, err } = useOffers({ ids: key || "0", lat: String(geo.loc.lat), lng: String(geo.loc.lng) }, key);
  const total = (items ?? []).reduce((s, i) => s + i.savingPence, 0);
  return (
    <>
      <h2>Saved</h2>
      {total > 0 && <div className="panel">You could save <b>{pounds(total)}</b> with these.</div>}
      {err && <p className="err">{err}</p>}
      {saved.ids.length === 0 && <p className="sub">Tap Save on any offer to keep it here.</p>}
      {saved.ids.length > 0 && items && items.length === 0 && <p className="sub">Your saved offers have ended.</p>}
      {(items ?? []).map(i => (
        <Card key={i.id} item={i} now={now} saved reported={reported.ids.includes(i.id)}
          onSave={() => saved.toggle(i.id)} onReport={() => { reported.add(i.id); report(i.id); }} />
      ))}
    </>
  );
}

export function MapPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const el = useRef<HTMLDivElement>(null);
  const now = useNow();
  const [radius] = useRadius();
  const { items } = useOffers({ lat: String(geo.loc.lat), lng: String(geo.loc.lng), radius: String(radius) }, `${geo.loc.lat},${geo.loc.lng},${radius}`);
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current).setView([geo.loc.lat, geo.loc.lng], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors", maxZoom: 19 }).addTo(map);
    L.circleMarker([geo.loc.lat, geo.loc.lng], { radius: 8, color: "#ffffff", weight: 3, fillColor: "#0f1b2d", fillOpacity: 1 }).addTo(map).bindPopup("You");
    for (const i of items ?? []) {
      const col = ({ free: "#1fc98b", deals: "#4c9bff", clearance: "#ff9a3d", events: "#a67bff" } as Record<string, string>)[i.type] ?? "#1fc98b";
      const m = L.circleMarker([i.lat, i.lng], { radius: 10, color: "#ffffff", weight: 3, fillColor: col, fillOpacity: 1 }).addTo(map);
      const d = document.createElement("div");
      const b = document.createElement("b"); b.textContent = i.title;
      const s = document.createElement("div"); s.textContent = `${i.placeName} · ${formatLeft(i.endAt, now)}`;
      d.append(b, s); m.bindPopup(d);
    }
    return () => { map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, geo.loc.lat, geo.loc.lng]);
  return (<><h2>Map</h2><div ref={el} className="map" /></>);
}

export function AlertsPage() {
  const [cats, setCats] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("r4l_alert_cats") || "[]"); } catch { return []; } });
  const toggle = (c: string) => setCats(p => { const n = p.includes(c) ? p.filter(x => x !== c) : [...p, c]; try { localStorage.setItem("r4l_alert_cats", JSON.stringify(n)); } catch { /* ignore */ } return n; });
  return (
    <>
      <h2>Alerts</h2>
      <div className="hero2">
        <div className="heroIcon"><BellRing size={26} /></div>
        <b>Get a nudge when something good appears</b>
        <p>Alerts are not live yet. Pick what you care about now and we will use it when they launch. Nothing is sent to you today.</p>
      </div>
      <p className="sub" style={{ margin: "14px 2px 8px" }}>{cats.length ? `${cats.length} selected` : "Choose categories"}</p>
      <div className="pickGrid">
        {CATS.slice(1).map(c => (
          <button key={c} className={"pick" + (cats.includes(c) ? " on" : "")} aria-pressed={cats.includes(c)} onClick={() => toggle(c)}>
            {cats.includes(c) && <Check size={16} strokeWidth={3} />}{cap(c)}
          </button>
        ))}
      </div>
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
        <label><span>Place name</span><input required placeholder="Example Cafe" value={f.placeName} onChange={set("placeName")} /></label>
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
