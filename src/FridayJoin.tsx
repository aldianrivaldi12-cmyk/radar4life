import { useState } from "react";
import { Mail } from "lucide-react";

/** One-line signup where someone has just found something useful. It says plainly that the email has not started yet. */
export function FridayJoin({ area }: { area: string }) {
  const [open, setOpen] = useState(false), [email, setEmail] = useState(""), [agree, setAgree] = useState(false), [trap, setTrap] = useState("");
  const [done, setDone] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const join = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const r = await fetch("/api/newsletter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, consent: agree, website: trap, list: "weekly", area }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(d.error || "Something went wrong");
      setDone(true);
    } catch (er) { setErr(er instanceof Error ? er.message : "Something went wrong"); }
    setBusy(false);
  };
  if (done) return <p className="fj fjDone" role="status">You are on the list. We will email you when the Friday list starts.</p>;
  if (!open) return <button type="button" className="fj fjOpen" onClick={() => setOpen(true)}><Mail size={18} aria-hidden="true" /><span><b>Get free things every Friday</b><small>Join the list. The first email has not gone out yet.</small></span></button>;
  return (
    <form className="fj fjForm" onSubmit={join}>
      <label><span>Your email</span><input type="email" required maxLength={254} placeholder="you@example.com" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="fjCheck"><input type="checkbox" required checked={agree} onChange={e => setAgree(e.target.checked)} /><span>Yes, email me the weekly Radar4Life list. I can unsubscribe at any time.</span></label>
      <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="website" value={trap} onChange={e => setTrap(e.target.value)} className="fjTrap" />
      <button type="submit" disabled={busy}>{busy ? "Sending…" : "Join the list"}</button>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}
