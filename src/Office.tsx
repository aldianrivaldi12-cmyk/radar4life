import { useCallback, useEffect, useState } from "react";
import "./office.css";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Data = {
  at: number; health: { source: string; live: number; expiringIn7Days: number; newestCheckAgoHours: number; lastCleanRunAgoHours: number | null }[];
  admin: boolean;
  machines: { id: string; name: string; job: string; dept: string; everyMinutes: number; lastRunAt: number | null; nextRunAt: number; paused: boolean; state: "working" | "idle" | "late" | "waiting" | "paused" }[];
  history?: Record<string, { source: string; ranAt: number; fetched: number; saved: number; error: string | null }[]>;
  priorities: { key: string; level: string; text: string }[];
  jobsDone?: string[]; trend?: { day: string; n: number }[]; pushDevices?: number; pushReady?: boolean; errors?: { ts: number; text: string }[];
  log: { ts: number; dept: string; level: string; text: string }[];
  fuel: { stations: number; withE10: number; withB7: number; loading: boolean; lastRunAt: number | null; lastError: string | null };
  community?: { pendingSubmissions: number; reportsLast7Days: number; hiddenItems: number };
  growth?: { subscribers: number; pushSubscribers: number; viewsLast7Days: number; topPages: Row[] };
  misses?: { q: string; n: number }[]; confirmsLast7Days?: number;
  revenue?: { outboundClicksLast7Days: Row[] };
  research: { curatedLive: number; curatedExpiringIn3Days: number };
  runs: { source: string; ran_at: number; error: string | null }[];
};
type Tone = "ok" | "warn" | "bad" | "manual";
type Card = { name: string; lead: string; mission: string; tone: Tone; lines: string[]; staff?: string[]; trend?: { day: string; n: number }[] };

const COLOR: Record<Tone, string> = { ok: "#1fc98b", warn: "#f5b50a", bad: "#e5484d", manual: "#8a97a8" };
const LABEL: Record<Tone, string> = { ok: "Healthy", warn: "Needs a look", bad: "Problem", manual: "Manual note" };
const PRIVATE = "Private numbers: log in once on the Admin page to see them.";
const JOBS: { id: string; text: string }[] = [
  { id: "fuel-check", text: "Fuel: check that prices appear at radar4life.com/fuel" },
  { id: "webgains", text: "Wait for the Webgains email" },
  { id: "impact", text: "Optional: Impact appeal after you log in yourself" },
  { id: "ico", text: "Decide the ICO fee before the weekly email is sent" },
  { id: "awin", text: "After about 30 Jan 2027: review and send the Awin appeal draft yourself" },
  { id: "givefood", text: "Review and send the Give Food Gmail draft yourself" },
  { id: "ticketmaster", text: "Ticketmaster key: set it as the secret TICKETMASTER_KEY yourself" },
  { id: "oauth", text: "Do NOT publish the Google OAuth app yet" },
  { id: "muse-token", text: "Give Muse a repo-scoped token and set branch protection yourself" },
  { id: "passkey", text: "Confirm the passkey on radar4life.team@gmail.com" },
  { id: "muse-draft", text: "Read Muse's outreach draft before anything is sent" },
];

// What each department can do from its sheet: start a machine (needs the admin login) or open the place where the work happens.
type Act = { run?: [string, string][]; links?: [string, string][]; jump?: [string, string]; logout?: boolean; test?: boolean };
const GH = "https://github.com", CF = "https://dash.cloudflare.com";
const ACTIONS: Record<string, Act> = {
  "CEO Office": { run: [["brain", "Run Office Brain"]], jump: ["ofCork", "Founder jobs"], test: true },
  "Data Sources": { run: [["collector", "Run collector"], ["mapper", "Run map reader"], ["pump", "Run fuel pump"]], links: [["/fuel", "Open fuel page"]] },
  "Research and Verification": { run: [["mapper", "Re-check curated offers"]] },
  "Quality": { run: [["janitor", "Run janitor"], ["watch", "Run watchtower"]], links: [["/api/health?full=1", "Open health report"]] },
  "Community": { jump: ["ofReview", "Open review desk"], links: [["/submit", "Open submit page"]] },
  "Growth and SEO": { run: [["alerts", "Send alerts now"]], links: [["https://search.google.com/search-console", "Search Console"], ["/sitemap.xml", "Open sitemap"]] },
  "Revenue": { links: [["https://www.awin.com/gb", "Awin"], ["https://platform.webgains.io/", "Webgains"], ["https://app.impact.com/", "Impact"]] },
  "Product": { links: [["/", "Open website"], ["/fuel", "Open fuel"], ["/free-help", "Open free help"]] },
  "Engineering": { run: [["brain", "Run health check"]], links: [[GH, "GitHub"], [CF, "Cloudflare"], ["https://sentry.io/", "Sentry"]] },
  "Web Design": { links: [["/", "Website"], ["/fuel", "Fuel page"], ["/office", "This office"]] },
  "Outreach": { links: [["https://mail.google.com/mail/u/0/#drafts", "Open Gmail drafts"]] },
  "Legal and Privacy": { links: [["/privacy", "Privacy page"], ["https://ico.org.uk/for-organisations/data-protection-fee/", "ICO fee"]] },
  "Security": { links: [[CF, "Cloudflare secrets"]], logout: true },
};

function build(d: Data): Card[] {
  const stale = d.health.filter(h => h.lastCleanRunAgoHours === null || h.lastCleanRunAgoHours > 3);
  // A "429" from the fuel service is a pause (the next run continues), not a failure.
  const failing = d.runs.filter(r => r.error && !r.error.includes("429") && r.ran_at > d.at - 3 * 3600);
  const fuelTone: Tone = d.fuel.lastError && !d.fuel.lastError.includes("429") ? "bad" : d.fuel.loading ? "warn" : d.fuel.stations > 0 ? "ok" : "warn";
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
    { name: "Community", lead: "Claude", mission: "Reports and submissions.", tone: d.community ? (d.community.pendingSubmissions > 0 ? "warn" : "ok") : "manual",
      lines: d.community ? [`${d.community.pendingSubmissions} submissions waiting for review`, `${d.community.reportsLast7Days} reports in 7 days, ${d.community.hiddenItems} items hidden`] : [PRIVATE] },
    { name: "Growth and SEO", lead: "Claude", mission: "Be found, without paid tricks.", tone: "manual",
      trend: d.trend, lines: d.growth ? [`${d.growth.viewsLast7Days} page views in 7 days (anonymous counters)`, `Searches with no result (7 days): ${(d.misses ?? []).map(m => `${m.q} x${m.n}`).join(", ") || "none yet"}`, `${d.confirmsLast7Days ?? 0} \"still valid\" taps in 7 days`, `${d.growth.subscribers} newsletter signups, ${d.growth.pushSubscribers} push alerts on`, ...d.growth.topPages.slice(0, 3).map(p => `${p.path}: ${p.n}`)] : [PRIVATE] },
    { name: "Revenue", lead: "Claude with Founder", mission: "Honest income, sponsored always labelled.", tone: "manual",
      lines: d.revenue ? [...(d.revenue.outboundClicksLast7Days.length ? d.revenue.outboundClicksLast7Days.map(o => `${o.source}: ${o.n} outbound clicks in 7 days`) : ["No outbound clicks recorded in 7 days"]),
        "Partner programmes are followed up by hand."] : [PRIVATE] },
    { name: "Product", lead: "Claude", mission: "Obvious in five seconds.", tone: "manual", lines: ["Next: 'Today near you' as the main experience, 'Radar Pagi' daily email."] },
    { name: "Engineering", lead: "Claude", mission: "Fast, safe releases.", tone: d.errors?.length ? "warn" : "manual", lines: d.errors ? [d.errors.length ? `${d.errors.length} recent machine crashes (newest first):` : "No machine crashes logged.", ...d.errors.map(e => e.text), "Push to main deploys in about 3 minutes."] : [PRIVATE, "Push to main deploys in about 3 minutes."] },
    { name: "Web Design", lead: "Claude", mission: "Calm, modern, phone first.", tone: "manual", lines: ["Not yet verified live: dark mode, iPhone layout."] },
    { name: "Outreach", lead: "Claude drafts, Founder sends", mission: "Real-person drafts only.", tone: "manual", lines: ["Nothing is sent without the founder's approval."] },
    { name: "Legal and Privacy", lead: "Claude, Founder decides", mission: "Licences, terms, data protection.", tone: "manual", lines: ["Licences and credits are listed on the About page."] },
    { name: "Security", lead: "Claude, keys held by Founder", mission: "No secrets in chat or code.", tone: "manual", lines: ["Keys stay with the founder."] },
  ];
}

// ---- The building. Staff are simple drawn people; Claude and Muse are the AI staff, plus the founder.
const STAFF: Record<string, { hair: string; shirt: string; hat?: boolean; skin: string }> = {
  Founder: { hair: "#2b1d14", shirt: "#e9eef6", hat: true, skin: "#c98f68" },
  Claude: { hair: "#1b2a41", shirt: "#1fc98b", skin: "#f1c9a5" },
  Muse: { hair: "#4b2a6b", shirt: "#8f6bff", skin: "#e8b790" },
};
const ROOM_STAFF: Record<string, string[]> = { "CEO Office": ["Founder", "Claude"], "Research and Verification": ["Muse", "Claude"] };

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


// ---- Machines. Each one is a real scheduled job; its state comes from the time it last ran.
function MachineArt({ id, state }: { id: string; state: string }) {
  const g = state === "working" ? "#1fc98b" : state === "late" ? "#e5484d" : state === "waiting" || state === "paused" ? "#8a97a8" : "#f5b50a";
  const body = "#1a2c4d", edge = "#3a4f78";
  return (
    <svg className={"ofMach st-" + state} viewBox="0 0 120 76" aria-hidden="true">
      <rect width="120" height="76" rx="10" fill="#0c1629" />
      <rect x="0" y="66" width="120" height="10" fill="#101d36" />
      {id === "collector" && <g>
        <rect x="10" y="48" width="100" height="12" rx="6" fill={body} stroke={edge} />
        <g className="ofBelt">{[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${16 + i * 22} 54h8`} stroke={edge} strokeWidth="2" strokeLinecap="round" />)}</g>
        <g className="ofBox"><rect x="18" y="34" width="16" height="14" rx="2" fill="#f5b50a" /><rect x="22" y="38" width="8" height="2" fill="#7a5600" /></g>
        <g className="ofBox d2"><rect x="18" y="34" width="16" height="14" rx="2" fill="#7fe3bf" /></g>
        <rect x="84" y="14" width="26" height="34" rx="4" fill={body} stroke={edge} /><circle cx="97" cy="26" r="5" fill={g} className="ofLedFx" />
      </g>}
      {id === "mapper" && <g>
        <path d="M60 62V40" stroke={edge} strokeWidth="4" strokeLinecap="round" />
        <rect x="42" y="58" width="36" height="8" rx="3" fill={body} stroke={edge} />
        <g className="ofDish"><ellipse cx="60" cy="30" rx="26" ry="10" fill="#243a66" stroke="#4d6aa6" /><path d="M60 30 82 12" stroke="#7fe3bf" strokeWidth="2.4" strokeLinecap="round" /><circle cx="82" cy="12" r="3" fill={g} /></g>
        <circle cx="22" cy="20" r="3" fill={g} className="ofPing" /><circle cx="100" cy="46" r="3" fill={g} className="ofPing d2" />
      </g>}
      {id === "pump" && <g>
        <rect x="34" y="16" width="34" height="46" rx="6" fill={body} stroke={edge} />
        <rect x="40" y="22" width="22" height="12" rx="2" fill="#06121f" /><rect className="ofFill" x="42" y="24" width="18" height="8" rx="1" fill={g} />
        <path d="M68 30h8c8 0 8 8 8 14v10" fill="none" stroke="#e8b84a" strokeWidth="3.4" strokeLinecap="round" />
        <rect x="79" y="54" width="10" height="8" rx="2" fill="#e8b84a" />
        <circle cx="96" cy="58" r="3.4" fill="#f5b50a" className="ofDrop" />
      </g>}
      {id === "janitor" && <g>
        <path d="M28 62 40 24h26l12 38z" fill={body} stroke={edge} /><path d="M36 34h34M33 46h40" stroke={edge} />
        <g className="ofBroom"><path d="M92 14 74 58" stroke="#a98056" strokeWidth="3.4" strokeLinecap="round" /><path d="M66 58h18l-2 10H68z" fill="#f5b50a" /></g>
      </g>}
      {id === "alerts" && <g>
        <path d="M60 64V28" stroke={edge} strokeWidth="4" /><rect x="46" y="58" width="28" height="8" rx="3" fill={body} stroke={edge} />
        <circle cx="60" cy="24" r="7" fill={g} />
        {[0, 1, 2].map(i => <circle key={i} className={"ofWave w" + i} cx="60" cy="24" r="10" fill="none" stroke={g} strokeWidth="1.6" />)}
      </g>}
      {id === "watch" && <g>
        <path d="M44 66 50 30h20l6 36z" fill={body} stroke={edge} /><rect x="46" y="20" width="28" height="12" rx="3" fill="#243a66" stroke="#4d6aa6" />
        <g className="ofBeam"><path d="M74 26 112 14V38z" fill={g} opacity=".35" /></g><circle cx="60" cy="26" r="3.4" fill={g} />
      </g>}
      {id === "brain" && <g>
        <rect x="36" y="16" width="48" height="44" rx="8" fill={body} stroke={edge} />
        <rect x="46" y="26" width="28" height="24" rx="4" fill="#06121f" />
        {[24, 34, 44].map(y => <path key={y} d={`M26 ${y}h10M84 ${y}h10`} stroke={edge} strokeWidth="2" />)}
        <circle className="ofCore" cx="60" cy="38" r="6" fill={g} />
        <path className="ofTrace" d="M50 32h6l4 6 4-6h6M50 44h20" fill="none" stroke="#7fe3bf" strokeWidth="1.4" />
      </g>}
    </svg>
  );
}

const ago = (s: number) => (s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`);
const MSTATE: Record<string, string> = { paused: "Paused by you", working: "Working now", idle: "Waiting for next run", late: "Late, check it", waiting: "First run pending" };

function Machine({ m, now, fuelPct, onOpen }: { m: Data["machines"][number]; now: number; fuelPct: number | null; onOpen: () => void }) {
  const left = Math.max(0, m.nextRunAt - now), frac = Math.min(1, Math.max(0, 1 - left / (m.everyMinutes * 60)));
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, "0");
  return (
    <button className={"ofMachine st-" + m.state} onClick={onOpen}>
      <MachineArt id={m.id} state={m.state} />
      <span className="ofMName"><i className="ofLed" />{m.name}</span>
      <span className="ofMState">{MSTATE[m.state]}</span>
      <span className="ofBar"><span style={{ width: `${(m.id === "pump" && fuelPct !== null ? fuelPct : frac * 100).toFixed(0)}%` }} /></span>
      <span className="ofMNext">{m.paused ? "Not running until you resume" : m.id === "pump" && fuelPct !== null ? "Loading stations" : `Next run in ${mm}:${ss}`}</span>
    </button>
  );
}

function Room({ c, open, onOpen, wide, day, busy }: { c: Card; open: boolean; onOpen: () => void; wide?: boolean; day: boolean; busy: boolean }) {
  const who = c.staff ?? ROOM_STAFF[c.name] ?? ["Claude"];
  return (
    <button className={"ofRoom" + (open ? " on" : "") + (wide ? " wide" : "") + (busy ? " work" : "")} onClick={onOpen} aria-expanded={open}>
      <Scene tone={c.tone} who={who} wide={wide} day={day} />
      <span className="ofPlate">
        <span className="ofLamp" style={{ background: COLOR[c.tone], color: COLOR[c.tone] }} aria-hidden="true" />
        <b>{c.name}</b>
      </span>
      <span className="ofWho">{who.join(" + ")} - {busy ? "machine running" : LABEL[c.tone]}</span>
      <span className="ofTick" title={c.lines[0]}>{c.lines[0]}</span>
    </button>
  );
}

// What a button on a priority does: start the machine that can fix it, or jump to the review desk.
const quick = (key: string): { label: string; run?: string } | null =>
  key.startsWith("src:") || key.startsWith("quality:") || key.startsWith("research:") ? { label: "Run collector", run: "collector" } : key === "community:pending" ? { label: "Review now" } : key === "fuel:state" ? { label: "Run fuel pump", run: "pump" } : null;

export function OfficePage() {
  const [token, setToken] = useState(() => { try { return localStorage.getItem("r4l_admin") || ""; } catch { return ""; } });
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [clock, setClock] = useState(() => new Date());
  const [mach, setMach] = useState<string | null>(null);
  const [subs, setSubs] = useState<Row[]>([]);
  const [bad, setBad] = useState<Row[]>([]);
  const [says, setSays] = useState<Row[]>([]); // comments in the Feed waiting for a yes
  const [armed, setArmed] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const [pw, setPw] = useState("");
  const [loadedAt, setLoadedAt] = useState(0);
  const [done, setDone] = useState<string[]>(() => { try { return (JSON.parse(localStorage.getItem("r4l_office_done") || "[]") as string[]).filter(x => JOBS.some(j => j.id === x)); } catch { return []; } });
  useEffect(() => { const i = setInterval(() => setClock(new Date()), 1000); return () => clearInterval(i); }, []);
  const api = useCallback((path: string, body?: unknown) => fetch(path, {
    method: body === undefined ? "GET" : "POST", cache: "no-store",
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body),
  }).then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Failed"); return d; }), [token]);
  const load = useCallback(() => fetch("/api/office", { headers: token ? { authorization: `Bearer ${token}` } : {}, cache: "no-store" })
    .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Failed"); setData(d); setErr(""); setLoadedAt(Math.floor(Date.now() / 1000)); if (d.admin) { setDone(d.jobsDone ?? []); api("/api/admin/submissions").then(x => setSubs(x.submissions ?? [])).catch(() => {}); api("/api/moderation/feed-comments").then(x => setSays(x.comments ?? [])).catch(() => {}); api("/api/admin/items").then(x => setBad((x.items ?? []).filter((i: Row) => i.reportCount > 0))).catch(() => {}); } })
    .catch(e => setErr(e.message)), [token, api]);
  // The office refreshes itself every minute while the page is open, and again when you come back to it.
  useEffect(() => {
    load();
    const i = setInterval(() => { if (!document.hidden) load(); }, 60000);
    const v = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", v);
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", v); };
  }, [load]);
  useEffect(() => { if ("serviceWorker" in navigator && "PushManager" in window) navigator.serviceWorker.getRegistration().then(r => r?.pushManager.getSubscription()).then(x => setPushOn(!!x)).catch(() => setPushOn(false)); else setPushOn(null); }, [data?.admin]);
  // Log in inside the Office itself: a Home Screen app keeps its own storage, so logging in on the Admin page in Safari does not carry over.
  const login = async () => {
    try {
      const r = await fetch("/api/admin/check", { headers: { authorization: `Bearer ${pw.trim()}` } });
      if (!r.ok) { setNote(r.status === 429 ? "Too many wrong tries. Wait a while." : "That token is not right. Check it and try again."); return; }
      try { localStorage.setItem("r4l_admin", pw.trim()); } catch { /* ignore */ }
      setToken(pw.trim()); setPw(""); setNote("Logged in.");
    } catch { setNote("Could not reach the server."); }
  };
  const logout = () => { try { localStorage.removeItem("r4l_admin"); } catch { /* ignore */ } setToken(""); setSubs([]); setBad([]); setNote("Logged out of this device."); };
  const syncAll = async () => { setNote("Starting every machine..."); for (const id of ["collector", "mapper", "pump", "janitor", "watch", "brain"]) await api("/api/admin/office/run", { id }).catch(() => {}); setNote("All machines started. Refreshing shortly."); setTimeout(() => load(), 6000); };
  const jump = (id: string) => { setOpen(null); setMach(null); document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); };
  const act = async (path: string, body: unknown, msg: string, wait = 0) => { try { await api(path, body); setNote(msg); setTimeout(() => load(), wait); } catch (e) { setNote((e as Error).message); } };
  const review = async (id: number, action: string) => { await act("/api/admin/submission", { id, action }, action === "approve" ? "Published." : "Rejected."); setSubs(subs.filter(x => x.id !== id)); };
  const say = async (id: number, action: string) => { await act("/api/moderation/feed-comments/review", { id, action }, action === "approve" ? "Comment is live." : "Comment rejected."); setSays(x => x.filter(c => c.id !== id)); };
  const fixItem = async (id: number, action: string) => { if (action === "delete" && armed !== id) { setArmed(id); return; } setArmed(null); await act("/api/admin/action", { id, action }, action === "delete" ? "Deleted." : "Rechecked."); setBad(bad.filter(x => x.id !== id)); };
  const pushToggle = async () => {
    try {
      // The question must follow the tap at once: iPhones refuse it when something was waited for first.
      const said = pushOn ? "granted" : await Notification.requestPermission();
      const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
      const cur = await reg.pushManager.getSubscription();
      if (cur) { await api("/api/admin/office/push", { off: true, endpoint: cur.endpoint }); await cur.unsubscribe(); setPushOn(false); setNote("Phone alerts off on this device."); return; }
      if (said !== "granted") { setNote("Alerts are blocked. On iPhone: Settings, Notifications, R4L Office, Allow Notifications."); return; }
      const key = (await fetch("/api/push/key").then(r => r.json())).key as string;
      const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "="));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) as BufferSource });
      await api("/api/admin/office/push", { subscription: sub.toJSON() }); setPushOn(true); setNote("Phone alerts on for this device."); load();
    } catch (e) { setNote((e as Error).message); }
  };
  const tick = (j: string) => { const on = !done.includes(j); const n = on ? [...done, j] : done.filter(x => x !== j); setDone(n); try { localStorage.setItem("r4l_office_done", JSON.stringify(n)); } catch { /* ignore */ } if (data?.admin) api("/api/admin/office/job", { id: j, done: on }).catch(() => {}); };
  const cards = data ? build(data) : [];
  const ceo = cards[0], depts = cards.slice(1);
  const sel = cards.find(c => c.name === open);
  const live = data?.health.reduce((a, h) => a + h.live, 0) ?? 0;
  const problems = cards.filter(c => c.tone === "bad").length, looks = cards.filter(c => c.tone === "warn").length;
  // London hours decide day or night in the windows; the team looks busy while any source ran in the last 10 minutes.
  const hour = Number(clock.toLocaleTimeString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/London" }));
  const day = hour >= 7 && hour < 19;
  const busy = !!data && data.machines.some(m => m.state === "working");
  const nowSec = Math.floor(clock.getTime() / 1000);
  const fuelPct = data && data.fuel.loading ? Math.min(95, Math.round((data.fuel.stations / 7500) * 100)) : null;
  const selM = data?.machines.find(m => m.id === mach);
  const workingDept = (name: string) => !!data?.machines.some(m => m.dept === name && m.state === "working");
  useEffect(() => { if (data) document.title = (problems ? `(${problems}) ` : "") + "R4L Office"; }, [data, problems]);
  const time = clock.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
  return (
    <div className={"ofc" + (busy ? " busy" : "")}>
      <header className="ofTop">
        <div><div className="ofEyebrow">Radar4Life HQ{busy ? " - team is syncing" : ""}</div><h1>The Office</h1></div>
        <div className="ofClock" aria-label="London time">{time}<small>London - {day ? "day shift" : "night shift"}</small></div>
      </header>
      <div className="ofBoard" aria-live="polite">
        <a href="/" target="_blank" rel="noreferrer"><b>{live}</b><span>live offers</span></a>
        <a href="/fuel" target="_blank" rel="noreferrer"><b>{data ? data.fuel.stations.toLocaleString() : "-"}</b><span>fuel stations</span></a>
        <button onClick={() => data?.community ? jump("ofReview") : jump("ofMachines")}><b>{data ? (data.community ? data.community.pendingSubmissions : data.machines.filter(m => m.state === "working").length) : "-"}</b><span>{data?.community ? "waiting review" : "machines working"}</span></button>
        <button className={problems ? "bad" : looks ? "warn" : "ok"} onClick={() => jump("ofBrain")}><b>{problems || looks || "0"}</b><span>{problems ? "problems" : looks ? "to look at" : "problems"}</span></button>
      </div>
      {data && !data.admin && <form className="ofNote" onSubmit={e => { e.preventDefault(); login(); }}><b>Log in to unlock the buttons</b><p>Machines and the log are public numbers only. Your admin token unlocks Run now, Pause, the review desk, phone alerts and private numbers. Type it yourself; it stays on this device.</p>
        <input type="password" autoComplete="current-password" name="admintoken" placeholder="Admin token" value={pw} onChange={e => setPw(e.target.value)} aria-label="Admin token" /><button type="submit" className="ofOk" disabled={!pw.trim()}>Log in</button></form>}
      {note && <p className="ofSaid" role="status">{note}</p>}
      {data?.admin && <section className={"ofAlert" + (pushOn ? " on" : "")} id="ofAlert" aria-labelledby="ofAlertT">
        <h2 id="ofAlertT">Phone alerts {pushOn ? "are on" : "are off"}</h2>
        {pushOn === null ? <><p>You are logged in. This is a browser tab, and an iPhone only gives alerts to an app on the Home Screen:</p><ol><li>Tap Share, the square with the arrow</li><li>Tap Add to Home Screen, then Add</li><li>Open R4L Office from its icon and log in there once more</li></ol></>
          : !data.pushReady ? <p>The alert keys are missing on the server.</p>
          : <><p>{pushOn ? "This phone rings for new comments and problems. A summary comes each morning after 07:00." : "Hear about new comments and problems, and get a summary each morning."}</p><div><button type="button" className="ofOk" onClick={pushToggle}>{pushOn ? "Turn off" : "Turn on alerts"}</button>{pushOn && <button type="button" className="ofNo" onClick={() => act("/api/admin/office/test-push", {}, "Test alert sent.")}>Send a test</button>}</div></>}
      </section>}
      {data?.admin && <div className="ofBar2"><button className="ofOk" onClick={syncAll}>Sync everything now</button><button className="ofNo" onClick={() => load()}>Refresh</button><small>Updated {ago(Math.max(0, nowSec - loadedAt))}</small></div>}
      {err && <p className="ofErr">{err}</p>}
      {!data && !err && <p className="ofHint">Opening the doors…</p>}
      {data && data.priorities.length > 0 && <div className="ofBrain" id="ofBrain"><b>Office Brain: top priorities</b>{data.priorities.map((p, i) => { const a = quick(p.key ?? ""); return <div key={i} className={"ofPri " + p.level}><i /><span>{p.text}</span>{data.admin && a && <button className="ofGo" onClick={() => a.run ? act("/api/admin/office/run", { id: a.run }, `${a.label} started.`, 5000) : document.getElementById("ofReview")?.scrollIntoView({ behavior: "smooth" })}>{a.label}</button>}</div>; })}</div>}
      {data && data.priorities.length === 0 && <div className="ofBrain calm" id="ofBrain"><b>Office Brain</b><div className="ofPri ok"><i />All clear. Nothing needs attention right now.</div></div>}
      {ceo && (
        <>
          <h2 className="ofFloor" id="ofMachines">Machine room: runs by itself</h2>
          <div className="ofMGrid">{data!.machines.map(m => <Machine key={m.id} m={m} now={nowSec} fuelPct={m.id === "pump" ? fuelPct : null} onOpen={() => { setOpen(null); setMach(mach === m.id ? null : m.id); }} />)}</div>
          <h2 className="ofFloor">Top floor</h2>
          <Room c={ceo} wide day={day} busy={busy} open={open === ceo.name} onOpen={() => { setMach(null); setOpen(open === ceo.name ? null : ceo.name); }} />
          <h2 className="ofFloor">Departments</h2>
          <div className="ofGrid">{depts.map(c => <Room key={c.name} c={c} day={day} busy={workingDept(c.name)} open={open === c.name} onOpen={() => { setMach(null); setOpen(open === c.name ? null : c.name); }} />)}</div>
        </>
      )}
      {data?.admin && (<>
        <h2 className="ofFloor" id="ofReview">Review desk</h2>
        <div className="ofDesk">
          {subs.length === 0 && bad.length === 0 && says.length === 0 && <div className="ofLine">Nothing waiting. No submissions and no reported offers.</div>}
          {subs.map(x => <div key={x.id} className="ofItem"><div>{x.logo && <img src={String(x.logo)} alt="Logo sent" width={48} height={48} style={{ borderRadius: 10, background: "#fff", objectFit: "contain", float: "left", marginRight: 10 }} />}<b>{x.title}</b><small>{x.place_name}, {x.postcode} - {x.category}{x.source_url ? " - " : ""}{x.source_url && <a href={x.source_url} target="_blank" rel="noreferrer">source</a>}</small></div><span><button className="ofOk" onClick={() => review(x.id, "approve")}>Publish</button>{x.logo && <button className="ofNo" onClick={() => review(x.id, "approve_nologo")}>No logo</button>}<button className="ofNo" onClick={() => review(x.id, "reject")}>Reject</button></span></div>)}
          {says.map(x => <div key={"s" + x.id} className="ofItem"><div><b>{x.body}</b><small>{x.nick || "No name"} - comment on <a href={"/feed/" + String(x.postKey).replace(":", "-")} target="_blank" rel="noreferrer">this post</a></small></div><span><button className="ofOk" onClick={() => say(x.id, "approve")}>Show it</button><button className="ofNo" onClick={() => say(x.id, "reject")}>Reject</button></span></div>)}
          {bad.map(x => <div key={"b" + x.id} className="ofItem"><div><b>{x.title}</b><small>{x.placeName ?? x.place_name} - reported {x.reportCount} times{x.live ? "" : " (hidden)"}</small></div><span><button className="ofOk" onClick={() => fixItem(x.id, "recheck")}>Still valid</button><button className="ofNo" onClick={() => fixItem(x.id, "delete")}>{armed === x.id ? "Tap again" : "Delete"}</button></span></div>)}
        </div>
      </>)}
      {data && data.log.length > 0 && (<>
        <h2 className="ofFloor">Live log: what the office did</h2>
        <div className="ofLog">{data.log.slice(0, 12).map((l, i) => <div key={i} className={"ofLogRow " + l.level}><i /><span><b>{l.dept}</b> {l.text}</span><time>{ago(Math.max(0, nowSec - l.ts))}</time></div>)}</div>
      </>)}
      <h2 className="ofFloor">Notice board: founder jobs</h2>
      <div className="ofCork" id="ofCork">
        {JOBS.map(j => (
          <label key={j.id} className={"ofNoteCard" + (done.includes(j.id) ? " done" : "")}>
            <input type="checkbox" checked={done.includes(j.id)} onChange={() => tick(j.id)} /><span>{j.text}</span>
          </label>
        ))}
      </div>
      <p className="ofFoot">Colours come from live numbers. Grey rooms are manual notes. <a href="/">Back to the website</a></p>
      {selM && (
        <div className="ofSheet" role="dialog" aria-label={selM.name}>
          <div className="ofSheetHead"><b>{selM.name}</b><span>{MSTATE[selM.state]}</span><button onClick={() => setMach(null)} aria-label="Close">Close</button></div>
          <p>{selM.job}. Belongs to {selM.dept}.</p>
          <div className="ofLine">{selM.lastRunAt ? `Last ran ${ago(Math.max(0, nowSec - selM.lastRunAt))}` : "No run recorded yet. It records itself after the next scheduled run."}</div>
          <div className="ofLine">Runs about every {selM.everyMinutes} minutes, with no one pressing a button.</div>
          {data?.history?.[selM.id]?.length ? <div className="ofLine"><b>Last runs</b>{data.history[selM.id].map((h, i) => <div key={i} className={"ofHist" + (h.error ? " bad" : "")}>{h.source} - {ago(Math.max(0, nowSec - h.ranAt))} - {h.error ? h.error : `${h.fetched} read, ${h.saved} saved`}</div>)}</div> : null}
          {data?.admin ? <div className="ofCtl"><button className="ofOk" onClick={() => act("/api/admin/office/run", { id: selM.id }, `${selM.name} started. Refreshing in a few seconds.`, 5000)}>Run now</button><button className="ofNo" onClick={() => act("/api/admin/office/pause", { id: selM.id, paused: !selM.paused }, selM.paused ? `${selM.name} resumed.` : `${selM.name} paused.`)}>{selM.paused ? "Resume" : "Pause"}</button></div> : <div className="ofLine">Controls unlock after you log in on the Admin page.</div>}
        </div>
      )}
      {sel && (
        <div className="ofSheet" role="dialog" aria-label={sel.name}>
          <div className="ofSheetHead"><b>{sel.name}</b><span><i style={{ background: COLOR[sel.tone] }} />{LABEL[sel.tone]}</span><button onClick={() => setOpen(null)} aria-label="Close">Close</button></div>
          <p>{sel.mission} Lead: {sel.lead}.</p>
          {(() => { const a = ACTIONS[sel.name]; if (!a) return null; return (
            <div className="ofCtl wrap">
              {a.run?.map(([id, label]) => <button key={label} className="ofOk" disabled={!data?.admin} title={data?.admin ? "" : "Log in first"} onClick={() => act("/api/admin/office/run", { id }, `${label}: started. Refreshing in a few seconds.`, 5000)}>{label}</button>)}
              {a.test && data?.admin && pushOn && <button className="ofOk" onClick={() => act("/api/admin/office/test-push", {}, "Test alert sent.")}>Send test alert</button>}
              {a.jump && <button className="ofNo" onClick={() => jump(a.jump![0])}>{a.jump[1]}</button>}
              {a.links?.map(([u, label]) => <a key={label} className="ofLink" href={u} target="_blank" rel="noreferrer">{label}</a>)}
              {a.logout && data?.admin && <button className="ofNo" onClick={logout}>Log out of this device</button>}
            </div>); })()}
          {!data?.admin && ACTIONS[sel.name]?.run && <div className="ofLine">Log in above to use the green buttons.</div>}
          {sel.lines.map((l, i) => <div key={i} className="ofLine">{l}</div>)}
          {sel.trend && sel.trend.length > 1 && <div className="ofTrend" aria-label="Page views per day">{sel.trend.map(t => <span key={t.day} title={`${t.day}: ${t.n}`} style={{ height: `${Math.max(8, Math.round((t.n / Math.max(...sel.trend!.map(x => x.n), 1)) * 100))}%` }} />)}</div>}
        </div>
      )}
    </div>
  );
}
