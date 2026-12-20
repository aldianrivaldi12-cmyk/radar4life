import { useEffect, useState } from "react";
import { Mail, X } from "lucide-react";
import "./welcome.css";

// A slim card that slides up after a while, once per page load. It never covers the page on arrival (Google dislikes that on phones).
let dismissed = false;
const SKIP = ["/privacy", "/terms", "/newsletter", "/admin", "/me", "/post", "/moderation", "/game", "/contact", "/submit", "/office"];
const flag = (k: string) => { try { return localStorage.getItem(k) === "1"; } catch { return true; } };

export function WelcomeJoin({ path }: { path: string }) {
  const [show, setShow] = useState(false), [open, setOpen] = useState(false);
  const [email, setEmail] = useState(""), [agree, setAgree] = useState(false), [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [err, setErr] = useState("");
  useEffect(() => {
    if (dismissed || SKIP.includes(path)) { setShow(false); return; }
    const t = setTimeout(() => { if (!dismissed && flag("r4l_onboarded") && !flag("r4l_joined")) setShow(true); }, 25000);
    return () => clearTimeout(t);
  }, [path]);
  if (!show) return null;
  const close = () => { dismissed = true; setShow(false); };
  const join = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const r = await fetch("/api/newsletter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, consent: agree, website: trap, list: "weekly", area: "uk" }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(d.error || "Something went wrong");
      try { localStorage.setItem("r4l_joined", "1"); } catch { /* private mode */ }
      setDone(true); setTimeout(close, 5000);
    } catch (er) { setErr(er instanceof Error ? er.message : "Something went wrong"); }
    setBusy(false);
  };
  return (
    <aside className="wj" role="complementary" aria-label="Weekly email">
      <button type="button" className="wjX" aria-label="Close" onClick={close}><X size={18} aria-hidden="true" /></button>
      {done ? <p className="wjDone" role="status"><b>You are on the list.</b> We will email you when the Friday list starts.</p> : (
        <>
          <div className="wjHead"><span className="wjIcon"><Mail size={20} aria-hidden="true" /></span><span><b>Free things in your inbox, every Friday</b><small>One short email. Unsubscribe any time. The first one has not gone out yet.</small></span></div>
          {!open ? <button type="button" className="wjGo" onClick={() => setOpen(true)}>Join the list</button> : (
            <form onSubmit={join}>
              <label><span className="wjSr">Your email</span><input type="email" required maxLength={254} placeholder="you@example.com" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
              <label className="wjCheck"><input type="checkbox" required checked={agree} onChange={e => setAgree(e.target.checked)} /><span>Yes, email me the weekly Radar4Life list. I can unsubscribe at any time.</span></label>
              <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="website" value={trap} onChange={e => setTrap(e.target.value)} className="wjTrap" />
              <button type="submit" className="wjGo" disabled={busy}>{busy ? "Sending…" : "Join the list"}</button>
              {err && <p className="wjErr" role="alert">{err}</p>}
            </form>
          )}
        </>
      )}
    </aside>
  );
}
