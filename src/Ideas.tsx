import { Tiles } from "./Tiles";
import { PIC } from "./pics";
import { PageHome } from "./PageHome";
import { useEffect, useState } from "react";
import { ChevronUp, Flag, Lightbulb } from "lucide-react";
import { deviceId } from "./lib";

type Idea = { id: number; title: string; body: string; nick: string; at: number; votes: number; mine: number };

const ago = (at: number) => {
  const s = Math.max(1, Math.floor(Date.now() / 1000) - at);
  return s < 3600 ? `${Math.max(1, Math.round(s / 60))} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`;
};

export function IdeasPage() {
  const [sort, setSort] = useState<"top" | "new">("top");
  const [list, setList] = useState<Idea[] | null>(null);
  const [f, setF] = useState({ title: "", body: "", nick: "" });
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [gone, setGone] = useState<number[]>([]);
  const load = () => fetch(`/api/ideas?sort=${sort}&d=${encodeURIComponent(deviceId())}`).then(r => r.json()).then(d => setList(d.ideas ?? [])).catch(() => setList([]));
  useEffect(() => { void load(); }, [sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const post = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setBusy(true);
    try {
      const r = await fetch("/api/ideas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, deviceId: deviceId() }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Something went wrong");
      setF({ title: "", body: "", nick: f.nick }); setMsg("Thanks! Your idea is on the board."); setSort("new"); void load();
    } catch (x) { setMsg((x as Error).message); } finally { setBusy(false); }
  };
  const vote = async (i: Idea) => {
    const r = await fetch("/api/ideas/vote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: i.id, deviceId: deviceId() }) }).then(x => x.json()).catch(() => null);
    if (r?.ok) setList(l => (l ?? []).map(x => (x.id === i.id ? { ...x, votes: r.votes, mine: r.mine } : x)));
  };
  const report = async (i: Idea) => {
    await fetch("/api/ideas/report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: i.id, deviceId: deviceId() }) }).catch(() => {});
    setGone(g => [...g, i.id]);
  };
  return (
    <section className="ideas">
      <PageHome tone="ideas" icon={Lightbulb} eyebrow="Radar4Life · Ideas board" title="You say it." accent="We build it."
        sub="Suggest it, or vote. No sign-up."
        stats={list && list.length ? [[list.length, "ideas on the board"], [list.reduce((s, i) => s + i.votes, 0), "votes so far"]] : []}>
        <button type="button" className="main" onClick={() => document.getElementById("ideaTitle")?.focus()}>Share an idea</button>
      </PageHome>
      <h3 className="phHead">Tap one to start</h3>
      <Tiles tiles={([["Free days out near me", PIC.saved], ["Cheaper food shopping", PIC.food], ["Free things for kids", PIC.day], ["Cheaper travel", PIC.map]] as const).map(([name, photo]) => ({ name, photo, onClick: () => { setF({ ...f, title: name }); document.getElementById("ideaTitle")?.focus(); } }))} />
      <form className="ideaForm" onSubmit={post}>
        <input id="ideaTitle" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Your idea in one line" maxLength={90} required />
        <textarea value={f.body} onChange={e => setF({ ...f, body: e.target.value })} placeholder="Details (optional)" maxLength={500} rows={3} />
        <input value={f.nick} onChange={e => setF({ ...f, nick: e.target.value })} placeholder="Name to show (optional)" maxLength={20} />
        <button type="submit" disabled={busy}>{busy ? "Posting…" : "Post idea"}</button>
        {msg && <p className="ideaMsg" role="status">{msg}</p>}
        <small>Please no links, emails or phone numbers. Ideas that others report are hidden.</small>
      </form>
      <div className="ideaSort" role="tablist">
        <button type="button" className={sort === "top" ? "on" : ""} onClick={() => setSort("top")}>Most wanted</button>
        <button type="button" className={sort === "new" ? "on" : ""} onClick={() => setSort("new")}>Newest</button>
      </div>
      {list === null ? <p className="sub">Loading…</p> : list.filter(i => !gone.includes(i.id)).length === 0 ? <p className="sub">No ideas yet. Be the first.</p> : (
        <ul className="ideaList">
          {list.filter(i => !gone.includes(i.id)).map(i => (
            <li key={i.id}>
              <button type="button" className={"ideaVote" + (i.mine ? " on" : "")} onClick={() => vote(i)} aria-pressed={!!i.mine} aria-label={`Vote for ${i.title}`}><ChevronUp size={18} aria-hidden="true" /><b>{i.votes}</b></button>
              <div>
                <h3>{i.title}</h3>
                {i.body && <p>{i.body}</p>}
                <small>{i.nick || "A neighbour"} · {ago(i.at)}</small>
              </div>
              <button type="button" className="ideaFlag" onClick={() => report(i)} aria-label="Report this idea" title="Report"><Flag size={14} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
