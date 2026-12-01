import { useMemo, useState } from "react";
import { Radar, Map, Bookmark, Bell } from "lucide-react";
import "./index.css";

type Item = { id: number; type: string; category: string; title: string; place: string; miles: number; value: string; hoursLeft: number };
const DATA: Item[] = [
  { id: 1, type: "Free", category: "Food", title: "Free hot drink with any pastry", place: "Example Cafe, Brighton", miles: 0.4, value: "Free", hoursLeft: 3 },
  { id: 2, type: "Clearance", category: "Supermarket", title: "Reduced bakery items 75% off", place: "Example Store, Hove", miles: 1.2, value: "75% off", hoursLeft: 2 },
  { id: 3, type: "Events", category: "Family", title: "Free kids craft morning", place: "Example Library, Lewes", miles: 6.8, value: "Free", hoursLeft: 20 },
];
const TYPES = ["All", "Free", "Deals", "Clearance", "Events"];
const CATS = ["All", "Food", "Supermarket", "Tickets", "Shopping", "Family", "Fuel", "Services"];

export default function App() {
  const [type, setType] = useState("All");
  const [cat, setCat] = useState("All");
  const [saved, setSaved] = useState<number[]>([]);
  const list = useMemo(() => DATA.filter(i => (type === "All" || i.type === type) && (cat === "All" || i.category === cat)).sort((a, b) => a.miles - b.miles), [type, cat]);
  return (
    <div className="wrap">
      <h1>Radar<b>4</b>Life</h1>
      <p className="sub">Free &amp; cheap, near you, right now.</p>
      <div className="seg">{TYPES.map(t => <button key={t} className={"pill" + (t === type ? " on" : "")} onClick={() => setType(t)}>{t}</button>)}</div>
      <div className="chips">{CATS.map(c => <button key={c} className={"pill" + (c === cat ? " on" : "")} onClick={() => setCat(c)}>{c}</button>)}</div>
      {list.length === 0 && <p className="sub">Nothing here yet.</p>}
      {list.map(i => (
        <div className="card" key={i.id}>
          <div className="row"><span className="type">{i.type} · {i.category}</span><span className="val">{i.value}</span></div>
          <div style={{ fontWeight: 600, marginTop: 6 }}>{i.title}</div>
          <div className="meta">{i.place} · {i.miles} mi</div>
          <div className="left">Ends in {i.hoursLeft}h</div>
          <div className="row" style={{ marginTop: 8 }}>
            <span className="meta">Sample data</span>
            <button className="pill" onClick={() => setSaved(s => s.includes(i.id) ? s.filter(x => x !== i.id) : [...s, i.id])}>{saved.includes(i.id) ? "Saved" : "Save"}</button>
          </div>
        </div>
      ))}
      <div className="nav"><Radar /><Map /><Bookmark /><Bell /></div>
    </div>
  );
}
