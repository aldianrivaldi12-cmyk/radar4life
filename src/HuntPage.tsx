import { Say } from "./Say";
import { type CSSProperties, type PointerEvent as PE, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ExternalLink, Plus, Send, Undo2, X } from "lucide-react";
import { type Item, cachedOnline, fetchOnline, formatCheckedDate, navigate, shareLink, trackOut, useNow, useSaved } from "./lib";
import { TagText } from "./PriceTile";
import { Row } from "./Row";
import { Slip } from "./Slip";
import { slipKind } from "./ways";
import { bump } from "./smart";
import { codeOf, endWords, face, what } from "./steals";
import { Go } from "./Go";
import { ShopMark } from "./ShopRow";
import { ROUND, WHO, type Who, bagLink, isInShop, leftOver, readBag, readShops, round, shopList, shopOf } from "./hunt";
import "./hunt.css";

const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: it lasts as long as the page */ } };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
type Past = { id: number; kept: boolean };
// Back from an offer's own page: the same round, the same place in it.
let hold: { list: Item[]; at: number; past: Past[]; key: string } | null = null;

const Icon = ({ domain, name }: { domain: string | null | undefined; name: string }) => { const [bad, setBad] = useState(false); return domain && !bad ? <img src={`/api/brand/${domain}`} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} /> : <i aria-hidden="true">{name.replace(/^The /, "")[0]}</i>; };

/** One offer as a big label on a peg. The finger swings it round the hole. */
function Label({ item: i, now }: { item: Item; now: number }) {
  const [bad, setBad] = useState(false), f = face(i), code = codeOf(i), pic = !bad && f.look !== "food" && i.ogImageUrl, end = endWords(i, now);
  return <article className={`hnTag k-${slipKind(i)}${pic ? " pic" : ""}`}>
    <span className="hnShop"><Icon domain={i.brandDomain} name={shopOf(i)} />{shopOf(i)}{(i.sponsored || i.affiliate) && <em>Ad</em>}</span>
    {pic && <img className="hnPic" src={pic} alt="" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBad(true)} />}
    <span className="hnFig"><TagText t={f.tag} />{f.was && <s>{f.was}</s>}</span>
    <h2>{what(i)}</h2>
    {code && <span className="hnCode">Code {code}</span>}
    <small>{end ?? formatCheckedDate(i.checkedAt)}{isInShop(i) ? ", in the shop" : ""}</small>
  </article>;
}

export function HuntPage() {
  const now = useNow(), saved = useSaved(), [all, setAll] = useState<Item[] | null>(cachedOnline), [err, setErr] = useState(false);
  const load = useCallback(() => { setErr(false); fetchOnline().then(setAll).catch(() => setErr(true)); }, []); useEffect(load, [load]);
  const [who, setWho] = useState<Who[]>(() => read<Who[]>("r4l_hunt_for", []).filter(w => WHO.some(x => x.id === w))), [big, setBig] = useState(() => read<boolean>("r4l_hunt_big", false) === true), [shops, setShops] = useState(readShops);
  const gift = useMemo(() => readBag(window.location.search), []);
  const key = `${who.join()}|${big}|${shops.join()}`;
  const [run, setRun] = useState(() => (hold && hold.key === key ? hold : null)), [note, setNote] = useState(""), [more, setMore] = useState(false);
  const seenOf = () => read<[number, number][]>("r4l_hunt_seen", []).filter(x => Array.isArray(x) && x[1] > now - 7 * 86400);
  const deal = useCallback((fresh: string) => { if (!all) return; const list = round(all, { who, big, shops, seen: seenOf().map(x => x[0]), now }); const r = { list, at: 0, past: [], key: fresh }; hold = r; setRun(r); setNote(""); }, [all, who, big, shops, now]); // eslint-disable-line react-hooks/exhaustive-deps
  // A new choice deals a new round; the clock never does.
  useEffect(() => { if (all && !gift.length && run?.key !== key) deal(key); }, [all, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useRef<HTMLDivElement>(null), bag = useRef<HTMLSpanElement>(null), busy = useRef(false), drag = useRef<{ x: number; y: number; id: number; dx: number; t: number } | null>(null);
  const cur = run?.list[run.at], next = run?.list.slice(run.at + 1, run.at + 3) ?? [], inBag = run?.past.filter(p => p.kept).map(p => p.id) ?? [], over = !!run && run.at >= run.list.length;
  const hang = () => box.current?.querySelector<HTMLElement>(".hnNow") ?? null;

  const answer = useCallback((yes: boolean) => {
    if (!cur || !run || busy.current) return; const e = hang(), i = cur; busy.current = true;
    const done = () => {
      busy.current = false; if (yes && !saved.ids.includes(i.id)) { saved.toggle(i.id); bump(i.category); }
      keep("r4l_hunt_seen", [...seenOf().filter(x => x[0] !== i.id), [i.id, now]].slice(-400));
      const r = { ...run, at: run.at + 1, past: [...run.past, { id: i.id, kept: yes }] }; hold = r; setRun(r);
      if (yes) try { bag.current?.animate([{ scale: "1" }, { scale: "1.3 .8" }, { scale: ".94 1.1" }, { scale: "1" }], { duration: 420 }); } catch { /* old browser */ }
    };
    if (!e || calm() || !e.animate) return done();
    const from = getComputedStyle(e).transform, b = bag.current?.getBoundingClientRect(), r = e.getBoundingClientRect();
    const to = yes && b ? `translate(${b.left + b.width / 2 - r.left - r.width / 2}px,${b.top - r.top - r.height / 2 + 20}px) rotate(12deg) scale(.1)` : "translate(-130vw,40px) rotate(-38deg)";
    e.animate([{ transform: from === "none" ? "none" : from }, { transform: to }], { duration: yes ? 380 : 300, easing: yes ? "cubic-bezier(.5,0,.7,.5)" : "cubic-bezier(.4,0,.9,.6)", fill: "forwards" }).finished.then(done, done);
  }, [cur, run, saved, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = () => { if (!run?.past.length || busy.current) return; const p = run.past[run.past.length - 1]; if (p.kept && saved.ids.includes(p.id)) saved.toggle(p.id); const r = { ...run, at: run.at - 1, past: run.past.slice(0, -1) }; hold = r; setRun(r); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.target as Element).closest?.("input,select,textarea,[role=dialog]")) return; if (e.key === "ArrowRight") { e.preventDefault(); answer(true); } else if (e.key === "ArrowLeft") { e.preventDefault(); answer(false); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [answer]);

  // The finger: sideways swings the label, up and down still moves the page.
  const down = (e: PE) => { if (busy.current || (e.target as Element).closest("a,button")) return; drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, t: e.timeStamp }; };
  const move = (e: PE) => { const d = drag.current, h = hang(); if (!d || d.id !== e.pointerId || !h) return; d.dx = e.clientX - d.x; if (Math.abs(d.dx) > 6) { try { box.current?.setPointerCapture(e.pointerId); } catch { /* gone */ } } h.style.transition = "none"; h.style.transform = `translateX(${d.dx * 0.55}px) rotate(${d.dx * -0.05}deg)`; h.style.setProperty("--yes", String(Math.max(0, Math.min(1, d.dx / 90)))); h.style.setProperty("--no", String(Math.max(0, Math.min(1, -d.dx / 90)))); };
  const up = (e: PE) => { const d = drag.current, h = hang(); drag.current = null; if (!d || !h) return; const fast = Math.abs(d.dx) / Math.max(1, e.timeStamp - d.t) > 0.55 && Math.abs(d.dx) > 34; if (e.type !== "pointercancel" && (Math.abs(d.dx) > 92 || fast)) return answer(d.dx > 0); h.style.transition = ""; h.style.transform = ""; h.style.setProperty("--yes", "0"); h.style.setProperty("--no", "0"); };

  const pick = (w: Who) => { const v = who.includes(w) ? who.filter(x => x !== w) : [...who, w]; setWho(v); keep("r4l_hunt_for", v); };
  const love = (s: string) => { const v = shops.includes(s) ? shops.filter(x => x !== s) : [...shops, s]; setShops(v); keep("r4l_shops", v); };
  const send = async (ids: number[]) => { const r = await shareLink({ title: "My bag of offers", text: ids.length === 1 ? "I found this on Radar4Life:" : `I found ${ids.length} offers on Radar4Life:`, url: `${location.origin}${bagLink(ids)}` }); setNote(r === "copied" ? "Link copied. Paste it in any chat." : r === "failed" ? "That did not work. Try again." : ""); };
  const names = useMemo(() => (all ? shopList(all, now) : []), [all]); // eslint-disable-line react-hooks/exhaustive-deps
  const line = (i: Item) => <Slip key={i.id} item={i} now={now} saved={saved.ids.includes(i.id)} onSave={() => saved.toggle(i.id)} />;
  const still = over && all ? leftOver(all, { who, big, shops, seen: seenOf().map(x => x[0]), now }) : 0;

  if (gift.length) {
    const found = gift.map(id => all?.find(i => i.id === id && i.endAt > now)).filter((i): i is Item => !!i), gone = gift.length - found.length;
    return <section className="hn hnGift"><header><h1><Say>A bag for you</Say></h1><p>{all === null ? (err ? "" : "Opening it.") : found.length === 0 ? "Everything in this bag has ended." : `${found.length} ${found.length === 1 ? "offer" : "offers"} somebody picked${gone ? `. ${gone} more ${gone === 1 ? "has" : "have"} ended` : ""}.`}</p></header>
      {err && all === null && <p className="hnNote" role="alert">The offers did not load. <button type="button" onClick={load}>Try again</button></p>}
      <div className="hnList">{found.map(line)}</div>
      <a className="hnGo" href="/hunt">Fill your own bag</a></section>;
  }
  return <section className="hn">
    <header><h1><Say>The hunt</Say></h1><span className="hnBag" ref={bag} role="status" aria-label={`${inBag.length} in your bag`}><b>{inBag.length}</b></span><p role="status">{over ? "Your bag" : run?.past.length ? `${run.at + 1} of ${run.list.length}` : <><span className="hnTip">Right for the bag, left to skip</span><span className="hnOne">{run?.list.length ? `1 of ${run.list.length}` : "One moment"}</span></>}</p></header>
    <Row className="hnWho" label="Who are you shopping for?">
      {WHO.map(w => <button key={w.id} type="button" className={who.includes(w.id) ? "on" : ""} aria-pressed={who.includes(w.id)} onClick={() => pick(w.id)}>{w.label}</button>)}
      <button type="button" className={big ? "on" : ""} aria-pressed={big} onClick={() => { setBig(!big); keep("r4l_hunt_big", !big); }}>Half price or better</button>
    </Row>
    {err && all === null ? <p className="hnNote" role="alert">The offers did not load. <button type="button" onClick={load}>Try again</button></p>
      : !run ? <div className="hnRail" aria-hidden="true"><div className="hnHang hnNow wait"><article className="hnTag" /></div></div>
      : run.list.length === 0 ? <div className="hnEnd"><h2><Say>You have seen them all</Say></h2><p>The radar looks for new ones every half hour. Another choice above may bring some now.</p><Go className="hnGo" to="/online" go={navigate}>See the whole list</Go></div>
      : !over && cur ? <>
        <div className="hnRail" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {[...next].reverse().map((i, k) => <div key={i.id} className="hnHang" aria-hidden="true" style={{ "--n": next.length - k } as CSSProperties}><Label item={i} now={now} /></div>)}
          <div key={cur.id} className="hnHang hnNow"><Label item={cur} now={now} /><span className="hnYes" aria-hidden="true">In the bag</span><span className="hnNo" aria-hidden="true">Skip</span></div>
        </div>
        <div className="hnDo">
          <button type="button" className="hnBack" onClick={back} disabled={!run.past.length} aria-label="Bring the last one back"><Undo2 size={20} aria-hidden="true" /></button>
          <button type="button" className="hnSkip" onClick={() => answer(false)}><X size={22} aria-hidden="true" />Skip</button>
          <button type="button" className="hnKeep" onClick={() => answer(true)}><Plus size={22} aria-hidden="true" />In the bag</button>
          {cur.sourceUrl ? <a className="hnBack" href={cur.website ?? cur.sourceUrl} target="_blank" rel={cur.sponsored || cur.affiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"} onClick={() => trackOut(cur.source)} aria-label={`Open the page of ${shopOf(cur)}`}><ExternalLink size={20} aria-hidden="true" /></a> : <span />}
        </div>
      </> : <div className="hnEnd"><h2>{inBag.length ? `${inBag.length} in your bag` : "Nothing for you this time"}</h2>
        <p>{inBag.length ? "They wait in Saved, on this phone, until the offer ends." : "That happens. Good hunters skip a lot."}</p>
        {inBag.length > 0 && <div className="hnList">{inBag.map(id => run.list.find(i => i.id === id)!).map(line)}</div>}
        <div className="hnAfter">{inBag.length > 0 && <button type="button" className="hnGo" onClick={() => void send(inBag)}><Send size={19} aria-hidden="true" />Send this bag to a friend</button>}
          {still > 0 ? <button type="button" className="hnMore" onClick={() => { deal(key); scrollTo({ top: 0 }); }}>{Math.min(ROUND, still)} more</button> : <p className="hnDone">That was all for this choice. The radar looks for new ones every half hour.</p>}</div>
        {note && <p className="hnNote" role="status">{note}</p>}</div>}
    {names.length > 6 && <section className="hnShops" aria-labelledby="hnShops"><h2 id="hnShops"><Say>Shops you love</Say></h2><p>{shops.length ? `${shops.length} chosen. They come first here and in the news on Home.` : "Tap yours. They come first here and in the news on Home."}</p>
      <ul>{(more ? names : [...names.filter(s => shops.includes(s.name)), ...names.filter(s => !shops.includes(s.name))].slice(0, 21)).map(s => <li key={s.name}><button type="button" aria-pressed={shops.includes(s.name)} onClick={() => love(s.name)}><ShopMark name={s.name} />{shops.includes(s.name) && <Check size={14} strokeWidth={3} aria-hidden="true" />}</button></li>)}</ul>
      {!more && names.length > 21 && <button type="button" className="hnAll" onClick={() => setMore(true)}>All {names.length} shops with something on</button>}</section>}
  </section>;
}
