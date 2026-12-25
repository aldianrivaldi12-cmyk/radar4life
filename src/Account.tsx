import { Say } from "./Say";
import { ThisPhone } from "./Yours";
import type { useLocation } from "./lib";
import { useEffect, useRef, useState } from "react";
import { LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { deleteAccount, initAccount, logout, nextLevel, renderGoogleButton, useAccount } from "./account";
import { navigate } from "./lib";

export function AccountChip() {
  const a = useAccount();
  useEffect(() => { initAccount(); }, []);
  if (!a.ready || !a.enabled) return null;
  return (
    <button className="acctBtn" onClick={() => navigate("/me")} aria-label={a.user ? "Your profile" : "Sign in"}>
      {a.user ? (a.user.picture ? <img src={a.user.picture} alt="" referrerPolicy="no-referrer" /> : <span className="initial">{a.user.name[0]}</span>) : "Sign in"}
    </button>
  );
}

export function AccountPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const a = useAccount();
  const btn = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { initAccount(); }, []);
  useEffect(() => { if (a.ready && a.enabled && !a.user && btn.current) renderGoogleButton(btn.current, setErr); }, [a.ready, a.enabled, a.user]);

  if (!a.ready) return <p className="sub">Loading…</p>;
  if (!a.enabled) return <ThisPhone geo={geo} />;

  if (!a.user) return (
    <div className="doc">
      <h1><Say>Join Radar4Life</Say></h1>
      <p>It is free. Sign in with Google to keep your saved offers on every device, tell others when a code worked, and earn points for adding offers.</p>
      <div ref={btn} className="gbtn" />
      {err && <p className="err" role="alert">{err}</p>}
      <p className="fine">We only receive your name, email and photo from Google, never your password. You can delete your account at any time.</p>
    </div>
  );

  const u = a.user, nxt = nextLevel(u.points);
  const into = nxt ? Math.min(100, Math.round((u.points / nxt.at) * 100)) : 100;
  return (
    <div className="doc">
      <div className="me">
        {u.picture ? <img src={u.picture} alt="" referrerPolicy="no-referrer" /> : <span className="initial big">{u.name[0]}</span>}
        <div><h1>{u.name}</h1><div className="sub">{u.email}</div></div>
      </div>
      <div className="card">
        <b>{u.level}</b> · {u.points} point{u.points === 1 ? "" : "s"}
        <div className="bar"><i style={{ width: `${into}%` }} /></div>
        <div className="meta">{nxt ? `${nxt.at - u.points} more to reach ${nxt.name}` : "Top level reached"}</div>
      </div>
      <h3>How points work</h3>
      <ul>
        <li>1 point the first time you tell us whether an offer worked (up to 20 a day).</li>
        <li>10 points when an offer you add is approved.</li>
        <li>After 3 approved offers you are a trusted member: your next offers go live straight away.</li>
      </ul>
      {a.trusted && <div className="trustNote"><ShieldCheck size={20} /><div><b>Trusted member</b><p>Your offers are published immediately. Please keep them accurate.</p></div></div>}
      <p className="fine">Points are just for fun and recognition. They have no cash value.</p>
      <div className="acts">
        <button className="ghost" onClick={async () => { await logout(); navigate("/"); }}><LogOut size={16} /> Sign out</button>
        {!confirm
          ? <button className="ghost" onClick={() => setConfirm(true)}><Trash2 size={16} /> Delete my account</button>
          : <button className="save danger" onClick={async () => { try { await deleteAccount(); navigate("/"); } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } }}>Yes, delete everything</button>}
      </div>
      {confirm && <p className="fine">This removes your account, saved offers on our server, votes and points. It cannot be undone.</p>}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}
