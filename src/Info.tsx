import { Tiles } from "./Tiles";
import { PIC, bg } from "./pics";
import { cat6Of } from "./categories";
import { CAT_STYLE } from "./catStyle";
import { usePicks } from "./picks";
import { PageHome, num, useStats } from "./PageHome";
import { useEffect, useState } from "react";
import { SOCIAL } from "./social";
import { effectiveType, deviceId, navigate } from "./lib";
import { RIGHTS } from "./rights";
import { OA_LEGEND, legendPage } from "./oaPublishers";
import { CRISIS, NATIONAL } from "./crisis";
import { PlusCircle, BadgeCheck, Building2, CheckCircle2, Clock, Database, Gift, HandCoins, Handshake, Lock, Mail, MessageCircle, Radar, ScrollText, ShieldCheck, Sparkles, Store, type LucideIcon } from "lucide-react";

// Text pages: a dark header with a radar sweep, then one block per topic with its own icon.
function Doc({ icon: Icon, title, lede, updated, facts, plain, children }: { plain?: boolean; icon: LucideIcon; title: string; lede?: React.ReactNode; updated?: string; facts?: string[]; children: React.ReactNode }) {
  return (
    <article className="art">
      <header className="artHero">
        <span className="artSweep" aria-hidden="true" />
        <span className="artIcon" aria-hidden="true"><Icon size={26} /></span>
        <h1>{title}</h1>
        {lede && <p className="artLede">{lede}</p>}
        {facts && <ul className="artFacts">{facts.map(t => <li key={t}><CheckCircle2 size={15} aria-hidden="true" />{t}</li>)}</ul>}
        {updated && <p className="artMeta"><Clock size={13} aria-hidden="true" /> Last updated {updated}</p>}
      </header>
      <div className="artBody">{plain ? <div className="artPlain">{children}</div> : children}</div>
    </article>
  );
}
function Sec({ icon: Icon, tone = "mint", title, children }: { icon: LucideIcon; tone?: string; title: string; children: React.ReactNode }) {
  return (
    <section className={"artSec k-" + tone}>
      <span className="artIc" aria-hidden="true"><Icon size={20} /></span>
      <div><h3>{title}</h3>{children}</div>
    </section>
  );
}

const TYPE_OPTS = [["free", "Free"], ["coupons", "Coupon / code"], ["deals", "Deal"], ["clearance", "Clearance"], ["events", "Event"]] as const;
const CAT_OPTS = [["food", "Food"], ["supermarket", "Supermarket"], ["shopping", "Shopping"], ["fashion", "Fashion"], ["beauty", "Beauty"], ["home", "Home"], ["tech", "Tech"], ["travel", "Travel"], ["entertainment", "Entertainment"], ["tickets", "Tickets"], ["family", "Family"], ["fuel", "Fuel"], ["services", "Services"], ["bills", "Bills and subscriptions"], ["community", "Community"], ["freebies", "Free stuff and samples"]] as const;
const DUR_OPTS = [[3600, "1 hour"], [28800, "Today (8h)"], [86400, "24 hours"], [259200, "3 days"], [604800, "7 days"]] as const;
const ONLINE_DUR_OPTS = [[86400, "24 hours"], [259200, "3 days"], [604800, "7 days"], [1209600, "14 days"], [2592000, "30 days"]] as const;

export function SubmitPage() {
  const stats = useStats();
  const [f, setF] = useState(() => { const q = new URLSearchParams(window.location.search); const ty = q.get("type") ?? "", ca = q.get("cat") ?? ""; return { online: q.get("online") === "1", type: TYPE_OPTS.some(([v]) => v === ty) ? ty : "free", category: CAT_OPTS.some(([v]) => v === ca) ? ca : "food", title: "", placeName: "", postcode: "", valueLabel: "", durationSec: 28800, sourceUrl: "", contact: "", website: "" }; });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const [logo, setLogo] = useState(""), [logoOk, setLogoOk] = useState(false);
  const pickLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = ""; setErr("");
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 6_000_000) { setErr("Use a PNG, JPEG or WebP image under 6 MB"); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      // Shrink to fit a 128 px square on a white tile, so every logo is small and the same shape.
      const c = document.createElement("canvas"); c.width = c.height = 128;
      const g = c.getContext("2d"); if (!g) { setErr("This browser cannot read images"); URL.revokeObjectURL(url); return; }
      g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128);
      const k = Math.min(120 / img.width, 120 / img.height), w = img.width * k, h = img.height * k;
      g.drawImage(img, (128 - w) / 2, (128 - h) / 2, w, h); URL.revokeObjectURL(url);
      let out = c.toDataURL("image/webp", 0.85);
      if (!out.startsWith("data:image/webp")) out = c.toDataURL("image/jpeg", 0.85);
      if (out.length > 44000) out = c.toDataURL("image/jpeg", 0.6);
      if (out.length > 44000) { setErr("That logo is too detailed. Try a simpler image."); return; }
      setLogo(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); setErr("That image could not be read"); };
    img.src = url;
  };
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const setOnline = (on: boolean) => setF({ ...f, online: on, type: on && f.type === "events" ? "coupons" : f.type, durationSec: on ? 604800 : 28800 });
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setState("sending");
    try {
      const r = await fetch("/api/submit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, durationSec: Number(f.durationSec), deviceId: deviceId(), ...(logo ? { logo, logoOk } : {}) }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Something went wrong");
      setState("done");
    } catch (er) { setErr(er instanceof Error ? er.message : "Something went wrong"); setState("idle"); }
  };
  if (state === "done") return (
    <>
      <h2>Thank you!</h2>
      <div className="panel"><p style={{ margin: 0 }}>We check every offer before it goes live, usually within a day. Offers with a clear link get approved fastest.</p>
        <button className="save" style={{ marginTop: 12 }} onClick={() => { setF({ ...f, title: "", placeName: "", postcode: "", valueLabel: "", sourceUrl: "" }); setLogo(""); setLogoOk(false); setState("idle"); }}>Send another</button></div>
    </>
  );
  return (
    <>
      <PageHome tone="submit" icon={PlusCircle} eyebrow="Radar4Life · Add an offer" title="Know something free?" accent="Put it on the radar."
        sub="Free to list. We check each one."
        stats={[[num(stats?.total), "things live now"], [num(stats?.places), "places"], ["£0", "to list"]]} />
      <ol className="phSteps">
        {([["Send it", "1648994605501-fe0a391d2653"], ["We check", "1585336261022-680e295ce3fe"], ["It goes live", "1609162554108-6490759499ef"]] as const).map(([t, p], k) => <li key={t} style={{ backgroundImage: bg(p, 400) }}><i>{k + 1}</i><b>{t}</b></li>)}
      </ol>
      <form className="panel form" onSubmit={send}>
        <div className="two">
          <label><span>Type</span><select value={f.type} onChange={set("type")}>{TYPE_OPTS.filter(([v]) => !(f.online && v === "events")).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label><span>Category</span><select value={f.category} onChange={set("category")}>{CAT_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </div>
        <label><span>What is the offer?</span><input required minLength={5} maxLength={140} placeholder="Free sample with any purchase" value={f.title} onChange={set("title")} /></label>
        <label className="check"><input type="checkbox" checked={f.online} onChange={e => setOnline(e.target.checked)} /> <span>This is an online shop offer (no shop visit needed)</span></label>
        <label><span>{f.online ? "Shop name" : "Place name"}</span><input required maxLength={100} placeholder={f.online ? "Example Store" : "Example Shop"} value={f.placeName} onChange={set("placeName")} /></label>
        <div className="two">
          {!f.online && <label><span>Postcode</span><input required placeholder="BN1 1AA" autoCapitalize="characters" value={f.postcode} onChange={set("postcode")} /></label>}
          <label><span>{f.online ? "Code or price label" : "Price label"}</span><input maxLength={30} placeholder={f.online ? "Code SAVE10, 50% off" : "Free, 50% off"} value={f.valueLabel} onChange={set("valueLabel")} /></label>
        </div>
        <label><span>How long does it last?</span><select value={f.durationSec} onChange={set("durationSec")}>{(f.online ? ONLINE_DUR_OPTS : DUR_OPTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label><span>{f.online ? "Link to the offer (needed)" : "Link to the offer (best proof)"}</span><input type="url" required={f.online} placeholder="https://" value={f.sourceUrl} onChange={set("sourceUrl")} /></label>
        <div className="logoBox">
          {logo && <img src={logo} alt="Your logo, as it will look" />}
          <label className="ghost" style={{ cursor: "pointer" }}>{logo ? "Change logo" : "Add your logo (optional)"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={pickLogo} style={{ display: "none" }} /></label>
          {logo && <button type="button" className="linkBtn" onClick={() => { setLogo(""); setLogoOk(false); }}>Remove</button>}
        </div>
        {logo && <label className="check"><input type="checkbox" checked={logoOk} onChange={e => setLogoOk(e.target.checked)} required /> <span>This logo is mine, or I have permission to use it for this business. I understand it is checked before it shows.</span></label>}
        <label><span>Your email (optional, only if we need to check)</span><input type="email" maxLength={120} placeholder="you@example.com" value={f.contact} onChange={set("contact")} /></label>
        <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="website" value={f.website} onChange={set("website")} style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
        <button className="save wide" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send offer"}</button>
        {err && <div className="err" role="alert">{err}</div>}
      </form>
    </>
  );
}


export function NewsletterPage() {
  const picks = usePicks(3);
  const [email, setEmail] = useState(""), [agree, setAgree] = useState(false), [trap, setTrap] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "left">("idle");
  const [err, setErr] = useState("");
  const post = async (path: string, body: object) => {
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((d as { error?: string }).error || "Something went wrong");
  };
  const join = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setState("sending");
    try { await post("/api/newsletter", { email, consent: agree, website: trap, list: "weekly", area: "uk" }); setState("done"); }
    catch (er) { setErr(er instanceof Error ? er.message : "Something went wrong"); setState("idle"); }
  };
  const leave = async () => {
    if (!email) { setErr("Type your email in the box above, then press Remove my email"); document.getElementById("nlEmail")?.focus(); return; }
    try { await post("/api/newsletter/leave", { email }); setState("left"); } catch { setErr("Something went wrong"); }
  };
  if (state === "done") return (
    <div className="nlDone"><span className="nlTick" aria-hidden="true"><CheckCircle2 size={34} /></span><h2>Almost there</h2>
      <p>We sent a message to <b>{email}</b>. Open it and tap the confirm link, then you are on the Friday list. If you cannot see it, look in your spam or promotions folder.</p>
      <p className="nlFine">We only email about free and cheap things. We never sell your address.</p></div>);
  if (state === "left") return <div className="nlDone"><h2>Removed</h2><p>Your email address has been deleted from the list.</p></div>;
  return (
    <div className="nl">
      <PageHome tone="email" icon={Mail} eyebrow="Radar4Life · Friday list" title="Free and cheap things," accent="in your inbox."
        sub="One short email every Friday. Checked and dated."
        stats={[["1", "email a week"], ["£0", "always free"]]}>
        <button type="button" className="main" onClick={() => document.getElementById("nlEmail")?.focus()}>Join the list</button>
      </PageHome>

      <section className="nlIssue" aria-label="What the email looks like">
        <div className="nlIssueTop"><span className="nlKick">Friday list</span><span>Example layout</span></div>
        <h3 className="nlIssueH">This week near you</h3>
        {picks.list.length > 0 ? (
          <ul className="nlRows">{picks.list.map(i => (
            <li key={i.id} className="nlRow">
              <span className="nlPhoto" data-cat={cat6Of(i)} aria-hidden="true">{(() => { const I = CAT_STYLE[cat6Of(i)].Icon; return <I size={24} strokeWidth={2.1} />; })()}</span>
              <span className="nlTxt"><em>{effectiveType(i) === "free" ? "Free" : i.valueLabel || "Cheap"}</em><b>{i.title}</b><small>{i.placeName}</small></span>
            </li>))}</ul>
        ) : <p className="nlFine">Loading a sample…</p>}
        <p className="nlFine">These are real items near you today. The Friday email shows the date we checked each one.</p>
      </section>

      <section className="nlWhy" aria-label="Why join">
        <div><span><Gift size={20} aria-hidden="true" /></span><b>Free first</b><small>The best free and cheap things near you, in one list.</small></div>
        <div><span><BadgeCheck size={20} aria-hidden="true" /></span><b>Checked and dated</b><small>Every item shows when we last checked it.</small></div>
        <div><span><ShieldCheck size={20} aria-hidden="true" /></span><b>Your choice</b><small>Confirm by email. Leave with one tap, any time.</small></div>
      </section>

      <form className="nlJoin" onSubmit={join}>
        <span className="nlKick">Join the Friday list</span>
        <h3>Never miss a free thing.</h3>
        <div className="nlField">
          <input id="nlEmail" type="email" required maxLength={254} placeholder="you@example.com" aria-label="Your email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
          <button className="nlGo" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Join"}</button>
        </div>
        <label className="nlCheck"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /> <span>Yes, email me the Friday Radar4Life list. I can unsubscribe at any time.</span></label>
        <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="website" value={trap} onChange={e => setTrap(e.target.value)} style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
        {err && <div className="err" role="alert">{err}</div>}
        <ul className="nlChips"><li>Free</li><li>No spam</li><li>Confirm by email</li></ul>
      </form>
      <p className="nlFine nlLegal">We use your email only for this list and never sell it. See the <a href="/privacy">Privacy Policy</a>. Sent with beehiiv. <button type="button" className="nlLeave" onClick={leave}>Remove my email</button></p>
    </div>
  );
}

type Insights = { area: string; asOf: number; total: number; byCategory: { k: string; n: number }[]; bySource: { k: string; n: number }[]; eventsNext7Days: number };
const SRC_NAME: Record<string, string> = { osm: "OpenStreetMap", openactive: "OpenActive (Open Sessions, GoodGym, Everyone Active, Places Leisure, Better)", manual: "Checked by hand", curated: "Checked by hand", community: "Sent by neighbours and venues" };

export function InsightsPage() {
  const [d, setD] = useState<Insights | null>(null), [bad, setBad] = useState(false);
  useEffect(() => { fetch("/api/insights").then(r => r.json()).then(j => Array.isArray(j?.byCategory) && Array.isArray(j?.bySource) ? setD(j) : setBad(true)).catch(() => setBad(true)); }, []);
  if (bad) return <div className="doc"><h1>Brighton free things: snapshot</h1><p>We could not load the numbers. Please try again.</p></div>;
  if (!d) return <div className="doc"><h1>Brighton free things: snapshot</h1><p className="sub">Loading…</p></div>;
  const label = (k: string) => CAT_OPTS.find(([v]) => v === k)?.[1] ?? k;
  const when = new Date(d.asOf * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="doc">
      <h1>Brighton free things: snapshot</h1>
      <p className="sub">{d.area}. Live at {when}. Counts only, no personal data.</p>
      <div className="panel"><p style={{ margin: 0 }}><b>{d.total}</b> free or cheap places and sessions are live in this area right now, and <b>{d.eventsNext7Days}</b> more events start in the next 7 days.</p></div>
      <h3>By kind</h3>
      <ul>{d.byCategory.map(x => <li key={x.k}>{label(x.k)}: {x.n}</li>)}</ul>
      <h3>Where the information comes from</h3>
      <ul>{[...d.bySource.reduce((m, x) => { const k = SRC_NAME[x.k] ?? x.k; return m.set(k, (m.get(k) ?? 0) + x.n); }, new Map<string, number>())].sort((a, b) => b[1] - a[1]).map(([k, n]) => <li key={k}>{k}: {n}</li>)}</ul>
      <p className="sub">A free view for councils and charities, showing today's picture. Want one for your area? <a href="mailto:hello@radar4life.com?subject=Radar4Life%20for%20our%20council%20or%20charity">hello@radar4life.com</a></p>
    </div>
  );
}

const UPDATED = "5 December 2026";

export function PrivacyPage() {
  return (
    <Doc plain icon={Lock} title="Privacy Policy" lede={<>What we collect, why we collect it and what you can ask us to do.</>} updated="24 December 2026">
      <h3>Who we are</h3>
      <p>Radar4Life ("we") runs radar4life.com. Contact: hello@radar4life.com. For UK GDPR purposes we are the data controller.</p>
      <h3>What we collect</h3>
      <ul>
        <li><b>Your location.</b> Only if you press the location button, or type a postcode. It is used to show offers near you. Your exact position stays in your browser and is sent to our server only as search numbers for that request. We do not store it.</li>
        <li><b>Saved offers and settings.</b> Stored on your own device (local storage): saved offers, search distance, and a random device code used to stop repeat reports.</li>
        <li><b>Your account (only if you sign in with Google).</b> Your name, email address and profile photo from Google, a Google account ID, your saved offers, your "worked / did not work" votes, your points and the offers you have sent. Google never gives us your password. We set one essential sign-in cookie (HttpOnly, 30 days) to keep you signed in. You can delete your account and all of this from your profile page at any time.</li>
        <li><b>Reports and confirmations.</b> When you press "Not valid?" or "Still valid?", we store the offer number and your random device code.</li>
        <li><b>Likes and comments in the Feed.</b> A like is stored as the offer number and your random device code. A comment is stored with the words you write, the nickname if you give one, the time and the same code. A person on our team reads each comment before it shows. To have one removed, email hello@radar4life.com.</li>
        <li><b>Searches that found nothing.</b> If a search finds no offers, we add one to a daily total for those words, so we know what to look for next. Words that look personal (emails, long numbers, links) are dropped. No internet address or device code is stored with these totals. They are deleted after 60 days.</li>
        <li><b>Weekly email list (only if you join).</b> Your email address, the date you joined, a shortened one-way code made from your internet address (to stop spam sign-ups), and a note of what you agreed to. We use it only to send the weekly list. We send the list through beehiiv, our email service, which keeps your email address for us and sends you a message to confirm it. You can delete your email from the <a href="/newsletter">list page</a> at any time.</li>
        <li><b>Visit counts.</b> We add one to a daily total for the page you opened, and one for each outbound offer link you open. No cookie, internet address or device code is stored with these totals. If you arrive from one of our posters, boxes or posts, we also add one to a total for that poster or town. The box we offer to other websites sets no cookie.</li>
        <li><b>Questions through an AI assistant.</b> An assistant such as ChatGPT or Claude can ask Radar4Life for offers. We answer and add one to a daily total. We do not store the question, the place or any internet address. If a place is named, we look it up with postcodes.io, a UK postcode service. The company behind the assistant has its own privacy policy for what you type there.</li>
        <li><b>£0 Saturday.</b> If you press “I’m in”, we add one to a total for the day. Your own browser remembers that you pressed. We store nothing else about it.</li>
        <li><b>Offers you send us.</b> The details you type, your optional email, a random device code, and a shortened one-way code made from your internet address. We use these only to check the offer and stop spam. Rejected and approved submissions are deleted after 30 days.</li>
      </ul>
      <h3>What we do not do</h3>
      <p>We do not use advertising cookies, sell your data, or build profiles of you. We do not use tracking cookies. If we ever add affiliate tracking on our own pages, we will ask for your choice first and keep it off until you say yes. The only cookie we set is the sign-in cookie, and only if you sign in. Our hosting provider, Cloudflare, processes requests to deliver the site and keep it secure.</p>
      <h3>Why we may use it (legal basis)</h3>
      <p>Location and optional email: your consent. Reports and spam checks: our legitimate interest in keeping offers accurate and the service free of abuse. Your account: it is needed to give you the account features you asked for (contract).</p>
      <h3>Your rights</h3>
      <p>You can ask us to access, correct or delete data about you, object to its use, or withdraw consent at any time by emailing hello@radar4life.com. You can clear data held on your device by clearing this site's storage in your browser. You can also complain to the Information Commissioner's Office (ico.org.uk).</p>
      <h3>Links to shops</h3>
      <p>When you open an online offer you leave Radar4Life. The shop, and the affiliate network if the link is marked as one, may set their own cookies and have their own privacy policies. We do not control them.</p>
      <h3>Changes</h3>
      <p>If we change this policy we will update the date above.</p>
    </Doc>
  );
}

export function TermsPage() {
  return (
    <Doc plain icon={ScrollText} title="Terms of Use" lede={<>The plain rules for using Radar4Life.</>} updated={UPDATED}>
      <h3>What Radar4Life is</h3>
      <p>Radar4Life is a free guide to offers near you. We gather offers from public sources and from people who send them to us. We are not the seller of any offer.</p>
      <h3>Offers can change</h3>
      <p>Offers may end early, run out, or be wrong. Always check with the venue before you travel or buy. Prices and conditions are set by the venue. Fuel prices must be checked at the forecourt. We cannot promise any offer will be available.</p>
      <h3>Offers you send us</h3>
      <p>Only send offers that are real and that you are allowed to share. Do not send misleading, unlawful or abusive content, or someone else's personal details. We may edit, refuse or remove any offer. By sending it you allow us to show it on Radar4Life.</p>
      <h3>Using the site</h3>
      <p>Do not scrape the site at scale, overload it, or try to break into it. We may block access to protect the service.</p>
      <h3>Accounts and community</h3>
      <p>You must be 13 or over to create an account. Do not post offers that are false, misleading or illegal, and do not vote dishonestly or use more than one account to game votes. Points have no cash value. We may remove offers, points or accounts that abuse the service. You can delete your account at any time from your profile page.</p>
      <h3>Affiliate links</h3>
      <p>Some online offers use affiliate links (through an affiliate network). If you buy after clicking one, the shop may pay us a commission. It never changes the price you pay, and it does not decide which offers we show. These offers are marked "Affiliate link" in the app.</p>
      <h3>Third-party data</h3>
      <p>Some offers come from third-party sources such as Ticketmaster. Their names and links belong to their owners, and details come from them.</p>
      <h3>Liability</h3>
      <p>Nothing here limits rights you have by law. Otherwise, the service is provided as is, and we are not responsible for losses from relying on an offer, to the extent the law allows.</p>
      <h3>Contact</h3>
      <p>hello@radar4life.com</p>
    </Doc>
  );
}

export function VenuesPage() {
  return (
    <Doc icon={Store} title="Got a free or cheap offer? Get found." lede={<>Radar4Life puts your offer in front of people nearby, right when it matters. It is free to list.</>}>
      <Sec icon={Gift} tone="mint" title="What you get">
      <ul>
        <li>Your offer shows on a live radar and map for people within walking distance.</li>
        <li>Your name, address and link are shown on every listing.</li>
        <li>People can turn on alerts, so they hear about new offers near them.</li>
      </ul>
      </Sec>
      <Sec icon={Sparkles} tone="sky" title="How to list">
      <ul>
        <li>Fill in the short form: what the offer is, where, and how long it lasts.</li>
        <li>Add a link to your website or social post if you can. Offers with proof go live fastest.</li>
        <li>We check every offer, usually within a day, then it appears.</li>
      </ul>
      </Sec>
      <Sec icon={ShieldCheck} tone="amber" title="Good to know">
      <p>Only list offers you really honour. People can mark an offer "Not valid?", and offers reported by several people leave the radar automatically.</p>
      <button className="save wide" style={{ marginTop: 14 }} onClick={() => navigate("/submit")}>Add your offer</button>
      </Sec>
      <Sec icon={BadgeCheck} tone="violet" title="Featured listing (founding venues)">
      <p>We are opening a paid Featured listing for venues across the UK: a larger card with your photo, opening hours and link. It is always marked "Sponsored", and it never changes the order of offers or hides anyone else. Founding venues get the first months at a reduced price. No payment is taken on this site: we agree the price with you by email first.</p>
      <a className="save wide" style={{ marginTop: 8, textAlign: "center", display: "block" }} href="mailto:hello@radar4life.com?subject=Featured%20listing%20on%20Radar4Life&body=Venue%20name%3A%0AAddress%3A%0AWebsite%20or%20social%20link%3A%0AYour%20name%3A">Join the founding venues list</a>
      </Sec>
      <Sec icon={Building2} tone="mint" title="Claim your shop">
      <p>Own or run a shop, cafe or venue? Email us from your business address and we will mark your listings as verified, so they go live straight away and show a verified badge.</p>
      <a className="save wide" style={{ marginTop: 8, textAlign: "center", display: "block" }} href="mailto:hello@radar4life.com?subject=Claim%20my%20shop%20on%20Radar4Life&body=Shop%20name%3A%0AAddress%3A%0AWebsite%20or%20social%20link%3A%0AYour%20name%3A">Claim your shop</a>
      <p className="sub" style={{ marginTop: 10 }}>Questions? hello@radar4life.com</p>
      </Sec>
    </Doc>
  );
}

export function AboutPage() {
  return (
    <Doc icon={Radar} title="About Radar4Life" lede={<>A live radar of free and cheap things across the UK. What is on near you, when it ends, and where we found it.</>} facts={["Source on every offer","Removed when it ends","No account needed"]}>
      <Sec icon={Radar} tone="mint" title="What it is">
      <p>Radar4Life is a live radar of free and cheap things across the UK: free events and community sessions, coupons, deals and clearance. You see what is on near you, when it ends, and where the information came from.</p>
      </Sec>
      <Sec icon={Gift} tone="amber" title="Why we built it">
      <p>Good offers are scattered across shop windows, social posts, council pages and apps, and many have ended by the time you find them. We bring them into one place and remove them when they end.</p>
      </Sec>
      <Sec icon={ShieldCheck} tone="mint" title="How we keep it honest">
      <ul>
        <li>Every offer shows its source and when it was last checked.</li>
        <li>You can mark an offer "Not valid?". Offers reported by several people leave the radar automatically.</li>
        <li>Paid or affiliate offers are always labelled. See <button className="linkBtn" onClick={() => navigate("/how-we-are-paid")}>how we are paid</button>.</li>
      </ul>
      </Sec>
      <Sec icon={Database} tone="sky" title="Where the data comes from">
      <p>Free sessions come from open data published under a Creative Commons licence by Open Sessions (London Sport), GoodGym, Everyone Active, Places Leisure, Better and the UK leisure operators listed below (CC BY 4.0). Free places, walks and dog friendly spots come from OpenStreetMap, public toilets from the Toilet Map, and food banks from Give Food. Other offers we add ourselves or get from people who send them in. Credits are at the bottom of every page.</p>
      <p className="nlFine">Session publishers: {OA_LEGEND.map((o, n) => <span key={o.sub}>{n ? ", " : ""}<a href={legendPage(o.sub)} target="_blank" rel="noopener noreferrer">{o.name}</a></span>)}.</p>
      </Sec>
      <Sec icon={Mail} tone="violet" title="Get in touch">
      <p><button className="linkBtn" onClick={() => navigate("/contact")}>Contact us</button> to list a venue, report a problem or ask a question.</p>
      </Sec>
    </Doc>
  );
}

export function RightsPage() {
  const [g, setG] = useState("All");
  const [city, setCity] = useState("");
  const total = RIGHTS.reduce((n, x) => n + x.items.length, 0);
  const groups = RIGHTS.filter(x => g === "All" || x.group === g);
  return (
    <div className="rights">
      <section className="rHero">
        <div className="hGridBg" aria-hidden="true" />
        <span className="rKick">Official UK schemes</span>
        <b className="rBig">{total}</b>
        <h1>Free help you may be owed</h1>
        <p>Links go straight to the official pages. Rules differ across England, Scotland, Wales and Northern Ireland, so check the page. We earn nothing from these links.</p>
      </section>
      <section className="rCrisis" aria-labelledby="crisisH">
        <h3 id="crisisH">Need help today?</h3>
        <p>Pick your city. These links go to food banks, Citizens Advice and your council. Cities in England run a Crisis and Resilience Fund. In Scotland and Wales the schemes have other names.</p>
        <label className="rCrisisSel">City
          <select value={city} onChange={e => setCity(e.target.value)}>
            <option value="">Choose a city</option>
            {CRISIS.map(c => <option key={c.city} value={c.city}>{c.city}</option>)}
          </select>
        </label>
        {(city ? [...(CRISIS.find(c => c.city === city)?.links ?? []), ...NATIONAL] : NATIONAL).map(l => (
          <a key={l.url} className="rCrisisLink" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}<span aria-hidden="true">↗</span></a>
        ))}
        <p className="fine">If you are in danger, call 999. Opening hours and rules change, so check each page.</p>
      </section>
      <button type="button" className="rTariff" onClick={() => navigate("/social-tariffs")}>Compare cheaper broadband and mobile plans for people on benefits</button>
      <div className="chips rChips" role="group" aria-label="Kind of help">
        {["All", ...RIGHTS.map(x => x.group)].map(x => <button key={x} type="button" className={"pill" + (g === x ? " on" : "")} aria-pressed={g === x} onClick={() => setG(x)}>{x}</button>)}
      </div>
      {groups.map(x => (
        <section key={x.group} className="rGroup">
          <h3>{x.group}<small>{x.items.length}</small></h3>
          {x.items.map((r, k) => (
            <a key={r.url} className={"rCard " + r.kind} style={{ ["--n" as string]: k }} href={r.url} target="_blank" rel="noopener noreferrer">
              <span className="rKind">{r.kind === "free" ? "Free" : "Discount or help"}</span>
              <b>{r.title}</b>
              <span className="rBlurb">{r.blurb}</span>
              <span className="rGo" aria-hidden="true">↗</span>
            </a>
          ))}
        </section>
      ))}
    </div>
  );
}

export function HowPaidPage() {
  return (
    <Doc icon={HandCoins} title="How Radar4Life is paid" lede={<>Radar4Life is free to use. There are no ads from ad networks and we do not sell your data. Here is how we earn money, so you can judge our recommendations for yourself.</>} updated={UPDATED}>
      <Sec icon={Handshake} tone="sky" title="Affiliate links">
      <p>Some online offers link to a shop through an affiliate network. If you buy after clicking, the shop may pay us a commission. It never changes the price you pay. These offers are marked "Ad" and say "affiliate link" on the card.</p>
      <p>Radar4Life itself runs no affiliate tracking on its pages. Once you click an offer, the shop or its network may set its own cookie on their site. If we ever add affiliate tracking on our own pages, it will stay off until you choose to allow it, and you can say no and still use every offer.</p>
      </Sec>
      <Sec icon={BadgeCheck} tone="amber" title="Sponsored listings">
      <p>A shop or venue may pay to have an offer promoted, for example a larger card with a photo and opening hours. Sponsored offers are always marked "Sponsored" and are sorted in the same order as every other offer.</p>
      </Sec>
      <Sec icon={ShieldCheck} tone="mint" title="What money does not do">
      <ul>
        <li>It does not decide the order. Offers are sorted by distance and by when they end.</li>
        <li>It does not remove reports. If an offer is not valid, anyone can say so.</li>
        <li>Free community offers and open data are never hidden to make room for paid ones.</li>
      </ul>
      </Sec>
      <Sec icon={MessageCircle} tone="violet" title="Questions">
      <p>Ask us at hello@radar4life.com.</p>
      </Sec>
    </Doc>
  );
}

export function ContactPage() {
  return (
    <>
      <PageHome tone="contact" icon={Mail} eyebrow="Radar4Life · Contact" title="Talk to us." accent="We read it all."
        sub="Wrong or missing? Tell us.">
        <a className="main" href="mailto:hello@radar4life.com">Email us</a>
        <button type="button" onClick={() => navigate("/submit")}>Add an offer</button>
      </PageHome>
      <Tiles wide tiles={[
        { href: "mailto:hello@radar4life.com", photo: PIC.email2, name: "Email us", line: "hello@radar4life.com" },
        { to: "/submit", photo: PIC.venue, name: "List your place", line: "It's free" },
        { to: "/venues", photo: PIC.submit, name: "For venues", line: "Shops and local places" },
        { href: "mailto:hello@radar4life.com?subject=Wrong%20offer", photo: PIC.wrong, name: "Something is wrong", line: "Or tap \"Not valid?\" on the offer" },
        { to: "/privacy", photo: PIC.broadband, name: "Your data", line: "See, fix or delete it" },
      ]} />
      <h3 className="phHead">Follow us</h3>
      <p className="follow">{SOCIAL.map(([name, url]) => <a key={name} href={url} target="_blank" rel="me noopener noreferrer">{name}</a>)}</p>
    </>
  );
}
