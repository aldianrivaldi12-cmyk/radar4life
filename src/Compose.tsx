import { Say } from "./Say";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, CheckCircle2, Link2, MapPin, PoundSterling, Send, Tag, UserRound } from "lucide-react";
import { CAT6_LIST, type Cat6 } from "./categories";
import "./compose.css";

/** Post an offer (rebuilt 25 December 2026, owner: "like posting on social media, not a stiff registration leaflet").
 *  You write, you tap what belongs to it, and you see the post as people will see it. The rules and what is sent to /api/business/posts are the same as before; every post is still read by a person first. */
type PriceType = "free" | "fixed" | "discount" | "from";
type Part = "price" | "when" | "where" | "kind" | "link" | "you";
const SPEND_RE = /\b(spend|minimum|min\.?\s*£|£\s*\d+|purchase|buy\s|when you buy|adult main|full[- ]price|with an? order|with any order|per adult|booking fee|delivery fee)\b/i;
const BANNED_RE = /\b(gambl(e|ing)|casino|betting|bookmaker|slots|payday loan|credit card|bnpl|klarna|crypto|bitcoin|nft|forex|mlm|pyramid scheme|escort|adult entertainment|onlyfans)\b/i;
const ALCOHOL_RE = /\b(beer|lager|ale|ipa|cider|wine|prosecco|champagne|cocktail|gin|vodka|whisky|whiskey|rum|tequila|shots?|pint|bottomless brunch|booze|spirits?)\b/i;
const IDEAS: { label: string; cat: Cat6; type: PriceType; title: string; cond: string; fam?: boolean }[] = [
  { label: "Free sample", cat: "food", type: "free", title: "Free sample for new customers", cond: "One per person while stocks last. No purchase needed." },
  { label: "Kids eat free", cat: "food", type: "free", title: "Kids eat free with an adult", cond: "One child per adult, see our website for days and times.", fam: true },
  { label: "Free entry", cat: "tickets", type: "free", title: "Free entry this month", cond: "Free entry, no booking fee. Check our website for times." },
  { label: "Money off", cat: "shops", type: "discount", title: "Special offer this month", cond: "While stocks last. See our website for details." },
];
const iso = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const day = (s: string) => { const t = Date.parse(s + "T12:00:00Z"); return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : ""; };
const pounds = (v: string) => { const n = Number(v); return n > 0 ? `£${n % 1 ? n.toFixed(2) : n}` : ""; };
const host = (u: string) => u.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/.*$/, "");

export function BusinessPostPage() {
  const [shop, setShop] = useState(""), [email, setEmail] = useState(""), [cat, setCat] = useState<Cat6 | "">(""), [fam, setFam] = useState(false), [title, setTitle] = useState(""), [note, setNote] = useState("");
  const [type, setType] = useState<PriceType | "">(""), [price, setPrice] = useState(""), [was, setWas] = useState(""), [spend, setSpend] = useState(false);
  const [from, setFrom] = useState(() => iso(0)), [to, setTo] = useState(() => iso(14)), [online, setOnline] = useState(false), [pc, setPc] = useState(""), [url, setUrl] = useState("");
  const [open, setOpen] = useState<Part | "">(""), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState<{ id: number; sla: string } | null>(null);
  const words = useRef<HTMLTextAreaElement>(null), more = useRef<HTMLTextAreaElement>(null), name = useRef<HTMLInputElement>(null), pane = useRef<HTMLDivElement>(null);
  // The writing box grows with what is written.
  useEffect(() => { for (const e of [words.current, more.current]) if (e) { e.style.height = "auto"; e.style.height = `${e.scrollHeight}px`; } }, [title, note]);
  const link = /^https?:\/\//i.test(url.trim()) || !url.trim() ? url.trim() : `https://${url.trim()}`;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
  const ok = {
    shop: shop.trim().length >= 2, title: title.trim().length >= 5, note: note.trim().length >= 10,
    price: !!type && (type === "free" || (Number(price) > 0 && (type !== "discount" || Number(was) > Number(price)))),
    when: days >= 0 && days <= 30, where: online || pc.trim().length >= 5, kind: !!cat, link: /^https:\/\/.+\..+/.test(link), you: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
  };
  const stop = BANNED_RE.test(`${title} ${note} ${shop}`) ? "We cannot take gambling, credit, crypto or adult offers." : ALCOHOL_RE.test(title) ? "An offer cannot open with alcohol. Put something else first." : "";
  const spends = spend || SPEND_RE.test(`${title} ${note}`), sticker = !ok.price ? "" : type === "free" ? (spends ? "Free with a spend" : "Free") : type === "from" ? `From ${pounds(price)}` : pounds(price);
  // What is still missing, in the order a person would say it. The button is never dead: it takes you there.
  const next = useMemo(() => (!ok.title ? ["Write your offer first", "title"] : !ok.note ? ["Add a line people should know", "note"] : !ok.shop ? ["Add your business name", "shop"] : !ok.price ? ["Add the price", "price"] : !ok.when ? ["Check the dates", "when"] : !ok.where ? ["Say where it is", "where"] : !ok.kind ? ["Pick a topic", "kind"] : !ok.link ? ["Add your website", "link"] : !ok.you ? ["Add your email", "you"] : null), [ok.title, ok.note, ok.shop, ok.price, ok.when, ok.where, ok.kind, ok.link, ok.you]);
  const go = (to: string) => { if (to === "title") words.current?.focus(); else if (to === "note") more.current?.focus(); else if (to === "shop") name.current?.focus(); else { setOpen(to as Part); requestAnimationFrame(() => pane.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })); } };
  const left = [ok.title, ok.note, ok.shop, ok.price, ok.when, ok.where, ok.kind, ok.link, ok.you].filter(x => !x).length;

  const post = async () => {
    setTried(true); setErr("");
    if (next) return go(next[1]);
    if (stop) return;
    setBusy(true);
    try {
      const r = await fetch("/api/business/posts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ businessName: shop, email, category: cat, familyTag: fam, title, priceType: type, pricePounds: type === "free" ? 0 : Number(price || 0), originalPricePounds: type === "discount" ? Number(was || 0) : null, spendRequired: spend, conditions: note, startDate: from, endDate: to, isOnline: online, postcode: pc, url: link }) });
      const d = (await r.json()) as { id?: number; sla?: string; error?: string };
      if (!r.ok) throw new Error(d.error || "It did not send. Please try again.");
      setDone({ id: d.id ?? 0, sla: d.sla ?? "Read within 1 working day." }); setOpen(""); scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) { setErr(e instanceof Error ? e.message : "It did not send. Please try again."); }
    finally { setBusy(false); }
  };
  const initials = shop.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  const Avatar = <span className="cmFace" aria-hidden="true">{initials || <UserRound size={20} />}</span>;
  const chip = (id: Part, icon: ReactNode, label: string, value: string) => (
    <button type="button" className={"cmChip" + (open === id ? " on" : "") + (ok[id] && value ? " set" : "") + (tried && !ok[id] ? " need" : "")} aria-expanded={open === id} aria-controls="cmPane" onClick={() => setOpen(o => (o === id ? "" : id))}>{ok[id] && value ? <Check size={17} aria-hidden="true" /> : icon}<span>{ok[id] && value ? value : label}</span></button>
  );
  const Post = (
    <article className="cmPost" aria-label="Your post">
      <header>{Avatar}<span><b>{shop.trim() || "Your business"}</b><small>Posted by the business{ok.where ? ` · ${online ? "Online" : pc.trim().toUpperCase()}` : ""}</small></span></header>
      <p className={"cmWords" + (title.trim() ? "" : " pale")}>{title.trim() || "Your offer, in your own words"}</p>
      {note.trim() && <p className="cmNote">{note.trim()}</p>}
      <footer>{sticker ? <strong>{sticker}{type === "discount" && Number(was) > 0 && <s>{pounds(was)}</s>}</strong> : <strong className="pale">Price</strong>}<span>{ok.when ? `Until ${day(to)}` : ""}{ok.link ? ` · ${host(link)}` : ""}</span></footer>
    </article>
  );

  if (done) return (
    <div className="cmWrap cmDone" role="status">
      <h1><Say>It is with us</Say></h1>
      <p><CheckCircle2 size={20} aria-hidden="true" />A person reads it within 1 working day. If it is right, it goes live.</p>
      {Post}
      <button type="button" className="cmSend" onClick={() => { setDone(null); setTried(false); setTitle(""); setNote(""); setType(""); setPrice(""); setWas(""); }}>Write another</button>
    </div>
  );
  return (
    <div className="cmWrap">
      <div className="cmTop"><h1><Say>New post</Say></h1><small>Free to post. People near you see it.</small></div>
      <form className="cmBox" noValidate onSubmit={e => { e.preventDefault(); void post(); }}>
        <div className="cmWho">{Avatar}<input ref={name} aria-label="Business name" placeholder="Your business name" maxLength={80} autoComplete="organization" value={shop} onChange={e => setShop(e.target.value)} /></div>
        <textarea ref={words} className="cmType" aria-label="Your offer" rows={2} maxLength={100} placeholder="What are you offering?" value={title} onChange={e => setTitle(e.target.value.replace(/\n/g, " "))} />
        <textarea ref={more} className="cmMore" aria-label="Good to know" rows={1} maxLength={200} placeholder="Good to know: who, when, how many…" value={note} onChange={e => setNote(e.target.value)} />
        {!title && !note && <div className="cmIdeas" role="group" aria-label="Start with an idea">{IDEAS.map(q => <button key={q.label} type="button" onClick={() => { setTitle(q.title); setNote(q.cond); setCat(q.cat); setType(q.type); setFam(!!q.fam); words.current?.focus(); }}>{q.label}</button>)}</div>}
        {stop && <p className="cmStop" role="alert">{stop}</p>}
        <div className="cmChips" role="group" aria-label="Add to your post">
          {chip("price", <PoundSterling size={17} aria-hidden="true" />, "Price", sticker)}
          {chip("when", <CalendarDays size={17} aria-hidden="true" />, "Dates", `Until ${day(to)}`)}
          {chip("where", <MapPin size={17} aria-hidden="true" />, "Place", online ? "Online" : pc.trim().toUpperCase())}
          {chip("kind", <Tag size={17} aria-hidden="true" />, "Topic", CAT6_LIST.find(c => c.id === cat)?.label ?? "")}
          {chip("link", <Link2 size={17} aria-hidden="true" />, "Website", host(link))}
          {chip("you", <UserRound size={17} aria-hidden="true" />, "Email", "Email added")}
        </div>
        <div id="cmPane" ref={pane}>{open && <div className="cmPane" key={open}>
          {open === "price" && <>
            <div className="cmPick" role="group" aria-label="What does it cost?">{([["free", "Free"], ["fixed", "One price"], ["discount", "Money off"], ["from", "From"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)}>{l}</button>)}</div>
            {type && type !== "free" && <div className="cmTwo"><label>Price now<span><i>£</i><input inputMode="decimal" placeholder="3.99" value={price} onChange={e => setPrice(e.target.value.replace(/[^\d.]/g, ""))} /></span></label>{type === "discount" && <label>Price before<span><i>£</i><input inputMode="decimal" placeholder="12" value={was} onChange={e => setWas(e.target.value.replace(/[^\d.]/g, ""))} /></span></label>}</div>}
            {type === "discount" && Number(was) > 0 && Number(was) <= Number(price) && <p>The price before must be higher than the price now.</p>}
            <label className="cmTick"><input type="checkbox" checked={spend} onChange={e => setSpend(e.target.checked)} />People must buy something first</label>
            {type === "free" && spends && <p>Then we show it as “Free with a spend”, not as Free.</p>}
          </>}
          {open === "when" && <><div className="cmTwo"><label>First day<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label>Last day<input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label></div><p>{days < 0 ? "The last day comes before the first." : days > 30 ? "A post can run for up to 30 days." : "It leaves by itself after the last day."}</p></>}
          {open === "where" && <><div className="cmPick" role="group" aria-label="Where?"><button type="button" aria-pressed={!online} onClick={() => setOnline(false)}>At a place</button><button type="button" aria-pressed={online} onClick={() => setOnline(true)}>Online</button></div>{!online && <label>Postcode<input placeholder="BN1 1GE" autoComplete="postal-code" autoCapitalize="characters" value={pc} onChange={e => setPc(e.target.value)} /></label>}</>}
          {open === "kind" && <><div className="cmPick" role="group" aria-label="Topic">{CAT6_LIST.map(c => <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>)}</div><label className="cmTick"><input type="checkbox" checked={fam} onChange={e => setFam(e.target.checked)} />Good for children</label></>}
          {open === "link" && <><label>Your own website<input type="url" inputMode="url" autoCapitalize="none" placeholder="yourbusiness.co.uk" value={url} onChange={e => setUrl(e.target.value)} /></label><p>No short links or affiliate links.</p></>}
          {open === "you" && <><label>Business email<input type="email" autoComplete="email" autoCapitalize="none" placeholder="hello@yourbusiness.co.uk" value={email} onChange={e => setEmail(e.target.value)} /></label><p>Never shown. We only use it about this post.</p></>}
        </div>}</div>
        {err && <p className="cmStop" role="alert">{err}</p>}
        <div className="cmBar"><small>{next ? next[0] : "Ready. A person reads it first."}</small><button type="submit" className={"cmSend" + (left ? " soon" : "")} disabled={busy}>{busy ? "Sending…" : "Post"}<Send size={17} aria-hidden="true" /></button></div>
      </form>
      <section className="cmSee" aria-label="How people see it"><h2><Say>How people see it</Say></h2>{Post}</section>
    </div>
  );
}
