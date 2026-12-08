import { useState } from "react";
import { Mail } from "lucide-react";

export function JoinBox({ where }: { where: string }) {
  const [email, setEmail] = useState(""), [agree, setAgree] = useState(false), [trap, setTrap] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const done = (() => { try { return localStorage.getItem("r4l_joined") === "1"; } catch { return false; } })();
  if (done && state === "idle") return null;
  const join = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setState("sending");
    try {
      const r = await fetch("/api/newsletter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, consent: agree, website: trap }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(d.error || "Something went wrong");
      try { localStorage.setItem("r4l_joined", "1"); } catch { /* private mode */ }
      setState("done");
    } catch (er) { setErr(er instanceof Error ? er.message : "Something went wrong"); setState("idle"); }
  };
  if (state === "done") return <aside className="panel joinBox" data-where={where}><b>You are on the list</b><p className="sub">Thank you. We will email you once, when the weekly list starts.</p></aside>;
  return (
    <aside className="panel joinBox" data-where={where}>
      <b><Mail size={16} aria-hidden="true" /> The best free and cheap finds, once a week</b>
      <p className="sub">One short email. No spam. Unsubscribe any time.</p>
      <form className="joinForm" onSubmit={join}>
        <label><span className="sr">Your email</span><input type="email" required maxLength={254} placeholder="you@example.com" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /> <span>Yes, email me the weekly list.</span></label>
        <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="website" value={trap} onChange={e => setTrap(e.target.value)} style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
        <button className="save wide" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Join the list"}</button>
        {err && <div className="err" role="alert">{err}</div>}
      </form>
    </aside>
  );
}
