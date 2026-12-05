import { useEffect, useState } from "react";
import "./office.css";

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
type Card = { name: string; lead: string; mission: string; tone: Tone; lines: string[]; staff?: string[] };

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

// ---- The building. Staff are simple drawn people; Claude and Muse are the AI staff, Aldian is the founder.
const STAFF: Record<string, { hair: string; shirt: string; hat?: boolean; skin: string }> = {
  Aldian: { hair: "#2b1d14", shirt: "#e9eef6", hat: true, skin: "#c98f68" },
  Claude: { hair: "#1b2a41", shirt: "#1fc98b", skin: "#f1c9a5" },
  Muse: { hair: "#4b2a6b", shirt: "#8f6bff", skin: "#e8b790" },
};
const ROOM_STAFF: Record<string, string[]> = { "CEO Office": ["Aldian", "Claude"], "Research and Verification": ["Muse", "Claude"] };

function Person({ who, x }: { who: string; x: number }) {
  const p = STAFF[who] ?? STAFF.Claude;
  return (
    <g transform={`translate(${x} 0)`}><g className="ofPerson">
      <path d="M-13 62v-9c0-8 6-13 13-13s13 5 13 13v9z" fill={p.shirt} />
      <circle cx="0" cy="30" r="8.5" fill={p.skin} />
      <path d="M-9 28c0-8 4-11 9-11s9 3 9 11c-3-3-6-4-9-4s-6 1-9 4z" fill={p.hair} />
      {p.hat && <><rect x="-9" y="14" width="18" height="6" rx="1.5" fill="#fff" /><circle cx="-6" cy="12" r="5" fill="#fff" /><circle cx="0" cy="10" r="5.5" fill="#fff" /><circle cx="6" cy="12" r="5" fill="#fff" /></>}
      <circle cx="-3" cy="31" r="1.1" fill="#101828" /><circle cx="3" cy="31" r="1.1" fill="#101828" />
      <path d="M-2.6 35q2.6 2 5.2 0" fill="none" stroke="#101828" strokeWidth="1.1" strokeLinecap="round" />
    </g></g>
  );
}

function Scene({ tone, who, wide, day }: { tone: Tone; who: string[]; wide?: boolean; day: boolean }) {
  const w = wide ? 340 : 160, glow = COLOR[tone];
  const xs = who.length > 1 ? [w * 0.2, w * 0.8] : [w * 0.22];
  return (
    <svg className={"ofScene tone-" + tone} viewBox={`0 0 ${w} 96`} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width={w} height="96" fill="#12203a" />
      <rect width={w} height="24" fill={day ? "#2b4d85" : "#1b2d52"} />
      {[0.12, 0.38, 0.64].map(f => <rect key={f} x={w * f} y="5" width={wide ? 56 : 30} height="13" rx="2" fill={day ? "#8fd0ff" : "#2c4a80"} opacity={day ? ".9" : ".55"} />)}
      {!day && [0.2, 0.5, 0.75].map(f => <circle key={f} cx={w * f} cy="9" r=".9" fill="#fff" opacity=".8" />)}
      {Array.from({ length: Math.floor(w / 20) }, (_, i) => <path key={i} d={`M${i * 20} 24V96`} stroke="#1a2c4d" strokeWidth="1" />)}
      {xs.map((x, i) => <Person key={i} who={who[i] ?? who[0]} x={x} />)}
      <rect x={w * 0.5 - 20} y="36" width="40" height="24" rx="3" fill="#080f1d" stroke="#3a4f78" />
      <rect className="ofScreen" x={w * 0.5 - 17} y="39" width="34" height="18" rx="1.5" fill={glow} opacity=".85" />
      <path d={`M${w * 0.5 - 12} 43h18M${w * 0.5 - 12} 48h12M${w * 0.5 - 12} 52h22`} stroke="#fff" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
      <rect x={w * 0.5 - 4} y="60" width="8" height="4" fill="#3a4f78" />
      <rect x="8" y="62" width={w - 16} height="14" rx="4" fill="#8a6540" />
      <rect x="8" y="62" width={w - 16} height="4" rx="2" fill="#a98056" />
      {who.length < 2 && <g><rect x={w - 34} y="52" width="14" height="12" rx="3" fill="#6b4a2b" /><circle cx={w - 27} cy="46" r="9" fill="#2e9e62" /><circle cx={w - 31} cy="43" r="5" fill="#3cc77b" /></g>}
      <ellipse cx={w / 2} cy="92" rx={w * 0.45} ry="3" fill="#000" opacity=".25" />
    </svg>
  );
}

function Room({ c, open, onOpen, wide, day }: { c: Card; open: boolean; onOpen: () => void; wide?: boolean; day: boolean }) {
  const who = c.staff ?? ROOM_STAFF[c.name] ?? ["Claude"];
  return (
    <button className={"ofRoom" + (open ? " on" : "") + (wide ? " wide" : "")} onClick={onOpen} aria-expanded={open}>
      <Scene tone={c.tone} who={who} wide={wide} day={day} />
      <span className="ofPlate">
        <span className="ofLamp" style={{ background: COLOR[c.tone], color: COLOR[c.tone] }} aria-hidden="true" />
        <b>{c.name}</b>
      </span>
      <span className="ofWho">{who.join(" + ")} - {LABEL[c.tone]}</span>
    </button>
  );
}

export function OfficePage() {
  const [token] = useState(() => { try { return localStorage.getItem("r4l_admin") || ""; } catch { return ""; } });
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [clock, setClock] = useState(() => new Date());
  const [done, setDone] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("r4l_office_done") || "[]"); } catch { return []; } });
  useEffect(() => { const i = setInterval(() => setClock(new Date()), 30000); return () => clearInterval(i); }, []);
  useEffect(() => {
    if (!token) return;
    fetch("/api/admin/office", { headers: { authorization: `Bearer ${token}` } })
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Failed"); setData(d); })
      .catch(e => setErr(e.message));
  }, [token]);
  const tick = (j: string) => { const n = done.includes(j) ? done.filter(x => x !== j) : [...done, j]; setDone(n); try { localStorage.setItem("r4l_office_done", JSON.stringify(n)); } catch { /* ignore */ } };
  const cards = data ? build(data) : [];
  const ceo = cards[0], depts = cards.slice(1);
  const sel = cards.find(c => c.name === open);
  const live = data?.health.reduce((a, h) => a + h.live, 0) ?? 0;
  const problems = cards.filter(c => c.tone === "bad").length, looks = cards.filter(c => c.tone === "warn").length;
  // London hours decide day or night in the windows; the team looks busy while any source ran in the last 10 minutes.
  const hour = Number(clock.toLocaleTimeString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/London" }));
  const day = hour >= 7 && hour < 19;
  const busy = !!data && (data.runs.some(r => r.ran_at > data.at - 600) || (data.fuel.lastRunAt ?? 0) > data.at - 600);
  const time = clock.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
  return (
    <div className={"ofc" + (busy ? " busy" : "")}>
      <header className="ofTop">
        <div><div className="ofEyebrow">Radar4Life HQ{busy ? " - team is syncing" : ""}</div><h1>The Office</h1></div>
        <div className="ofClock" aria-label="London time">{time}<small>London - {day ? "day shift" : "night shift"}</small></div>
      </header>
      <div className="ofBoard" aria-live="polite">
        <div><b>{live}</b><span>live offers</span></div>
        <div><b>{data ? data.fuel.stations.toLocaleString() : "-"}</b><span>fuel stations</span></div>
        <div><b>{data ? data.community.pendingSubmissions : "-"}</b><span>waiting review</span></div>
        <div className={problems ? "bad" : looks ? "warn" : "ok"}><b>{problems || looks || "0"}</b><span>{problems ? "problems" : looks ? "to look at" : "problems"}</span></div>
      </div>
      {!token && <div className="ofNote"><b>Admin only</b><p>Log in once on the Admin page, then come back here.</p><a href="/admin">Open Admin</a></div>}
      {err && <p className="ofErr">{err === "Not allowed" ? "Admin token not accepted. Log in again on the Admin page." : err}</p>}
      {token && !data && !err && <p className="ofHint">Opening the doors…</p>}
      {ceo && (
        <>
          <h2 className="ofFloor">Top floor</h2>
          <Room c={ceo} wide day={day} open={open === ceo.name} onOpen={() => setOpen(open === ceo.name ? null : ceo.name)} />
          <h2 className="ofFloor">Departments</h2>
          <div className="ofGrid">{depts.map(c => <Room key={c.name} c={c} day={day} open={open === c.name} onOpen={() => setOpen(open === c.name ? null : c.name)} />)}</div>
        </>
      )}
      <h2 className="ofFloor">Notice board: founder jobs</h2>
      <div className="ofCork">
        {JOBS.map(j => (
          <label key={j} className={"ofNoteCard" + (done.includes(j) ? " done" : "")}>
            <input type="checkbox" checked={done.includes(j)} onChange={() => tick(j)} /><span>{j}</span>
          </label>
        ))}
      </div>
      <p className="ofFoot">Colours come from live numbers. Grey rooms are manual notes. <a href="/">Back to the website</a></p>
      {sel && (
        <div className="ofSheet" role="dialog" aria-label={sel.name}>
          <div className="ofSheetHead"><b>{sel.name}</b><span><i style={{ background: COLOR[sel.tone] }} />{LABEL[sel.tone]}</span><button onClick={() => setOpen(null)} aria-label="Close">Close</button></div>
          <p>{sel.mission} Lead: {sel.lead}.</p>
          {sel.lines.map((l, i) => <div key={i} className="ofLine">{l}</div>)}
        </div>
      )}
    </div>
  );
}
