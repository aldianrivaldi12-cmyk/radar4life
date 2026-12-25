import { Say } from "./Say";
import { Scene } from "./Scene";
import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Apple, Baby, Bus, Calculator, Check, Dumbbell, Flame, GraduationCap, HeartPulse, House, PiggyBank, Snowflake, TrainFront, Utensils, Wifi, Zap, BookOpen, Sparkles, ExternalLink } from "lucide-react";
import { navigate } from "./lib";
import { shareHelp } from "./share";
import { DEADLINES, downloadIcs } from "./ics";
import { EMPTY, answered, daysOut, match, remembered, totals, touched, type Ans, type Ben, type Extra, type Kid, type Match } from "./saver";

const KEY = "r4l_saver";
const load = (): Ans | null => { try { return remembered(localStorage.getItem(KEY)); } catch { return null; } };
const flip = <T,>(a: T[], x: T) => (a.includes(x) ? a.filter(y => y !== x) : [...a, x]);

function Q<T extends string>({ title, hint, opts, val, set }: { title: string; hint?: string; opts: [T, string][]; val: T | undefined; set: (v: T) => void }) {
  return (
    <fieldset className="svQ"><legend>{title}</legend>{hint && <p className="svHint">{hint}</p>}
      <div className="svOpts">{opts.map(([k, l]) => <button key={k} type="button" className={"pill" + (val === k ? " on" : "")} aria-pressed={val === k} onClick={() => set(k)}>{l}</button>)}</div>
    </fieldset>
  );
}
function QM<T extends string>({ title, hint, opts, val, toggle }: { title: string; hint?: string; opts: [T, string][]; val: T[]; toggle: (v: T) => void }) {
  return (
    <fieldset className="svQ"><legend>{title}</legend>{hint && <p className="svHint">{hint}</p>}
      <div className="svOpts">{opts.map(([k, l]) => <button key={k} type="button" className={"pill" + (val.includes(k) ? " on" : "")} aria-pressed={val.includes(k)} onClick={() => toggle(k)}>{l}</button>)}</div>
    </fieldset>
  );
}

const ICON: Record<string, typeof Flame> = { hep: Flame, wfp: Snowflake, pawhp: Snowflake, whd: Zap, tfc: Baby, fch: Baby, hs: Apple, bsf: Apple, uifsm: Utensils, fsm: Utensils, pc: PiggyBank, bus: Bus, ctr: House, bb: Wifi, nhs: HeartPulse, fcfj: GraduationCap, enma: BookOpen, leis: Dumbbell, check: Calculator };
const iconFor = (id: string) => ICON[id] ?? (id.startsWith("rc") ? TrainFront : Sparkles);
// The "how" text is plain sentences from the official page; show them as steps without changing a word.
const steps = (t: string) => t.split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
const gbp = (n: number) => "£" + n.toLocaleString("en-GB");

function useCount(to: number) {
  const [v, setV] = useState(to);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setV(to); return; }
    let raf = 0; const from = v, t0 = performance.now();
    const tick = (now: number) => { const k = Math.min(1, (now - t0) / 700); setV(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);
  return v;
}

function Card({ m, n, top, done, toggle }: { m: Match; n: number; top?: boolean; done: boolean; toggle: () => void }) {
  const Ic = iconFor(m.id), st = steps(m.how);
  return (
    <article className={"svCard svCard2" + (m.sure ? " sure" : "") + (done ? " done" : "") + (top ? " top" : "")} style={{ ["--n" as string]: n }}>
      {top && !done && <span className="svStart"><Sparkles size={13} aria-hidden="true" /> Start here: biggest fixed amount for you</span>}
      <header className="svHead">
        <span className="svIc" aria-hidden="true"><Ic size={22} /></span>
        <div><b>{m.title}</b><em className={"svPill" + (m.sure ? " yes" : "")}>{m.sure ? "Likely for you" : "Check first"}</em></div>
      </header>
      <span className="svVal svBig">{m.value}</span>
      <p className="svWhy"><strong>Why it fits you.</strong> {m.why}</p>
      <details className="svSteps"><summary>How to claim</summary>
        <ol>{st.map((x, i) => <li key={i}>{x}</li>)}</ol>
      </details>
      <div className="svAct">
        <a className="svGo" href={m.url} target="_blank" rel="noopener noreferrer">Official page <ExternalLink size={14} aria-hidden="true" /></a>
        {DEADLINES[m.id] && <button type="button" className="svRemind" onClick={() => downloadIcs(m.id)}><CalendarPlus size={15} aria-hidden="true" /> Remind me</button>}
        <button type="button" className={"svDone" + (done ? " on" : "")} aria-pressed={done} onClick={toggle}><Check size={15} aria-hidden="true" /> {done ? "Claimed" : "Mark done"}</button>
      </div>
      <span className="svSrc">Source: {m.src}</span>
    </article>
  );
}

export function SaverPage() {
  // The page always opens empty. Answers from an earlier visit are offered, never filled in by themselves: on a shared computer they may be somebody else's (24 December 2026).
  const [old, setOld] = useState<Ans | null>(load), [a, setA] = useState<Ans>(EMPTY);
  useEffect(() => { if (touched(a)) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* private mode */ } } }, [a]);
  const forget = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + "_done"); } catch { /* private mode */ } setOld(null); setA(EMPTY); setDone([]); };
  const [done, setDone] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(KEY + "_done") || "[]"); } catch { return []; } });
  useEffect(() => { try { localStorage.setItem(KEY + "_done", JSON.stringify(done)); } catch { /* private mode */ } }, [done]);
  const ready = answered(a);
  const m = useMemo(() => (ready ? match(a) : []), [a, ready]);
  const t = totals(m);
  const val = (x: Match) => (x.count ?? 0) + (x.upTo ?? 0);
  const likely = m.filter(x => x.sure).sort((p, q) => val(q) - val(p)), maybe = m.filter(x => !x.sure);
  const topId = likely.find(x => val(x) > 0)?.id;
  const claimed = m.filter(x => done.includes(x.id) && x.sure).reduce((n, x) => n + (x.count ?? 0), 0);
  const doneN = m.filter(x => done.includes(x.id)).length;
  const toggle = (id: string) => setDone(d => (d.includes(id) ? d.filter(x => x !== id) : [...d, id]));
  const shown = useCount(t.sure);
  // Smart nudge: which unanswered question could reveal the most extra help? Counted by running the same rules, nothing guessed.
  const hints = useMemo(() => {
    if (!ready) return [] as { q: string; n: number }[];
    const base = new Set(m.map(x => x.id)), out: { q: string; n: number }[] = [];
    const tryIt = (q: string, alt: Ans) => { const n = match(alt).filter(x => !base.has(x.id)).length; if (n > 0) out.push({ q, n }); };
    if (a.ben.length === 0) tryIt("Benefits you get", { ...a, ben: ["uc", "pc"] });
    if (a.kids.length === 0) tryIt("Children or pregnancy", { ...a, kids: ["u4", "s4_7"] });
    if (a.extra.length === 0) tryIt("Good to know", { ...a, extra: ["work", "banded", "disab"] });
    return out.sort((p, q) => q.n - p.n);
  }, [a, m, ready]);
  const set = <K extends keyof Ans>(k: K, v: Ans[K]) => setA(p => ({ ...p, [k]: v }));
  return (
    <div className="saver">
      <Scene id="savings" title="What is hiding in your sofa?" big="£150" unit="off electricity" seal={{ big: "£0", post: "to check" }}><p>The Warm Home Discount, if you get certain benefits. What else fits you?</p></Scene>
      <p className="scnFine">Answer a few taps and we list the official help. Your answers stay on this device.</p>
      {old && !touched(a) && <div className="svOld" role="status"><p><b>You answered this before on this device.</b></p><div><button type="button" className="save" onClick={() => { setA(old); setOld(null); }}>Use my last answers</button><button type="button" className="ghost" onClick={forget}>Forget them</button></div></div>}

      <button type="button" className="ghost svParents" onClick={() => shareHelp(0, 0, "parents")}>Send to a parent or grandparent</button>
      <span className="svClip" aria-hidden="true" />
      <Q title="Where do you live?" opts={[["eng", "England"], ["sco", "Scotland"], ["wal", "Wales"], ["ni", "Northern Ireland"]]} val={a.nation} set={v => set("nation", v)} />
      <Q title="Who lives with you?" opts={[["alone", "Just me"], ["couple", "Me and a partner"], ["family", "Family with children"]]} val={a.home} set={v => set("home", v)} />
      <QM<Kid> title="Children or pregnancy" hint="Pick all that apply, or skip." opts={[["preg", "Pregnant"], ["u4", "Under 4"], ["s4_7", "Age 4 to 7"], ["s8_11", "Age 8 to 11"], ["t12_16", "Age 12 to 16"]]} val={a.kids} toggle={v => set("kids", flip(a.kids, v))} />
      <Q title="Your age" opts={[["u26", "Under 26"], ["a26_30", "26 to 30"], ["a31_59", "31 to 59"], ["a60_65", "60 to 65"], ["a66", "66 or over"]]} val={a.age} set={v => set("age", v)} />
      <QM<Ben> title="Benefits you get" hint="Pick all that apply, or skip if none or not sure." opts={[["uc", "Universal Credit"], ["pc", "Pension Credit"], ["other", "Other (Income Support, JSA, ESA)"]]} val={a.ben} toggle={v => set("ben", flip(a.ben, v))} />
      <QM<Extra> title="Good to know" opts={[["work", "I work and pay for childcare"], ["banded", "My home is council tax band A to D"], ["disab", "I have a disability"]]} val={a.extra} toggle={v => set("extra", flip(a.extra, v))} />

      <span className="svFoot" aria-hidden="true" />
      {!ready && <p className="svNudge">Answer the first, second and fourth questions to see your list.</p>}
      {ready && (
        <>
          <section className="svTotal svTotal2" aria-live="polite">
            <small>Counted from official fixed amounts</small>
            <b>{t.sure > 0 ? `About ${gbp(shown)}` : "Money-saving help for you"}</b>
            <span>{t.sure > 0 ? "you may be owed this winter, before the other help below." : "Amounts below come from each official page."}{t.upTo > 0 && ` Plus up to ${gbp(t.upTo)} a year per child on childcare.`}</span>
            <div className="svTrack" aria-hidden="true"><i style={{ width: (m.length > 0 ? Math.round((doneN / m.length) * 100) : 0) + "%" }} /></div>
            <span className="svTick">{doneN === 0 ? `${m.length} things to check. Tick each one as you claim it.` : `${doneN} of ${m.length} done${claimed > 0 ? ` · ${gbp(claimed)} claimed` : ""}`}</span>
          </section>
          {hints.length > 0 && <aside className="svHints"><b><Sparkles size={14} aria-hidden="true" /> Not sure? A few taps could reveal more</b>{hints.map(h => <span key={h.q}>Answer <em>{h.q}</em> to check up to {h.n} more.</span>)}</aside>}
          {likely.length > 0 && <><h3 className="svH"><Say>Likely for you</Say><small>{likely.length}</small></h3>{likely.map((x, i) => <Card key={x.id} m={x} n={i} top={x.id === topId} done={done.includes(x.id)} toggle={() => toggle(x.id)} />)}</>}
          {maybe.length > 0 && <><h3 className="svH"><Say>Worth checking</Say><small>{maybe.length}</small></h3>{maybe.map((x, i) => <Card key={x.id} m={x} n={i} done={done.includes(x.id)} toggle={() => toggle(x.id)} />)}</>}
          {daysOut(a).length > 0 && <>
            <h3 className="svH"><Say act="grow">£1 days out</Say><small>{daysOut(a).length}</small></h3>
            {daysOut(a).map((d, i) => (
              <a key={d.id} className="svCard sure" style={{ ["--n" as string]: i }} href={d.url} target="_blank" rel="noopener noreferrer">
                <b>{d.title}</b>
                <span className="svVal">£1 per person · {d.where}</span>
                <span className="svWhy">{d.note}</span>
                <span className="svSrc">Official source: {d.src} ↗</span>
              </a>
            ))}
          </>}
          <p className="svSafe"><b>Scam warning.</b> GOV.UK says there is no Cost of Living Payment in 2026. Messages that say otherwise are scams. Never pay to claim.</p>
        </>
      )}
      <div className="svNext">
        <button type="button" className="save" onClick={() => navigate("/radar")}>See live free and cheap near you</button>
        <button type="button" className="ghost" onClick={() => navigate("/free-help")}>All official schemes</button>
        {ready && <button type="button" className="save svShare" onClick={() => shareHelp(t.sure, m.length)}>Share this with someone who needs it</button>}
        {ready && <button type="button" className="ghost" onClick={forget}>Clear my answers</button>}
      </div>
      <p className="svFine">This is a guide, not advice. Rules and amounts change, so check the official page before you claim. We earn nothing from these links.</p>
    </div>
  );
}
