export { BusinessPostPage } from "./Compose";
import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";

const REJECT_REASONS = [
  { code: "not_genuinely_free_or_cheap", label: "Not genuinely free or cheap" },
  { code: "hidden_spend_condition", label: "Hidden spend or purchase condition" },
  { code: "banned_category", label: "Prohibited category (gambling, credit, crypto, MLM, adult, alcohol headline)" },
  { code: "invalid_or_affiliate_link", label: "Invalid, shortened, or affiliate link" },
  { code: "missing_or_vague_terms", label: "Missing or unclear terms/dates" },
  { code: "duplicate_of_existing", label: "Duplicate of an existing curated or official offer" },
  { code: "spam_or_unverified_business", label: "Spam or unverified business" },
] as const;

/* ---------- Moderation Queue  ---------- */
type ModPost = {
  id: number;
  email: string;
  business_name: string;
  category: string;
  family_tag: number;
  title: string;
  price_type: string;
  price_pence: number;
  original_price_pence: number | null;
  value_label: string;
  conditions: string;
  effective_type: string;
  start_at: number;
  end_at: number;
  is_online: number;
  postcode: string;
  url: string;
  status: string;
  risk_score: number;
  risk_flags: string;
  reject_reason: string | null;
  human_verified_at: number | null;
  reviewed_by: string | null;
  created_at: number;
};

type BlockEntry = { id: number; kind: string; value: string; reason: string; created_at: number };

const fmtD = (sec: number) => new Date(sec * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function ModerationQueuePage() {
  const [token, setToken] = useState(() => { try { return sessionStorage.getItem("r4l_admin") || ""; } catch { return ""; } });
  const [authed, setAuthed] = useState(false);
  const [status, setStatus] = useState("pending");
  const [posts, setPosts] = useState<ModPost[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [blocklist, setBlocklist] = useState<BlockEntry[]>([]);
  const [reviewer, setReviewer] = useState<"Owner" | "Team">("Owner");
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [verified, setVerified] = useState<Record<number, boolean>>({});
  const [blkKind, setBlkKind] = useState("domain");
  const [blkVal, setBlkVal] = useState("");
  const [blkReason, setBlkReason] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const headers = (): Record<string, string> => ({ "content-type": "application/json", authorization: `Bearer ${token}` });

  const load = async (st = status) => {
    if (!token.trim()) return;
    setErr("");
    try {
      const r = await fetch(`/api/admin/business-posts?status=${encodeURIComponent(st)}`, { headers: { authorization: `Bearer ${token}` } });
      const d = (await r.json()) as { posts?: ModPost[]; counts?: Record<string, number>; blocklist?: BlockEntry[]; error?: string };
      if (!r.ok) { setAuthed(false); throw new Error(d.error || "Not authorised"); }
      setAuthed(true);
      setPosts(d.posts ?? []);
      setCounts(d.counts ?? {});
      setBlocklist(d.blocklist ?? []);
    } catch (e) { setErr(e instanceof Error ? e.message : "Could not load queue"); }
  };

  useEffect(() => { if (authed && token.trim()) void load(status); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveToken = (v: string) => {
    setToken(v);
    try { sessionStorage.setItem("r4l_admin", v); } catch { /* ignore */ }
  };

  const review = async (id: number, action: "approve" | "reject" | "hide") => {
    setErr(""); setMsg("");
    const rejectReason = reasons[id] || REJECT_REASONS[0].code;
    try {
      const r = await fetch("/api/admin/business-posts/review", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ id, action, rejectReason, humanVerified: !!verified[id], reviewer }),
      });
      const d = (await r.json()) as { ok?: boolean; error?: string };
      if (!r.ok) throw new Error(d.error || "Action failed");
      setMsg(`Post #${id} marked ${action}.`);
      await load(status);
    } catch (e) { setErr(e instanceof Error ? e.message : "Action failed"); }
  };

  const addBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      const r = await fetch("/api/admin/business-blocklist", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ kind: blkKind, value: blkVal, reason: blkReason }),
      });
      if (!r.ok) throw new Error("Could not add blocklist entry");
      setBlkVal(""); setBlkReason("");
      await load(status);
    } catch (e2) { setErr(e2 instanceof Error ? e2.message : "Could not add blocklist entry"); }
  };

  const delBlock = async (deleteId: number) => {
    await fetch("/api/admin/business-blocklist", { method: "POST", headers: headers(), body: JSON.stringify({ deleteId }) });
    await load(status);
  };

  return (
    <div className="modWrap">
      <section className="mExpHero">
        <span className="mLive"><ShieldCheck size={13} aria-hidden="true" /> Checked by a person within 1 working day</span>
        <h1>Business feed queue</h1>
        <p className="mExpSub">Review queue. No auto-publish. Only human-verified posts show a Checked date.</p>
      </section>

      <form className="modBar" onSubmit={e => { e.preventDefault(); void load(status); }}>
        <input type="password" autoComplete="current-password" aria-label="Admin token" placeholder="Enter admin token" value={token} onChange={e => saveToken(e.target.value)} />
        <select aria-label="Reviewer" value={reviewer} onChange={e => setReviewer(e.target.value as "Owner" | "Team")}>
          <option value="Owner">Owner</option>
          <option value="Team">Team</option>
        </select>
        <button type="submit" className="mGoBtn" disabled={!token.trim()}>Sign in</button>
      </form>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="bpHint">{msg}</p>}

      {!authed ? (
        <section className="modCard">
          <p className="mNote">Moderators only. Enter your admin token to open the review queue and blocklist.</p>
        </section>
      ) : (
        <>
          <div className="bpSeg" role="tablist" aria-label="Queue status">
            {(["pending", "approved", "rejected", "hidden", "all"] as const).map(st => (
              <button key={st} type="button" className={status === st ? "on" : ""} onClick={() => setStatus(st)}>
                {st[0].toUpperCase() + st.slice(1)}{counts[st] ? ` (${counts[st]})` : ""}
              </button>
            ))}
          </div>

          <div className="modList">
            {posts.length === 0 && <p className="mNote">No {status} business posts right now.</p>}
            {posts.map(p => {
              let flags: string[] = [];
              try { flags = JSON.parse(p.risk_flags || "[]") as string[]; } catch { flags = []; }
              return (
                <article key={p.id} className="modCard">
                  <div className="modHead">
                    <b>#{p.id} · {p.business_name}</b>
                    <span className={"modBadge " + p.status}>{p.status}</span>
                  </div>
                  <h3>{p.title}</h3>
                  <p className="modMeta">
                    <b>{p.value_label}</b> ({p.effective_type}) · {p.category}{p.family_tag ? " · Family" : ""} · {p.is_online ? "Online" : p.postcode}
                  </p>
                  <p className="modCond">{p.conditions}</p>
                  <p className="modMeta">Dates: {fmtD(p.start_at)} – {fmtD(p.end_at)} · Email: {p.email}</p>
                  <p className="modMeta">Link: <a href={p.url} target="_blank" rel="noopener noreferrer">{p.url}</a></p>
                  {(p.risk_score > 0 || flags.length > 0) && (
                    <p className="modRisk">Risk {p.risk_score}: {flags.join(", ")}</p>
                  )}
                  {p.reject_reason && <p className="modRisk">Rejected: {p.reject_reason}</p>}
                  <label className="bpCheck">
                    <input type="checkbox" checked={!!verified[p.id]} onChange={e => setVerified(v => ({ ...v, [p.id]: e.target.checked }))} />
                    Human verified (shows Checked date on live card)
                  </label>
                  <div className="modAct">
                    <button type="button" className="mGoBtn" onClick={() => review(p.id, "approve")}>Approve</button>
                    <select aria-label="Rejection reason" value={reasons[p.id] ?? REJECT_REASONS[0].code} onChange={e => setReasons(r => ({ ...r, [p.id]: e.target.value }))}>
                      {REJECT_REASONS.map(rr => <option key={rr.code} value={rr.code}>{rr.label}</option>)}
                    </select>
                    <button type="button" className="modRej" onClick={() => review(p.id, "reject")}>Reject</button>
                    {p.status === "approved" && <button type="button" className="modHide" onClick={() => review(p.id, "hide")}>Hide</button>}
                  </div>
                </article>
              );
            })}
          </div>

          <section className="modBlk">
            <h3>Blocklist ({blocklist.length})</h3>
            <form className="modBar" onSubmit={addBlock}>
              <select aria-label="Block kind" value={blkKind} onChange={e => setBlkKind(e.target.value)}>
                <option value="domain">Domain</option>
                <option value="email">Email</option>
                <option value="keyword">Keyword</option>
              </select>
              <input placeholder="spam.example" value={blkVal} onChange={e => setBlkVal(e.target.value)} required />
              <input placeholder="Reason" value={blkReason} onChange={e => setBlkReason(e.target.value)} />
              <button type="submit" className="bpMagicBtn">Block</button>
            </form>
            {blocklist.map(b => (
              <div key={b.id} className="modBlkRow">
                <span><b>{b.kind}:</b> {b.value} {b.reason ? `(${b.reason})` : ""}</span>
                <button type="button" onClick={() => delBlock(b.id)}>Remove</button>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
