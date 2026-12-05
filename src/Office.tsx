import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Data = {
  at: number; health: { source: string; live: number; expiringIn7Days: number; newestCheckAgoHours: number; lastCleanRunAgoHours: number | null }[];
  fuel: { stations: number; withE10: number; withB7: number; loading: boolean; lastRunAt: number | null; lastError: string | null };
  community: { pendingSubmissions: number; reportsLast7Days: number; hiddenItems: number };
  growth: { subscribers: number; pushSubscribers: number; viewsLast7Days: number; topPages: Row[] };
  revenue: { outboundClicksLast7Days: Row[] };
  research: { curatedLive: number; curatedExpiringIn3Days: number };
  runs: { source: string; ran_at: number; error: string | null }[];
};
type Tone = "ok" | "warn" | "bad" | "manual";
type Card = { name: string; lead: string; mission: string; tone: Tone; lines: string[] };

const COLOR: Record<Tone, string> = { ok: "#1fc98b", warn: "#f5b50a", bad: "#e5484d", manual: "#8a97a8" };
const LABEL: Record<Tone, string> = { ok: "Healthy", warn: "Needs a look", bad: "Problem", manual: "Manual note" };
const JOBS = [
  "Fuel: check that prices appear at radar4life.com/fuel",
  "Wait for the Webgains email",
  "Optional: Impact appeal after you log in yourself",
  "Decide the ICO fee before the weekly email is sent",
  "After about 30 Jan 2027: review and send the Awin appeal draft yourself",
  "Review and send the Give Food Gmail draft yourself",
  "Ticketmaster key: set it as the secret TICKETMASTER_KEY yourself",
  "Do NOT publish the Google OAuth app yet",
  "Give Muse a repo-scoped token and set branch protection yourself",
  "Confirm the passkey on radar4life.team@gmail.com",
  "Read Muse's outreach draft before anything is sent",
];

function build(d: Data): Card[] {
  const stale = d.health.filter(h => h.lastCleanRunAgoHours === null || h.lastCleanRunAgoHours > 3);
  // A "429" from the fuel service is a pause (the next run continues), not a failure.
  const failing = d.runs.filter(r => r.error && !r.error.startsWith("429") && r.ran_at > d.at - 3 * 3600);
  const fuelTone: Tone = d.fuel.lastError && !d.fuel.lastError.startsWith("429") ? "bad" : d.fuel.loading ? "warn" : d.fuel.stations > 0 ? "ok" : "warn";
  const dataTone: Tone = failing.length || stale.length ? "bad" : fuelTone === "ok" ? "ok" : "warn";
  const live = d.health.reduce((a, h) => a + h.live, 0);
  const news = (h: number) => (h < 1 ? "under an hour" : `${Math.round(h)} h`);
  return [
    { name: "CEO Office", lead: "Claude", mission: "Priorities and the honesty gate.", tone: "manual", lines: ["Plan lives in the Founder jobs list below."] },
    { name: "Data Sources", lead: "Claude", mission: "Real, licensed items only.", tone: dataTone,
      lines: [...d.health.map(h => `${h.source}: ${h.live} live, last clean run ${h.lastCleanRunAgoHours === null ? "never" : news(h.lastCleanRunAgoHours) + " ago"}`),
        `Fuel Finder: ${d.fuel.stations.toLocaleString()} stations, ${d.fuel.withE10.toLocaleString()} with petrol price, ${d.fuel.withB7.toLocaleString()} with diesel price${d.fuel.loading ? " (first load in progress)" : ""}`,
        ...(d.fuel.lastError ? [`Fuel last message: ${d.fuel.lastError.slice(0, 110)}`] : [])] },
    { name: "Research and Verification", lead: "Muse, checked by Claude", mission: "Every offer verified, expires if not re-checked.", tone: d.research.curatedExpiringIn3Days > 0 ? "warn" : "ok",
      lines: [`${d.research.curatedLive} curated offers live`, `${d.research.curatedExpiringIn3Days} expire within 3 days and need a re-check`] },
    { name: "Quality", lead: "Claude", mission: "Find problems before visitors do.", tone: failing.length ? "bad" : stale.length ? "warn" : "ok",
      lines: [`${live} live items across ${d.health.length} sources`, failing.length ? `Failing now: ${failing.map(f => f.source).join(", ")}` : "No source failing in the last 3 hours", stale.length ? `Quiet sources: ${stale.map(s => s.source).join(", ")}` : "No quiet sources"] },
    { name: "Community", lead: "Claude", mission: "Reports and submissions.", tone: d.community.pendingSubmissions > 0 ? "warn" : "ok",
      lines: [`${d.community.pendingSubmissions} submissions waiting for review`, `${d.community.reportsLast7Days} reports in 7 days, ${d.community.hiddenItems} items hidden`] },
    { name: "Growth and SEO", lead: "Claude", mission: "Be found, without paid tricks.", tone: "manual",
      lines: [`${d.growth.viewsLast7Days} page views in 7 days (anonymous counters)`, `${d.growth.subscribers} newsletter signups, ${d.growth.pushSubscribers} push alerts on`, ...d.growth.topPages.slice(0, 3).map(p => `${p.path}: ${p.n}`)] },
    { name: "Revenue", lead: "Claude with Aldian", mission: "Honest income, sponsored always labelled.", tone: "manual",
      lines: d.revenue.outboundClicksLast7Days.length ? d.revenue.outboundClicksLast7Days.map(o => `${o.source}: ${o.n} outbound clicks in 7 days`) : ["No outbound clicks recorded in 7 days"] },
    { name: "Product", lead: "Claude", mission: "Obvious in five seconds.", tone: "manual", lines: ["Next: 'Today near you' as the main experience, 'Radar Pagi' daily email."] },
    { name: "Engineering", lead: "Claude", mission: "Fast, safe releases.", tone: "manual", lines: ["Fuel Finder sync runs every 15 minutes.", "Push to main deploys in about 3 minutes."] },
    { name: "Web Design", lead: "Claude", mission: "Calm, modern, phone first.", tone: "manual", lines: ["Not yet verified live: dark mode, iPhone layout."] },
    { name: "Outreach", lead: "Claude drafts, Aldian sends", mission: "Real-person drafts only.", tone: "manual", lines: ["Nothing is sent without Aldian's approval."] },
    { name: "Legal and Privacy", lead: "Claude, Aldian decides", mission: "Licences, terms, data protection.", tone: "manual", lines: ["Open question: ICO fee before the weekly email."] },
    { name: "Security", lead: "Claude, keys held by Aldian", mission: "No secrets in chat or code.", tone: "manual", lines: ["To do: repo-scoped token and branch protection for Muse."] },
  ];
}

export function OfficePage() {
  const [token] = useState(() => { try { return localStorage.getItem("r4l_admin") || ""; } catch { return ""; } });
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("r4l_office_done") || "[]"); } catch { return []; } });
  useEffect(() => {
    if (!token) return;
    fetch("/api/admin/office", { headers: { authorization: `Bearer ${token}` } })
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Failed"); setData(d); })
      .catch(e => setErr(e.message));
  }, [token]);
  const tick = (j: string) => { const n = done.includes(j) ? done.filter(x => x !== j) : [...done, j]; setDone(n); try { localStorage.setItem("r4l_office_done", JSON.stringify(n)); } catch { /* ignore */ } };
  const cards = data ? build(data) : [];
  return (
    <>
      <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}><Building2 size={22} aria-hidden="true" /> Office</h2>
      <p className="sub">Your virtual company. Green, amber and red come from live numbers; grey cards are manual notes.</p>
      {!token && <div className="panel"><b>Admin only</b><p className="sub" style={{ margin: "4px 0 8px" }}>Log in once on the Admin page, then come back here.</p><a className="pill on" href="/admin">Open Admin</a></div>}
      {err && <p className="err">{err === "Not allowed" ? "Admin token not accepted. Log in again on the Admin page." : err}</p>}
      {token && !data && !err && <p className="sub">Loading the office…</p>}
      {cards.map(c => (
        <div className="card" key={c.name}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
            <b>{c.name}</b>
            <span className="sub" style={{ margin: 0, display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
              <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 9, background: COLOR[c.tone], display: "inline-block" }} />{LABEL[c.tone]}
            </span>
          </div>
          <div className="sub" style={{ margin: "2px 0 6px" }}>{c.mission} Lead: {c.lead}.</div>
          {c.lines.map((l, i) => <div key={i} style={{ fontSize: 14, margin: "2px 0" }}>{l}</div>)}
        </div>
      ))}
      <h3 style={{ marginTop: 22 }}>Founder jobs</h3>
      <p className="sub">Only you can do these. Ticks stay on this device.</p>
      {JOBS.map(j => (
        <label key={j} className="card" style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
          <input type="checkbox" checked={done.includes(j)} onChange={() => tick(j)} style={{ marginTop: 3 }} />
          <span style={{ textDecoration: done.includes(j) ? "line-through" : "none", opacity: done.includes(j) ? 0.6 : 1 }}>{j}</span>
        </label>
      ))}
    </>
  );
}
