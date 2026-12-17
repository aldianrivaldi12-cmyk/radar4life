import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Mail, ShieldCheck, Store } from "lucide-react";
import { CAT6_LIST, type Cat6 } from "./categories";

type PriceType = "free" | "fixed" | "discount" | "from";

const REJECT_REASONS = [
  { code: "not_genuinely_free_or_cheap", label: "Not genuinely free or cheap" },
  { code: "hidden_spend_condition", label: "Hidden spend or purchase condition" },
  { code: "banned_category", label: "Prohibited category (gambling, credit, crypto, MLM, adult, alcohol headline)" },
  { code: "invalid_or_affiliate_link", label: "Invalid, shortened, or affiliate link" },
  { code: "missing_or_vague_terms", label: "Missing or unclear terms/dates" },
  { code: "duplicate_of_existing", label: "Duplicate of an existing curated or official offer" },
  { code: "spam_or_unverified_business", label: "Spam or unverified business" },
] as const;

const SPEND_RE = /\b(spend|minimum|min\.?\s*£|£\s*\d+|purchase|buy\s|when you buy|adult main|full[- ]price|with an? order|with any order|per adult|booking fee|delivery fee)\b/i;
const BANNED_RE = /\b(gambl(e|ing)|casino|betting|bookmaker|slots|payday loan|credit card|bnpl|klarna|crypto|bitcoin|nft|forex|mlm|pyramid scheme|escort|adult entertainment|onlyfans)\b/i;
const ALCOHOL_RE = /\b(beer|lager|ale|ipa|cider|wine|prosecco|champagne|cocktail|gin|vodka|whisky|whiskey|rum|tequila|shots?|pint|bottomless brunch|booze|spirits?)\b/i;

const todayIso = () => new Date().toISOString().slice(0, 10);
const addDaysIso = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

export function BusinessPostPage() {
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<Cat6>("food");
  const [familyTag, setFamilyTag] = useState(false);
  const [title, setTitle] = useState("");
  const [priceType, setPriceType] = useState<PriceType>("free");
  const [pricePounds, setPricePounds] = useState("0");
  const [originalPricePounds, setOriginalPricePounds] = useState("");
  const [spendRequired, setSpendRequired] = useState(false);
  const [conditions, setConditions] = useState("");
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(() => addDaysIso(14));
  const [isOnline, setIsOnline] = useState(false);
  const [postcode, setPostcode] = useState("");
  const [url, setUrl] = useState("");

  const [magicMsg, setMagicMsg] = useState("");
  const [magicBusy, setMagicBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ id: number; effectiveType: string; valueLabel: string; sla: string } | null>(null);

  // Auto-verify magic link token if user opened /post?token=...
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return;
    fetch("/api/business/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    }).then(r => r.json()).then((d: { ok?: boolean; email?: string; businessName?: string; error?: string }) => {
      if (d.ok) {
        if (d.email) setEmail(d.email);
        if (d.businessName) setBusinessName(d.businessName);
        setMagicMsg("Email verified via magic link.");
      } else if (d.error) setMagicMsg(d.error);
    }).catch(() => {});
  }, []);

  const daySpan = useMemo(() => {
    const a = Date.parse(startDate + "T00:00:00Z"), b = Date.parse(endDate + "T00:00:00Z");
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
    return Math.round((b - a) / 86400000);
  }, [startDate, endDate]);

  const eligibility = useMemo(() => {
    const combined = `${title} ${conditions} ${businessName}`;
    if (BANNED_RE.test(combined)) return { ok: false, note: "Prohibited category detected (gambling, credit, crypto, MLM, or adult content)." };
    if (ALCOHOL_RE.test(title)) return { ok: false, note: "Alcohol cannot be the headline of an offer." };
    const spendDetected = spendRequired || SPEND_RE.test(`${title} ${conditions}`);
    if (priceType === "free" && spendDetected) {
      return { ok: true, note: "Spend condition detected: this will publish as a Deal (Free with spend), not Pure free £0." };
    }
    if (priceType === "free") return { ok: true, note: "Eligible as Pure free · £0 (no spend required). Labelled Posted by the business." };
    return { ok: true, note: "Eligible as a Deal. Labelled Posted by the business with Ends + Posted dates." };
  }, [title, conditions, businessName, priceType, spendRequired]);

  const sendMagic = async () => {
    setMagicBusy(true); setMagicMsg(""); setErr("");
    try {
      const r = await fetch("/api/business/magic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, businessName }),
      });
      const d = (await r.json()) as { ok?: boolean; message?: string; error?: string };
      if (!r.ok) throw new Error(d.error || "Could not verify email");
      setMagicMsg(d.message || "Magic link request recorded.");
    } catch (e) { setMagicMsg(e instanceof Error ? e.message : "Could not send magic link"); }
    finally { setMagicBusy(false); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(""); setDone(null);
    try {
      const r = await fetch("/api/business/posts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          businessName, email, category, familyTag, title,
          priceType,
          pricePounds: priceType === "free" ? 0 : Number(pricePounds || 0),
          originalPricePounds: priceType === "discount" ? Number(originalPricePounds || 0) : null,
          spendRequired, conditions, startDate, endDate, isOnline, postcode, url,
        }),
      });
      const d = (await r.json()) as { ok?: boolean; id?: number; effectiveType?: string; valueLabel?: string; sla?: string; error?: string };
      if (!r.ok) throw new Error(d.error || "Could not submit offer");
      setDone({ id: d.id ?? 0, effectiveType: d.effectiveType ?? "deals", valueLabel: d.valueLabel ?? "", sla: d.sla ?? "Reviewed within 1 working day." });
    } catch (e2) { setErr(e2 instanceof Error ? e2.message : "Could not submit offer"); }
    finally { setBusy(false); }
  };

  return (
    <div className="bpWrap">
      <section className="mExpHero" aria-labelledby="bpTitle">
        <span className="mLive"><Store size={13} aria-hidden="true" /> Free business feed · £0 to post</span>
        <h2 id="bpTitle">Post a free or cheap offer</h2>
        <p className="mExpSub">Text only in v1 (no photos). Every post is manually reviewed by Aldian + Claude within 1 working day. No auto-publish.</p>
      </section>

      {done ? (
        <section className="bpDone" role="status">
          <CheckCircle2 size={28} aria-hidden="true" />
          <h3>Submitted for moderation (#{done.id})</h3>
          <p>{done.sla}</p>
          <p className="bpMeta">Classification: <b>{done.effectiveType === "free" ? "Pure free · £0" : `Deal (${done.valueLabel})`}</b> · Always labelled <b>Posted by the business</b>.</p>
          <button type="button" className="mGoBtn" onClick={() => { setDone(null); setTitle(""); setConditions(""); }}>Post another offer</button>
        </section>
      ) : (
        <form className="bpForm" onSubmit={submit}>
          <div className="bpField">
            <label htmlFor="bpBiz">Business name</label>
            <input id="bpBiz" required minLength={2} maxLength={80} placeholder="North Laine Bakery" value={businessName} onChange={e => setBusinessName(e.target.value)} />
          </div>

          <div className="bpField">
            <label htmlFor="bpEmail">Business email (passwordless magic link)</label>
            <div className="bpInline">
              <input id="bpEmail" type="email" required placeholder="hello@yourbusiness.co.uk" value={email} onChange={e => setEmail(e.target.value)} />
              <button type="button" className="bpMagicBtn" disabled={magicBusy || !email || !businessName} onClick={sendMagic}><Mail size={14} aria-hidden="true" /> Verify</button>
            </div>
            {magicMsg && <small className="bpHint">{magicMsg}</small>}
          </div>

          <div className="bpField">
            <label htmlFor="bpCat">Category (6 official categories)</label>
            <select id="bpCat" value={category} onChange={e => setCategory(e.target.value as Cat6)}>
              {CAT6_LIST.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <label className="bpCheck"><input type="checkbox" checked={familyTag} onChange={e => setFamilyTag(e.target.checked)} /> Suitable for families / kids (adds Family tag)</label>
          </div>

          <div className="bpField">
            <label htmlFor="bpOffer">Offer title (5–100 characters, no alcohol headlines)</label>
            <input id="bpOffer" required minLength={5} maxLength={100} placeholder="Surprise pastry bag, collect 18:00–19:00" value={title} onChange={e => setTitle(e.target.value)} />
          </div>

          <div className="bpField">
            <label>Price type</label>
            <div className="bpSeg" role="group" aria-label="Price type">
              {([["free", "Free (£0)"], ["fixed", "Fixed"], ["discount", "Discount"], ["from", "From"]] as const).map(([k, l]) => (
                <button key={k} type="button" className={priceType === k ? "on" : ""} onClick={() => { setPriceType(k); if (k === "free") setPricePounds("0"); }}>{l}</button>
              ))}
            </div>
            {priceType !== "free" && (
              <div className="bpTwo">
                <div>
                  <label htmlFor="bpPrice">Offer price (£)</label>
                  <input id="bpPrice" type="number" step="0.01" min="0.01" max="5000" required placeholder="3.99" value={pricePounds} onChange={e => setPricePounds(e.target.value)} />
                </div>
                {priceType === "discount" && (
                  <div>
                    <label htmlFor="bpOrig">Original price (£, required)</label>
                    <input id="bpOrig" type="number" step="0.01" min="0.02" max="5000" required placeholder="12.00" value={originalPricePounds} onChange={e => setOriginalPricePounds(e.target.value)} />
                  </div>
                )}
              </div>
            )}
            <label className="bpCheck"><input type="checkbox" checked={spendRequired} onChange={e => setSpendRequired(e.target.checked)} /> People must spend or buy something first (cannot be labelled Free)</label>
          </div>

          <div className="bpField">
            <label htmlFor="bpCond">Conditions ({conditions.length}/200 characters, min 10)</label>
            <textarea id="bpCond" required minLength={10} maxLength={200} rows={3} placeholder="One bag per person, walk-in only, subject to daily bake." value={conditions} onChange={e => setConditions(e.target.value)} />
          </div>

          <div className="bpTwo">
            <div className="bpField">
              <label htmlFor="bpStart">Start date</label>
              <input id="bpStart" type="date" required value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div className="bpField">
              <label htmlFor="bpEnd">End date (max 30 days)</label>
              <input id="bpEnd" type="date" required value={endDate} onChange={e => setEndDate(e.target.value)} />
            </div>
          </div>
          <small className={"bpHint" + (daySpan > 30 || daySpan < 0 ? " bad" : "")}>
            {daySpan < 0 ? "End date must be on or after start date." : daySpan > 30 ? `${daySpan} days exceeds the 30-day maximum.` : `Runs ${daySpan} day${daySpan === 1 ? "" : "s"}, then auto-expires.`}
          </small>

          <div className="bpField">
            <label className="bpCheck"><input type="checkbox" checked={isOnline} onChange={e => setIsOnline(e.target.checked)} /> Online-only offer (works anywhere in the UK)</label>
            {!isOnline && (
              <>
                <label htmlFor="bpPc">UK postcode</label>
                <input id="bpPc" required={!isOnline} placeholder="BN1 1GE" value={postcode} onChange={e => setPostcode(e.target.value)} />
              </>
            )}
          </div>

          <div className="bpField">
            <label htmlFor="bpUrl">Official website link (https:// only, no shorteners or affiliates)</label>
            <input id="bpUrl" type="url" required placeholder="https://yourbusiness.co.uk/offers" value={url} onChange={e => setUrl(e.target.value)} />
          </div>

          <div className={"bpGate" + (eligibility.ok ? " ok" : " bad")} role="status">
            {eligibility.ok ? <ShieldCheck size={17} aria-hidden="true" /> : <AlertTriangle size={17} aria-hidden="true" />}
            <span>{eligibility.note}</span>
          </div>

          {err && <p className="err" role="alert">{err}</p>}

          {(() => {
            const missing: string[] = [];
            if (businessName.trim().length < 2) missing.push("business name");
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) missing.push("valid email");
            if (title.trim().length < 5) missing.push("title (5+ chars)");
            if (priceType === "discount" && (!originalPricePounds || Number(originalPricePounds) <= Number(pricePounds || 0))) missing.push("original price higher than offer price");
            if (conditions.trim().length < 10) missing.push("conditions (10+ chars)");
            if (daySpan < 0 || daySpan > 30) missing.push("valid dates (max 30 days)");
            if (!isOnline && !postcode.trim()) missing.push("UK postcode");
            if (!/^https:\/\/.+\..+/.test(url.trim())) missing.push("https:// website link");
            const canSubmit = !busy && eligibility.ok && missing.length === 0;
            return (
              <>
                {!canSubmit && !busy && (
                  <small className="bpHint">To enable submit, complete: {missing.length ? missing.join(", ") : "fix eligibility warning above"}.</small>
                )}
                <button type="submit" className="bpSubmit" disabled={!canSubmit}>
                  {busy ? "Submitting…" : "Submit for moderation"}
                </button>
              </>
            );
          })()}

          <ol className="bpSteps">
            <li><b>Automatic checks</b> — £0 strict Free gate, 30-day cap, link &amp; blocklist rules.</li>
            <li><b>Manual moderation</b> — Aldian + Claude review within 1 working day (no auto-publish).</li>
            <li><b>Live card</b> — always labelled <i>Posted by the business</i> with Ends + Posted date.</li>
            <li><b>Public safety</b> — 3 separate reports in 24h automatically hide a post.</li>
          </ol>
        </form>
      )}
    </div>
  );
}

/* ---------- Moderation Queue (Aldian + Claude) ---------- */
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
  const [reviewer, setReviewer] = useState<"Aldian" | "Claude">("Aldian");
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
        <span className="mLive"><ShieldCheck size={13} aria-hidden="true" /> Manual moderation · SLA 1 working day</span>
        <h2>Business feed queue</h2>
        <p className="mExpSub">Aldian + Claude review queue. No auto-publish. Only human-verified posts show a Checked date.</p>
      </section>

      <form className="modBar" onSubmit={e => { e.preventDefault(); void load(status); }}>
        <input type="password" autoComplete="current-password" aria-label="Admin token" placeholder="Enter admin token" value={token} onChange={e => saveToken(e.target.value)} />
        <select aria-label="Reviewer" value={reviewer} onChange={e => setReviewer(e.target.value as "Aldian" | "Claude")}>
          <option value="Aldian">Aldian</option>
          <option value="Claude">Claude</option>
        </select>
        <button type="submit" className="mGoBtn" disabled={!token.trim()}>Sign in</button>
      </form>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="bpHint">{msg}</p>}

      {!authed ? (
        <section className="modCard">
          <p className="mNote">Moderators only (Aldian + Claude). Enter your admin token to open the review queue and blocklist.</p>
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
